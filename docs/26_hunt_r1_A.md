Estado: CORREGIDO (b93f0b2)
# 26 — Ronda 1, chat A: importes y totales en las zonas de B

Rama `feat/bc3-5d`, commit de partida `95592c4`, 2027-01-01. Scripts que llaman a las mismas funciones que la aplicación y aplicación real en Chrome (modo `gpu`, en español, servidor de desarrollo). Los archivos de prueba son inventados.

## Resumen
| Gravedad | Número |
|---|---|
| Crítica | 0 |
| Alta | 1 (A03) |
| Media | 4 (A01, A02, A04, A05) |
| Baja | 3 (A06, A07, A08) |

Los ocho están en archivos de B.

## Lista de comprobación
| Zona | Estado | Cómo |
|---|---|---|
| Comparar presupuestos y ofertas | Probada | 3.000 casos al azar (semilla 771): capítulos, partidas, altas, bajas, efectos y claves; y en la aplicación |
| Bancos de precios | Probada con scripts | 4.000 casos (semilla 4242): vista previa igual al resultado, copiar, renombrar, guardar y abrir |
| Reglas y actualización desde el modelo | Probada con scripts | 3.000 casos (semilla 99): guardar y abrir, actualizar sin cambios no cambia nada, actualizar da lo mismo que crear de nuevo |
| Precios paramétricos | Probada con scripts | 5.400 evaluaciones: el precio insertado es el mostrado, con y sin indirectos |
| Informes PDF | Probados | Los 21 tipos se generan en 3 idiomas con decimales 2, −2, 0 y 3; «presupuesto» y «resumen», 900 informes al azar (semilla 31) con PEM, PEC, total y capítulos comparados con la aplicación. De los otros 19 tipos solo se ha comprobado que salen y sin valores vacíos |
| Excel | Probado | Fórmulas recalculadas con decimales 2, 0, 3, 4 y −2, entero, por capítulos y con certificación y costes |
| Residuos, carbono, calidad, seguridad, mantenimiento | Probados | Sumas por tipo, capítulo, año y sistema contra el total; seguridad, también en la aplicación |
| Comparar con el modelo (`compareQuantities`) | Solo leído | |
| Excel de comparar y de ofertas | Solo leído | Los valores salen de los objetos probados |
| Medir sobre planos, asistente, memorias | Sin cubrir | Les toca en otras rondas |
| Textos en gallego e inglés en pantalla | Sin cubrir | Solo se han probado en los informes |

## Errores
### R1-A01 — Al comparar, una partida que pasa de un capítulo a la raíz desaparece de los capítulos
- Gravedad: media
- Pasos: 1. Presupuesto con C1 = P (10 × 100) + Q (2 × 50). 2. Comparar con otro igual, pero con P colgando directamente de la raíz. 3. Mirar «Capítulos». Con ofertas pasa lo mismo.
- Esperado: las filas suman 1.100 en los dos lados
- Real: solo sale C1, con 1.100 → 100 (−90,9 %), aunque el PEM no cambia. Al azar: 281 de 3.000 comparaciones y 531 de 3.000 con ofertas
- Se repite: 2 de 2 en la aplicación (la comparación)
- Causa: `compareBudgets.ts:534` y `:761`: la fila de la raíz solo se crea si alguna partida estaba en la raíz del presupuesto base
- Arreglo propuesto: crearla también si el otro presupuesto tiene partidas en la raíz

### R1-A02 — La vista previa del capítulo de seguridad da otro PEM si los precios son los escritos en el archivo
- Gravedad: media
- Pasos: 1. Presupuesto que usa los precios escritos: P a 123, con un descompuesto que suma 100; 10 unidades. 2. Proponer las medidas. 3. Mirar la vista previa e insertar.
- Esperado: 1.230 + 8.650 = 9.880
- Real: anuncia +8.420 y PEM 9.650; al insertar, el PEM es 9.880
- Se repite: 2 de 2 con script (con y sin sumar indirectos)
- Causa: `safetyHealth.ts:947` llama a `budgetAmounts(result.budget)` sin `read.amounts.basis`
- Parientes: buscar otras llamadas sin la base en los archivos de B

