# 22 — Informe de errores 5D (Áreas 3 y 4) — Gemini

**Rama analizada:** `feat/bc3-5d` (commit `e2bc5ce`, con los cambios locales indicados en el encargo) en `VisorGuBIMGal-5d`.  
**Áreas cubiertas:**
- **Área 3:** Presupuesto y 3D (panel, búsqueda, selección bidireccional, aislar y encuadrar, coste en Propiedades, colores por coste y por certificación, comparación con el modelo, varios modelos, modelos ocultos, el mismo modelo dos veces, cerrar un modelo a medias).
- **Área 4:** Presupuesto y planificación (enlaces de coste automáticos y manuales, repartos, deshacer, costes en línea base, PV/EV/SPI/CPI, coste real, curva S, calendarios y festivos, hitos y tareas de duración 0, importación/exportación MS Project XML, planificador acoplado y en ventana propia, reproducción 4D).

**Metodología:** Pruebas independientes en Node con el núcleo WASM real (`probe-34.mjs`, `probe-34b.mjs`, `probe-34c.mjs`, fuera del repositorio) y pruebas en navegador Chromium real contra la aplicación compilada (`browser-34-real.mjs`, `repro2-34.mjs`, `repro2-rest.mjs`, con capturas inspeccionadas visualmente). Cada error listado a continuación se ha reproducido **al menos dos veces** de forma independiente.

---

## Resumen por severidad

| Severidad | Cantidad | Identificadores |
|---|---|---|
| Crítica | 0 | — |
| Alta | 8 | B34-01, B34-02, B34-03, B34-04, B34-05, B34-06, B34-07, B34-08 |
| Media | 8 | B34-09, B34-10, B34-11, B34-12, B34-13, B34-14, B34-15, B34-16 |
| Baja | 2 | B34-17, B34-18 |

---

## Errores confirmados

### [B34-01] Comparación con el modelo muestra `0,000` y una diferencia negativa falsa en partidas «Sin medición» o parcialmente ausentes
- **Severidad:** Alta
- **Área:** 3 (Presupuesto y 3D — Comparación con el modelo)
- **Pasos exactos:**
  1. Abrir la pareja real `test/models/bc3/first.ifc` y `test/models/bc3/first.bc3` (o cualquier presupuesto donde una partida en `m³` enlace 2 elementos: uno medible con 5 m³ y otro con malla abierta o ausente en el modelo, para un total presupuestado de 10 m³).
  2. Abrir el panel **Presupuesto** → pestaña **Comparar con el modelo** → pulsar **Comparar**.
  3. Desplazarse en la tabla hasta las partidas `01.02` y `01.01` (movimientos de tierras, mayoritariamente mallas abiertas).
- **Esperado:** Según `docs/21_bc3_5d.md` §3 y §8 («una malla abierta no se mide», «nunca 0»), cuando una partida no puede medirse por completo (`status === 'unmeasured'` o `'missing-in-model'`), las columnas **Modelo** y **Diferencia** (y `amountDelta`) deben mostrarse como `—` (`null`), nunca como `0,000` ni como una diferencia parcial negativa engañosa.
- **Actual:** En `first.bc3 + first.ifc`, la partida `01.02` (13 elementos: 11 mallas abiertas y 2 con volumen 0) muestra estado **Sin medición**, pero en **Modelo** muestra `0,000` y en **Diferencia** muestra `-5786,950` en rojo (con `amountDelta` negativo enorme). Lo mismo ocurre en `01.01` (`0,000` y `-1335,450`). En el caso sintético de 1 elemento encontrado de 2 (`missing-in-model`) o 1 medido de 2 (`unmeasured`), muestra `Modelo: 5,000` y `Diferencia: -5,000` (`-500,00 €`).
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #8 + `browser-34-real.mjs` TEST 6): `01.02 (m3) status=unmeasured budget=5786.95 model=0 delta=-5786.95 linked=13 found=13 meas=2 unmeas=11`; `01.01 (m3) status=unmeasured budget=1335.45 model=0 delta=-1335.45`.
  - Ejecución 2 (`probe-34c.mjs` #1 + `repro2-34.mjs` R1): `P1: status=missing-in-model, budget=10, model=5, delta=-5, amountDelta=-500`; `P2: status=unmeasured, budget=10, model=5, delta=-5, amountDelta=-500`.
  - Captura: `r1-first-compare-unmeasured-zero.png` (se ven `01.02` y `01.01` con `0,000` y `-5786,950` / `-1335,450` junto a «Sin medición»).
- **Causa probable:** `src/domain/cost/compareQuantities.ts:272-282`. Se asignan `modelQuantity`, `delta`, `deltaPct` y `amountDelta` en cuanto `measuredGuidCount > 0`, **antes** de comprobar `if (missingGuids.length > 0)` o `else if (unmeasuredGuidCount > 0)`.
- **Corrección sugerida:** Comprobar `missingGuids.length > 0` y `unmeasuredGuidCount > 0` antes de calcular `modelQuantity`/`delta`/`amountDelta`, o poner a `null` esos campos cuando la medición de la partida está incompleta.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-02] Valor ganado (EV): congelar `cost: 0` en tareas aún sin enlazar oculta el aviso de costes fuera de línea base e infla la cobertura de coste real
- **Severidad:** Alta
- **Área:** 4 (Presupuesto y planificación — Línea base y EV/CPI)
- **Pasos exactos:**
  1. Abrir `building-5d.bc3` y un plan con 2 tareas (`T1` y `T2`, `status_date: 2027-01-15`), con solo `T1` enlazada a `01/01.01` (`375,32 €`) y `T2` todavía sin enlace de coste.
  2. Guardar una línea base en **Seguimiento → Guardar línea base**.
  3. Marcar `T1` al 50 % con coste real `200`, marcar `T2` al 50 % (sin coste real) y enlazar la partida `02/02.02` (`10.254,20 €`) a `T2`.
  4. Abrir **Seguimiento** y revisar el bloque **Valor ganado**.
- **Esperado:**
  - En el bloque de Valor ganado debe avisarse de que `T2` tiene `10.254,20 €` que no estaban en la línea base (`outside: 1`, mensaje `cost.outsideBaseline`).
  - La cobertura de coste real (`actual.of`) debe contar solo las tareas empezadas con coste en la línea base (`1 de 1`), no tareas cuya línea base tenía `0 €`.
