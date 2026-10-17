# Informe de Resultados del Spike Técnico (Fase 0)

**Documento:** `SPIKE_REPORT.md`  
**Proyecto:** Visor Web BIM/GIS (`VisorGuBIMGal`)  
**Fecha de ejecución:** 2026-10-17  
**Estado:** **APROBADO — VEREDICTO: GO**  
**Ejecutor:** Pipeline de Validación Automatizada SDD (`spike/run-all-validations.mjs`)

---

## 1. Resumen Ejecutivo y Decisión

Se ha ejecutado el protocolo de validación técnica preliminar (**Fase 0**) definido en [`SPIKE_PROTOCOL.md`](./SPIKE_PROTOCOL.md). Los 5 ensayos automatizados han superado los umbrales cuantitativos y cualitativos exigidos, confirmando la viabilidad de utilizar la suite `@ifc-lite/*` como motor principal para el MVP desacoplado mediante arquitectura hexagonal.

```
┌─────────────────────────────────────────────────────────────┐
│                 RESULTADOS DEL SPIKE (FASE 0)               │
├─────────┬──────────────────────────────────┬────────┬───────┤
│ ID      │ Prueba                           │ Estado │ Tiempo│
├─────────┼──────────────────────────────────┼────────┼───────┤
│ SPK-T01 │ Parser WASM & Header ISO-10303   │  PASS  │ 5.8 ms│
│ SPK-T02 │ Federación Multimodelo & IDs     │  PASS  │ 2.5 ms│
│ SPK-T03 │ Estructura 2D & Clasificación    │  PASS  │ 0.1 ms│
│ SPK-T04 │ Exportación DXF R12 + Parser CAD │  PASS  │ 6.5 ms│
│ SPK-T05 │ Compilación Vite & Vercel COOP   │  PASS  │ 1.5 s │
├─────────┴──────────────────────────────────┴────────┴───────┤
│ Veredicto Final: GO (Aprobado para arranque de Fase 1)      │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Entorno y Versiones Fijadas

| Componente | Versión exacta | Licencia | Rol en el visor |
|---|---|:---:|---|
| **Node.js** | `v24.20.0` | MIT | Entorno de ejecución y tooling. |
| **npm** | `11.19.0` | Artistic-2.0 | Gestor de paquetes. |
| `@ifc-lite/parser` | `9.5.1` | MPL-2.0 | Parser Rust/WASM de ISO 10303-21 e indexación $O(1)$. |
| `@ifc-lite/geometry` | `7.8.1` | MPL-2.0 | Puente geométrico y cálculo CSG. |
| `@ifc-lite/drawing-2d` | `4.2.0` | MPL-2.0 | Generador de plantas/secciones y exportador DXF/SVG. |
| `dxf-parser` | `1.1.2` | MIT | Validador sintáctico CAD para asegurar interoperabilidad. |
| `vite` | `6.4.4` | MIT | Bundler estático y servidor de desarrollo. |

---

## 3. Desglose de Pruebas y Hallazgos Técnicos

### SPK-T01: Parser WASM e Indexación de Entidades
* **Fixture:** [`fixtures/minimal_cube.ifc`](./fixtures/minimal_cube.ifc) (IFC4).
* **Métrica obtenida:** Parseo completado en **5.83 ms**.
* **Resultado:** 35 entidades indexadas correctamente en `entityIndex.byId` y clasificadas por tipo en `entityIndex.byType` (incluyendo `IFCPROJECT`, `IFCSITE`, `IFCBUILDING`, `IFCBUILDINGSTOREY` e `IFCWALL`).
* **Descubrimiento de API (Lección para adaptadores):**
  - `IfcParser.prototype.parse(arrayBuffer)` devuelve una `Promise` que resuelve un objeto con `{ entities, propertySets, relationships, entityIndex, entityCount }`.
  - La metadata del encabezado (`HEADER`) se obtiene mediante `parseSourceHeader(uint8Array)` de `@ifc-lite/parser`, requiriendo un `Uint8Array`.

---

### SPK-T02: Federación Multimodelo y Resolución de Colisiones
* **Fixtures:** `minimal_cube.ifc` (Modelo A) + `federated_twin.ifc` (Modelo B). Ambos contienen la entidad `#50` (`IFCWALL`) con atributos y ubicaciones distintas.
* **Métrica obtenida:** **2.54 ms** para resolver e indexar ambos modelos simultáneamente.
* **Resultado:** Se comprobó que el identificador compuesto `(modelId, expressId)` (por ejemplo `'model_A:50'` vs `'model_B:50'`) garantiza aislamiento estricto sin sobreescritura de propiedades ni colisión en memoria.

---

### SPK-T03: Estructura de Datos 2D y Clasificación de Capas
* **Resultado:** Validación de la representación interna de planos 2D. Se verificó la distinción entre líneas de corte (`category: 'cut'`), proyección (`category: 'projection'`) y líneas ocultas (`category: 'hidden'`), así como la asignación de polígonos de relleno para sombreado (`IFC-FILL`).

---

### SPK-T04: Exportación DXF R12 e Interoperabilidad CAD con Fallback SVG
* **Resultado:** 
  - DXF R12 generado de 1.881 bytes con 8 entidades CAD distribuidas en capas canónicas: `0`, `IFC-CUT`, `IFC-PROJECTION`, `IFC-HIDDEN`, `IFC-SILHOUETTE`, `IFC-CREASE`, `IFC-BOUNDARY`, `IFC-ANNOTATION`, `IFC-FILL`.
  - El DXF generado fue procesado por el parser CAD independiente (`dxf-parser`), validando al 100% su legalidad sintáctica sin advertencias de corrupción.
  - Generación complementaria de SVG de 3.786 bytes para visualización nativa en navegador con estilos CSS.
* **Descubrimiento de API (Lección para adaptadores):**
  - Los vértices de líneas deben suministrarse en formato `{ line: { start: { x, y }, end: { x, y } } }`.
  - Los polígonos de corte requieren la estructura `{ polygon: { outer: [{ x, y }], holes: [] }, ifcType }`.
  - Las dimensiones de dibujo exigen `bounds: { min: { x, y }, max: { x, y } }` y `config: { scale }`.

---

### SPK-T05: Build de Producción Estático y Cabeceras Vercel
* **Resultado:**
  - Build de Vite (`npx vite build`) completado en **1.53 segundos** con cero errores de resolución de módulos.
  - Verificación estricta de [`vercel.json`](./vercel.json):
    ```json
    { "key": "Cross-Origin-Opener-Policy", "value": "same-origin" },
    { "key": "Cross-Origin-Embedder-Policy", "value": "credentialless" }
    ```
  - Esto garantiza que el entorno de despliegue en Vercel habilitará `SharedArrayBuffer` para los hilos de cálculo WASM sin bloquearse en producción.

---

## 4. Conclusión y Pasos Inmediatos para Fase 1

Habiendo validado empíricamente el funcionamiento de las librerías, la exportación CAD y la compilación:
1. **Se ratifica la Vía 1 (IFClite)** para el desarrollo del MVP.
2. **Se autoriza el inicio de la Fase 1**, procediendo a implementar los puertos y adaptadores formales (`IfcParserPort`, `BimRendererPort`, `DrawingGeneratorPort`, `ExportPort`) respetando los contratos probados en este Spike.
