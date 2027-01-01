# Gantt planner: UI/UX and feature review (Claude Opus 5.6)

Branch `feat/gantt-resources` at `c5a69a1`, 2026-12-29. Review only: no code was changed.

**How it was reviewed**

- The app ran with the dev server, in Chrome without a visible window.
- Plans: empty, 12 tasks and 600 tasks.
- Sizes: 1366×768 and 1920×1080, in the embedded planner and in its own window.
- The 600-task plan was only tried in the planner's own window.
- Model: `test/fixtures/ifc4x3-building-structural.ifc`.

**How to read the evidence**

- `S20` means screenshot number 20. The images were in a temporary folder and are not kept.
- File paths without a folder are in `src/ui/components/gantt/`.
- **(A)** marks an assumption that I did not check.
- What I say about other tools is general knowledge. I did not check it against their documentation, so all of it is (A).

---

## 1. Verdict

1. The scheduling engine and its analysis tools are strong. For a free BIM viewer, they go further than I expected.
2. The screen shows everything at once: 46 controls surround a 12-task plan, and none stands out.
3. Two things can mislead a planner today: arrow keys change durations, and tasks at 0 % turn green.
4. The 3D link is the main advantage, but the embedded planner covers the model, and elements are linked one at a time.
5. No redesign is needed. Safer table editing, honest colours, a grouped toolbar and a "why is it late" summary would solve most of it.

## 2. What works well and should stay

| What | Evidence |
|---|---|
| **Levelling is a proposal.** It shows the new finish, each moved task, the cause and missed limits before you apply it. It is one undo step. | S49, S50 |
| **The histogram shares the Gantt's time scale.** Overload has hatching, a "!" and text, not only colour. | S46, S76 |
| **Baseline and variance** are easy to read: a thin bar under each task and a "+9 d" column. | S30 |
| **"Why this date"** answers a question that MS Project and P6 answer less directly (A). | S42 |
| **Highlighting a path** fades the other tasks. | S41 |
| **Dragging from bar to bar** creates links, and circular links are refused while you drag. | S09, `GanttTimeline.tsx:1199-1221` |
| **Undo covers everything I tried**, including "Clear" for the whole plan. | Tested |
| **The plan survives a page reload.** | Tested |
| **Speed:** one edit in a 600-task plan took about 0.1 s in its own window. | Measured once |
| **The printed PDF** is clean, and critical tasks are hatched, so it works in black and white. | Printed A3 file |
| **Import tells the user what was lost.** The content is right; the presentation is the problem (finding 5). | S11 |
| **Spanish and Galician fit** without cut labels at 1366 px. | S81-es, S81-gl |
| **Text contrast:** a rough automatic check found no text under 4.5:1 on the main screen. | Measured |

## 3. The seven jobs

| Job | Steps | Where a new user gets stuck |
|---|---|---|
| 1. Create and link | 3 actions per task (New task, type the name, Enter), plus one more for each field changed. New tasks link to the last one by themselves. | A 26-field form for every task. The default is 14 days, on a calendar that works weekends and holidays. |
| 2. Import | 2 clicks, but only in the 3D window | The planner's empty screen says "Import…" and has no import button. Its window shows no warnings. |
| 3. Weekly progress | 2 for the status date, 3 per task, then 2 to move late work | Enter does not go to the next task. After setting the status date, variance still says "0 d" until "Move unstarted work" is pressed. |
| 4. Why is it late? | 4 separate places: Tracking, Compare, Paths, Why this date | Each gives part of the answer. None says "Excavation caused the 9 days". |
| 5. Solve an overload | 4 clicks: Histogram, Level, Allow delay, Apply | Good once found. Nothing on the main screen says that there is an overload. |
| 6. Link to 3D and play | 3 clicks per element. Play is 1 click. | One element at a time. In the embedded planner the model is covered. |
| 7. Print or share | 2 clicks for the PDF | The "saved" message appears only in the 3D window. There is no export in the planner. |

## 4. UI/UX findings

Severity: **High** = wrong data, a misleading picture or a blocked job. **Medium** = slows people down every day. **Low** = polish.
Effort: S = up to a day, M = a few days, L = more than a week. These are estimates of developer time (A).

