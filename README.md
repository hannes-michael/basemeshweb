# basemeshweb

A browser-based humanoid base mesh generator with Blender-style controls and mesh export. Tweak body proportions via sliders, preview the resulting 3D figure live in your browser, and export the result as OBJ / glTF / STL / PLY for use in Blender, Maya, ZBrush, or any other DCC tool — no install required.

## Features

- **Live 3D preview** — A parameterized humanoid figure rebuilt in real time from your slider values using three.js.
- **Blender-style controls** — Numpad view shortcuts (1/3/7/5), orbit/pan/zoom, and frame-selected, mirroring the Blender viewport workflow.
- **Proportion sliders** — Body, arms, legs, head, and torso groups with basic and advanced controls (joint sizes, spine curve, waist dip, chest prominence, etc.).
- **Presets** — Male / female / child starting points, plus one-click randomize and reset.
- **Editable slider ranges** — Click any min/max value below a slider to override it inline; custom ranges are saved to `localStorage` and persist across sessions.
- **Config import/export** — Save and restore your slider values and range overrides as a JSON config file, so you can swap setups between machines or share them with collaborators.
- **Persistent state** — Your current figure and custom ranges are auto-saved and restored on next load.
- **Mesh export** — Download the generated mesh as OBJ, glTF/GLB, STL, or PLY, fully client-side with no backend.

## Tech stack

- **TypeScript** (strict, ES2022)
- **Vite** (dev server + production bundler)
- **three.js** (WebGL rendering, geometry primitives, exporters)
- **Vitest** (unit tests)

## Getting started

```bash
npm install
npm run dev      # start the dev server at http://localhost:5173
```

Production build and preview:

```bash
npm run build    # typecheck + bundle to dist/
npm run preview  # serve the production build
```

## Commands

| Command              | Purpose                                                                  |
| -------------------- | ------------------------------------------------------------------------ |
| `npm run dev`        | Start Vite dev server (`http://localhost:5173`)                          |
| `npm run build`      | Typecheck (`tsc --noEmit`) then production build to `dist/`              |
| `npm run typecheck`  | `tsc --noEmit` — fast type-only check                                    |
| `npm run preview`    | Serve the production build from `dist/` for verification                 |
| `npm test`           | `vitest run` — run the unit test suite once                              |
| `npm run test:watch` | `vitest` — run tests in watch mode                                       |

## Project layout

```
src/
├── main.ts                      # App bootstrap, toolbar wiring, error/loading UI
├── style.css
├── builder/
│   ├── HumanoidBuilder.ts       # Assembles per-part modules into one merged geometry
│   └── parts/
│       ├── geometryUtils.ts     # Shared helpers: buildDome, roundBox
│       ├── Torso.ts             # Torso lathe + contoured dome caps + cross-section
│       ├── Pelvis.ts            # Pelvis lathe + contoured caps + cross-section
│       ├── Head.ts              # Head sphere deformation + neck capsule
│       ├── Arm.ts               # Shoulder joint + upper/lower arm + elbow
│       ├── Hand.ts              # Wrist blend, palm, mitten, thumb
│       ├── Leg.ts               # Hip joint + upper/lower leg + knee (delegates foot)
│       └── Foot.ts              # Heel lathe + rounded ball
├── state/
│   ├── sliderConfig.ts          # Slider definitions + ProportionValues type
│   ├── SliderRangeStore.ts      # localStorage-backed min/max overrides (observable)
│   └── ProportionState.ts       # Observable state store (clamp + emit + persist)
├── ui/
│   ├── Presets.ts               # male / female / child + randomize
│   ├── SliderPanel.ts           # Sidebar slider DOM with editable min/max labels
│   └── ConfigIO.ts             # JSON config import/export (values + ranges)
├── viewer/
│   ├── Viewer.ts                # three.js scene, cameras, mesh replacement
│   └── BlenderControls.ts       # Numpad views, orbit/pan, frame-selected
└── export/Exporter.ts           # OBJ / glb / STL / PLY downloads
```

```
test/
├── helpers/
│   ├── measure.ts               # Geometry bounding-box measurement (no WebGL needed)
│   └── storage.ts               # In-memory Storage mock for tests
├── presets.height.spec.ts       # Target heights for man(188cm)/woman(170cm)/child(110cm)
├── proportionState.spec.ts      # ProportionState clamp / setAll / subscribe behavior
├── proportionStatePersistence.spec.ts  # Value persistence + range-aware clamping
├── sliderRangeStore.spec.ts     # SliderRangeStore overrides / persistence / import
└── configIO.spec.ts             # Config JSON parse / apply / round-trip
```

## Architecture notes

- **Proportions flow**: `ProportionState` (observable) → `Viewer.setMesh()` → `buildHumanoidGeometry(v)` rebuilds the entire `BufferGeometry` on every change (throttled to one frame via `requestAnimationFrame` in `main.ts`). There is no incremental mesh update — the whole mesh is regenerated per slider edit.
- **Geometry merge**: `HumanoidBuilder` assembles the body from many primitives then calls `mergeGeometries()` into a single `BufferGeometry`. Every part pushed into `parts[]` must share the same attribute set AND the same index/non-index status, or `mergeGeometries` fails at that part's index.
- **Proportion conventions**: lengths in `HumanoidBuilder.ts` are in meters relative to `UNIT_HEIGHT = 1.73 m`, then scaled by `v.height` at the end. Sliders are dimensionless multipliers; presets live in `ui/Presets.ts`.
- **Preset target heights**: `PRESETS.male/female/child.height` are calibrated so the real built-mesh bounding box lands on 1.88 m / 1.70 m / 1.10 m within ±1 cm, locked by `test/presets.height.spec.ts`.
- **Sliders** are declared once in `state/sliderConfig.ts` (key, range, default, group). The panel, presets, and randomizer all key off this single source of truth.
- **Range overrides** (`SliderRangeStore`) layer on top of the defaults and are persisted to `localStorage` under `basemeshweb.rangeOverrides.v1`. `ProportionState` is given a `RangeProvider` so clamping always uses the live effective bounds.
- **Value persistence**: current `ProportionValues` are auto-saved to `basemeshweb.values.v1` (debounced 300 ms) and restored on boot, so the figure state survives reloads.
- **Config files** are JSON with schema `{ version: 1, values, ranges }`. Import applies ranges first, then clamps the imported values against the new bounds.
- **Exports** run fully client-side via three.js `examples/jsm/exporters`; no backend.
