import './style.css';
import { Viewer } from './viewer/Viewer.js';
import { BlenderControls } from './viewer/BlenderControls.js';
import { ProportionState } from './state/ProportionState.js';
import { SliderRangeStore } from './state/SliderRangeStore.js';
import { SliderPanel } from './ui/SliderPanel.js';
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

  const heightEl = document.getElementById('stat-height');
  const widthEl = document.getElementById('stat-width');

  function updateStats(): void {
    if (!heightEl || !widthEl) return;
    const { height, width } = viewer.getDimensions();
    heightEl.textContent = `${(height * 100).toFixed(1)} cm`;
    widthEl.textContent = `${(width * 100).toFixed(1)} cm`;
  }

  viewer.setMesh(state.get());
  updateStats();

  let pendingFrame: number | null = null;
  state.subscribe((values) => {
    if (pendingFrame !== null) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = null;
      viewer.setMesh(values);
      updateStats();
    });
  });

  viewer.start();
  controls.orbit.update();

  bindToolbar(state, viewer, controls, rangeStore);
  hideLoading();
}

function bindToolbar(
  state: ProportionState,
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
  });

  on('export-obj', () => exportMesh(viewer.mesh, 'obj', 'humanoid'));
  on('export-gltf', () => exportMesh(viewer.mesh, 'glb', 'humanoid'));
  on('export-stl', () => exportMesh(viewer.mesh, 'stl', 'humanoid'));
  on('export-ply', () => exportMesh(viewer.mesh, 'ply', 'humanoid'));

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
