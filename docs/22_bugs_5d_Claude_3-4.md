# 22 — Errores 5D/BC3, áreas 3 y 4 (presupuesto y 3D, presupuesto y plan)

- **Autor:** Claude
- **Fecha:** 2026-12-30
- **Rama:** `feat/bc3-5d`, commit `e2bc5ce`. No se ha cambiado código, pruebas ni otros documentos.
- **Método:** aplicación real en Chrome (WebGL2) con un servidor Vite propio, y scripts que llaman al dominio. Las cifras esperadas se han calculado aparte. Cada error se ha reproducido al menos dos veces.
- **¿Está en `main`?** Ninguno: `main` no tiene presupuesto, `cost_links`, `actual_cost` ni costes en la línea base. Comprobado en el código de `main`, sin ejecutarlo.
- **Capturas:** carpeta temporal, no conservada.

## Resumen

| Id | Gravedad | Error |
|---|---|---|
| C34-01 | Crítica | Escribir `0.500` certifica 500: importe × 1000 sin aviso |
| C34-02 | Crítica | La comparación con el modelo inventa diferencias de dinero |
| C34-03 | Alta | Mismo código en dos capítulos: cada partida se compara con todos los elementos |
| C34-04 | Alta | El coste real de una tarea que no está en la línea base no entra en AC ni en CPI |
| C34-05 | Alta | Una tarea enlazada después de la línea base no cuenta y no se avisa |
| C34-06 | Alta | El PV «congelado» cambia al editar el calendario |
| C34-07 | Alta | IFC reexportado: el panel encuentra los elementos; la comparación y los colores, no |
| C34-08 | Media | Mismo modelo dos veces con la última copia oculta: «Aislar» vacía la escena |
| C34-09 | Media | «Resaltar diferencias» sigue en el 3D al elegir otra partida |
| C34-10 | Media | El valor ganado en euros se muestra en dólares |
| C34-11 | Media | Sustituir la línea base conserva costes de otro presupuesto |
| C34-12 | Baja | Cambiar un reparto importado que suma más de 1 borra el enlace |

---

## Errores probados

### C34-01 — Escribir `0.500` certifica 500 (crítica)

**Pasos**
1. Aplicación en español. Abrir `test/fixtures/generated/building-5d.bc3`.
2. «Certificaciones» → «Nueva».
3. En «A origen» de la partida 01.01 (4,320 m³ a 86,88 €), escribir `0.500`.

**Esperado:** 0,5 m³ = 43,44 €, o rechazar el texto. Un grupo de millares no empieza por cero, así que `0.500` no puede ser 500.

**Actual:** 500 m³, **43.440,00 €**, 11.574,1 % de la partida y 166,8 % del presupuesto. No sale ningún aviso.

**Evidencia**

| Se escribe (español) | Campo | Se guarda |
|---|---|---|
| `0.500` | A origen | 500 |
| `0,500` | A origen | 0,5 (bien) |
| `0.5` | A origen | 0,5 (bien) |
| `0.500` | Coste real | 500 |
| `1234.500` | Coste real | 1.234.500 |

- Captura: `V-cert.png`.
- En inglés pasa lo mismo con la coma (`0,500` → 500; `1234,567` → 1234567), probado solo en el dominio.

**Causa probable:** `src/ui/components/cost/costFormat.ts:35-38`. Se comprueban los grupos detrás del separador, pero no el primero.

**Corrección:** aceptar millares solo si el primer grupo es `[1-9]\d{0,2}`; si no, leer el separador como decimal. Conviene avisar al certificar más del 100 %.

### C34-02 — La comparación con el modelo inventa diferencias de dinero (crítica)

**Pasos**
1. Abrir `building-5d.ifc`.
2. Abrir un BC3 cuyas líneas con GUID miden exactamente lo mismo que el modelo, con los casos de la tabla (precio 100 €/m²).
3. «Comparar con el modelo».

**Esperado:** impacto 0 €. Según `docs/21` §6, lo medido en líneas sin GUID no es de ningún elemento, y el factor de una partida multiplica su medición.

**Actual:** «0 coinciden, 5 difieren, **Impacto neto: +11.616,00 €**» en un presupuesto de 20.112,00 €.

| Caso | Presupuesto | Modelo según la app | Diferencia falsa |
|---|---|---|---|
| Losa de 80 m² repartida en dos fases, 40 + 40 | 40 y 40 | 80 y 80 | +4.000 € dos veces |
| Muro de 28 m² con GUID + 5 m² sin GUID | 33 | 28 | −500 € |
| Muro de 28 m² con factor 1,05 | 29,4 | 28 | −140 € |
| Losa de 80 m² menos un muro de 21,28 m², con GUID en la línea que resta | 58,72 | 101,28 | +4.256 € |

