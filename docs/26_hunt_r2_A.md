Estado: CORREGIDO (sin cruzar: el chat B está parado por su límite de uso)
# 26 — Ronda 2, chat A: archivos y datos

Rama `feat/bc3-5d`, 2027-01-01. Hecha con scripts que llaman a las mismas funciones que la aplicación. **Nada se ha repetido todavía en la aplicación.** Todos los archivos de prueba son inventados. La caza empezó antes de cerrar la ronda 1, porque el chat B está parado por su límite de uso.

## Resumen
| Gravedad | Número |
|---|---|
| Crítica | 1 (A01, corregida en `54c5f43`) |
| Alta | 2 (A02, A03) |
| Media | 7 (A04 a A10) |
| Baja | 7 (A11 a A17) |

A01 está en archivos de A. Las demás están en archivos de B.

## Lista de comprobación
| Zona | Estado | Cómo |
|---|---|---|
| Importar hojas de cálculo | Probada con scripts | 13 libros preparados a mano, 3 archivos rotos y 1.500 CSV al azar (semilla 88): ninguno cambia de PEM al guardar y abrir |
| Excel exportado | En parte | Fórmulas recalculadas con un evaluador propio en la ronda 1. En el Excel real no se ha podido: abre el archivo, pero se queda bloqueado (`0x800AC472`) |
| PDF exportado | Probado | 311 páginas de 21 tipos, en A4 y A3, vertical y horizontal, con textos muy largos. 37.696 textos: ninguno fuera de la hoja ni encima de otro. Un control con errores puestos a propósito sí se detecta. Medido en los SVG de las páginas, no en el PDF final. Dos páginas miradas |
| Medir sobre planos | Probado con scripts | 7 dibujos DXF, 1.500 PDF y 3 imágenes incrustadas |
| Memorias (pliego) | Solo leído | |
| Adjuntos y fotos | Leído, un caso probado | |
| Exportar certificaciones y ofertas en BC3 | Probado con scripts | 8.000 presupuestos al azar (semillas 41 y 42): exportar, leer y volver a emparejar da el mismo PEM, cantidades y líneas; 7.604 ofertas aplicadas dan el PEM previsto. Un control con errores puestos a propósito los detecta |
| Editar, deshacer y guardar (zona de B) | Probado con scripts | 2.754 cambios al azar (semilla 2027); de ahí sale A01 |
| BC3 y `.datos5d` dañados (zona de B) | Probado con scripts | 6.000 y 1.500 archivos: la lectura nunca lanza errores |

## Errores
### R2-A01 — Un porcentaje con factor se redondea como una medición
- Gravedad: crítica: el PEM es falso
- Pasos: partida de 10.000 y una línea `%G` con factor 1,5 y rendimiento 0,015, con 2 decimales en las mediciones
- Esperado: 10.225. Real: 10.200
- Causa: `bc3Read.ts:881` y `editBudget.ts:936`
- Corregido en `54c5f43`, con prueba en `t280`. Parientes en archivos de B, solo leídos: `budgetRules.ts:586` y `:631`

### R2-A02 — Algunos PDF se abren sin dibujo
- Gravedad: alta: el plano no se puede medir
- Pasos: abrir un PDF cuyo contenido comprimido acaba en el byte 0A o 0D
- Real: 13 de 13 sin ninguna línea; los otros 1.487, bien. Por azar le toca a 1 de cada 128 contenidos
- Causa: `pdfPlanReader.ts`, `parsePdfObjects` quita todos los saltos finales, también los que son datos. El aviso `unreadableStream` no se enseña
- Arreglo propuesto: usar `/Length` si es correcto y, si no, quitar un solo salto de línea

### R2-A03 — Un Excel con fórmulas sin resultado guardado se importa a precio 0 sin avisar
- Gravedad: alta
- Pasos: celda de precio con `<f>2+3</f>` y sin `<v>`, como la dejan algunas bibliotecas
- Esperado: 50, o un aviso. Real: PEM 0 y ningún aviso
- Causa: `xlsxReader.ts`, `extractCellValue` no mira `<f>`

### R2-A04 — Un Excel con celdas sin posición se lee vacío
- Gravedad: media: se ve que no hay nada, pero el archivo es válido (`r` es opcional en el formato)
- Esperado: PEM 65. Real: 0 filas
- Causa: `readXlsxRowsByColumnLetters` y `readXlsxTable` saltan las filas y las celdas sin `r`

### R2-A05 — Al importar, se pierde el segundo texto largo de un código repetido
- Gravedad: media
- Pasos: el mismo código, unidad, resumen y precio, con dos textos largos distintos
- Real: queda el primero y no se avisa
- Causa: `sameItemConcept`, en `spreadsheetBudget.ts`, no compara el texto

### R2-A06 — Medir sobre un plano borra la cantidad escrita a mano sin avisar
- Gravedad: media
- Pasos: partida de 100 con una línea que es solo un comentario; aplicar 5 m
- Real: 100 pasa a 5 y el PEM de 1.000 a 50. `replacedManualQuantity` es falso, así que no sale el aviso que sí hay para las partidas sin líneas
- Causa: `planMeasure.ts`, `hadManualNoLines` pregunta si hay líneas y no si suman