- **Actual:**
  - `T2` se congeló con `cost: 0` (en lugar de `undefined`), por lo que `earnedValue()` devuelve `outside: 0` y **no muestra ningún aviso** pese a que hay `10.254,20 €` programados en `T2` frente a un BAC de `375,32 €`.
  - Muestra `Coste real en 1 de 2 tareas empezadas.`, incluyendo a `T2` (coste `0 €` en línea base) como tarea pendiente de coste real.
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #4 + `browser-34-real.mjs` TEST 10): `EV: { budget: 1000, earned: 500, planned: 1000, spi: 0.5, actual: { cost: 600, earned: 500, tasks: 1, of: 2, cpi: 0.8333 }, outside: 0 }`; en UI: `Presupuesto (línea base) 375,32 € ... Coste real en 1 de 2 tareas empezadas.` sin aviso `outsideBaseline`.
  - Ejecución 2 (`probe-34c.mjs` #3): idéntico (`actual.of: 2`, `outside: 0`).
  - Captura: `10a-4c-ev-baseline-zero.png`.
- **Causa probable:** `src/domain/schedule4d/tracking.ts:42` (`costs.byStep[id] ?? 0` escribe `cost: 0` incluso para tareas sin enlace) combinado con `src/domain/schedule4d/earnedValue.ts:125` (`started++` no comprueba `cost !== 0`) y `src/domain/schedule4d/earnedValue.ts:137` (`outside` solo cuenta `frozenCost(baseline, s.id) === undefined`).
- **Corrección sugerida:** Omitir `cost` en la línea base cuando una tarea no tiene enlaces (`Object.hasOwn(costs.byStep, id)`), o bien comprobar `cost !== 0` tanto al contar `started` (`actual.of`) como al detectar tareas con coste nuevo respecto a una línea base a cero.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-03] La columna «Valor ganado» del Gantt muestra la moneda equivocada y la Curva S mezcla divisas distintas en el mismo eje
- **Severidad:** Alta
- **Área:** 4 (Presupuesto y planificación — EV, columnas Gantt y Curva S)
- **Pasos exactos:**
  1. Abrir un presupuesto en dólares (`USD`, partida `01/01.01` por `1.000,00 US$`) y un plan con `T1` (50 % avanzada, enlazada al 100 % a `01/01.01`, `status_date: 2027-01-15`).
  2. Guardar la línea base (congela `1.000,00 US$` con `baseline.currency = 'USD'`).
  3. Abrir otro presupuesto en euros (`building-5d.bc3`, `currency = 'EUR'`, donde `01/01.01` cuesta `375,32 €`).
  4. En **Planificación**, activar la columna **Valor ganado**, abrir el popover **Seguimiento** y abrir **Analizar → Curva S y coste mensual**.
- **Esperado:** El valor ganado congelado en la línea base está en `USD` (`500,00 US$`): la columna **Valor ganado** debe mostrarse en `USD` (igual que **Seguimiento**), y la Curva S no debe representar un EV en `USD` sobre un eje Y en `EUR` sin conversión ni aviso.
- **Actual:**
  - En el mismo instante en pantalla, el popover **Seguimiento** muestra `Hecho a la fecha (EV): 500,00 US$`, mientras que la columna **Valor ganado** del Gantt muestra `500,00 €` (mismo número, símbolo de moneda falso).
  - En la Curva S, el punto verde de EV (`500` USD) se dibuja encima de la curva azul (`375,32` EUR) compartiendo escala vertical como si fueran la misma divisa.
- **Evidencia:**
  - Ejecución 1 (`browser-34-real.mjs` TEST 9): `4B Gantt earned column: 500,00 € | Tracking popover EV: ... Hecho a la fecha (EV) 500,00 US$`.
  - Ejecución 2 (`repro2-34.mjs` R4): `R4 Gantt earned cell: 500,00 € | Tracking popover: ... Hecho a la fecha (EV) 500,00 US$`.
  - Capturas: `r4-currency-mismatch-clear.png` y `.../real-shots/09-4b-currency-mismatch.png`.
- **Causa probable:** `src/ui/components/gantt/GanttTimeline.tsx:504-510` (`moneyText` prioriza `costs?.currency` sobre `schedule.baseline?.currency` incluso para la columna `earned` en líneas 565 y 807) y `src/ui/components/gantt/GanttPlannerWindow.tsx:445-456` (pasa `earned` a `costCurve` sin comprobar si `current.baseline?.currency === costs.currency`).
- **Corrección sugerida:** Formatear las columnas basadas en la línea base (`earned`) siempre con `schedule.baseline?.currency`, y omitir o advertir el solape de `earnedByDate` en la Curva S cuando la divisa de la línea base difiera de `costs.currency`.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-04] La columna «Coste real» acepta importes negativos que falsifican el CPI y números con separadores de miles mal formados
- **Severidad:** Alta
- **Área:** 4 (Presupuesto y planificación — Coste real y CPI)
- **Pasos exactos:**
  1. Con una línea base con costes (`T1`: `375,32 €` al 50 % → EV `187,66 €`; `T2`: `0 €` al 50 %) y la columna **Coste real** visible en el Gantt:
  2. Escribir `200` en el coste real de `T1` (CPI = `187,66 / 200 = 0,93`, sobrecoste).
  3. Escribir `-150` en el coste real de `T2` y abrir **Seguimiento**.
  4. Después, escribir `1.23.456,78` (o `1..2,5`) en el coste real de `T2`.
  5. También probar a introducir `1250,50 USD` en un presupuesto en USD.
- **Esperado:** Un coste real negativo debe rechazarse (o como mínimo no restar del coste real total falseando el CPI); los números mal agrupados (`1.23.456,78`, `1..2,5`) deben rechazarse con `cost.actualCostWrong` (igual que `1.2.3`); los sufijos de divisa ISO como `USD` deberían tolerarse o limpiarse igual que `€/$£`.
- **Actual:**
  - `-150` se acepta sin aviso, reduce el coste real total de `200,00 €` a `50,00 €` y dispara el CPI de `0,93` (sobrecoste) a **`3,75`** (aparente gran ahorro).
  - `1.23.456,78` se acepta como `123.456,78` y `1..2,5` se acepta como `12,5` (en `es-ES`, `gl-ES`, `en-US` y `en-GB`).
  - `1250,50 USD` devuelve `null` y se rechaza.
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #4 y #6 + `browser-34-real.mjs` TEST 10): `4D after "-150": -150,00 | EV with negative AC: ... Coste real (AC) 50,00 € CPI 3,75 | after "1.23.456,78": 123.456,78`; `parseAmount('1..2,5', 'es-ES') === 12.5`, `parseAmount('1250,50 USD', 'es-ES') === null`.
  - Ejecución 2 (`probe-34c.mjs` #3 + `repro2-rest.mjs`): idéntico (`Coste real (AC) 50,00 € CPI 3,75`, `parseAmount` idéntico).
- **Causa probable:** `src/ui/components/gantt/GanttTimeline.tsx:632-638` no rechaza `value < 0`, y `src/ui/components/cost/costFormat.ts:26-41` (`parseAmount`) solo comprueba `grouped` sobre la marca final (`mark`), nunca sobre el otro separador cuando `both === true`, ni elimina códigos ISO de divisa.
- **Corrección sugerida:** Rechazar `value < 0` en `commitActualCost` (y validar `actual_cost >= 0` en `coerceRawStep`) y validar en `parseAmount` que, cuando hay separador decimal y de miles, los grupos de miles anteriores sigan exactamente `/^-?\d{1,3}([.,]\d{3})+$/`.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-05] Editar un reparto manual borra silenciosamente el enlace de la tarea cuando los enlaces importados suman más de 1
- **Severidad:** Alta
- **Área:** 4 (Presupuesto y planificación — Enlaces y repartos)
- **Pasos exactos:**
  1. Abrir `building-5d.bc3` e importar un plan JSON donde la partida `01/01.01` tenga enlaces cuya suma supere 1 (caso contemplado explícitamente en `docs/21` §6): `Tarea A` (`share: 0.5`), `Tarea B` (`share: 0.7`) y `Tarea C` (`share: 0.5`).
  2. Seleccionar `01/01.01` en **Presupuesto** → pestaña **Tareas**. La tabla muestra los repartos normalizados: `A: 29,41 %`, `B: 41,18 %`, `C: 29,41 %`.
  3. Cambiar el porcentaje de `Tarea A` a `20` y confirmar (Enter / blur).
