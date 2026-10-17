# AI Progressive Discovery Index — `VisorGuBIMGal`

> **AI Agent Rule:** Do not read every file in the repository. First check [`ACTIVE_WORK_STREAM.md`](./ACTIVE_WORK_STREAM.md) and [`../coordination/WORK_CLAIMS.md`](../coordination/WORK_CLAIMS.md) to see what is actively locked, then use **Level 1** below to open **only** the specification, contract, and module corresponding to your assigned task.

---

## Level 0 — System Invariants & Commands

- **Architecture:** Hexagonal (`src/ui` $\rightarrow$ `src/application` $\rightarrow$ `src/domain` $\leftarrow$ `src/infrastructure`).
- **Strict Isolation:** `@ifc-lite/*` imports are **only** permitted inside `src/infrastructure/ifclite/` and `src/workers/`.
- **Federated Identity:** Every element is addressed by `ElementRef` (`{ modelId, expressId }`) serialized via `elementKey(ref)` — never raw `expressId` alone (`NFR-05`).
- **Verification Commands:**
  - Typecheck: `npx tsc --noEmit`
  - Unit + Integration Tests (76 tests): `npx vitest run`
  - Production Build: `npx vite build`
  - Phase 0 Spike Suite: `npm run test:spike`

---

## Level 1 — Progressive Discovery Routing (Read Only What You Need)

| If your task involves... | Read First (Source of Truth) | Inspect Code Contract |
|---|---|---|
| **Multi-agent locking & task ownership** | [`../coordination/WORK_CLAIMS.md`](../coordination/WORK_CLAIMS.md) | [`DISTRIBUCION_TRABAJO_PARALELO_10_DEVS.md`](./DISTRIBUCION_TRABAJO_PARALELO_10_DEVS.md) |
| **MVP functional scope & acceptance (`TC-001`..`TC-014`)** | [`../specs/010-functional-requirements.md`](../specs/010-functional-requirements.md) | [`SPEC_IFCLITE_BIM_GIS_VIEWER.md`](./SPEC_IFCLITE_BIM_GIS_VIEWER.md) (§3, §4, §13) |
| **Layer boundaries & dependency rules** | [`../specs/020-architecture.md`](../specs/020-architecture.md) | [`../src/domain/models/index.ts`](../src/domain/models/index.ts), [`../src/application/ports/index.ts`](../src/application/ports/index.ts) |
| **Technical risks (RTC jitter, COOP/COEP, OOM, DXF R12)** | [`RIESGOS.md`](./RIESGOS.md) (`RSK-01`..`RSK-07`) | [`../specs/060-security-privacy.md`](../specs/060-security-privacy.md), [`../specs/080-deployment.md`](../specs/080-deployment.md) |
| **Phase 0 Spike benchmarks & `@ifc-lite` API findings** | [`SPIKE_REPORT.md`](./SPIKE_REPORT.md) | [`SPIKE_PROTOCOL.md`](./SPIKE_PROTOCOL.md), [`../spike/run-all-validations.mjs`](../spike/run-all-validations.mjs) |
| **Multi-model federation & load concurrency queue** | [`../specs/030-ifc-federation.md`](../specs/030-ifc-federation.md) | [`../src/application/use-cases/federation/index.ts`](../src/application/use-cases/federation/index.ts) |
| **CRS georeferencing (`proj4`), Leaflet WMS & OBB** | [`../specs/040-gis-coordinate-reference.md`](../specs/040-gis-coordinate-reference.md) | [`../src/application/ports/coordinate-service.port.ts`](../src/application/ports/coordinate-service.port.ts), [`../src/application/ports/gis-map.port.ts`](../src/application/ports/gis-map.port.ts) |
| **2D sections (`drawing-2d`) & DXF R12 / SVG export** | [`../specs/050-drawings-dxf.md`](../specs/050-drawings-dxf.md) | [`../src/domain/drawings/drawing-document.ts`](../src/domain/drawings/drawing-document.ts), [`../src/application/ports/export.port.ts`](../src/application/ports/export.port.ts) |
| **Test conventions & fixtures** | [`../specs/070-test-strategy.md`](../specs/070-test-strategy.md) | [`../fixtures/`](../fixtures/), [`../tests/fixtures/`](../tests/fixtures/) |
| **Phase 2 Custom Rust/WASM BIM Kernel (MIT)** | [`SPEC_CUSTOM_BIM_KERNEL.md`](./SPEC_CUSTOM_BIM_KERNEL.md) | [`../specs/adr/ADR-001-ifclite-as-primary-engine.md`](../specs/adr/ADR-001-ifclite-as-primary-engine.md) |

---

## Level 2 — Hexagonal Module Map (`Port` $\rightarrow$ `Adapter` $\rightarrow$ `UI` $\rightarrow$ `Tests`)

