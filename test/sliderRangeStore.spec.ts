import { describe, it, expect } from 'vitest';
import { SliderRangeStore } from '../src/state/SliderRangeStore.js';
import { SLIDER_CONFIG } from '../src/state/sliderConfig.js';
import { MemoryStorage } from './helpers/storage.js';

function makeStore(): { store: SliderRangeStore; storage: Storage } {
  const storage = new MemoryStorage();
  const store = new SliderRangeStore('test.ranges', storage);
  return { store, storage };
}

const heightCfg = SLIDER_CONFIG.find((s) => s.key === 'height')!;

describe('SliderRangeStore — defaults', () => {
  it('returns slider defaults when no overrides set', () => {
    const { store } = makeStore();
    expect(store.getEffectiveMin('height')).toBe(heightCfg.min);
    expect(store.getEffectiveMax('height')).toBe(heightCfg.max);
    const r = store.getEffectiveRange('height')!;
    expect(r.min).toBe(heightCfg.min);
    expect(r.max).toBe(heightCfg.max);
  });

  it('getOverrides() is empty by default', () => {
    const { store } = makeStore();
    expect(store.getOverrides()).toEqual({});
  });

  it('returns null for unknown keys', () => {
    const { store } = makeStore();
    expect(store.getEffectiveMin('nonexistent')).toBeNull();
    expect(store.getEffectiveMax('nonexistent')).toBeNull();
    expect(store.getEffectiveRange('nonexistent')).toBeNull();
  });
});

describe('SliderRangeStore — setRange', () => {
  it('overrides min only, leaves max at default', () => {
    const { store } = makeStore();
    store.setRange('height', 0.05, undefined);
    expect(store.getEffectiveMin('height')).toBe(0.05);
    expect(store.getEffectiveMax('height')).toBe(heightCfg.max);
  });

  it('overrides max only, leaves min at default', () => {
    const { store } = makeStore();
    store.setRange('height', undefined, 3);
    expect(store.getEffectiveMin('height')).toBe(heightCfg.min);
    expect(store.getEffectiveMax('height')).toBe(3);
  });

  it('overrides both min and max', () => {
    const { store } = makeStore();
    store.setRange('height', 0.2, 1.5);
    expect(store.getEffectiveMin('height')).toBe(0.2);
    expect(store.getEffectiveMax('height')).toBe(1.5);
  });

  it('rejects min >= max (collapses to no change)', () => {
    const { store } = makeStore();
    store.setRange('height', 5, 1);
    expect(store.getEffectiveMin('height')).toBe(heightCfg.min);
    expect(store.getEffectiveMax('height')).toBe(heightCfg.max);
  });

  it('ignores unknown keys', () => {
    const { store } = makeStore();
    store.setRange('unknown', 1, 2);
    expect(store.getOverrides()).toEqual({});
  });

  it('stores overrides that differ from default, drops values equal to default', () => {
    const { store } = makeStore();
    store.setRange('height', heightCfg.min, 3);
    const o = store.getOverrides();
    expect(o.height).toBeDefined();
    expect(o.height!.min).toBeUndefined();
    expect(o.height!.max).toBe(3);
  });
});

describe('SliderRangeStore — resetRange / resetAll', () => {
  it('resetRange removes the override for one key', () => {
    const { store } = makeStore();
    store.setRange('height', undefined, 3);
    expect(store.getEffectiveMax('height')).toBe(3);
    store.resetRange('height');
    expect(store.getEffectiveMax('height')).toBe(heightCfg.max);
    expect(store.getOverrides().height).toBeUndefined();
  });

  it('resetRange is a no-op when no override exists', () => {
    const { store } = makeStore();
    store.resetRange('height');
    expect(store.getOverrides()).toEqual({});
  });

  it('resetAll clears every override', () => {
    const { store } = makeStore();
    store.setRange('height', undefined, 3);
    store.setRange('chest', 0.5, undefined);
    expect(Object.keys(store.getOverrides()).length).toBe(2);
    store.resetAll();
    expect(store.getOverrides()).toEqual({});
  });
});

