import * as THREE from 'three';
import { addFoot, type FootParams } from './Foot.js';

export interface LegParams {
  side: number;
  hipX: number;
  hipJointY: number;
  hipJointRadius: number;
  hipR: number;
  upperLegLen: number;
  lowerLegLen: number;
  kneeR: number;
  ankleR: number;
  footLen: number;
}

export interface LegResult {
  ankleY2: number;
  ankleR: number;
  footLen: number;
}

export function addLeg(parts: THREE.BufferGeometry[], p: LegParams): LegResult {
  const hx = p.side * p.hipX;

  addHipJoint(parts, hx, p.hipJointY, p.hipJointRadius);

  const upperLegCenterY = p.hipJointY - p.hipJointRadius - p.upperLegLen / 2 + p.kneeR * 0.3;
  const upperLeg = new THREE.CylinderGeometry(p.hipR, p.kneeR, p.upperLegLen, 18, 1);
  upperLeg.translate(hx, upperLegCenterY, 0);
  parts.push(upperLeg);

  const kneeY = upperLegCenterY - p.upperLegLen / 2 - p.kneeR * 0.3;
  const knee = new THREE.SphereGeometry(p.kneeR * 1.05, 10, 8);
  knee.translate(hx, kneeY, 0);
  parts.push(knee);

  const lowerLegCenterY = kneeY - p.kneeR - p.lowerLegLen / 2 + p.ankleR * 0.3;
  const lowerLeg = new THREE.CylinderGeometry(p.kneeR, p.ankleR * 0.95, p.lowerLegLen, 18, 1);
  lowerLeg.translate(hx, lowerLegCenterY, 0);
  parts.push(lowerLeg);

  const ankleY2 = lowerLegCenterY - p.lowerLegLen / 2 - p.ankleR * 0.3;
  const ankle = new THREE.SphereGeometry(p.ankleR * 1.08, 10, 8);
  ankle.translate(hx, ankleY2, 0);
  parts.push(ankle);

  const footParams: FootParams = {
    x: hx,
    ankleY: ankleY2,
    ankleR: p.ankleR,
    footLen: p.footLen,
  };
  addFoot(parts, footParams);

  return { ankleY2, ankleR: p.ankleR, footLen: p.footLen };
}

function addHipJoint(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  hipR: number,
): void {
  const hip = new THREE.SphereGeometry(hipR, 12, 10);
  hip.scale(1.0, 0.92, 1.05);
  hip.translate(x, y, 0);
  parts.push(hip);
}
