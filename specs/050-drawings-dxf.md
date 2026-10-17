# 050 — Planos y exportación DXF/SVG

Implementa: `infrastructure/ifclite/drawing-2d` (generación), `infrastructure/export` (DXF/SVG). Tests: `tests/integration/ifclite-parser/drawing.integration.test.ts`, `tests/unit/export`.

## Generación
- **FR-050-1** `DrawingGeneratorPort.generateSection(modelIds, plane)` acepta planos `Ax+By+Cz+D=0` con **normal axial** (solo una de A, B, C distinta de 0). Otro caso → `UnsupportedSectionPlaneError`.
- **FR-050-2** IFClite usa mundo Y-arriba: `(x,y,z)_mundo = (x, z, −y)_IFC`. Mapeo: C→eje `y` (planta), A→eje `x`, B→eje `z` con `position = d/b`. Planta: se invierte Y del dibujo para recuperar Y de IFC.
- **FR-050-3** Capas: `IFC-CUT` (líneas y contornos de corte), `IFC-PROJECTION` (proyección, silueta, crease, boundary), `IFC-HIDDEN`, `IFC-HATCH` (polígonos con huecos), `ANNOTATIONS`. Las vacías se omiten.
- **FR-050-4** Federado: se corta cada modelo y se acumulan las entidades por capa. `metadata.models` lista los orígenes. Limitación: el `DrawingDocument` no conserva el `expressId` por entidad (manifiesto lateral pendiente, SPEC §9.3).
- **Verificado** Planta Z=1,20 del FIX-01 → polígono de 5,0 × 0,3 m.

## Exportación
- **FR-050-5** DXF R12 (`AC1009`), tabla de capas, `LINE`/`POLYLINE`/`TEXT`; los polígonos salen como polilíneas cerradas (R12 no tiene HATCH). Nombres de capa saneados (mayúsculas, sin `<>/\":;?*|=`, ≤31).
- **FR-050-6** Bytes en Windows-1252 (`€`→0x80, fuera de rango → `?`).
- **FR-050-7** SVG: un `<g>` por capa, Y invertida, metadatos (`units`, `kind`, `crs`) escapados en atributos `data-*`.
- **Pendiente** Abrir en LibreCAD/QCAD (manual); georreferenciar entidades antes de exportar; hatch sólido en DXF.
