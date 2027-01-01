Estado: CORREGIDO (9a0d6f8) — VERIFICADO (c54fad0) — VERIFICADO (c54fad0)
# 26 — Ronda 0, chat B

- **Rama:** `gemini/bc3-5d` (unida desde `feat/bc3-5d`, fast-forward)
- **Commit de partida:** `bf867be` (`test: run unit files in parallel and warm the page before the browser suites`)
- **Fecha:** 2026-12-31
- **Cómo se probó:**
  - Comprobación de tipos (`node node_modules/typescript/bin/tsc --noEmit`): 0 errores.
  - Pruebas unitarias (`node scripts/run-unit-tests.mjs`): 139 archivos pasados, 0 fallos.
  - Auditoría de los 46 errores **críticos y altos** de los seis informes `docs/22_bugs_5d_*.md` (en la carpeta de A) sobre el código de `bf867be`: verificación ejecutada en Node (`--experimental-strip-types`) para todos los casos de dominio, lectura/escritura BC3, QTO, comparación, valor ganado, almacén y sincronización, y lectura directa del código actual para los casos puramente visuales/UI. No se ha lanzado navegador en esta ronda 0.

## Resumen

- **Críticos:** 1 (`R0-B01`, procedente de `B1-01`, sigue presente)
- **Altos:** 0 (todos los fallos altos principales están corregidos; uno conserva un resto de gravedad media)
- **Medios:** 1 (`R0-B02`, resto sin corregir de `B34-08`)
- **Bajos:** 0
- **Total abiertos en ronda 0 (B):** 2 (ambos en archivos propiedad de chat A)

## Lista de comprobación

Verificación de cada error crítico y alto de los seis informes `docs/22_bugs_5d_*.md`:

