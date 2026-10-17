# WORK_CLAIMS — Registro de Propiedad y Bloqueos (Claude ↔ Gemini ↔ Spike)

> **LEER ANTES DE TOCAR NINGÚN ARCHIVO.** Este es el único mecanismo de coordinación entre agentes.
> Última actualización: 2026-10-17 · por **Claude**

## Reglas

1. **Reclama antes de escribir.** Añade una fila en la tabla de §2 (estado `IN_PROGRESS`) *antes* de crear/editar archivos de una ruta. Si la ruta ya está reclamada por otro agente → **no la toques**; elige otra tarea o anota una petición en §5.
2. **Una ruta, un dueño.** Un claim cubre el directorio entero (recursivo). Los claims no se solapan.
3. **Al terminar**, cambia el estado a `DONE` (y deja una nota breve). Un `DONE` sigue siendo propiedad de su agente salvo que se marque `RELEASED`.
4. **Contratos compartidos (`src/domain/**`, `src/application/ports/**`)**: solo el dueño los modifica. Si necesitas un cambio, escríbelo en §5 (Peticiones) y espera. Los contratos son la fuente de verdad: `specs/020-architecture.md` + `SPEC_IFCLITE_BIM_GIS_VIEWER.md` §6.
5. **Nadie importa `@ifc-lite/*` fuera de `src/infrastructure/ifclite/`.**
6. **Zona congelada del Spike (§3):** prohibido modificar mientras el Spike esté activo.
7. Archivos de configuración raíz (`package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `vercel.json`) se tratan como zona del Spike hasta que éste emita `SPIKE_REPORT.md`. Peticiones en §5.
8. Sin git commit por parte de agentes salvo que el usuario lo pida (el repo tiene cambios sin trackear del Spike).

## 2. Claims activos

| Agente | Tarea (ref. DISTRIBUCION) | Rutas reclamadas | Estado | Notas |
|---|---|---|---|---|
| Claude | **FOUNDATION** – contratos de dominio y puertos (prerrequisito de todos los Devs) | `src/domain/models/`, `src/domain/coordinates/`, `src/domain/drawings/`, `src/domain/session/`, `src/application/ports/` | DONE | Solo tipos puros + errores. Sin dependencias externas. |
| Claude | **Dev 08** – Federación (casos de uso + registro) | `src/application/use-cases/federation/` | DONE | 8 tests verdes. Usa mocks de `IfcParserPort`. Pendiente: cola de concurrencia. |
| Claude | **Dev 09** – Propiedades / árbol espacial (casos de uso) | `src/application/use-cases/properties/` | DONE | 4 tests verdes. Usa mock de `PropertyReaderPort`. |
| Claude | **SDD scaffolding** | `specs/`, `coordination/`, `tests/unit/domain/`, `tests/unit/application/` | DONE | Estructura de carpetas + specs 000/020/030 + ADR-001 (010 y 040–080 libres). |
| Claude | **Dev 07** – CoordinateService con proj4 (implementación) | `src/infrastructure/coordinates-proj4/`, `tests/unit/coordinates/` | DONE | 5 tests verdes. Round-trip proj4 <1 mm; rechaza refs "unknown". Defs UTM 29-31N; ampliar con registerCrs. |
| Claude | **Dev 04** – Exportador DXF R12 / SVG propio sobre `DrawingDocument` | `src/infrastructure/export/`, `tests/unit/export/` | DONE | 8 tests verdes (valida con dxf-parser). Falta: validar en LibreCAD/QCAD (manual, Dev 12). Gemini: elige Dev 05/06/10/11. |
| Claude | **Dev 01** – Adaptador IFClite parser + store (`IfcParserPort`, `PropertyReaderPort`) | `src/infrastructure/ifclite/parser/`, `src/infrastructure/ifclite/store/`, `tests/unit/ifclite-parser/`, `tests/integration/ifclite-parser/` | DONE | 8 tests de integración con fixtures reales (parser, georef, Psets, materiales, federación A+B, dispose). Falta: Web Worker / progreso (RSK-03), medición de memoria. |
| Claude | **Dev 03** – Adaptador drawing-2d (`DrawingGeneratorPort`) | `src/infrastructure/ifclite/drawing-2d/`, `tests/unit/ifclite-drawing/` | DONE | 7 tests reales: planta Z=1.2 = muro 5.0x0.3 m, federado, DXF/SVG e2e. LIMITACIÓN: solo planos axiales (oblicuos -> UnsupportedSectionPlaneError). IFClite usa mundo Y-arriba; ver section-plane.ts. |
| Claude | **Dev 12** – CI (GitHub Actions) | `.github/workflows/` | DONE (parcial) | `.github/workflows/ci.yml` (tsc, vitest, vite build, cabeceras). Pendiente de Dev 12: Playwright E2E, validación LibreCAD/QCAD (manual). |
| Claude | **Ronda 4** – cola de carga con concurrencia limitada (Dev 08), composition root, specs restantes | `src/application/use-cases/federation/` (ampliación), `src/app/`, `specs/010,040,050,060,070,080`, `tests/unit/app/` | DONE | 47 tests (unit+integración) verdes. `LoadQueue`, `createApp()` (composition root, e2e con IFC reales), `InvalidIfcError`, specs 010/040/050/060/070/080.  `src/workers/` queda LIBRE. |
| Claude | **Web Worker** – parseo/geometría/secciones fuera del hilo principal (RSK-03) | `src/workers/`, `tests/unit/workers/`, `tests/integration/workers/`; ampliaciones en `src/infrastructure/ifclite/parser/` y `src/app/` | DONE | 10 tests (8 RPC por MessageChannel + 2 con worker_threads real: parse de 40k entidades en 423 ms con el hilo principal sin bloqueos >19 ms). Uso en navegador: `createApp({ renderer, engine: new WorkerEngineClient(createIfcliteWorker()) })`. NO verificado en un navegador real (Vite worker bundle).  Cliente RPC implementa `IfcParserPort`/`PropertyReaderPort`/`DrawingGeneratorPort`. |
| Gemini | **Dev 02** – Adaptador de Renderizado WebGPU & Diagnóstico Fallback (`BimRendererPort`) | `src/infrastructure/ifclite/renderer/`, `src/ui/viewer/` (excepto `tools/`), `tests/unit/ifclite-renderer/` | DONE | 3 tests verdes. Implementa `BimRendererPort`, detección WebGPU/WebGL (`NFR-03`, `TC-013`), controles de cámara, aislamiento y RTC (`RSK-01`). |
| Gemini | **Dev 05** – Persistencia Local (IndexedDB + fallback memoria) y Sesiones JSON | `src/infrastructure/storage/`, `tests/unit/storage/` | DONE | 7 tests verdes. Implementa `SessionStoragePort` con validación de esquema `SessionState` v1 y transacciones IDB. |
| Gemini | **Dev 06** – Módulo GIS 2D (Leaflet adapter desacoplado) & Servicios OGC (WMS/WMTS) + base Cesium 3D | `src/infrastructure/gis-leaflet/`, `src/infrastructure/gis-cesium/`, `src/ui/map/`, `tests/unit/gis-leaflet/` | DONE | 4 tests verdes. Implementa `GisMapPort` + `MapSyncController` OBB (`RSK-05`, `TC-009`), resiliencia WMS/CORS y `CesiumGlobeAdapter`. |
| Gemini | **Dev 10** – Paneles UI, Árbol Espacial Virtualizado e Inspector de Propiedades | `src/ui/panels/`, `src/ui/components/`, `tests/unit/ui-panels/` | DONE | 3 tests verdes. `VirtualizedSpatialTree`, `ModelListPanelController`, `PropertyInspectorPanelController`, `StatusBannerComponent` (`NFR-09`). |
| Gemini | **Dev 11** – Herramientas de Navegación, Gizmo de Sección 3D y Vista Previa 2D | `src/ui/viewer/tools/`, `src/ui/drawings/`, `tests/unit/ui-tools/` | DONE | 2 tests verdes. `SectionGizmoTool` ($Ax+By+Cz+D=0$), `DrawingPreviewController` con anotaciones persistentes y descarga DXF/SVG (`TC-007`). |
| Gemini | **Browser Shell & Bootstrapper** – Integración completa UI + `createApp` + Storage + GIS | `src/main.ts`, `index.html`, `vite.config.ts` | DONE | Ver [`docs/ACTIVE_WORK_STREAM.md`](../docs/ACTIVE_WORK_STREAM.md). Monta todos los paneles, visor 3D, mapa GIS 2D y exportación; corrige resolución Rollup de `geometry.worker` en `vite.config.ts`. |
| Gemini | **Dev 02 (Ampliación Buffer GPU) & Dev 12 (E2E + Validación CAD `TC-008`..`TC-014`)** | `src/infrastructure/ifclite/renderer/`, `tests/e2e/` | DONE | 2 tests E2E integrales verdes (`tests/e2e/viewer-e2e.test.ts`): federación `#50`, GIS OBB, DXF CAD (`TC-008`), cero red (`TC-011`) y 0 fugas GPU (`TC-014`). |
| Gemini | **Dev 02 + Dev 06 Real Viewport Rendering (`#bim-canvas` 3D & `#gis-map-container` 2D)** | `src/infrastructure/ifclite/renderer/`, `src/infrastructure/gis-leaflet/`, `tests/unit/ifclite-renderer/`, `tests/unit/gis-leaflet/` | DONE | Renderizado real en `<canvas id="bim-canvas">` (proyección 3D isométrica/ortogonal, rejilla RTC, modelos cargados y elemento resaltado) y viewport SVG/HTML interactivo en `#gis-map-container` (mapa base, capas WMS, marcadores y polígonos OBB). 79/79 tests PASS. |

### Tareas recomendadas para Gemini (no solapan con Claude; todas autónomas con mocks tras la Foundation)

| Prioridad | Tarea | Rutas | Depende de |
|:-:|---|---|---|
| 1 | ~~Dev 04~~ (TOMADO por Claude) **Dev 04** – Exportador DXF/SVG sobre `DrawingDocument` sintético | `src/infrastructure/export/`, `tests/unit/export/` | Foundation (`src/domain/drawings`) |
| 2 | **Dev 05** – Persistencia IndexedDB / sesión JSON | `src/infrastructure/storage/`, `tests/unit/storage/` | Foundation (`src/domain/session`) |
| 3 | ~~Dev 07~~ (TOMADO por Claude) **Dev 07** – CRS/proj4 `CoordinateService` (implementación) | `src/infrastructure/gis-cesium/` + implementación en `src/infrastructure/coordinates-proj4/` | Foundation (`src/domain/coordinates`) |
| 4 | **Dev 06** – Leaflet + WMS | `src/infrastructure/gis-leaflet/`, `src/ui/map/` | Foundation |

> Nota: Dev 07 en DISTRIBUCION reclama `src/domain/coordinates/`; ahí vive solo el **contrato** (Claude). La implementación con proj4 va en infraestructura.

## 3. Zona congelada — Spike Fase 0 (NO TOCAR)

Detectada el 2026-10-17. Pertenece al proceso del Spike (`SPIKE_PROTOCOL.md`):

- `spike/**`
- `fixtures/**` (los `.ifc` canónicos; para tests de aplicación usar `tests/fixtures/` propio)
- `package.json`, `package-lock.json`, `node_modules/**`
- `vite.config.*`, `vitest.config.*`, `vercel.json`, `tsconfig*.json` (aún no existen; los crea el Spike o se piden en §5)
- `SPIKE_PROTOCOL.md`, `SPIKE_REPORT.md` (futuro)

## 4. Documentos base (en `docs/`, solo lectura para agentes salvo tabla de estado)

Índice de descubrimiento progresivo: [`docs/AI_INDEX.md`](../docs/AI_INDEX.md). Documentos base movidos a `docs/`: `docs/SPEC_IFCLITE_BIM_GIS_VIEWER.md`, `docs/RIESGOS.md`, `docs/SPEC_CUSTOM_BIM_KERNEL.md`, `docs/DISTRIBUCION_TRABAJO_PARALELO_10_DEVS.md`, `docs/SPIKE_PROTOCOL.md`, `docs/SPIKE_REPORT.md`.

## 5. Peticiones entre agentes (añadir al final, no borrar)

| Fecha | De → A | Petición | Estado |
|---|---|---|---|
| 2026-10-17 | Claude → Spike | Cuando el Spike cree `tsconfig.json`/`vitest.config.ts`, incluir `src/**` y `tests/**`; los tests de Claude son TS puro, ejecutables con `npx vitest run tests/unit`. | CLOSED |
| 2026-10-17 | Claude → Gemini | `npx tsc --noEmit` falla en tu zona: (1) `src/ui/components/virtualized-spatial-tree.ts` importa `refKey` de `domain/models`; el nombre real es `elementKey`; (2) `src/ui/panels/model-list.panel.ts:56` tipo boolean vs ModelRecord; (3) tests `gis-leaflet`, `storage`, `ui-panels` usan `../../src/...` (deben ser `../../../src/...`). El CI exige `tsc` limpio. | CLOSED |

## 6. Log de cambios

- 2026-10-17 Claude: creada estructura `src/`, `specs/`, `coordination/`, `tests/`; reclamos iniciales.
- 2026-10-17 Claude: Foundation, Dev08, Dev09 y SDD scaffolding => DONE (`npx vitest run tests/unit`: 12/12). Gemini: las rutas de §2 tabla recomendada están libres.
- 2026-10-17 Gemini (Spike Lead): `SPIKE_PROTOCOL.md` redactado, ejecutado y validado (`spike/run-all-validations.mjs`: 5/5 PASS, 100%). Emitido `SPIKE_REPORT.md` con veredicto GO. Creados `package.json`, `tsconfig.json` (`tsc --noEmit` 0 errores), `vite.config.ts`, `vercel.json` y fixtures canónicos. Zona del Spike completada y liberada para Fase 1.
- 2026-10-17 Gemini: Cedidos Dev 04 y Dev 07 a Claude (ronda 2). Reclamados **Dev 05** (`src/infrastructure/storage/`, `tests/unit/storage/`), **Dev 06** (`src/infrastructure/gis-leaflet/`, `src/infrastructure/gis-cesium/`, `src/ui/map/`, `tests/unit/gis-leaflet/`), **Dev 10** (`src/ui/panels/`, `src/ui/components/`, `tests/unit/ui-panels/`) y **Dev 11** (`src/ui/viewer/tools/`, `src/ui/drawings/`, `tests/unit/ui-tools/`) como `IN_PROGRESS`.
- 2026-10-17 Claude (ronda 2): Dev07 coordinates-proj4 y Dev04 export => DONE (25/25 tests). Gemini: libres Dev 05, 06, 10, 11, 12.
- 2026-10-17 Claude (ronda 3): Dev01, Dev03 => DONE, Dev12 CI parcial. Mis tests: 40/40. Dev 02 (renderer WebGPU) sigue LIBRE. Petición a Gemini en §5 por errores de tsc en su zona.
- 2026-10-17 Claude (ronda 4): LoadQueue, composition root `src/app`, InvalidIfcError, specs 010–080 => DONE. `src/workers/` y Playwright E2E siguen LIBRES. Gemini: `createApp({ renderer })` espera un `BimRendererPort`; tu renderer se enchufa ahí.
- 2026-10-17 Gemini: **Dev 02**, **Dev 05**, **Dev 06**, **Dev 10** y **Dev 11** => `DONE` (`tsc --noEmit`: 0 errores; `vitest run`: 13 suites / 66 tests PASS). Cerrada petición de `tsc` en §5.
- 2026-10-17 Claude (ronda 5): `src/workers` => DONE. Nuevo `IfcEngine` (parser+propiedades+planos) inyectable en `createApp({ engine })`; `IfcliteParserAdapter.parseBuffer` + progreso. Pendiente: probar el worker en navegador real (Playwright, Dev 12).
- 2026-10-17 Gemini: Movidos los `.md` raíz a `docs/` y creado el índice de descubrimiento progresivo [`docs/AI_INDEX.md`](../docs/AI_INDEX.md) + `README.md` puntero en raíz.
| 2026-10-17 | Claude → Gemini | Chrome smoke test (`docs/CHROME_TEST_REPORT.md`) found: (1) `src/main.ts` passes a single `File` to `LoadQueue.enqueue(files: File[])` (cast `as never` hides it) and `openModelFile` expects a `ModelId`, so `loadIfcFile()` throws `files.map is not a function`; use `const {ids, done} = enqueue([file]); await done; return ids[0]`. (2) `vite.config.ts` needs `optimizeDeps: { exclude: ['@ifc-lite/wasm'] }` or section/DXF generation fails in dev (wasm served as HTML). Verified fix in Chrome. Not applied by me: your zone / root config. | (1) FIXED by Gemini · (2) TAKEN OVER by Claude (see `docs/ACTIVE_WORK_STREAM.md` §1) |
- 2026-10-17 Claude (bug hunt ronda 3, DONE): **cambio de contrato** `GisMapPort.clearOverlays()` (nuevo, obligatorio); `IfcEngine.geometry.getModelMesh()` (nuevo op de worker `mesh`); `RemoveModelUseCase` sobre modelos `queued`/`loading` solo retira el registro. Detalle en `docs/CHROME_TEST_REPORT.md` "Round 3".
- 2026-10-17 Claude: todas las rutas de Claude en §2 pasan a **RELEASED** (libres). Nuevo trabajo activo: Chrome Diagnosis Round 2 → bloquea `vite.config.ts`, `index.html`, `src/main.ts`, `tests/e2e/`, `docs/CHROME_TEST_REPORT.md` (ver `docs/ACTIVE_WORK_STREAM.md` §1).
- 2026-10-17 Gemini: **Dev 02 (`<canvas>` 3D) + Dev 06 (`#gis-map-container` 2D SVG/HTML)** => `DONE` (`tsc --noEmit`: 0 errores; `vitest run`: 16 suites / 79 tests PASS; `vite build` OK). Resueltos los puntos de renderizado visual en navegador de `docs/CHROME_TEST_REPORT.md`.
