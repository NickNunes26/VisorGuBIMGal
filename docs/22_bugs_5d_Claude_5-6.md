# 22 — Errores de BC3 y 5D. Claude, áreas 5 (certificaciones) y 6 (todo a la vez)

**Fecha:** 2026-12-30. **Rama:** `feat/bc3-5d` en `e2bc5ce`, con los cambios sin commit que ya había.
**Resultado:** 14 errores: 2 críticos, 4 altos, 4 medios y 4 bajos. No se ha corregido nada.

Todos están reproducidos dos veces o más, salvo donde se dice otra cosa. Todos son de esta rama: en `main` no existe ninguna de estas pantallas. El caso de las dos pestañas (A3) usa un modo de guardar que `main` ya tenía para el plan y las vistas.

**Cómo se probó.** Aplicación real en Chrome sin ventana, con teclado de verdad (CDP), sobre un paquete hecho con el mismo código fuente sin cambios. Las cifras esperadas están calculadas a mano. El equipo estaba saturado por otros programas: los tiempos son orientativos.

**Capturas** (carpeta temporal, no conservada).

**Presupuesto mínimo «ref»**, que usan varios casos: capítulo `01#`, partida `X` «Zanja», 100 m a 10, PEM 1.000, sin porcentajes en `~K`.

```text
~V|x|FIEBDC-3/2020|t||ANSI|~K||0\0\0\0\0|~C|R##||Obra A|1000|~D|R##|01#\1\1\|~C|01#||Cap 1|1000|~D|01#|X\1\100\|~C|X|m|Zanja|10|
```

---

## Críticos

### C1. `0.125` se guarda como 125: la cantidad y el dinero salen por mil

**Pasos.** Interfaz en español. Abrir `building-5d.bc3` → Certificaciones → Nueva. En «A origen» de `04.02` (1 u a 1.200 €) escribir `0.125` y pulsar Tab.

| Idioma | Se escribe | Se guarda | Esperado |
|---|---|---|---|
| es, gl | `0.125` | 125 | 0,125 |
| gl | `0.750` | 750 | 0,75 |
| en | `0,125` | 125 | 0.125 |
| es | `1234.567` | 1.234.567 | 1.234,567 |
| es, «Coste real» del planificador | `0.500` | 500 | 0,5 |

**Esperado.** 0,125 × 1.200 = **150,00 €**. **Real:** **150.000,00 €** certificados en un presupuesto de 26.048,91 € (575,8 %), sin aviso.

**Por qué es un error y no una duda.** `1.250` es ambiguo, y el comentario de `parseAmount` lo dice. `0.125` y `1234.567` no lo son: ningún número con separador de miles empieza por `0.` ni lleva cuatro cifras antes del primer punto. Es fácil que pase: el punto del teclado numérico.

**Causa.** `src/ui/components/cost/costFormat.ts:38`: `whole` solo mira que detrás haya tres cifras. `t237` prueba `0,125` en español, pero no `0.125`.
**Arreglo.** Tratarlo como miles solo si lo de delante es `[1-9]\d{0,2}`. Aparte, avisar cuando lo certificado pasa de la medición.

### C2. Importar una certificación pierde cantidades y dice que ha ido bien

**Pasos.** Abrir «ref». Importar una certificación (`~V` tipo 3) con `X` en dos capítulos: 30 m en `01#` y 20 m en `02#`, que el presupuesto no tiene.

**Esperado.** 50 m = **500**, que es el total del archivo, o un aviso de lo que no encaja. **Real:** 20 m = **200**. El mensaje es solo «Importada como n.º 1.».

**Causa.** `src/domain/cost/certification.ts:359-369`. Si la ruta no existe, se busca por código. Si el código es único en el presupuesto, `quantities[target.id] = …` **sustituye** lo que ya había en vez de sumar.

**Variante, misma función (probada en Node).** El presupuesto tiene `X` dos veces en un capítulo (`A/X` 100 m y `A/X#2` 50 m). El archivo solo trae la segunda, porque la primera no se ha certificado. Se asigna a la primera, sin aviso.