| Origen | Gravedad original | Descripción resumida | Estado hoy | Cobertura | Motivo / Detalle |
|---|---|---|---|---|---|
| `Claude_1-2` L1 | Crítica | Certificación con capítulo compartido duplica importe al volver de BC3 | Corregido | probada | Ejecutado en Node: `ev=200`, `reRead=200`, `qtys={"A/S/P":10}` |
| `Claude_1-2` L2 | Alta | Porcentaje sin `%` en el código (`~D` campo 3) no se suma | Corregido | probada | Ejecutado en Node: `pem=309` |
| `Claude_1-2` L3 | Alta | Importar certificación: misma partida en capítulo ausente borra la primera | Corregido | probada | Ejecutado en Node: `qty=30`, `unmatched=["02/X"]` |
| `Claude_1-2` L4 | Alta | QTO escribe `0,000` en elementos pequeños (`0,0004 m³`) | Corregido | probada | Ejecutado en Node: `dimsDec=5`, `qty=0.04` (100 piezas) |
| `Claude_1-2` L5 | Alta | Guardar cambia medición con factor (`100 × 0,034`) y sin líneas | Corregido | probada | Ejecutado en Node: `r1=34`, `r2=34` |
| `Claude_1-2` L6 | Alta | Guardar borra descomposición sin `~C` / sinónimo antes de `~C` | Corregido | probada | Ejecutado en Node: ambos casos `r1=210`, `r2=210`, `missingW=0` |
| `Claude_3-4` C34-01 | Crítica | `parseAmount('0.500')` certifica 500 | Corregido | probada | Ejecutado en Node (`es-ES` y `en-US`): 8/8 casos exactos |
| `Claude_3-4` C34-02 | Crítica | Comparar con modelo inventa diferencias (2 fases, sin GUID, factor, deducción) | Corregido | probada | Ejecutado en Node: `match=5`, `differs=0`, `netDelta=0` |
| `Claude_3-4` C34-03 | Alta | Mismo código en 2 capítulos por propiedad `BC3` | Corregido | probada | Ejecutado en Node: `partsOf` reparte proporcionalmente, `netDelta=0` |
| `Claude_3-4` C34-04 | Alta | Coste real de tarea fuera de línea base no entra en AC/CPI | Corregido | probada | Ejecutado en Node: `AC=10739.82`, `CPI=0.0689` |
| `Claude_3-4` C34-05 | Alta | Tarea enlazada tras línea base no avisa (`outside`) | Corregido | probada | Ejecutado en Node: `outside=1`, `actual.of=1` |
| `Claude_3-4` C34-06 | Alta | PV congelado cambia al añadir festivos al calendario | Corregido | probada | Ejecutado en Node: `pvBefore=443.892`, `pvAfter=443.892` |
| `Claude_3-4` C34-07 | Alta | IFC reexportado: comparación y colores no usan propiedad `BC3` | Corregido | probada | Ejecutado en Node: `extra`, `compare`, `costColors` y `certColors` enlazan `NEW_GUID` |
| `Claude_5-6` C1 | Crítica | `0.125` se guarda como 125 (`parseAmount`) | Corregido | probada | Mismo caso que C34-01, probado en Node |
| `Claude_5-6` C2 | Crítica | Importar certificación pierde cantidades / hermano repetido en capítulo | Corregido | probada | Ejecutado en Node: caso 1 `qty=30` + `unmatched`; caso 2 hermano parcial va a `unmatched=["A/X"]` |
| `Claude_5-6` A1 | Alta | Abrir archivo durante restauración de sesión borra certificaciones | Corregido | probada | Ejecutado en Node (`createBudgetStore`): `undo=true`, `undoCerts=1` |
| `Claude_5-6` A2 | Alta | Certificaciones de una obra pasan a otra / cambio de precio sin aviso | Corregido | probada | Ejecutado en Node: otra obra `certs=0, undo=true, adoptable=true`; misma obra con otro precio `replaced={kept:true, before:375.32, now:432}` |
| `Claude_5-6` A3 | Alta | Dos pestañas borran certificaciones de la otra | Corregido | probada | Ejecutado en Node (`certificationSync.ts`: `changesBetween`/`withChanges`) y cubierto por `t240` |
| `Claude_5-6` A4 | Alta | Certificación importada con otros precios no avisa diferencia de importe | Corregido | solo leída | Leído `src/ui/components/cost/budgetTools.ts:294-301`: compara `inFile` y `here` y muestra `cost.certOtherAmount`; no probado en navegador |
| `Gemini_1-2` B1-01 | Crítica | `certifiedQuantity` fuerza parciales al 100 % y recorta sobrecertificaciones | **SIGUE PRESENTE (`R0-B01`)** | probada | Reproducido 2 de 2 en Node (`certifiedLines.ts:39-42`) |
| `Gemini_1-2` B1-02 | Crítica | Capítulos repetidos con mismo resumen o primer capítulo vacío | Corregido | probada | Ejecutado en Node: caso A `pem=70`, caso B `pem=50`, ambos con aviso `repeatedChapter` |
| `Gemini_1-2` B1-03 | Alta | Ida y vuelta altera PEM con `factor ≠ 1` y suma exacta de líneas | Corregido | probada | Ejecutado en Node: `r1=1050`, `r2=1050` |
| `Gemini_1-2` B1-04 | Alta | `CODIGOS_PORCENTAJE` en capítulos ignorado y perdido al guardar | Corregido | probada | Ejecutado en Node: `r1=310`, `r2=310` |
| `Gemini_1-2` B1-05 | Alta | `~N` pierde fórmula tipo 3 heredada de `~M` | Corregido | probada | Ejecutado en Node: `pem=200`, `warnings=[]` |
| `Gemini_1-2` B1-06 | Alta | `~M` solo con líneas de subtotal anula medición a 0 | Corregido | probada | Ejecutado en Node: `pem=50` |
| `Gemini_1-2` B1-07 | Alta | CP850 en mayúsculas + `m³` detectado como ANSI | Corregido | probada | Ejecutado en Node: `charset=850`, `unit=m³` y resumen intactos |
| `Gemini_1-2` B1-08 | Alta | `undoDoubleEncoding` corrompe UTF-8 `Ø¾"`, `Ø½"`, `×²` | Corregido | probada | Ejecutado en Node: las tres cadenas quedan intactas |
| `Gemini_1-2` B1-09 | Alta | `~K` campo 3 con 12 valores y sin divisa desplaza decimales | Corregido | probada | Ejecutado en Node: decimales idénticos con y sin `EUR` |
| `Gemini_1-2` B1-10 | Alta | Partida repetida con `POSICION` vacía en `~M` pierde líneas | Corregido | probada | Ejecutado en Node: ambas partidas conservan su línea (`First` y `Second`) |
| `Gemini_1-2` B1-11 | Alta | Recurso auxiliar `M%1` con descomposición y precio 0 vale 0 | Corregido | probada | Ejecutado en Node: `pem=10` |
| `Gemini_1-2` B1-12 | Alta | QTO escribe `< 0,0005` como 0 | Corregido | probada | Mismo caso que L4, probado en Node |
| `Gemini_3-4` B34-01 | Alta | Comparar muestra `0,000` / delta negativo en parcial ausente o sin medición | Corregido | probada | Ejecutado en Node: `modelQuantity=null`, `delta=null`, `amountDelta=null` |
| `Gemini_3-4` B34-02 | Alta | EV congela `cost: 0` ocultando `outside` e inflando `actual.of` | Corregido | probada | Mismo caso que C34-05, probado en Node (`outside=1`, `actual.of=1`) |
| `Gemini_3-4` B34-03 | Alta | Columna Valor ganado muestra moneda falsa y Curva S mezcla divisas | Corregido | solo leída | Leído `GanttTimeline.tsx:473-481,533,804` (`'baseline'`) y `GanttPlannerWindow.tsx:477-478` (`sameMoney`); no probado en navegador |
| `Gemini_3-4` B34-04 | Alta | Coste real acepta negativos y `parseAmount` acepta miles mal agrupados | Corregido | probada | `parseAmount` (`1.23.456,78=null`, `1..2,5=null`, `1250,50 USD=1250.5`) y `parseScheduleJson` (`-150 → undefined`) probados en Node; `GanttTimeline.tsx:621` `(value ?? 0) < 0` solo leído |
| `Gemini_3-4` B34-05 | Alta | `withShare` borra enlace cuando los repartos importados suman > 1 | Corregido | probada | Ejecutado en Node: `A` conserva `share: 0.2` |
| `Gemini_3-4` B34-06 | Alta | IFC reexportado falla en Comparar y Color por certificado | Corregido | probada | Mismo caso que C34-07, probado en Node |
| `Gemini_3-4` B34-07 | Alta | «Resaltar diferencias» sigue bloqueado al pulsar otra partida | Corregido (con sospecha residual) | solo leída | Leído `budgetTools.ts:242` (`selectedId` limpia `shown`); ver Sospechas si la partida ya estaba seleccionada antes |
| `Gemini_3-4` B34-08 | Alta | Modelo oculto / duplicado: aislar deja escena en blanco; colores cuentan 72; prop `BC3` duplica | Parcialmente corregido (**residuo `R0-B02`**) | probada | Enlace por GUID probado en Node (`m1` únicamente); colores `uncounted` solo leídos en `budgetTools.ts:219-225` y `costColors.ts`; enlace por propiedad `BC3` sigue incluyendo el modelo oculto (`R0-B02`, probado 2/2 en Node) |
| `Gemini_5-6` B56-01 | Crítica | `parseAmount` multiplica por 1.000 (`0.500`, `1234.567`) | Corregido | probada | Mismo caso que C34-01, probado en Node |
| `Gemini_5-6` B56-02 | Crítica | Presupuesto distinto hereda certificaciones / cert vacía se pierde en v2 | Corregido | probada | Ejecutado en Node: proyecto B no hereda; v2 conserva cert vacía |
| `Gemini_5-6` B56-03 | Alta | Dos pestañas borran certificaciones en IndexedDB | Corregido | probada | Mismo caso que A3, probado en Node |
| `Gemini_5-6` B56-04 | Alta | «Limpiar sesión» deja presupuesto y certs en `undo` | Corregido | solo leída | Leído `sessionSync.ts:569` (`stores.budget?.forget()`) y `budgetStore.ts:522` (`store.reset()` sin `undo`); no probado en navegador |
| `Gemini_5-6` B56-05 | Alta | Botón «Limpiar sesión» ausente si solo hay presupuesto BC3 | Corregido | solo leída | Leído `sessionDb.ts:775` (`hasWork: ... || keys.includes('budget')`) y `SessionStorageControl.tsx:39`; no probado en navegador |
| `Gemini_5-6` B56-06 | Alta | Partida `%` con unidad `ud` y precio escrito cobra con base 0 al exportar | Corregido | probada | Ejecutado en Node: `ev=0`, `exportedReRead=0` |
| `Gemini_5-6` B56-07 | Alta | 800×600 / 640×600: 0 filas y cabeceras desalineadas 166 px en Certificaciones y Comparar | Corregido | solo leída | Leído `CertificationPanel.tsx`, `CertificationPanel.module.css`, `QuantityComparePanel.tsx`, `QuantityComparePanel.module.css` (`.tableHead` sticky dentro de `.tableWrap` con `min-height` y `overflow: auto`); no probado en navegador |

