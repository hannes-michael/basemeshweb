import { defaultValues, clampValues, type ProportionValues, type RangeProvider } from './sliderConfig.js';
import { SliderRangeStore } from './SliderRangeStore.js';

export type ChangeListener = (values: ProportionValues) => void;

const VALUE_STORAGE_KEY = 'basemeshweb.values.v1';

function loadStoredValues(storage?: Storage): Partial<ProportionValues> | null {
  const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!s) return null;
  try {
    const raw = s.getItem(VALUE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const out: Partial<ProportionValues> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
    return out;
  } catch {
    return null;
  }
}

export class ProportionState {
  private values: ProportionValues;
  private listeners = new Set<ChangeListener>();
  private readonly rangeProvider?: RangeProvider;
  private readonly storage: Storage | null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly debounceMs = 300;

  constructor(initial?: Partial<ProportionValues>, rangeProvider?: RangeProvider, storage?: Storage) {
    this.rangeProvider = rangeProvider;
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const stored = this.storage ? loadStoredValues(this.storage) : null;
    const merged = { ...defaultValues(), ...(stored ?? {}), ...(initial ?? {}) };
    this.values = clampValues(merged as ProportionValues, rangeProvider);
    this.scheduleSave();
  }

  get(): ProportionValues {
    return { ...this.values };
  }

  getOne(key: string): number {
    return this.values[key];
  }

  set(key: string, value: number): void {
    const next: ProportionValues = { ...this.values, [key]: value };
    this.values = clampValues(next, this.rangeProvider);
    this.emit();
    this.scheduleSave();
  }

  setAll(patch: Partial<ProportionValues>): void {
    this.values = clampValues({ ...this.values, ...patch } as ProportionValues, this.rangeProvider);
    this.emit();
    this.scheduleSave();
  }

  reset(): void {
    this.values = clampValues(defaultValues(), this.rangeProvider);
    this.emit();
    this.scheduleSave();
  }

  reclamp(): void {
    const next = clampValues(this.values, this.rangeProvider);
    const before = JSON.stringify(this.values);
    const after = JSON.stringify(next);
    if (before === after) return;
    this.values = next;
    this.emit();
    this.scheduleSave();
  }

  subscribe(fn: ChangeListener): () => void {
    this.listeners.add(fn);
    fn(this.get());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private scheduleSave(): void {
    if (!this.storage) return;
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.persist(), this.debounceMs);
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(VALUE_STORAGE_KEY, JSON.stringify(this.values));
    } catch {
      // ignore quota / serialization errors
    }
  }

  private emit(): void {
    const snapshot = this.get();
    for (const fn of this.listeners) fn(snapshot);
  }
}

export { SliderRangeStore };