El caso del factor es discutible: puede ser útil ver la merma, pero no debería figurar como error del modelo.

**Evidencia:** misma salida dos veces en la aplicación; cada caso, repetido aparte en el dominio. Captura: `A-compare.png`.

**Causa probable:** `src/domain/cost/compareQuantities.ts:244-270`. Suma la cantidad completa de cada GUID, sin signo ni reparto, y la compara con toda la medición de la partida.

**Corrección:** comparar solo lo medido en líneas con GUID, con su signo y sin el factor. Repartir el elemento entre las partidas que lo miden, y mostrar aparte lo medido sin GUID.

### C34-03 — Mismo código en dos capítulos: cada partida recibe todos los elementos (alta)

**Pasos**
1. BC3 con dos capítulos (Planta baja y Planta primera). Los dos contienen la partida `03.01`, 98,56 m² a 38,75 €, sin GUID.
2. Abrir `building-5d.ifc`: sus 8 muros (197,12 m²) llevan `BC3 = 03.01`.
3. «Comparar con el modelo».

**Esperado:** 98,56 + 98,56 = 197,12, así que la diferencia es 0. Si no se sabe de qué capítulo es cada muro, hay que decirlo y no dar un importe.

**Actual:** 197,12 en cada partida. **Impacto neto: +7.638,40 €**, el 100 % del PEM.

**Evidencia:** dos veces en la aplicación. Captura: `E-two.png`.

**Causa probable:** `src/ui/components/cost/budgetTools.ts:75-87`. `guidsByProperty` busca por código sin mirar si se repite. `proposeCostLinks` sí lo comprueba.

**Corrección:** excluir los códigos repetidos, o compararlos juntos, y marcarlos como ambiguos. El contrato dice además que la propiedad `BC3` «no da cantidad».

### C34-04 — El coste real de una tarea que no está en la línea base no entra en AC ni en CPI (alta)

**Pasos**
1. Plan con T1 enlazada (739,82 €). Guardar la línea base.
2. T1: 100 % y coste real 739,82 €.
3. Añadir la tarea «Agotamiento imprevisto»: 100 % y coste real 10.000 €.
4. Abrir «Seguimiento».

**Esperado:** AC = 739,82 + 10.000 = 10.739,82 €; CPI = 739,82 / 10.739,82 = 0,07. Como mínimo, un aviso de los 10.000 € que faltan.

**Actual:** **AC 739,82 € y CPI 1,00**. No se avisa de que falten.

**Evidencia:** dos veces en la aplicación. Captura: `D-extra.png` (columna «Coste real» con 10.000,00 y «CPI 1,00» abajo).

**Causa probable:** `src/domain/schedule4d/earnedValue.ts:119-136`. Solo recorre las tareas de la línea base.

**Corrección:** sumar a AC los costes reales de todas las tareas, con valor ganado 0 si no están en la línea base, e indicar cuántas son.

### C34-05 — Una tarea enlazada después de la línea base no cuenta y no se avisa (alta)

**Pasos**
1. Plan de ejemplo con solo T1 enlazada (739,82 €). Guardar la línea base.
2. Enlazar la partida 02.02 (10.254,20 €) a T3.
3. T1 y T3 al 100 %. Fecha de estado: 26/02/2027.
4. Abrir «Seguimiento».

**Esperado:** el aviso de tareas con coste que no está en la línea base. Ya existe, pero no salta.

**Actual:** presupuesto, PV y EV de 739,82 € y SPI 1,00. Los 10.254,20 € de trabajo hecho no aparecen.

**Evidencia:** dos veces en la aplicación. Captura: `D-ev.png`.

**Causa probable:** `src/domain/schedule4d/tracking.ts:43` congela un 0 en las tareas sin enlace, y `earnedValue.ts:143` solo avisa si el coste congelado es `undefined`.

**La prueba no lo detecta:** `t237:103` solo cubre una tarea que falta en la línea base, no una congelada a 0.

**Corrección:** no congelar coste en las tareas sin partida, o contar también en el aviso las que tienen 0 congelado y coste ahora.

### C34-06 — El PV «congelado» cambia al editar el calendario (alta)

**Pasos**
1. T1 del 11 al 15 de enero de 2027 (5 días laborables, 739,82 €). Guardar la línea base.
2. Fecha de estado: 13/01/2027.
3. Marcar como festivos el 12 y el 13 de enero.

**Esperado:** 3/5 × 739,82 = 443,89 € antes y después. `docs/21`: «Coste previsto (PV): se congela al guardar la línea base».