- **Esperado:** `Tarea A` debe quedar con el `20 %` (o ajustarse de forma coherente sin desaparecer).
- **Actual:** `Tarea A` **se elimina completamente** de los enlaces de la partida; solo quedan `B (58,33 %)` y `C (41,67 %)`. Se pierden datos del usuario sin aviso.
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #3 + `browser-34-real.mjs` TEST 11): `4E before editing A to 20%: [['A','29,41'],['B','41,18'],['C','29,41']] | after: [['B','58,33'],['C','41,67']]`.
  - Ejecución 2 (`probe-34c.mjs` #3 + `repro2-rest.mjs`): `withShare(overSteps, '01/01.01', 'A', 0.2).get('A') === []`; UI idéntica (`[['B','58,33'],['C','41,67']]`).
  - Captura: `11-4e-share-deleted.png`.
- **Causa probable:** `src/domain/cost/costTasks.ts:91-96` (`withShare`): suma los `share` crudos de las demás tareas (`others = 0.7 + 0.5 = 1.2`), calcula `next = Math.min(0.2, 1 - 1.2) = -0.2`, y como `next <= NOISE`, descarta el enlace de `A`.
- **Corrección sugerida:** Cuando `others >= 1`, normalizar primero las participaciones de las demás tareas (como hace `allocateCost`) para dejar hueco al valor editado, o devolver cambios que reescalen todas las tareas de la partida dentro de `(0, 1]`.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-06] Reexportar un IFC con GUIDs nuevos pero propiedad `BC3` intacta falla en «Comparar con el modelo» y «Color 3D: Certificado»
- **Severidad:** Alta
- **Área:** 3 (Presupuesto y 3D — Comparación, colores por certificación y propiedad `BC3`)
- **Pasos exactos:**
  1. Abrir `building-5d.bc3` y una copia de `building-5d.ifc` reexportada con `GlobalId` nuevos pero conservando la propiedad IFC `BC3` (p. ej. `03.01, 03.02` en los 8 muros).
  2. Seleccionar `03/03.01` en **Partidas**: el visor encuentra los 8 muros por su propiedad `BC3` y los pinta en naranja en 3D.
  3. Cambiar a **Comparar con el modelo** y pulsar **Comparar** (o crear una certificación de `03/03.01` y activar **Color 3D: Certificado**).
- **Esperado:** Según `docs/21_bc3_5d.md` §6 y §8 («La propiedad `BC3` solo se usa si no se encuentra ningún GUID de la partida»; «El IFC se vuelve a exportar y cambian los GUID: reenlazar por la propiedad `BC3`»), tanto la comparación como el color por certificación deben usar la propiedad `BC3` igual que hacen `elementsOfItem` (selección 3D) y `proposeCostLinks` (enlace automático).
- **Actual:** «Comparar con el modelo» marca `03.01` y `03.02` como **Falta en 3D** (`7 sin GUID en modelo`), contradiciendo los 8 muros resaltados en naranja en la misma pantalla. En **Color 3D: Certificado**, los 36 elementos (incluidos los 8 muros certificados) se pintan en gris (**Sin partida enlazada**).
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #1 + `browser-34-real.mjs` TEST 7): `elementsOfItem(03/03.01): { found: 8, missing: 8, byProperty: true }`, mientras `guidsByProperty.size === 0`, `compare(03.01): status='missing-in-model'`, `certScheme legend: [['Sin partida enlazada', 36]]`.
  - Ejecución 2 (`probe-34c.mjs` #3): `Repro guidsByProperty size: 0 vs elementsOfItem(03/03.01).found: 8`.
  - Captura: `07-3f-reexported-bc3-compare.png` (muestra los 8 muros naranjas en 3D mientras la tabla inferior dice `Falta en 3D` para `03.01` y `03.02`).
- **Causa probable:** `src/ui/components/cost/budgetTools.ts:83`: `const guids = links.guids.has(item.id) ? undefined : byCode.get(item.code);` comprueba si el archivo BC3 contenía algún GUID para la partida, en lugar de comprobar si **alguno de esos GUID existe en los modelos abiertos** (`!itemGuids.some((g) => openGuids.has(g))`).
- **Corrección sugerida:** Cambiar la condición de `guidsByProperty` para consultar `open.guids` (igual que `proposeCostLinks` en `costTasks.ts:183` y `elementsOfItem` en `budgetElements.ts:95`) y usar `byCode.get(item.code)` cuando ninguno de los GUID de la partida esté presente en los modelos cargados.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-07] «Resaltar diferencias» en Comparar se queda bloqueado en el 3D al volver a «Partidas» e impide resaltar otras partidas
- **Severidad:** Alta
- **Área:** 3 (Presupuesto y 3D — Comparación y selección 3D)
- **Pasos exactos:**
  1. Abrir `building-5d.ifc` y `building-5d.bc3`.
  2. Ir a **Presupuesto → Comparar con el modelo**, pulsar **Comparar** y luego pulsar **Resaltar diferencias** (se pintan los 2 forjados de `02.02` con leyenda «Difiere (2)»).
  3. Volver a la vista **Partidas** y pulsar sobre `01/01.01` (Hormigón en zapatas, 6 elementos).
- **Esperado:** Al cambiar a **Partidas** y elegir `01/01.01`, el visor 3D debe resaltar las 6 zapatas de `01/01.01` y actualizar la leyenda de color.
- **Actual:** El 3D permanece bloqueado resaltando los 2 forjados con la leyenda **Difiere (2)**; pulsar cualquier otra partida en la tabla no cambia los colores 3D hasta cerrar la comparación o cambiar manualmente el selector «Color 3D».
- **Evidencia:**
  - Ejecución 1 (`browser-34-real.mjs` TEST 2): `Legend after switching to Partidas + clicking 01/01.01 (6 elems): { mode: 'budget-item', items: [['Difiere', 2]] } | detail: 6 elementos en el modelo`.
  - Ejecución 2 (`repro2-34.mjs` R5): `R5 (2nd repro 3A) legend after clicking 01/01.01: [['Difiere', '2']]`.
  - Captura: `02-3a-stuck-highlight.png` (`01.01` seleccionada abajo con «6 elementos en el modelo», pero en 3D siguen pintados los 2 forjados y la leyenda dice «Difiere 2»).
