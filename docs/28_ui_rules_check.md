# 28 — UI rules check (step 2 of the UI evaluation)

Code: `c18d9ad`, 2027-01-01. It marks the entries of `27_ui_map.md`. Problems only: the solutions are step 4. No code changed.

Model, plan and budget count the same: no discipline has priority.

## Rules

| Rule | Passes when |
|---|---|
| R1 Name | The thing has one name, and that name means nothing else |
| R2 Home | The job has one home. A shortcut with the same name to the same place is fine |
| R3 Area | Each area of the screen has one purpose |
| R4 Label | The label says what will happen |
| R5 Equal ease | The same kind of job costs about the same for model, plan and budget |

## 1. Entries (R1, R2, R4)

12 of 25 pass all three.

| Entry | R1 | R2 | R4 | Why it fails |
|---|---|---|---|---|
| Planificación | ✗ | ✗ | ✓ | Also «Obra 4D» and «planificador Gantt»; second working panel on the right |
| Presupuesto | ✓ | ✓ | ✓ | |
| Abrir IFC ▾ | ✓ | ✓ | ✗ | Also opens LandXML and BC3 |
| GIS 2D | ✓ | ✗ | ✓ | Its base map is chosen apart from the 3D one |
| GIS 3D | ✗ | ✗ | ✗ | Same switch as «Mostrar el terreno»; it also changes the left panel, which does not go back when it is turned off |
| Acerca de | ✓ | ✓ | ✗ | Holds the language and the stored data |
| Icon «Propiedades» | ✓ | ✓ | ✗ | Hides the whole right panel |
| Modelos | ✓ | ✓ | ✓ | |
| Árbol | ✓ | ✓ | ✓ | |
| Buscar | ✓ | ✓ | ✗ | Saved sets, which the plan and the quantities use, are inside |
| Comparar | ✗ | ✓ | ✓ | Same name in the budget for other comparisons |
| Choques | ✓ | ✓ | ✓ | |
| Capas GIS | ✗ | ✗ | ✓ | See GIS 3D |
| Escena 3D | ✓ | ✓ | ✓ | |
| Corte 3D | ✓ | ✓ | ✓ | |
| Medir | ✗ | ✗ | ✗ | Distances, but also exports the quantities that Mediciones exports |
| Color | ✓ | ✗ | ✓ | One of seven places that colour the model |
| Vistas | ✓ | ✓ | ✓ | |
| Minimap | ✓ | ✓ | ✓ | |
| Propiedades | ✓ | ✓ | ✓ | |
| Mediciones | ✗ | ✗ | ✗ | Also «QTO»; shares the CSV with Medir; makes budgets and does not say so |
| Planos | ✓ | ✓ | ✓ | |
| Obra 4D | ✗ | ✗ | ✗ | See Planificación; cranes and site checks are inside |
| Requisitos (IDS) | ✓ | ✓ | ✓ | |
| Incidencias (BCF) | ✓ | ✓ | ✓ | |

Isolate and hide appear in many panels, but always with the same meaning and for what that panel lists: they pass.

## 2. Areas (R3)

| Area | R3 | Why |
|---|---|---|
| Top bar | ✗ | Work areas, opening files, view switches, settings |
| Left rail | ✗ | Project contents, two checks (Comparar, Choques), map layers |
| Over the model | ✓ | |
| Bar under the model | ✓ | |
| Right panel | ✗ | One tab for the selected element and five for the whole project. Two of them are checks, apart from those on the left |
| Bottom panel | ✓ | |
| Map under the model | ✓ | |

## 3. Equal ease (R5)

Clicks counted from the controls in the map, at 1366×768, without the system file dialog.

| Job | Model | Plan | Budget | Mark |
|---|---|---|---|---|
| Reach the work area | 0 | 1 | 1 | ✓ |
| Open your file from the start screen | 1 | **2**, and it is not offered there | 1 | ✗ |
| Drop your file on the viewer | Yes | **No** | Yes | ✗ |
| Run the main check | 2 (Choques, Analizar) | 3 (Planificación, Analizar, Calidad) | 3 (Presupuesto, Comparar, Comparar) | ✓ |
| Export | 2 (Incidencias, Exportar) | 3 (Planificación, Plan, Exportar) | 2 (Presupuesto, Guardar) | ✓ |
| Width to work in | **300 px** (440 at most) | 1366 px | 1366 px | ✗ |
| Use a second screen | **No** | Yes | Yes | ✗ |
| One place for the whole job | **No**: left and right | **No**: bottom and right | **Almost**: starts in Mediciones when it comes from the model | ✗ |

Tested: a project file `.xml` dropped on the viewer is read as an alignment («No se encontró ninguna alineación válida en plan.xml»). A `.xer` does nothing and says nothing. Neither do `.ids` and `.bcf`. The drop message only names IFC. Dropping a BC3 was read from the code.

## 4. Problems, in order

Order: how much it confuses or interrupts, then how many jobs it touches.

| # | Problem | Rules | Who it slows |
|---|---|---|---|
| P1 | **The plan has two working panels**, with the same date, player and buttons on screen twice | R1 R2 | Plan |
| P2 | **The right panel mixes the selected element with whole-project tools.** Clicking an element in Obra 4D or Mediciones takes you out to Propiedades (tested) | R3 | All |
| P3 | **Checking the model is scattered and narrow:** Comparar and Choques on the left, IDS and BCF on the right, 300 px wide, no window of their own | R3 R5 | Model |
| P4 | **A plan file is not welcome at the start:** not on the start screen, not in «Abrir», and dropping it fails or does nothing | R4 R5 | Plan |
| P5 | **Making a budget from the model is hidden** in Mediciones, as «Reglas → Presup.» and «BC3». The empty budget does not mention it | R4 R5 | Budget |
| P6 | **Cranes and site checks are hidden** under Obra 4D ▸ «Obra y Comprobaciones», with no way in from the planner | R4 R5 | Plan, model |
| P7 | **GIS is in three places**, two of them the same switch | R1 R2 | Model |
| P8 | **The same word for different things:** Comparar, Medir / Mediciones, Calidad | R1 | All |
| P9 | **Seven places colour the model.** Color shows who is painting, but not where to change it | R2 | All |
| P10 | **The top bar mixes four kinds of thing**, and the language is in «Acerca de» | R3 R4 | All |

**Small ones**
- The button that enlarges the budget says «Maximizar el planificador».
- The icon that hides the right panel is called «Propiedades».
- The saved sets are inside Buscar.
- Medir exports the quantities to CSV.
- «GIS 2D» closes with a second press; «Planificación» does not. «Presupuesto» is the same as «Planificación» in the code.
- No list of keyboard shortcuts was found.

## 5. What passes and should stay

- The bar under the model and the controls over it.
- Planificación and Presupuesto as equals: same place, same size, same window option.
- Árbol, Modelos, Choques, Planos, Vistas: one name, one home.

## 6. Limits

- The marks are one reviewer's judgement against the rules, except where it says «tested».
- No users have taken part. That is step 3.
- Seen in Spanish, at one size.