## Errores

### R0-B01 — `certifiedQuantity` fuerza al 100 % certificaciones parciales y recorta sobrecertificaciones al 100 % (regreso / no corregido de `B1-01`)
- **Gravedad:** Crítica
- **Pasos:**
  1. *Caso A (`decimals.quantity = 2`):* crear el BC3 mínimo:
     ```text
     ~V|x|FIEBDC-3/2024|t||ANSI|
     ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
     ~C|R##||Parcela|1000|
     ~D|R##|01#\1\1\|
     ~C|01#||Terreno|1000|
     ~D|01#|A\1\0.01\|
     ~C|A|ha|Desbroce|100000|
     ```
     Evaluar con `evaluateCertification` y exportar con `exportCertificationBc3` una certificación con `quantities: { '01/A': 0.015 }` (150 %) y otra con `quantities: { '01/A': 0.005 }` (50 %).
  2. *Caso B (`decimals.quantity = 0`):* cambiar `quantity` y `lineQuantity` de `~K` a `0`, partida `A` con `quantity = 1` y precio `100000` €. Evaluar con `quantities: { '01/A': 1.5 }` (150 %) y `quantities: { '01/A': 0.5 }` (50 %).
  3. *Caso C (medición con más decimales que `~K`):* `decimals.quantity = 2`, partida con `item.quantity = 0.004`. Evaluar `certifiedQuantity(0.001, { quantity: 0.004 }, 2)` (25 %).
