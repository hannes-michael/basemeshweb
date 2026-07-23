import * as THREE from 'three';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { PLYExporter } from 'three/examples/jsm/exporters/PLYExporter.js';

export type ExportFormat = 'obj' | 'glb' | 'stl' | 'ply';

export function exportMesh(mesh: THREE.Mesh, format: ExportFormat, basename: string): void {
  switch (format) {
    case 'obj': {
      const text = new OBJExporter().parse(mesh);
      downloadText(text, `${basename}.obj`, 'text/plain');
      break;
    }
    case 'stl': {
      const text = new STLExporter().parse(mesh, { binary: false });
      downloadText(text, `${basename}.stl`, 'model/stl');
      break;
    }
    case 'ply': {
      const result = new PLYExporter().parse(mesh, () => {}, { binary: false });
      if (typeof result === 'string') {
        downloadText(result, `${basename}.ply`, 'text/plain');
      }
      break;
    }
    case 'glb': {
      new GLTFExporter().parse(
        mesh,
        (result) => {
          if (result instanceof ArrayBuffer) {
            downloadBlob(new Blob([result], { type: 'model/gltf-binary' }), `${basename}.glb`);
          } else {
            downloadText(JSON.stringify(result, null, 2), `${basename}.gltf`, 'model/gltf+json');
          }
        },
        (err) => console.error('glTF export failed', err),
        { binary: true },
      );
      break;
    }
  }
}

function downloadText(text: string, filename: string, mime: string): void {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