**Arreglo.** Sumar cuando varias partidas llegan al mismo destino, y contarlas en el aviso. Con códigos repetidos, usar la posición de `~M`. Comparar siempre el PEM del archivo con el importado y enseñar la diferencia.

---

## Altos

### A1. Abrir un archivo mientras se restaura la sesión borra las certificaciones para siempre

**Pasos.** Presupuesto de 60.000 partidas (28 MB) con una certificación. Recargar la página. Mientras dice «Leyendo…», abrir un BC3: otro o **el mismo**.

**Esperado.** Las certificaciones siguen, o se ofrece «Volver a él», como al cambiar de presupuesto en cualquier otro momento. **Real:** 0 certificaciones, sin aviso y sin deshacer. A los 80 ms se guarda la lista vacía, y tras otra recarga siguen perdidas.

**También sin prisas (probado en Node).** Si la restauración falla y el usuario abre el archivo a mano, pasa lo mismo: 0 certificaciones.

**Alcance.** La ventana dura lo que tarda la lectura: segundos en un archivo grande, casi nada en uno pequeño.

**Causa.** `src/ui/stores/budgetStore.ts:92`. Durante la restauración, las certificaciones solo están en el parámetro `kept` de `load`. Al abortarla, `lost()` (línea 50) no ve ninguna.
**Arreglo.** Poner en el almacén lo restaurado (`source` y `certifications`) antes de leer, o guardarlo en `undo` al abortar o fallar.

### A2. Las certificaciones de una obra pasan a otra, con otros precios y sin aviso

**Pasos.** «ref» con certificaciones de 200 y 500. Abrir otro BC3 de **otra obra** que también tiene `01#`/`X`, ahora «Hormigón», m³, a 500.

**Esperado.** Lo que dice el propio código: «another budget has nothing to do with them». **Real:** la obra nueva aparece con **25.000 certificados (35,7 %)**, sin aviso y sin «Volver a él». Captura: `u4-other.png`.

**Causa.** `src/ui/stores/budgetStore.ts:59`. `fits` acepta el archivo con **una sola** ruta en común. Con códigos como `01/01.01`, o de la misma base de precios, es lo normal.

**Misma causa, en una versión nueva de la misma obra (probado en Node).** Si el precio pasa de 10 a 14, una certificación ya emitida de 500 pasa a valer 700, sin decirlo. El contrato de `docs/21` §6 pide conservarla, pero no menciona el cambio de importe.

**Arreglo.** Exigir también la misma obra (código y título de la raíz) y la misma unidad, o preguntar. Ofrecer siempre «Volver a él». Avisar si cambia el importe de lo ya certificado.

### A3. Con dos pestañas, la última que guarda borra las certificaciones de la otra

**Pasos.** Pestaña A: presupuesto con la certificación 1. Abrir la pestaña B, que la restaura. En A, crear la 2. En B, cambiar una cantidad de la 1. Recargar A.

**Esperado.** Siguen las dos, o hay un aviso de conflicto. **Real:** solo queda la 1. Ninguna pestaña avisa.

**Causa.** `src/ui/stores/sessionSync.ts:157` guarda el registro `budget` entero, sin mirar si otra pestaña lo ha cambiado. Es el mismo modo que ya usaba `main` para el plan (leído, no probado allí).
**Arreglo.** Llevar un número de versión en el registro y no escribir si no coincide, o avisar a las otras pestañas con `BroadcastChannel`.

### A4. Una certificación con otros precios se importa por otro importe, sin decirlo

**Pasos.** Abrir «ref» (X a 10). Importar una certificación tipo 3 con 50 m a **12**, total escrito **600**.

**Esperado.** Aplicar los precios del presupuesto puede ser correcto, pero hay que enseñar los dos totales, como se hace con `stated` y `pem` (`docs/21` §6). **Real:** «A origen: 500,00» y «Importada como n.º 2.».

**Causa.** `src/ui/components/cost/budgetTools.ts:277`: el mensaje no compara `result.value.amounts.pem` con el importe evaluado.
**Arreglo.** Compararlos y avisar con las dos cifras. Cubre también C2.