- **Esperado:**
  - Caso A (`0.015` con 2 decimales): por redondeo FIEBDC-3 (`≥ 5` sube), `roundTo(0.015, 2) = 0.02` (`2.000,00 €`), o bien conservar `0.015` (`1.500,00 €`). Nunca recortar una sobrecertificación del 150 % hacia abajo a `0.01` (`1.000,00 €`).
  - Caso B (`1.5` con 0 decimales): `roundTo(1.5, 0) = 2` (`200.000,00 €`), o bien conservar `1.5` (`150.000,00 €`). Nunca recortar hacia abajo a `1` (`100.000,00 €`).
  - Caso C (`0.001` sobre `0.004`): `roundTo(0.001, 2) = 0` (nunca multiplicar ×4 saltando al 100 %, `0.004`).
- **Real:**
  - Caso A: tanto `0.005` como `0.015` devuelven `cumulativeQuantity = 0.01` y **`cumulativePem = 1.000,00 €`** (100 %). Al exportar BC3 tipo 3 con `0.015`, el archivo sale con `0.01` (`1.000,00 €`), sin aviso.
  - Caso B: tanto `0.5` como `1.5` devuelven `cumulativeQuantity = 1` y **`cumulativePem = 100.000,00 €`** (100 %).
  - Caso C: `certifiedQuantity(0.001, { quantity: 0.004 }, 2)` devuelve **`0.004`** (100 %, ×4 sin aviso).
- **Se repite:** 2 de 2 (Node sobre `bf867be`).
- **Causa:** `src/domain/cost/certifiedLines.ts:39-42` (propiedad de chat A; código movido desde `certification.ts` en A4):
  ```ts
  export function certifiedQuantity(quantity: number, item: Pick<BudgetItem, 'quantity'>, decimals: number): number {
    const half = 0.5 * 10 ** -Math.abs(decimals) * (1 + 1e-6);
    return Math.abs(quantity - item.quantity) <= half && quantity !== 0 ? item.quantity : roundTo(quantity, decimals);
  }
  ```
  Cualquier cantidad a distancia `≤ 0.5 * 10^-decimals` de `item.quantity` (incluida una sobrecertificación de `+0.5` o `+0.005`, o un 25 % de `0.004`) se sustituye por `item.quantity`, incluso cuando `item.quantity` ya tiene `≤ decimals` decimales o cuando `quantity` no coincide con `roundTo(item.quantity, decimals)`.
- **Parientes:** se usa en `src/domain/cost/certification.ts` (`certifiedAmounts`, `evaluateCertification`, `matchCertification`, `exportCertificationBc3`) y en `src/domain/cost/certifiedLines.ts:95` (`linesOf`, donde determina si una partida está certificada entera).
- **Arreglo propuesto (para chat A):** hacer el ajuste a `item.quantity` únicamente cuando `item.quantity` realmente tenga más decimales que `decimals` (`item.quantity !== roundTo(item.quantity, decimals)`) y `quantity` sea exactamente ese valor redondeado (`Math.abs(quantity - roundTo(item.quantity, decimals)) <= 1e-9`) o igual a `item.quantity` (`Math.abs(quantity - item.quantity) <= 1e-9`), en lugar de toda la banda `±half`.

