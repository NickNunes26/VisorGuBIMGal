# 22 — Informe de bugs BC3 y 5D — Áreas 5 y 6 (Gemini)

- **Rama analizada:** `feat/bc3-5d` (`e2bc5ce`) en `VisorGuBIMGal-5d`
- **Áreas cubiertas:** Área 5 (Certificaciones) y Área 6 (Transversal: sesión, almacenamiento lleno, condiciones de carrera, textos y formatos `es`/`gl`/`en`, teclado/foco/contraste, ventanas pequeñas, presupuestos de 60.000 partidas y regresiones sin presupuesto abierto)
- **Fecha:** 2026-12-30
- **Metodología:** revisión de código, scripts independientes en Node (`--experimental-strip-types`), pruebas en el navegador real (Chromium por CDP contra el paquete `dist/` actual, con capturas revisadas visualmente). Todos los fallos reportados han sido reproducidos al menos dos veces.

## Resumen por gravedad

| Gravedad | Cantidad | IDs |
|---|---:|---|
| Crítica | 2 | B56-01, B56-02 |
| Alta | 5 | B56-03, B56-04, B56-05, B56-06, B56-07 |
| Media | 6 | B56-08, B56-09, B56-10, B56-11, B56-12, B56-13 |
| Baja | 4 | B56-14, B56-15, B56-16, B56-17 |
| **Total** | **17** | |

---

## Fallos confirmados

### Crítica

#### B56-01 — `parseAmount` multiplica por 1.000 decimales de 3 cifras como `0.500` o `1234.567` en `es`/`gl` (y `0,500`/`1234,567` en `en`)
- **Gravedad:** crítica
- **Pasos exactos (entrada mínima):**
  1. Con la interfaz en español (`es`) o gallego (`gl`), abrir `test/fixtures/generated/building-5d.bc3` y pasar a **Presupuesto → Certificaciones → + Nueva**.
  2. En la partida `04.02` (`Control de calidad`, precio unitario `1.200,00 €`), escribir `0.500` en la casilla **A origen** y confirmar (p. ej. usando el punto del teclado numérico en una partida con 3 decimales).
  3. Repetir escribiendo `1234.567` (o `0.001`).
  4. También se reproduce en **Planificación (Gantt)** activando la columna **Coste real** y escribiendo `0.500` o `1234.567`, y con la interfaz en inglés (`en`) escribiendo `0,500` o `1234,567`.
- **Esperado:** `0.500` debe interpretarse como `0,5` (`600,00 €`), `0.001` como `0,001` y `1234.567` como `1234,567`. Un `0` a la izquierda (`0.500`) o un bloque inicial de más de 3 dígitos (`1234.567`) nunca es un agrupamiento válido de millares en ningún idioma.
- **Actual:** sin ningún aviso, la aplicación multiplica las cifras por 1.000:
  - En `es`/`gl`: `0.500` → **`500`** (`A origen: 600.000,00 €`, `2303,4 %`, `Total c/ IVA: 863.940,00 €`); `1234.567` → **`1.234.567`** (`A origen: 1.481.480.400,00 €`); `0.001` → **`1`**; `-0.500` → **`-500`**.
  - En Gantt **Coste real** (`es`): `0.500` → **`500,00`**; `1234.567` → **`1.234.567,00`**.
  - En `en`: `0,500` → **`500`** (`Period: €600,000.00`, `Cumulative: €600,375.32`).
- **Evidencia:**
  - Capturas: `scratch/shots/test3-cert-parse-dot500.png` (muestra `500`, `600.000,00 €`, `50000,0 %`), `scratch/shots2/t10b-locale-en-comma500.png` (muestra `€600,000.00` en inglés).
  - Salida Node (2 reproducciones): `es-ES parseAmount("0.500") => 500`, `parseAmount("0.001") => 1`, `parseAmount("1234.567") => 1234567`; `gl-ES parseAmount("0.500") => 500`; `en-US parseAmount("0,500") => 500`.
  - Salida navegador Gantt (2 reproducciones): `acDot500: "500,00"`, `ac1234Dot567: "1.234.567,00"`.
- **Causa probable y arreglo sugerido:** `src/ui/components/cost/costFormat.ts:34-39`. `grouped` solo comprueba los grupos posteriores al primer separador (`clean.split(mark).slice(1).every(...)`), sin validar que el primer grupo sea un prefijo válido de millares (`^-?[1-9]\d{0,2}$`). Exigir que la parte entera inicial cumpla `/^-?[1-9]\d{0,2}$/` antes de aceptar `mark` como separador de millares.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-02 — Abrir un presupuesto distinto que comparta un código habitual (`01/01.01`) hereda en silencio las certificaciones del presupuesto anterior
- **Gravedad:** crítica
- **Pasos exactos (entrada mínima):**
  1. Abrir `building-5d.bc3`, ir a **Certificaciones**, crear Certificación n.º 1 y certificar `4,32` en `01/01.01` (`Hormigón en zapatas`, `375,32 €`).
  2. Abrir un presupuesto completamente distinto `puente-b.bc3` cuyo único código coincide en `01/01.01`:
     `~V|x|FIEBDC-3/2020|t||ANSI|~K||0|3\2\\3\3\\2\2\2\2\2\3\3\2\EUR\|~C|R##||Puente B|1000000|~D|R##|01#\1\1\|~C|01#||Estructura|1000000|~D|01#|01.01\1\1\|~C|01.01|u|Tablero de puente|1000000|`
  3. Caso complementario: en `A.bc3`, crear Certificación n.º 1 con cantidades aún vacías (`{}`) y abrir una versión nueva `A-v2.bc3` con las mismas partidas.
