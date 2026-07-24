import * as THREE from 'three';

export interface ArmParams {
  side: number;
  shoulderX: number;
  shoulderY: number;
  shoulderR: number;
  upperArmLen: number;
  lowerArmLen: number;
  elbowR: number;
  wristR: number;
  rotation: number;
}

export interface ArmResult {
  wristX: number;
  wristY: number;
}

export function addArm(parts: THREE.BufferGeometry[], p: ArmParams): ArmResult {
  const sx = p.side * p.shoulderX;

  addShoulderJoint(parts, sx, p.shoulderY, p.shoulderR);

  const uaCenter = sx + p.side * (p.shoulderR + p.upperArmLen / 2 + p.elbowR * 0.3);
  const upperArm = new THREE.CylinderGeometry(p.shoulderR * 1.02, p.elbowR * 0.98, p.upperArmLen, 18, 1);
  upperArm.rotateZ(p.side * Math.PI / 2);
  upperArm.translate(uaCenter, p.shoulderY, 0);
  parts.push(upperArm);

  const elbowY = p.shoulderY - 0.015;
  const elbowX = sx + p.side * (p.shoulderR + p.upperArmLen + p.elbowR * 0.3);
  const elbow = new THREE.SphereGeometry(p.elbowR * 1.04, 10, 8);
  elbow.translate(elbowX, elbowY, 0);
  parts.push(elbow);

  const laCenter = elbowX + p.side * (p.elbowR + p.lowerArmLen / 2 + p.wristR * 0.3);
  const lowerArm = new THREE.CylinderGeometry(p.elbowR, p.wristR, p.lowerArmLen, 18, 1);
  lowerArm.rotateZ(p.side * Math.PI / 2);
  lowerArm.translate(laCenter, elbowY, 0);
  parts.push(lowerArm);

  const wristX = elbowX + p.side * (p.elbowR + p.lowerArmLen + p.wristR * 0.3);
  const wristY = elbowY;

  if (Math.abs(p.rotation) > 1e-9) {
    const angle = p.side * p.rotation * Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const pivotX = sx;
    const pivotY = p.shoulderY;

    for (let i = parts.length - 3; i < parts.length; i++) {
      const g = parts[i];
      g.translate(-pivotX, -pivotY, 0);
      g.rotateZ(angle);
      g.translate(pivotX, pivotY, 0);
    }

    const dx = wristX - pivotX;
    const dy = wristY - pivotY;
    return {
      wristX: pivotX + dx * cos - dy * sin,
      wristY: pivotY + dx * sin + dy * cos,
    };
  }

  return { wristX, wristY };
}

function addShoulderJoint(
  parts: THREE.BufferGeometry[],
  x: number,
  y: number,
  shoulderR: number,
): void {
  const shoulder = new THREE.SphereGeometry(shoulderR * 1.05, 12, 10);
  shoulder.scale(1.0, 0.82, 0.95);
  shoulder.translate(x, y, 0);
  parts.push(shoulder);
}