### R0-B02 — `elementsOfItem` ignora modelos ocultos y duplica recuentos cuando enlaza por propiedad `BC3` (residuo de `B34-08`)
- **Gravedad:** Media (las partes altas originales de `B34-08` — escena en blanco al aislar por GUID y conteo doble en leyendas de color — sí están corregidas)
- **Pasos:**
  1. Presupuesto mínimo con una partida `01/B` sin líneas `~M` con GUID (`~D|01#|B\1\1\|~C|B|u|ByProp|10|`).
  2. Dos copias del mismo modelo (`m1` visible y `m2` en `hidden`), cada una con 1 elemento (`expressId: 2`, `globalId: '2Bc35DGubim00000000022'`, propiedad `Pset.BC3 = 'B'`).
  3. Llamar a `elementsOfItem(itemB, costLinks(budget, amounts), index, new Set(['m2']))`.
- **Esperado:** `found = 1` y `matches = { m1: [2] }` (igual que ocurre para el enlace por GUID en la misma función, donde `resA` da `found = 1` y `matches = { m1: [1] }`).
- **Real:** `found = 2` y `matches = { m1: [2], m2: [2] }` (incluye el modelo oculto `m2` y cuenta el elemento dos veces).
- **Se repite:** 2 de 2 (Node sobre `bf867be`).
- **Causa:** `src/ui/viewer/budgetElements.ts:95-100` (propiedad de chat A). El bucle por GUID (líneas 82-92) usa `newestFirst` priorizando modelos visibles y deteniéndose en el primero que tiene el GUID, pero el bucle de respaldo por `byCode` (líneas 95-100) recorre `models` completo sin mirar `hidden` ni deduplicar por `globalId`.
- **Parientes:** en `src/ui/components/cost/budgetTools.ts:108-120`, `guidsByProperty` devuelve `byCode` desde `elementsOfSteps`, que concatena GUIDs repetidos entre modelos (aunque `itemGuidsOf` luego deduplica los GUIDs con un `Set`).
- **Arreglo propuesto (para chat A):** en `budgetElements.ts:95-100`, recorrer `newestFirst` y deduplicar por el `globalId` del elemento (o preferir los modelos visibles cuando el mismo `globalId` existe en varios, igual que en el bucle por GUID).

## Sospechas

- **Residuo de `B34-07` (solo leído en código, sin reproducir en navegador):** en `src/ui/components/cost/budgetTools.ts:242`, `shown` se limpia cuando cambia `selectedId`, pero en `src/ui/components/cost/BudgetPanel.tsx:355` cambiar de vista (`setView('items')`) no llama a `props.tools.showElements(null)`. Si el usuario ya tenía seleccionada una partida `P` antes de abrir «Comparar» y pulsar «Resaltar diferencias», al volver a «Partidas» (o volver a pulsar `P`) `selectedId` no cambia y el resaltado «Difiere» podría seguir bloqueado en el 3D hasta pulsar una partida distinta. Queda pendiente de reproducir en navegador en la ronda 4.

## Fuera del 5D

Ninguno encontrado en esta ronda.

## Cruce

Veredicto sobre los errores de `docs/26_hunt_r0_A.md` (estado `LISTO PARA CRUZAR`, comprobado sobre `bf867be`):

