# Protocolo de Ejecución y Validación del Spike (Fase 0)

**Documento:** `SPIKE_PROTOCOL.md`  
**Proyecto:** Visor Web BIM/GIS (`VisorGuBIMGal`)  
**Motor evaluado:** `@ifc-lite/*` (`@ifc-lite/parser`, `@ifc-lite/geometry`, `@ifc-lite/drawing-2d`, `@ifc-lite/renderer`)  
**Fecha:** 2026-10-17  
**Estado:** Activo / Aprobado para ejecución técnica inmediata  
**Criterio rector:** SDD (Specification-Driven Development) — No iniciar la arquitectura de producción hasta validar las asunciones técnicas críticas.

---

## 1. Objetivos del Spike

El Spike de Fase 0 tiene como propósito validar de forma empírica y reproducible las 5 asunciones críticas del proyecto antes de asignar tareas a los squads de desarrollo:

1. **APIs reales y parseo WASM:** Verificar que `@ifc-lite/parser` procesa archivos IFC válidos, extrae jerarquía espacial (`IfcProject`, `IfcSite`, `IfcBuilding`, `IfcBuildingStorey`) y propiedades sin fugas de memoria.
2. **Federación en memoria sin colisiones:** Validar la carga simultánea de dos modelos con `expressId` coincidentes, asegurando identidad compuesta `(modelId, expressId)`.
3. **Generación 2D y DXF:** Validar que `@ifc-lite/drawing-2d` genera planos vectoriales a cota $Z$ y exporta archivos DXF sintácticamente válidos.
4. **Compatibilidad gráfica (WebGPU / WebGL):** Comprobar el comportamiento de inicialización y la detección de hardware.
5. **Empaquetado y cabeceras estáticas:** Verificar que el build de producción con Vite compila sin errores y que la configuración de cabeceras COOP/COEP es compatible con WASM.

---

## 2. Conjunto de Datos de Prueba (Fixtures)

Se definen tres fixtures con licencias abiertas para cubrir diferentes escenarios de complejidad:

| ID Fixture | Archivo / Esquema | Tamaño | Entidades clave | Propósito en el Spike |
|---|---|:---:|---|---|
| **FIX-01** | `minimal_cube.ifc` (IFC4) | ~3 KB | `IfcWall`, `IfcExtrudedAreaSolid`, `IfcProject` | Prueba unitaria rápida, parseo básico, tiempo de arranque WASM. |
| **FIX-02** | `sample_storey.ifc` (IFC2X3) | ~25 KB | `IfcBuildingStorey`, `IfcWallStandardCase`, `IfcOpeningElement`, `IfcWindow` | Prueba de vanos (CSG), jerarquía espacial y corte 2D. |
| **FIX-03** | `federated_twin.ifc` | ~3 KB | Mismos `expressId` que FIX-01 con geometrías desplazadas | Validación de aislamiento de identidades en federación. |

---

## 3. Matriz de Pruebas y Criterios Cuantitativos de Aceptación (Thresholds)

| ID Prueba | Procedimiento | Métrica esperada | Criterio Fallo (No-Go) |
|---|---|---|---|
| **SPK-T01** | Inicialización del motor WASM y parseo de `FIX-01` y `FIX-02`. | Tiempo de parseo < 500 ms; extracción de 100% de entidades raíz. | Error en instanciación WASM o cuelgue de memoria. |
| **SPK-T02** | Carga concurrente de dos modelos con IDs coincidentes (`FIX-01` + `FIX-03`). | Búsqueda $O(1)$ por clave compuesta `(modelId, expressId)` sin sobreescritura. | Colisión de propiedades o sustitución de datos entre modelos. |
| **SPK-T03** | Corte por plano horizontal a $Z = 1.20\text{ m}$ con `@ifc-lite/drawing-2d`. | Generación de segmentos 2D válidos con distinción de corte/proyección. | Cero segmentos generados o excepción en el pipeline de corte. |
| **SPK-T04** | Generación y validación del archivo DXF exportado. | Archivo DXF sintácticamente correcto (cabecera `SECTION`, `HEADER`, `ENTITIES`, `EOF`). | Archivo corrupto o ilegible por lectores CAD estándar. |
| **SPK-T05** | Build de producción estático en Vite y verificación de cabeceras en `vercel.json`. | `npm run build` sin errores; `COOP: same-origin` y `COEP: credentialless` presentes. | Fallo al resolver módulos ESM/WASM o assets en build estático. |

---

## 4. Pasos de Ejecución Técnica

1. **Creación del entorno de Spike (`spike-runner`):**
   - Inicializar entorno TypeScript/Node en el workspace.
   - Instalar las versiones fijadas de `@ifc-lite/parser`, `@ifc-lite/geometry`, `@ifc-lite/drawing-2d`.
2. **Generación / Aprovisionamiento de Fixtures IFC:**
   - Crear los archivos IFC sintéticos y normalizados en `fixtures/`.
3. **Ejecución de Suites de Validación Automatizada:**
   - Script `validate-parser.ts`: mide tiempos de instanciación y parseo.
   - Script `validate-federation.ts`: comprueba aislamiento de modelos y mapeo de IDs.
   - Script `validate-drawing-dxf.ts`: ejecuta corte 2D, exporta DXF y verifica la estructura de entidades CAD.
4. **Validación del Build y Configuración Vercel:**
   - Configurar `vite.config.ts` y `vercel.json`.
   - Ejecutar compilación y validar artefactos de distribución.
5. **Emisión del Informe Final (`SPIKE_REPORT.md`):**
   - Registrar métricas de tiempo, consumo de memoria, versiones fijadas y veredicto formal Go / No-Go.
