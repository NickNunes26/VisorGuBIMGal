Estado: CRUZADO
# 26 — Ronda 1, chat B
Rama `gemini/bc3-5d`, commit de partida `95592c4`, fecha 2027-01-01.
Cómo se probó:
- Revisión completa del código de las 7 áreas de Ronda 1 y comprobación de invariantes con cuentas a mano (Node + `scripts/lib/ts-resolve.mjs`, scripts reproducibles ejecutados 2 de 2 veces desde cero).
- Método 4 (cruce entre salidas): comparación directa entre dominio (`budgetAmounts`, `certificationSummary`), ida y vuelta BC3 (`exportBudgetBc3` → `parseBc3`), informe PDF (`buildBudgetReportModel` + `renderBudgetPdf`) y Excel (`buildBudgetWorkbook`) sobre presupuesto con GG 13 %, BI 6 %, baja 7,5 %, IVA 21 %, IVA 10 % e IVA 0 % y certificación parcial.
- Método 5 (pruebas aleatorias con semilla):
  - `FUZZ-ACCOUNTING` (semilla `20270101`, 200 casos aleatorios de facturas emitidas/recibidas, abonos, retenciones, cobros/pagos y tipos de IVA): 0 fallos, todos los asientos cuadran (`debe === haber`).
  - `FUZZ-AMOUNTS` (semilla `20270102`, 300 ediciones aleatorias de precios/cantidades/capítulos): 0 fallos, `amountsAfter === budgetAmounts` y suma de capítulos === PEM.
  - `FUZZ-CASHFLOW` (semilla `20270103`, 150 casos aleatorios de contratos, certificaciones, facturas y fechas): 0 fallos en coherencia de saldos acumulados.
- Métodos 6 y 7 (navegador real): Chrome vía CDP en modo `gpu` (`1400×900`, puerto `5191`, CDP `9955`/`9956`), idiomas `es`, `gl` y `en`, recarga completa de página y verificación visual de capturas (`R1-B01`, `R1-B08`, certificación con `0.125` y `1.250` en `es`/`gl`/`en` + recarga idéntica, 0 errores de consola salvo la excepción reproducida de `R1-B08`).

## Resumen
- Críticos: 6 (`R1-B01`, `R1-B02`, `R1-B03`, `R1-B04`, `R1-B05`, `R1-B06`)
- Altos: 3 (`R1-B07`, `R1-B08`, `R1-B09`)
- Medios: 5 (`R1-B10`, `R1-B11`, `R1-B12`, `R1-B13`, `R1-B14`)
- Bajos: 1 (`R1-B15`)
- Total confirmados: 15 (todos reproducidos 2 de 2 desde cero; todos en archivos propiedad de A).

## Lista de comprobación
- **Líneas de medición, fórmulas, decimales por campo, redondeo por nivel, porcentajes en descomposición** (`measurement.ts`, `amounts.ts`, `budgetDecimals.ts`, `editBudget.ts`): **probada** (cuentas a mano, valores límite, fuzzer `FUZZ-AMOUNTS` 300 pasos, navegador real para `R1-B01`; detectados `R1-B01`, `R1-B14`).
- **Gastos generales, beneficio industrial, baja, IVA y ajustes masivos de precios** (`amounts.ts`, `adjustBudget.ts`, `priceSets.ts`, `EditDialogs.tsx`): **probada** (cuentas a mano, baja 100 %, cruce Dominio/BC3/PDF/Excel exacto al céntimo, navegador real para `R1-B08`; detectado `R1-B08`).
- **Certificaciones: a origen y del periodo, cerradas, precios que cambian después, cantidades por encima de lo medido** (`certification.ts`, `certifiedLines.ts`, `costForecast.ts`, `CertificationPanel.tsx`): **probada** (cuentas a mano, partidas borradas tras cierre, cambios de precio tras cierre, entrada `0.125` y `1.250` en `es`/`gl`/`en` y recarga en navegador real; detectado `R1-B04`).
- **Costes, márgenes, previsión final y órdenes de cambio** (`itemCosts.ts`, `costForecast.ts`, `changeOrders.ts`): **probada** (cuentas a mano, costes con descomposición/porcentaje, márgenes y órdenes aplicadas; detectados `R1-B04`, `R1-B15`).
- **Contratos, pedidos, albaranes, facturas, retenciones, abonos y pagos** (`purchases.ts`, `contracts.ts`, `invoices.ts`): **probada** (cuentas a mano, facturas vinculadas y sin vincular a albaranes, abonos, retenciones, materiales auxiliares descompuestos; detectados `R1-B09`, `R1-B12`).
- **Revisión de precios: fórmulas oficiales, índices, fechas, año de carencia y 20 %, revisiones negativas** (`priceRevision.ts`, `RevisionView.tsx`): **probada** (cuentas a mano, años bisiestos, certificaciones negativas de corrección en el año 1, revisiones negativas, facturas con `certification: null`; detectados `R1-B05`, `R1-B10`).
- **Resultados de obra, flujo de caja y contabilidad: cuadre de asientos y no doble cómputo** (`workResults.ts`, `cashFlow.ts`, `accounting.ts`): **probada** (cuentas a mano, partidas de deducción con abono, contratos `other`/`material` asignados a partida, pedidos sin coste asignado, `~K` con decimales negativos, `FUZZ-ACCOUNTING` 200 casos, `FUZZ-CASHFLOW` 150 casos; detectados `R1-B02`, `R1-B03`, `R1-B06`, `R1-B07`, `R1-B11`, `R1-B13`).
- **Cruce de salidas (Dominio vs BC3 vs PDF vs Excel)**: **probada** (PEM `3.356,32`, Total `4.482,38`, Cert PEM `1.912,84`, Cert Total `2.554,61` coinciden exactamente en los cuatro).