| # | Problem | Evidence | Who | Severity | Proposal | Effort |
|---|---|---|---|---|---|---|
| 1 | **Arrow keys change the plan.** Pressing ↓ in Duration, to go to the next row as in Excel, cuts the task by one day and moves all that follow. Escape does not bring it back; only undo does. The % field has the same kind of input. | Tested: Excavation 4 → 3 → 2 days. `GanttTimeline.tsx:546-574`, `:297-304` | Everyone | High | ↑/↓ move between rows and never change a value. Escape restores the value from before the edit. | S |
| 2 | **Bar colours do not show real progress.** Green, yellow and grey follow the 3D date. With the date moved to 20 January, tasks at 0 % turn green. Earlier, a task at 100 % was yellow. There is no legend. | S30, S31; `GanttTimeline.tsx:747`, `schedule.ts:609` | Everyone, above all site managers | High | Colour bars by real progress: not started, in progress, done, late. Use the 3D date colours only during playback. Add a small legend. | M |
| 3 | **The embedded planner hides the model.** It is a window over a dark background, so playing the simulation shows nothing and no element can be picked. It opens only when the browser blocks the pop-up; the user cannot choose it. | S90, S92; `App.tsx:769-788`, `:3014-3040` | Laptop users | High | Offer "Open here" and "Open in a window". "Here" docks the planner in the lower half, with the model above. | M |
| 4 | **Quality cards are cut off.** With 600 tasks, "Open starts" shows 72 px of its 348 px, and two cards are 7 px high. That content cannot be reached unless other cards are closed. The Paths panel shrinks its cards too. | S75, S71, measured; `ScheduleHealthPanel.module.css:94-124`, `CriticalPathsPanel.module.css:81-106` | Large plans | High | Stop the cards from shrinking (`flex-shrink: 0`), so the panel scrolls. | S |
| 5 | **Import warnings look like success.** Nine warnings came as one green paragraph with no order or links to tasks. The next export erased them. The planner window showed none. | S11, S12, S13; `Schedule4dPanel.tsx:337-374`, `:588-590` | Anyone who imports | High | An import report: "Changed dates", "Left out", "Check". Each line selects its tasks. Keep it open until closed, and show it in the planner too. | M |
| 6 | **The planner window cannot import, export or clear.** Those are only in the 4D panel of the other window. The empty screen tells people to import and does not mention P6. | S05; `GanttPlannerWindow.tsx:124-151`, `Schedule4dPanel.tsx:501-583` | New users, two monitors | High | A "Plan" menu in the planner: Import, Export, Print, Clear. The export command already exists and is not used (`ganttBridge.ts:142`, `App.tsx:757`). | M |
| 7 | **Too many controls with the same weight.** At 1366 px there are three rows of buttons and a filter row. The first task row starts at 226 px of 768 (29 %), or 294 px (38 %) when embedded. | S20, S90; `GanttToolbar.tsx:426-795` | Everyone | Medium | Keep daily actions visible. Group the rest: Plan, Analyse, Resources, 3D (see section 8). | M |
| 8 | **The chart is small.** At 1366 px the table takes 562 px (622 with a baseline). With a side panel open, the chart keeps about 365 px, 27 % of the width. | S20, S41 | Laptops | Medium | Make side panels resizable and remember their width. Add "table / both / chart" buttons. | M |
| 9 | **The table shrinks and stays small.** Adding columns, opening a panel and closing it left the table at 820 px instead of 1066. Going back to the default columns left 376 px instead of 622, and names read "Fo…". | S72, S73, measured; `GanttTimeline.tsx:907-915`, `:1263-1288` | Everyone | Medium | Remember the width the user wants. Limit it only when drawing. | S |
| 10 | **Entering progress is slow.** After Enter the focus leaves the table. Reaching the next % takes 8 Tab presses. | Tested; `GanttTimeline.tsx:297-304` | Weekly update | Medium | Enter goes down one row in the same column. Tab goes right. F2 or typing starts an edit. | M |
| 11 | **Adding tasks is slow.** There is no blank row. New tasks go to the end, not after the selected one. The form has 26 fields and is almost four screens long (1,511 px in 400 px when embedded). | S06, S98; `GanttTaskEditor.tsx:76-95` | People who create plans | Medium | A blank last row: type a name, press Enter. The Insert key adds a row above. In the form, close Installation, Limits and Duration from the model by default. | M |
| 12 | **Actual dates are assumed in silence.** 100 % sets the actual start and finish from the plan. The columns for actual dates are read-only, so correcting them needs the form. | Tested; `tracking.ts:119-135`, `GanttTimeline.tsx:619-622` | Weekly update | Medium | Make both columns editable and mark assumed dates. | S |
| 13 | **"0 d" variance when the work is late.** With the status date set and nothing started, Tracking says 0 % done, 22 % planned and variance 0 d. | S24 | Site managers | Medium | Show a warning by the finish date: "4 tasks should have started", with the button beside it. | S |
| 14 | **Delays use different units.** In the levelling panel the finish moves "+10 d" (calendar days) and tasks "+8 d" (working days). Compare uses working days for the finish. | S49; `LevelingPanel.tsx:92-94`, `leveling.ts:608` | Anyone comparing options | Medium | Use working days everywhere, and write "working days" once in each panel. | S |
| 15 | **Overloads are invisible until you look.** The Resources column is off by default, and nothing marks the button or the bar. | S20 (8 overloaded days, no sign) | Planners | Medium | A counter: "Resources: 8 days over". A click opens the histogram on the worst resource. | S |
| 16 | **Date formats are mixed.** Group rows and panels say `2026-12-29`; task rows say `29/12/2026`. | S08, S71 | Everyone | Medium | One format, following the language. Keep ISO only in files. | S |
| 17 | **New plans work seven days a week.** A plan made by hand or generated has no calendar, so 14 days run through weekends and 1 January. | S08, S97; `GanttToolbar.tsx:122` | New users | Medium | Start with Monday to Friday, and show the calendar next to the plan name. | S |
| 18 | **Unclear or similar names.** "Critical path", "Critical only" and "Paths" are three controls, two with the same icon. "Tracking" hides the baseline. "Level", "F6 Set" and "Inspection date" need explaining. | S20; `GanttToolbar.tsx:577`, `:706` | New users | Medium | "Highlight critical", "Critical paths", "Baseline and status", "Level resources", "3D date", "Saved set". | S |
| 19 | **Three vertical lines, one label.** Only "Today" is named. The status date and the 3D date are not. | S30; `GanttTimeline.tsx:1591-1607` | Everyone | Low | Put a small label on each line in the header. | S |
| 20 | **Deadlines are not drawn.** There is only a pin icon with a tooltip, on screen and not in the PDF. | S20; `GanttTimeline.tsx:671-683` | Planners | Low | Draw a marker at the deadline, red when missed. | S |
| 21 | **Dragging a linked bar adds a constraint in silence** ("start no earlier than"). Only a small pin appears. | S99, tested; `ganttLayout.ts:780-783` | Everyone | Low | A short message: "Fixed to 22 Dec. Undo / Remove". | S |
| 22 | **Leaving the form loses changes.** Escape closes it without asking. | Tested | Everyone | Low | Ask only when something has changed. | S |
| 23 | **Accessibility gaps.** 54 stops of the Tab key before the first task. Column headers have no header role. Bar state is only a colour and is not in the bar's label. Some buttons are 22 px high. | Measured; `GanttTimeline.tsx:756-759`, `:1433-1451` | Keyboard, screen reader and colour-blind users | Medium | Make the table one Tab stop with arrow keys. Add header roles. Put the state in the label. Give done and late bars a pattern or an icon. | M |
| 24 | **Selecting an element changes the tab.** A click on the model replaces the 4D panel with Properties, so its link button disappears. | S60 | 4D linking | Medium | Keep the 4D tab open while the user is linking. | S |

