import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ProportionValues } from '../state/sliderConfig.js';
import { buildTorso, buildContouredDome } from './parts/Torso.js';
import { buildHead, buildNeck } from './parts/Head.js';
import { addArm } from './parts/Arm.js';
import { addHand } from './parts/Hand.js';
import { addLeg } from './parts/Leg.js';

const UNIT_HEIGHT = 1.73;

export interface HumanoidPose {
  armRotation?: number;
}

function stretchTorsoWidth(
  geo: THREE.BufferGeometry,
  torsoLen: number,
  pelvisLen: number,
  tTop: number,
  widthMul: number,
): void {
  const totalLen = torsoLen + pelvisLen;
  const torsoStart = pelvisLen;
  const smoothFadeWidth = 0.10 * totalLen;
  const topY = pelvisLen + torsoLen * tTop;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const localY = v.y - torsoStart;
    if (localY <= 0) continue;
    const fadeStart = Math.max(0, topY - smoothFadeWidth);
    let mul: number;
    if (v.y >= topY) {
      mul = widthMul;
    } else if (v.y >= fadeStart) {
      const k = (v.y - fadeStart) / smoothFadeWidth;
      const s = k * k * (3 - 2 * k);
      mul = 1 + (widthMul - 1) * s;
    } else {
      mul = 1;
    }
    if (mul !== 1) v.x *= mul;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function stretchDomeWidth(geo: THREE.BufferGeometry, widthMul: number): void {
  if (Math.abs(widthMul - 1) < 1e-4) return;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.x *= widthMul;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export function buildHumanoidGeometry(v: ProportionValues, pose?: HumanoidPose): THREE.BufferGeometry {
  const g = (key: string, fallback = 1.0): number => (v[key] ?? fallback);
  const armRotation = pose?.armRotation ?? 0;
  const ankleY = 0.07;

  const upperArmLen = 0.30 * v.armLength * g('upperArmLength');
  const lowerArmLen = 0.33 * v.armLength * g('lowerArmLength');
  const shoulderR = 0.062 * v.armThickness * g('shoulderSize');
  const elbowR = 0.045 * v.armThickness * g('elbowSize');
  const wristR = 0.032 * v.armThickness * g('wristSize');
  const handLen = 0.17 * v.armLength * g('handSize');

  const upperLegLen = 0.45 * v.legLength * g('upperLegLength');
  const lowerLegLen = 0.40 * v.legLength * g('lowerLegLength');
  const hipR = 0.095 * v.legThickness * g('hipSize');
  const kneeR = 0.062 * v.legThickness * g('kneeSize');
  const ankleR = 0.040 * v.legThickness * g('ankleSize');
  const footLen = 0.22 * v.legLength * g('footSize');

  const upperLegSurfaceLen = upperLegLen + 2 * hipR;
  const lowerLegSurfaceLen = lowerLegLen + kneeR + ankleR;

  const legTopY = ankleY + lowerLegSurfaceLen + upperLegSurfaceLen - 2 * hipR;
  const pelvisHeight = 0.13 * g('pelvisHeight');
  const torsoBaseY = legTopY - 0.04 - pelvisHeight * 0.55;
  const torsoLen = 0.50 * v.torsoLength;
  const torsoTopY = torsoBaseY + torsoLen + pelvisHeight;
  const shoulderY = torsoTopY - 0.04;
  const neckLen = 0.10 * v.neckLength;
  const neckR = 0.045 * g('neckThickness');
  const headRadius = 0.115 * v.headSize;
  const headElong = g('headElongation');
  const headDepth = g('headDepth');
  const jawWidth = g('jawWidth');
  const chinSize = g('chinSize');
  const headCenterY = torsoTopY + neckLen + headRadius * 1.22 * headElong;

  const shoulderWidthMul = v.shoulderWidth;
  const shoulderX = 0.225 * shoulderWidthMul;
  const hipX = 0.105 * v.hipWidth;
  const torsoTopR = 0.18 * v.chest * (1 + 0.3 * shoulderWidthMul);
  const torsoBottomR = 0.14 * v.waist;
  const pelvicR = 0.16 * v.hipWidth * g('pelvisSize') * (0.95 + 0.05 * v.waist);
  const chestDepth = g('chestDepth');
  const waistTuck = g('waistTuck', 1.0);
  const waistDipCenter = g('waistDipCenter', 0.42);
  const waistDipWidth = g('waistDipWidth', 0.22);
  const spineCurve = g('spineCurve', 1.0);
  const chestProminence = g('chestProminence', 1.0);

  const parts: THREE.BufferGeometry[] = [];

  const upperShoulderWidthMul = Math.pow(shoulderWidthMul, 2.5);
  const torsoTopWidthMul = 0.6 + 0.4 * upperShoulderWidthMul;

  const torso = buildTorso({
    length: torsoLen,
    topRadius: torsoTopR,
    bottomRadius: torsoBottomR,
    pelvisLength: pelvisHeight,
    pelvisRadius: pelvicR,
    waistTuck,
    dipCenter: waistDipCenter,
    dipWidth: waistDipWidth,
    chestDepth,
    spineCurve,
    chestProminence,
  });
  stretchTorsoWidth(torso, torsoLen, pelvisHeight, 1.0, torsoTopWidthMul);
  torso.translate(0, torsoBaseY, 0);
  parts.push(torso);

  const topCap = buildContouredDome(torsoTopR, torsoTopR * 0.35, 1.0, spineCurve, chestProminence);
  stretchDomeWidth(topCap, torsoTopWidthMul);
  topCap.translate(0, torsoTopY, 0);
  parts.push(topCap);

  const bottomCap = buildContouredDome(pelvicR, pelvicR * 0.25, 0.0, spineCurve, chestProminence);
  bottomCap.rotateX(Math.PI);
  bottomCap.translate(0, torsoBaseY, 0);
  parts.push(bottomCap);

  const hipJointRadius = hipR * 0.95;
  const pelvisHalfWidth = Math.max(pelvicR * 1.02, hipX + 0.014) * 0.85;
  const hipJointX = Math.sign(hipX || 1) * Math.max(Math.abs(hipX), pelvisHalfWidth - pelvisHalfWidth * g('hipInset', 0.30));
  const hipJointY = torsoBaseY + pelvisHeight * 0.5 + pelvisHeight * 0.05;

  const neck = buildNeck(neckR, neckLen);
  neck.translate(0, torsoTopY, 0);
  parts.push(neck);

  const head = buildHead({
    radius: headRadius,
    elongation: headElong,
    depth: headDepth,
    jawWidth,
    chinSize,
  });
  head.translate(0, headCenterY, 0);
  parts.push(head);

  for (const side of [-1, 1]) {
    const { wristX, wristY } = addArm(parts, {
      side,
      shoulderX,
      shoulderY,
      shoulderR,
      upperArmLen,
      lowerArmLen,
      elbowR,
      wristR,
      rotation: armRotation,
    });
    addHand(parts, {
      x: wristX,
      y: wristY,
      wristR,
      handLen,
      side,
      rotation: armRotation,
    });

    addLeg(parts, {
      side,
      hipX: hipJointX,
      hipJointY,
      hipJointRadius,
      hipR,
      upperLegLen,
      lowerLegLen,
      kneeR,
      ankleR,
      footLen,
    });
  }

  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('Failed to merge humanoid geometry');

  merged.scale(v.height, v.height, v.height);
  merged.computeBoundingBox();
  const minY = merged.boundingBox?.min.y ?? 0;
  merged.translate(0, -minY, 0);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export function unitHeight(): number {
  return UNIT_HEIGHT;
}