- **Causa probable:** `src/ui/components/cost/budgetTools.ts:169-179` da prioridad a `shown()` en `scheme()` sobre cualquier otra selección (`src/App.tsx:962`), pero cambiar de vista en `src/ui/components/cost/BudgetPanel.tsx:145` (`setView(id)`) o seleccionar otra partida en `budgetStore.select()` nunca limpia `shown`.
- **Corrección sugerida:** Limpiar `shown` al salir de la vista `'compare'` o al cambiar `budgetStore.selectedId` (y al pasar `showElements(null)`).
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-08] Modelos ocultos y modelo cargado dos veces: aislar una partida deja el 3D en blanco y los colores 3D duplican recuentos e incluyen modelos ocultos
- **Severidad:** Alta
- **Área:** 3 (Presupuesto y 3D — Varios modelos, modelos ocultos y el mismo modelo dos veces)
- **Pasos exactos:**
  1. Abrir `building-5d.ifc` dos veces (Modelo 1 y Modelo 2, ambos con los 36 elementos) y abrir `building-5d.bc3`.
  2. Seleccionar **Color 3D: Coste** y abrir el popover **Color** para revisar la leyenda.
  3. Ocultar el Modelo 2 (icono del ojo en el panel **Modelos**), dejando visible el Modelo 1.
  4. Revisar de nuevo la leyenda de **Color 3D: Coste**; luego cambiar a **Color 3D: Partida elegida**, seleccionar `01/01.01` y pulsar **Aislar**.
- **Esperado:**
  - Los colores 3D por coste/certificado no deben contar dos veces los mismos elementos ni distorsionar las franjas con modelos ocultos (en un modelo de 36 elementos, la leyenda debe reflejar los 36 elementos visibles).
  - Al seleccionar o aislar una partida con el Modelo 1 visible y el Modelo 2 oculto, debe actuar sobre el Modelo 1 visible, nunca dejar el visor 3D completamente vacío aislando elementos de un modelo oculto.
- **Actual:**
  - Con el mismo modelo cargado dos veces, **Color 3D: Coste** (y **Certificado**) cuenta **72 elementos** en la leyenda (24 + 24 + 12 + 8 + 4) en vez de 36.
  - Al ocultar el Modelo 2, la leyenda de **Color 3D: Coste** sigue contando **72 elementos** (incluye los 36 ocultos).
  - Al seleccionar `01/01.01` y pulsar **Aislar**, `elementsOfItem` elige el Modelo 2 (oculto por ser el último cargado) y aísla sus 6 zapatas invisibles, ocultando el Modelo 1 y dejando el visor 3D **completamente en blanco**.
  - Además, cuando el enlace es por propiedad `BC3`, `elementsOfItem` (en `budgetElements.ts:97`) suma ambos modelos (`found = 16` en lugar de `8`), a diferencia del enlace por GUID (`found = 6`).
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #2 + `browser-34-real.mjs` TEST 5): `Same model loaded twice -> Cost legend sum: 72`; `After hiding 2nd model -> Cost legend sum STILL: 72`; `elementsOfItem BC3 prop: { models: ['m1', 'm2'], found: 16 }`.
  - Ejecución 2 (`repro2-rest.mjs`): `2nd repro 3C cost legend sum with 2nd model hidden: 72`.
  - Capturas: `05-3c-duplicate-cost-colors.png` y `.../05b-3c-hidden-model-isolate-blank.png` (visor 3D totalmente negro tras pulsar «Aislar»).
- **Causa probable:** `src/App.tsx:830` y `src/ui/components/cost/budgetTools.ts:125-128,181-193` filtran solo por `m.status === 'ready'` ignorando `m.visible` (y `budgetTools.ts:181` concatena todos los modelos sin resolver GUIDs duplicados ni excluir ocultos); `src/ui/viewer/budgetElements.ts:87` elige `newestFirst` sin preferir modelos visibles.
- **Corrección sugerida:** Para colores 3D, encuadre y aislamiento, filtrar por modelos visibles (o preferir modelos visibles frente a ocultos al resolver GUIDs repetidos en `elementsOfItem`) y evitar duplicar recuentos por GUID idéntico en `buildCostColorScheme` / `buildCertificationColorScheme`.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-09] Pulsar una partida desde Propiedades (o desde Comparar/Certificaciones) no vuelve a la vista «Partidas» del panel Presupuesto
- **Severidad:** Media
- **Área:** 3 (Presupuesto y 3D — Selección 3D → Presupuesto)
- **Pasos exactos:**
  1. Abrir `building-5d.ifc` y `building-5d.bc3`.
  2. Cambiar el panel **Presupuesto** a la pestaña **Certificaciones** (o **Comparar con el modelo**).
  3. Hacer clic en un elemento 3D (p. ej. `Forjado P1`) y, en el panel **Propiedades → Presupuesto**, pulsar el botón de la partida (`02.02 Forjado de losa maciza de 20 cm`).
- **Esperado:** El panel **Presupuesto** debe abrir la vista **Partidas**, seleccionar `02/02.02`, desplazar la tabla hasta ella y abrir su detalle lateral.
- **Actual:** El panel permanece en **Certificaciones** (`aria-pressed="true"` en `budget-view-certify`, `false` en `budget-view-items`) sin abrir `budget-detail` ni mostrar cambio visual alguno.
- **Evidencia:**
  - Ejecución 1 (`browser-34-real.mjs` TEST 3): `After clicking item link: { itemsPressed: 'false', certPressed: 'true', hasDetail: false }`.
  - Ejecución 2 (`repro2-rest.mjs`): `2nd repro 3B after props link click: { itemsPressed: 'false', certPressed: 'true', hasDetail: false }`.
  - Captura: `03-3b-props-link-stuck.png`.
- **Causa probable:** `src/App.tsx:3218-3221` llama a `setDockView('budget')` y `budgetStore.select(id)`, pero `view` es estado local de `src/ui/components/cost/BudgetPanel.tsx:55` y el `createEffect` de `selectedId` (`BudgetPanel.tsx:70-92`) no cambia `view` a `'items'` (ni `CompareView` / `CertificationsView` en `BudgetToolViews.tsx:52,180`).
- **Corrección sugerida:** Al abrir una partida desde Propiedades (o cuando `selectedId` cambia a un valor no nulo), cambiar la vista activa de `BudgetPanel` a `'items'` antes de hacer scroll hasta la fila.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-10] La columna «Coste real» desaparece y queda deshabilitada al cerrar presupuesto y línea base, ocultando costes reales ya guardados
- **Severidad:** Media
- **Área:** 4 (Presupuesto y planificación — Coste real)
- **Pasos exactos:**
  1. Abrir un plan y un presupuesto, activar la columna **Coste real** e introducir costes reales en `T1` (`200 €`) y `T2`.
  2. Quitar la línea base (si existe) y cerrar el archivo de presupuesto (**Presupuesto → Quitar**).
  3. Volver a **Planificación** y abrir el menú **Columnas**.
