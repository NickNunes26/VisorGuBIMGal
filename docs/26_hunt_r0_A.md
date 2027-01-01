Estado: CORREGIDO (8e9de48)
# 26 — Ronda 0, chat A: errores medios y bajos de los seis informes antiguos

Rama `feat/bc3-5d`, commit de partida `bf867be`, 2026-12-31. Aplicación real en Chrome (modo `gpu`, en español, servidor de desarrollo) y scripts que llaman a las mismas funciones que la aplicación. Dos pasadas de los scripts y de la primera prueba de navegador; la segunda (B34-15, C34-08, C34-10, avisos, B3), una sola pasada.

## Línea base
- Typecheck: pasa.
- Tests unitarios: 139 de 139, en 64 s. Se saltan solos los del puente real (`t184`): sus modelos no están en esta carpeta.
- Suites de presupuesto en `gpu`: 38 de 38. `edit` falló en BE15 (velocidad) con tres grupos a la vez y pasó repetida sola.
- Sin pasar: `gl2`, `none` y las suites que no son de presupuestos.

## Resumen
| Gravedad | Siguen |
|---|---|
| Crítica, alta | 0 (las antiguas críticas y altas las comprueba B) |
| Media | 1 |
| Baja | 1 |

## Lista de comprobación
| Error antiguo | Hoy | Cómo |
|---|---|---|
| L7, L8, L9, L11, L12, L13, L14, L15 | Corregidos | Probados (L11: solo que los dos totales están disponibles; el texto en pantalla, solo leído) |
| L10, B1-18 parte B | Corregidos | Solo leído: la aplicación pasa a UTF-8 o pregunta |
| L16: `NUL`, bordillos, divisas | Corregidos | Probados |
| L16: byte suelto en UTF-8 | Corregido en archivos normales | Probado; con muy pocas letras acentuadas sigue leyéndose como ANSI |
| L16: GUID fuera de norma | **Sigue** | R0-A02 |
| L16: partidas alzadas, B1-13, B1-14, B1-15, B1-17, B1-20 | Corregidos | Probados |
| L16: 20.000 porcentajes con prefijos distintos | Sin cubrir | Caso artificial de rendimiento; no se ha medido |
| C34-08, C34-09, C34-10, C34-11, C34-12 | Corregidos | Probados |
| M1, B1, B2, B3 (Claude 5-6) | Corregidos | Probados |
| M2, B56-08 | Corregidos | Suite `tabs`, BT7 |
| M3, B56-12, B56-15 | Corregidos | Probados |
| M4 | Corregido | Solo leído: con certificaciones, el aviso ya las nombra |
| B4, B56-09 | Mejorados | Suite `window`, BW11; sin medir con varias certificaciones y plan |
| B34-09, B34-10, B34-15, B34-16, B34-18 | Corregidos | Probados (en B34-18, solo el detalle; la comparación, leída) |
| B34-11 | Corregido el número de círculos | Probado; línea de fecha y curva de un solo día, solo leído o sin cubrir |
| B34-12 | Corregido | Probados los meses y el redondeo; el aviso con importe negativo, leído |
| B34-13 | Corregido | Suite `budget`, B25 |
| B34-14 | **Sigue a medias** | R0-A01 |
| B56-10 | Corregido | Al restaurar la sesión, probado; al escribir, leído |
| B56-11 | Corregido | `t240` |
| B56-13 | Corregido el foco del diálogo | Probado; elegir filas con teclado, solo leído |
| B56-14 | Corregido | Probado |
| B56-16 | Corregido | Buscado en `gl.ts`: ya no está |
| B56-17 | Corregido | Suite `window`, BW8 |

## Errores
### R0-A01 — Un capítulo con una deducción sin programar dice que está en el plan más del 100 % (B34-14)
- Gravedad: media
- Pasos:
  1. Abrir un BC3 con un capítulo `01`, la partida `A` (1,24 × 1.000 €) y la deducción `B` (−5 × 100 €).
  2. Con un plan abierto, enlazar solo `A` a una tarea, al 100 %.
  3. Mirar «% en plan».
- Esperado: no más del 100 %, porque `B` está pendiente.
- Real: 1.240 / 740 = **167,6 %** en el capítulo. `B` ya dice 0,0 % y no −0,0 %.
- Se repite: 2 de 2
- Causa: `src/ui/components/cost/BudgetPanel.tsx:815` divide importes con signo. Con deducciones, el capítulo vale menos que lo programado.
- Parientes: los demás usos de `formatShare`, sin revisar uno a uno.
- Arreglo propuesto: pesar cada partida por su importe sin signo. Aquí: 1.240 / 1.740 = 71,3 %.

### R0-A02 — Un elemento con un GUID que no es de IFC se exporta sin enlace y sin decirlo (L16)
- Gravedad: baja
- Pasos: exportar a BC3 desde QTO un elemento con GUID `abc-123` (por script).
- Esperado: que cuente entre los elementos sin GUID.
- Real: «sin GUID» = 0. En el archivo sale `E1#abc-123`, y al leerlo queda como comentario, sin elemento.
- Se repite: 2 de 2
- Causa: `src/ui/viewer/qtoBudget.ts:502` no comprueba el GUID con `isElementId` (`bc3Read.ts:201`).
- Parientes: sin buscar.
- Arreglo propuesto: tratarlo como un elemento sin GUID. El archivo es de B (lo confirma en su informe).

