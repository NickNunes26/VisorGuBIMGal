# Claude_instructions.md — hand-off for the next session

> Last updated 2026-10-17, end of day. Read this file and `docs/ACTIVE_WORK_STREAM.md` §1 first.
> History of what was tested and fixed: `docs/CHROME_TEST_REPORT.md` (Rounds 1–3). Don't re-read `docs/*SPEC*`, `docs/RIESGOS.md` or `specs/*` unless the task needs them.

## State
Vite + TS web BIM/GIS viewer (IFClite WASM). Entry `index.html` → `src/main.ts` (`mountViewerShell` → `bootstrapViewerApp`). Parsing, sections and tessellation run in a Web Worker (`src/workers/`, ops `parse`, `dispose`, `spatialTree`, `elementProperties`, `listElements`, `section`, `mesh`).
Works in real Chrome: load several IFC files (file input), federated model list, spatial tree, property inspector, 3D view of the real meshes (WebGL2, Canvas 2D fallback), highlighting the selected element, section at a height → DXF/SVG download + preview, schematic GIS map with marker/footprint for georeferenced models, sessions saved to IndexedDB.
Gate (all green at end of day): `npx tsc --noEmit` (0 errors) · `npx vitest run` (17 files / 83 tests) · `npx vite build`.

## Pending work (by priority; nothing is locked)
1. **3D navigation + picking** (`src/infrastructure/ifclite/renderer/`): orbit/zoom/pan on `#bim-canvas` and camera-view buttons (`setCameraView` exists: `orbit|top|front|fit-all`, plus `north|south|east|west` via `setExtendedCameraView`). Click-picking: render `expressId` to an offscreen ID buffer in `webgl-mesh-painter.ts` (the `a_id` attribute is already on the GPU) → `shell.selectAndInspectElement`.
2. **IFC colors in 3D**: `packModelMesh` (`src/infrastructure/ifclite/geometry/model-mesh.ts`) drops `MeshData.color`; add per-vertex RGBA, transfer it through the `mesh` op, and decide how the per-model color picker interacts with it (tint vs override).
3. **Session restore + save button**: `shell.saveCurrentSession()` exists but nothing in the UI calls it; nothing restores on startup. Models aren't stored (only their records), so restore must ask the user to re-open the files.
4. **GIS map**: `LeafletGisMapAdapter.renderViewportHtml` draws a schematic SVG labelled "OpenStreetMap" with no tiles. Either add `leaflet` and pass a real `engine`, or relabel it honestly. TC-011 requires that the IFC never leaves the browser; map tiles are the only allowed outbound requests.
5. **Diagnostics banner** says "WebGPU inicializado" while drawing uses WebGL2 (`detectGraphicsCapabilities` reports capability, not the engine in use). The status line at the bottom of the canvas reports the real engine.
6. **Tests not run yet**: `TC-013` (WebGL / no-GPU fallback in a real browser) and `TC-008` (open an exported DXF in LibreCAD/QCAD, manual).
7. Canvas 2D fallback is still slow for big models (painter's algorithm, ~8 s for 600k triangles). Only matters without WebGL2.

## Gotchas
- Two stale Vite dev servers from an earlier session may still be on ports 5174/5175; the agent was not allowed to stop them. Free them with `Stop-Process -Id <pid>` (find with `Get-NetTCPConnection -LocalPort 5174`) or use another port.
- After changing `vite.config.ts`, delete `node_modules/.vite` only when no dev server is running (a running server then returns 503 for pre-bundled deps until it restarts).
- `optimizeDeps.exclude ['@ifc-lite/wasm']` and the `geometry.worker` plugin in `worker.plugins` are both required (dev wasm served as HTML / build failure otherwise).
- Only `src/infrastructure/ifclite/` may import `@ifc-lite/*`. Contracts (`src/domain/**`, `src/application/ports/**`) change only with a note in `coordination/WORK_CLAIMS.md`.
- IFClite meshes are Y-up with per-element `origin` and RTC shifts; `packModelMesh` converts them to IFC Z-up absolute (f64). Keep that in one place.

## Rules
- Coordination: add your row to `docs/ACTIVE_WORK_STREAM.md` §1 before editing, list every locked path, mark `DONE` when finished.
- Verify UI changes in real Chrome (new tab, close it after); jsdom tests don't catch worker/wasm/layout bugs.
- No git commit unless the user asks.
