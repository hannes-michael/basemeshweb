import { describe, it, expect, vi } from 'vitest';
import { ProportionState } from '../src/state/ProportionState.js';
import { SliderRangeStore } from '../src/state/SliderRangeStore.js';
import { SLIDER_CONFIG, defaultValues, clampValues } from '../src/state/sliderConfig.js';
import { MemoryStorage } from './helpers/storage.js';

const heightCfg = SLIDER_CONFIG.find((s) => s.key === 'height')!;

describe('clampValues — with range overrides', () => {
  it('uses default ranges when no provider given', () => {
    const v = clampValues({ height: 99 });
    expect(v.height).toBe(heightCfg.max);
  });

  it('uses provider bounds when given', () => {
    const v = clampValues(
      { height: 99 },
      (key) => key === 'height' ? { min: 0, max: 1.5 } : { min: 0, max: 1 },
    );
    expect(v.height).toBe(1.5);
  });

  it('preserves values inside the overridden range', () => {
    const v = clampValues(
      { height: 0.5 },
      (key) => key === 'height' ? { min: 0, max: 1.5 } : { min: 0, max: 1 },
    );
    expect(v.height).toBe(0.5);
  });
});

describe('ProportionState — value persistence', () => {
  it('restores values from localStorage on construction', () => {
    const storage = new MemoryStorage();
    storage.setItem('basemeshweb.values.v1', JSON.stringify({ height: 1.2, chest: 0.9 }));
    const state = new ProportionState(undefined, undefined, storage);
    expect(state.getOne('height')).toBe(1.2);
    expect(state.getOne('chest')).toBe(0.9);
  });

  it('ignores invalid stored values', () => {
    const storage = new MemoryStorage();
    storage.setItem('basemeshweb.values.v1', '{not json');
    const state = new ProportionState(undefined, undefined, storage);
    expect(state.getOne('height')).toBe(heightCfg.default);
  });

  it('clamps restored values against current ranges', () => {
    const storage = new MemoryStorage();
    storage.setItem('basemeshweb.values.v1', JSON.stringify({ height: 99 }));
    const state = new ProportionState(undefined, undefined, storage);
    expect(state.getOne('height')).toBe(heightCfg.max);
  });

  it('initial overrides win over stored values', () => {
    const storage = new MemoryStorage();
    storage.setItem('basemeshweb.values.v1', JSON.stringify({ height: 1.2 }));
    const state = new ProportionState({ height: 1.4 }, undefined, storage);
    expect(state.getOne('height')).toBe(1.4);
  });

  it('persists after set() (debounced via fake timers)', () => {
    vi.useFakeTimers();
    const storage = new MemoryStorage();
    const state = new ProportionState(undefined, undefined, storage);
    state.set('height', 1.3);
    vi.runAllTimers();
    const raw = storage.getItem('basemeshweb.values.v1');
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!).height).toBe(1.3);
    vi.useRealTimers();
  });

  it('persists after setAll()', () => {
    vi.useFakeTimers();
    const storage = new MemoryStorage();
    const state = new ProportionState(undefined, undefined, storage);
    state.setAll({ height: 1.1, chest: 0.95 });
    vi.runAllTimers();
    const parsed = JSON.parse(storage.getItem('basemeshweb.values.v1')!);
    expect(parsed.height).toBe(1.1);
    expect(parsed.chest).toBe(0.95);
    vi.useRealTimers();
  });

  it('persists after reset()', () => {
    vi.useFakeTimers();
    const storage = new MemoryStorage();
    storage.setItem('basemeshweb.values.v1', JSON.stringify({ height: 1.5 }));
    const state = new ProportionState(undefined, undefined, storage);
    state.reset();
    vi.runAllTimers();
    const parsed = JSON.parse(storage.getItem('basemeshweb.values.v1')!);
    expect(parsed.height).toBe(heightCfg.default);
    vi.useRealTimers();
  });
});

describe('ProportionState — range-aware clamping', () => {
  it('clamps via the range provider', () => {
    const rangeStore = new SliderRangeStore('test.ranges', new MemoryStorage());
    rangeStore.setRange('height', undefined, 1.2);
    const state = new ProportionState(undefined, (key) => {
      const r = rangeStore.getEffectiveRange(key)!;
      return r;
    });
    state.set('height', 5);
    expect(state.getOne('height')).toBe(1.2);
  });

  it('reclamp() re-clamps current values against new ranges', () => {
    const rangeStore = new SliderRangeStore('test.ranges', new MemoryStorage());
    const state = new ProportionState({ height: 1.5 }, (key) => {
      const r = rangeStore.getEffectiveRange(key)!;
      return r;
    });
    expect(state.getOne('height')).toBe(1.5);
    rangeStore.setRange('height', undefined, 1.2);
    state.reclamp();
    expect(state.getOne('height')).toBe(1.2);
  });

  it('reclamp() emits a change when values shift', () => {
    const rangeStore = new SliderRangeStore('test.ranges', new MemoryStorage());
    const state = new ProportionState({ height: 1.5 }, (key) => {
      const r = rangeStore.getEffectiveRange(key)!;
      return r;
    });
    const fn = vi.fn();
    state.subscribe(fn);
    fn.mockClear();
    rangeStore.setRange('height', undefined, 1.2);
    state.reclamp();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].height).toBe(1.2);
  });

  it('reclamp() does not emit when nothing changes', () => {
    const rangeStore = new SliderRangeStore('test.ranges', new MemoryStorage());
    const state = new ProportionState(undefined, (key) => {
      const r = rangeStore.getEffectiveRange(key)!;
      return r;
    });
    const fn = vi.fn();
    state.subscribe(fn);
    fn.mockClear();
    state.reclamp();
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('ProportionState — existing behavior intact with range provider', () => {
  it('defaults still match when no overrides', () => {
    const rangeStore = new SliderRangeStore('test.ranges', new MemoryStorage());
    const state = new ProportionState(undefined, (key) => {
      const r = rangeStore.getEffectiveRange(key)!;
      return r;
    });
    const v = state.get();
    for (const sl of SLIDER_CONFIG) {
      expect(v[sl.key]).toBe(sl.default);
    }
  });

  it('defaultValues covers every key', () => {
    const v = defaultValues();
    for (const sl of SLIDER_CONFIG) {
      expect(v[sl.key]).not.toBeUndefined();
    }
  });
});