**Actual:** el PV baja de 443,89 € a **246,61 €** (1/3), aunque las fechas congeladas son las mismas. El SPI cambia sin que nadie toque el avance ni la línea base.

**Evidencia:** dos veces en la aplicación, aplicando los festivos desde el estado del plan y no desde el diálogo de calendario. En el dominio, una tarea de 1.000 € y 10 días pasa de 500 a 285,71 €, o a 714,29 € si los festivos son posteriores a la fecha de estado.

**Causa probable:** `src/domain/schedule4d/earnedValue.ts:125` reparte con el calendario actual.

**Corrección:** guardar en la línea base el calendario de cada tarea y usarlo para el PV.

### C34-07 — IFC reexportado: el panel encuentra los elementos; la comparación y los colores, no (alta)

**Pasos**
1. Copiar `building-5d.ifc` cambiando los GUID y dejando la propiedad `BC3`.
2. Abrir la copia y `building-5d.bc3`.
3. Elegir la partida 03.01. Después, comparar y colorear por coste y por certificación.

**Esperado:** el mismo criterio en todas partes. `docs/21`, tabla de riesgos: «Decir cuántos no se encuentran; reenlazar por la propiedad BC3».

**Actual**

| Dónde | Resultado |
|---|---|
| Panel de la partida | «8 elementos en el modelo», encontrados por su propiedad `BC3` |
| Comparación | 0 coinciden, 7 «Falta en 3D», 1 sin enlazar |
| Color por certificación | Los 36 elementos, «Sin partida enlazada» |
| Color por coste | Los 36 elementos, «Sin coste enlazado» |

**Evidencia:** dos veces en la aplicación. Captura: `E-reexport.png`.

**Causa probable:** `src/ui/components/cost/budgetTools.ts:83` descarta la propiedad si la partida tiene algún GUID, aunque no esté en el modelo. `src/ui/viewer/budgetElements.ts:91-107` sí la usa. Los colores por coste no la reciben (`budgetTools.ts:182`).

**Corrección:** usar una sola función para buscar los elementos. Donde no haya cantidad fiable, decir «encontrado por propiedad» en vez de «Falta en 3D».

### C34-08 — Mismo modelo dos veces con la última copia oculta: «Aislar» vacía la escena (media)

**Pasos**
1. Abrir `building-5d.ifc` dos veces y `building-5d.bc3`.
2. Ocultar la segunda copia.
3. Elegir la partida 02.02 y pulsar «Aislar».

**Esperado:** los 2 forjados de la copia visible.

**Actual:** el panel dice «2 elementos en el modelo», pero no se pinta ninguno visible y «Aislar» deja la escena vacía. Los 2 elementos aislados son de la copia oculta.

**Evidencia:** dos veces (partidas 01.01 y 02.02). Capturas: `B-hidden-last.png`, `R-iso.png`.

**Causa probable:** `src/ui/viewer/budgetElements.ts:86-94`. Elige siempre el último modelo abierto, sin mirar si está visible.

**Corrección:** preferir los modelos visibles, o pintar y aislar todas las copias.

### C34-09 — «Resaltar diferencias» sigue en el 3D al elegir otra partida (media)

**Pasos**
1. Abrir `building-5d.ifc` y su BC3. Comparar y pulsar «Resaltar diferencias en 3D».
2. Volver a «Partidas» y elegir la 03.01 (muros).

**Esperado:** los 8 muros coloreados: el selector dice «Partida elegida».

**Actual:** siguen pintados los 2 forjados con la leyenda «Difiere».

**Evidencia:** dos veces en la aplicación, con dos presupuestos distintos. Captura: `R-stuck.png`.

**Causa probable:** `src/ui/components/cost/budgetTools.ts:170-177`. `shown()` tiene prioridad y no se limpia al elegir una partida.

**Corrección:** llamar a `setShown(null)` al cambiar de partida o salir de la comparación.

### C34-10 — El valor ganado en euros se muestra en dólares (media)

**Pasos**
1. Guardar una línea base con un presupuesto en EUR. T1 al 100 %.
2. Abrir el mismo presupuesto con la moneda `USD` en `~K`.

**Esperado:** «739,82 €» en la columna «Valor ganado», porque sale de la línea base.

**Actual:** la columna dice **«739,82 US$»** y «Seguimiento» dice «739,82 €» para la misma cifra.

**Evidencia:** dos veces en la aplicación.

**Causa probable:** `src/ui/components/gantt/GanttTimeline.tsx:477` usa la moneda del presupuesto abierto en todas las columnas.

