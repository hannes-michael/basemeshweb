import * as THREE from 'three';

export interface HeadParams {
  radius: number;
  elongation: number;
  depth: number;
  jawWidth: number;
  chinSize: number;
}

export function buildHead(p: HeadParams): THREE.BufferGeometry {
  const safeR = Math.max(0.02, p.radius);
  const head = new THREE.SphereGeometry(safeR, 48, 48);

  const elongY = 1.22 * p.elongation;
  const scaleZ = 0.92 * p.depth;
  const scaleX = 0.92;

  const jawW = p.jawWidth;
  const chinS = p.chinSize;

  const pos = head.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    const nx = v.x / safeR;
    const ny = v.y / safeR;
    const nz = v.z / safeR;

    v.y *= elongY;
    v.z *= scaleZ;
    v.x *= scaleX;

    const lowerFaceFalloff = THREE.MathUtils.smoothstep(ny, -1.0, -0.1);

    const jawScale = 0.88 + 0.12 * jawW * (1.0 - lowerFaceFalloff * 0.75);
    v.x *= jawScale;

    const front = THREE.MathUtils.clamp(nz / Math.max(0.001, Math.sqrt(nx * nx + nz * nz)), -1, 1);
    const frontness = THREE.MathUtils.smoothstep(front, -0.2, 0.9);

    const faceFlatten = 0.82 + 0.18 * frontness;
    v.z *= faceFlatten;

    const browRidge = THREE.MathUtils.smoothstep(ny, 0.05, 0.35) * (1.0 - THREE.MathUtils.smoothstep(ny, 0.35, 0.6));
    v.z += 0.018 * safeR * frontness * browRidge;

    const occipitalBulge = THREE.MathUtils.smoothstep(-front, -0.2, 0.4) * (1.0 - THREE.MathUtils.smoothstep(ny, 0.1, 0.5));
    v.z -= 0.022 * safeR * occipitalBulge;

    const chinProj = 1.0 - THREE.MathUtils.smoothstep(ny, -0.6, 0.2);
    const chinFront = frontness * chinProj;
    v.z += 0.050 * safeR * chinS * chinFront;

    v.x *= 1.0 - 0.30 * chinFront * THREE.MathUtils.clamp(chinS - 1.0, 0, 1);

    const sharpness = Math.pow(Math.max(0, frontness), 2.2);
    v.y -= 0.02 * safeR * (1.0 - sharpness);

    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  head.computeVertexNormals();
  return head;
}

export function buildNeck(radius: number, length: number): THREE.BufferGeometry {
  const r = Math.max(0.01, radius);
  const l = Math.max(0.0, length);
  const neck = new THREE.CapsuleGeometry(r, l, 10, 20);
  neck.translate(0, l * 0.5, 0);
  return neck;
}