## Errores

### R1-B01 — Poner precio 0 a una partida con descomposición y precio escrito en BC3 deja intacto el precio anterior sin aviso
- Gravedad: Crítico
- Pasos:
  1. Abrir un BC3 donde una partida tiene tanto precio escrito como descomposición (`~C|A|m|Partida con desc|100|~D|A|M1\1\2\|~C|M1|u|Material|50|`, medición `10`).
  2. Activar «Editar», hacer doble clic en la celda «Precio» de `A`, escribir `0` y pulsar Enter.
  3. Abrir la pestaña «Descomposición» del detalle de `A`.
- Esperado: El precio de `A` pasa a `0,00 €` y el PEM a `0,00 €` (`10 × 0 = 0,00 €`).
- Real: `editBudget` añade la línea de ajuste `%AJUSTE` (`factor: 1, yield: -1`) para que la descomposición sume `0` y marca el presupuesto como «sin guardar», pero `Costs.ofItem` calcula `direct || written`, que al ser `direct === 0` cae silenciosamente al precio escrito `100,00 €`. La celda sigue mostrando `100,00 €` y el PEM sigue siendo `1.000,00 €`. Confirmado también en navegador real (`UI-R1-B01`: `priceCell: '100,00 €'`, `totals: 'PEM 1.000,00 €'`, `hasAjuste: true`).
- Se repite: 2 de 2 (dominio y navegador real)
- Causa: `src/domain/cost/amounts.ts:130` (`return direct || written`) combinado con `src/domain/cost/editBudget.ts:360` (al ajustar una partida con descomposición a `0`, no se limpia `prices[0]` ni `amounts.ts` distingue descomposición con suma `0` de ausencia de descomposición).
- Parientes: Cualquier descomposición cuya suma real sea `0` (por ejemplo, una partida con un porcentaje `-100 %` o líneas que se anulan) y cuyo concepto conserve un precio escrito en `~C`.
- Arreglo propuesto: En `src/domain/cost/amounts.ts:130`, si el concepto tiene hijos en su descomposición (`concept.children.length > 0`), usar el precio calculado de la descomposición (aunque sea `0`) en lugar de `direct || written`, o bien en `editBudget.ts` actualizar también `prices[0]` al precio objetivo (`0`) al modificar el precio de una partida descompuesta.

### R1-B02 — Las líneas de contrato de tipo `material` u `other` asignadas a una partida hoja desaparecen de `workResults`
- Gravedad: Crítico
- Pasos:
  1. Crear un presupuesto con la partida hoja `01/A` (medición `10`, precio `100 €`).
  2. Crear un contrato firmado (`signed`) con una línea de tipo `'material'` o `'other'` por `5.000 €` asignada explícitamente a la partida (`to: '01/A'`), sin facturas todavía.
  3. Ejecutar `workResultsOf(budget, amounts, { costs, contracts, invoices })` (tanto sin coste previsto en `01/A` como con coste previsto `8.000 €`).
- Esperado: El compromiso pendiente de `5.000 €` debe reflejarse en el resultado de obra (sumándose al coste final previsto de `01/A` o a `unassigned`, según corresponda, de modo que `rootFinal` incluya esos `5.000 €`: `5.000 €` sin coste previo, o `13.000 €` si había `8.000 €` de coste de partida independiente).
- Real: `workResults.ts:258` evalúa `else if (isWork || !workOf(budget, payer)) of(payer).left.push(left)`. Cuando `isWork` es `false` (`kind` es `'material'` u `'other'`) y `payer` es una partida hoja (`workOf(budget, payer)` es verdadero), ambas ramas son falsas y `left` se descarta por completo: `ahead` registra `5.000 €`, pero ni `items.get('01/A').final` ni `unassigned.left` reciben los `5.000 €` (`rootFinal = 0 €` sin coste en `01/A`; `8.000 €` si `01/A` tenía coste `8.000 €`).
- Se repite: 2 de 2
- Causa: `src/domain/cost/workResults.ts:258`.
- Parientes: Revisar también cómo se reparte el gasto ya facturado de líneas `material`/`other` con `to` apuntando a una partida hoja para mantener simetría entre `spent` y `left`.
- Arreglo propuesto: Si una línea `material`/`other` está asignada a una partida hoja (o capítulo), decidir explícitamente si entra en el coste de esa partida (`of(payer).left.push(left)`) o en `unassigned.left`, pero nunca descartarla.

