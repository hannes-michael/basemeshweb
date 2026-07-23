import * as THREE from 'three';
import { buildDome } from './geometryUtils.js';

export interface FootParams {
  x: number;
  ankleY: number;
  ankleR: number;
  footLen: number;
}

export function addFoot(parts: THREE.BufferGeometry[], p: FootParams): void {
  const ankleJointR = p.ankleR * 1.08;
  const footBaseY = p.ankleY - ankleJointR * 1.05;
  const footH = Math.max(ankleJointR * 2.2, p.ankleR * 2.4);
  const toeZ = p.ankleR * 1.2;
  const totalLen = p.footLen + toeZ;
  const halfW = p.ankleR * 1.05;
  const heelW = p.ankleR * 0.9;

  const profile: THREE.Vector2[] = [];
  const segments = 18;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = footH * (1 - t);
    const half = halfW + (heelW - halfW) * Math.pow(t, 1.6);
    profile.push(new THREE.Vector2(half, y));
  }
  const heel = new THREE.LatheGeometry(profile, 28);
  heel.translate(p.x, footBaseY, 0);
  parts.push(heel);

  const heelTopR = profile[0].x;
  const heelTopCap = buildDome(heelTopR, heelTopR * 0.4);
  heelTopCap.translate(p.x, footBaseY + footH, 0);
  parts.push(heelTopCap);

  const heelBottomR = profile[segments].x;
  const heelBottomCap = new THREE.CircleGeometry(heelBottomR, 28);
  heelBottomCap.rotateX(-Math.PI / 2);
  heelBottomCap.translate(p.x, footBaseY, 0);
  parts.push(heelBottomCap);

  const ballH = footH * 0.8;
  const footShape = roundTopBox(
    new THREE.BoxGeometry(halfW * 2, ballH, totalLen, 4, 2, 6),
    0.3,
  );
  const fp = footShape.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const halfLen = totalLen / 2;
  const halfBallH = ballH / 2;
  for (let i = 0; i < fp.count; i++) {
    v.fromBufferAttribute(fp, i);
    const onBottom = v.y <= -halfBallH + 0.0001;
    if (!onBottom && v.z > 0) {
      const t = v.z / halfLen;
      v.y *= 1 - 0.6 * Math.pow(t, 2);
      v.x *= 1 - 0.35 * Math.pow(t, 2);
    }
    fp.setXYZ(i, v.x, v.y, v.z);
  }
  fp.needsUpdate = true;
  footShape.computeVertexNormals();
  footShape.translate(p.x, footBaseY + halfBallH, halfLen - totalLen * 0.25);
  parts.push(footShape);
}

function roundTopBox(geo: THREE.BoxGeometry, amount: number): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const half = new THREE.Vector3(
    (geo.parameters.width as number) / 2,
    (geo.parameters.height as number) / 2,
    (geo.parameters.depth as number) / 2,
  );
  const a = Math.min(amount, half.x * 0.49, half.y * 0.49, half.z * 0.49);
  const inner = new THREE.Vector3(half.x - a, half.y - a, half.z - a);
  const v = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (v.y <= -half.y + 0.0001) continue;
    q.set(Math.abs(v.x) - inner.x, Math.abs(v.y) - inner.y, Math.abs(v.z) - inner.z);
    q.x = Math.max(0, q.x);
    q.y = Math.max(0, q.y);
    q.z = Math.max(0, q.z);
    const outDist = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z);
    const push = Math.max(0, outDist - a);
    if (push > 0) {
      const scale = 1 - push / outDist;
      v.x = Math.sign(v.x) * (Math.abs(v.x) - q.x * (1 - scale));
      v.y = Math.sign(v.y) * (Math.abs(v.y) - q.y * (1 - scale));
      v.z = Math.sign(v.z) * (Math.abs(v.z) - q.z * (1 - scale));
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
