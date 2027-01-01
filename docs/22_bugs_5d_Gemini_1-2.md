# 22 — Informe de errores 5D/BC3 (Áreas 1 y 2: lectura y escritura BC3)

**Autor:** Gemini  
**Fecha:** 2026-12-30  
**Rama evaluada:** `feat/bc3-5d` en `VisorGuBIMGal-5d` (solo lectura sobre código, pruebas y documentación).  
**Ámbito:** Área 1 (lectura FIEBDC-3 / BC3, juegos de caracteres, fórmulas, `~K`, porcentajes, redondeos, totales) y Área 2 (escritura BC3, exportación QTO → BC3, ida y vuelta con archivos reales, caracteres reservados, códigos largos, GUIDs y certificaciones tipo 3).

Todos los errores listados abajo se han reproducido **al menos dos veces** de forma independiente (mediante scripts dedicados y, cuando procede, en la aplicación real con Chromium/CDP y capturas de pantalla). Ninguno de los módulos afectados (`src/domain/cost/`, `src/ui/viewer/qtoBudget.ts`, `src/ui/components/cost/`) existe en `main`, por lo que **todos los errores ocurren únicamente en la rama `feat/bc3-5d`**.

---

## Resumen por gravedad

| Gravedad | Cantidad | IDs |
|---|---|---|
| **Crítica** | 2 | `B1-01`, `B1-02` |
| **Alta** | 10 | `B1-03` a `B1-12` |
| **Media** | 6 | `B1-13` a `B1-18` |
| **Baja** | 2 | `B1-19`, `B1-20` |
| **Total** | **20** | |

---

## Errores confirmados

### B1-01 — `certified()` fuerza al 100 % certificaciones parciales (y recorta sobrecertificaciones al 100 %) en mediciones pequeñas o presupuestos con `decimals.quantity = 0`
- **Gravedad:** Crítica
- **Rama:** Solo `feat/bc3-5d` (el módulo no existe en `main`).
- **Pasos para reproducir (entrada mínima):**
  - *Caso A (`decimals.quantity = 2`, valor por defecto de FIEBDC-3):*
    ```text
    ~V|x|FIEBDC-3/2024|t||ANSI|
    ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
    ~C|R##||Parcela|1000|
    ~D|R##|01#\1\1\|
    ~C|01#||Terreno|1000|
    ~D|01#|A\1\0.01\|
    ~C|A|ha|Desbroce de parcela|100000|
    ```
    Abrir en el visor → pestaña **Certificaciones** → **+ Nueva** → escribir `0,005` en «A origen» de la partida `A` (o llamar a `evaluateCertification` / `exportCertificationBc3` con `{ '01/A': 0.005 }`). Ocurre idénticamente con una partida de porcentaje `%CC` del `1 %` (`quantity = 0.01`) certificada al `0,5 %` (`0.005`).
  - *Caso B (`decimals.quantity = 0`, habitual en presupuestos en unidades enteras o pesetas):*
    Cambiar `quantity` y `lineQuantity` de `~K` a `0`, partida `A` con `quantity = 1` y precio `100000` €. Certificar `0.5` (50 %) o `1.5` (150 %).
- **Esperado:**
  - En el Caso A (`0.005 ha` a `100.000 €/ha`), la certificación al 50 % no puede redondearse al 100 % ni duplicar el importe; aritméticamente `0.005 × 100.000 = 500,00 €` (y si el redondeo a 2 decimales no permite `0.005`, debería al menos no ajustarse silenciosamente al 100 % al cruzar `0.005`, o bien avisar).
  - En el Caso B (`1 ud` a `100.000 €`), certificar `1.5` (150 % = `150.000 €`) nunca puede recortarse silenciosamente a `1` (`100.000 €`), ni certificar `0.5` (`50.000 €`) convertirse en `1` (`100.000 €`).
- **Actual:**
  - Caso A: el campo vuelve a `0,01`, el importe certificado pasa a **`1.000,00 €` (100,0 %)** (el doble) sin aviso alguno, y `exportCertificationBc3` escribe `0.01` en el `.bc3` tipo 3.
  - Caso B: tanto `0.5` como `1.5` devuelven **`1` (`100.000,00 €`)** sin aviso.
- **Evidencia:**
  - Script reproducido 2/2: `qty=0.01 (dec=2), cert=0.005 -> evaluated qty=0.01 amount=1000`; `qty=1 (dec=0), cert=0.5 -> amount=100000`; `cert=1.5 -> amount=100000`; `%CC qty=0.01 (dec=2), cert=0.005 -> amount=100` (100 % en lugar de 50 %).
  - Captura en la app real: `05-cert-snap-bug.png` (`certInputVal: '0,01'`, `Periodo: 1.000,00 €`, `A origen: 1.000,00 € (100,0 %)`).
- **Causa probable y corrección sugerida:** `src/domain/cost/certification.ts:144-147` (`certified`). La condición `Math.abs(quantity - item.quantity) <= 0.5 * 10 ** -Math.abs(decimals) * (1 + 1e-6)` pretende detectar si el usuario quiso certificar el 100 % cuando `item.quantity` tenía más decimales que `decimals.quantity`, pero se dispara para cualquier diferencia de hasta medio dígito (p. ej. `±0.5` con 0 decimales o `±0.005` con 2 decimales). Debe compararse con `roundTo(item.quantity, decimals)` solo cuando `item.quantity` realmente tiene más decimales que `decimals` y `Math.abs(quantity - roundTo(item.quantity, decimals)) <= 1e-9` (o usar una tolerancia mucho menor cuando el usuario teclea un valor distinto).

---