### R1-B03 — Un pedido firmado de una partida sin coste asignado se come la previsión de costes no contratados de otras partidas en `cashFlow`
- Gravedad: Crítico
- Pasos:
  1. Crear un presupuesto con dos partidas: `01/A` (venta `10.000 €`, coste previsto `10.000 €`) y `01/B` (venta `10.000 €`, sin coste previsto `cost = undefined`).
  2. Crear un pedido/contrato firmado de material para `01/B` por `10.000 €` con fecha de pago en el horizonte de obra.
  3. Ejecutar `cashFlowOf(budget, amounts, ...)`.
- Esperado: Deben aparecer tanto los `-10.000 €` del pedido firmado de `01/B` como los `-10.000 €` de coste previsto aún no contratado de `01/A` (salida total `-20.000 €`, o al menos que el pedido de `01/B` no anule el coste de `01/A`).
- Real: `whole.final` solo suma `10.000 €` (el coste de `01/A`, porque `01/B` no tiene coste), `agreed` suma `10.000 €` (el pedido de `01/B`), y `cashFlow.ts:173-174` calcula `others = whole.final - whole.spent - agreed = 10.000 - 0 - 10.000 = 0`. La salida total de caja queda en `-10.000 €` en lugar de `-20.000 €`, mientras los cobros previstos siguen incluyendo los `+10.000 €` de venta de `01/A`, falseando la tesorería en `+10.000 €` sin ningún aviso.
- Se repite: 2 de 2
- Causa: `src/domain/cost/cashFlow.ts:173-174` (resta global `whole.final - whole.spent - agreed` sin comprobar que `agreed` esté incluido en `whole.final`, agravado cuando `R1-B02` excluye pedidos `material`/`other` de `whole.final`).
- Parientes: Cualquier contrato o pedido cuyo importe comprometido supere el coste previsto de su partida o recaiga sobre una partida sin coste definido.
- Arreglo propuesto: Calcular el resto no contratado por partida/grupo (`Math.max(0, item.final - item.spent - itemAgreed)`) o asegurar que `whole.final` siempre incluya todos los importes comprometidos en `agreed`.

### R1-B04 — `computeFinalCostForecast` ignora los precios congelados y las partidas eliminadas de certificaciones cerradas
- Gravedad: Crítico
- Pasos:
  1. Caso A (partida borrada tras cierre): Crear presupuesto con `01/A` (`10 × 100 = 1.000 €`) y `01/B` (`10 × 100 = 1.000 €`). Certificar `10` uds de `01/A` (`1.000 €`) y cerrar la certificación 1. Eliminar `01/A` del presupuesto. Llamar a `computeFinalCostForecast(budget, amounts, certs, ...)`.
  2. Caso B (cambio de precio tras cierre): Crear presupuesto con `01/A` (`10 × 100 = 1.000 €`). Certificar `5` uds (`500 €`) y cerrar la certificación 1. Cambiar el precio de `01/A` a `200 €` (y/o en el caso límite certificar las `10` uds antes del cambio). Llamar a `computeFinalCostForecast`.
- Esperado:
  - Caso A: `certifiedPem = 1.000 €`, `forecastPem = 2.000 €` (`1.000 €` ya certificados de `01/A` + `1.000 €` previstos de `01/B`), `remainingPem = 1.000 €`.
  - Caso B: Los 5 ya cerrados valen `500 €` congelados + 5 pendientes a `200 €` = `1.000 €` → `forecastPem = 1.500 €` (o con 10 cerrados: `remainingQuantity = 0`, `remainingAmount = 0 €`, `forecastPem = 1.000 €`).
- Real:
  - Caso A: `certifiedPem = 1.000 €`, pero `forecastPem = 1.000 €` (solo `01/B`) y `remainingPem = 0 €`. Si `01/B` valiera `0 €`, `remainingPem` resulta negativo (`-1.000 €`).
  - Caso B: Valora toda la medición prevista (`10` uds) al precio actual (`200 €`), dando `forecastPem = 2.000 €` en lugar de `1.500 €`; si las `10` uds ya estaban cerradas a `100 €`, devuelve `remainingQuantity = 0` con `remainingAmount = +1.000 €`.
