import * as THREE from 'three';
import { GridHelper, AxesHelper, HemisphereLight, DirectionalLight, PCFSoftShadowMap, Color, MeshStandardMaterial, DoubleSide } from 'three';
import { buildHumanoidGeometry, type HumanoidPose } from '../builder/HumanoidBuilder.js';
import type { ProportionValues } from '../state/sliderConfig.js';

export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly perspectiveCamera: THREE.PerspectiveCamera;
  readonly orthographicCamera: THREE.OrthographicCamera;

  readonly mesh: THREE.Mesh;
  private currentCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private frame: number | null = null;
  private resizeObserver: ResizeObserver;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    this.scene.background = new Color('#1f2230');

    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    this.perspectiveCamera = new THREE.PerspectiveCamera(40, aspect, 0.05, 200);
    this.perspectiveCamera.position.set(2.4, 1.6, 2.8);

    const orthoSize = 1.8;
    this.orthographicCamera = new THREE.OrthographicCamera(
      -orthoSize * aspect,
      orthoSize * aspect,
      orthoSize,
      -orthoSize,
      -50,
      100,
    );
    this.orthographicCamera.position.set(2.4, 1.6, 2.8);

    this.currentCamera = this.perspectiveCamera;

    const ambient = new HemisphereLight(0xbcd4ff, 0x4a3520, 0.55);
    this.scene.add(ambient);

    const key = new DirectionalLight(0xffffff, 2.8);
    key.position.set(3, 5, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 30;
    key.shadow.camera.left = -3;
    key.shadow.camera.right = 3;
    key.shadow.camera.top = 3;
    key.shadow.camera.bottom = -3;
    key.shadow.bias = -0.0004;
    this.scene.add(key);

    const fill = new DirectionalLight(0x9bb8ff, 0.7);
    fill.position.set(-4, 2, -2);
    this.scene.add(fill);

    const grid = new GridHelper(10, 20, 0x3a4055, 0x2b3040);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.65;
    this.scene.add(grid);

    const axes = new AxesHelper(0.6);
    axes.position.set(0, 0.001, 0);
    this.scene.add(axes);

    const groundMat = new MeshStandardMaterial({
      color: 0x262a36,
      roughness: 0.95,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.001;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const meshMat = new MeshStandardMaterial({
      color: 0xe7c9a9,
      roughness: 0.65,
      metalness: 0.0,
      side: DoubleSide,
      flatShading: false,
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), meshMat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(canvas);

    this.handleResize();
  }

  setMesh(values: ProportionValues, pose?: HumanoidPose): void {
    const next = buildHumanoidGeometry(values, pose);
    const old = this.mesh.geometry;
    this.mesh.geometry = next;
    if (old && old !== next) old.dispose();
  }

  buildGeometry(values: ProportionValues, pose?: HumanoidPose): THREE.BufferGeometry {
    return buildHumanoidGeometry(values, pose);
  }

  get activeCamera(): THREE.PerspectiveCamera | THREE.OrthographicCamera {
    return this.currentCamera;
  }

  getDimensions(): { height: number; width: number } {
    const box = new THREE.Box3().setFromObject(this.mesh);
    if (box.isEmpty()) return { height: 0, width: 0 };
    const size = box.getSize(new THREE.Vector3());
    return {
      height: Math.round(size.y * 1000) / 1000,
      width: Math.round(size.x * 1000) / 1000,
    };
  }

  usePerspective(): void {
    if (this.currentCamera === this.perspectiveCamera) return;
    this.currentCamera = this.perspectiveCamera;
  }

  useOrthographic(): void {
    if (this.currentCamera === this.orthographicCamera) return;
    this.currentCamera = this.orthographicCamera;
  }

  isOrthographic(): boolean {
    return this.currentCamera === this.orthographicCamera;
  }

  start(): void {
    if (this.frame !== null) return;
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      this.renderer.render(this.scene, this.currentCamera);
    };
    this.frame = requestAnimationFrame(loop);
  }

  dispose(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.resizeObserver.disconnect();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.renderer.dispose();
  }

  handleResize(): void {
    const canvas = this.renderer.domElement;
    const w = canvas.clientWidth || 800;
    const h = canvas.clientHeight || 600;
    const aspect = w / Math.max(1, h);
    this.perspectiveCamera.aspect = aspect;
    this.perspectiveCamera.updateProjectionMatrix();

    const orthoSize = Math.max(0.5, 1.8);
    this.orthographicCamera.left = -orthoSize * aspect;
    this.orthographicCamera.right = orthoSize * aspect;
    this.orthographicCamera.top = orthoSize;
    this.orthographicCamera.bottom = -orthoSize;
    this.orthographicCamera.updateProjectionMatrix();

    this.renderer.setSize(w, h, false);
  }
}