---

## Medios

### M1. «Limpiar sesión» no borra el presupuesto si tenía certificaciones

**Pasos.** Presupuesto con una certificación → Acerca de → Limpiar sesión.
**Esperado.** `docs/21` §8: «"Limpiar sesión" borra también el presupuesto». **Real:** aparece «El presupuesto anterior tenía certificaciones… Volver a él». Al pulsarlo vuelve entero, y se guarda otra vez en disco. Importa en un equipo compartido. Captura: `u5-cleared.png`.

El aviso y el presupuesto en memoria salieron en 3 de 3 intentos. La vuelta a disco tras recargar, en 2 de 3; en el otro se recargó a los 0,5 s, quizá antes de guardar.

**Causa.** `src/ui/stores/sessionSync.ts:312` llama a `close()`, que conserva `undo`.
**Arreglo.** Llamar también a `dismissUndo()`. En ese diálogo, el resumen tampoco cuenta el presupuesto guardado («0 modelos, 0 vistas, 0 incidencias»).

### M2. Poner un número de certificación que ya existe no hace nada, y el campo dice lo contrario

**Pasos.** Con las certificaciones 1 y 2, elegir la 2, escribir `1` en «Certificación n.º» y pulsar Tab.
**Esperado.** Aviso, y el campo vuelve a 2. **Real:** el campo se queda en **1**, la lista dice **N.º 2** y no hay aviso. El archivo se exporta como 002. Captura: `u1-dup.png`.
**Causa.** `src/ui/components/cost/BudgetToolViews.tsx:204` ignora el `false` de `putCertification`.
**Arreglo.** Si devuelve `false`, avisar y restaurar el valor del campo.

### M3. «Proponer» baja lo escrito a mano en partidas que solo están en parte en el plan

**Pasos (probado en Node con `proposal`).** Partida de 100 m con el 50 % enlazado a una tarea al 50 %. A origen, a mano: 80 m. Proponer.
**Esperado.** El comentario de `proposal` dice que lo que no está en el plan conserva su valor, porque alguien pudo escribirlo. **Real:** 80 pasa a **25**, sin aviso. Se puede deshacer.
**Causa.** `src/ui/components/cost/budgetTools.ts:105`: solo se respetan las partidas sin ninguna tarea.
**Arreglo.** Decir cuántas partidas bajan, o no bajar las que tienen parte sin programar.

### M4. Si el navegador no puede guardar, el aviso no habla de las certificaciones

**Pasos.** Certificación con 0,5 u ya guardada. Hacer que IndexedDB rechace la escritura (`QuotaExceededError`, simulado). Cambiar a 1 u y recargar.
**Esperado.** Saber que se van a perder cambios. **Real:** el aviso dice «habrá que abrirlo otra vez en la próxima sesión». No es así: vuelve solo, con el valor **antiguo** (0,5).
**Causa.** Texto de `cost.notSaved`; aviso en `src/ui/components/cost/BudgetPanel.tsx:264`.
**Arreglo.** Si hay certificaciones, decir que los últimos cambios no están guardados y ofrecer exportarlas.

---

## Bajos

### B1. Escribir una fecha con el teclado gasta muchos pasos de deshacer

Escribir `15032028` en «Fecha» añade **7** pasos al historial, que guarda 50. Deshacer pasa por fechas intermedias, y siete fechas casi lo llenan y echan los cambios de cantidades.
**Causa.** `src/ui/components/cost/CertificationPanel.tsx:65`: Chrome lanza `change` en cada tecla. **Arreglo.** Guardar al salir del campo, o unir los cambios seguidos de fecha en un paso.

### B2. El botón de avisos no hace nada en «Comparar» y «Certificaciones»

Al pulsar «1 aviso» en Certificaciones, `aria-expanded` pasa a `true`, pero la lista no aparece. En «Comparar» es el mismo código (leído, no probado).
**Causa.** `src/ui/components/cost/BudgetPanel.tsx:327-329`: la lista solo se pinta en «Partidas». **Arreglo.** Sacarla de ese bloque.