- Se repite: 2 de 2
- Causa: `src/domain/cost/costForecast.ts:288-352` (itera solo sobre las hojas actuales del presupuesto usando su precio vigente, sin sumar `gone` ni fijar el importe congelado de las certificaciones cerradas).
- Parientes: Ninguno detectado en `certification.ts` (donde `certifiedPem` sí respeta precios congelados y `gone`).
- Arreglo propuesto: Para cada partida, partir del importe ya certificado congelado de las certificaciones cerradas y valorar al precio actual únicamente la cantidad restante (`forecastQuantity - closedQuantity`), e incluir las partidas `gone` de la última certificación cerrada en `forecastPem` (con `remaining = 0`).

### R1-B05 — Una certificación negativa de corrección en el año 1 bloquea permanentemente el umbral `floor` en `priceRevision`
- Gravedad: Crítico
- Pasos:
  1. Configurar revisión de precios con presupuesto de adjudicación `1.000 €`, umbral exento 20 % (`200 €`) y fecha base en año 1.
  2. Crear Certificación 1 en año 1 por `+300 €` (acumulado `300 €`, exenta por estar en el año 1).
  3. Crear Certificación 2 en año 1 de corrección por `-100 €` (acumulado al final del año 1 = `200 €`).
  4. Crear Certificación 3 en año 2 por `+100 €` (acumulado `300 €`, con índices que dan coeficiente de revisión distinto de 1).
  5. Ejecutar `priceRevisionOf(...)`.
- Esperado: Al cierre del año 1 solo se ejecutaron `200 €` (exactamente el 20 % exento). En el año 2, los `+100 €` de la Certificación 3 superan el 20 % y la carencia del año 1, por lo que su importe revisable debe ser `100 €`.
- Real: `priceRevision.ts:144` actualiza `floor = Math.max(floor, whole)` en cada certificación del año 1, por lo que el pico temporal de `300 €` en la Cert 1 queda fijado de forma irreversible. Cuando llega la Cert 3 en el año 2 (`whole = 300`), el revisable resulta `0 €` en lugar de `100 €`.
- Se repite: 2 de 2
- Causa: `src/domain/cost/priceRevision.ts:144` (`floor = Math.max(floor, whole)`).
- Parientes: Revisar también si una corrección negativa en el año 2 que baja por debajo del 20 % afecta al suelo.
- Arreglo propuesto: El suelo no revisable del periodo de carencia es el mayor entre el 20 % del contrato y el importe acumulado efectivo al final del primer año (`whole` de la última certificación del año 1), no el máximo histórico intermedio antes de correcciones.

### R1-B06 — `entriesCsv` trunca todos los importes a 0 decimales y descuadra asientos cuando `~K` tiene decimales de importe negativos
- Gravedad: Crítico
- Pasos:
  1. Abrir un BC3 válido según el estándar FIEBDC-3 con decimales de importe negativos en `~K` (por ejemplo `-2`, que significa 2 decimales).
  2. Generar un asiento contable equilibrado con céntimos (por ejemplo, factura con dos bases de `100,40 €` y `100,40 €`, total `200,80 €`: debe `100,40 + 100,40 = 200,80`, haber `200,80`).
  3. Exportar el diario con `entriesCsv(entries, decimals)`.
- Esperado: Los importes en el CSV salen con 2 decimales (`100.40`, `100.40`, `200.80`) y el asiento sigue cuadrando (`200.80 === 200.80`).
- Real: `accounting.ts:219` calcula `Math.max(0, decimals)` en lugar de `Math.abs(decimals)`. Con `decimals = -2`, exporta con `0` decimales: debe `100 + 100 = 200`, haber `201`. Se pierden todos los céntimos y el diario exportado a contabilidad sale descuadrado.
- Se repite: 2 de 2
- Causa: `src/domain/cost/accounting.ts:219` (`Math.max(0, decimals)`).
- Parientes: Comprobado `budgetDecimals.ts` (donde `digitsOf` usa `Math.abs`); revisar otros posibles usos de `Math.max(0, ...)` sobre decimales de `~K`.
- Arreglo propuesto: Usar `Math.abs(decimals)` (o `digitsOf(decimals)` de `budgetDecimals.ts`) en `accounting.ts:219`.

### R1-B07 — Una partida de deducción con abono duplica el importe del abono en `workResults`
- Gravedad: Alto
- Pasos:
  1. Crear una partida de deducción con coste previsto negativo (`whole = -1.000 €`) y sin avance ejecutado (`done = 0`).
  2. Registrar una factura de abono (importe negativo `-400 €`) asociada a esa partida (`spent = -400 €`).
  3. Ejecutar `workResultsOf(...)`.
