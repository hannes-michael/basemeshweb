import type { ProportionState } from '../state/ProportionState.js';
import type { SliderRangeStore, RangeOverrides } from '../state/SliderRangeStore.js';
import { SLIDER_CONFIG, defaultValues, clampValues, type ProportionValues } from '../state/sliderConfig.js';

export interface ConfigFile {
  version: 1;
  values: ProportionValues;
  ranges: RangeOverrides;
}

export interface ImportResult {
  ok: boolean;
  error?: string;
  valuesApplied?: number;
  rangesApplied?: number;
  rangesSkipped?: number;
}

const CONFIG_VERSION = 1;

export function buildConfig(state: ProportionState, rangeStore: SliderRangeStore): ConfigFile {
  return {
    version: CONFIG_VERSION,
    values: state.get(),
    ranges: rangeStore.getOverrides(),
  };
}

export function serializeConfig(config: ConfigFile): string {
  return JSON.stringify(config, null, 2);
}

export function parseConfig(text: string): ConfigFile | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== CONFIG_VERSION) return null;
  if (!obj.values || typeof obj.values !== 'object' || Array.isArray(obj.values)) return null;
  if (!obj.ranges || typeof obj.ranges !== 'object' || Array.isArray(obj.ranges)) return null;
  const values: ProportionValues = {};
  for (const [k, v] of Object.entries(obj.values as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v)) values[k] = v;
  }
  const ranges: RangeOverrides = {};
  for (const [k, v] of Object.entries(obj.ranges as Record<string, unknown>)) {
    const cfg = SLIDER_CONFIG.find((s) => s.key === k);
    if (!cfg) continue;
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const ro = v as Record<string, unknown>;
    const entry: { min?: number; max?: number } = {};
    if (typeof ro.min === 'number' && Number.isFinite(ro.min)) entry.min = ro.min;
    if (typeof ro.max === 'number' && Number.isFinite(ro.max)) entry.max = ro.max;
    if (entry.min !== undefined || entry.max !== undefined) ranges[k] = entry;
  }
  return { version: CONFIG_VERSION, values, ranges };
}

export function applyConfig(
  config: ConfigFile,
  state: ProportionState,
  rangeStore: SliderRangeStore,
): ImportResult {
  const validKeys = new Set(SLIDER_CONFIG.map((s) => s.key));
  const filteredValues: Partial<ProportionValues> = {};
  let valuesApplied = 0;
  for (const [k, v] of Object.entries(config.values)) {
    if (validKeys.has(k)) {
      filteredValues[k] = v;
      valuesApplied++;
    }
  }
  const rangeResult = rangeStore.importRanges(config.ranges);
  const base = { ...defaultValues(), ...(state.get()), ...filteredValues };
  const clamped = clampValues(base as ProportionValues, (key) => {
    const r = rangeStore.getEffectiveRange(key);
    return r ?? { min: 0, max: 1 };
  });
  state.setAll(clamped);
  return {
    ok: true,
    valuesApplied,
    rangesApplied: rangeResult.applied,
    rangesSkipped: rangeResult.skipped,
  };
}

export function exportConfigFile(state: ProportionState, rangeStore: SliderRangeStore, filename = 'basemeshweb-config.json'): void {
  const config = buildConfig(state, rangeStore);
  const text = serializeConfig(config);
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function importConfigFromFile(
  file: File,
  state: ProportionState,
  rangeStore: SliderRangeStore,
): Promise<ImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const config = parseConfig(text);
      if (!config) {
        resolve({ ok: false, error: 'Invalid or unreadable config file' });
        return;
      }
      try {
        const result = applyConfig(config, state, rangeStore);
        resolve(result);
      } catch (err) {
        resolve({ ok: false, error: err instanceof Error ? err.message : 'Unknown error' });
      }
    };
    reader.onerror = () => resolve({ ok: false, error: 'Failed to read file' });
    reader.readAsText(file);
  });
}
