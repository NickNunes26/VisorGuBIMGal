# 30 — User test of layout D (step 3 of the UI evaluation)

What it answers: **do people look for things where layout D puts them?** It does not test speed, looks or calculations.

Sketch: «D · Para probar» in https://claude.ai/artifact/Xm5SXyBNQRYXJuGHUWkJtj. The page is private: share it first, or use your own computer.

**Before testing:** the sketch still has Incidencias under Modelo 3D. It moves to the right bar first (`29_ui_layouts.md`).

## Who
- At least one cost estimator, one planner and one BIM coordinator. Five or six people show more.
- People who have not seen the sketches.
- **Everyone does every task**, also those of the other disciplines.

## How (about 20 minutes each)
1. Open the sketch and press Play. Reload it for each person.
2. Say: «Es un boceto. Probamos el programa, no a ti. Di en voz alta lo que piensas.»
3. Read one task. Ask: **«¿Dónde pulsarías primero?»**
4. Write down the first press. Do not help, and do not say whether it is right.
5. Stop after one minute or three wrong presses, and go to the next task.
6. Between tasks, go back to «Modelo 3D» and close the lower panel.
7. Change the order of the tasks for each person.

Many buttons only say «Boceto: aquí actuaría…». That counts as arriving.

## Tasks
Read them as they are: they avoid the words on the buttons, where that is possible.

| # | Task | First press that is right | Arrives at |
|---|---|---|---|
| 1 | «La cimentación empieza una semana más tarde. Cámbialo.» | Planificación 4D | Gantt |
| 2 | «Enseña cómo estará el edificio en marzo.» | Planificación 4D | Simulación 4D |
| 3 | «¿Llega la grúa a todas las piezas?» | Planificación 4D | Medios y comprobaciones de obra |
| 4 | «¿Cuánto cuesta el hormigón de las zapatas?» | Presupuesto 5D | Partidas |
| 5 | «Tienes el edificio, pero nadie ha calculado lo que cuesta. Empieza a partir de él.» | Presupuesto 5D | Crear desde el modelo |
| 6 | «¿Cuántos metros cúbicos de muro hay?» | Presupuesto 5D | Mediciones del modelo |
| 7 | «¿Hay tuberías que atraviesan vigas?» | Choques, or Modelo 3D | Choques |
| 8 | «Te mandan el edificio corregido. ¿Qué ha cambiado?» | Versiones, or Modelo 3D | Versiones |
| 9 | «¿Qué problemas quedan por resolver en el proyecto?» | Incidencias, in the right bar | Incidencias (BCF) |
| 10 | «Saca la planta baja en papel, a escala.» | Planos 2D | Exportar PDF |
| 11 | «¿El solar se inunda?» | GIS | Capas ▸ Zonas inundables |
| 12 | «El jefe de obra te manda su calendario en un archivo. Mételo.» | Abrir, or Planificación 4D | Abrir ▸ Planificación, or Plan |
| 13 | «Ponlo en gallego.» | Ajustes | Idioma |

## Sheet, one per person
Discipline: ____________  Date: ____________

| # | First press | Right? | Arrived? | What they said or expected |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
| 6 | | | | |
| 7 | | | | |
| 8 | | | | |
| 9 | | | | |
| 10 | | | | |
| 11 | | | | |
| 12 | | | | |
| 13 | | | | |

At the end, ask:
- «¿Qué esperabas encontrar en GIS, 2D, 3D, 4D y 5D?»
- «¿Qué te ha costado más?»
- «¿Echas algo en falta?»

## Reading the results
With so few people these are signs, not statistics.

| What happened | What to do |
|---|---|
| Nearly everyone presses right first | Leave it |
| Several press the **same** wrong place | Move it there, or put a link there |
| Wrong presses all over the place | The name does not explain itself: change it |
| One discipline arrives much less than the others | Fix that before building: equal ease is rule R5 |

Watch these: **5 and 6** (Mediciones is now in Presupuesto), **9** (issues of every kind are in the right bar) and **3** (cranes).