- Esperado: De los `-1.000 €` previstos ya se han imputado `-400 €`, por lo que faltan `-600 €` y el coste final previsto sigue siendo `-1.000 €`.
- Real: `workResults.ts:333` aplica `whole > 0 ? Math.max(0, whole - spent) : whole`, que al ser `whole < 0` fija `left = -1.000 €` sin descontar `spent`, resultando `final = spent + left = -400 + (-1.000) = -1.400 €` (doble cómputo del abono).
- Se repite: 2 de 2
- Causa: `src/domain/cost/workResults.ts:333`.
- Parientes: Ninguno detectado en partidas positivas.
- Arreglo propuesto: Para `whole < 0`, calcular `left = Math.min(0, whole - spent)` (análogo simétrico a `Math.max(0, whole - spent)` para `whole > 0`).

### R1-B08 — «Ajustar importe» lanza una excepción `EditError: badNumber` sin capturar cuando la baja es del 100 % y se ajusta sobre PEC o Total
- Gravedad: Alto
- Pasos:
  1. Abrir un presupuesto con baja del 100 % en `~K` (`~K||0\13\6\100\21|...`, PEM `2.000 €`, PEC `0 €`, Total `0 €`).
  2. Activar «Editar» y abrir «Ajustar importe».
  3. Elegir «Total con IVA» (o «PEC»), escribir `500` en el importe objetivo y pulsar «Calcular».
- Esperado: El diálogo debe informar ordenadamente de que el ajuste es imposible (`refused: 'impossible'`) mostrando el mensaje de alerta al usuario sin errores en consola.
- Real: `adjustBudget.ts:62-63` calcula `over = 0`, `wanted = target / 0 = Infinity`, `k = Infinity` y pasa `Infinity` a `editBudget`, que lanza `EditError: badNumber`. En el navegador real (`EditDialogs.tsx` dentro de `setTimeout`), la excepción no se captura: aparece un error no controlado en consola y el diálogo queda completamente mudo (`alert: ''`, `result: undefined`).
- Se repite: 2 de 2 (dominio y navegador real)
- Causa: `src/domain/cost/adjustBudget.ts:62-63` (no comprueba `over === 0` ni `!Number.isFinite(wanted)` antes de dividir) y ausencia de `catch` en `src/ui/components/cost/EditDialogs.tsx:307-313`.
- Parientes: También ocurre si `overhead + profit === -100` o `vat === -100` (cualquier combinación que anule el multiplicador `over`).
- Arreglo propuesto: En `adjustBudget.ts`, si `over === 0` o `!Number.isFinite(wanted)` (o si `target === 0` ya se cumple), devolver `{ refused: 'impossible' }` (o resultado ya alcanzado si `target === 0`); además, capturar `EditError` en `EditDialogs.tsx` para mostrar siempre el aviso en pantalla.

### R1-B09 — Facturar más que lo entregado en albaranes no genera aviso `overDelivered` si se mezclan una factura sin vincular y otra vinculada al albarán
- Gravedad: Alto
- Pasos:
  1. Crear un pedido/contrato de `100 m` de un material.
  2. Registrar un albarán (`d1`) con `50 m` entregados.
  3. Registrar la factura `F1` por `50 m` sin vincular al albarán `d1`.
  4. Registrar la factura `F2` por `50 m` vinculada explícitamente al albarán `d1`.
  5. Evaluar `invoiceProblems(...)` sobre `F1` y `F2`.
- Esperado: Total facturado = `100 m` frente a `50 m` entregados; debe emitirse el aviso `overDelivered` al menos en `F2` (o en ambas).
- Real: Ambas facturas devuelven 0 problemas (`problems = []`). En `invoices.ts:280-285`, cuando una factura tiene `deliveries` asignados (`F2`), solo suma las facturas vinculadas a esos mismos albaranes (ignorando `F1`, que ya había consumido los `50 m` entregados sin vínculo), permitiendo facturar el doble de lo entregado sin advertencia.
- Se repite: 2 de 2
- Causa: `src/domain/cost/invoices.ts:280-285`.
- Parientes: Misma lógica si hay varios albaranes parcialmente facturados con mezcla de facturas vinculadas y sin vincular.
- Arreglo propuesto: Comprobar siempre también el total facturado acumulado de la línea del pedido/contrato (vinculadas + sin vincular) frente al total entregado en todos los albaranes de esa línea, además de la comprobación específica contra los albaranes vinculados.

### R1-B10 — `revisionToInvoice` devuelve un importe negativo erróneo cuando una factura emitida con línea de revisión tiene `certification: null`
- Gravedad: Medio
- Pasos:
  1. Crear un proyecto con revisión de precios donde las certificaciones 1 y 2 generan revisión positiva (p. ej., `+54,93 €` en Cert 1 y `+54,93 €` en Cert 2).
  2. Registrar una factura emitida con línea `revision: true` por `109,86 €` y `certification: null` (manual/desvinculada).
  3. Llamar a `revisionToInvoice(budget, rev, 1)` para la certificación 1.