### R1-A03 — Con decimales negativos, válidos en BC3, no se exportan las memorias
- Gravedad: alta: no se puede sacar el documento y no se avisa
- Pasos: 1. BC3 con `~K` de decimales `-2`. 2. Seguridad → proponer → Documentos → HTML.
- Esperado: el documento
- Real: no pasa nada en pantalla; `toFixed() digits argument must be between 0 and 100`
- Se repite: 2 de 2 en la aplicación (seguridad, HTML); residuos, calidad y mantenimiento, con script
- Causa: `safetyHealth.ts:972`, `wasteManagement.ts:984`, `qualityControl.ts:466`, `maintenanceManual.ts:723` reciben los decimales con signo
- Parientes: `fmtPrice` de `BudgetComparePanel.tsx` y `OfferComparePanel.tsx` (solo leído)
- Arreglo propuesto: `Math.abs`, como ya hacen `formatMoney` y `budgetReport.ts`

### R1-A04 — Con decimales negativos, el Excel redondea seguridad y mantenimiento a centenas
- Gravedad: media: el archivo guarda el valor bueno, pero cambia en cuanto Excel recalcula
- Pasos: el mismo presupuesto, con medidas y tareas → Excel
- Esperado: una medida de 1.850 sigue en 1.850
- Real: `ROUND(E2*F2,-2)` = 1.900
- Se repite: 2 de 2, recalculando las fórmulas con script; sin abrir en Excel
- Causa: `budgetExcel.ts:1711` y `:1750` usan `budget.decimals.amount` sin `Math.abs`

### R1-A05 — Una oferta que no presupuesta todo sale como la n.º 1
- Gravedad: media: hay un aviso, pero también la insignia de la mejor
- Pasos: 1. Base: P 10 × 100 y Q 2 × 50. 2. Oferta «completa»: P a 95, Q a 50 (1.050). 3. Oferta «incompleta»: solo Q, a 70 (140).
- Esperado: que no se presente como la mejor la que no ofrece P y es más cara en lo que ofrece
- Real: «incompleta» #1, con «1 aviso»; «completa» #2
- Se repite: 2 de 2 en la aplicación
- Causa: `contractorOffers.ts:478`: el orden usa solo el PEM
- Arreglo propuesto: numerar primero las que no omiten partidas y después las demás

### R1-A06 — Seguridad: con costes indirectos, el capítulo insertado no suma lo que dice el estudio
- Gravedad: baja: la vista previa ya enseña la cifra real, pero queda un aviso de diferencia permanente
- Pasos: presupuesto con 6 % de indirectos → proponer → insertar
- Esperado: 8.650,00
- Real: estudio 8.650,00; vista previa y capítulo 9.169,00
- Se repite: 2 de 2 en la aplicación
- Causa: `buildSafetyChapterClip` escribe el precio de la medida como coste directo y luego se le suman los indirectos
- Arreglo propuesto: escribir el coste directo que, con los indirectos, da el precio de la medida

### R1-A07 — El PDF y el Excel del flujo de caja llaman «Real / En papel» a meses que aún no han llegado
- Gravedad: baja (§9 lo daba por conocido; confirmado)
- Pasos: informe del 2026-06-15 con una factura pendiente que vence el 2026-09-10
- Esperado: julio, agosto y septiembre no se llaman «Real»
- Real: los tres salen como «Real / En papel». Los importes están bien
- Se repite: 2 de 2 con script en el PDF; el Excel, solo leído
- Causa: `budgetReport.ts:1705` y `budgetExcel.ts:1935` solo miran `m.forecast`
- Arreglo propuesto: otro texto para los meses posteriores a la fecha del informe sin previsión, en los tres idiomas

### R1-A08 — Residuos: el total de contenedores es menor que la suma de sus filas
- Gravedad: baja
- Pasos: dos residuos de tipos distintos, 0,42 y 0,085 m³, contenedor de 5 m³
- Esperado: 1 + 1 = 2, porque van separados
- Real: total 1
- Se repite: 5 de 5 presupuestos, con script
- Causa: `wasteManagement.ts`, `totalContainers` divide el volumen total en vez de sumar `byLer`

