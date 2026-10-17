# 000 — Visión

Visor web BIM/GIS, sin backend, que abre uno o varios IFC federados, permite inspeccionar propiedades, situar los modelos en un mapa y exportar planos 2D (SVG/DXF). Motor primario: IFClite (ver ADR-001).

## Principios
1. **Hexagonal:** dominio y casos de uso no conocen IFClite, Leaflet, IndexedDB ni el DOM.
2. **Federación honesta:** modelos sin referencia compartida no se fingen alineados.
3. **Verificar antes de afirmar:** georreferencia, DXF y rendimiento se validan con pruebas, no por suposición.
4. **Local-first:** los archivos del usuario no salen del navegador.

## Fuera de alcance inicial
Edición de IFC, backend, colaboración multiusuario, kernel propio (ver `SPEC_CUSTOM_BIM_KERNEL.md`, solo hoja de ruta).

## Referencias
`SPEC_IFCLITE_BIM_GIS_VIEWER.md` (§1–§4), `RIESGOS.md`.
