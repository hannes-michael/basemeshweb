import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Viewer } from './Viewer.js';

export type ViewName = 'front' | 'side' | 'top' | 'persp';

export class BlenderControls {
  readonly orbit: OrbitControls;
  private readonly viewer: Viewer;
  private readonly dom: HTMLElement;

  constructor(viewer: Viewer) {
    this.viewer = viewer;
    this.dom = viewer.renderer.domElement;

    const cam = viewer.perspectiveCamera;
    this.orbit = new OrbitControls(cam, this.dom);
    this.orbit.target.set(0, 0.95, 0);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.12;
    this.orbit.minDistance = 0.3;
    this.orbit.maxDistance = 40;
    this.orbit.screenSpacePanning = false;
    this.orbit.mouseButtons = {
      LEFT: null as unknown as THREE.MOUSE,
      MIDDLE: THREE.MOUSE.ROTATE,
      RIGHT: null as unknown as THREE.MOUSE,
    };

    const lookTarget = new THREE.Vector3(0, 0.95, 0);
    cam.position.set(2.4, 1.6, 2.8);
    cam.lookAt(lookTarget);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.dom.addEventListener('contextmenu', this.onContextMenu);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.dom.removeEventListener('contextmenu', this.onContextMenu);
    this.orbit.dispose();
  }

  setView(name: ViewName, invert = false): void {
    if (name === 'persp') {
      this.togglePerspective();
      return;
    }
    this.viewer.useOrthographic();
    this.orbit.object = this.viewer.activeCamera;
    const t = this.orbit.target;
    const dist = 5;
    let pos: THREE.Vector3;
    let up: THREE.Vector3;
    switch (name) {
      case 'front':
        pos = new THREE.Vector3(0, t.y, invert ? -dist : dist);
        up = new THREE.Vector3(0, 1, 0);
        break;
      case 'side':
        pos = new THREE.Vector3(invert ? -dist : dist, t.y, 0);
        up = new THREE.Vector3(0, 1, 0);
        break;
      case 'top':
        pos = new THREE.Vector3(0, t.y + dist, invert ? -0.0001 : 0.0001);
        up = new THREE.Vector3(0, 0, invert ? 1 : -1);
        break;
    }
    this.placeCamera(pos, t, up);
  }

  togglePerspective(): void {
    if (this.viewer.isOrthographic()) {
      this.viewer.usePerspective();
    } else {
      this.viewer.useOrthographic();
    }
    this.orbit.object = this.viewer.activeCamera;
    this.orbit.update();
  }

  frameSelected(): void {
    const mesh = this.viewer.mesh;
    const bbox = new THREE.Box3().setFromObject(mesh);
    if (bbox.isEmpty()) return;
    const center = bbox.getCenter(new THREE.Vector3());
    const size = bbox.getSize(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z) * 0.55 + 0.05;
    this.orbit.target.copy(center);
    const cam = this.viewer.activeCamera;
    if (cam instanceof THREE.PerspectiveCamera) {
      const fovRad = (cam.fov * Math.PI) / 180;
      const dist = radius / Math.sin(fovRad / 2);
      const dir = new THREE.Vector3().subVectors(cam.position, center).normalize();
      if (dir.lengthSq() < 0.0001) dir.set(1, 0.6, 1).normalize();
      cam.position.copy(center.clone().add(dir.multiplyScalar(dist)));
      cam.up.set(0, 1, 0);
    } else if (cam instanceof THREE.OrthographicCamera) {
      const aspect = (cam.right - cam.left) / (cam.top - cam.bottom);
      const orthoSizeY = radius;
      const orthoSizeX = radius * aspect;
      const half = Math.max(orthoSizeX, orthoSizeY);
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.updateProjectionMatrix();
      const dir = new THREE.Vector3().subVectors(cam.position, center);
      if (dir.lengthSq() < 0.0001) dir.set(1, 0.6, 1);
      dir.normalize();
      cam.position.copy(center.clone().add(dir.multiplyScalar(radius * 2.2)));
      cam.up.set(0, 1, 0);
    }
    cam.lookAt(center);
    this.orbit.update();
  }

  private placeCamera(pos: THREE.Vector3, target: THREE.Vector3, up: THREE.Vector3): void {
    const cam = this.viewer.activeCamera;
    cam.position.copy(pos);
    cam.up.copy(up);
    cam.lookAt(target);
    this.orbit.update();
  }

  private onContextMenu = (e: Event) => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.orbit.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
      return;
    }
    if (this.isFormField(e.target)) return;

    switch (e.code) {
      case 'Numpad1':
        e.preventDefault();
        this.setView('front', e.ctrlKey);
        break;
      case 'Numpad3':
        e.preventDefault();
        this.setView('side', e.ctrlKey);
        break;
      case 'Numpad7':
        e.preventDefault();
        this.setView('top', e.ctrlKey);
        break;
      case 'Numpad5':
        e.preventDefault();
        this.togglePerspective();
        break;
      case 'NumpadDecimal':
      case 'Period':
        e.preventDefault();
        this.frameSelected();
        break;
      default:
        break;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.orbit.mouseButtons.MIDDLE = THREE.MOUSE.ROTATE;
    }
  };

  private isFormField(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return (
      tag === 'input' ||
      tag === 'textarea' ||
      tag === 'select' ||
      target.isContentEditable
    );
  }
}
