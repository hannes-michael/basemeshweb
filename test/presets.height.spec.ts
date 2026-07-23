import { describe, it, expect } from 'vitest';
import { buildHumanoidGeometry } from '../src/builder/HumanoidBuilder.js';
import { defaultValues } from '../src/state/sliderConfig.js';
import { PRESETS } from '../src/ui/Presets.js';
import { measureGeometry, CM, HEIGHT_TOLERANCE_M } from './helpers/measure.js';

const TARGETS: Record<string, { cm: number; label: string }> = {
  male: { cm: 188, label: 'man' },
  female: { cm: 170, label: 'woman' },
  child: { cm: 110, label: 'child' },
};

describe('preset target heights (real bounding box of built geometry)', () => {
  for (const name of Object.keys(TARGETS)) {
    const target = TARGETS[name];

    it(`${target.label} preset produces ~${target.cm} cm tall mesh`, () => {
      const v = { ...defaultValues(), ...PRESETS[name] };
      const geo = buildHumanoidGeometry(v);
      const { height } = measureGeometry(geo);
      expect(height * CM).toBeCloseTo(target.cm, 0);
      expect(Math.abs(height * CM - target.cm)).toBeLessThanOrEqual(
        HEIGHT_TOLERANCE_M * CM,
      );
    });
  }
});

describe('preset height ratios vs unit mesh', () => {
  for (const name of Object.keys(TARGETS)) {
    it(`${name} preset scales the unit mesh by its height multiplier`, () => {
      const patch = PRESETS[name];
      const v = { ...defaultValues(), ...patch, height: 1.0 };
      const unitGeo = buildHumanoidGeometry(v);
      const { height: unitH } = measureGeometry(unitGeo);

      const scaled = { ...defaultValues(), ...patch };
      const scaledGeo = buildHumanoidGeometry(scaled);
      const { height: scaledH } = measureGeometry(scaledGeo);

      expect(scaledH).toBeCloseTo(unitH * patch.height, 2);
    });
  }
});

describe('feet are planted at y=0', () => {
  for (const name of Object.keys(TARGETS)) {
    it(`${name} preset bounding box starts at y=0`, () => {
      const v = { ...defaultValues(), ...PRESETS[name] };
      const geo = buildHumanoidGeometry(v);
      geo.computeBoundingBox();
      expect(geo.boundingBox!.min.y).toBeCloseTo(0, 2);
    });
  }
});

describe('default (unmodified) mesh', () => {
  it('produces a non-empty, valid geometry with positive volume dimensions', () => {
    const geo = buildHumanoidGeometry(defaultValues());
    const dims = measureGeometry(geo);
    expect(dims.height).toBeGreaterThan(0);
    expect(dims.width).toBeGreaterThan(0);
    expect(dims.depth).toBeGreaterThan(0);
    expect(geo.attributes.position.count).toBeGreaterThan(0);
  });
});