- **Esperado:** según `docs/21 §6`, las certificaciones solo deben conservarse para una nueva versión del mismo presupuesto; al abrir otro presupuesto no relacionado deben apartarse en `undo` y no aplicarse cantidades de una obra a otra. Y en una versión nueva del mismo presupuesto con certificaciones vacías, no deberían perderse.
- **Actual:** `puente-b.bc3` hereda silenciosamente la certificación de `building-5d.bc3`, mostrando **`A origen: 4.320.000,00 € (432,0 %)`** sobre un presupuesto de `1.000.000,00 €`, sin banner de deshacer (`budget-undo` ausente) ni aviso (`cert-strange` ausente). En el caso complementario (`A-v2.bc3` con cert vacía), `fits()` devuelve `false` y expulsa la certificación a `undo`.
- **Evidencia:**
  - Captura: `scratch/shots2/t6-stolen-cert-puente-b.png` (muestra `puente-b.bc3`, `Tablero de puente`, `A origen: 4,32`, `Importe: 4.320.000,00 €`, `432,0 %`, sin aviso).
  - Salida navegador y Node (2 reproducciones): `undoShown: false, strangeShown: false, summary: "Presupuesto: 1.000.000,00 € ... A origen: 4.320.000,00 € (432,0 %)"`; y en `A-v2.bc3` con cert vacía `kept certs: 0, undo: true`.
- **Causa probable y arreglo sugerido:** `src/ui/stores/budgetStore.ts:60-64` y `95`. `fits()` solo exige `certified.some((id) => ids.has(id))`, condición que cualquier presupuesto con códigos genéricos (`01/01.01`) cumple al vuelo y que falla cuando `certified` está vacío. Comparar la identidad del presupuesto (título/raíz, proporción de partidas compartidas o unidades/resúmenes) y, cuando el solapamiento sea parcial o dudoso, preguntar o mover a `undo` con aviso explícito.
- **Rama:** solo en `feat/bc3-5d`.

---

### Alta

#### B56-03 — Dos pestañas abiertas sobrescriben IndexedDB en silencio y borran certificaciones creadas en la otra pestaña
- **Gravedad:** alta
- **Pasos exactos (entrada mínima):**
  1. Abrir la aplicación en la Pestaña 1, cargar `building-5d.bc3`, crear Certificación n.º 1 con `01/01.01 = 4,32` y esperar ~300 ms a que se guarde en IndexedDB.
  2. Abrir la misma URL en la Pestaña 2 y abrir el panel **Presupuesto → Certificaciones** (hidrata la Certificación n.º 1).
  3. En la Pestaña 1, pulsar **+ Nueva** para crear la Certificación n.º 2 (con `04/04.02 = 1`) y esperar ~400 ms (IndexedDB contiene `[1, 2]`).
  4. En la Pestaña 2, editar cualquier cantidad de la Certificación n.º 1 (p. ej. `01/01.02 = 100`) y esperar ~400 ms.
- **Esperado:** las certificaciones creadas en la Pestaña 1 no deben destruirse en silencio; al menos debería sincronizarse el estado entre pestañas o advertir de conflicto antes de sobrescribir.
- **Actual:** la Pestaña 2 sobrescribe la clave `'budget'` completa en IndexedDB con su copia desactualizada (`[1]`), borrando por completo la Certificación n.º 2 creada en la Pestaña 1 sin ningún aviso.
- **Evidencia:**
  - Reproducción 1 (navegador, 2 pestañas CDP): `idbAfterTab1AddsCert2: certs [1, 2]` → tras editar en Pestaña 2 `idbAfterTab2EditsCert1: certs [1]` (Cert n.º 2 destruida).
  - Reproducción 2 (`repro-browser-pass2.mjs`): `certs [1, 2, 3]` → tras editar en Pestaña 2 `certs [1, 2]` (Cert n.º 3 destruida).
- **Causa probable y arreglo sugerido:** `src/ui/stores/sessionSync.ts:155-161` y `src/infrastructure/storage/sessionDb.ts:670-677` escriben el registro completo de `'budget'` sin sincronización entre pestañas (`BroadcastChannel`) ni verificación optimista de `updatedAt`. Sincronizar cambios de `budget`/certificaciones vía `BroadcastChannel` o comprobar `updatedAt` antes de sobrescribir avisando al usuario si otra pestaña guardó cambios más recientes.
- **Rama:** `feat/bc3-5d` introduce el guardado de presupuesto y certificaciones en `'budget'` (aunque la falta de sincronización multipestaña en IndexedDB ya era general en `main`).

---

#### B56-04 — «Limpiar sesión» deja el presupuesto y sus certificaciones en `undo` y permite restaurarlos en IndexedDB con un clic
- **Gravedad:** alta
- **Pasos exactos (entrada mínima):**
  1. Abrir `building-5d.bc3`, crear una certificación con `04/04.02 = 0,5`, y cambiar cualquier preferencia de panel (p. ej. plegar/desplegar el panel derecho) para que aparezca el botón **Limpiar sesión** en **Acerca de**.
  2. Abrir **Acerca de** y pulsar **Limpiar sesión**. Cerrar el modal.
  3. Observar el panel **Presupuesto** y pulsar el botón **Volver a él**.