### B1-02 — Capítulos con código repetido y mismo resumen (o primer capítulo vacío) pierden partidas y duplican importes
- **Gravedad:** Crítica
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  - *Caso A (dos capítulos distintos con código `1#` y mismo resumen `"Albañilería"`, o ambos con resumen vacío y texto en `~T`):*
    ```text
    ~V|x|FIEBDC-3/2024|t||ANSI|
    ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
    ~C|R##||Obra|70|
    ~D|R##|1#\1\1\1#\1\1\|
    ~C|1#||Albañilería|20|
    ~D|1#|A\1\2\|
    ~M|1#\A|1\1\|2|\x\1\2\\\|
    ~C|1#||Albañilería|50|
    ~D|1#|B\1\5\|
    ~M|1#\B|2\1\|5|\y\1\5\\\|
    ~C|A|m|Tabique|10|
    ~C|B|m|Fábrica|10|
    ```
  - *Caso B (primer capítulo `1#` vacío y segundo `1#` con partidas):*
    ```text
    ~V|x|FIEBDC-3/2024|t||ANSI|
    ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
    ~C|R##||Obra|50|
    ~D|R##|1#\1\1\1#\1\1\|
    ~C|1#||Vacío|0|
    ~C|1#||Lleno|50|
    ~D|1#|B\1\5\|
    ~M|1#\B|2\1\|5|\y\1\5\\\|
    ~C|B|m|Fábrica|10|
    ```
- **Esperado:** Según la estructura del archivo y el contrato de `docs/21` §6 (capítulos repetidos), en el Caso A el primer `1#` contiene `A` (`20 €`) y el segundo `B` (`50 €`), sumando PEM = **`70,00 €`**; en el Caso B el primer `1#` está vacío (`0 €`) y el segundo contiene `B` (`50 €`), sumando PEM = **`50,00 €`**.
- **Actual:**
  - Caso A: el segundo `~D|1#|` sobrescribe al primero; la partida `A` (`Tabique`) desaparece (`orphanMeasurement`) y `B` (`Fábrica`, `50 €`) se coloca en ambos capítulos → PEM = **`100,00 €`**.
  - Caso B: ambos capítulos reciben `B` (`50 €`) → PEM = **`100,00 €`** con **0 avisos**.
- **Evidencia:**
  - Script reproducido 2/2: `Repeated chapter SAME summary -> PEM: 100 (expected 70!)`; `Repeated chapter EMPTY first -> PEM: 100 (expected 50!), warnings: []`.
  - Captura en la app real: `04-repeated-chapter-wrong-pem.png` (muestra `PEM 100,00 €` y `B Fábrica` duplicada dos veces).
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:346` (`readConcept`). Solo se crea un nuevo `Draft` (`code@2`) si `draft.children.length > 0 && draft.concept.summary !== summary`. Debería separarse siempre que el capítulo ya esté descrito y el código se use más de una vez (apoyándose en `mergeRepetitions`, que ya fusiona después los casos en los que el código solo se usa una vez).

---

### B1-03 — Ida y vuelta (`parseBc3` → `writeBc3` → `parseBc3`) altera silenciosamente la medición y el PEM cuando `factor ≠ 1` y las líneas cuadran sin redondear línea a línea
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||ANSI|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||R|1050|
  ~D|R##|1#\1\1\|
  ~C|1#||C|1050|
  ~D|1#|A\1.05\10\|
  ~C|A|m|A|100|
  ~M|1#\A|1\1\|10|\a\1\3.334\\\\\b\1\3.334\\\\\c\1\3.334\\\|
  ```
  Ejecutar `r1 = parseBc3(bytes)`, `w = writeBc3(r1.budget)`, `r2 = parseBc3(w.bytes)`, y comparar `budgetAmounts(r1.budget).pem` frente a `budgetAmounts(r2.budget).pem`. Ocurre también al exportar una certificación al 100 % con `exportCertificationBc3` y reimportarla.
- **Esperado:** Contrato de `docs/21` §8: «Leer, escribir y volver a leer da el mismo presupuesto». En `r1`, la suma exacta de líneas es `10.002`, que cuadra con `total = 10` (`quantity = roundTo(10 × 1.05, 2) = 10.50`, PEM = **`1.050,00 €`**). Al escribir y releer, debe mantenerse `10.50` y **`1.050,00 €`**.
- **Actual:** `writeBc3` calcula `3.33 + 3.33 + 3.33 = 9.99` y escribe `~D|1#|A\1.050\9.99\|` y `~M|...|9.99|...`. Al releer: `quantity = 10.49`, PEM = **`1.049,00 €`**, con **0 avisos** (`warnings: []`).
- **Evidencia:** Reproducido 2/2: `r1 qty=10.5 PEM=1050 warnings=[]` → `r2 qty=10.49 PEM=1049 warnings=[]`; en certificación al 100 %: `origQty=10.5, reImpQty=10.49, reReadPEM=1049`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Write.ts:390-399` (`measuredQuantityOf`). Recalcula la medición sin factor sumando cada línea redondeada a `lineQuantity`, ignorando que `sumOf` en el lector acepta también la suma exacta sin redondeo intermedio. Conservar `measured` en `BudgetItem` o comprobar si `roundTo(exactSum * factor, qtyDec) === item.quantity` antes de elegir entre la suma redondeada y la exacta.

---

### B1-04 — `CODIGOS_PORCENTAJE` (campo 3 de `~D`) se ignora en capítulos, aplicando el porcentaje a partidas equivocadas y perdiéndolo al guardar
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||ANSI|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||R|0|
  ~D|R##|1#\1\1\|
  ~C|1#||C|0|
  ~D|1#|A\1\10\B\1\10\%P\1\0.1\|A\1\10\%P\B\1\10\\%P\1\0.1\\|
  ~C|A|m|A|10|
  ~C|B|m|B|20|
  ~C|%P|%|Pct|0|
  ```
  Calcular `budgetAmounts(parseBc3(bytes).budget)`.
