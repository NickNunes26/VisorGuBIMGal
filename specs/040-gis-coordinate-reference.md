# 040 — GIS y referencia de coordenadas

Implementa: `infrastructure/ifclite/parser` (lectura), `infrastructure/coordinates-proj4` (conversión). Tests: `tests/unit/coordinates`, `tests/integration/ifclite-parser`.

- **NFR-040-1** `CoordinateReference.localToMap` es una matriz 4×4 **column-major** (traslación en índices 12–14). Coincide con `transformMatrix` de IFClite.
- **NFR-040-2** Solo se marca `confidence: "verified"` si hay `IfcMapConversion` **y** un `IfcProjectedCRS` con nombre `EPSG:<n>`. En otro caso `"unknown"`.
- **NFR-040-3** `CoordinateServicePort` devuelve `null` (nunca una estimación) si la confianza es `unknown`, falta la matriz o el CRS no está registrado en proj4.
- **NFR-040-4** Ida y vuelta local→lon/lat→local con rotación y escala: error < 1 mm (test).
- **NFR-040-5** CRS incluidos: EPSG:25829/25830/31 (UTM ETRS89). Otros: `registerCrs(code, proj4def)`.
- **Pendiente** Datum vertical, factores de escala por eje (`FactorX/Y/Z`), mapa Leaflet (Dev 06), CesiumJS (fase 2).