- Esperado: La factura sin certificación vinculada no debe producir una revisión negativa espuria de `-54,93 €` para la Cert 1 (o debe acotarse/imputarse al total revisado acumulado sin restar importes de certificaciones posteriores).
- Real: `priceRevision.ts:171` calcula `upTo` usando `i.certification ?? 0`, obteniendo `upTo = 1`, suma solo la revisión hasta Cert 1 (`54,93 €`) y le resta el total facturado `revisionInvoiced = 109,86 €`, devolviendo `-54,93 €`.
- Se repite: 2 de 2
- Causa: `src/domain/cost/priceRevision.ts:171`.
- Parientes: Revisar también `InvoicesView.tsx` cuando el usuario borra el campo de certificación en una factura emitida con revisión.
- Arreglo propuesto: No restar de `upTo = n` importes de revisión procedentes de facturas con `certification: null` si superan el tramo, o bien incluir las facturas sin `certification` únicamente al calcular el saldo global hasta la última certificación revisada.

### R1-B11 — El reparto proporcional de facturas sin vincular en `workResults` descuadra 1 céntimo por no usar `shareOut`
- Gravedad: Medio
- Pasos:
  1. Crear un contrato firmado con 3 líneas de `100,00 €` cada una (total `300,00 €`).
  2. Registrar una factura de `100,00 €` asociada al contrato pero sin desglose por línea.
  3. Ejecutar `workResultsOf(...)`.
- Esperado: Quedan `200,00 €` pendientes repartidos entre las 3 líneas (p. ej., `66,67 + 66,67 + 66,66 = 200,00 €`) y `rootFinal = 300,00 €` (`ahead.left = 200,00 €`).
- Real: `workResults.ts:251` redondea cada línea por separado (`roundTo(lefts[i] * still, decimals)` = `66,67 €` × 3 = `200,01 €`), provocando `ahead.left = 200,01 €` y `rootFinal = 300,01 €` (1 céntimo creado de la nada).
- Se repite: 2 de 2
- Causa: `src/domain/cost/workResults.ts:251` (el propio archivo ya define `shareOut` para repartos exactos, pero esta línea no lo utiliza).
- Parientes: Ninguno detectado en otros repartos del mismo archivo que sí llaman a `shareOut`.
- Arreglo propuesto: Repartir el pendiente total del contrato con `shareOut` en lugar de redondear línea a línea.

### R1-B12 — `expectedOf` en compras devuelve `null` para materiales auxiliares cuyo precio proviene de descomposición
- Gravedad: Medio
- Pasos:
  1. Crear un presupuesto con un material auxiliar `AUX` cuyo `prices[0]` es `0` y cuyo precio (`50 €`) viene de su descomposición (`~D|AUX|CEM\1\10\|`, `CEM` a `5 €`).
  2. Crear una línea de pedido/contrato de tipo `'material'` para `AUX`.
  3. Llamar a `expectedOf(budget, amounts, line)`.
- Esperado: Devuelve el precio calculado de `AUX` (`50,00 €`) como precio de referencia/esperado del presupuesto.
- Real: `purchases.ts:104` lee directamente `concept.prices[0]` (`0`) en lugar del precio calculado en `amounts`, devolviendo `null`.
- Se repite: 2 de 2
- Causa: `src/domain/cost/purchases.ts:104`.
- Parientes: Revisar si `contracts.ts` o vistas de compras leen `concept.prices[0]` en lugar del precio de `amounts` para materiales/recursos.
- Arreglo propuesto: Obtener el precio efectivo del concepto (descomposición calculada o `prices[0]`, usando la misma resolución de `amounts.ts`).

### R1-B13 — `booksOf` en contabilidad no marca como duplicadas (`twice`) dos facturas emitidas con el mismo número a clientes distintos
- Gravedad: Medio
- Pasos:
  1. Registrar dos facturas emitidas (`issued`) con el mismo número `F-001` dirigidas a dos clientes distintos (`Cliente A` y `Cliente B`).
  2. Ejecutar `invoiceProblems` (en `invoices.ts`) y `booksOf` (en `accounting.ts`).
- Esperado: En facturación española la numeración de facturas emitidas debe ser única por serie/emisor con independencia del cliente; `booksOf` debe marcar el duplicado (`twice`), en coherencia con `sameNumber` de `invoices.ts:253`.
- Real: `invoices.ts:253` sí detecta `sameNumber` entre clientes distintos, pero `accounting.ts:154` construye la clave `same` incluyendo `partyKey(invoice)` también para facturas emitidas, por lo que `booksOf` no avisa de duplicidad (`twice`).
- Se repite: 2 de 2
- Causa: `src/domain/cost/accounting.ts:154`.
- Parientes: Para facturas recibidas (`received`) incluir el proveedor sí es correcto porque dos proveedores distintos pueden usar el mismo número; solo falla en facturas emitidas (`issued`).
- Arreglo propuesto: Para `invoice.kind === 'issued'`, omitir `partyKey(invoice)` de la clave de duplicidad en `accounting.ts:154` (igual que `invoices.ts:253`).

