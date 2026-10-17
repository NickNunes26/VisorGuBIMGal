# specs/ — Specification-Driven Development

Fuente de verdad del proyecto. **Un contrato público no cambia sin actualizar aquí y en `tests/`.**

| Archivo | Contenido | Estado |
|---|---|---|
| `000-vision.md` | Visión, alcance, principios | Draft |
| `020-architecture.md` | Capas, reglas de dependencia, mapa de módulos y puertos | Draft |
| `030-ifc-federation.md` | Identidad `(modelId, expressId)`, ciclo de vida de modelos | Draft |
| `adr/ADR-001-ifclite-as-primary-engine.md` | Decisión: IFClite como motor primario | Accepted |
| `010-functional-requirements.md` | Tabla FR con estado de implementación | Draft |
| `040-gis-coordinate-reference.md` | CRS, matriz column-major, confianza | Draft |
| `050-drawings-dxf.md` | Generación de secciones y exportación DXF/SVG | Draft |
| `060-security-privacy.md` | Local-first, saneado, licencias | Draft |
| `070-test-strategy.md` | Niveles, fixtures, reglas, CI | Draft |
| `080-deployment.md` | Vercel, COOP/COEP, composition root | Draft |

Los documentos de análisis y el índice progresivo para IA viven en [`docs/`](../docs/AI_INDEX.md) (`docs/SPEC_IFCLITE_BIM_GIS_VIEWER.md`, `docs/RIESGOS.md`, `docs/SPEC_CUSTOM_BIM_KERNEL.md`, `docs/DISTRIBUCION_TRABAJO_PARALELO_10_DEVS.md`, `docs/SPIKE_PROTOCOL.md`, `docs/SPIKE_REPORT.md`); estos `specs/` los destilan en piezas pequeñas y verificables.

IDs: `FR-###` funcionales, `NFR-###` no funcionales, `ADR-###` decisiones. Coordinación multi-agente: [`coordination/WORK_CLAIMS.md`](../coordination/WORK_CLAIMS.md).