- **Esperado:** Como las tareas del plan siguen teniendo datos de `actual_cost` guardados, el usuario debe poder seguir viendo, editando o borrando la columna **Coste real**.
- **Actual:** La columna **Coste real** desaparece de la tabla y su casilla en el menú **Columnas** queda deshabilitada (`disabled: true`), dejando los costes reales guardados en el plan inaccesibles e imposibles de borrar desde la interfaz.
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #9 + `browser-34-real.mjs` TEST 10): `columnHasData('actualCost', { baseline: false, costs: false, frozenCosts: false }) === false`; en UI `{ disabled: true, colPresent: false }`.
  - Ejecución 2 (`repro2-rest.mjs`): `2nd repro 4D actualCost col disabled when closed: true`.
  - Captura: `10b-4d-actual-cost-hidden.png`.
- **Causa probable:** `src/ui/components/gantt/ganttView.ts:71` (`if (id === 'actualCost') return data.costs || data.frozenCosts;`) no comprueba si alguna tarea del plan tiene `actual_cost !== undefined`.
- **Corrección sugerida:** Añadir `hasActualCosts: steps.some((s) => s.actual_cost !== undefined)` a `ColumnData` en `ganttView.ts` y `GanttPlannerWindow.tsx`, y habilitar `actualCost` cuando `data.costs || data.frozenCosts || data.hasActualCosts`.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-11] Curva S: 22 círculos para 2 certificaciones, curva invisible en planes de 1 día/hito y línea de fecha activa desplazada 1 día
- **Severidad:** Media
- **Área:** 4 (Presupuesto y planificación — Curva S, hitos y certificaciones)
- **Pasos exactos:**
  1. **Caso A (certificaciones y desplazamiento):** Abrir `building-5d.bc3` y `building-5d.plan.json`, pulsar **Enlazar con el plan**, crear 2 certificaciones (p. ej. el `15/01/2027` y el `15/02/2027`) y abrir **Planificación → Analizar → Curva S y coste mensual**. Situar la fecha activa en `11/01/2027`.
  2. **Caso B (un único hito o tarea de 1 día):** Importar un plan con un único hito (`duration_days: 0`, `2027-01-11`) enlazado a `01/01.01`, sin certificaciones, y abrir la Curva S.
- **Esperado:**
  - En el Caso A, deben dibujarse **2 marcadores** sobre las 2 fechas de certificación; la línea vertical de fecha activa (`11 ene 2027`) debe alinearse con el punto de la curva cuyo importe muestra la etiqueta (`11 ene 2027: 147,96 €`).
  - En el Caso B, la curva acumulada prevista debe ser visible (p. ej. escalón desde 0 o marcador visible).
- **Actual:**
  - **Caso A:** Se dibujan **22 círculos amarillos** (`circle[class*="certMarker"]`) —uno por cada día laborable entre las dos fechas— formando una fila tupida de puntos. Además, la línea vertical `activeDateLine` se dibuja en `x = 196` (inicio del día) mientras el punto `11 ene 2027` de la curva está en `x = 210,0` (fin del día, 1 día entero a la derecha).
  - **Caso B:** El `<path>` de la curva acumulada tiene `d="M210.0 14.0"` con `bbox = { w: 0, h: 0 }` y `circles = 0`: la línea azul de «Acumulado previsto» es **completamente invisible**.
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #5 + `browser-34-real.mjs` TEST 8): `costCurve with 2 certs -> certPts count: 22`; `single milestone curve points: [{ date: '2027-01-11', planned: 5000, dailyPlanned: 5000 }]`.
  - Ejecución 2 (`repro2-34.mjs` R2 y R3): `R2 single milestone WITHOUT certs -> plot SVG: { d: 'M210.0 14.0', bbox: { w: 0, h: 0 }, circles: 0, rects: 1 }`; `R3 2 certs plot SVG stats: { certCircles: 22, activeX: '196', firstPointX: '210.0', firstPointY: '107.4' }`.
  - Capturas: `08-4a-cert-dots-and-offset.png` y `.../repro2-shots/r2-single-milestone-invisible-curve.png`.
- **Causa probable:**
  - `src/ui/components/cost/CostCurveChart.tsx:101-106,319-328` pinta un `<circle>` para cada `CostPoint` con `certified !== undefined`, y `costSchedule.ts:189` propaga `certified` a todos los días intermedios.
  - `CostCurveChart.tsx:37-47` (`buildPolyline`) no añade un punto inicial `(startDate, 0)` ni un marcador para curvas de 1 punto.
  - `CostCurveChart.tsx:115` usa `dateToPx(props.scale, props.activeDate)` mientras las curvas y `statusDateX` (línea 119) usan `endOf(props.scale, ...)`.
- **Corrección sugerida:** Dibujar `<circle>` solo en los puntos donde cambia el valor certificado (o en las fechas reales de certificación); anclar `plannedPath` al inicio del primer día en `y = yZero` (o añadir un marcador si hay un solo punto); y alinear `activeDateX` con `endOf(props.scale, props.activeDate)`.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-12] Curva S: oculta el aviso «Sin programar» con deducciones negativas, prolonga `monthly.cumulativeCertified` tras la última certificación y salta el redondeo final en fechas de certificación posteriores
- **Severidad:** Media
- **Área:** 4 (Presupuesto y planificación — Curva S y `costSchedule.ts`)
- **Pasos exactos:**
  1. Abrir un presupuesto con una partida positiva (`A = 1.000 €`, enlazada a `T1`) y una deducción negativa (`B = -500 €`, sin enlazar → `PEM = 500 €`, `linked = 1.000 €`, `unlinked = -500 €`) y abrir la Curva S.
  2. En `costCurve`, pasar una certificación solo en enero (`2027-01-15: 2000`) para un plan que sigue en febrero; y en otro caso, pasar una certificación en `2027-01-20` posterior al último día de obra (`2027-01-06`) con `byStep = 99,994` y `linked = 100`.
- **Esperado:**
  - La Curva S debe mostrar el aviso **Sin programar: -500,00 €** siempre que `unlinked !== 0` (para explicar por qué «Programado: 1.000,00 €» supera al «Presupuesto (PEM): 500,00 €»).
  - `monthly` debe detener `cumulativeCertified` tras el mes de la última certificación (en coherencia con `points` y con `docs/21` §12).
  - El ajuste final `snapToLinked` debe aplicarse en el último día con coste de obra (`2027-01-06`), no saltar el `2027-01-20` con `dailyPlanned = 0`.