## Sospechas
Fallan llamando a la función, pero no se ha encontrado cómo llegar desde la aplicación:
- B1-18 parte A: dos códigos que quedan iguales al cambiar letras o signos (30 € pasan a 40 €). Las exportaciones de la aplicación usan UTF-8 en ese caso, y al editar no se admiten esos signos.
- B1-19: `rootCode` igual al código de un capítulo. La aplicación no lo deja elegir.
- B34-17: `costMeter` falla si una tarea acaba antes de empezar. Según el informe antiguo, el plan corrige antes las fechas; no se ha vuelto a comprobar.
- B34-12 (redondeo): solo sale con importes inventados. Con un reparto real, el último día de obra ya da el total.

Aparte, B1-16: `2^3^2` da 64 (de izquierda a derecha) y no 512. No se ha comprobado si la norma dice algo; no se cuenta como error.

## Fuera del 5D
Nada.

## Para la ronda 6
- Con el panel a su altura inicial y dos avisos, solo se ven tres filas de la tabla.
- La fila de iconos de herramientas no tiene textos.

## Cruce
Sobre `bf867be`, repetido dos veces en la aplicación (Chrome, `gpu`, español) y con un script aparte.

### R0-B01 — Confirmado. Crítica, por un solo camino
| Camino | Resultado | ¿Avisa? |
|---|---|---|
| Proponer desde el plan: 25 % de 0,004 a 1.000.000 € | 0,004 = 4.000 €, el 100 % | **No** |
| Escribir 1,5 de 1 (0 decimales) | 1 = 100.000 € | Sí: «se ha redondeado a 1» |
| Escribir 0,015 de 0,01 | 0,01 = 1.000 € | Sí: «se ha redondeado a 0,01» |
| Importar 1,5 de 1 | 1 = 100.000 € | Sí: «El archivo suma 150.000 € y aquí son 100.000 €» |

- El informe de B dice «sin aviso», pero al escribir y al importar sí lo hay. Sin aviso, solo la propuesta, y solo si la partida mide menos que un decimal del presupuesto.
- El 50 % de los casos A y B (0,005 de 0,01; 0,5 de 1) no es un error: redondear ya da 0,01 y 1.
- Causa: la de B, `certifiedLines.ts:39`.
- **Arreglo de B: no sirve tal cual.** Una cantidad cambia al evaluarla otra vez: 4,3222 de 4,3247 da 4,32 y, después, 4,3247. En 200.000 casos al azar (semilla 12345) pasa en 8.558; con el código de hoy, en 1.589.
- Arreglo de A: la partida entera solo si la cantidad es la suya, o si las dos redondeadas dan lo mismo y no es 0. En los mismos casos: ninguno cambia. El 25 % de 0,004 queda en 0.

### R0-B02 — Confirmado. Media
- En la aplicación: 8 elementos con una copia; con otra copia oculta, 16.
- Los colores por coste no fallan: 8 elementos pintados.
- Causa: la de B, `budgetElements.ts:95`.

### Sospecha de B sobre B34-07 — No reproducida
Con la partida 03 elegida antes de comparar, al volver a «Partidas» se ven sus 8 muros y no «Difiere».

### Lo que B marcó «solo leída», probado en la aplicación
- A4: avisa (60 € en el archivo, 50 € aquí).
- B34-03: «Valor ganado» en € con el presupuesto en US$. La curva S con dos monedas, sin probar.
- B56-04: no queda forma de volver al presupuesto.
- B56-05: el botón está con solo un presupuesto guardado.
- B56-07: se llega a la última columna con 800 y 640 px; alineación de cabeceras, sin medir.
- B34-04 (escribir un negativo): sin probar en la aplicación.

Errores nuevos: ninguno.
Para la ronda 6: con solo un presupuesto guardado, «Acerca de» dice «0 modelos, 0 vistas, 0 incidencias» y no lo nombra.

## Corregido (hasta `8e9de48`)
- R0-B01, R0-B02 y R0-A01. Test: `t278` (5 casos, vistos fallar antes). Pasan el typecheck, los 140 archivos unitarios y, en `gpu`: `tabs`, `closing`, `orders`, `purchases`, `lines`, `results`, `cash`, `revision`, `accounting`, `budget`, `window` y `edit`. Repetidos los pasos de los tres errores en la aplicación.
- Límite: al escribir 1,5 de 1 queda 2 y el aviso habla del 200 %, pero no de que se ha redondeado.

## Para el chat B
1. Corrige R0-A02 en `src/ui/viewer/qtoBudget.ts`: contar como «sin GUID» lo que no pase `isElementId`, y no escribirlo tras `#`. Test desde `t314`, visto fallar antes. Sirve también buscar parientes en tus archivos.
2. No hace falta unir mi rama antes. Tu test y el mío (`t278`) se añaden los dos al final de la lista de `scripts/run-unit-tests.mjs`: si hay conflicto al unir, lo resuelvo yo.
3. Haz commit en `gemini/bc3-5d` y pon en tu informe `Estado: CORREGIDO (commit)`.
4. Yo uno las dos ramas y paso todas las suites. Después, une `feat/bc3-5d` y repite los pasos de R0-B01 y R0-B02 (paso 8). Escribe en tu informe si han desaparecido.
5. El arreglo de R0-B01 no es el que propusiste: el tuyo cambiaba una cantidad al evaluarla otra vez. La razón está en «Cruce».
