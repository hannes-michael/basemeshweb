import * as THREE from 'three';
import type { BufferGeometry } from 'three';

export interface Dimensions {
  height: number;
  width: number;
  depth: number;
}

export function measureGeometry(geo: BufferGeometry): Dimensions {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb || bb.isEmpty()) return { height: 0, width: 0, depth: 0 };
  const size = new THREE.Vector3();
  bb.getSize(size);
  return {
    height: size.y,
    width: size.x,
    depth: size.z,
  };
}

export const CM = 100;
export const HEIGHT_TOLERANCE_M = 0.01;