| Squad / Dev | Port (`src/application/ports/`) | Adapter / Use Case (`src/`) | UI Controller (`src/ui/`) | Test Suite (`tests/`) |
|---|---|---|---|---|
| **Foundation / App** | [`index.ts`](../src/application/ports/index.ts) | [`app/composition.ts`](../src/app/composition.ts) (`createApp`) | — | [`integration/app/app.integration.test.ts`](../tests/integration/app/app.integration.test.ts) |
| **Dev 01 (IFC Parser & Store)** | [`ifc-parser.port.ts`](../src/application/ports/ifc-parser.port.ts), [`property-reader.port.ts`](../src/application/ports/property-reader.port.ts) | [`infrastructure/ifclite/parser/`](../src/infrastructure/ifclite/parser/), [`infrastructure/ifclite/store/`](../src/infrastructure/ifclite/store/) | — | [`integration/ifclite-parser/parser.integration.test.ts`](../tests/integration/ifclite-parser/parser.integration.test.ts) |
| **Dev 02 (WebGPU & RTC)** | [`bim-renderer.port.ts`](../src/application/ports/bim-renderer.port.ts) | [`infrastructure/ifclite/renderer/`](../src/infrastructure/ifclite/renderer/) | [`ui/viewer/viewer-diagnostics.ts`](../src/ui/viewer/viewer-diagnostics.ts) | [`unit/ifclite-renderer/ifclite-renderer.test.ts`](../tests/unit/ifclite-renderer/ifclite-renderer.test.ts) |
| **Dev 03 (2D Slicer)** | [`drawing-generator.port.ts`](../src/application/ports/drawing-generator.port.ts) | [`infrastructure/ifclite/drawing-2d/`](../src/infrastructure/ifclite/drawing-2d/) | — | [`integration/ifclite-parser/drawing.integration.test.ts`](../tests/integration/ifclite-parser/drawing.integration.test.ts) |
| **Dev 04 (DXF/SVG Export)** | [`export.port.ts`](../src/application/ports/export.port.ts) | [`infrastructure/export/`](../src/infrastructure/export/) | — | [`unit/export/export.test.ts`](../tests/unit/export/export.test.ts) |
| **Dev 05 (Session Storage)** | [`session-storage.port.ts`](../src/application/ports/session-storage.port.ts) | [`infrastructure/storage/`](../src/infrastructure/storage/) | — | [`unit/storage/session-storage.test.ts`](../tests/unit/storage/session-storage.test.ts) |
| **Dev 06 (GIS Leaflet/Cesium)** | [`gis-map.port.ts`](../src/application/ports/gis-map.port.ts) | [`infrastructure/gis-leaflet/`](../src/infrastructure/gis-leaflet/), [`infrastructure/gis-cesium/`](../src/infrastructure/gis-cesium/) | [`ui/map/map-sync.controller.ts`](../src/ui/map/map-sync.controller.ts) | [`unit/gis-leaflet/gis-leaflet.test.ts`](../tests/unit/gis-leaflet/gis-leaflet.test.ts) |
| **Dev 07 (CRS `proj4`)** | [`coordinate-service.port.ts`](../src/application/ports/coordinate-service.port.ts) | [`infrastructure/coordinates-proj4/`](../src/infrastructure/coordinates-proj4/) | — | [`unit/coordinates/coordinate-service.test.ts`](../tests/unit/coordinates/coordinate-service.test.ts) |
| **Dev 08 (Federation & Queue)** | — | [`application/use-cases/federation/`](../src/application/use-cases/federation/) | — | [`unit/application/federation.test.ts`](../tests/unit/application/federation.test.ts), [`unit/application/load-queue.test.ts`](../tests/unit/application/load-queue.test.ts) |
| **Dev 09 (Properties & Tree)** | — | [`application/use-cases/properties/`](../src/application/use-cases/properties/) | — | [`unit/application/properties.test.ts`](../tests/unit/application/properties.test.ts) |
| **Dev 10 (Panels & Tree UI)** | — | — | [`ui/panels/`](../src/ui/panels/), [`ui/components/`](../src/ui/components/) | [`unit/ui-panels/ui-panels.test.ts`](../tests/unit/ui-panels/ui-panels.test.ts) |
| **Dev 11 (Gizmo & 2D Preview)** | — | — | [`ui/viewer/tools/`](../src/ui/viewer/tools/), [`ui/drawings/`](../src/ui/drawings/) | [`unit/ui-tools/ui-tools.test.ts`](../tests/unit/ui-tools/ui-tools.test.ts) |
| **Workers (Off-Main-Thread)** | `IfcEngine` RPC | [`workers/`](../src/workers/) | — | [`integration/workers/worker-rpc.test.ts`](../tests/integration/workers/worker-rpc.test.ts), [`integration/workers/worker-thread.test.ts`](../tests/integration/workers/worker-thread.test.ts) |

---

## Level 3 — Project Status & Next Phase Backlog

All 12 MVP workstreams, the Browser Shell ([`src/main.ts`](../src/main.ts)), the Web Worker RPC engine ([`src/workers/`](../src/workers/)), and the E2E Acceptance Suite ([`tests/e2e/viewer-e2e.test.ts`](../tests/e2e/viewer-e2e.test.ts)) are implemented and verified (**16 test suites / 78 tests passing**, `tsc --noEmit` **0 errors**, `vite build` **passing**). See [`ACTIVE_WORK_STREAM.md`](./ACTIVE_WORK_STREAM.md) for live agent locks.

Remaining Phase 2 / post-MVP extensions:
1. **Worker-to-WebGPU Live Shader Pipeline**: Connect `@ifc-lite/geometry` worker mesh streams directly to WebGPU render pipelines in browser hardware.
2. **Oblique Section Planes (`FR-013`)**: Currently rejected with `UnsupportedSectionPlaneError` due to `@ifc-lite/drawing-2d@4.2.0` axial-only limitation; supported in Phase 2 via [`SPEC_CUSTOM_BIM_KERNEL.md`](./SPEC_CUSTOM_BIM_KERNEL.md).
3. **Phase 2 Optional Features ([`SPEC_IFCLITE_BIM_GIS_VIEWER.md`](./SPEC_IFCLITE_BIM_GIS_VIEWER.md) §3.2)**: 2D measurement/dimensioning tools, BCF issue management, and WebRTC P2P state sync.
