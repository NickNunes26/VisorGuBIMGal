# 27 — UI map (step 1 of the UI evaluation)

Code: `c18d9ad`, 2027-01-01. Inventory only: no verdicts, no proposals, no code changed.

**How it was made:** read from the code, then checked in the running app (Spanish, 1366×768) with a model, a generated plan and a BC3 budget.

**Read only from the code, not seen on screen:** the price in Propiedades, a saved set with its buttons, the separate windows, plugin tabs, LandXML alignments.

Step 2 is in `28_ui_rules_check.md`.

## 1. Areas of the screen

| Area | What is there now | Kinds of thing it mixes |
|---|---|---|
| Top bar | Planificación · Presupuesto · Abrir IFC (▾ LandXML, BC3) · GIS 2D · GIS 3D · Acerca de · show/hide right panel | Work areas, opening files, view switches, settings |
| Left rail | Modelos · Árbol · Buscar · Comparar · Choques · Capas GIS | Project contents, checks, map layers |
| Over the model | Fit, zoom to selection, perspective, storey walk, view settings, view cube | 3D view |
| Bar under the model | Escena 3D · Corte 3D · Medir · Color · Vistas · minimap | 3D view, plus two exports (GLB, CSV) |
| Right panel | Propiedades · Mediciones · Planos · Obra 4D · Requisitos (IDS) · Incidencias (BCF) · plugins | Selected element, whole-project tools, checks, outputs |
| Bottom panel | Planificación · Presupuesto | Work areas |
| Under the model | GIS 2D map | Map |

## 2. Every entry point

### Top bar
| Name | Opens | What you can do there |
|---|---|---|
| Planificación | Bottom panel or its own window | Section 3 |
| Presupuesto | Bottom panel or its own window | Section 4 |
| Abrir IFC ▾ | File picker | Open IFC, LandXML, BC3 |
| GIS 2D | Map under the model | Model overlay mode, centre, base layers |
| GIS 3D | Terrain in the 3D view, **and** the left tab Capas GIS | On/off |
| Acerca de | Dialog | Language, graphics engine, stored data, updates, licences |
| Icon labelled «Propiedades» | Shows or hides the whole right panel, whatever its tab | — |

### Left rail
| Name | What you can do there |
|---|---|
| Modelos | Centre, hide, remove models and alignments; georeference; show on the map |
| Árbol | Select, isolate, hide by storey and element |
| Buscar | «Búsqueda»: find, isolate, hide. «Conjuntos»: saved sets, isolate, hide, colour |
| Comparar | Compare two versions of a model; colour the changes |
| Choques | Rules, run, filter by 4D date, DXF by alignment, save as BCF |
| Capas GIS | Terrain on/off and opacity, elevation source, base maps, WMS layers |

### Bar under the model
| Name | What you can do there |
|---|---|
| Escena 3D | Isolate, hide, ghost, show all, minimap, export GLB |
| Corte 3D | Plane, box, by face |
| Medir | Distance, area, angle and others; **export quantities to CSV** |
| Color | By class, storey, material, property |
| Vistas | Save and restore views |
| Map icon | Minimap |

### Right panel
| Name | What you can do there | Scope |
|---|---|---|
| Propiedades | Attributes, quantities, cost of the element, go to its budget item | Selected element |
| Mediciones | Calculate quantities, QA colours, export Excel, CSV and BC3, «Reglas → Presup.» | Whole project |
| Planos | 2D plans and sections, DXF and PDF | Whole project |
| Obra 4D | Section 3 | Whole project |
| Requisitos (IDS) | Check the model against an .ids file | Whole project |
| Incidencias (BCF) | Create, import and export issues | Whole project |

## 3. The plan: Obra 4D and Planificación side by side

Both work on the same plan.

