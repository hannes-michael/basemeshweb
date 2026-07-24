import './style.css';
import * as THREE from 'three';
import { Viewer } from './viewer/Viewer.js';
import { BlenderControls } from './viewer/BlenderControls.js';
import { ProportionState } from './state/ProportionState.js';
import { PoseState } from './state/PoseState.js';
import { SliderRangeStore } from './state/SliderRangeStore.js';
import { SliderPanel } from './ui/SliderPanel.js';
import { PosePanel } from './ui/PosePanel.js';
import { applyPreset, randomize } from './ui/Presets.js';
import { exportMesh } from './export/Exporter.js';
import { exportConfigFile, importConfigFromFile } from './ui/ConfigIO.js';

window.addEventListener('error', (e) => {
  console.error('Runtime error:', e.error ?? e.message);
  hideLoading();
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('Unhandled rejection:', e.reason);
  hideLoading();
});

try {
  boot();
} catch (err) {
  console.error('Boot failed:', err);
  hideLoading();
}

function hideLoading(): void {
  const loading = document.getElementById('loading');
  if (loading) loading.style.display = 'none';
}

function boot(): void {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Canvas element not found');

  const viewer = new Viewer(canvas);
  const controls = new BlenderControls(viewer);
  const rangeStore = new SliderRangeStore();
  const poseState = new PoseState();
  const state = new ProportionState(undefined, (key) => {
    const r = rangeStore.getEffectiveRange(key);
    return r ?? { min: 0, max: 1 };
  });
  rangeStore.subscribe(() => state.reclamp());

  const sidebar = document.getElementById('slider-container');
  if (sidebar) {
    const panel = new SliderPanel(state, rangeStore);
    panel.mount(sidebar);
  }

  const poseRoot = document.getElementById('pose-panel');
  if (poseRoot) {
    const posePanel = new PosePanel(poseState);
    posePanel.mount(poseRoot);
  }

  const heightEl = document.getElementById('stat-height');
  const widthEl = document.getElementById('stat-width');

  function updateStats(): void {
    if (!heightEl || !widthEl) return;
    const { height, width } = viewer.getDimensions();
    heightEl.textContent = `${(height * 100).toFixed(1)} cm`;
    widthEl.textContent = `${(width * 100).toFixed(1)} cm`;
  }

  function currentPose() {
    return { armRotation: poseState.getArmRotation() };
  }

  viewer.setMesh(state.get(), currentPose());
  updateStats();

  let pendingFrame: number | null = null;
  const triggerRebuild = (): void => {
    if (pendingFrame !== null) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = null;
      viewer.setMesh(state.get(), currentPose());
      updateStats();
    });
  };
  state.subscribe(() => triggerRebuild());
  poseState.subscribe(() => triggerRebuild());

  viewer.start();
  controls.orbit.update();

  bindToolbar(state, poseState, viewer, controls, rangeStore);
  hideLoading();
}

function bindToolbar(
  state: ProportionState,
  poseState: PoseState,
  viewer: Viewer,
  controls: BlenderControls,
  rangeStore: SliderRangeStore,
): void {
  const on = (id: string, fn: (e: Event) => void) => {
    const el = document.getElementById(id);
    el?.addEventListener('click', fn);
  };

  on('preset-male', () => applyPreset(state, 'male'));
  on('preset-female', () => applyPreset(state, 'female'));
  on('preset-child', () => applyPreset(state, 'child'));
  on('randomize', () => randomize(state));
  on('reset', () => {
    state.reset();
    rangeStore.resetAll();
    poseState.reset();
  });

  const exportPoseCheckbox = document.getElementById('export-keep-pose') as HTMLInputElement | null;
  const buildExportMesh = (): THREE.Mesh => {
    const keepPose = exportPoseCheckbox?.checked ?? false;
    const pose = keepPose ? { armRotation: poseState.getArmRotation() } : { armRotation: 0 };
    const geo = viewer.buildGeometry(state.get(), pose);
    const mat = (viewer.mesh.material as THREE.Material).clone();
    const exportMesh = new THREE.Mesh(geo, mat);
    exportMesh.name = 'humanoid';
    exportMesh.applyMatrix4(viewer.mesh.matrixWorld);
    return exportMesh;
  };

  on('export-obj', () => exportMesh(buildExportMesh(), 'obj', 'humanoid'));
  on('export-gltf', () => exportMesh(buildExportMesh(), 'glb', 'humanoid'));
  on('export-stl', () => exportMesh(buildExportMesh(), 'stl', 'humanoid'));
  on('export-ply', () => exportMesh(buildExportMesh(), 'ply', 'humanoid'));

  on('export-config', () => exportConfigFile(state, rangeStore));
  on('import-config', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      const result = await importConfigFromFile(file, state, rangeStore);
      const toast = document.getElementById('toast');
      if (toast) {
        toast.textContent = result.ok
          ? `Config imported: ${result.valuesApplied} values, ${result.rangesApplied} ranges${result.rangesSkipped ? ` (${result.rangesSkipped} skipped)` : ''}`
          : `Import failed: ${result.error ?? 'unknown error'}`;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
      }
    });
    document.body.appendChild(input);
    input.click();
    document.body.removeChild(input);
  });

  on('frame', () => controls.frameSelected());

  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const view = btn.getAttribute('data-view') as 'front' | 'side' | 'top' | 'persp' | null;
      if (!view) return;
      controls.setView(view, false);
    });
  });
}
