# 29 — UI layouts (step 4 of the UI evaluation)

Four sketches for the problems P1–P10 of `28_ui_rules_check.md`. The layout itself is not built yet. **D approved by the user on 2027-01-01**; the user test is in `30_ui_user_test.md`.

Pictures: https://claude.ai/artifact/Xm5SXyBNQRYXJuGHUWkJtj (private to its owner).

## The same in all of them
- **One plan panel.** «Obra 4D» goes away as a tab. Its player becomes «Simulación 4D», over the model, the only player.
- **Propiedades is only the selected element.** Selecting never closes the tool in use. It links to the element's task and budget item.
- **«Abrir»** takes model, plan, budget, alignment, IDS and BCF. Dropping a file accepts the same.
- **«Color»** names who is painting the model, and is where it is changed.
- **«Mapa»** (an area, «GIS», in D) is the only home of GIS, 2D and 3D, with one list of layers.
- **«Ajustes»** holds language, graphics engine, stored data, shortcuts and about.
- Every work panel can be enlarged or moved to its own window.

## The layouts
| | A. One bottom panel | B. Four work areas | C. One menu, work at the side |
|---|---|---|---|
| Idea | Every project tool is a tab of the bottom panel | Modelo, Revisión, Planificación, Presupuesto at the top; each brings its own tabs | One grouped menu on the left; work beside the model |
| Clicks to a tool | 1; 2 for the budget's other views | 1 to the area, 2 to another of its tabs | 1 |
| Work space at 1366×768 | 1366 × 318 px | 1366 × 318 px | 630 × 720 px |
| Good at | Smallest change from today | Equal place for each discipline; room to grow | Long lists; everything visible by name |
| Weak at | Nine tabs in a row; the budget needs a second row | Hides the tools of the other areas | Wide tables and the Gantt get half the width |
| Work to build (judgement) | Small to medium | Medium | Large |

## Where everything goes
| Today | A | B | C |
|---|---|---|---|
| Modelos, Árbol, Buscar | Left | Left | Modelo |
| Conjuntos (inside Buscar) | Left, own entry | Left, own entry | Modelo ▸ Buscar y conjuntos |
| GIS 2D, GIS 3D, Capas GIS | Left ▸ Mapa | Left ▸ Mapa; 2D map under the model | Modelo ▸ Mapa |
| Comparar (models) | Bottom ▸ Versiones | Revisión ▸ Versiones del modelo | Revisión ▸ Versiones |
| Choques, IDS, BCF | Bottom | Revisión | Revisión |
| Planos | Bottom | Modelo ▸ Planos 2D | Modelo ▸ Planos 2D |
| Mediciones | Bottom | Presupuesto ▸ Mediciones del modelo | Presupuesto ▸ Mediciones del modelo |
| Reglas → Presup. | Presupuesto ▸ «Crear desde el modelo» | The same | The same |
| Obra 4D: tasks, import, export, generate | Planificación | Planificación ▸ Gantt | Planificación ▸ Gantt |
| Obra 4D: date, player, slider, counts, cost to date | Simulación 4D | The same | The same |
| Obra 4D: pending, finished, unscheduled | Simulación 4D ▸ Aspecto | The same | The same |
| Obra 4D: cranes, pumps, checks | Bottom ▸ Comprobaciones de obra | Planificación ▸ Medios y comprobaciones de obra | Planificación ▸ Comprobaciones de obra |
| Budget views and tools | Presupuesto | Presupuesto | Presupuesto |
| Escena 3D, minimap, GLB | Ver | Ver | Ver |
| CSV of quantities in Medir | Mediciones | Mediciones del modelo | Mediciones del modelo |
| Plugin tabs | Bottom tab each | To decide | To decide |

## D. By dimension (proposed by the user, 2027-01-01)
GIS · Planos 2D · Modelo 3D · Planificación 4D · Presupuesto 5D, in the top bar. It grows out of B.

| Area | What it holds |
|---|---|
| GIS | 2D map, terrain in 3D, base maps, layers, placing the model |
| Planos 2D | Plans, sections, cuts by face, alignment drawings; preview, DXF, PDF |
| Modelo 3D | The model, and under it Choques, Versiones, Requisitos (IDS) |
| Planificación 4D | Gantt, Medios y comprobaciones de obra, Simulación 4D |
| Presupuesto 5D | Mediciones del modelo, Partidas and the other budget views |

- Always on the left: Archivos (today's Modelos), Árbol, Buscar, Conjuntos. Always on the right: Propiedades and Incidencias (BCF), folded where the area needs the width.
- GIS carries no number. Each name is one plain button: «Planos 2D».
- What is switched on in one area stays on in the others: terrain, colours, cuts.
- «Crear incidencia» stays in clashes, site checks and quality control; the list is in the right bar.
- Clicks: 1 to an area, 2 to another of its tabs. Work to build (judgement): medium.

## IDS and BCF in D (decided by the user, 2027-01-01)
The sketches do not show it yet: they still have Incidencias under Modelo 3D.

- **Requisitos (IDS): in Modelo 3D.** It only checks the model.
- **Incidencias (BCF): in the right bar, beside Propiedades, in every area.** One list for clashes, site checks and quality control. Whoever plans does not leave the plan.
- «Crear incidencia» stays where the problem is found, and opens that bar with the issue written.

## Next
1. Sketches and clickable version with Incidencias in the right bar; then the user test.
2. The top bar with the five areas, and one plan panel: «Obra 4D» goes away.
3. Modelo 3D with Choques, Versiones and Requisitos under it.
4. GIS and Planos 2D as areas.
5. Mediciones inside Presupuesto, and Ajustes.

## Not decided by the sketches
- Small windows (800×600), and the separate windows.
- Where plugin tabs go in B, C and D.
- Whether people find things faster: that is step 3.

## Built ahead of the layout (every layout needed them)
- «Abrir» and dropping files take every kind: model, alignment, plan, budget (with its `.datos5d`), IDS and BCF. An `.xml` is told apart by its first element. What is left out is named.
- The issues of a BCF are added to those there are, with undo. Before, they took their place.
- An IDS opened before the model is checked when the model comes.
- Selecting an element leaves the open tool as it is. With the right panel closed, Propiedades comes up.
- «Crear desde el modelo» in the budget, also in its own window: the rules open there, and the viewer measures.
- The budget's button says «Maximizar el presupuesto».