### R2-A07 — El multiplicador de una medición se puede multiplicar por mil
- Gravedad: media: solo probado en parte (`parseAmount` en español lee `2.756` como dos mil setecientos cincuenta y seis)
- Pasos: un multiplicador de 2,755 se enseña como `2.755`; cambiar la última cifra
- Causa: `PlanMeasureDialog.tsx` escribe `String(m.multiplier)`. Ya existe `formatEditable`

### R2-A08 — Bloques girados dentro de un bloque simétrico o con dos escalas
- Gravedad: media: con dos escalas cambia la medida
- Real: una línea de 2 mide 4 (escala 2 × 1 y giro de 90°). En un bloque simétrico la medida es buena, pero la línea sale en otro sitio
- Causa: `dxfPlanReader.ts`, el `INSERT` junta escalas y giros por separado; hace falta una matriz

### R2-A09 — El DXF mezcla el papel con el modelo
- Gravedad: media
- Real: lo dibujado en el espacio papel (código 67 = 1) sale con el modelo, a otra escala, y se puede medir
- Causa: `dxfPlanReader.ts` no lee el código 67

### R2-A10 — El DXF y el PDF se dejan cosas sin avisar
- Gravedad: media
- Real: las `SPLINE` del DXF no salen; una matriz de 3 bloques sale como uno; las imágenes de 1 bit o con paleta de un PDF no salen. Ningún aviso
- Causa: tipos no leídos en `dxfPlanReader.ts`; en `pdfPlanReader.ts` la imagen se descarta si no tiene los bytes esperados

### Bajas
| Número | Qué pasa | Dónde |
|---|---|---|
| R2-A11 | Una polilínea suavizada mide también sus puntos de control (110,5 en vez de 10) | `dxfPlanReader.ts`, `VERTEX` con 70 = 16 |
| R2-A12 | Las entidades con extrusión −1 no salen en simétrico | `dxfPlanReader.ts`, código 230 |
| R2-A13 | En un DXF que no es UTF-8, la capa `TABIQUERÍA` sale como `TABIQUER�A`, y ese nombre llega a la línea de medición | `PlanMeasureDialog.tsx`, `file.text()` |
| R2-A14 | `_x000D_` de Excel se queda escrito en los textos | `xlsxReader.ts` |
| R2-A15 | Precios con más de 2 decimales se redondean a 2; si la diferencia no pasa del 0,01 % no se avisa (188.290,42 pasa a 188.290,16) | `spreadsheetBudget.ts:1074` |
| R2-A16 | Un concepto con código `constructor` rompe los adjuntos del informe | `itemAttachments.ts`, `ensure` |
| R2-A17 | Se aceptan GUID sin comprobarlos (solo leído; lo vio B) | `spreadsheetBudget.ts` |

## Sospechas
- Unos pocos BC3 dañados a propósito cambian de PEM al guardar, o no se pueden volver a abrir: 24 de 5.446. Los que se han mirado son restos sin un capítulo raíz legible.
- `certifiedLines.ts:117` (A) redondea como medición un porcentaje con factor y con líneas. Solo leído.
- PDF: la página girada (`/Rotate`) y las imágenes giradas no se tienen en cuenta. Solo leído.
- `RevisionView.tsx:125` (A): la señal de índice provisional se va cuando los importes se compensan. Lo dijo B.

## Comprobado y no es un error
- Dos partidas con el código numérico 1.1 (una era 1.10) no se juntan: la segunda pasa a `1.1_2` con aviso.
- Un DXF sin unidades se toma en metros, y el código enseña un aviso (solo leído).
- Rehacer puede dejar los costes en otro orden; los valores son los mismos.

## Para la ronda 6
- En A4 vertical, los códigos de más de unos 12 caracteres salen cortados, y varias partidas pueden parecer la misma.


## Corrección
A02 a A17 corregidos en los archivos de B por el chat A, con pruebas en `t282` que fallan con el código anterior. Repetidos en la aplicación real: A02, A09, A10, A13 y A18. Los demás, solo con pruebas.

### R2-A18 — Una imagen girada en un PDF se ve sin girar y deformada
- Gravedad: alta: un plano escaneado y girado se mide mal
- Causa: `pdfPlanReader.ts` solo guardaba el rectángulo de la imagen. Tampoco se leía `/Rotate` de la página

### R2-A19 — En el Excel de ofertas, una diferencia no es con la cifra de al lado
- Gravedad: media
- Causa: `contractorOffers.ts`: la fila con medición base compara con lo ofertado, pero enseñaba el PEM de todo el presupuesto

## Límites que quedan
- Imágenes de PDF con paleta, CMYK, CCITT o JBIG2: no se leen, y se avisa.
- Sombreados (HATCH) de DXF: no se leen y no se avisa, porque casi todos los dibujos los tienen y su contorno suele estar dibujado.
- Lo certificado en parte de un porcentaje se redondea con los decimales de las mediciones.
- Excel real: sin probar.