- **Esperado:** según `docs/21 §8` (*«Datos económicos sensibles | Todo queda en el equipo (TC-008). "Limpiar sesión" borra también el presupuesto»*), limpiar la sesión debe eliminar el presupuesto y sus certificaciones tanto de IndexedDB como de la memoria de la sesión actual, sin dejar opción de recuperación.
- **Actual:** tras pulsar **Limpiar sesión**, el panel muestra el aviso *«El presupuesto anterior tenía certificaciones, que se han ido con él. [Volver a él]»*. Al pulsar **Volver a él**, reaparecen el archivo `building-5d.bc3` y todas sus certificaciones, y `sessionSync` los vuelve a guardar de inmediato en IndexedDB.
- **Evidencia:**
  - Captura: `scratch/shots/test5-clear-session-undo.png` (muestra el aviso y botón `Volver a él` justo tras pulsar «Limpiar sesión»).
  - Salida navegador y Node (2 reproducciones): `idbAfterClear: null`, `undoVisible: true`, y tras pulsar `Volver a él`: `idbRestored: { name: "building-5d.bc3", certs: [1, 2] }`.
- **Causa probable y arreglo sugerido:** `src/ui/stores/sessionSync.ts:312` llama a `stores.budget?.close()`, que en `src/ui/stores/budgetStore.ts:185-190` guarda el presupuesto actual y sus certificaciones en `undo`. En `clearSessionAndReset()`, llamar además a `stores.budget?.dismissUndo()` (o añadir un método `budgetStore.clearAll()` que haga `store.reset()` sin rellenar `undo`).
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-05 — El botón «Limpiar sesión» no aparece en «Acerca de» cuando solo hay un presupuesto BC3 guardado
- **Gravedad:** alta
- **Pasos exactos (entrada mínima):**
  1. Partir de una sesión limpia (sin modelos IFC abiertos ni cambios previos de interfaz).
  2. Abrir `building-5d.bc3` desde el menú **Abrir → Abrir presupuesto BC3** (o arrastrándolo al visor) y esperar ~300 ms.
  3. Pulsar **Acerca de** en la barra superior.
- **Esperado:** dado que `building-5d.bc3` (y sus certificaciones) ya están persistidos en IndexedDB bajo `'budget'`, el control de sesión debe reflejar que hay datos guardados y ofrecer el botón **Limpiar sesión** (`docs/21 §8`).
- **Actual:** el modal muestra *«Sesión local: 0 modelos, 0 vistas, 0 incidencias BCF.»* y **no renderiza el botón «Limpiar sesión»** (`session-clear-btn` no existe), dejando al usuario sin forma de limpiar la sesión desde la interfaz.
- **Evidencia:**
  - Captura: `scratch/shots/test1-about-only-budget.png` (el presupuesto está abierto al fondo y guardado en IndexedDB, pero el pie del diálogo no tiene botón «Limpiar sesión»).
  - Salida navegador y Node (2 reproducciones): `hasClearBtn: false` con `idbOnlyBudget: { name: "building-5d.bc3", certs: [] }`.
- **Causa probable y arreglo sugerido:** `src/infrastructure/storage/sessionDb.ts:721-740` (`getSummary()` no comprueba si existe la clave `'budget'` en `keys()`) y `src/ui/components/SessionStorageControl.tsx:34-41` (`hasData()` no incluye presupuesto ni planificación 4D). Comprobar la existencia de `'budget'` en `getSummary()` (p. ej. vía `backend.keys()` para no leer archivos grandes) y añadir `hasBudget` a `hasData()`.
- **Rama:** solo en `feat/bc3-5d` para el presupuesto (la omisión de `schedule4d` y `selectionSets` en `hasData()` ya venía de `main`).

---

#### B56-06 — Una partida de porcentaje con unidad distinta de `%` y precio escrito cobra importe positivo al exportar una certificación con base 0
- **Gravedad:** alta
- **Pasos exactos (entrada mínima):**
  1. Cargar el siguiente BC3 mínimo (un capítulo con partida `A` y porcentaje `%CC` del 1 % con unidad `ud` y precio escrito `50`, situación contemplada en `docs/21 §6`):
     `~V|x|FIEBDC-3/2020|t||ANSI|~C|R##||T|0|~D|R##|1#\1\1\|~C|1#||Uno|0|~D|1#|A\1\100\%CC\1\0.01\|~C|A|m2|A|10|~C|%CC|ud|Control|50|`
  2. Crear una certificación con `A = 0` y `%CC = 0.01` (exactamente lo que produce `proposeCertificationFromProgress` cuando el avance de las tareas es 0 %).
  3. Evaluar con `evaluateCertification` y exportar con `exportCertificationBc3`; volver a abrir el BC3 exportado con `readBudget`.