### Consistency between panels

- Most side panels share one design: icon, title, close button and cards. Resources and Calendars use another, without an icon (S67, S69).
- Calendar settings are in two places: a pop-up and a panel. Keep the panel only.
- The 4D panel repeats the task list, the player, the critical path button and the task form. While the planner is open it could show only the player and the 3D options.
- Compare repeats itself: "Start +9 d, Finish +9 d" and then "Start", "Finish" (S43).

## 5. Feature gaps

I searched `src/` for each one and did not find it, unless the row says otherwise. Costs, weekly planning and scenarios are already in the roadmap (`17_gantt_roadmap.md`, stages 4 to 6).

| Need | How other tools solve it (A) | Value | Effort |
|---|---|---|---|
| **One answer to "why is it late?"** | P6: compare with the baseline and trace the logic. Usually by hand. | High. You already have the parts and could do better than they do. | M |
| **Link many elements at once.** Today: one selected element, or rules by class, storey, property or saved set. | Synchro and Navisworks: select or search, then drop on a task. Rules match by property. | High. It is the core of 4D. | M |
| **Link selected tasks in sequence.** Bulk edit has no links or constraints (`GanttBulkBar.tsx:13`). | MS Project: Ctrl+F2 | High | S |
| **Type predecessors in the table** ("3FS+2"). The column is read-only (`GanttTimeline.tsx:617`). | MS Project, Asta | High | M |
| **Expand or collapse all, or show level N.** Today: one group at a time. | All of them | High in large plans | S |
| **Print what I see.** The PDF ignores filters and columns, and has no company, logo or revision (`ganttPrint.ts:13-22`). | P6 layouts, MS Project reports | High for site meetings | M |
| **Weekly update sheet**: only tasks active this week, with %, actual dates and cause of delay. | Touchplan, Outbuild, Asta | High for site managers | M |
| **Costs, S-curve and earned value** (roadmap stage 4). Costs in imported files are dropped with a warning. | MS Project, P6, Synchro | High for contractors | L |
| **Save the simulation as video** | Synchro, Navisworks | Medium. Good for clients and bids. | M |
| **Share a read-only plan** | P6 and MS Project web viewers | Medium | L |
| **Saved views** (columns, filter and zoom together) | P6 layouts, Asta views | Medium | M |
| **Progress line** on the chart | Asta, MS Project | Medium | S |
| **"As late as possible"** constraint (dropped on import) | MS Project, P6 | Low to medium | M |
| **Split tasks, hours and shifts** | MS Project, P6 | Low for now. Matters for road and rail closures. | L |