- **`R0-A01` (Media — capítulo con deducción sin programar muestra > 100 % en «% en plan»):** **Confirmado.** Reproducido en Node con el caso mínimo (`capAmount = 740`, `capScheduled = 1240`, `formatShare(1240, 740) = "167,6 %"`, mientras `B` da `"0,0 %"`). Gravedad de acuerdo (**Media**). Causa confirmada en `src/ui/components/cost/BudgetPanel.tsx:815` (propiedad de chat A). Propuesta: corregir ahora (ponderar capítulos por importe absoluto, o no pasar del 100 % si hay partidas sin programar).
- **`R0-A02` (Baja — elemento con GUID fuera de norma IFC se exporta sin enlace y sin contarlo como «sin GUID»):** **Confirmado y corregido en `9a0d6f8`.** Reproducido en Node con `exportQtoToBc3` (`globalId: 'abc-123'` → `missingGuidCount = 0`, comentario releído `'E1#abc-123'`, `guids: []`). Gravedad de acuerdo (**Baja**). Propiedad confirmada: **`src/ui/viewer/qtoBudget.ts` pertenece a chat B** (`docs/21` §7 y `docs/23` §3). Causa exacta: `src/ui/viewer/qtoBudget.ts:502` solo comprueba `row.globalId.trim()` en vez de `isElementId(guid)` de `src/domain/cost/bc3Read.ts:201`. Parientes comprobados: `src/domain/cost/budgetRules.ts:575` ya usa `isElementId(guid) ? [guid] : []`; `src/domain/cost/spreadsheetBudget.ts:995` tampoco filtra por `isElementId` (anotado para revisar con aviso adecuado en ronda 2). Corregido en `src/ui/viewer/qtoBudget.ts` con test de regresión en `test/t230-qto-bc3-export-test.mjs`; verificados `tsc --noEmit`, 139/139 tests unitarios y suite `budget` en `gpu` (25/25).

Revisión adicional de las líneas que A marcó «solo leída» (`L10`/`B1-18` parte B en `QtoPanel.tsx`, `Bc3ExportDialog.tsx` y `CertificationPanel.tsx`; `B34-11` y `B34-12` en `CostCurveChart.tsx`; `B34-18` en `QuantityComparePanel.tsx` / `BudgetToolViews.tsx`): código revisado sin hallar errores nuevos en esta pasada.

## Verificación tras unión (paso 8, `c54fad0`)

Unido `feat/bc3-5d` (`c54fad0`) en `gemini/bc3-5d` y repetidos los pasos exactos de todos los errores que informó B en la ronda 0:

- **`R0-B01` (Crítica):** **Desaparecido.** En `c54fad0`: caso A (`0.015` de `0.01`, 2 dec.) da `cumulativeQuantity = 0.02`, `cumulativePem = 2000` y BC3 exportado `2000`; caso B (`1.5` de `1`, 0 dec.) da `cumulativeQuantity = 2`, `cumulativePem = 200000`; caso C (`0.001` de `0.004`, 2 dec.) da `0`; comprobada también idempotencia (`4.3222` de `4.3247` → `4.3247` → `4.3247`).
- **`R0-B02` (Media):** **Desaparecido.** En `c54fad0`: `elementsOfItem` por propiedad `BC3` con `m1` visible y `m2` oculto devuelve `found = 1`, `matches = { m1: [2] }`.

Confirmado por chat B: todos los errores de la ronda 0 han desaparecido; listo para cerrar la ronda 0 y pasar a la ronda 1.

## Comprobación tras unir (paso 8, commit `c54fad0`)

Unida `feat/bc3-5d` en `gemini/bc3-5d` (fast-forward a `c54fad0`). Comprobados en Node sobre el código unido:

- **Typecheck y unitarios:** `tsc --noEmit` sin errores; `node scripts/run-unit-tests.mjs` 140/140 archivos pasados (incluye `t278` y `t230`).
- **`R0-B01` — Confirmado corregido.**
  - Caso A (`decimals.quantity = 2`, partida `0,01`): `0,015` da `0,02` (`2.000 €`, también al exportar BC3 tipo 3; ya no se recorta a `0,01`); `0,005` redondea a `0,01` (`1.000 €`) y `0,004` a `0`.
  - Caso B (`decimals.quantity = 0`, partida `1`): `1,5` da `2` (`200.000 €`; ya no se recorta a `1`); `0,5` redondea a `1` y `0,4` a `0`.
  - Caso C (`decimals.quantity = 2`, partida `0,004`): `0,001` y propuesta al 25 % dan `0` (`0 €`; ya no salta ×4 a `0,004`); el 100 % (`0,004`) conserva `0,004` (`4.000 €`).
  - De acuerdo con el arreglo alternativo de A: es estrictamente idempotente (`4,3222` de `4,3247` → `4,3247` → `4,3247`), mientras que la propuesta original de B no lo era.
- **`R0-B02` — Confirmado corregido.**
  - Con `m2` oculto: `found = 1`, `matches = { m1: [2] }`.
  - Con ambos visibles: `found = 1`, `matches = { m2: [2] }` (deduplicado al último visible, igual que por GUID).

Ronda 0 lista para cerrar por chat A.