- **Esperado:** con `A = 0`, el 1 % de `0 €` es **`0,00 €`**, tanto en `evaluateCertification` como al abrir el archivo BC3 de certificación exportado.
- **Actual:** `evaluateCertification` calcula **`0,00 €`**, pero al leer el BC3 exportado por `exportCertificationBc3`, `readBudget` calcula **`0,50 €`** (`0,01 × 50 €`), cobrando importe sobre una obra al 0 %.
- **Evidencia:**
  - Salida Node (2 reproducciones): `full budget pem: 1010, percentItems: ['1/%25CC']`; `cert base=0: evaluateCertification pem= 0 | exported BC3 readBudget pem= 0.5`.
- **Causa probable y arreglo sugerido:** `src/domain/cost/amounts.ts:69-73` (`hasOwnPrice`) reclasifica un código con `%` como recurso con precio propio en cuanto `base === 0`, y `src/domain/cost/certification.ts:392-401` conserva `prices: [50]` en el concepto exportado. Al exportar una partida de `amounts.percentItems`, poner `prices: [0]` (o fijar `quantity: 0` cuando su base certificada es 0) para que no cobre su precio escrito si la base es nula.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-07 — En ventanas pequeñas (800×600 y 640×600) Certificaciones se colapsa a 0 filas visibles acoplado y desalinea 166 px las cabeceras al desplazar horizontalmente (también en Comparar)
- **Gravedad:** alta
- **Pasos exactos (entrada mínima):**
  1. Cargar `building-5d.ifc` y `building-5d.bc3`, abrir **Presupuesto → Certificaciones**, crear una certificación y redimensionar la ventana a **800×600**.
  2. Redimensionar la ventana a **640×600**, maximizar el panel de presupuesto y desplazarse horizontalmente hacia la derecha en la tabla de **Certificaciones** (y repetir en **Comparar con el modelo**).
- **Esperado:** en 800×600 deben verse al menos varias filas editables; en ventanas estrechas la tabla debe permitir scroll horizontal manteniendo cabeceras y columnas perfectamente alineadas (como sí hace la tabla principal de `BudgetPanel` con `position: sticky` dentro del contenedor scrollable).
- **Actual:**
  - A **800×600** acoplado: el área de filas (`scrollArea`) queda con **`0 px`** de altura visible; solo se ve la cabecera de columnas (y `%` ya aparece cortado 5 px a la derecha).
  - A **640×600** maximizado: en **Certificaciones** se recortan **165 px** (`Importe` y `%` desaparecen y `Periodo` queda partido) y en **Comparar** se recortan **75 px** (`Estado` queda cortado). Al usar el scroll horizontal de `.scrollArea`, `.tableHead` queda estático fuera del scroll y se desalinea **166 px** respecto a los datos (`0,00 €` aparece bajo la columna `A origen` y `0,0 %` bajo `Periodo`).
- **Evidencia:**
  - Capturas: `scratch/shots/test7a-small-800x600-certify.png` (0 filas visibles), `scratch/shots2/t7-640x600-certify-max.png` (165 px recortados), `scratch/shots2/t7-640x600-compare-max.png` (75 px recortados), `scratch/shots3/t7c-certify-hscroll-desync.png` (cabeceras desplazadas 166 px).
  - Salida navegador (2 reproducciones): `h800 = 0px`, `certClip640: 165px`, `compareClip640: 75px`, `desyncPx: 166`.
- **Causa probable y arreglo sugerido:** `src/ui/components/cost/CertificationPanel.module.css:80-110` y `src/ui/components/cost/QuantityComparePanel.module.css:93-122` colocan `.tableHead` fuera de `.scrollArea` dentro de `.tableWrap { overflow: hidden }`, con grids de anchura mínima fija (~780 px y ~690 px). Mover `.tableHead` dentro de `.scrollArea` con `position: sticky; top: 0` y `overflow: auto` en el contenedor (igual que `.table` en `BudgetPanel.module.css`), y compactar/permitir scroll vertical en el encabezado en pantallas de poca altura.
- **Rama:** solo en `feat/bc3-5d`.

---

### Media

#### B56-08 — Introducir un número de certificación duplicado deja el campo desincronizado del selector y no muestra ningún aviso
- **Gravedad:** media
- **Pasos exactos (entrada mínima):**
  1. Abrir `building-5d.bc3`, ir a **Certificaciones** y pulsar **+ Nueva** dos veces (se crean n.º 1 y n.º 2; queda seleccionada n.º 2).
  2. En el campo **Certificación n.º** (`data-testid="cert-number-input"`), escribir `1` y confirmar (`Enter` o perder foco).
- **Esperado:** el cambio debe rechazarse informando al usuario de que el número 1 ya existe y restaurando el valor del campo a `2`.
- **Actual:** `budgetStore.putCertification` devuelve `false` sin modificar el estado, pero el campo **Certificación n.º** sigue mostrando **`1`** mientras el desplegable de la izquierda indica **`N.º 2`** y no aparece ningún aviso (`cert-notice: null`).
- **Evidencia:**
  - Captura: `scratch/shots/test2-cert-dup-number.png` (desplegable en `N.º 2 · 30 dic 2026`, campo numérico en `1`, sin aviso).
  - Salida navegador (2 reproducciones): `selectVal: "2"`, `inputVal: "1"`, `notice: null`.