- **Actual:**
  - El badge `cost-curve-unlinked` no se muestra cuando `unlinked = -500`.
  - `monthly` sigue rellenando `{ month: '2027-02', certified: 0, cumCert: 2000 }` después de que `points` haya dejado `certified: undefined` el 15 de enero.
  - Con certificación posterior, `points` marca `planned: 99.99` el `2027-01-06` y salta a `100` el `2027-01-20` pese a `dailyPlanned: 0`.
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #5b + `probe-34b.mjs` E + `browser-34-real.mjs` TEST 12): `curve unlinked badge shown?: false`; `monthly: [{ month: '2027-01', certified: 2000, cumCert: 2000 }, { month: '2027-02', certified: 0, cumCert: 2000 }]`; `E points: [..., { date: '2027-01-06', planned: 99.99 }, { date: '2027-01-20', planned: 100, dailyPlanned: 0 }]`.
  - Ejecución 2 (`repro2-rest.mjs`): `2nd repro 4F ... | curve unlinked badge shown?: false`.
  - Captura: `12b-4f-curve-missing-neg-unlinked.png`.
- **Causa probable:** `src/ui/components/cost/CostCurveChart.tsx:161` (`when={props.curve.unlinked > 0}` en lugar de `!== 0`), `src/domain/cost/costSchedule.ts:224-233` (no corta tras el último mes certificado) y `src/domain/cost/costSchedule.ts:182-184` (`isLast` sobre `allDates` en vez de sobre el último día con `dayAmount !== 0`).
- **Corrección sugerida:** Cambiar `unlinked > 0` por `Math.abs(props.curve.unlinked) > 0` en `CostCurveChart.tsx`; comprobar `cursor <= monthKeyOf(certs.at(-1)!.date)` en `costSchedule.ts`; y aplicar `snapToLinked` a partir del último día con `dailyMap` no nulo.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-13] Abrir la Curva S en el planificador acoplado a altura por defecto aplasta a 0 px la tabla y barras del Gantt
- **Severidad:** Media
- **Área:** 4 (Presupuesto y planificación — Planificador acoplado y Curva S)
- **Pasos exactos:**
  1. Con una ventana estándar de `1400 × 900` px y el panel inferior acoplado a su altura por defecto (~45 %), abrir `building-5d.bc3` y `building-5d.plan.json` (con la barra de notificación de importación visible).
  2. Abrir **Planificación → Analizar → Curva S y coste mensual**.
- **Esperado:** Las filas de tareas y barras del Gantt deben seguir siendo visibles encima de la Curva S (al menos varias filas), o el panel acoplado debe reservar una altura mínima para el área de tareas.
- **Actual:** La zona de tabla y barras del Gantt desaparece por completo (queda comprimida a 0 px entre `GanttViewBar` y `CostCurveChart`), impidiendo ver o seleccionar tareas mientras la Curva S está abierta salvo maximizando o redimensionando manualmente el dock.
- **Evidencia:**
  - Ejecución 1 (`browser-34-real.mjs` TEST 8 y TEST 12): capturas `08-4a-cert-dots-and-offset.png`, `08b-4a-single-milestone-invisible-curve.png`, `12b-4f-curve-missing-neg-unlinked.png`.
  - Ejecución 2 (`repro2-34.mjs` R2): captura `r2-single-milestone-invisible-curve.png` (se observa `GanttViewBar` pegado directamente sobre `CostCurveChart`, 0 filas de tareas visibles).
- **Causa probable:** `src/ui/components/cost/CostCurveChart.tsx` / `CostCurveChart.module.css` ocupa altura fija (~165 px) sin `flex-shrink` ni altura mínima garantizada en el contenedor de filas de `GanttTimeline.tsx`, por lo que al sumarse a barra de herramientas + toast + barra de filtros + línea de estado (~235 px), consume todo el alto por defecto del dock (~400 px).
- **Corrección sugerida:** Reducir la altura compacta del gráfico cuando el dock no está maximizado o aumentar temporalmente/asegurar una altura mínima del área de filas del Gantt (p. ej. `min-height: 96px` con scroll vertical en el dock o colapsar el toast al abrir la curva).
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-14] Columna «% en plan» muestra `200,0 %` en capítulos con deducciones y `-0,0 %` en partidas negativas sin programar
- **Severidad:** Media
- **Área:** 3 y 4 (Panel de presupuesto con planificación)
- **Pasos exactos:**
  1. Abrir un BC3 con capítulo `01` compuesto por `A` (`+1.000,00 €`) y `B` (`-500,00 €`, deducción → importe del capítulo `500,00 €`).
  2. Enlazar únicamente `A` al 100 % a una tarea `T1` (`B` queda sin programar).
  3. Mirar la columna **% en plan** en la vista **Partidas**.
- **Esperado:** Un capítulo con una partida pendiente no debe indicar más del 100 % programado ni mostrar `-0,0 %` en la partida sin enlazar (`0,0 %`).
- **Actual:** El capítulo `01` muestra **`200,0 %`** en «% en plan» (por dividir `1.000 / 500`), y la partida negativa `B` muestra **`-0,0 %`** (por dividir `0 / -500 = -0`).
- **Evidencia:**
  - Ejecución 1 (`probe-34b.mjs` A + `browser-34-real.mjs` TEST 12): `Cap amount: 500 Cap scheduled: 1000 formatShare: 200,0 %`; captura `12a-4f-chapter-200pct.png` (se ven `200,0 %` en `01` y `-0,0 %` en `B`).
  - Ejecución 2 (`repro2-rest.mjs`): `2nd repro 4F chapter %: 200,0 %`.
- **Causa probable:** `src/ui/components/cost/BudgetPanel.tsx:419-423` (`formatShare(allocation.scheduled.get(item().id) ?? 0, amount()?.amount ?? 0)`) divide importes con signo en capítulos (que pueden sumar cero o ser menores que la parte positiva) y `costFormat.ts:51` no normaliza `-0` (`value / total || 0`).
- **Corrección sugerida:** Normalizar `-0` a `0` en `formatShare` y calcular el avance de programación de un capítulo ponderando por valor absoluto o mostrando el importe programado / partidas pendientes cuando el capítulo contiene deducciones.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-15] Desincronización entre el selector «Color 3D» de Presupuesto y el selector «Color» de la barra inferior del visor
- **Severidad:** Media
- **Área:** 3 (Presupuesto y 3D — Colores 3D)
- **Pasos exactos:**
  1. Abrir `building-5d.ifc` y `building-5d.bc3`.
  2. En la barra del panel **Presupuesto**, elegir **Color 3D: Coste**.
  3. Abrir el control **Color** en la barra flotante del visor 3D y cambiarlo a **Por clase IFC**.
  4. Observar el selector **Color 3D** del panel Presupuesto e intentar volver a seleccionar **Coste**.
