import { SLIDER_CONFIG } from '../state/sliderConfig.js';
import type { ProportionState } from '../state/ProportionState.js';

export const PRESETS: Record<string, Record<string, number>> = {
  male: {
    height: 0.90,
    shoulderWidth: 1.2,
    hipWidth: 0.92,
    armLength: 1.05,
    legLength: 1.05,
    armThickness: 1.25,
    legThickness: 1.2,
    headSize: 0.92,
    neckLength: 1.05,
    chest: 1.2,
    waist: 1.0,
    torsoLength: 1.08,
    shoulderSize: 1.15,
    handSize: 1.1,
    chestDepth: 1.1,
    pelvisSize: 0.95,
    spineCurve: 0.85,
    chestProminence: 0.85,
  },
  female: {
    height: 0.87,
    shoulderWidth: 0.88,
    hipWidth: 1.12,
    armLength: 0.96,
    legLength: 1.0,
    armThickness: 0.82,
    legThickness: 0.9,
    headSize: 0.96,
    neckLength: 1.1,
    chest: 0.95,
    waist: 0.86,
    torsoLength: 0.95,
    pelvisSize: 1.15,
    hipSize: 1.1,
    waistTuck: 1.3,
    waistDipCenter: 0.40,
    waistDipWidth: 0.24,
    spineCurve: 1.25,
    chestProminence: 1.3,
  },
  child: {
    height: 0.64,
    shoulderWidth: 0.85,
    hipWidth: 0.85,
    armLength: 0.85,
    legLength: 0.78,
    armThickness: 0.78,
    legThickness: 0.82,
    headSize: 1.35,
    neckLength: 0.65,
    chest: 0.88,
    waist: 0.92,
    torsoLength: 0.85,
    headElongation: 0.9,
    handSize: 0.85,
    footSize: 0.8,
    spineCurve: 0.6,
    chestProminence: 0.6,
  },
};

export function applyPreset(state: ProportionState, name: keyof typeof PRESETS): void {
  const patch = PRESETS[name];
  if (!patch) return;
  state.setAll(patch);
}

export function randomize(state: ProportionState): void {
  const patch: Record<string, number> = {};
  for (const s of SLIDER_CONFIG) {
    const range = s.max - s.min;
    const jitter = (Math.random() - 0.5) * range * 0.4;
    patch[s.key] = Math.min(s.max, Math.max(s.min, s.default + jitter));
  }
  state.setAll(patch);
}
