import * as THREE from 'three';

export function buildDome(radius: number, height: number): THREE.BufferGeometry {
  const safeR = Math.max(0.001, radius);
  const safeH = Math.max(0.001, height);
  const profile: THREE.Vector2[] = [];
  const segments = 16;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = safeH * t;
    const r = safeR * Math.sqrt(1 - t * t);
    profile.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(profile, 32);
}

export function roundBox(geo: THREE.BoxGeometry, amount: number): THREE.BufferGeometry {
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
