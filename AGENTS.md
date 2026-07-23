# basemeshweb

A browser-based humanoid base mesh generator with Blender-style controls and mesh export. Users tweak body proportions via sliders, preview the resulting 3D figure live, and export the result as OBJ / glTF / STL / PLY for use in other DCC tools.

## Tech stack

- **TypeScript** (strict, ES2022, `noEmit` — type checking only)
- **Vite** (dev server + production bundler)
- **three.js** ( WebGL rendering, geometry primitives, exporters )
- **Vitest** (unit tests, node environment, globals enabled)

## Commands

| Command            | Purpose                                                                 |
| ------------------ | ----------------------------------------------------------------------- |
| `npm run dev`      | Start Vite dev server (defaults to `http://localhost:5173`, host bound) |
| `npm run build`    | Typecheck (`tsc --noEmit`) then production build to `dist/`             |
| `npm run typecheck`| `tsc --noEmit` — fast type-only check                                  |
| `npm run preview`  | Serve the production build from `dist/` for verification                |
| `npm test`         | `vitest run` — run the unit test suite once                             |
| `npm run test:watch`| `vitest` — run tests in watch mode                                    |

`npm run typecheck` is the primary correctness gate used after code edits; run it before considering a task complete. `npm run build` runs typecheck + bundle and is the full verification step. `npm test` runs the Vitest unit suite (the `test/` directory is included in `tsconfig.json`, so typecheck also covers test files).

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
│   └── ProportionState.ts       # Observable state store (clamp + emit)
├── ui/
│   ├── Presets.ts               # male / female / child + randomize
│   └── SliderPanel.ts          # Sidebar slider DOM
├── viewer/
│   ├── Viewer.ts                # three.js scene, cameras, mesh replacement
│   └── BlenderControls.ts       # Numpad views, orbit/pan, frame-selected
└── export/Exporter.ts           # OBJ / glb / STL / PLY downloads
```

```
test/
├── helpers/
│   └── measure.ts               # Geometry bounding-box measurement (no WebGL needed)
├── presets.height.spec.ts       # Target heights for man(188cm)/woman(170cm)/child(110cm)
└── proportionState.spec.ts      # ProportionState clamp / setAll / subscribe behavior
```

## Architecture notes

- **Proportions flow**: `ProportionState` (observable) → `Viewer.setMesh()` → `buildHumanoidGeometry(v)` rebuilds the entire `BufferGeometry` on every change (throttled to one frame via `requestAnimationFrame` in `main.ts`). There is no incremental mesh update — the whole mesh is regenerated per slider edit.
- **Geometry merge**: `HumanoidBuilder` assembles the body from many primitives then calls `mergeGeometries()` into a single `BufferGeometry`. **Critical constraint**: every part pushed into `parts[]` must share the same attribute set AND the same index/non-index status, or `mergeGeometries` fails at that part's index. Indexed primitives (`SphereGeometry`, `CylinderGeometry`, `CapsuleGeometry`, `LatheGeometry`, `BoxGeometry`) are safe; non-indexed ones (e.g. `PolyhedronGeometry` family like `IcosahedronGeometry`) break the merge. Use indexed equivalents or call `.toNonIndexed()` consistently on every part.
- **Proportion conventions**: lengths in `HumanoidBuilder.ts` are in meters relative to `UNIT_HEIGHT = 1.73 m`, then scaled by `v.height` at the end. Sliders are dimensionless multipliers; presets live in `ui/Presets.ts`.
- **Preset target heights**: `PRESETS.male/female/child.height` are calibrated so the **real built-mesh bounding box** (not `UNIT_HEIGHT × v.height`) lands on 1.88 m / 1.70 m / 1.10 m within ±1 cm. The unit mesh is actually ~2.09 / ~1.95 / ~1.71 m tall once per-part length multipliers compound, so the multipliers are smaller than the naïve `target / 1.73` ratio. `test/presets.height.spec.ts` locks these targets — if you change the builder's vertical math, re-run the tests and (if needed) recalibrate the three `height` values in `Presets.ts` to satisfy the ±1 cm tolerance.
- **Sliders** are declared once in `state/sliderConfig.ts` (key, range, default, group). The panel, presets, and randomizer all key off this single source of truth.
- **Exports** run fully client-side via three.js `examples/jsm/exporters`; no backend.

## Git conventions

- Use **Conventional Commits** for all commit messages: `type(scope): description`.
  - Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
  - Scope is optional but recommended (e.g. `feat(builder):`, `fix(viewer):`).
  - Use imperative mood in the description ("add" not "added").
  - Lowercase description, no trailing period.
  - Example: `feat(exporter): add PLY binary format support`
- Reference issues or breaking changes with footers (`BREAKING CHANGE:` or `Closes #123`).

## Coding conventions

- Strict TypeScript with `noUnusedLocals` / `noUnusedParameters` — unused vars fail `typecheck`.
- No comments in source unless explicitly requested.
- ESM imports use explicit `.js` extensions for relative paths (TS `allowImportingTsExtensions` + bundler resolution).
- New geometry parts belong in `HumanoidBuilder.ts` following the existing `parts.push(...)` pattern after applying translate/rotate.
