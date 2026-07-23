import * as THREE from 'three';
import { buildDome } from './geometryUtils.js';

export interface TorsoParams {
  length: number;
  topRadius: number;
  bottomRadius: number;
  pelvisLength: number;
  pelvisRadius: number;
  waistTuck: number;
  dipCenter: number;
  dipWidth: number;
  chestDepth: number;
  spineCurve: number;
  chestProminence: number;
}

export function buildTorso(p: TorsoParams): THREE.BufferGeometry {
  const totalLen = p.length + p.pelvisLength;
  const profile: THREE.Vector2[] = [];
  const segments = 32;
  const torsoFrac = p.length / totalLen;
  const pelvisFrac = 1 - torsoFrac;
  const dipCenter = pelvisFrac + torsoFrac * p.dipCenter;
  const dipWidth = p.dipWidth * torsoFrac;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = t * totalLen;
    let r: number;
    if (t >= pelvisFrac) {
      const tt = (t - pelvisFrac) / torsoFrac;
      const baseR = p.bottomRadius + (p.topRadius - p.bottomRadius) * tt;
      const dip = Math.exp(-Math.pow((t - dipCenter) / dipWidth, 2)) * 0.025 * p.waistTuck;
      r = Math.max(0.04, baseR - dip);
      r *= 0.85 + 0.15 * p.chestDepth;
    } else {
      const pt = t / pelvisFrac;
      const startR = p.pelvisRadius;
      const endR = p.bottomRadius * (0.85 + 0.15 * p.chestDepth);
      const hipBulge = Math.sin(Math.PI * pt) * 0.04;
      r = Math.max(0.04, startR + (endR - startR) * pt + hipBulge);
    }
    profile.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(profile, 48);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = v.y / totalLen;
    applyTorsoCrossSection(v, t, p.spineCurve, p.chestProminence);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function applyTorsoCrossSection(
  v: THREE.Vector3,
  t: number,
  spineCurve: number,
  chestProminence: number,
): void {
  const flatness = 0.74;
  v.z *= flatness;

  const chestCenter = 0.72;
  const chestWidth = 0.20;
  const chestBell = Math.exp(-Math.pow((t - chestCenter) / chestWidth, 2));
  const chestPush = chestBell * 0.04 * chestProminence;
  v.z += chestPush;

  const spineCenter = 0.78;
  const spineWidth = 0.22;
  const spineBell = Math.exp(-Math.pow((t - spineCenter) / spineWidth, 2));
  const spineTuck = spineBell * -0.05 * spineCurve;
  if (v.z < 0) {
    v.z += spineTuck;
  } else {
    v.z += spineTuck * 0.35;
  }

  const lowerBackCenter = 0.18;
  const lowerBackWidth = 0.20;
  const lowerBackBell = Math.exp(-Math.pow((t - lowerBackCenter) / lowerBackWidth, 2));
  const lowerBackPush = lowerBackBell * 0.025 * spineCurve;
  if (v.z < 0) {
    v.z += lowerBackPush;
  }

  const bellyCenter = 0.30;
  const bellyWidth = 0.18;
  const bellyBell = Math.exp(-Math.pow((t - bellyCenter) / bellyWidth, 2));
  const bellyPush = bellyBell * -0.012 * spineCurve;
  if (v.z > 0) {
    v.z += bellyPush;
  }
}

export function buildContouredDome(
  radius: number,
  height: number,
  tAtTorso: number,
  spineCurve: number,
  chestProminence: number,
): THREE.BufferGeometry {
  const geo = buildDome(radius, height);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    applyTorsoCrossSection(v, tAtTorso, spineCurve, chestProminence);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