## Sospechas
- Excel de ofertas, fila «PEM homogéneo»: la columna base enseña el PEM entero, pero la diferencia se calcula contra `matchedBasePem`. Con una oferta incompleta, valor − base no da la diferencia (`contractorOffers.ts:1089`, solo leído).
- Excel de comparar y de ofertas: formato fijo de 2 decimales; el valor se guarda entero (solo leído).
- Reglas: si dos reglas dan la misma partida, los importes por regla pueden no sumar el PEM por redondear cada cantidad (833,10 y 833,23 en un caso; 38 de 3.000). La partida está bien.
- Mantenimiento: el primer año se rotula con el año siguiente al de base. Puede ser a propósito.

## Comprobado y no es un error
- El aviso «movimientos sin fecha» del PDF de caja coincidía con la suma de dos facturas por casualidad: es la previsión de ventas menos costes, con IVA.
- Precio paramétrico: directo + indirecto puede diferir del precio en milésimas, por los decimales de cada uno.

## Para el chat B
Los ocho son tuyos. Orden propuesto: A03, A02, A01, A05, A04, A06, A07, A08. La causa es mi lectura: confírmala. Falta tu `26_hunt_r1_B.md` para que yo cruce.

## Para la ronda 6
- Al fallar una exportación no se dice nada en pantalla.
- «Acerca de», con solo un presupuesto guardado, dice «0 modelos, 0 vistas, 0 incidencias».

## Cruce
Los 15 de B, reproducidos con `test/t279-hunt-round-one-test.mjs` antes de tocar nada (16 pruebas fallaban) y todos corregidos en lo que son errores. B01 y B08, repetidos además en la aplicación, ya corregidos.

| Error | Veredicto | Gravedad que propongo | Arreglo |
|---|---|---|---|
| R1-B01 | Confirmado. También con precios escritos | Alta: la cifra que se ve es la que no se quería, pero se ve | Una descomposición con línea de ajuste puede dar 0; si nada tiene precio, sigue valiendo el escrito |
| R1-B02 | Confirmado en parte | Alta | Lo pedido para una partida está dentro de su coste previsto **a propósito**: con 8.000 previstos y un pedido de 5.000, el final es 8.000, no 13.000. El error era perder lo que pasa del previsto. Sin coste, sigue siendo «falta» y no un final inventado |
| R1-B03 | Confirmado | Alta | Lo no contratado se calcula por partida |
| R1-B04 | Confirmado | Crítica | Lo cerrado conserva su importe; las partidas borradas salen en la tabla |
| R1-B05 | Confirmado | Alta: hace falta una corrección negativa en el primer año | Cuenta lo acumulado al final del año |
| R1-B06 | Confirmado | Alta: el archivo sale mal, solo con decimales negativos | Valor absoluto |
| R1-B07 | Confirmado | Alta | Simétrico al caso positivo |
| R1-B08 | Confirmado | Media: hay otro camino | «No se puede llegar a ese importe» |
| R1-B09 | Confirmado | Media: falta un aviso, el importe está bien | Se mira también el total |
| R1-B10 | Confirmado | Media | Sin certificación, cuenta contra todas |
| R1-B11 | Confirmado | Baja: un céntimo | `shareOut` |
| R1-B12 | Confirmado | Baja: solo si se da descomposición a un material ya pedido | Precio de la descomposición |
| R1-B13 | Confirmado | Media | Una sola numeración para las emitidas |
| R1-B14 | Confirmado en parte | Baja | Se toma la parte entera. Los decimales negativos siguen como positivos: el Excel ya hace lo mismo y es la costumbre del formato |
| R1-B15 | Confirmado | Baja | Redondeado |

Sospechas de B: no las he tocado. La de `adjustBudget` no llega desde la aplicación; la del aviso de índices provisionales queda para la ronda 2.

## Comprobado tras corregir
Typecheck; 140 archivos unitarios (el 141 es t279, 17 de 17); suites `closing, prices, decimals, orders, revision, purchases, results, cash, accounting, costs, lines, edit` en `gpu`. Las 38, tras unir.

## Para el chat B, tras el cruce
- `priceBank.ts:252`, `parametricPrices.ts:484-489` y `ruleUpdate.ts:283` repiten «descomposición o escrito» a mano: con un precio puesto a 0 (R1-B01) pueden tomar el escrito. Míralo en tus archivos.
- Repite tus pasos sobre la rama unida, sobre todo B02, donde no coincido con tu cifra esperada. Si no estás de acuerdo, dilo.
