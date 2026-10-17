# 060 — Seguridad y privacidad

- **NFR-060-1** Local-first: los IFC se procesan en el navegador; no hay backend ni subida de archivos.
- **NFR-060-2** Servicios externos (teselas, WMS/WMTS) solo por URL configurada por el usuario; sin claves incrustadas; se informa de fallos CORS y se continúa sin mapa (Dev 06).
- **NFR-060-3** Los datos de usuario que llegan a SVG/DXF se escapan o se sanean (atributos XML, nombres de capa, saltos de línea en TEXT) — cubierto por `tests/unit/export`.
- **NFR-060-4** Entrada no confiable: un fichero que no sea IFC se rechaza (`InvalidIfcError`) sin dejar estado parcial (parser y renderer se liberan).
- **NFR-060-5** Cabeceras COOP `same-origin` + COEP `credentialless` en Vercel (`vercel.json`), comprobadas en CI.
- **NFR-060-6** Licencias: `@ifc-lite/*` es MPL-2.0; los cambios en esos paquetes deben publicarse. No se modifican; solo se usan tras puertos.
- **Pendiente** Límite de tamaño de fichero y política de sesión exportada (JSON) sin rutas locales.