| Action | Obra 4D (right) | Planificación (bottom) |
|---|---|---|
| Import | «Importar» | Plan ▸ «Importar plan…» |
| Generate from the model | Always | Only while the plan is empty |
| New task, edit, delete | Yes | Yes |
| Undo, redo | Yes | Yes |
| Clear | «Vaciar» | Plan ▸ «Vaciar el plan» |
| Export XML, CSV, JSON | Buttons | Plan menu |
| 4D view on/off | «Activar / Salir de vista 4D» | 3D ▸ «Vista 4D en el visor» |
| Play, date, one day back or forward | Yes | Yes |
| Speed, 3D mode | Yes | 3D menu |
| Critical path | «Ruta crítica» | Analizar ▸ «Resaltar ruta crítica» |
| Link the selected element, frame a task, unlinked elements | Yes | 3D menu |
| **Only in Obra 4D** | Time slider · element counts · cost to date · pending as ghosts · finished in IFC colour · unscheduled elements · the tab «Obra y Comprobaciones» (cranes, pumps, site checks) | — |
| **Only in Planificación** | — | Gantt chart, links, filters, columns, calendars, resources, tracking, baseline, analysis, print |

## 4. The budget

Views: Partidas · Comparar · Certificaciones · Cambios · Compras · Resultado.
Herramientas: Bancos de precios · Precios paramétricos (only if the budget has them) · Medir sobre planos · Pliego · Residuos · Carbono · Control de calidad · Seguridad y salud · Mantenimiento · Asistente.
Also: Informes / Excel, Costes, Color 3D, Codificación, Enlazar con el plan.

It has no second panel like the plan has. Making a budget **from the model** is the exception: it starts in the right panel, Mediciones ▸ «Reglas → Presup.» or «BC3».

## 5. Duplicates: one thing, several doors

| # | Thing | Where |
|---|---|---|
| D1 | The plan | Two working panels: Planificación and Obra 4D (section 3) |
| D2 | Opening the planner | Top bar · strip of the bottom panel · «Abrir planificador Gantt» in Obra 4D |
| D3 | Opening the budget panel | Top bar · strip of the bottom panel · price in Propiedades |
| D4 | Opening a BC3 | «Abrir IFC» ▾ · start screen · «Abrir BC3…» in the budget · dropping the file |
| D5 | Terrain on/off | «GIS 3D» in the top bar · «Mostrar el terreno» in Capas GIS |
| D6 | Base maps | Capas GIS (for 3D) · layer button on the 2D map (for 2D) |
| D7 | Exporting quantities to CSV | Medir · Mediciones |
| D8 | Minimap | Escena 3D · map icon beside it |
| D9 | Colouring the model | Color · Conjuntos · Comparar · Choques · Mediciones · 3D mode of the plan · Color 3D of the budget |
| D10 | Isolating and hiding | Escena 3D · Árbol · Buscar · Conjuntos · Mediciones · IDS (isolate) · plan and budget (isolate) |

## 6. Names

**One thing, several names**

| Thing | Names on screen |
|---|---|
| The plan | Planificación · Obra 4D · planificador Gantt · Plan |
| Playing the plan in 3D | Simulación 4D · Vista 4D · Línea temporal · Modo 3D · Fecha 3D |
| Ground in 3D | GIS 3D · Mostrar el terreno · Capas GIS |
| Quantities | Mediciones · «Calcular QTO» (button in the same panel) |
| Making a budget from the model | Reglas → Presup. · BC3 |

**One name, several things**

| Name | Meanings |
|---|---|
| Comparar | Model versions (left rail) · budget with model, budgets or offers (Presupuesto). Also «Comparar versiones» of the plan |
| Medir / Mediciones | Distances in 3D · quantities of the model · measurements of a budget item · «Medir sobre planos» |
| Control de calidad / QA / Calidad | Site tests (budget) · geometry of quantities (Mediciones) · logic of the plan |
| Planta | Floor level · plan view |
| Maximizar el planificador | Also the tooltip of the button that enlarges the **budget** |

## 7. Hard to find from where you would be working

| # | What | Where it is |
|---|---|---|
| H1 | Cranes, pumps and site checks | Obra 4D ▸ «Obra y Comprobaciones»; nothing in the planner leads there |
| H2 | How unscheduled, pending and finished elements look | Only in Obra 4D |
| H3 | Generating again once a plan exists | Only in Obra 4D |
| H4 | Making a budget from the model | Only in Mediciones; not offered by the empty budget |
| H5 | Language | Inside «Acerca de» |
| H6 | Keyboard shortcuts (F, H, I, M, 1–6) | Work, but no list of them was seen on screen |