describe('SliderRangeStore — persistence', () => {
  it('persists overrides to localStorage', () => {
    const { store, storage } = makeStore();
    store.setRange('height', 0.05, 3);
    const raw = storage.getItem('test.ranges');
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.height).toBeDefined();
  });

  it('restores overrides from localStorage on construction', () => {
    const storage = new MemoryStorage();
    storage.setItem('test.ranges', JSON.stringify({ height: { max: 3 } }));
    const store = new SliderRangeStore('test.ranges', storage);
    expect(store.getEffectiveMax('height')).toBe(3);
  });

  it('survives corrupt localStorage gracefully', () => {
    const storage = new MemoryStorage();
    storage.setItem('test.ranges', '{not json');
    const store = new SliderRangeStore('test.ranges', storage);
    expect(store.getOverrides()).toEqual({});
  });

  it('sanitizes invalid overrides from storage (min >= max)', () => {
    const storage = new MemoryStorage();
    storage.setItem('test.ranges', JSON.stringify({ height: { min: 5, max: 1 } }));
    const store = new SliderRangeStore('test.ranges', storage);
    expect(store.getEffectiveMin('height')).toBe(heightCfg.min);
    expect(store.getEffectiveMax('height')).toBe(heightCfg.max);
  });
});

describe('SliderRangeStore — importRanges', () => {
  it('imports valid overrides and reports counts', () => {
    const { store } = makeStore();
    const result = store.importRanges({
      height: { max: 3 },
      chest: { min: 0.5 },
    });
    expect(result.applied).toBe(2);
    expect(result.skipped).toBe(0);
    expect(store.getEffectiveMax('height')).toBe(3);
    expect(store.getEffectiveMin('chest')).toBe(0.5);
  });

  it('reports skipped entries for invalid/unknown keys', () => {
    const { store } = makeStore();
    const result = store.importRanges({
      height: { max: 3 },
      unknown: { min: 1 },
      bad: { min: 5, max: 1 },
    });
    expect(result.applied).toBe(1);
    expect(result.skipped).toBe(2);
  });

  it('emits a change notification after import', () => {
    const { store } = makeStore();
    let calls = 0;
    const unsub = store.subscribe(() => { calls++; });
    calls = 0;
    store.importRanges({ height: { max: 3 } });
    expect(calls).toBe(1);
    unsub();
  });
});

describe('SliderRangeStore — subscribe', () => {
  it('fires immediately with current snapshot', () => {
    const { store } = makeStore();
    let snapshot: Record<string, unknown> | null = null;
    const unsub = store.subscribe((o) => { snapshot = o; });
    expect(snapshot).not.toBeNull();
    unsub();
  });

  it('fires after setRange', () => {
    const { store } = makeStore();
    let calls = 0;
    const unsub = store.subscribe(() => { calls++; });
    calls = 0;
    store.setRange('height', undefined, 3);
    expect(calls).toBe(1);
    unsub();
  });

  it('does not fire when setRange results in no change', () => {
    const { store } = makeStore();
    let calls = 0;
    const unsub = store.subscribe(() => { calls++; });
    calls = 0;
    store.setRange('height', 5, 1);
    expect(calls).toBe(0);
    unsub();
  });

  it('unsubscribe stops further emissions', () => {
    const { store } = makeStore();
    let calls = 0;
    const unsub = store.subscribe(() => { calls++; });
    calls = 0;
    unsub();
    store.setRange('height', undefined, 3);
    expect(calls).toBe(0);
  });
});

describe('SliderRangeStore — toRangeMap', () => {
  it('covers every slider key with effective min/max', () => {
    const { store } = makeStore();
    store.setRange('height', 0.05, undefined);
    const map = store.toRangeMap();
    expect(Object.keys(map).length).toBe(SLIDER_CONFIG.length);
    for (const s of SLIDER_CONFIG) {
      if (s.key === 'height') {
        expect(map[s.key].min).toBe(0.05);
        expect(map[s.key].max).toBe(s.max);
      } else {
        expect(map[s.key].min).toBe(s.min);
        expect(map[s.key].max).toBe(s.max);
      }
    }
    expect(map.height.min).toBe(0.05);
    expect(map.height.max).toBe(heightCfg.max);
  });
});