- **Esperado:** Según FIEBDC-3 (campo 3 de `~D`, `CODIGOS_PORCENTAJE`), `%P` (10 %) se aplica únicamente a las líneas que lo nombran (`A`, `100 €` → `%P = 10 €`), dando PEM = `100 + 200 + 10 =` **`310,00 €`**; además `writeBc3` debe conservar el campo 3.
- **Actual:** `%P` se aplica a `A + B` (`300 €` → `%P = 30 €`), dando PEM = **`330,00 €`** con **0 avisos**, y `writeBc3` omite el campo 3 de `~D` en capítulos.
- **Evidencia:** Reproducido 2/2: `got PEM=330, %P amt={ price: 300, amount: 30 }, warnings=[]`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:436` (`Child` no almacena `percentCodes`), `src/domain/cost/amounts.ts:201` (`sum.add(child.code, visit(child))` sin `percentCodes`) y `src/domain/cost/bc3Write.ts:421-432`. Añadir `percentCodes?: string[]` a `Child` y `BudgetItem`, pasarlo a `RunningSum.add` en capítulos y emitir el campo 3 de `~D` cuando algún hijo lo tenga.

---

### B1-05 — La continuación `~N` de una medición `~M` con fórmula (tipo `3`) pierde la fórmula heredada
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||ANSI|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||R|0|
  ~D|R##|1#\1\1\|
  ~C|1#||C|0|
  ~D|1#|A\1\20\|
  ~C|A|m2|A|10|
  ~M|1#\A|1\1\|6|3\a*b\2\3\\\|
  ~N|1#\A|1\1\|14|3\\2\7\\\|
  ```
- **Esperado:** En FIEBDC-3, `~N` continúa las líneas de medición de `~M` y una línea tipo `3` con comentario vacío hereda la fórmula anterior (`a*b`). La segunda línea debe evaluar `2 × 7 = 14`, total `20`, PEM = **`200,00 €`**, sin avisos.
- **Actual:** La segunda línea obtiene `formula: ""`, dispara `badFormula`, `quantityMismatch` y `yieldMismatch`, y reduce la medición a **`6`** (PEM = **`60,00 €`**).
- **Evidencia:** Reproducido 2/2: `qty: 6 (expected 20!), PEM: 60, warnings: badFormula, quantityMismatch, yieldMismatch`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:448-488` (`readMeasurement`). La variable local `let formula = ''` se reinicia en cada llamada. Cuando `add === true` y existe `known`, inicializar `formula` con la última fórmula de `known.lines` antes de recorrer `list`.

---

### B1-06 — Un registro `~M` que solo contiene líneas de subtotal (tipo `1` o `2`) con cifras en dimensiones anula la medición a `0`
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||ANSI|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||R|0|
  ~D|R##|A\1\10\|
  ~C|A|m|Item|5|
  ~M|R##\A|1\|10|1\Subtotal parcial\10\\\\|
  ```
- **Esperado:** Las líneas de tipo `1` (subtotal parcial) y `2` (subtotal acumulado) no aportan medición (`lineValue = 0`); al no existir líneas normales ni fórmulas, debe conservarse `m.total = 10` (PEM = **`50,00 €`**), igual que cuando las líneas son solo texto.
- **Actual:** La medición se sobrescribe a **`0`** (PEM = **`0,00 €`**), con avisos `quantityMismatch` (`10 / 0`) y `yieldMismatch`.
- **Evidencia:** Reproducido 2/2: `qty: 0, PEM: 0, warnings: quantityMismatch (A: 10 / 0), yieldMismatch`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:736` (`quantityOf`). La comprobación `m.lines.some((l) => l.kind === 'formula' || l.dims.some((d) => d !== null))` no excluye `partial` ni `cumulative`. Cambiarla a `m.lines.some((l) => l.kind === 'formula' || (l.kind === 'normal' && l.dims.some((d) => d !== null)))`.

---

### B1-07 — Archivos CP850 válidos en mayúsculas (incluyendo los exportados por VisorGuBIMGal con `charset: '850'`) se detectan como ANSI y corrompen texto y unidades
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  Crear un presupuesto con texto en mayúsculas habituales de obra y unidad `m³` (`PRESUPUESTO DE HORMIGÓN`, `CIMENTACIÓN Y EXCAVACIÓN`, `HORMIGÓN EN MÚROS DE CONTENCIÓN Y CIMENTACIÓN`, unidad `m³`), exportarlo con `writeBc3(budget, { charset: '850' })` (que declara `|850|` en `~V`), y volver a abrirlo con `parseBc3(bytes)` o en el panel **Presupuesto**.
- **Esperado:** `decodeBc3` respeta el juego de caracteres `850` (sin aviso de corrección), y la ida y vuelta conserva exactamente el texto y la unidad `m³`.
- **Actual:** `parseBc3` decide `charset: 'ANSI'`, emite aviso `charset (850 / ANSI)` y corrompe el texto a **`CIMENTACIàN Y EXCAVACIàN`**, **`HORMIGàN EN MéROS DE CONTENCIàN Y CIMENTACIàN`** y unidad **`mü`**.
- **Evidencia:**
  - Reproducido 2/2 por script: `charset: 'ANSI'`, `summary: "HORMIGàN EN MéROS DE CONTENCIàN Y CIMENTACIàN"`, `unit: "mü"`.
  - Captura en la app real: `02-cp850-mojibake.png`.
- **Causa probable y corrección sugerida:** `src/domain/cost/charset.ts:62-75` (`DOS_LETTERS`, `ANSI_LETTERS`, `checkedCharset`). En CP850 los bytes `0xE0` (`Ó`), `0xE9` (`Ú`) y `0xFC` (`³`) se clasifican como `ANSI_LETTERS` (`à`, `é`, `ü`), mientras que `DOS_LETTERS` omite las mayúsculas CP850 `Á` (`0xB5`), `Í` (`0xD6`), `Ó`, `Ú` y `³`. Excluir los bytes ambiguos de `ANSI_LETTERS` al puntuar contra un archivo que declara `850`, o comprobar secuencias de contexto (mayúscula tras mayúscula, `m` + `0xFC`) antes de contradecir la cabecera.

---

### B1-08 — `undoDoubleEncoding` corrompe texto UTF-8 válido de construcción (`Ø½"`, `Ø¾"`, `Ø¼"`, `×²`) en caracteres árabes y hebreos
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||UTF-8|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||INSTALACIONES|150|
  ~D|R##|01#\1\1\|
  ~C|01#||FONTANERÍA|150|
  ~D|01#|A\1\1\B\1\1\|
  ~C|A|u|VÁLVULA Ø¾" Y Ø¼"|100|
  ~C|B|u|CODO Ø½"|50|
  ```
  Guardar en UTF-8 y abrir con `parseBc3` o en la aplicación. (Lo mismo ocurre con `PERFIL ×²`.)
- **Esperado:** Texto UTF-8 intacto: `VÁLVULA Ø¾" Y Ø¼"`, `CODO Ø½"`, `PERFIL ×²`.
- **Actual:** `VÁLVULA ؾ" Y ؼ"`, `CODO ؽ"` (caracteres árabes U+063E, U+063C, U+063D) y `PERFIL ײ` (hebreo U+05F2).
- **Evidencia:**
  - Reproducido 2/2 por script: `"VÁLVULA Ø¾\" Y Ø¼\"" -> "VÁLVULA ؾ\" Y ؼ\""`; `"CODO Ø½\"" -> "CODO ؽ\""`; `"PERFIL ×²" -> "PERFIL ײ"`.
  - Captura en la app real: `03-utf8-arabic-corruption.png`.
