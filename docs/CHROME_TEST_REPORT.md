# Chrome Smoke Test Report

**Date:** 2026-10-17 · **Tester:** Claude · **Browser:** Chrome (real, via browser automation) · **Server:** `vite` dev (port 5174, repo `vite.config.ts` unchanged)
**Scope:** manual, read-only on source. No file in Gemini's locked paths was edited.

## Results

| # | Check | Result |
|---|---|---|
| 1 | Page loads, no console errors | PASS (only `[vite] connected`) |
| 2 | `crossOriginIsolated` / `SharedArrayBuffer` (COOP/COEP headers) | PASS (`true` / `function`) |
| 3 | WebGPU available, banner "WebGPU inicializado correctamente" | PASS |
| 4 | Shell renders three panels (model list, stage, inspector) | PASS (static HTML only, see Findings 3) |
| 5 | Worker bundling + parse in real Chrome (`WorkerEngineClient(createIfcliteWorker())`) | PASS — `minimal_cube.ifc` 56 ms, `federated_twin.ifc` 17 ms, both `ready` |
| 6 | Federation: two models with colliding `#50` coexist | PASS (`model-1`, `model-2` ready) |
| 7 | Spatial tree | PASS (`IfcProject "Spike Project"`, 1 child) |
| 8 | Section → DXF + SVG generation in dev server | **FAIL** (Finding 2) — PASS with the candidate fix |
| 9 | Section → DXF + SVG with candidate fix | PASS (DXF Blob, SVG 1497 chars) |
| 10 | Loading an IFC through `shell.loadIfcFile(file)` | **FAIL** (Finding 1) |

## Findings

### 1. `main.ts` calls `loadQueue.enqueue(file)`, but the queue expects `File[]` — BUG
- `src/main.ts` (`loadIfc.execute: (file) => app.useCases.loadQueue.enqueue(file)`) vs `LoadQueue.enqueue(files: File[])` in `src/application/use-cases/federation/load-queue.ts:11`.
- Symptom: `TypeError: files.map is not a function` on any `loadIfcFile()`. Type-cast `as never` hides it from `tsc`.
- Also: `enqueue` returns `{ ids, done }`, not a `ModelId`, so `ModelListPanelController.openModelFile` (`const id = await loadIfc.execute(file)`) would get the wrong shape even after the array fix. Needs an adapter: `const { ids, done } = enqueue([file]); await done; return ids[0];`.
- Owner: Gemini (`src/main.ts`, `src/ui/panels/`).

### 2. Dev server serves HTML instead of the `.wasm` for drawing/geometry — BUG
- Symptom: `CompileError: WebAssembly.instantiate(): expected magic word 00 61 73 6d, found 3c 21 44 4f` (`<!DO`) when generating a section.
- Root cause (verified): Vite pre-bundles `@ifc-lite/geometry` into `node_modules/.vite/deps/`; the glue code resolves `ifc-lite_bg.wasm` relative to the bundle, `/node_modules/.vite/deps/ifc-lite_bg.wasm` returns 200 `text/html` (SPA fallback), while `/node_modules/@ifc-lite/wasm/pkg/ifc-lite_bg.wasm` returns `application/wasm`.
- Candidate fix (verified in Chrome with a temp config on port 5175): add to `vite.config.ts`
  ```ts
  optimizeDeps: { exclude: ['@ifc-lite/wasm'] },
  ```
- `vite.config.ts` is a root config file; not touched by me. Needs whoever owns it now (request filed in `coordination/WORK_CLAIMS.md` §5). The production build (`vite build`) was not re-tested with this change.

### 3. Shell is static HTML, not interactive yet — expected (Gemini in progress)
- No `<input type=file>`, no buttons, no drop zone, no canvas; `bootstrapViewerApp()` is called with no canvas (`{} as HTMLCanvasElement`), so the "WebGPU initialized" message does not prove a GPU device was created on a real canvas.
- `shell` is not exposed on `window`; the auto-mount discards it, so nothing can drive the UI after mount.
- `LeafletGisMapAdapter.initMap("gis-map-container")` runs before `renderShellHtml()` inserts that container (`#app` is filled after `bootstrapViewerApp` resolves). Not observed to throw, but the map has no container at init time; verify once the shell is wired.

## Not tested (blocked by Finding 3 or out of scope)
Drag/drop and file picker, 3D picking/gizmo, Leaflet map, DXF in LibreCAD/QCAD (`TC-008`), network-leak check `TC-011` (network capture only started late in the session), WebGPU fallback `TC-013`, repeated load/unload memory `TC-014`. These belong to Gemini's `tests/e2e/` stream.

