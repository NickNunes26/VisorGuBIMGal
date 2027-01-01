Estado: CORREGIDO (sin cruzar: el chat B está parado por su límite de uso)
# 26 — Ronda 3, chat A: uso completo de cada herramienta

Las dos mitades, porque el chat B está parado por su límite de uso. 5 errores: 3 medios (A01, A02, A04) y 2 bajos (A03, A05).

## Lista de comprobación
| Zona | Estado | Cómo |
|---|---|---|
| Textos del archivo que se ejecuten en memorias HTML | Probada con scripts | Nombres, códigos y textos con `<script>` e `<img onerror>`: pliego, residuos, calidad, seguridad y mantenimiento los escapan |
| Lo mismo en las páginas de los informes | Probada con scripts | Los 21 tipos |
| Fórmulas que vengan del archivo | Probada en el Excel; en el CSV de contabilidad, solo leída | El Excel las escribe como texto; el CSV les pone un apóstrofo |
| Asistente en modo local | Solo leído | No llega a la red: se para en la pantalla y otra vez en `assistantClient.ts` |
| Asistente en los otros modos | Solo leído | Lo enseñado y lo enviado salen de la misma función, `buildExternalPayload`; se añaden la pregunta y unas instrucciones fijas |
| Proponer, editar, borrar y exportar en cada herramienta | Probado con scripts y con las pruebas de navegador | Proponer dos veces no añade nada; al borrar una partida se van sus residuos y su carbono, y los controles, medidas y tareas se quedan sin enlace |
| Umbrales y textos legales | Cotejados con resultados de búsqueda del BOE, sin abrir el texto completo | RD 105/2008 art. 5.5, Ley 9/2017 art. 103.5 y Ley 7/2022 art. 30.2. RD 1627/1997: no consultado |
| Asistente en los tres idiomas | Probado con 57 frases | A04 y A05 |
| Modificados, pedidos, albaranes, facturas, gastos, libros y resultado en cualquier orden | Probado con scripts | 2.400 historias al azar de 14 pasos (semillas 1 a 3): cada modificado cambia lo previsto, los libros cuadran y por meses suman lo mismo, no se pierde gasto, y guardar y abrir da los mismos datos |
| Certificaciones: cerrar e importar | Probado en la ronda 2 | 8.000 casos |
| Revisión con su factura, plazos y costes, plantillas, adjuntos | Solo las pruebas automáticas que ya había | |

## Errores
### R3-A01 — El estudio de residuos no dice que también hay que separar por debajo de los umbrales
- Gravedad: media. «Por debajo del umbral» se entiende como que no hay que separar; la Ley 7/2022, art. 30.2, obliga desde el 1 de julio de 2022
- Arreglo: una nota bajo la tabla, en la pantalla y en los cuatro documentos

### R3-A02 — Insertar dos veces el capítulo de seguridad lo suma dos veces sin avisar
- Gravedad: media. El PEM pasó de 32.307,78 a 42.067,78
- Arreglo: aviso con el capítulo que ya hay, y el botón dice «Insertar otro capítulo»

### R3-A03 — El capítulo de seguridad cuenta como obra
- Gravedad: baja. El porcentaje sobre el PEM pasaba de 43,29 % a 30,21 % al insertarlo, y las propuestas sacaban residuos y controles de sus medidas

### R3-A04 — El asistente contesta con un resumen a una orden que no entiende
- Gravedad: media. «pon o IVE ao 10%», «set the price of H1 to 160.50», «pon la baja al 7%» o «borra la partida H1» no decían nada de la orden
- Arreglo: se entienden los artículos y «IVE», y lo que no se entiende lo dice

### R3-A05 — Las propuestas del asistente salen con «(vat)» y «120.5» en español y gallego
- Gravedad: baja

## Límites que quedan
- «Partidas cubiertas» de residuos, carbono y calidad sigue contando las del capítulo de seguridad.
- El asistente busca capítulos por código, no por nombre.