- **Causa probable y corrección sugerida:** `src/domain/cost/charset.ts:47-59` (`undoDoubleEncoding`). Reinterpreta cualquier secuencia no ASCII cuyos bytes en Windows-1252 formen UTF-8 válido (`Ø`=0xD8 + `½`=0xBD → U+063D), sin comprobar que el resultado sea texto latino/puntuación propio de doble codificación (`Ã`/`Â`/`â`). Restringir `undoDoubleEncoding` a cadenas cuyos caracteres decodificados estén en bloques latinos/puntuación esperados (p. ej. U+0080–U+024F, `€`, guiones/comillas tipográficas) y que contengan secuencias típicas de UTF-8 mal leído (`Ã`, `Â`, `â`).

---

### B1-09 — Registro `~K` (campo 3) con 12 valores numéricos y sin divisa desplaza todos los decimales desde `factor` en adelante
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||ANSI|
  ~K||0|3\2\4\5\6\7\8\1\9\4\5\3||
  ~C|R##||Obra|0|
  ```
  Comparar `parseBc3(bytes).budget.decimals` con el mismo archivo añadiendo `\EUR` al final del campo 3.
- **Esperado:** Como en el caso con `\EUR` (y en `t226`), al omitirse las dos posiciones vacías suprimidas deben leerse los 12 valores en orden: `factor=4, yield=5, itemPrice=6, breakdownAmount=7, simplePrice=8, units=1, dimensions=9, quantity=4, lineQuantity=5, auxiliaryPrice=3`.
- **Actual:** Se eliminan los índices 2 y 5, desplazando todos los decimales: `factor=5, yield=6, itemPrice=8, breakdownAmount=1, simplePrice=9, units=4, dimensions=5, quantity=3, lineQuantity=2, auxiliaryPrice=2`.
- **Evidencia:** Reproducido 2/2: `12 values no currency` devuelve `{factor:5, yield:6, itemPrice:8, ..., quantity:3, lineQuantity:2, auxiliaryPrice:2}` frente a `{factor:4, yield:5, itemPrice:6, ..., quantity:4, lineQuantity:5, auxiliaryPrice:3}` con `EUR`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:302` (`readCoefficients`). Usa `full.at === 12` (índice de la divisa), que es `-1` cuando no hay divisa. Comprobar la longitud efectiva de los valores numéricos (descontando la celda vacía final de `\`) en vez de `full.at === 12`.

---

### B1-10 — Partida repetida en el mismo capítulo con `POSICION` vacía en `~M` sobrescribe la primera medición y deja ambas partidas sin líneas ni GUIDs
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||ANSI|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||R|0|
  ~D|R##|1#\1\1\|
  ~C|1#||C|0|
  ~D|1#|A\1\2\A\1\3\|
  ~C|A|m|A|10|
  ~M|1#\A||2|\First\1\2\\\|
  ~M|1#\A||3|\Second\1\3\\\|
  ```
- **Esperado:** Ambas ocurrencias de `A` (`1/A` y `1/A#2`) deben recibir en orden sus respectivas líneas de medición (y sus GUIDs si los llevan), sin perder la primera medición.
- **Actual:** `1/A` y `1/A#2` quedan ambos con **`lines: []`** (se pierden todas las líneas y GUIDs) y se emite `orphanMeasurement` sobre `A`.
- **Evidencia:** Reproducido 2/2: `qtys: [['1/A', 2, []], ['1/A#2', 3, []]], warnings: orphanMeasurement`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:479-486` (`readMeasurement`, donde `positions` vacío `[]` hace que `set.at([])` sobrescriba la medición anterior) y `src/domain/cost/bc3Read.ts:142-149` (`MeasurementSet.take`, donde `if (repeated) return undefined` impide tomar las mediciones sin posición en orden). Cuando `positions.length === 0`, añadir siempre la medición a `set` sin sobrescribir y permitir a `take` consumir mediciones sin posición en orden secuencial.

---

### B1-11 — Un recurso auxiliar con `%` en su código y descomposición propia (sin precio escrito) se valora a `0 €`
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||ANSI|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||R|0|
  ~D|R##|A\1\1\|
  ~C|A|m|A|0|
  ~D|A|M%1\1\2\|
  ~C|M%1|kg|Mortero 10% cemento|0|
  ~D|M%1|CEM\1\1\|
  ~C|CEM|kg|Cemento|5|
  ```
- **Esperado:** Según `docs/21` §6 y §12 (corrección de B6 sobre `%` en recursos normales), `M%1` tiene unidad real (`kg`), no tiene ninguna línea previa a la que aplicarse y su descomposición vale `5 €/kg`, por lo que `A` debe valer `2 × 5 =` **`10,00 €`**.
- **Actual:** `budgetAmounts` devuelve PEM = **`0,00 €`** sin ningún aviso.
- **Evidencia:** Reproducido 2/2: `Aux resource M%1 with breakdown (written=0, breakdown=5, expected 10): got PEM=0`.
- **Causa probable y corrección sugerida:** `src/domain/cost/amounts.ts:143` (`!isPercentCode(l.code)` impide empujar `M%1` en `fromBreakdown`) y `src/domain/cost/amounts.ts:67-71` (`hasOwnPrice` solo mira `concept?.prices[0] !== 0` e ignora `concept.breakdown.length > 0`). Incluir en `hasOwnPrice` la existencia de descomposición propia y calcularla en `fromBreakdown` cuando el concepto tenga unidad real no porcentual y `breakdown.length > 0`.

---

### B1-12 — La exportación QTO → BC3 escribe elementos con medición positiva `< 0,0005` como `0` (y partidas enteras con cantidad `0`) sin aviso ni exclusión
- **Gravedad:** Alta
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  Llamar a `exportQtoToBc3` con 100 filas `QtoElementRow` (p. ej. placas, herrajes o anclajes) con `qaStatus: 'ok'` y `volume: 0.0004` m³ (suma real `0,040 m³`), `groupBy: 'storey'`, `measure: 'volume'`.
- **Esperado:** Contrato de `src/ui/viewer/qtoBudget.ts:24` (*«never silently written as 0»*) y `docs/21` §4: un elemento con medición positiva no debe convertirse silenciosamente en `0`; o bien se conserva la precisión necesaria en la dimensión para sumar `0,040 m³`, o bien se excluye/avisa explícitamente.
- **Actual:** `preview.includedCount = 100`, `preview.excluded.length = 0`, cada línea se escribe con `dims: [1, 0, null, null]`, la partida exportada tiene **`quantity = 0`** y `written.warnings = []`.
- **Evidencia:** Reproducido 2/2: `100 plates of 0.0004 m³ (true sum 0.04 m³) -> included: 100, excluded: 0, exported qty: 0, re-read qty: 0, warnings: []`.
- **Causa probable y corrección sugerida:** `src/ui/viewer/qtoBudget.ts:520-523` (`buildBudgetFromQto`). `measureRowFor` acepta `value > 0`, pero luego `roundTo(measured.value, 3)` redondea `0.0004` a `0` sin comprobar el resultado. Si `roundTo(measured.value, 3) === 0`, conservar la precisión real del valor (o aumentar `dimensions` en `EXPORT_DECIMALS` / excluirlo con un motivo dedicado si está por debajo de la precisión de exportación).

---

### B1-13 — Presupuestos sin campo 7 en `~V` ni registros `~M` cuyas partidas tienen todas medición `1` se clasifican como banco de precios y ocultan el PEM y los importes
- **Gravedad:** Media
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2002|t||ANSI|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||Obra|150|
  ~D|R##|01#\1\1\|
  ~C|01#||Cap|150|
  ~D|01#|A\1\1\B\1\1\|
  ~C|A|u|Alzado 1|100|
  ~C|B|u|Alzado 2|50|
  ```
  Abrir el archivo en el visor (o inspeccionar `parseBc3(bytes).budget.kind`).
- **Esperado:** Un presupuesto FIEBDC-3/95 o 3/2002 (donde el campo 7 de `~V` no existía o va vacío) que incluye precios totales en capítulos y raíz (`~C|R##||Obra|150|`, `~C|01#||Cap|150|`) es un presupuesto (`kind: 'budget'`), aunque todas sus partidas sean alzadas o de `1 ud` sin hojas `~M`. Debe mostrar PEM (`150,00 €`), mediciones e importes.
- **Actual:** Se clasifica como `kind: 'priceBank'`. La interfaz muestra *«Es un banco de precios: tiene precios, pero no mediciones ni total»* y oculta toda la barra PEM/PEC/IVA y las columnas Medición, Importe y % PEM.
- **Evidencia:**
  - Reproducido 2/2 por script: `budget.kind === 'priceBank'` pese a `root.prices = [150]` y `budgetAmounts.pem === 150`.
  - Captura en la app real: `03-utf8-arabic-corruption.png`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:209` y `493-495` (`hasQuantities`). Solo comprueba `this.measurements.size > 0 || hasQuantities(root)`, sin comprobar si la raíz o los capítulos traen importe escrito (`prices[0] !== 0`). Considerarlo `'budget'` también cuando la raíz o algún capítulo tiene importe distinto de 0.

---

### B1-14 — Un banco de precios o actualización (`~V` tipo 1 o 4) con conceptos sueltos sin capítulos se abre vacío (0 filas), y un ciclo de capítulos en raíz sin `##` no avisa `cycle`
- **Gravedad:** Media
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  - *Caso A (banco de precios sin capítulos):*
    ```text
    ~V|x|FIEBDC-3/2024|t||ANSI||1||||
    ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
    ~C|P01|m3|Hormigón HA-25|95.50|
    ~C|P02|kg|Acero B500S|1.85|
    ```
  - *Caso B (ciclo en raíz sin `##`):*
    `~C|A#||Cap A|0|~D|A#|B#\1\1\|~C|B#||Cap B|0|~D|B#|A#\1\1\|`
- **Esperado:** En el Caso A, los conceptos sueltos (`P01`, `P02`) deben colgar de la raíz sintética para mostrarse en la tabla (el visor soporta `priceBank`). En el Caso B, debe emitirse aviso `cycle`.
- **Actual:** En ambos casos `budget.root.children` queda vacío (`[]`). En el Caso A, la UI muestra *«Ninguna partida coincide»* (0 filas) pese a haberse leído los conceptos; en el Caso B solo se emite `noRoot` con muestra vacía y ningún aviso `cycle`.
- **Evidencia:**
  - Reproducido 2/2 por script: `Standalone concepts -> root.children: 0, concepts: ['P01', 'P02', '']`; `Top-level cycle without ## -> root.children: 0, warnings: noRoot`.
  - Captura en la app real: `06-pricebank-empty.png`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:624-644` (`buildRoot`). `tops` exige `d.concept.chapter`, descartando todos los conceptos sueltos cuando no hay capítulos y todos los capítulos cuando forman un ciclo cerrado. Si `tops` está vacío y hay borradores no medidos, colgar los conceptos que no están contenidos en ningún otro (y si tampoco hay ninguno, iniciar el recorrido por los capítulos restantes para detectar y cortar el ciclo).

---

### B1-15 — Eliminar un concepto mediante `~B|CODE||` no borra las referencias ni mediciones hechas por sus sinónimos
- **Gravedad:** Media
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  ```text
  ~V|x|FIEBDC-3/2024|t||ANSI|
  ~K||0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
  ~C|R##||R|0|
  ~D|R##|1#\1\1\|
  ~C|1#||C|0|
  ~D|1#|SYN\1\5\|
  ~C|A\SYN|m|Item|10|
  ~M|1#\SYN|1\1\|5|\x\1\5\\\|
  ~B|A||
  ```
- **Esperado:** Al borrar el concepto `A` (con sinónimo `SYN`) mediante `~B|A||`, deben eliminarse tanto sus datos como sus referencias en `~D` y sus mediciones `~M` bajo cualquiera de sus códigos sinónimos.
- **Actual:** `SYN` permanece en `1#` como partida fantasma sin concepto (`missingConcept`, cantidad `5`).
- **Evidencia:** Reproducido 2/2: `children: [['SYN', 5]], warnings: missingConcept (SYN)`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:386-391` (`readRename`). Solo compara `line.code !== from` y `m.child === from`, sin incluir el conjunto de sinónimos eliminados de `this.keys`. Recoger todos los códigos asociados a `keys` en un `Set<string>` antes de borrarlos de `this.keys`, y filtrar `measurements`, `children` y `breakdown` contra ese conjunto.

---

### B1-16 — Fórmulas de medición (`~M` tipo `3`): asociatividad de `^` incorrecta y rechazo de exponentes con `+` unario y notación científica
- **Gravedad:** Media
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  Evaluar con `evaluateFormula` (o en una línea `~M` tipo `3`):
  - `2^3^2`
  - `2^+3`
  - `1e-3*1000`
- **Esperado:** En notación matemática estándar, `2^3^2 = 2^(3^2) = 512`, `2^+3 = 8` y `1e-3*1000 = 1`.
- **Actual:** `2^3^2` devuelve `64`, `2^+3` devuelve `null` (`badFormula`) y `1e-3*1000` devuelve `null` (`badFormula`), anulando la línea a `0`.
- **Evidencia:** Reproducido 2/2: `evaluateFormula('2^3^2') === 64`, `evaluateFormula('2^+3') === null`, `evaluateFormula('1e-3*1000') === null`.
- **Causa probable y corrección sugerida:** `src/domain/cost/measurement.ts:27` (la expresión regular de tokens no contempla `[eE][-+]?\d+`) y `src/domain/cost/measurement.ts:48-51` (`power()` usa un bucle `while` izquierdo y solo admite `take('-')` en el exponente en lugar de llamar recursivamente a `signed()`). Hacer `power()` recursivo por la derecha delegando el exponente en `signed()` y añadir notación científica al patrón numérico del tokenizador.

---

### B1-17 — Un segundo registro `~K` sin campo de porcentajes borra `rates` a `0`, y un decimal no entero en `~K` corrompe todos los importes
- **Gravedad:** Media
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  - *Caso A (dos registros `~K`):*
    ```text
    ~V|x|3|t||ANSI|
    ~K||4.5\13\6\0\21||
    ~K|||3\2\\3\3\\2\2\2\2\2\3\3\2\EUR\|
    ~C|R##||O|0|
    ```
  - *Caso B (decimal no entero en `~K` malformado):*
    ```text
    ~V|x|3|t||ANSI|
    ~K||0|3\2.5\\3\3\\2\2\2\2\2\2\2\2\EUR\|
    ~C|R##||O|0|
    ~D|R##|A\1\1\|
    ~C|A|m|A|10|
    ```
- **Esperado:** En el Caso A, un campo 2 vacío en un segundo `~K` no debe sobrescribir los porcentajes ya leídos (CI, GG, BI, baja, IVA) con `0`. En el Caso B, un decimal no entero debe rechazarse (`badNumber`) o truncarse a entero para que `roundTo(10, ...)` siga dando `10`.
- **Actual:** En el Caso A, todos los porcentajes pasan a `0` (`vat: 0`). En el Caso B, `1 × 10` produce **`9.999121961452415`** sin ningún aviso.
- **Evidencia:** Reproducido 2/2: Caso A `rates.vat === 0`; Caso B `pem === 9.999121961452415`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Read.ts:281-284` (`readCoefficients` asigna `this.rates` incluso si `isBlank(f[2])`) y `src/domain/cost/measurement.ts:5` (`roundTo` calcula `10 ** Math.abs(decimals)` sin `Math.trunc`). Solo actualizar `this.rates` si `!isBlank(f[2])`, y truncar/validar como enteros los decimales de `~K` y de `roundTo`.

---

### B1-18 — Colisión silenciosa de códigos al sanitizar caracteres reservados en `writeBc3`, y descarte de `warnings` (y juego de caracteres en certificaciones) en la UI de exportación
- **Gravedad:** Media
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  - *Parte A (colisión de códigos):* presupuesto con dos partidas `A|B` (`10 €`) y `A/B` (`20 €`), PEM = `30 €`. Ejecutar `parseBc3(writeBc3(budget).bytes)`.
  - *Parte B (UI de exportación):* en `Bc3ExportDialog.tsx:125-141`, `written.warnings` (`charset`, `sanitizedText`, `longCode`) nunca se muestra ni se pasa a `onExport`. En `CertificationPanel.tsx:90-95`, `exportCertificationBc3` se llama sin `charset` (siempre exporta en `ANSI`, incluso si el presupuesto abierto es `UTF-8` con caracteres fuera de ANSI como `Ω`, que pasan a `?` sin aviso al usuario).
- **Esperado:** La escritura no debe fusionar silenciosamente dos conceptos distintos alterando el PEM, y la interfaz debe informar al usuario cuando la exportación sustituya caracteres por `?` o caracteres reservados, conservando además el juego de caracteres del presupuesto en certificaciones.
- **Actual:** En Parte A el PEM cambia de **`30 €`** a **`40 €`** (ambas partidas heredan `20 €` al colisionar en `A/B`). En Parte B, `Resistencia 10 Ω` en un presupuesto UTF-8 se exporta en certificación como `Resistencia 10 ?` y el usuario no recibe aviso alguno.
- **Evidencia:** Reproducido 2/2: `orig PEM: 30 -> re-read PEM: 40`; `exportCertificationBc3` por defecto devuelve `warnings: [{ kind: 'charset', ... }]` y relectura `"Resistencia 10 ?"`, descartado en `CertificationPanel.tsx:90-95` y `Bc3ExportDialog.tsx:125-141`.
- **Causa probable y corrección sugerida:** `src/domain/cost/bc3Write.ts:224-246`, `src/ui/components/cost/Bc3ExportDialog.tsx:125-141` y `src/ui/components/cost/CertificationPanel.tsx:90-95`. Detectar y desambiguar (o avisar específicamente) colisiones tras `sanitize` en códigos de `Writer`, pasar el `charset` del presupuesto abierto en `CertificationPanel` y mostrar un aviso en la barra de estado cuando `written.warnings.length > 0`.

---

### B1-19 — `buildBudgetFromQto` permite que `rootCode` colisione con el código de capítulo `'01'`, generando un `.bc3` cíclico que se relee con 0 partidas
- **Gravedad:** Baja (la UI no expone `rootCode` y usa `'OBRA'`; solo afecta a llamadas programáticas).
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  Llamar a `exportQtoToBc3([row], { groupBy: 'storey', measure: 'volume', rootCode: '01', date: '30122026' })` y releer `written.bytes` con `parseBc3`.
- **Esperado:** `buildBudgetFromQto` debe garantizar que el código raíz no coincide con ningún código de capítulo (`'01'`, `'02'`, …) ni de partida.
- **Actual:** `concepts['01']` se sobrescribe con la raíz; el `.bc3` emitido contiene `~D|01##|01#\1\1\|` y al releer devuelve **`0` hijos** con avisos `cycle` y `orphanMeasurement`.
- **Evidencia:** Reproducido 2/2: `written items: 1 -> re-read children: 0, warnings: cycle, orphanMeasurement`.
- **Causa probable y corrección sugerida:** `src/ui/viewer/qtoBudget.ts:461,608`. Si `Object.hasOwn(concepts, rootCodeClean)`, añadir un prefijo/sufijo libre (p. ej. `OBRA`) antes de registrar el concepto raíz.

---

### B1-20 — Un archivo UTF-8 con acentos que declara explícitamente `UTF-8` en `~V` siempre muestra el aviso confuso `"UTF-8 / UTF-8"`
- **Gravedad:** Baja
- **Rama:** Solo `feat/bc3-5d`.
- **Pasos para reproducir (entrada mínima):**
  Exportar cualquier presupuesto con caracteres no ASCII en `UTF-8` (`writeBc3(budget, { charset: 'UTF-8' })`, o desde el diálogo BC3 de QTO eligiendo UTF-8) y volver a abrirlo con `parseBc3`.
- **Esperado:** Si se desea advertir que UTF-8 está fuera de FIEBDC-3, el texto del aviso no debería presentar `"UTF-8 / UTF-8"` (que sugiere una discrepancia entre lo declarado y lo detectado).
- **Actual:** Se emite `warnings: [{ kind: 'charset', count: 1, samples: [{ record: 1, about: 'UTF-8 / UTF-8' }] }]`.
- **Evidencia:** Reproducido 2/2 (y observable también en la ida y vuelta en UTF-8 de `corsam.bc3` y en `t230`).
- **Causa probable y corrección sugerida:** `src/domain/cost/charset.ts:91-93` (`decodeBc3` fija siempre `corrected: true` en UTF-8 aunque `declared === 'UTF-8'`). Usar `corrected: declared !== 'UTF-8' || fixed !== utf8` (o un aviso específico si se quiere señalar UTF-8 no estándar sin imprimir `UTF-8 / UTF-8`).

---

## Lo que se probó y resultó correcto

- **Tipos y pruebas existentes:** `tsc --noEmit` sin errores; todas las pruebas unitarias del área (`t225`, `t226`, `t227`, `t228`, `t229`, `t230`, `t236`, `t238`) pasan.
- **Tablas MS-DOS (`CP850` y `CP437`):** comprobados los 128 bytes altos (`0x80`–`0xFF`) de `charset.ts` uno a uno contra las tablas Unicode oficiales de IBM CP850 y CP437: 128/128 exactos en ambas.
- **Redondeo aritmético (`roundTo`):** auditados 60.000+ valores decimales `.xx5` / `.xxx5` positivos y negativos y grandes magnitudes hasta `10¹² + 0,005` contra aritmética decimal exacta: 0 fallos (salvo el caso de decimales no enteros en `B1-17`).
- **Archivos reales (`test/models/bc3/*.bc3`, 8 archivos):**
  - Lectura, importes y comparación independiente contra los totales escritos de `brises`, `corsam`, `first`, `fjht018`, `guadix`, `murcia5`, `planta` y `vua1`: coherentes con las explicaciones de `docs/21` §8 (en `guadix`, la diferencia de −925,02 ptas respecto al total declarado se debe a que el archivo carece de `~K` y sus precios tienen hasta 10 decimales que `amounts.ts` redondea a `itemPrice = 2`; sin ese redondeo la suma difiere solo en 41,41 ptas).
  - Ida y vuelta completa (`parseBc3` → `writeBc3` → `parseBc3`) y doble escritura byte a byte idéntica en los 8 archivos reales: cantidades, precios, PEM, PEC, IVA, líneas, GUIDs y `rawRecords` coinciden (con sanitización esperada en 1 unidad `\L` de `guadix` y 1 salto de línea en resumen de `planta`).
  - Certificación parcial al 37 % (`exportCertificationBc3` → `parseBc3` → `budgetAmounts` → `importCertificationBc3`) en los 8 archivos reales: PEM exacto y 0 partidas sin emparejar en los 8.
- **Exportación QTO → BC3 en modelos IFC reales y de ejemplo:** matriz completa de **120 combinaciones** (5 agrupaciones × 6 medidas × 4 juegos de caracteres) ejecutada con el núcleo WASM sobre `building-5d.ifc` (36 elem.), `first.ifc` (96 elem.) y el puente real en `test/models/bridges/` (492 elem.): 0 anomalías, 0 discrepancias de cantidades ni GUIDs en relectura. Agrupación `pkBin` probada también con PKs negativos y `Sin PK`.
- **Resistencia a entradas malformadas y tamaño grande:** archivos vacíos, solo BOM, solo espacios, UTF-16LE (`NotBc3Error`), bytes NUL, `NaN`/`Infinity`/`1e309`, decimales `±999999` en `~K`, 10.000 precios vacíos, `1000^1000` en fórmula, factor/rendimiento `0` y presupuestos de **60.000 partidas** (~2,25 MB: lectura ~2,5 s, importes ~0,56 s, escritura ~1,4 s) sin cuelgues ni desbordamiento de pila.
- **Casos de FIEBDC-3 verificados correctamente:** `~B` renombrando conceptos y capítulos tras `~M`; factores negativos (`-1 × 5 = -5`); decimales negativos en `~K` (`-2`, `-3`); `~M` solo comentario con total; fórmulas con `#GUID` heredadas entre líneas del mismo `~M`; `kind: 'priceUpdate'`; códigos >20 caracteres con aviso `longCode`.
- **UI real (Chromium/CDP):** diálogo de exportación BC3 desde QTO (`01-qto-export-dialog.png`), visualización de `corsam.bc3` con aviso de discrepancia PEM/declarado (`07-corsam-real.png`), sin errores de consola ni excepciones JS.

---

## Lo que no se probó

- Apertura de los archivos `.bc3` exportados (QTO, ida y vuelta y certificaciones tipo 3) en otros programas de presupuestos, ya señalado como limitación conocida en `docs/21` §10.
- Uso del ejecutable de escritorio (`VisorGuBIMGal.exe`) para los diálogos nativos de guardado de `.bc3` (solo se probó la aplicación web en Chromium/CDP y el núcleo WASM por Node).
- Archivos reales en `CP437` (ninguno de los 8 archivos de `test/models/bc3/` está en 437; solo se probó con archivos sintéticos y reescritura).
- Registros `~X` con códigos nuevos de los «Acuerdos adicionales» (conocido: se conservan sin interpretar).

---

## Sospechas y observaciones no confirmadas como error

1. **`~N` con `MEDICION_TOTAL` repetido (`src/domain/cost/bc3Read.ts:482`):** `known.total = (known.total ?? 0) + read.total` suma el total de `~N` al de `~M`. Si un programa repite el total completo de la partida en cada `~N` en lugar de poner solo el subtotal de ese bloque (o dejarlo vacío), provocará un falso `quantityMismatch`. No se dispone de un archivo real de otros programas de presupuestos con `~N` para confirmar cuál de las dos convenciones usan en la práctica.
2. **Campo 1 de `~K` en FIEBDC-3/95 (`src/domain/cost/bc3Read.ts:320`):** se ignora `DP` (posición 5) y se usa `DC` (posición 6) para `simplePrice`, `itemPrice` y `auxiliaryPrice`. Si un archivo antiguo especifica `DP ≠ DC`, los precios simples no usarán `DP`; ninguno de los archivos reales disponibles tiene `DP ≠ DC`.
3. **Tolerancia de `agrees` en presupuestos grandes (`src/domain/cost/amounts.ts:234`):** `Math.max(0.01 * count, Math.abs(stated) * 1e-5)` permite hasta `0,01 €` por cada elemento (p. ej. `100 €` en un presupuesto de 10.000 partidas) marcando igualmente `agrees: true` sin mostrar el aviso de discrepancia.
4. **Cobertura parcial en `test/t228-bc3-write-test.mjs:420-435`:** la prueba de ida y vuelta sobre los archivos reales de `test/models/bc3/` solo comprueba `id`, `quantity`, `guids` y `rawRecords.length`, pero no verifica `budgetAmounts` (PEM/PEC/IVA/precios) ni los conceptos ni la relectura sin pasar `first.charset` explícito (lo cual habría ocultado `B1-07` si algún archivo real hubiera sido CP850 en mayúsculas).
5. **Detalle menor de interfaz en `Bc3ExportDialog` (`01-qto-export-dialog.png`):** en la rejilla de 4 columnas, las etiquetas largas de los desplegables *Medición* y *Juego de caracteres* se recortan ligeramente (*«Automática por clase IF»*, *«ANSI (Windows-1252, r»*) y no se incluye la opción `437` en el selector.