## Reproduce
```
npx vite --port 5174
# in Chrome DevTools console on http://localhost:5174/
const main = await import('/src/main.ts');
const { WorkerEngineClient } = await import('/src/workers/index.ts');
const { createIfcliteWorker } = await import('/src/workers/browser.ts');
const shell = await main.bootstrapViewerApp(null, { engine: new WorkerEngineClient(createIfcliteWorker()) });
const f = new File([await (await fetch('/fixtures/minimal_cube.ifc')).text()], 'minimal_cube.ifc');
await shell.app.useCases.loadQueue.enqueue([f]).done;   // works
await shell.generateAndExportSection(1.2);               // fails until Finding 2 fixed
```

## Round 2 — 2026-10-17 (Claude, after fixes)

Fixes: `vite.config.ts` `optimizeDeps.exclude ['@ifc-lite/wasm']` (#2) + `geometry.worker` fix also under `worker.plugins` (the app's worker bundle broke `vite build` without it); `src/main.ts` `mountViewerShell()` renders the static layout first, then bootstraps with the real canvas, then wires the controls; auto-mount uses the Web Worker engine and exposes `window.__shell`; `index.html` layout CSS.

| Check | Result |
|---|---|
| Load, no console errors | PASS |
| `crossOriginIsolated` | PASS (`true`) |
| #1 `loadIfcFile` (`minimal_cube.ifc` via `__shell`) | PASS: `ready` in 49 ms, spatial tree populated |
| UI file input (`federated_twin.ifc`) | PASS: 2 models federated, both in model list + tree |
| #2 "Generar sección" button / `generateAndExportSection(1.2)` | PASS: DXF Blob 2127 B + SVG 1497 chars, no `CompileError`; download links + SVG preview shown |
| #3 real `<canvas id="bim-canvas">` passed to renderer | PASS (backend `webgpu`) |
| #3 `initMap` after `#gis-map-container` exists | PASS |
| Tree click → property inspector | PASS (`IfcSite` "Twin Site", model-2 #20) |
| `TC-011` network | PASS: only localhost, `blob:` and `data:` (the only `.ifc` request is the test's own fixture fetch) |
| 3D drawn on canvas | FAIL: `IfcLiteRendererAdapter` draws nothing yet (Gemini, in progress) |
| Map visible with tiles | FAIL: container visible but empty; no Leaflet engine/dependency (Gemini, in progress) |
| Gate | `tsc --noEmit` 0 errors · `vitest run` 16/78 · `vite build` green |

Not covered: 3D picking/gizmo, map interaction, `TC-008` CAD sign-off (manual), `TC-013` in a real browser, `TC-014` in a real browser.

## Round 3 — 2026-10-17 (Claude, bug hunt)

Bugs found in Chrome and fixed (regression tests added; gate: `tsc` 0 errors · `vitest` 17 files / 83 tests · `vite build` green):

| # | Bug | Fix |
|---|---|---|
| 1 | 3D canvas drew invented boxes (`buildDefaultModelPrismBuffers`), never the IFC; highlight could never match a real element | Worker op `mesh` (`packModelMesh`: IFClite Y-up + per-element origin + RTC → IFC Z-up f64) → `uploadModelMeshBuffers`; verified: `minimal_cube` wall = 5.0 × 0.3 × 3.0 m |
| 2 | Canvas stuck at 300×150, stretched by CSS | Backing store = CSS size × `devicePixelRatio`, `ResizeObserver` |
| 3 | Real model (618k triangles) took **7.9 s per frame** on the main thread | WebGL2 path (`webgl-mesh-painter.ts`): **2 ms** per frame for 640k triangles; Canvas 2D kept as fallback |
| 4 | Isometric view was mirrored (seen from below) | Correct ortho bases (SW axonometric, top, 4 elevations) + camera fit to scene bounds; federated models keep relative placement |
| 5 | Removing a model left its marker + footprint on the map | `GisMapPort.clearOverlays()` + `MapSyncController.unsyncModel()` |
| 6 | CRS warning banner stayed after its model was removed | Dismissed on removal |
| 7 | Remove-while-loading: `LoadIfcUseCase.run()` threw `ModelNotFoundError` | Remove of queued/loading model only drops the record; loader disposes after parse |
| 8 | Sessions never persisted (`idbFactory: null`) | Default IndexedDB; verified `visor-gubimgal-db` created |
| 9 | Export names: date hard-coded `2026-10-17`, internal id `model-1` | Today's date; IFC file name or `federado` |
| 10 | Color picker never reached the 3D view | `shell.setModelColor` → renderer |
| 11 | Panels stale after `window.__shell` calls | API wrapped to refresh panels |
| 12 | `as never` cast on the load adapter (hid Round 2 bug #1) | Typed `Pick<LoadIfcUseCase, "execute">` |

Still open (not bugs in the code paths above, but gaps): no 3D navigation (orbit/zoom/pan) or click-picking on the canvas; IFC material colors ignored (one color per model); GIS map is a schematic SVG labelled "OpenStreetMap" with no real tiles (no Leaflet dependency); no session restore on startup / no save button; diagnostics banner says "WebGPU" while drawing uses WebGL2; Canvas 2D fallback is still slow for large models; `TC-013` and `TC-008` not run.
