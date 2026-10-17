# 020 — Arquitectura

Estado: Draft · Dueño: Claude · Fuente: `SPEC_IFCLITE_BIM_GIS_VIEWER.md` §5–§6.

## Capas y reglas de dependencia

```
ui ──▶ application ──▶ domain
           ▲
infrastructure (implementa los puertos de application/ports)
```

1. `domain/` — tipos puros y errores. Sin imports externos ni APIs del navegador.
2. `application/ports/` — interfaces hacia el exterior. `application/use-cases/` — orquestación; recibe puertos por constructor (inyección de dependencias).
3. `infrastructure/` — adaptadores. **Único lugar donde se importa `@ifc-lite/*`** (`infrastructure/ifclite/`). Traducen tipos de IFClite a tipos del dominio.
4. `ui/` — invoca casos de uso; nunca parsea IFC.
5. `workers/` — tareas CPU en Web Worker. `app/` — composición (único sitio que instancia adaptadores).

## Mapa de módulos → puerto → propietario (ver `coordination/WORK_CLAIMS.md`)

| Módulo | Puerto / Contrato | Archivo |
|---|---|---|
| `infrastructure/ifclite/parser`, `store` | `IfcParserPort`, `PropertyReaderPort` | `application/ports/ifc-parser.port.ts`, `property-reader.port.ts` |
| `infrastructure/ifclite/renderer` | `BimRendererPort` | `bim-renderer.port.ts` |
| `infrastructure/ifclite/drawing-2d` | `DrawingGeneratorPort` | `drawing-generator.port.ts` |
| `infrastructure/export` | `ExportPort` | `export.port.ts` |
| `infrastructure/storage` | `SessionStoragePort` | `session-storage.port.ts` |
| `infrastructure/gis-leaflet` | `GisMapPort` | `gis-map.port.ts` |
| (proj4) | `CoordinateServicePort` | `coordinate-service.port.ts` |

## Tipos de dominio
`ModelId`, `ElementRef`, `ModelRecord`, `SpatialNode`, `ElementProperties` (`domain/models`); `CoordinateReference` (`domain/coordinates`); `DrawingDocument`, `SectionPlane` (`domain/drawings`); `SessionState` (`domain/session`).

## Cambios sobre los contratos de la SPEC §6
- `BimRendererPort` añade `unloadGeometry`, `setModelVisible`, `isolateElements` (necesarios para federación, FR de aislamiento y liberación de memoria RSK-03).
- `PropertyReaderPort` y `CoordinateServicePort` son nuevos (DISTRIBUCION no nombraba puerto para Dev 07/09).
- `ModelRecord.displayTransform` añadido (alineación manual, SPEC §7).

## Verificación
`npx vitest run tests/unit` — los casos de uso se prueban con puertos simulados, sin IFClite.