### B3. En ventanas estrechas la tabla de certificaciones se corta sin barra de desplazamiento

Con 800 px se corta «%». Con 640 px no se ve ni «Importe» ni «%», y no se puede llegar a ellos. Con 800 × 600 y la altura inicial no se ve ninguna fila. Capturas: `u6-w800.png`, `u6-w640.png`.
**Causa.** `src/ui/components/cost/CertificationPanel.module.css:88` (`overflow: hidden`) con columnas fijas en la línea 94. **Arreglo.** `overflow-x: auto` y un alto mínimo.

### B4. Con 60.000 partidas, cada cantidad certificada para la página cerca de 1 s

Cinco cambios seguidos: 0,9 a 1,4 s bloqueados cada uno. `evaluateCertification` sola gasta de 0,5 a 1,5 s de CPU. Se midió con el equipo saturado: sin carga será menos.
**Causa.** `src/domain/cost/certification.ts`: cada cambio recorre dos veces el árbol entero y crea todas las filas. **Arreglo.** Recalcular solo la partida y sus capítulos, y guardar en memoria lo de la certificación anterior.

---

## Probado y correcto

- **Exportar e importar certificaciones** al 100 %, 50 % y 33,3 % con los ocho BC3 reales y el de ejemplo: mismas cantidades, mismo PEM, número y fecha. `brises` no tiene precios: ahí solo se comprueban las cantidades.
- **Cálculo a origen y del periodo**, comparado con cuentas a mano: deducción, partida del 2 %, 13 % de gastos generales, 6 % de beneficio, 5 % de baja y 21 % de IVA. Coinciden todas: 367,20 y 642,60; periodo 275,40; PEC 764,70; total 879,02.
- Decimales distintos en `~K` para líneas y mediciones: la certificación exportada vuelve igual.
- Cambiar entre presupuestos sin partidas comunes, con «Volver a él» en los dos sentidos. Eliminar una certificación y deshacer.
- Restaurar la sesión y ver las certificaciones en una segunda pestaña.
- Un importe que no es un número se rechaza. En el planificador se avisa; en Certificaciones el campo vuelve atrás sin decir nada (también con `,5`).
- Textos `cost` en es, gl y en: completos en los tres idiomas. Los números cambian con el idioma.
- Importes de pesetas de diez cifras: caben en la tabla.
- Abrir la vista de certificaciones con 60.000 partidas: 84 ms y 50 filas dibujadas.

- **Sin regresiones encontradas sin presupuesto abierto.** Pasan los 91 tests `test/t*.mjs`, y en modo `gl2` los suites `session` (9 de 9) y `gantt` (41 de 41). Cinco tests (`t159`, `t180`, `t210`, `t211`, `t215`) pasaron de su límite de tiempo con el equipo saturado; solos, pasan. Los dos suites de navegador se pasaron sobre el paquete, porque el servidor de desarrollo tardaba demasiado en cargar.

## Sin probar

- La versión de escritorio.
- El suite `budget`: otro chat lo estaba usando.
- Propuesta desde el avance con un modelo abierto, y colores 3D por certificado: solo leídos.
- Cerrar un modelo mientras se compara o se mide.
- Almacenamiento lleno de verdad: se simuló el error.
- Contraste medido con herramienta, y lector de pantalla.
- Modos `gpu` y `none` en los suites del repositorio.
- Las áreas 1 a 4, fuera de lo que tocan estos casos.

## Sospechas sin confirmar

- Cada cambio de una certificación vuelve a escribir en IndexedDB el BC3 completo (28 MB en el caso grande). Leído en `sessionSync.ts:157`, sin medir.
- Las filas de Certificaciones eligen la partida solo con el ratón: tienen `onClick` pero no foco (`CertificationPanel.tsx:254`).
- Una certificación con número mayor y fecha anterior hace bajar la línea de lo certificado en la curva S. Los datos salen así en Node; no se ha mirado el gráfico.
- Al abrir un tercer presupuesto, «Volver a él» solo recuerda el último con certificaciones; el primero se pierde. Visto en Node; puede ser intencionado.
