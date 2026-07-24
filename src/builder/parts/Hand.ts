import * as THREE from 'three';
import { roundBox } from './geometryUtils.js';

export interface HandParams {
  x: number;
  y: number;
  wristR: number;
  handLen: number;
  side: number;
  rotation: number;
}

export function addHand(parts: THREE.BufferGeometry[], p: HandParams): void {
  const palmW = p.wristR * 2.0;
  const palmH = p.wristR * 0.85;
  const palmD = p.handLen * 0.5;

  const handParts: THREE.BufferGeometry[] = [];

  const wristBlend = new THREE.SphereGeometry(p.wristR * 1.02, 18, 14);
  wristBlend.scale(1.0, 0.9, 1.0);
  handParts.push(wristBlend);

  const palm = roundBox(new THREE.BoxGeometry(palmW, palmH, palmD, 3, 2, 4), 0.35);
  palm.translate(0, -palmH * 0.15, palmD * 0.5);
  handParts.push(palm);

  const mittenW = palmW * 1.05;
  const mittenH = palmH * 0.8;
  const mittenD = p.handLen * 0.55;
  const mitten = roundBox(new THREE.BoxGeometry(mittenW, mittenH, mittenD, 3, 2, 5), 0.4);
  mitten.translate(0, -palmH * 0.15, palmD + mittenD / 2);
  handParts.push(mitten);

  const thumbSign = p.side === 1 ? -1 : 1;
  const thumbW = palmW * 0.45;
  const thumbH = palmH * 0.75;
  const thumbD = p.handLen * 0.4;
  const thumb = roundBox(new THREE.BoxGeometry(thumbW, thumbH, thumbD, 3, 2, 4), 0.45);
  thumb.rotateY(thumbSign * 0.6);
  thumb.translate(thumbSign * palmW * 0.6, -palmH * 0.1, palmD * 0.55);
  handParts.push(thumb);

  const handYRot = p.side === 1 ? Math.PI / 2 : -Math.PI / 2;
  for (const g of handParts) {
    g.rotateY(handYRot);
    g.translate(p.x, p.y, 0);
    parts.push(g);
  }

  if (Math.abs(p.rotation) > 1e-9) {
    const angle = p.side * p.rotation * Math.PI / 2;
    const start = parts.length - handParts.length;
    for (let i = start; i < parts.length; i++) {
      const g = parts[i];
      g.translate(-p.x, -p.y, 0);
      g.rotateZ(angle);
      g.translate(p.x, p.y, 0);
    }
  }
}