- **Causa probable y arreglo sugerido:** `src/ui/components/cost/CertificationPanel.tsx:60-63` (`updateNumber`) y `src/ui/components/cost/BudgetToolViews.tsx:204` descartan el `boolean` devuelto por `budgetStore.putCertification`. Comprobar el retorno, restaurar `e.currentTarget.value = String(props.certification.number)` cuando sea `false` y mostrar un aviso con la clave existente `cost.certRenumbered` o similar.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-09 — En presupuestos de 60.000 partidas, cada edición en Certificaciones congela el hilo principal ~550–750 ms (y varios segundos con varias certificaciones y plan)
- **Gravedad:** media
- **Pasos exactos (entrada mínima):**
  1. Abrir un BC3 de 60.000 partidas (como `big` en `test/e2e/budget-check.mjs`).
  2. Ir a **Certificaciones**, pulsar **+ Nueva** y editar una sola celda (`c0/0.0` → `1`, luego `2`).
  3. En Node, medir también `certificationCurveSamples` con 5 certificaciones y `exportCertificationBc3` sobre el mismo presupuesto de 60.000 partidas.
- **Esperado:** la lectura del archivo ya se delegó a un Worker para no bloquear la página (`docs/21 §8`), y editar una celda en Certificaciones no debería congelar la interfaz más de medio segundo (ni varios segundos al acumular certificaciones).
- **Actual:**
  - En navegador real con 1 certificación: pulsar **+ Nueva** congela el hilo principal **`717 ms`** (`753 ms` total); cada edición de una celda congela **`550 ms`** y **`567 ms`** (`maxFrameEdit1: 550`, `maxFrameEdit2: 567`).
  - En Node sobre el mismo presupuesto: `evaluateCertification` tarda `956 ms`, `certificationCurveSamples` con 5 certificaciones (llamado en `App.tsx:530` en cada edición cuando hay plan enlazado) tarda **`2.676 ms`** síncronos, y `exportCertificationBc3` tarda **`1.528 ms`** síncronos.
- **Evidencia:**
  - Captura: `scratch/shots3/t11-big60k-certify.png`.
  - Salida navegador (`T11_BIG60K_CERT_PERF`): `{ addMs: 753, maxFrameAdd: 717, edit1Ms: 577, maxFrameEdit1: 550, edit2Ms: 567, maxFrameEdit2: 567 }`.
  - Salida Node (`probe-5-6.mjs`): `60k items: eval1=956ms | 5-cert samples=2676ms | export=1528ms`.
- **Causa probable y arreglo sugerido:** `src/ui/components/cost/CertificationPanel.tsx:51-53` y `src/App.tsx:530` recalculan `evaluateCertification` entero (dos pasadas de `amountsOfQuantities` sobre las 60.000 partidas más creación de 60.000 objetos fila) de forma síncrona por cada edición, y `certificationCurveSamples` repite ese cálculo para todas las certificaciones en lugar de sumar solo las cantidades certificadas (o memorizar por referencia de cada `Certification`). Calcular el total de `certificationCurveSamples` memorizado por certificación (y solo sobre las partidas con cantidad ≠ 0 cuando no hay partidas de porcentaje), y evitar recrear las 60.000 filas completas en cada cambio puntual.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-10 — `Coste real` en el planificador Gantt acepta importes negativos (`-500`) sin validación
- **Gravedad:** media
- **Pasos exactos (entrada mínima):**
  1. Abrir `building-5d.ifc`, `building-5d.bc3` y `building-5d.plan.json`, enlazar presupuesto al plan y guardar una línea base.
  2. Abrir **Planificación → Columnas → Coste real** y escribir `-500` en la tarea `T1`.
  3. Abrir el desplegable **Seguimiento**.
- **Esperado:** el coste real de una tarea (AC) debe ser ≥ 0; un valor negativo debe rechazarse con el aviso `cost.actualCostWrong`, ya que de lo contrario distorsiona el AC total y puede restar gasto de otras tareas inflando artificialmente el CPI.
- **Actual:** se guarda `actual_cost: -500`, la fila de fase muestra **`-500,00 €`** y el panel de Valor ganado muestra **`Coste real (AC): -500,00 €`**.
- **Evidencia:**
  - Captura: `scratch/shots3/t14-gantt-actualcost-neg.png` (muestra `-500,00 €` en la columna `Coste real`).
  - Salida navegador y Node (2 reproducciones): `acNeg500: "-500,00"`, `evNegPopover` contiene `Coste real (AC)-500,00 €`; `earnedValue` devuelve `actual.cost: -500`.
- **Causa probable y arreglo sugerido:** `src/ui/components/gantt/GanttTimeline.tsx:631-637` (`commitActualCost`) y `src/domain/schedule4d/exchange.ts:362` aceptan cualquier número finito sin comprobar `value >= 0`. Rechazar `value < 0` en `commitActualCost` (disparando `onReject`) y descartar negativos al importar/sanear en `exchange.ts` y `sessionDb.ts`.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-11 — Abrir y cerrar un presupuesto antes de que concluya la hidratación inicial de IndexedDB deja el presupuesto anterior sin borrar
- **Gravedad:** media
- **Pasos exactos (entrada mínima):**
  1. Tener `old.bc3` guardado en IndexedDB.
  2. Al arrancar `startSessionSync` con una lectura de IndexedDB pendiente (`!hydrated`), abrir `temp.bc3` y cerrarlo inmediatamente (`budgetStore.close()`, quedando `source: null`) antes de que resuelva `loadBudget()`.
  3. Esperar a que termine la hidratación y consultar `persistence.loadBudget()`.