- **Esperado:** Al activar **Por clase IFC** desde el visor, el selector **Color 3D** de Presupuesto debe reflejar que ya no está activo «Coste» (o permitir volver a activarlo en un clic).
- **Actual:** El modelo se pinta por clase IFC, pero el selector **Color 3D** de Presupuesto sigue mostrando **Coste**. Como `<select>` ya tiene `value="cost"`, volver a pulsar **Coste** no dispara `onChange` y el usuario queda obligado a cambiar primero a otra opción y luego volver a **Coste**.
- **Evidencia:**
  - Ejecución 1 (`browser-34-real.mjs` TEST 4): `After switching ColorByBar to class -> Budget dropdown still says: cost | ColorByBar: class`.
  - Ejecución 2 (`repro2-34.mjs` R5): `R5 (2nd repro 3D) budget-colors value while class active: cost`.
  - Captura: `04-3d-color-desync.png`.
- **Causa probable:** `budgetTools.ts:130` mantiene `colors` en señal local independiente de `displayStore.colorOverrideMode`, y `App.tsx:1619` (`handleChangeColorByMode`) borra el override en `displayStore` sin notificar a `budgetTools`.
- **Corrección sugerida:** Restablecer `budgetTools.colors` a `'item'` (o sincronizarlo) cuando el usuario cambie manualmente `colorByMode` en `ColorByBar`.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-16] Exportar e importar a MS Project XML pierde silenciosamente el coste de línea base de tareas eliminadas, alterando el BAC del valor ganado
- **Severidad:** Media
- **Área:** 4 (Presupuesto y planificación — MS Project XML y línea base)
- **Pasos exactos:**
  1. Crear un plan con `T1` (`1.000 €`) y `T2` (`500 €`), guardar la línea base (BAC = `1.500 €`).
  2. Eliminar `T2` del plan (en `earnedValue`, el BAC sigue siendo `1.500 €`, tal como verifica `t237`).
  3. Exportar el plan a **MS Project XML** (`exportMsProjectXml`) y volver a importarlo (`parseMsProjectXml`).
- **Esperado:** El presupuesto congelado de la línea base (BAC) debe conservarse (`1.500 €`) o avisar de que las tareas eliminadas de la línea base no se han podido exportar.
- **Actual:** El BAC tras ida y vuelta por MS Project XML baja silenciosamente de `1.500 €` a **`1.000 €`** sin ningún aviso (cambiando también PV y SPI).
- **Evidencia:**
  - Ejecución 1 (`probe-34b.mjs` D2): `D2 EV budget before MSP XML: 1500 after MSP XML: 1000`.
  - Ejecución 2 (`repro2-rest.mjs`): `2nd repro D2 MSP XML deleted baseline task BAC: 1500 -> 1000`.
- **Causa probable:** `src/domain/schedule4d/exchange.ts:1244-1299` solo serializa `<Baseline>` y `frozenCostsMeta` dentro de los nodos `<Task>` de las tareas actuales (`outline`), omitiendo cualquier entrada de `baseline.steps` cuyo `stepId` ya no exista en `schedule.steps`.
- **Corrección sugerida:** Conservar las entradas huérfanas de `baseline.steps` en los metadatos de la tarea raíz (`UID 0` `<Notes>`) igual que calendarios/recursos, o informar explícitamente al exportar a XML si la línea base contiene tareas eliminadas.
- **Rama:** Las fechas de tareas borradas de la línea base ya se perdían en `main`, pero la alteración silenciosa del presupuesto congelado (BAC/PV/SPI) es nueva en `feat/bc3-5d`.

---

### [B34-17] `costMeter` lanza `RangeError` ante tareas con `end_date < start_date`
- **Severidad:** Baja
- **Área:** 4 (Presupuesto y planificación — `earnedValue.ts`)
- **Pasos exactos:**
  1. Invocar la función pública `costMeter(schedule, costs)` (contrato de `docs/21` §6) pasando una tarea con coste `1000`, `start_date: '2026-03-10'` y `end_date: '2026-03-05'`.
