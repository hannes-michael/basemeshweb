import { describe, it, expect, vi } from 'vitest';
import { ProportionState } from '../src/state/ProportionState.js';
import { SLIDER_CONFIG, defaultValues } from '../src/state/sliderConfig.js';

describe('ProportionState — construction & defaults', () => {
  it('starts with all slider defaults', () => {
    const s = new ProportionState();
    const v = s.get();
    for (const sl of SLIDER_CONFIG) {
      expect(v[sl.key]).toBe(sl.default);
    }
  });

  it('constructor partial is merged over defaults and clamped', () => {
    const s = new ProportionState({ height: 1.2, chest: 0.9 });
    expect(s.getOne('height')).toBe(1.2);
    expect(s.getOne('chest')).toBe(0.9);
    expect(s.getOne('shoulderWidth')).toBe(1.0);
  });

  it('get() returns a defensive copy', () => {
    const s = new ProportionState();
    const v = s.get();
    v.height = 5;
    expect(s.getOne('height')).toBe(1.0);
  });
});

describe('ProportionState — clamping', () => {
  it('constructor clamps out-of-range initial values to slider bounds', () => {
    const s = new ProportionState({ height: 99, chest: -5 });
    const heightCfg = SLIDER_CONFIG.find((c) => c.key === 'height')!;
    const chestCfg = SLIDER_CONFIG.find((c) => c.key === 'chest')!;
    expect(s.getOne('height')).toBe(heightCfg.max);
    expect(s.getOne('chest')).toBe(chestCfg.min);
  });

  it('set() clamps to slider bounds', () => {
    const s = new ProportionState();
    const heightCfg = SLIDER_CONFIG.find((c) => c.key === 'height')!;
    s.set('height', 99);
    expect(s.getOne('height')).toBe(heightCfg.max);
    s.set('height', -1);
    expect(s.getOne('height')).toBe(heightCfg.min);
  });

  it('setAll() clamps combined patch + current values', () => {
    const s = new ProportionState({ height: 1.2 });
    const heightCfg = SLIDER_CONFIG.find((c) => c.key === 'height')!;
    s.setAll({ height: 5, chest: 0.5 });
    expect(s.getOne('height')).toBe(heightCfg.max);
    expect(s.getOne('chest')).toBeLessThan(1);
  });
});

describe('ProportionState — change notifications', () => {
  it('subscribe fires immediately with current snapshot', () => {
    const s = new ProportionState({ height: 1.1 });
    const fn = vi.fn();
    s.subscribe(fn);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].height).toBe(1.1);
  });

  it('set() emits a change', () => {
    const s = new ProportionState();
    const fn = vi.fn();
    s.subscribe(fn);
    fn.mockClear();
    s.set('height', 1.2);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].height).toBe(1.2);
  });

  it('setAll() emits a single change even for multi-key patches', () => {
    const s = new ProportionState();
    const fn = vi.fn();
    s.subscribe(fn);
    fn.mockClear();
    s.setAll({ height: 1.1, chest: 0.9, waist: 1.1 });
    expect(fn).toHaveBeenCalledTimes(1);
    const emitted = fn.mock.calls[0][0];
    expect(emitted.height).toBe(1.1);
    expect(emitted.chest).toBe(0.9);
    expect(emitted.waist).toBe(1.1);
  });

  it('unsubscribe stops further emissions', () => {
    const s = new ProportionState();
    const fn = vi.fn();
    const unsub = s.subscribe(fn);
    fn.mockClear();
    unsub();
    s.set('height', 1.3);
    expect(fn).not.toHaveBeenCalled();
  });

  it('reset() restores defaults and emits', () => {
    const s = new ProportionState({ height: 1.3, chest: 1.4 });
    const fn = vi.fn();
    s.subscribe(fn);
    fn.mockClear();
    s.reset();
    expect(fn).toHaveBeenCalledTimes(1);
    const emitted = fn.mock.calls[0][0];
    expect(emitted.height).toBe(1.0);
    expect(emitted.chest).toBe(1.0);
  });
});

describe('ProportionState — applyPreset integration', () => {
  it('after setAll with preset patch, get() reflects preset values', () => {
    const s = new ProportionState();
    s.setAll({ height: 0.9, shoulderWidth: 1.2, armThickness: 1.25 });
    const v = s.get();
    expect(v.height).toBe(0.9);
    expect(v.shoulderWidth).toBe(1.2);
    expect(v.armThickness).toBe(1.25);
    expect(v.legLength).toBe(1.0);
  });

  it('preserves unmentioned keys from current state', () => {
    const s = new ProportionState();
    s.set('legLength', 1.15);
    s.setAll({ height: 0.9 });
    expect(s.getOne('legLength')).toBe(1.15);
    expect(s.getOne('height')).toBe(0.9);
  });

  it('defaultValues() covers every slider key', () => {
    const v = defaultValues();
    for (const sl of SLIDER_CONFIG) {
      expect(v[sl.key]).not.toBeUndefined();
    }
  });
});