- **Esperado:** como el usuario cerró el presupuesto durante el arranque, IndexedDB debe vaciarse (`null`) y `old.bc3` no debe reaparecer en la próxima recarga.
- **Actual:** `budgetStore.getState().source` es `null`, pero IndexedDB conserva `old.bc3` sin borrar.
- **Evidencia:**
  - Salida Node (2 reproducciones en `probe-5-6.mjs` y `repro-pass2.mjs`): `open+close during hydration: store.source = null | db still has old.bc3 = old.bc3`.
- **Causa probable y arreglo sugerido:** `src/ui/stores/sessionSync.ts:270` comprueba `if (dirty.budget && lastBudgetSource) schedule('budget')`, omitiendo programar el guardado cuando `lastBudgetSource === null` (cierre). Eliminar `&& lastBudgetSource` para que `dirty.budget` siempre persista el estado final (incluido `null` para borrar la clave).
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-12 — `proposeCertificationFromProgress` preserva una cantidad previa de signo contrario si su valor absoluto es mayor
- **Gravedad:** media
- **Pasos exactos (entrada mínima):**
  1. Crear una partida positiva `1/A` (`quantity = 10`, precio `100 €`) enlazada al 100 % a una tarea `T` al 50 % de avance (`qty` propuesta = `+5`).
  2. Llamar a `proposeCertificationFromProgress` con una certificación anterior que tenga un ajuste negativo `previous.quantities['1/A'] = -8` y `preservePrevious: true` (valor por defecto).
- **Esperado:** el avance de una partida positiva es `+5`; no debería retroceder ni mantener `-8` porque `-8` tiene signo contrario a la partida.
- **Actual:** `proposeCertificationFromProgress` devuelve `quantities['1/A'] = -8`.
- **Evidencia:**
  - Salida Node (2 reproducciones en `probe-5-6.mjs` y `repro-pass2.mjs`): `positive item (qty=10), 50% progress (+5), prev=-8 -> proposed: -8`.
- **Causa probable y arreglo sugerido:** `src/domain/cost/certification.ts:315`: `if (preservePrevious && Math.abs(prevQty) > Math.abs(qty))` compara magnitudes ignorando el signo. Exigir que `prevQty` tenga el mismo signo que `item.quantity` (`Math.sign(prevQty) === Math.sign(item.quantity)`) antes de preservarlo sobre `qty`.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-13 — `Bc3ExportDialog` no atrapa el foco del teclado (`Tab` escapa al fondo) y las filas de Certificaciones/Comparar no son navegables con teclado
- **Gravedad:** media
- **Pasos exactos (entrada mínima):**
  1. Cargar `building-5d.ifc`, abrir **QTO → Calcular QTO → BC3** para abrir `Bc3ExportDialog` (`role="dialog" aria-modal="true"`).
  2. Pulsar `Tab` repetidamente (~15–30 veces) sin usar ratón.
  3. Por separado, en **Presupuesto → Certificaciones** y **Comparar con el modelo**, intentar seleccionar una fila con `Tab` + `Enter`.
- **Esperado:** un diálogo con `aria-modal="true"` debe mantener el foco atrapado dentro de sus controles interactivos (ciclo `Tab`/`Shift+Tab`), y las filas clicables que seleccionan partidas en 3D deben ser accesibles por teclado.
- **Actual:** al pulsar `Tab`, el foco abandona `Bc3ExportDialog` hacia el fondo (`inDlg: false, tag: "BODY"`). En `CertificationPanel` y `QuantityComparePanel`, las filas son `<div role="listitem" onClick={...}>` sin `tabIndex` ni botón interno para seleccionar la partida (en Certificaciones solo se tabula el `<input>` numérico, cuyo click además detiene la propagación).
- **Evidencia:**
  - Salida navegador (2 reproducciones): `T16_BC3_DIALOG_FOCUS_ESCAPE: {"escaped":true,"escapedTag":{"inDlg":false,"tag":"BODY","testid":null}}`.
- **Causa probable y arreglo sugerido:** `src/ui/components/cost/Bc3ExportDialog.tsx:100-110` solo escucha `Escape` y no cicla el foco con `Tab` ni aplica `inert` al resto de la página; `src/ui/components/cost/CertificationPanel.tsx:258` y `src/ui/components/cost/QuantityComparePanel.tsx:254` usan `onClick` en `<div>`. Añadir un focus trap en `Bc3ExportDialog` y convertir el código/título de cada fila en un `<button type="button">` (como hace `BudgetPanel.tsx:397`).
- **Rama:** solo en `feat/bc3-5d`.

---

### Baja

#### B56-14 — El aviso al exportar una certificación BC3 dice «Mediciones exportadas» en lugar de «Certificación exportada»
- **Gravedad:** baja
- **Pasos exactos (entrada mínima):**
  1. Abrir `building-5d.bc3`, crear Certificación n.º 1 en **Certificaciones** y pulsar **Exportar BC3**.