### R1-B14 — `ROUND(x, d)` en fórmulas de medición no valida `d` entero ni gestiona `d` negativo
- Gravedad: Medio
- Pasos:
  1. Evaluar una línea de medición con fórmula `=ROUND(10, 2.5)`.
  2. Evaluar una línea de medición con fórmula `=ROUND(1234, -2)`.
- Esperado: `ROUND(10, 2.5)` debe redondear/truncar el número de decimales a entero (o rechazar precisión no entera) devolviendo `10`; `ROUND(1234, -2)` debe devolver `1200` (o rechazar negativos explícitamente si solo admite ≥ 0).
- Real: `measurement.ts:5,20` hace `10 ** Math.abs(d)` sin truncar a entero ni distinguir signo: `ROUND(10, 2.5)` calcula `Math.round(10 * 10**2.5) / 10**2.5` = `9.999121961452415`, y `ROUND(1234, -2)` calcula con `10**2` devolviendo `1234`.
- Se repite: 2 de 2
- Causa: `src/domain/cost/measurement.ts:5,20`.
- Parientes: Ninguno detectado en `amounts.ts` (`roundTo`).
- Arreglo propuesto: Truncar `d` a entero (`const n = Math.trunc(d)`) y soportar `n < 0` con `const f = 10 ** Math.abs(n); return n >= 0 ? Math.round(x * f) / f : Math.round(x / f) * f` (con cota razonable, p. ej. `Math.abs(n) <= 12`).

### R1-B15 — Suma de `applied` en `changeOrders.ts` acumula deriva de coma flotante (`0.30000000000000004`)
- Gravedad: Bajo
- Pasos:
  1. Aplicar dos órdenes de cambio sucesivas con variaciones de importe `0.10 €` y `0.20 €`.
  2. Leer el acumulado `applied` devuelto por el resumen de órdenes de cambio.
- Esperado: `0.3` (`0,30 €`).
- Real: `changeOrders.ts:154` suma directamente `applied += order.applied.now - order.applied.before` sin `roundTo`/`sumOf`, produciendo `0.30000000000000004`.
- Se repite: 2 de 2
- Causa: `src/domain/cost/changeOrders.ts:154`.
- Parientes: Comprobar el resto de acumuladores monetarios en `changeOrders.ts`.
- Arreglo propuesto: Redondear con `roundTo` (usando los decimales de importe del presupuesto) al acumular `applied`.

## Sospechas
- `src/domain/cost/adjustBudget.ts:63-64`: en la API de dominio, si se llama a `adjustBudget` con `scope !== ''` y `figure !== 'pem'`, aplica `target / over` contra el PEM del capítulo. No es reproducible desde la interfaz porque `EditDialogs.tsx:304` fuerza `figure: 'pem'` cuando `scope !== ''`, pero conviene validarlo también en el dominio.
- `src/ui/components/cost/RevisionView.tsx:125`: cuando dos periodos con índices provisionales tienen importes que se anulan exactamente (`+25,60` y `-25,60`), `now().provisional` vale `0` y el chip de «índices provisionales» (`now().provisional !== 0`) desaparece aunque haya periodos pendientes de índice definitivo.

## Fuera del 5D
Ninguno detectado durante la Ronda 1.

## Para la ronda 6
- En el diálogo «Ajustar importe» (`EditDialogs.tsx`), si ocurre un error inesperado o el objetivo es inalcanzable, el usuario necesita siempre ver el mensaje de error claro en pantalla (ahora `R1-B08` deja el diálogo en silencio).
- A `1400×900` en la vista «Partidas», la pestaña «Descomposición» del panel lateral derecho corta parcialmente la columna «Importe» sin indicación visual obvia de desplazamiento horizontal.

## Cruce
Veredicto sobre los 8 errores reportados por A en `docs/26_hunt_r1_A.md` (todos en archivos propiedad de B; reproducidos con script desde cero):

