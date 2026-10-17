# 070 — Estrategia de pruebas

| Nivel | Carpeta | Qué prueba | Comando |
|---|---|---|---|
| Unitarias | `tests/unit/**` | Casos de uso con puertos simulados; conversores y exportadores puros | `npx vitest run tests/unit` |
| Integración | `tests/integration/**` | Adaptadores IFClite y composition root con IFC reales (WASM en Node) | `npx vitest run tests/integration` |
| E2E | `tests/e2e/` | Navegador real (Playwright): carga, render, fugas de memoria | _Pendiente (Dev 12)_ |
| Spike | `spike/` | Validación de Fase 0 (`SPIKE_REPORT.md`, veredicto GO) | `npm run test:spike` |

## Fixtures
- Canónicos del Spike: `fixtures/` (solo lectura). FIX-01 `minimal_cube.ifc`, FIX-03 `federated_twin.ifc` (mismo `#50`).
- Propios de tests: `tests/fixtures/props_georef.ifc` (Pset, material, puerta, `IfcMapConversion` EPSG:25829).

## Reglas
1. Un contrato público no cambia sin test y spec.
2. Las pruebas de adaptador usan IFC reales, no mocks de IFClite.
3. Rutas de import de tests: desde `tests/<nivel>/<mod>/` usar `../../../src/...`.
4. CI (`.github/workflows/ci.yml`): `tsc --noEmit`, `vitest run`, `vite build`, cabeceras. Debe pasar en cada PR.

## Huecos conocidos
Medición de memoria tras cargas repetidas en navegador (RSK-03), validación DXF en CAD real, IFC grandes (>50 MB).
