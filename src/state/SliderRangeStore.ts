import { SLIDER_CONFIG } from './sliderConfig.js';

export interface RangeOverride {
  min?: number;
  max?: number;
}

export type RangeOverrides = Record<string, RangeOverride>;

export type RangeMap = Record<string, { min: number; max: number }>;

export type RangeChangeListener = (overrides: RangeOverrides) => void;

const STORAGE_KEY = 'basemeshweb.rangeOverrides.v1';

function cloneOverrides(o: RangeOverrides): RangeOverrides {
  const out: RangeOverrides = {};
  for (const k of Object.keys(o)) {
    const r = o[k];
    if (r && (r.min !== undefined || r.max !== undefined)) {
      out[k] = { min: r.min, max: r.max };
    }
  }
  return out;
}

function sanitize(overrides: RangeOverrides): RangeOverrides {
  const cfgByKey = new Map(SLIDER_CONFIG.map((s) => [s.key, s]));
  const out: RangeOverrides = {};
  for (const key of Object.keys(overrides)) {
    const cfg = cfgByKey.get(key);
    if (!cfg) continue;
    const r = overrides[key];
    if (!r) continue;
    const hasMin = typeof r.min === 'number' && Number.isFinite(r.min);
    const hasMax = typeof r.max === 'number' && Number.isFinite(r.max);
    if (!hasMin && !hasMax) continue;
    const min = hasMin ? (r.min as number) : cfg.min;
    const max = hasMax ? (r.max as number) : cfg.max;
    if (min >= max) continue;
    const entry: RangeOverride = {};
    if (hasMin && Math.abs((r.min as number) - cfg.min) > 1e-9) entry.min = r.min as number;
    if (hasMax && Math.abs((r.max as number) - cfg.max) > 1e-9) entry.max = r.max as number;
    if (entry.min !== undefined || entry.max !== undefined) {
      out[key] = entry;
    }
  }
  return out;
}

export class SliderRangeStore {
  private overrides: RangeOverrides = {};
  private listeners = new Set<RangeChangeListener>();
  private readonly storageKey: string;
  private readonly storage: Storage | null;

  constructor(storageKey: string = STORAGE_KEY, storage?: Storage) {
    this.storageKey = storageKey;
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.load();
  }

  private load(): void {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        this.overrides = sanitize(parsed as RangeOverrides);
      }
    } catch {
      this.overrides = {};
    }
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      const raw = JSON.stringify(this.overrides);
      this.storage.setItem(this.storageKey, raw);
    } catch {
      // ignore quota / serialization errors
    }
  }

  getOverrides(): RangeOverrides {
    return cloneOverrides(this.overrides);
  }

  getEffectiveMin(key: string): number | null {
    const cfg = SLIDER_CONFIG.find((s) => s.key === key);
    if (!cfg) return null;
    const o = this.overrides[key];
    return o?.min !== undefined ? o.min : cfg.min;
  }

  getEffectiveMax(key: string): number | null {
    const cfg = SLIDER_CONFIG.find((s) => s.key === key);
    if (!cfg) return null;
    const o = this.overrides[key];
    return o?.max !== undefined ? o.max : cfg.max;
  }

  getEffectiveRange(key: string): { min: number; max: number } | null {
    const cfg = SLIDER_CONFIG.find((s) => s.key === key);
    if (!cfg) return null;
    const o = this.overrides[key];
    return {
      min: o?.min !== undefined ? o.min : cfg.min,
      max: o?.max !== undefined ? o.max : cfg.max,
    };
  }

  toRangeMap(): RangeMap {
    const out: RangeMap = {};
    for (const s of SLIDER_CONFIG) {
      const o = this.overrides[s.key];
      out[s.key] = {
        min: o?.min !== undefined ? o.min : s.min,
        max: o?.max !== undefined ? o.max : s.max,
      };
    }
    return out;
  }

  setRange(key: string, min?: number, max?: number): void {
    const cfg = SLIDER_CONFIG.find((s) => s.key === key);
    if (!cfg) return;
    const next: RangeOverride = {};
    if (typeof min === 'number' && Number.isFinite(min)) {
      next.min = Math.min(min, cfg.max);
    }
    if (typeof max === 'number' && Number.isFinite(max)) {
      next.max = Math.max(max, cfg.min);
    }
    const candidate: RangeOverrides = { ...this.overrides, [key]: next };
    const sanitized = sanitize(candidate);
    const before = JSON.stringify(this.overrides);
    const after = JSON.stringify(sanitized);
    if (before === after) return;
    this.overrides = sanitized;
    this.persist();
    this.emit();
  }

  resetRange(key: string): void {
    if (!(key in this.overrides)) return;
    const next = { ...this.overrides };
    delete next[key];
    this.overrides = next;
    this.persist();
    this.emit();
  }

  resetAll(): void {
    if (Object.keys(this.overrides).length === 0) return;
    this.overrides = {};
    this.persist();
    this.emit();
  }

  importRanges(input: RangeOverrides): { applied: number; skipped: number } {
    const sanitized = sanitize(input);
    const before = JSON.stringify(this.overrides);
    const after = JSON.stringify(sanitized);
    this.overrides = sanitized;
    if (before !== after) {
      this.persist();
      this.emit();
    }
    const inputKeys = Object.keys(input);
    const applied = inputKeys.filter((k) => sanitized[k] !== undefined).length;
    return { applied, skipped: inputKeys.length - applied };
  }

  subscribe(fn: RangeChangeListener): () => void {
    this.listeners.add(fn);
    fn(this.getOverrides());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    const snapshot = this.getOverrides();
    for (const fn of this.listeners) fn(snapshot);
  }
}
