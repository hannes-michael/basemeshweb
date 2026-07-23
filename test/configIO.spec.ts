import { describe, it, expect, vi } from 'vitest';
import { ProportionState } from '../src/state/ProportionState.js';
import { SliderRangeStore } from '../src/state/SliderRangeStore.js';
import { SLIDER_CONFIG } from '../src/state/sliderConfig.js';
import {
  buildConfig,
  serializeConfig,
  parseConfig,
  applyConfig,
  type ConfigFile,
} from '../src/ui/ConfigIO.js';
import { MemoryStorage } from './helpers/storage.js';

function makeState(): { state: ProportionState; rangeStore: SliderRangeStore } {
  const rangeStore = new SliderRangeStore('test.ranges', new MemoryStorage());
  const state = new ProportionState(undefined, (key) => {
    const r = rangeStore.getEffectiveRange(key)!;
    return r;
  });
  return { state, rangeStore };
}

const heightCfg = SLIDER_CONFIG.find((s) => s.key === 'height')!;

describe('ConfigIO — buildConfig', () => {
  it('produces a versioned file with current values and empty ranges by default', () => {
    const { state, rangeStore } = makeState();
    const config = buildConfig(state, rangeStore);
    expect(config.version).toBe(1);
    expect(config.values.height).toBe(heightCfg.default);
    expect(config.ranges).toEqual({});
  });

  it('includes range overrides when present', () => {
    const { state, rangeStore } = makeState();
    rangeStore.setRange('height', undefined, 3);
    const config = buildConfig(state, rangeStore);
    expect(config.ranges.height).toBeDefined();
    expect(config.ranges.height!.max).toBe(3);
  });

  it('reflects current slider values', () => {
    const { state, rangeStore } = makeState();
    state.set('height', 1.3);
    const config = buildConfig(state, rangeStore);
    expect(config.values.height).toBe(1.3);
  });
});

describe('ConfigIO — serialize then parse round-trip', () => {
  it('round-trips values and ranges', () => {
    const { state, rangeStore } = makeState();
    state.set('height', 1.3);
    rangeStore.setRange('height', undefined, 3);
    const text = serializeConfig(buildConfig(state, rangeStore));
    const parsed = parseConfig(text);
    expect(parsed).not.toBeNull();
    expect(parsed!.values.height).toBe(1.3);
    expect(parsed!.ranges.height!.max).toBe(3);
  });
});

describe('ConfigIO — parseConfig validation', () => {
  it('returns null for invalid JSON', () => {
    expect(parseConfig('{not json')).toBeNull();
  });

  it('returns null for wrong version', () => {
    expect(parseConfig(JSON.stringify({ version: 2, values: {}, ranges: {} }))).toBeNull();
  });

  it('returns null for missing values', () => {
    expect(parseConfig(JSON.stringify({ version: 1, ranges: {} }))).toBeNull();
  });

  it('returns null for missing ranges', () => {
    expect(parseConfig(JSON.stringify({ version: 1, values: {} }))).toBeNull();
  });

  it('filters out non-number values during parse', () => {
    const parsed = parseConfig(JSON.stringify({
      version: 1,
      values: { height: 1.5, bad: 'x' },
      ranges: {},
    }));
    expect(parsed!.values.height).toBe(1.5);
    expect(parsed!.values.bad).toBeUndefined();
  });

  it('filters out unknown range keys during parse', () => {
    const parsed = parseConfig(JSON.stringify({
      version: 1,
      values: {},
      ranges: { unknown: { min: 1 } },
    }));
    expect(parsed!.ranges.unknown).toBeUndefined();
  });
});

describe('ConfigIO — applyConfig', () => {
  it('applies values and ranges from a valid config', () => {
    const { state, rangeStore } = makeState();
    const config: ConfigFile = {
      version: 1,
      values: { height: 1.3 },
      ranges: { height: { max: 3 } },
    };
    const result = applyConfig(config, state, rangeStore);
    expect(result.ok).toBe(true);
    expect(result.valuesApplied).toBe(1);
    expect(result.rangesApplied).toBe(1);
    expect(state.getOne('height')).toBe(1.3);
    expect(rangeStore.getEffectiveMax('height')).toBe(3);
  });

  it('clamps values against the imported ranges', () => {
    const { state, rangeStore } = makeState();
    const config: ConfigFile = {
      version: 1,
      values: { height: 99 },
      ranges: { height: { max: 1.2 } },
    };
    applyConfig(config, state, rangeStore);
    expect(state.getOne('height')).toBe(1.2);
  });

  it('reports skipped ranges for invalid entries', () => {
    const { state, rangeStore } = makeState();
    const config: ConfigFile = {
      version: 1,
      values: {},
      ranges: { unknown: { min: 1 }, bad: { min: 5, max: 1 } },
    };
    const result = applyConfig(config, state, rangeStore);
    expect(result.rangesApplied).toBe(0);
    expect(result.rangesSkipped).toBe(2);
  });

  it('preserves unrelated slider values not in the config', () => {
    const { state, rangeStore } = makeState();
    state.set('chest', 1.2);
    const config: ConfigFile = {
      version: 1,
      values: { height: 1.3 },
      ranges: {},
    };
    applyConfig(config, state, rangeStore);
    expect(state.getOne('chest')).toBe(1.2);
  });

  it('emits a single state change notification', () => {
    const { state, rangeStore } = makeState();
    const fn = vi.fn();
    state.subscribe(fn);
    fn.mockClear();
    const config: ConfigFile = {
      version: 1,
      values: { height: 1.3 },
      ranges: {},
    };
    applyConfig(config, state, rangeStore);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].height).toBe(1.3);
  });
});
