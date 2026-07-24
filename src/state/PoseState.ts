export type PoseChangeListener = (armRotation: number) => void;

const STORAGE_KEY = 'basemeshweb.pose.v1';
const DEFAULT_ARM_ROTATION = 0;

function loadStored(storage?: Storage): number | null {
  const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!s) return null;
  try {
    const raw = s.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed === 'number' && Number.isFinite(parsed)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export class PoseState {
  private armRotation: number;
  private readonly listeners = new Set<PoseChangeListener>();
  private readonly storage: Storage | null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly debounceMs = 300;

  constructor(storage?: Storage) {
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.armRotation = this.storage ? (loadStored(this.storage) ?? DEFAULT_ARM_ROTATION) : DEFAULT_ARM_ROTATION;
    this.scheduleSave();
  }

  getArmRotation(): number {
    return this.armRotation;
  }

  setArmRotation(value: number): void {
    const clamped = Math.min(1, Math.max(-1, value));
    if (clamped === this.armRotation) return;
    this.armRotation = clamped;
    this.emit();
    this.scheduleSave();
  }

  reset(): void {
    this.setArmRotation(DEFAULT_ARM_ROTATION);
  }

  subscribe(fn: PoseChangeListener): () => void {
    this.listeners.add(fn);
    fn(this.armRotation);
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
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.armRotation));
    } catch {
      // ignore
    }
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.armRotation);
  }
}