- **Esperado:** un aviso coherente con la acción (p. ej. *«Certificación exportada a building-5d#certificacion001.bc3.»*).
- **Actual:** el aviso dice *«Mediciones exportadas a building-5d#certificacion001.bc3.»* (en `gl`: *«Medicións exportadas…»*, en `en`: *«Quantities exported…»*).
- **Evidencia:**
  - Salida navegador (2 reproducciones): `exportNoticeEs: "Mediciones exportadas a building-5d#certificacion002.bc3."`.
- **Causa probable y arreglo sugerido:** `src/ui/components/cost/budgetTools.ts:299` reutiliza `t('qto.exportedStatus', { filename })`. Añadir una clave `cost.certExported` en `es.ts`, `gl.ts` y `en.ts` y usarla en `exportCertification`.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-15 — `cleanCertifications` no ordena ni elimina números de certificación duplicados al restaurar una sesión dañada
- **Gravedad:** baja
- **Pasos exactos (entrada mínima):**
  1. Pasar a `sanitizeBudgetPayload` un registro de sesión con `certifications: [{ number: 2, date: '2027-02-01', quantities: {} }, { number: 1, date: '2027-01-01', quantities: {} }, { number: 1, date: '2027-01-15', quantities: {} }]`.
- **Esperado:** mantener el invariante documentado en `budgetStore.ts:27` (*«In order of number»*) sin duplicados, pues `nextNumber()`, `previous` y `selectCertification` asumen números únicos y orden ascendente.
- **Actual:** `sanitizeBudgetPayload` devuelve `[2, 1, 1]` tal cual.
- **Evidencia:**
  - Salida Node (2 reproducciones): `sanitizeBudgetPayload unsorted/dup numbers: ['2@2027-02-01', '1@2027-01-01', '1@2027-01-15']`.
- **Causa probable y arreglo sugerido:** `src/domain/cost/certification.ts:24-39` (`cleanCertifications`) valida cada objeto de forma independiente sin deduplicar ni ordenar. Deduplicar por `number` (p. ej. conservando el último) y ordenar por `a.number - b.number` al final de `cleanCertifications`.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-16 — Error ortográfico en gallego en la exportación BC3: «Midindo» en vez de «Medindo»
- **Gravedad:** baja
- **Pasos exactos (entrada mínima):**
  1. Revisar `src/shared/i18n/gl.ts` o abrir la exportación BC3 en gallego con modelos ocultos y pulsar *«Incluír modelos ocultos»*.
- **Esperado:** `'Medindo todos os modelos…'` (el gerundio normativo de *medir* en gallego es *medindo*, como aparece en `cost.comparing` y `gantt.production.measuring`).
- **Actual:** `'Midindo todos os modelos…'`.
- **Evidencia:** `src/shared/i18n/gl.ts:2231` verificado por lectura y aserción Node (2 reproducciones).
- **Causa probable y arreglo sugerido:** `src/shared/i18n/gl.ts:2231`. Cambiar `'Midindo todos os modelos…'` por `'Medindo todos os modelos…'`.
- **Rama:** solo en `feat/bc3-5d`.

---

#### B56-17 — Con almacenamiento lleno (`QuotaExceededError`), los enlaces de coste (`cost_links`) y costes reales (`actual_cost`) del plan se pierden en silencio
- **Gravedad:** baja
- **Pasos exactos (entrada mínima):**
  1. Con `building-5d.ifc`, `building-5d.bc3` y `building-5d.plan.json` abiertos y enlazados, simular `QuotaExceededError` en `IDBObjectStore.prototype.put`.
  2. Editar `Coste real` en el Gantt (o añadir un enlace de coste) y esperar 400 ms; luego añadir una certificación en el panel Presupuesto.
- **Esperado:** informar al usuario de que los cambios económicos del plan tampoco han podido guardarse (de forma coherente con el aviso `cost.notSaved` del presupuesto).
- **Actual:** el presupuesto sí muestra el aviso amarillo *«El navegador no ha podido guardar el presupuesto…»*, pero el fallo al guardar `schedule4d` (`cost_links`, `actual_cost`, línea base con coste) se traga en silencio (`ganttNoticeOnFull: null`).
- **Evidencia:**
  - Captura: `scratch/shots3/t15-quota-full.png` (aviso presente para presupuesto; ninguno en el planificador).
  - Salida navegador (`T15_QUOTA_FULL`): `ganttNoticeOnFull: null`, `budgetStatusOnFull: "El navegador no ha podido guardar el presupuesto..."`.
- **Causa probable y arreglo sugerido:** `src/infrastructure/storage/sessionDb.ts:659-665` (`saveSchedule4d` devuelve `Promise<void>` y silencia errores en `catch {}`). Devolver `Promise<boolean>` como en `saveBudget` y propagar un aviso en `schedule4dStore` / `GanttToolbar` cuando falle el guardado.
- **Rama:** existía en `main` para `schedule4d`, pero en `feat/bc3-5d` pasa a afectar a datos económicos 5D (`cost_links`, `actual_cost` y costes de línea base).

---

## Lo probado y encontrado correcto

- **Ida y vuelta de certificaciones BC3 tipo 3 en archivos reales y de ejemplo:** probados `building-5d.bc3` y los 8 archivos reales de `test/models/bc3/` al **0 %, 50 %, 100 % y 120 %** de certificación, así como certificando una única partida; en todos ellos `evaluateCertification`, el BC3 exportado releído con `readBudget` y la reimportación con `importCertificationBc3` coincidieron al céntimo en PEM, sin partidas sin emparejar ni diferencias de redondeo.
- **Aritmética de certificaciones:** PEM acumulado, anterior, periodo, GG, BI, baja, IVA (`applyRates`), PEC y total coinciden con el cálculo independiente; partidas de porcentaje normales (`%CC` con unidad `%`) se aplican sobre lo certificado y no sobre el presupuesto total.
- **Deshacer de certificaciones y del presupuesto:** historial de hasta 50 pasos en certificaciones, intercambio en `budgetStore.undo()` y recarga desde IndexedDB en una sola pestaña funcionan correctamente.
- **Comprobación de tipos y pruebas de contraste/i18n:** `pnpm run typecheck` (`tsc --noEmit`), `t156-i18n-test.mjs` (7/7), `t173-a11y-contrast-test.mjs` (6/6), `t231-budget-store-test.mjs` (9/9) y `t236-certification-test.mjs` (3/3) pasan sin errores.
- **Atajos de teclado en `Bc3ExportDialog` y `BudgetPanel`:** pulsar atajos CAD de una letra (p. ej. `m`) desde un botón dentro de `Bc3ExportDialog` o desde `BudgetPanel` no disparó herramientas del visor 3D.
- **Condición de carrera al cerrar el modelo mientras corre «Comparar con el modelo»:** `stopComparing()` canceló la medición sin errores de consola y deshabilitó el botón «Comparar».
- **Condición de carrera al abrir un archivo mientras carga otro:** al abrir `building-5d.bc3` 40 ms después de lanzar un BC3 de 60.000 partidas, ganó el último archivo solicitado sin corromper el estado.
- **Regresiones sin presupuesto abierto (QTO, 4D y Planificador):** QTO calcula volúmenes y QA sin errores; el planificador Gantt oculta las columnas `Coste`, `Valor ganado` y `Coste real` cuando no hay presupuesto ni costes congelados, y mantiene deshabilitada la opción *«Curva S y coste mensual»* en el menú Analizar. Sin errores de consola en las pruebas de navegador.

## Qué no se probó

- **Versión de escritorio (`VisorGuBIMGal.exe` / `desktop-check.mjs`):** no se ejecutó para evitar interferir con posibles instancias en curso en esta máquina.
- **Exportación BC3 desde el puente real (`test/models/bridges/`):** corresponde a las Áreas 2/3 y no se ejecutó en este informe de Áreas 5 y 6.
- **Lectores de pantalla reales (NVDA / VoiceOver)** y navegación exhaustiva por teclado de todos los menús del Gantt fuera de los controles 5D.
- **Pruebas completas de suites E2E ajenas al 5D** (`tc`, `e2e`, `gantt`, `session`, etc.) en los tres modos gráficos (`gpu`, `gl2`, `none`); las pruebas de navegador propias se ejecutaron en modo `gl2`.

## Sospechas no confirmadas (solo de lectura de código o comportamiento no reproducido como fallo grave)

1. **`QtoPanel.tsx:296-326` (`handleIncludeHiddenForBc3`):** no pasa `AbortSignal` a `collectQtoRows`. Si el usuario cambia o cierra un modelo mientras se están midiendo modelos ocultos para la exportación BC3, la promesa podría resolver después del `createEffect` de invalidación y escribir filas de un modelo ya cerrado en `bc3AllModelRows`.
2. **`budgetTools.ts:277` (`importCertification`):** pasa `new AbortController().signal` que nunca se aborta y no cancela una importación anterior si se eligen dos archivos seguidos rápidamente (el guard `if (read() !== now) return` sí protege frente al cierre del presupuesto, pero el Worker sigue ejecutándose en segundo plano y dos importaciones simultáneas pueden terminar en orden arbitrario).
3. **`CertificationPanel.tsx:90` (`handleExport`):** exporta siempre en `ANSI` sin opción de juego de caracteres y descarta `exported.warnings`, por lo que caracteres no representables en Windows-1252 (p. ej. `≥`, `≤`, `≈`) se sustituirían por `?` sin avisar.
4. **`CertificationPanel.tsx:76-86` (`updateItemQty`):** escribir el mismo número con formato distinto (p. ej. `5,0` cuando ya había `5`) supera la comparación de cadenas `typed === saved`, dispara `onChange` y apila un paso idéntico en el historial de deshacer (`history`).
5. **Certificaciones con fechas no crecientes respecto a su número:** si la Certificación n.º 1 tiene fecha `2027-03-01` y la n.º 2 tiene fecha `2027-01-15`, `CertificationPanel` usa la n.º 1 como `previous` (orden por número), pero `certificationCurveSamples` ordena por fecha e invierte la curva S.
6. **Inconsistencia en `budgetTools.ts:98` (`proposal`) con partidas sin tarea en Certificación n.º 2:** si el usuario rebaja manualmente una partida no planificada de `0,5` a `0,2` y pulsa «Proponer desde avance», se respeta `0,2` (menor que `previous`); pero si la deja en `0`, la clave se borra de `certification.quantities` y «Proponer» la restaura a `0,5`.
7. **Umbral temporal sensible en `test/t238-budget-tools-test.mjs:103`:** `assert.ok(performance.now() - from < 1000)` falló una vez en esta máquina bajo carga concurrente de CPU; parece sensibilidad del test al entorno más que un bug de `costCurve`.