- **R1-A01 (Media) — CONFIRMADO.** `compareBudgets.ts:534` y `:761`: una partida que pasa de un capítulo a la raíz tiene `chapterKey === 'C1'` (su capítulo en el presupuesto base), así que `rootDirectDiffs` queda vacío y nunca se crea la fila sintética de la raíz (`sumBase: 1100`, `sumOther: 100`, `pemOther: 1100`). También afecta a `compareOffers`, que delega en `compareBudgets`. **Se corrige.**
- **R1-A02 (Media) — CONFIRMADO + PARIENTE CONFIRMADO.** `safetyHealth.ts:947` llama a `budgetAmounts(result.budget)` sin `read.amounts.basis` (`previewAfterPem: 8235` frente a `realAfterPem: 8465`). Al revisar todas las llamadas a `budgetAmounts(` en archivos de B, se confirma el mismo pariente en `budgetAssistant.ts:297` (`previewAssistantChange`: `afterPem: 2000` frente a `2460` esperado con `from: 'written'`). Las demás llamadas en B (`planMeasure.ts:324`, `priceBank.ts:669`, `ruleUpdate.ts:217`) sí pasan `basis`. **Se corrigen ambos.**
- **R1-A03 (Alta) — CONFIRMADO + PARIENTES CONFIRMADOS.** Reproducido `toFixed() digits argument must be between 0 and 100` en los 6 exportadores (`safetyStudyToHtml`, `wasteStudyToMarkdown`, `wasteStudyToHtml`, `qualityPlanToMarkdown`, `qualityPlanToHtml`, `maintenanceManualToHtml`) con `~K` de decimales negativos (`-2`). Confirmados además los parientes sospechados por A en `BudgetComparePanel.tsx:160` y `OfferComparePanel.tsx:221`: `fmtPrice` pasa `moneyBudget().decimals.itemPrice` sin `Math.abs`, lo que anula el `Math.abs` por defecto de `formatMoney` si `comp` es `null` o los decimales son negativos. **Se corrigen todos con `Math.abs`.**
- **R1-A04 (Media) — CONFIRMADO.** Reproducido `ROUND(E2*F2,-2)` y `ROUND(G2*H2,-2)` en `budgetExcel.ts:1711,1750` (hojas de Seguridad y Mantenimiento). Comprobado el resto de `budgetExcel.ts`: el resto usa `amtDec = Math.abs(budget.decimals.amount)` en línea 284. **Se corrige.**
- **R1-A05 (Media) — CONFIRMADO.** Reproducido en `contractorOffers.ts:478`: la oferta incompleta (`140 €`, 1 partida omitida) recibe `rankByPem: 1` y `rankByTotal: 1`, por delante de la completa (`1.050 €`, `#2`). **Se corrige** ordenando primero las ofertas completas (`omitted === 0`) y luego las incompletas.
- **R1-A06 (Baja) — CONFIRMADO.** Reproducido con 6 % de costes indirectos: estudio `7.235,00 €`, vista previa y capítulo insertado `7.669,10 €` (+6 %). `buildSafetyChapterClip` (`safetyHealth.ts:893`) escribe `m.unitPrice` directamente como coste directo en `prices[0]`, sin descontar los costes indirectos del presupuesto cuando `addIndirect` está activo. **Se corrige** ajustando el coste directo (o pasando el factor de indirectos del presupuesto) para que el precio resultante coincida con el del estudio.
- **R1-A07 (Baja) — CONFIRMADO.** Reproducido en PDF (`budgetReport.ts:1705`) y Excel (`budgetExcel.ts:1935`): con fecha `2026-06-15` y factura pendiente con vencimiento `2026-09-10`, el mes `2026-09` sale rotulado como `Real / En papel` en ambas salidas. **Se corrige** diferenciando meses futuros con vencimiento documentado (`m.month > todayMonth` y `!m.forecast`) con etiqueta específica en los tres idiomas (`es`/`gl`/`en`).
- **R1-A08 (Baja) — CONFIRMADO.** Reproducido en `wasteManagement.ts:764`: dos LER de `0,42 m³` y `0,085 m³` con contenedor de `5 m³` dan `1 + 1 = 2` en `byLer`, pero `totals.containers = 1`. **Se corrige** sumando `byLer.reduce((s, r) => s + r.containers, 0)`.
- **Zonas marcadas «Solo leído» por A:**
  - `compareQuantities.ts`: leído completo (`lines 1–430`), lógica de `measuredOf`, `partsOf`, `amountDelta` y exclusión de `both-faces` en `netAmountDelta` coherente, sin errores numéricos nuevos.
  - Sospecha de `contractorOffers.ts:1089` (fila «PEM homogéneo» en Excel de ofertas): revisado; con oferta incompleta la diferencia se calcula respecto a `matchedBasePem` mientras la columna base muestra `basePem` común a todas las ofertas. Se mantiene el cálculo homogéneo correcto (y se revisará claridad de rotulación en Ronda 6).

---
*Resumen STOP 2 (modo autónomo §10): los 8 errores de A (`R1-A01`..`R1-A08`) y sus parientes en archivos de B quedan confirmados. Se procede al paso 6 para corregirlos todos en la rama `gemini/bc3-5d` siguiendo el orden propuesto por A (`A03`, `A02`, `A01`, `A05`, `A04`, `A06`, `A07`, `A08`).*