### Simplify, merge or remove

| Now | Proposal |
|---|---|
| Paths + Why this date + Compare | One "Why late?" panel with three sections |
| Resources + Histogram + Level | One "Resources" button that opens the list, with the other two inside |
| Calendar pop-up + Calendars panel | The panel only |
| −7, ‹, date, ›, +7, Today, play and speed, always visible | One "3D player" group, shown when the 4D view is on |
| Time-location button in every plan | Show it only when the project has an alignment |
| "Review durations", disabled in most plans | Move it to the Analyse menu |
| Installation fields in every task form | Closed by default |

## 6. The five changes I would make first

1. **Safe, fast table editing** (findings 1, 10, 11, 12). It removes accidental changes and speeds up the work people do most. Fix the arrow keys first: that part is small.
2. **Colours that tell the truth** (2, 13, 19). A site manager who sees green believes that the work is done. Trust comes before new features.
3. **A grouped toolbar and the two layout fixes** (4, 7, 8, 9, 18). The layout fixes are small. Grouping gives space back to the chart and makes the good tools easier to find.
4. **A Plan menu and a real import report** (5, 6, 17). Most professionals will start with an MS Project or P6 file (A). This is their first impression.
5. **A status strip with "Why late?"** (13, 14, 15 and the first gap). One line with finish, variance, overloads and quality, each opening its panel. It makes the analysis you already built visible.

The next one would be docking the planner next to the model (3). I left it out only because it depends on question 1 below.

## 7. What this does not need

A full redesign. The table, chart, side panel and histogram layout is the one planners already know, and it works.

## 8. Main screen after those changes (1366×768)

```text
+--------------------------------------------------------------------------------------------+
| House extension v   Mon-Fri, 4 holidays                      Synced with 3D   [Dock][Window]|
+--------------------------------------------------------------------------------------------+
| [+ Task] [Undo][Redo] | Plan v  Analyse v  Resources v  3D v | Day [Week] Month Fit | Find  |
+--------------------------------------------------------------------------------------------+
| Finish 01/03/2027  +9 d late [Why?] | 4 not started [Move] | Masons 8 d over | 1 error      |
+--------------------------------------------------------------------------------------------+
| Filter: [Any status v] [Any date v] [More v]        [Levels v] [Columns v] [Table|Both|Chart]|
+--------------------------------------+-----------------------------------------------------+
| #    Task          Start  Finish  D %| Dec 2026       |status     |today    Jan 2027       |
| 1  v Substructure  03/12  07/01  22  |   |===========|===========|=====|                    |
| 1.1  Excavation    03/12  22/12  4 50|   [####:::::::::] late 9 d                          |
| 1.2  Footings      23/12  30/12  5  0|       ----        [      ]                          |
| 1.3  Ground slab   31/12  07/01  4  0|           ----           [     ]                    |
| 2  v Structure     08/01  26/01  13  |                                 |=======|           |
| +    Type a new task and press Enter |                                                     |
+--------------------------------------+-----------------------------------------------------+
| [###] done  [:::] in progress  [   ] not started  ---- baseline  red edge: critical         |
+--------------------------------------------------------------------------------------------+
```

- **Plan:** import, export, print, calendar, baseline and status date, clear.
- **Analyse:** why late, compare, quality, durations from the model, time-location.
- **Resources:** list, histogram, level.
- **3D:** 4D view, player, link selection, frame, unlinked elements.

## 9. Questions for you to decide

1. **Embedded planner:** should it be a real way of working, docked with the model, or only a backup when the pop-up is blocked?
2. **Main user:** the planner in the office or the site manager? It decides whether the weekly sheet comes before costs.
3. **Bar colours:** real progress by default, or a choice between progress and simulation?
4. **Default calendar:** Monday to Friday for everyone? With Spanish and Galician holidays offered?
5. **Actual dates at 100 %:** assume the planned ones, as now, or ask?
6. **Days:** working days everywhere, or show calendar days too?
7. **Next stage:** costs (stage 4), or one round of usability first? I recommend usability first.

## 10. Not checked

- Real MS Project or P6 files. The import file was written by hand.
- Two physical monitors, the desktop app, and the pop-up's real opening size.
- Screen readers, and tests with real users or colour-blind users.
- The time-location chart with an alignment, measuring durations from the model, and the "Site & Checks" tab.
- Editing the same plan in both windows at once.
- `docs/19_bugs_claude.md` lists engine and import bugs. I did not check them again or repeat them here.
