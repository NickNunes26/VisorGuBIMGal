# 010 — Requisitos funcionales (MVP)

Estado: Draft · Estado de implementación a 2026-10-17 (ver `coordination/WORK_CLAIMS.md`).

| ID | Requisito | Spec | Estado |
|---|---|---|---|
| FR-001 | Cargar uno o varios IFC (IFC2X3/IFC4) con cola de concurrencia limitada | 030 | Núcleo hecho (`LoadQueue`, parser real); falta Worker |
| FR-002 | Rechazar archivos que no sean IFC con mensaje claro | 030 | Hecho (`InvalidIfcError`) |
| FR-003 | Mostrar/ocultar, aislar y retirar modelos | 030 | Hecho (casos de uso); UI en Dev 10 |
| FR-004 | Árbol espacial Project > Site > Building > Storey > elementos | 020 | Hecho (lector) |
| FR-005 | Propiedades, Psets y materiales por elemento | 020 | Hecho (lector) |
| FR-006 | Filtrar por clase IFC | 020 | Hecho |
| FR-007 | Planta/sección por plano axial → `DrawingDocument` | 050 | Hecho (oblicuos no soportados) |
| FR-008 | Exportar DXF R12 y SVG | 050 | Hecho (validado con `dxf-parser`; falta CAD real) |
| FR-009 | Georreferencia IfcMapConversion + CRS y proyección a lon/lat | 040 | Hecho |
| FR-010 | Mapa 2D con WMS/WMTS | 040 | En curso (Gemini, Dev 06) |
| FR-011 | Persistir y restaurar sesión local | — | En curso (Gemini, Dev 05) |
| FR-012 | Render 3D WebGPU con fallback | 080 | En curso (Gemini, Dev 02) |
| FR-013 | Corte de plano oblicuo | 050 | Fuera del MVP (limitación de `@ifc-lite/drawing-2d@4.2.0`) |