- **Esperado:** Tratar el intervalo vacío/invertido de forma segura (como hace `costSchedule.ts:121`, colocándolo en `start_date` y acotando a `MAX_PLAN_DAYS`) sin lanzar excepción.
- **Actual:** Lanza `RangeError: Invalid typed array length: -4` al ejecutar `new Uint32Array(days + 1)`.
- **Evidencia:**
  - Ejecución 1 (`probe-34.mjs` #5a): `costMeter bad dates THREW: RangeError Invalid typed array length: -4`.
  - Ejecución 2 (`probe-34c.mjs` #3): `Repro costMeter crash: RangeError Invalid typed array length: -4`.
- **Causa probable:** `src/domain/schedule4d/earnedValue.ts:55,61` calcula `days = diffDaysIso(first, last)` sin garantizar `days >= 0`, sin validar `isValidIsoDate` y sin tope de horizonte (`MAX_PLAN_DAYS`), a diferencia de `costSchedule.ts:120-127`. (Severidad baja porque `resolveScheduleDates` corrige las fechas antes de llegar a la UI, pero es un punto de fallo de la API de dominio.)
- **Corrección sugerida:** Filtrar tareas sin `isValidIsoDate(s.start_date)` y acotar `days = Math.max(0, Math.min(diffDaysIso(first, last), 366_000))` y `end = Math.max(start, diffDaysIso(first, s.end_date))`.
- **Rama:** Solo en `feat/bc3-5d`.

---

### [B34-18] Decimales de `~K` ignorados en el detalle de líneas de medición (`lineQuantity`) y en «Comparar con el modelo»
- **Severidad:** Baja
- **Área:** 3 (Presupuesto y 3D — Detalle de partida y Comparación)
- **Pasos exactos:**
  1. Abrir un BC3 cuyo registro `~K` declare 2 decimales para mediciones totales (`quantity = 2`) y 3 decimales para parciales de línea (`lineQuantity = 3`), con una línea `L1` de `1 × 1,235`.
  2. Abrir el detalle de la partida (`Medición`) y después abrir **Comparar con el modelo**.
- **Esperado:** La columna **Parcial** del detalle debe respetar `budget.decimals.lineQuantity` (`1,235`), y **Comparar con el modelo** debe respetar `budget.decimals.quantity` y `budget.decimals.amount` (según `docs/21` §2 y §12: «el dinero y las fechas se escriben como en el resto del presupuesto»).
- **Actual:**
  - En el detalle de la partida, `L1` muestra `1,24` en **Parcial** (redondeando a 2 decimales de `quantity` aunque `measuredLines` lo calculó con `lineQuantity = 3`).
  - En **Comparar con el modelo**, las mediciones siempre se formatean con **3 decimales** fijos (`4,240` aunque el presupuesto sea de 2) y el impacto neto siempre con **2 decimales** fijos (aunque un presupuesto sin céntimos tenga `decimals.amount = 0`).
- **Evidencia:**
  - Ejecución 1 (`browser-34-real.mjs` TEST 1): `Detail lines (expected 1,235 with lineQuantity=3): ['L111,2351,24', ...]` y captura `01-line-decimals.png` (`4,240` en `error-real.png`).
  - Ejecución 2 (`repro2-rest.mjs`): `2nd repro lineQuantity decimals: L111,2351,24`.
- **Causa probable:** `src/ui/components/cost/BudgetItemDetail.tsx:168` llama a `formatQuantity(value, budget())` (que lee `decimals.quantity`) en lugar de usar `budget().decimals.lineQuantity`; y `src/ui/components/cost/QuantityComparePanel.tsx:22-35` fija `3` en `formatFixed` y `decimals: { amount: 2 }` en `formatMoney`.
- **Corrección sugerida:** Pasar `budget().decimals.lineQuantity` al formatear parciales en `BudgetItemDetail.tsx`, y pasar `budget.decimals.quantity` y `budget.decimals.amount` como propiedades a `QuantityComparePanel.tsx`.
- **Rama:** Solo en `feat/bc3-5d`.

---

## Lo probado y encontrado correcto

- **Compilación de tipos y pruebas unitarias existentes:** `pnpm run typecheck` (0 errores) y `t231`–`t238` pasaron en su totalidad.
- **Conservación monetaria en archivos reales:** En los 8 BC3 reales (`brises`, `corsam`, `first`, `fjht018`, `guadix`, `murcia5`, `planta`, `vua1`), `allocateCost`, `costCurve` y `costMeter` coincidieron exactamente entre `pem`, `linked`, suma de tareas (`byStep`), extremo final de la curva S, suma mensual y `costMeter` en el último día.
- **Puente real (`Puente_Vigas_Prefabricadas_ALLPLAN.ifc`, 492 elementos):** La exportación QTO → BC3 (14 partidas por clase/volumen) → reapertura como presupuesto → comparación con el modelo dio `14/14` coincidencias (`netAmountDelta = 0`).
- **Cerrar un modelo a medias durante Comparar:** Al cerrar el modelo del puente de 14 MB mientras «Comparar con el modelo» estaba en ejecución, la comparación se canceló limpiamente sin errores en consola ni bloqueo.
- **Reproducción 4D y coherencia entre indicadores:** En `building-5d.*`, el coste acumulado mostrado en el panel 4D (`s4d-cost`), en la línea de estado del Gantt (`gantt-status-cost`) y en el encabezado de la Curva S (`cost-curve-at-date`) coincidió exactamente al céntimo en días previos, laborables, fines de semana (`16 ene 2027: 739,82 €`) y cierre (`22 feb 2027: 24.848,91 €`).
- **Planificador en ventana independiente (`GanttPlannerWindow`):** Se verificó la sincronización en vivo por `BroadcastChannel` al abrir la Curva S en ventana separada, editar el coste real en la ventana separada (`777,00`) y volver a acoplar conservando el valor sin pérdida.
- **Ida y vuelta MS Project XML (casos normales):** Se conservaron correctamente `cost_links`, `actual_cost` (incluyendo `0`), múltiples líneas base con costes y divisas distintas (`EUR`, `USD`, divisa vacía `""`), hitos (`duration_days: 0`), modo días naturales con inicio en sábado y notas de usuario con `[corchetes]` y `{llaves}`. Un XML externo con `<Cost>` y `<ActualCost>` emitió correctamente `droppedCosts: 1` sin inventar `actual_cost`.
- **Deshacer y copiar/pegar en el plan:** `schedule4dStore.undo()` deshizo correctamente los enlaces automáticos y manuales; copiar/pegar tareas (`pasteSteps`) descartó `cost_links` y `actual_cost` para no duplicar costes.
- **Consola limpia:** 0 errores de consola y 0 excepciones no capturadas durante las ejecuciones de navegador.

---

## Lo no probado

- **Aplicación de escritorio (`VisorGuBIMGal.exe`):** No se ejecutó `desktop-check.mjs` ni se probó el binario nativo de escritorio (se probó exclusivamente en navegador Chromium + núcleo WASM).
- **WebGPU nativo (`gpu`) y modo `none`:** Las pruebas visuales de navegador se ejecutaron en modo `gl2` (WebGL2); no se probó el renderizado específico de colores 3D en WebGPU puro.
- **Resolución de enlaces con conjuntos de selección F6 o filtros de propiedad combinados con varios modelos distintos simultáneos:** Se probó el mismo modelo duplicado y modelos ocultos, pero no una federación de 2+ modelos IFC diferentes con partidas repartidas entre ambos modelos.
- **Reproducción 4D automática continua (botón Play a 5–30 d/s) simultánea en ventana acoplada y ventana separada:** Se probó el cambio de fechas día a día y la sincronización en ventana separada, pero no una reproducción prolongada con el botón Play a alta velocidad.
- **Presupuestos de 60.000 partidas enlazados a miles de tareas en la Curva S en navegador:** El rendimiento en memoria/DOM de la Curva S y la tabla Gantt con miles de tareas y enlaces se dejó fuera de estas dos áreas (parcialmente cubierto en Área 6).

---

## Sospechas sin confirmar

- **Propiedades con partidas mezcladas (medidas + sin medición por propiedad `BC3`):** En `src/ui/components/PropertiesPanel.tsx:136,169`, si un elemento pertenece a 2 partidas medidas por GUID y a 1 partida adicional solo por su propiedad `BC3` (`amount: null`), la fila «Total» de la tarjeta de coste suma las dos primeras y la etiqueta simplemente como «Total» sin indicar que falta una tercera partida sin medición propia. No se llegó a montar un IFC mixto para comprobar si induce a error en pantalla.
- **Comparación con `factor !== 1` (mermas) y partidas de deducción negativa:** En `probe-34c.mjs` #1, una partida con factor de merma `1.1` (`quantity = 11` frente a `10` medidos en el modelo) y una partida de deducción negativa (`quantity = -10` frente a `10` del elemento) se marcan como `differs` (en la deducción, con `delta = +20` y `amountDelta = +1.000 €`). Queda por decidir si esto es comportamiento deseado o si la comparación debería informar aparte el factor de merma y el signo de deducción.
- **Tareas con `actual_cost` no incluidas en la línea base (`outside`):** En `src/domain/schedule4d/earnedValue.ts:116-137`, si se añade una tarea nueva después de guardar la línea base y se le anota `actual_cost` sin haberle enlazado todavía ninguna partida de presupuesto, ese gasto real queda fuera de `actual.cost` y tampoco incrementa `outside` (que solo comprueba `costs?.byStep[s.id]`). Puede ocultarle gasto real al usuario si no enlaza la partida antes.
