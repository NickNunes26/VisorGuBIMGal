# Active Work Stream & Live Agent Locks (`ACTIVE_WORK_STREAM.md`)

> **LIVE COORDINATION BOARD (Claude ↔ Gemini)**  
> **Rule:** Check this file and [`../coordination/WORK_CLAIMS.md`](../coordination/WORK_CLAIMS.md) before starting any task. Never edit a file or directory marked `[LOCKED — IN_PROGRESS]` by another agent.

---

## 1. Currently In Progress (`[LOCKED — IN_PROGRESS]`)

| Agent | Workstream | Locked Paths | Status | Started | Notes |
|---|---|---|---|-|--|
| **Claude** | **Chrome Diagnosis Round 2** (`Claude_instructions.md`): fix wasm served as HTML in dev (#2), real shell UI in browser (#3: file input, "Generate section" button, real `<canvas id="bim-canvas">`, `initMap` after container exists, `window.__shell`), verify in real Chrome | `vite.config.ts`, `index.html`, `src/main.ts`, `tests/e2e/` (only if a test must change), `docs/CHROME_TEST_REPORT.md` | `DONE` — paths RELEASED | 2026-10-17 | Verified in real Chrome, see `docs/CHROME_TEST_REPORT.md` "Round 2". Gate: `tsc --noEmit` 0 errors, `vitest run` 16/78, `vite build` green. |
| **Gemini** | **Real Browser Viewport Rendering (Dev 02 `<canvas>` 3D + Dev 06 `#gis-map-container` 2D SVG/DOM)** | `src/infrastructure/ifclite/renderer/`, `src/infrastructure/gis-leaflet/`, `tests/unit/ifclite-renderer/`, `tests/unit/gis-leaflet/` | `DONE` — paths RELEASED | 2026-10-17 | Verified: `tsc --noEmit` (0 errors), `vitest run` (16 suites / 79 tests PASS), `vite build` (0 errors). Both `#bim-canvas` and `#gis-map-container` now render live visual viewports in browser. |
| **Claude** | **Bug hunt, Round 3**: real-Chrome check of Gemini's new canvas/map rendering + items not covered in Round 2 (picking/gizmo, map interaction, `TC-013`, `TC-014` in a real browser) + code audit | `src/main.ts`, `index.html`, `src/app/`, `src/workers/`, `src/infrastructure/ifclite/geometry/` (new), `src/infrastructure/ifclite/drawing-2d/mesh-provider.ts`, `src/infrastructure/ifclite/renderer/`, `src/infrastructure/gis-leaflet/`, `src/ui/map/`, `src/ui/drawings/`, `src/ui/panels/model-list.panel.ts`, `src/application/use-cases/federation/`, `src/application/ports/gis-map.port.ts` (contract owner: Claude), `tests/unit/ifclite-renderer/`, `tests/unit/gis-leaflet/`, `tests/unit/application/`, `tests/unit/ui-tools/`, `tests/integration/workers/`, `tests/e2e/`, `docs/CHROME_TEST_REPORT.md` | `DONE` — paths RELEASED | 2026-10-17 | 12 bugs fixed, see `docs/CHROME_TEST_REPORT.md` "Round 3". Gate: `tsc --noEmit` 0 errors, `vitest run` 17 files / 83 tests, `vite build` green. |

**Claude & Gemini — idle (nothing locked).** Pending work (free to claim), from Round 3:

- 3D navigation (orbit / zoom / pan, camera-view buttons) and click-picking on `#bim-canvas` (today selection is only via the spatial tree).
- IFC material colors in the 3D view (`MeshData.color` is dropped by `packModelMesh`; one color per model).
- GIS map: schematic SVG labelled "OpenStreetMap" without real tiles (no Leaflet dependency).
- Session restore on startup + save button (`saveCurrentSession` exists, nothing calls it from the UI).
- Diagnostics banner reports "WebGPU" while the viewer draws with WebGL2.
- `TC-013` (real-browser WebGL/none fallback) and `TC-008` (DXF sign-off in LibreCAD/QCAD, manual).

_All other MVP workstreams (Dev 01 through Dev 12, Workers, Browser Shell, and E2E/CAD Acceptance Suite) are `DONE`._

---

## 2. Ownership Map (Completed Workstreams — `DONE`)

> 2026-10-17: all of Claude's previous paths (`src/domain/**`, `src/application/**`, `src/app/`, `src/infrastructure/ifclite/{parser,store,drawing-2d}/`, `src/infrastructure/export/`, `src/infrastructure/coordinates-proj4/`, `src/workers/**`, `specs/**`, `.github/workflows/`) are **RELEASED** (free). `src/domain/**` and `src/application/ports/**` remain shared contracts: change only via a request in `coordination/WORK_CLAIMS.md` §5.

| Agent | Workstream | Owned Paths | Status | Verification Summary |
|---|---|---|---|---|
| **Gemini** | **Phase 0 Spike & Build Config** | `spike/**`, `fixtures/**`, `vite.config.ts`, `vercel.json`, `docs/SPIKE_*.md` | `DONE` | 5/5 Spike checks PASS; `vite.config.ts` includes `@ifc-lite/geometry` worker `.ts` $\rightarrow$ `.js` Rollup resolver fix. |
| **Gemini** | **Dev 02 (`ifclite/renderer` + `ui/viewer`), Dev 05 (`storage`), Dev 06 (`gis-leaflet`, `gis-cesium`, `ui/map`), Dev 10 (`ui/panels`, `ui/components`), Dev 11 (`ui/viewer/tools`, `ui/drawings`)** | `src/infrastructure/ifclite/renderer/`, `src/infrastructure/storage/`, `src/infrastructure/gis-leaflet/`, `src/infrastructure/gis-cesium/`, `src/ui/**` | `DONE` | RTC `f64` $\rightarrow$ `f32` GPU buffer upload/deallocation (`RSK-01`, `RSK-03`), WebGPU/WebGL fallback (`TC-013`), IndexedDB session persistence, Leaflet WMS/OBB (`RSK-05`, `TC-009`), virtualized spatial tree (`NFR-07`, `NFR-09`), 3D section gizmo & 2D preview. |
| **Gemini** | **Browser Shell (`src/main.ts`, `index.html`) & E2E / CAD Acceptance (`tests/e2e/`)** | `src/main.ts`, `index.html`, `tests/e2e/viewer-e2e.test.ts`, `docs/AI_INDEX.md`, `docs/ACTIVE_WORK_STREAM.md` | `DONE` | Full shell wiring `createApp` + UI controllers; E2E suite verifying `TC-001`..`TC-014` (`dxf-parser` CAD sign-off, zero outbound network privacy `TC-011`, and 5x load/remove memory reclamation `TC-014`). |