**Corrección:** usar la moneda de la línea base en «Valor ganado» y avisar si no coincide con la del presupuesto.

### C34-11 — Sustituir la línea base conserva costes de otro presupuesto (media)

**Pasos**
1. T1 enlazada a 01.01. Guardar la línea base (375,32 €).
2. Abrir un presupuesto que no tiene esa partida. La aplicación avisa de «1 enlace del plan es de una partida que no está en este presupuesto».
3. «Seguimiento» → sustituir la línea base.

**Esperado:** coste 0 o sin coste, o un aviso de que se conservan los anteriores.

**Actual:** la línea base lleva la fecha de hoy y T1 sigue con 375,32 €, del presupuesto anterior. No se avisa.

**Evidencia:** dos veces en la aplicación.

**Causa probable:** `src/App.tsx:521`. Los costes son `null` si no hay ningún enlace válido, y `tracking.ts:43` lo toma como «no hay presupuesto abierto».

**Corrección:** distinguir «sin presupuesto» de «presupuesto sin enlaces».

### C34-12 — Cambiar un reparto importado que suma más de 1 borra el enlace (baja)

**Pasos**
1. Importar un plan JSON con T1 y T8 enlazadas a 04.02, las dos con `share: 1`. Se muestran como 50 % y 50 %.
2. Escribir 40 en T1.

**Esperado:** T1 al 40 %.

**Actual:** T1 pierde el enlace y T8 pasa al 100 % (1.200,00 €). Se puede deshacer. Desde la aplicación no se ha encontrado otra forma de llegar a ese reparto.

**Evidencia:** dos veces en la aplicación.

**Causa probable:** `src/domain/cost/costTasks.ts:94-102`. Usa los repartos sin normalizar, y la pantalla los muestra normalizados.

**Corrección:** normalizar los repartos al importar, o en `withShare`.

---

## Prueba frágil

`t226` falló una vez en «bounded» (límite de 20 s, `test/t226-bc3-read-test.mjs:264`) con el procesador al 100 %. Al repetirla pasó, 13 de 13. Mide la carga del equipo además del código.

## Probado y correcto

**Cálculo**
- 400 planes al azar contra un cálculo propio día a día: coste al reproducir, curva S, PV y EV, sin diferencias en 9.600 días. Incluye festivos, calendarios propios, duración cero y costes negativos.
- Reparto del presupuesto en el ejemplo y en los 8 BC3 reales: enlazado + sin enlazar = total.
- Hito con coste: cuenta entero en su día.

**Ida y vuelta**
- JSON y XML de MS Project conservan enlaces, costes reales y costes congelados, también con dos líneas base.

**3D**
- Un IFC real con su BC3: 5 partidas coinciden (−0,21 € en total) y las otras 5 se declaran sin medición fiable.
- Puente real, de mediciones a BC3 y vuelta: 15 de 15 partidas coinciden, 15 enlazadas y repartos que suman 1.
- Cerrar un modelo a mitad de comparación: sin error y sin resultado parcial.
- El color por clase del usuario vuelve al dejar los colores del presupuesto.

**Planificador**
- Deshacer un cambio de reparto y los enlaces automáticos.
- Ventana propia en inglés: `1,250` → 1250 y `1,250.50` → 1250,5. Vuelve a acoplarse.

**Pruebas del repositorio**
- `tsc` sin errores; `t225` a `t238` pasan (`t226`, a la segunda).
- Suite `budget` en `gl2`: 24 de 24. Un primer intento con `run.mjs` no llegó a empezar: venció la espera de carga con el equipo saturado.

## No probado

- WebGPU y el modo sin gráficos: todo se ha visto en WebGL2.
- La aplicación de escritorio.
- Abrir el XML exportado en MS Project: solo se ha leído con la propia aplicación.
- El diálogo de calendario para C34-06.
- Las demás suites de navegador, incluida `gantt`.
- Nivelación de recursos con costes.
- Rendimiento con presupuestos y planes grandes a la vez.

## Sospechas sin confirmar

- **Color al reproducir el 4D:** con «Color 3D: Coste», el modelo sigue con los colores del presupuesto. Parece intencionado, pero no se avisa y tapa la simulación.
- **Nombres de las líneas base:** al pasar por el XML, «Contrato» y «Modificado» vuelven como «Línea base» y «Línea base 1». Visto en el dominio; no se ha comprobado si se avisa ni si pasa en `main`.
- **Partida con medición 0 y GUID:** por el código, nunca llegaría a «certificada» en los colores.
- **Tarea de demolición como única candidata:** por el código, el enlace automático podría darle el coste de construir.
