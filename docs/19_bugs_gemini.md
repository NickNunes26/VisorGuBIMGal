# 19 — Gantt Planner Bug Hunt Report (Gemini)

- **Branch:** `gemini/bug-hunt` (verified `4e2714a` is at `HEAD`)
- **Scope:** `git diff main...HEAD` across `src/ui/components/gantt/`, state/store/persistence/bridge, JSON/CSV/XML/XER import-export, and `src/domain/schedule4d/` (following into older files where a bug depends on them).
- **Summary:** 19 bugs found — **4 Critical**, **8 High**, **6 Medium**, **1 Low** (all 19 reproduced).

---

## Critical

### G-01 — P6 XER child calendar of a 7-day base calendar drops weekends and ignores base `day_hr_cnt`
- **Severity:** Critical
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/exchangeXer.ts:239`, `src/domain/schedule4d/exchangeXer.ts:296-306`
- **Minimal plan & reproduction:**
  Import a P6 `.xer` file containing:
  - Base calendar `1` (`SevenDay10h`): 7 working days (Sun–Sat), `day_hr_cnt = 10`, no holidays.
  - Child calendar `2` (`SevenDayHoliday`): `base_clndr_id = 1`, blank `day_hr_cnt`, no `DaysOfWeek`, and 1 holiday on `2026-01-06` (`d|46028`).
  - Task `A10` using calendar `2`, `target_drtn_hr_cnt = 70`, `early_start_date = 2026-01-05 08:00`, `early_end_date = 2026-01-12 18:00`.
  - **Expected:** Calendar `C2` has `workdays: [0, 1, 2, 3, 4, 5, 6]` and `holidays: ['2026-01-06']`; `A10` has `duration_days = 7` (`70 / 10`), `start_date = '2026-01-05'`, `end_date = '2026-01-13'`.
  - **Actual:** Calendar `C2` silently loses Saturday and Sunday (`workdays: [1, 2, 3, 4, 5]`), `A10` gets `duration_days = 9` (`Math.round(70 / 8)`), `end_date = '2026-01-17'`, and `warnings.shiftedTasks` is `0` (no warning at all):
    ```json
    {"calendars":[{"mode":"workdays","workdays":[1,2,3,4,5],"holidays":["2026-01-06"],"id":"C2","name":"SevenDayHoliday"}],
     "steps":[{"id":"A10","dur":9,"start":"2026-01-05","end":"2026-01-17"}],
     "warnings":{"shiftedTasks":0,"otherCalendars":0}}
    ```
- **Cause:** Two defects in `exchangeXer.ts`:
  1. `resolveXerCalendar` returns `{ hoursPerDay, calendar: undefined }` for a 7-day holiday-free base calendar (line 301). When a child calendar resolves its `workdays` at line 296 (`cal.workdays ?? parent?.calendar?.workdays ?? [...DEFAULT_WORKDAYS]`), `parent.calendar` is `undefined`, so it falls back to Mon–Fri (`DEFAULT_WORKDAYS`) instead of all 7 days.
  2. `parseCalendarRow` replaces a missing or zero `day_hr_cnt` with `DEFAULT_HOURS_PER_DAY` (`8`) at line 239, so `cal.hoursPerDay > 0` at line 299 is always true and `parent?.hoursPerDay` is never inherited.
- **Fix idea:** Keep `hoursPerDay?: number` as `undefined` in `ParsedXerCalendar` when `day_hr_cnt` is absent so `resolveXerCalendar` inherits `parent?.hoursPerDay`, and return the explicit `workdays` array (or distinguish `parent !== null` meaning 7 days) when resolving child calendars.

### G-02 — P6 XER child calendar working-day exceptions do not override base calendar holidays
- **Severity:** Critical
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/exchangeXer.ts:264-273`, `src/domain/schedule4d/exchangeXer.ts:297`
- **Minimal plan & reproduction:**
  Import a P6 `.xer` file containing:
  - Base calendar `3` (`Base5dHol`): Mon–Fri, 8 h/day, non-working holiday exception on `2026-01-06` (`d|46028`).
  - Child calendar `4` (`ChildWorksJan6`): `base_clndr_id = 3`, working exception on `2026-01-06` with shift `(s|08:00|f|17:00)`.
  - Task `A20` using calendar `4`, `target_drtn_hr_cnt = 40` (5 days), `early_start_date = 2026-01-05 08:00`, `early_end_date = 2026-01-09 17:00`.
  - **Expected:** `2026-01-06` is removed from `C4.holidays`; `A20` finishes on `2026-01-09` (`end_date = '2026-01-10'`).
  - **Actual:** `C4.holidays` still contains `'2026-01-06'`, pushing `A20` to `end_date = '2026-01-13'` (inclusive finish `2026-01-12`, 3 calendar days late) with `warnings.shiftedTasks = 0`:
    ```json
    {"calendars":[{"mode":"workdays","workdays":[1,2,3,4,5],"holidays":["2026-01-06"],"id":"C4","name":"ChildWorksJan6"}],
     "steps":[{"id":"A20","dur":5,"start":"2026-01-05","end":"2026-01-13"}],
     "warnings":{"shiftedTasks":0}}
    ```
- **Cause:** `parseCalendarRow` skips exceptions that have shifts (`if (nodeHasShift(child)) continue;` at line 268) instead of recording working-day override dates; `resolveXerCalendar` therefore only unions `parent.holidays` and `cal.holidays` without deleting overridden holidays (unlike `parseSingleMsProjectCalendar` in `exchange.ts:956`, which handles overrides).
- **Fix idea:** Record working-day exception dates in `ParsedXerCalendar` (e.g. `workingOverrides: string[]`) and delete those dates from `holidaySet` after inheriting `parent?.calendar?.holidays` in `resolveXerCalendar`.

### G-03 — Creating or pasting a task into a 0-step schedule drops plan calendars/resources and reuses deleted baseline step IDs
- **Severity:** Critical
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/GanttPlannerWindow.tsx:161-163`, `src/ui/components/gantt/GanttPlannerWindow.tsx:287-289`, `src/ui/components/gantt/GanttPlannerWindow.tsx:883-886`
- **Steps & reproduction (live browser):**
  1. Load a schedule containing task `T1` (`2026-01-05..2026-01-10`), a saved baseline recording `T1`, custom calendar `C1` (`MonSat`), and resources `R1`/`R2`.
  2. Open the Gantt planner, select all tasks (`Ctrl+A`), and delete them (`steps` becomes `[]`, while `props.snapshot.schedule` still holds `baseline`, `baselines`, `calendars`, `resources`, `site_equipment`, and `status_date`).
  3. Click **New task** (`gantt-new-step`), type `"Brand New Task"`, and save.
  - **Expected:** The task editor shows calendar `C1` and resources `R1`/`R2`, and assigns the new task ID `T2` so it never collides with deleted task `T1` in the saved baseline (as required by `docs/17_gantt_roadmap.md` §8 C8). Likewise, pasting copied tasks into the 0-step schedule preserves matching calendars/resources and avoids baseline IDs.
  - **Actual:** The task editor hides both the calendar and resource pickers, and creates the new task with `id: "T1"` — silently attaching the deleted task's baseline bar and a bogus `+265 d` variance to the brand new task:
    ```json
    {"ui4Editor":{"hasCalendarSelect":false,"hasResourcesFieldset":false},
     "ui4Saved":{"stepId":"T1","hasBaselineBar":true,"varianceText":"+265 d"}}
    ```
    In `addCopies` (`GanttPlannerWindow.tsx:287-289`), the exact same `schedule() ?? {}` expression strips all calendars, resources, and equipment on paste and reuses deleted baseline IDs.
- **Cause:** `const schedule = createMemo(() => current && current.steps.length > 0 ? current : null)` at line 161 returns `null` whenever `steps.length === 0`. `GanttTaskEditor` (line 883) and `addCopies` (line 288) read `schedule()` instead of `props.snapshot.schedule`, passing `{}` for `plan`, `baseline`, `equipment`, and `statusDate`.
- **Fix idea:** Pass `props.snapshot.schedule ?? {}` (or a separate `rawSchedule = () => props.snapshot.schedule`) to `GanttTaskEditor`, `addCopies`, and `tasksFromClipboard`, keeping `schedule()` only to decide whether to render the empty-state fallback.

### G-04 — `limitAsDeadline` sets a milestone's `SNLT` deadline at least 1 day too early (up to 3 days on weekends/holidays)
- **Severity:** Critical
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/tracking.ts:141-151`
- **Minimal plan & reproduction:**
  Take a milestone (`duration_days: 0`) on a Mon–Fri workdays calendar with `constraint: { type: 'SNLT', date: '2026-01-15' }` (Thursday) or `{ type: 'SNLT', date: '2026-01-10' }` (Saturday), and move it via drag, `rescheduleStep`, `shiftSteps`, or `rescheduleLateStarts` (which converts `SNLT` to `deadline` via `limitAsDeadline` when setting `SNET`).
  - **Expected:** `deadline` is `'2026-01-15'` (and `'2026-01-10'` for the Saturday milestone, since milestones do not snap to working days).
  - **Actual:** `limitAsDeadline` returns `'2026-01-14'` (1 day too early) for Thursday `2026-01-15`, and `'2026-01-08'` (2 days too early) for Saturday `2026-01-10`:
    ```json
    {"weekdaySnlt":{"deadline":"2026-01-14"},
     "weekendSnlt":{"deadline":"2026-01-08"}}
    ```
- **Cause:** For `c.type === 'SNLT'`, `tracking.ts:148` runs `addDaysIso(addWorkDuration(snapToWorkingDay(c.date, calendar, 'backward'), durationDays, calendar), -1)`. When `durationDays === 0`, `addWorkDuration` returns the date unchanged (inclusive), so subtracting 1 day moves the deadline 1 day earlier — and `snapToWorkingDay(..., 'backward')` also shifts non-working milestone dates back to Friday.
- **Fix idea:** In `limitAsDeadline`, return `c.date` directly when `c.type === 'SNLT' && durationDays === 0` (matching `FNLT`).

---

## High

### G-05 — P6 XER `RSRCRATE` overwrites `def_qty_per_hr` with the first dated rate even before that rate's `start_date`
- **Severity:** High
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/exchangeXer.ts:460-474`
- **Minimal plan & reproduction:**
  Import a P6 `.xer` file where resource `10` (`CREW`) has `RSRC.def_qty_per_hr = 1` and a single `RSRCRATE` row `{ rsrc_id: 10, start_date: '2026-02-01 08:00', max_qty_per_hr: 3 }`, used by tasks in January `2026-01-05..2026-01-12`.
  - **Expected:** Resource `CREW` has `units: 1` before `2026-02-01` and `availability: [{ from_date: '2026-02-01', units: 3 }]`.
  - **Actual:** `CREW` is imported with `units: 3` and no `availability` entries, applying capacity `3` throughout January before `2026-02-01`:
    ```json
    {"resources":[{"id":"CREW","name":"Crew 1","kind":"crew","units":3}]}
    ```
- **Cause:** At line 465, `parseXerResources` unconditionally overwrites `baseUnits = roundUnits(rates[0].maxPerHr)` and only pushes `rates[1..]` into `availability`, ignoring `rates[0].from_date` and discarding `def_qty_per_hr`.
- **Fix idea:** Keep `baseUnits` from `def_qty_per_hr` (when present, or from `rates[0]` only if `rates[0].from_date <= baseDate` and `def_qty_per_hr` is absent) and emit `rates[0]` in `availability` whenever its `maxPerHr` differs from `baseUnits`.

### G-06 — `ResourceHistogram` resource dropdown resets to the first resource while the chart stays on the selected resource
- **Severity:** High
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/ResourceHistogram.tsx:180-198`
- **Steps & reproduction (live browser, detached planner window):**
  1. Load a schedule with two resources (`R1: Crew Alpha`, `R2: Crane Beta`) and open the Gantt planner in a detached window (`?view=gantt&channel=...`).
  2. Open **Histogram** (`gantt-load`) and select `Crane Beta` (`R2`) in the resource `<select>`.
  3. Click any task row in the Gantt table (`T2`).
  - **Expected:** The dropdown remains on `Crane Beta` (`R2`), matching the histogram chart below.
  - **Actual:** The dropdown visually jumps back to `Crew Alpha` (`R1`) while the SVG chart below continues to display `Crane Beta` (two parts of the screen disagree). The same also occurs in the embedded modal whenever the currently selected resource itself is edited in `ResourcesPanel`.
    ```json
    {"histDetBefore":{"selectValue":"R2","selectedText":"Crane Beta (5 d de exceso)","chartAria":"Histograma de carga del recurso Crane Beta"},
     "histDetAfter":{"selectValue":"R1","selectedText":"Crew Alpha (5 d de exceso)","chartAria":"Histograma de carga del recurso Crane Beta"}}
    ```
- **Cause:** `ResourceHistogram.tsx:197` renders `<option value={res.id}>{label()}</option>` inside `<For each={props.resources}>` without `selected={res.id === activeResource()?.id}`. Every BroadcastChannel snapshot clones `props.resources` into new objects, causing `<For>` to destroy and recreate every `<option>`, which resets the native `<select>` to option index 0. (Other dropdowns in `GanttTaskEditor.tsx:372`, `GanttBulkBar.tsx:183`, and `CompareSidebar.tsx:93` already add explicit `selected={...}` for this exact reason.)
- **Fix idea:** Add `selected={res.id === activeResource()?.id}` to `<option>` in `ResourceHistogram.tsx:197` (and similarly in `GanttPlannerWindow.tsx:662` for the alignment `<select>`).

### G-07 — `GanttTimeline` `TaskBar` tooltip, `aria-label`, and live drag preview show exclusive `end_date` (+1 day) instead of inclusive `lastDayOf`
- **Severity:** High
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/GanttTimeline.tsx:750-756`
- **Steps & reproduction (live browser):**
  1. Load a schedule with task `T1` (`Excavation`, Mon–Fri calendar, `start_date = '2026-01-05'`, `duration_days = 5`, exclusive `end_date = '2026-01-10'`, inclusive last workday `2026-01-09`).
  2. Enable the **Finish** column in the table and inspect both the table cell and the task bar on row `T1`.
  - **Expected:** Both the table column and the task bar tooltip/`aria-label`/drag preview display the inclusive finish date `2026-01-09` (`lastDayOf(step)`), per `docs/16_gantt_coordination.md` §1 ("Para mostrar el fin se usa `lastDayOf()`").
  - **Actual:** The Finish column shows `2026-01-09`, while the bar's `title`, `aria-label`, and live drag label on the same row show `2026-01-10`:
    ```json
    {"finishCell":"2026-01-09",
     "barTitle":"Excavation: 2026-01-05 → 2026-01-10 (5 d)",
     "barAria":"Excavation: 2026-01-05 → 2026-01-10 (5 d)"}
    ```
- **Cause:** `TaskBar` builds `dates()` with `end: step().end_date` instead of `end: lastDayOf(step())`. (Note: `test/e2e/gantt-check.mjs` G8 and G14 compare `shown` against `saved` raw `end_date`, so existing E2E checks missed the off-by-one.)
- **Fix idea:** Replace `end: step().end_date` with `end: lastDayOf(step())` in `GanttTimeline.tsx:753` and update the E2E assertions in G8/G14 accordingly.

### G-08 — `LevelingPanel` displays project finish 1 day too early when the project ends with a milestone
- **Severity:** High
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/LevelingPanel.tsx:35-37`, `src/ui/components/gantt/LevelingPanel.tsx:167-184`
- **Steps & reproduction (live browser):**
  1. Load a schedule whose last task is a milestone `M1` on `2026-01-20` (`duration_days = 0`, `start_date = end_date = '2026-01-20'`).
  2. Open **Tracking** (`gantt-tracking-btn`) to read project finish, then open **Level** (`gantt-leveling`).
  - **Expected:** Both panels report project finish as `2026-01-20`.
  - **Actual:** Tracking reports `2026-01-20` (via `lastDayOf`), while Leveling reports `2026-01-19` (1 day before the handover milestone):
    ```json
    {"trackFinish":"2026-01-20","levFinishText":["2026-01-19","2026-01-05","2026-01-12"]}
    ```
- **Cause:** `levelSchedule` sets `finishBefore` and `finishAfter` to the maximum `end_date`, which for a trailing milestone is inclusive (`start_date === end_date`), whereas `LevelingPanel` unconditionally calls `inclusiveEnd(exclusiveIso) = addDaysIso(exclusiveIso, -1)`.
- **Fix idea:** Have `levelSchedule` (or a helper using `lastDayOf` on the latest-finishing step, matching `trackingSummary`) compute inclusive project finish dates — or track whether the project finish comes from a milestone — instead of unconditionally subtracting 1 day in `LevelingPanel.tsx`.

### G-09 — Deleting the last resource while the "Over-allocated" filter is active hides the checkbox and leaves the filter stuck on
- **Severity:** High
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/GanttViewBar.tsx:183-193`, `src/ui/components/gantt/GanttPlannerWindow.tsx:194-205`
- **Steps & reproduction (live browser):**
  1. Load a schedule with overloaded tasks, check **Over-allocated** (`gantt-filter-overloaded`) in the view bar.
  2. Open **Resources** (`gantt-resources`) and delete all resources from the plan.
  - **Expected:** Removing the last resource either clears `filter.overloadedOnly` or ignores it when the plan has no resources, so tasks remain visible.
  - **Actual:** The **Over-allocated** checkbox disappears (`hasResources` becomes `false`), while `filter.overloadedOnly` stays `true`, hiding every task in the schedule (`0 de 3 tareas`) with no visible active filter toggle:
    ```json
    {"beforeDelRes":{"rows":2,"bulkFieldVal":"resource","hasOverCheckbox":true},
     "afterDelRes":{"rows":0,"noMatchesVisible":true,"hasOverCheckbox":false,"filterCountText":"0 de 3 tareas","bulkBarPresent":false}}
    ```
- **Cause:** `GanttViewBar.tsx:183` hides the checkbox under `<Show when={props.hasResources}>`, while `filter().overloadedOnly` in `GanttPlannerWindow` is never reset when `schedule()?.resources` becomes empty (and `filterSteps` still applies `overloadedOnly`).
- **Fix idea:** In `GanttPlannerWindow.tsx`, reset `overloadedOnly: false` via a `createEffect` whenever `(schedule()?.resources?.length ?? 0) === 0`, or keep the checkbox visible whenever `props.filter.overloadedOnly` is true.

### G-10 — Dragging the right edge (`resize-end`) of a started task with `status_date` and `% complete` can leave its end date unchanged while mutating `duration_days`
- **Severity:** High
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/ganttLayout.ts:745-757`, `src/ui/components/gantt/ganttLayout.ts:837-850`
- **Minimal plan & reproduction:**
  Plan with Mon–Fri calendar, `status_date: '2026-01-09'`, and started task `T1` (`duration_days: 10`, `actual_start: '2026-01-05'`, `percent_complete: 50`, `remaining_days: undefined`, resolved `end_date: '2026-01-17'` = 5 working days left). Drag the right edge (`resize-end`) right by 1 working day (`deltaDays = 3` across the weekend).
  - **Expected:** The task's forecast `end_date` extends by 1 working day to `'2026-01-20'`.
  - **Actual:** `duration_days` silently changes from `10` to `11`, yet `end_date` stays stuck at `'2026-01-17'` (same with higher percentages such as 90% even when dragging +5 days):
    ```json
    {"before":{"dur":10,"end":"2026-01-17","pct":50,"rem":null},
     "previewRaw":{"dur":11,"end":"2026-01-20","rem":null},
     "previewSaved":{"dur":11,"end":"2026-01-17"},
     "finalAfterSave":{"dur":11,"end":"2026-01-17","pct":50,"rem":null}}
    ```
- **Cause:** `rescheduleStep` adjusts `duration_days` by `+1` (`10 -> 11`) and leaves `remaining_days` `undefined`. When `resolveScheduleDates` recomputes `remainingDays({ duration_days: 11, percent_complete: 50 })`, `done = Math.round(11 * 0.5) = 6`, so `11 - 6 = 5` — the exact same remaining duration as before.
- **Fix idea:** When resizing a started task (`actual_start && !actual_finish`) under a `status_date`, either set `remaining_days` explicitly to the new remaining working days after `status_date` or recalculate `percent_complete` from the kept elapsed work so `resolveScheduleDates` honors the dragged finish date.

### G-11 — Detached planner window re-solves the entire schedule on every BroadcastChannel snapshot, causing >1 s stalls on 2,000 tasks for simple date changes (and slow 2,000-task bulk shifts)
- **Severity:** High
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/GanttPlannerWindow.tsx:161-186`, `src/ui/components/gantt/GanttPlannerWindow.tsx:347-351`, `src/ui/components/gantt/ganttBulk.ts:74-78`
- **Steps & reproduction (live browser & Node, 2,000 tasks × 20 resources):**
  1. Load a 2,000-task schedule with 20 resources and open the detached planner window (`?view=gantt&channel=...`).
  2. Change `activeDate` by 1 day (`gantt-date`) — a view-only change that does not modify the schedule.
  3. Also run `shiftSteps` on all 2,000 tasks and open the embedded Gantt modal.
  - **Expected:** Changing `activeDate` in the detached window does not re-run CPM or resource aggregation and completes in tens of milliseconds; bulk shifting 2,000 tasks does not take multiple seconds.
  - **Actual:**
    - Detached window `changeDateRoundTripMs`: **`1,008 ms`** (over 1 second per single day step — making 4D playback unusable on 2,000 tasks).
    - Embedded modal initial open (`tOpenMs`): **`5,354 ms`**; embedded `changeDateMs`: **`510 ms`**; embedded `selectRowMs`: **`305 ms`**.
    - Node `shiftSteps(2000 tasks, +2d)`: **`2,886 ms`** (vs. `resolveScheduleDates`: `591 ms`, `resourceLoads`: `61 ms`, `levelSchedule`: `755–1,110 ms`).
    ```json
    [2000-task EMBEDDED perf]: {"tOpenMs":5354,"rowDomCount":30,"selectRowMs":305,"changeDateMs":510,"openLevelingMs":1118,"selectRowWithLevMs":455}
    [2000-task DETACHED perf]: {"selectRowRoundTripMs":26,"changeDateRoundTripMs":1008,"openLevelingMs":1070,"afterWait":1530}
    [BENCH 2000 tasks] shiftSteps (all 2000): 2886 ms
    ```
- **Cause:**
  1. Every BroadcastChannel snapshot clones `snapshot.schedule` via `structuredClone`. `schedule()` (`GanttPlannerWindow.tsx:161`) has no equality check (nor a host-supplied `scheduleVersion` counter), so every `activeDate` or `selectedStepId` update invalidates `schedule()`, forcing `resolved()` to re-run `resolveScheduleDates` (~590 ms), `loads()` to re-run `resourceLoads` + `JSON.stringify`, and `GanttTimeline` to rebuild all rows and links.
  2. In `ganttBulk.ts:74-78`, `shiftSteps` calls `resolveScheduleDates` inside `settle()` once per moved task (2,000 separate schedule-engine invocations) instead of calling `placeStep` directly.
- **Fix idea:** Send a monotonic `scheduleVersion` integer in `GanttHostSnapshot` (incremented only when `store.schedule` changes) so `GanttPlannerWindow` keeps the previous `schedule()`/`resolved()` memo when only `activeDate` or selection changes; in `ganttBulk.ts`, replace `settle()`'s `resolveScheduleDates` wrapper with `placeStep()`.

### G-12 — External MS Project XML `<AvailabilityPeriod>` ignores `<AvailableTo>`, leaving temporary availability changes active permanently
- **Severity:** High
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/exchange.ts:1463-1474`
- **Minimal plan & reproduction:**
  Import a standard MS Project XML (without VisorGuBIMGal's `[gubim4d-res:...]` note tag) where resource `Crew A` has `<MaxUnits>1</MaxUnits>` and an `<AvailabilityPeriod>` with `<AvailableFrom>2026-01-05T00:00:00</AvailableFrom>`, `<AvailableTo>2026-01-09T23:59:00</AvailableTo>`, `<AvailableUnits>2</AvailableUnits>`.
  - **Expected:** Availability increases to `2` on `2026-01-05` and returns to `MaxUnits` (`1`) — or `0` if closed-period semantics apply — on `2026-01-10` (the day after `<AvailableTo>`), or raises a warning if `<AvailableTo>` is dropped.
  - **Actual:** `<AvailableTo>` is silently ignored; `Crew A` stays at `2` units forever after `2026-01-05` with no warning:
    ```json
    [{"id":"R1","name":"Crew A","kind":"crew","units":1,"availability":[{"from_date":"2026-01-05","units":2}]}]
    ```
- **Cause:** `parseMsProjectResources` reads only `AvailableFrom` and `AvailableUnits` from each `<AvailabilityPeriod>` and ignores `AvailableTo`.
- **Fix idea:** Read `AvailableTo` on each `<AvailabilityPeriod>`; if no subsequent period starts on the next day (`addDaysIso(toDate, 1)`), insert a transition back to `units` (or `0` when MSPDI defines bounded availability periods) on `addDaysIso(toDate, 1)`.

---

## Medium

### G-13 — `levelSchedule` with `withinFloat: true` can delay project finish when a cyclic task follows a moved task, and omits moved cyclic tasks from `proposal.moves`
- **Severity:** Medium
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/leveling.ts:560-566`
- **Minimal plan & reproduction:**
  Plan with `R1` (`units: 1`): fixed task `F` (`MSO 2026-01-05`, 5d, uses `R1`), movable task `A` (`2026-01-05`, 5d, uses `R1`), non-cyclic `LONG` (`2026-01-05`, 10d -> ends `2026-01-15`), and cyclic pair `C1 <-> C2` (each 5d) where `C1` also depends on `A` (`FS`), so `C1` is `2026-01-10..15` and `C2` is `2026-01-15..20` (`maxDate = 2026-01-20`). Run `levelSchedule(plan, { withinFloat: true })` and apply it.
  - **Expected:** With `withinFloat: true`, project finish does not exceed `2026-01-20`, and every task whose start changes after `applyLeveling` appears in `proposal.moves`.
  - **Actual:** Project finish slips from `2026-01-20` to `2026-01-25` under `withinFloat: true`, and `C1`/`C2` both move +5 days without being listed in `proposal.moves`:
    ```json
    {"baseMaxDate":"2026-01-20","propFinishBefore":"2026-01-20","propFinishAfter":"2026-01-25","afterMaxDate":"2026-01-25",
     "moves":[{"stepId":"A","from_date":"2026-01-05","to_date":"2026-01-10","delayDays":5,"resourceIds":["R1"]}],
     "c1Before":"2026-01-10","c1After":"2026-01-15","c2Before":"2026-01-15","c2After":"2026-01-20"}
    ```
- **Cause:** Because `resolveScheduleDates` excludes cyclic tasks from `outgoingById` and `projFinishIso`, task `A` receives positive float (`5 d`) unaware that `C1`/`C2` depend on it. Then `leveling.ts:560-564` re-runs `placeStep` on cyclic tasks using `A`'s delayed date (pushing `C1`, `C2`, and `finishAfter` to `2026-01-25`) without recording them in `moves` or checking the `withinFloat` finish bound.
- **Fix idea:** Record moved cyclic tasks in `moves` (with `resourceIds: []`) whenever `placeStep` shifts them, and under `withinFloat: true` check whether moving a task with cyclic descendants would push `finishAfter > finishBefore` (or leave cyclic-feeding tasks unmoved when `withinFloat` is true).

### G-14 — `resolveScheduleDates` marks a milestone with `SNLT` on a non-working day as late (`totalFloatDays = -1`) even when it meets its constraint
- **Severity:** Medium
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/schedule.ts:250`
- **Minimal plan & reproduction:**
  Plan with Mon–Fri workdays calendar and a single milestone `M1` (`duration_days: 0`, `start_date: '2026-01-10'` Saturday, `constraint: { type: 'SNLT', date: '2026-01-10' }`).
  - **Expected:** `M1` starts on `2026-01-10` and `SNLT` is `2026-01-10`, so `lateStart = '2026-01-10'` and `totalFloatDays = 0` (consistent with `leveling.ts:637`, which checks `isMilestone ? limitDate : snapToWorkingDay(...)`).
  - **Actual:** `resolveScheduleDates` computes `lateStart = '2026-01-09'` and `totalFloatDays = -1` (negative float, flagged as late by `isLate` filter and `scheduleHealth`):
    ```json
    {"start":"2026-01-10","constraint":{"type":"SNLT","date":"2026-01-10"},
     "cpm":{"earlyStart":"2026-01-10","earlyFinish":"2026-01-10","lateStart":"2026-01-09","lateFinish":"2026-01-09","totalFloatDays":-1,"freeFloatDays":0,"isCritical":true}}
    ```
- **Cause:** `latestStartLimits` in `schedule.ts:250` unconditionally snaps `SNLT` backward to a working day (`snapToWorkingDay(c.date, calendar, 'backward')`), even though milestones (`durationDays === 0`) do not snap to working days in `placeStep` (line 232).
- **Fix idea:** Change line 250 of `schedule.ts` to `durationDays === 0 ? c.date : snapToWorkingDay(c.date, calendar, 'backward')`.

### G-15 — `resolveScheduleDates` overstates `freeFloatDays` on a task with a milestone successor on the same calendar
- **Severity:** Medium
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/schedule.ts:511-537`
- **Minimal plan & reproduction:**
  Plan with Mon–Sat workdays calendar:
  - `A`: `duration_days: 3`, `start_date: '2026-01-08'` (Thu..Sat -> `end_date: '2026-01-11'` Sunday).
  - `M`: milestone (`duration_days: 0`), link `A -> M` (`FS`, `lag_days: -1`), `constraint: { type: 'SNET', date: '2026-01-11' }` -> `M` starts `'2026-01-11'`.
  - `L`: `duration_days: 10`, `start_date: '2026-01-08'` (gives `A` positive total float).
  - **Expected:** `A.freeFloatDays === 0`, because delaying `A` by 1 working day (`2026-01-08 -> 2026-01-09`) pushes `M` from `'2026-01-11'` to `'2026-01-12'`.
  - **Actual:** `A` reports `freeFloatDays: 1`, even though shifting `A` by 1 working day delays `M`:
    ```json
    {"aCpm":{"earlyStart":"2026-01-08","earlyFinish":"2026-01-11","lateStart":"2026-01-16","lateFinish":"2026-01-20","totalFloatDays":7,"freeFloatDays":1,"isCritical":false},
     "mBefore":"2026-01-11","mAfterDelayA1Day":"2026-01-12"}
    ```
- **Cause:** Commit `084052c` fixed the milestone-with-lag bug in the backward pass (`schedule.ts:478`: `if (succDuration === 0 || !workTheSameDays(calendar, succCalendar))` using `latestLinkDate`), but the `freeFloatDays` calculation at line 511 only checks `if (!workTheSameDays(calendar, succCalendar))`, omitting `succDuration === 0`.
- **Fix idea:** Change the condition at `schedule.ts:511` to `if (byId.get(succId)!.duration_days === 0 || !workTheSameDays(calendar, succCalendar))` so milestone successors use `latestLinkDate` for free float just as they do for total float.

### G-16 — `GanttBulkBar` falls out of sync when the last custom calendar or resource is deleted while `Calendar` or `Resource` is selected
- **Severity:** Medium
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/GanttBulkBar.tsx:69-75`, `src/ui/components/gantt/GanttBulkBar.tsx:132-215`
- **Steps & reproduction (live browser):**
  1. Select two tasks so `GanttBulkBar` opens, and choose **Calendar** (or **Resource**) in `gantt-bulk-field`.
  2. Open **Calendars** (or **Resources**) and delete the last custom calendar (or resource).
  - **Expected:** `field()` resets to an available field (e.g. `'duration'`) so the field dropdown and value control agree.
  - **Actual:** Because `'calendar'` is removed from `fields()`, the `<select>` visually jumps to `"duration"`, while the `<Switch>` beside it still renders the Calendar `<select>` (`["Del proyecto"]`) with **Apply** enabled:
    ```json
    {"bulkFieldDisplayed":"duration","bulkValueTag":"SELECT","bulkValueOptions":["Del proyecto"],"applyDisabled":false}
    ```
- **Cause:** `fields()` filters out `'calendar'`/`'resource'` when `props.calendars`/`props.resources` becomes empty, but the `field()` signal itself stays `'calendar'` or `'resource'`.
- **Fix idea:** Derive `const activeField = () => (fields().includes(field()) ? field() : fields()[0])` and use `activeField()` in the `<select>`, `<Switch>`, and `change()`.

### G-17 — `shiftSteps` leaves stale `step.leveling` metadata on a levelled successor when its predecessor's shift already moves it to the target date
- **Severity:** Medium
- **Status:** Reproduced
- **Where:** `src/ui/components/gantt/ganttBulk.ts:83-88`
- **Minimal plan & reproduction:**
  Plan with Mon–Fri calendar and two levelled tasks: `T1` (`leveling: { start_date: '2026-01-12', original_date: '2026-01-05' }`, 5d) and `T2` (`FS` from `T1`, `leveling: { start_date: '2026-01-19', original_date: '2026-01-12' }`, 5d). Select both `T1` and `T2` and run `shiftSteps(plan, new Set(['T1', 'T2']), 2)` (bulk move +2 days).
  - **Expected:** Both `T1` and `T2` have their `leveling` delay cleared, since the user manually shifted them.
  - **Actual:** `T1.leveling` is cleared, but `T2` retains stale `leveling: { start_date: '2026-01-19', original_date: '2026-01-12' }` while starting on `2026-01-21` — so later removing the link or moving `T1` earlier unexpectedly snaps `T2` back onto the old levelling constraint:
    ```json
    {"id":"T2","start_date":"2026-01-21","leveling":{"start_date":"2026-01-19","original_date":"2026-01-12"}}
    ```
- **Cause:** After `T1` shifts +2 days, `step = settle(step, preds)` already advances `T2.start_date` to `2026-01-21 === target`, so `if (target !== undefined && step.start_date !== target)` is false and `rescheduleStep` (which deletes `leveling`) is never called on `T2`.
- **Fix idea:** When `target !== undefined && step.leveling` in `shiftSteps`, clear `step.leveling` (and re-settle) before checking `step.start_date !== target`.

### G-18 — Multi-project P6 XER `parseXerResources` counts `droppedResources` from all projects in the file, not only the selected project
- **Severity:** Medium
- **Status:** Reproduced
- **Where:** `src/domain/schedule4d/exchangeXer.ts:435-498`
- **Minimal plan & reproduction:**
  Import Project `1` from a two-project `.xer` file where Project `1` uses only a valid `RT_Labor` resource (`CREW`), while Project `2` has a role-only `TASKRSRC` assignment (`role_id = 99`).
  - **Expected:** `warnings.droppedResources === 0` when importing Project `1` (just as `countXerCosts` filters `TASKRSRC` to `projectTasks`).
  - **Actual:** `warnings.droppedResources === 1`, falsely warning the user that Project `1` lost a resource:
    ```json
    {"resources":[{"id":"CREW","name":"Crew 1","kind":"crew","units":3}],
     "warnings":{"droppedResources":1,"droppedCosts":0}}
    ```
- **Cause:** `parseXerResources(tables)` iterates over all rows of `RSRC` and `TASKRSRC` without filtering to the tasks (`task_id`) of the selected project.
- **Fix idea:** Pass the set of selected-project `task_id`s into `parseXerResources` and count dropped `TASKRSRC` / `RSRC` entries (and optionally filter imported resources) relative to the selected project.

---

## Low

### G-19 — English text `planning.leveling.worse` says `"{name} would be shorter than now"` instead of describing a larger shortage
- **Severity:** Low
- **Status:** Reproduced
- **Where:** `src/shared/i18n/en.ts:1870`
- **Expected vs. Actual:**
  - `es.ts:1870`: `'Falta más {name} que antes, sumando los días: {before} → {after}'`
  - `gl.ts:1870`: `'Falta máis {name} ca antes, sumando os días: {before} → {after}'`
  - `en.ts:1870`: `'{name} would be shorter than now, adding up the days: {before} → {after}'`
  In English, "shorter" reads as reduced duration/length rather than a larger resource shortage.
- **Cause:** Literal translation of "short" (lacking units) to comparative "shorter".
- **Fix idea:** Reword `en.ts:1870` to e.g. `'Larger {name} shortage than now, adding up the days: {before} → {after}'`.

---

## Reviewed and Found Correct

- **Existing automated checks:** `pnpm run typecheck` (0 errors); `test/t215-leveling-test.mjs` (10/10 PASS); browser E2E suite `gantt` on `gpu` (`G0`–`G21`, 22/22 PASS).
- **CPM forward/backward pass (`schedule.ts`, `calendar.ts`):** Randomized property test across 600 multi-calendar plans with all 4 link types (`FS`/`SS`/`FF`/`SF`), positive and negative lags (`-3..+5`), holidays, and milestones found **0** total-float mismatches (`tfTooBig: 0`, `tfTooSmall: 0`) on plans without external limits.
- **Start drivers (`scheduleDrivers.ts`):** Randomized property test across 500 multi-calendar plans with all 6 constraint types, actual dates, levelling delays, milestones, and negative lags found **0** tasks with empty drivers and **0** cases where removing all `slackLinks` moved `start_date`.
- **Critical paths (`criticalPaths.ts`):** Tested tie-breaking, finished trailing tasks, violated `MSO` constraints (negative slack on unmet links), and panel highlight sync/cleanup (`CriticalPathsPanel.tsx`).
- **Resource loads & levelling (`resourceLoad.ts`, `leveling.ts`):** Across 400 random plans × 2 modes (`withinFloat: true/false`) with multi-calendar tasks, availability step changes, `production.crew_id` + `assignments` combinations, fixed tasks (`actual_start`, `MSO`, `MFO`), and selective `resourceIds`, verified idempotence (`levelSchedule(applyLeveling(...)) === proposal`), `clearLeveling` exact restoration, `isLevelingApplied` accuracy, no fixed task moved, no task moved earlier, and exact parity between `unresolved` and `resourceLoads(applied)`. (Only the cyclic-successor case G-13 broke.)
- **MS Project XML round-trip (`exchange.ts`):** Complex plans with project + named calendars (including 7-day `mode: 'calendar'` task calendars), resources + availability, `production.crew_id`, levelling (both free and with user `SNET`), 11 baselines (with active baseline preserved as baseline 0), progress/remaining days, and notes containing `[brackets]` and `{braces}` round-tripped cleanly with 0 moved tasks.
- **JSON & session persistence (`exchange.ts`, `sessionDb.ts`, `schedule4dStore.ts`):** Round-trips preserved calendars, resources, assignments, production, levelling, and 11 baselines; `setCalendars`, `setResources`, `addBaseline`, and `applyLeveling` each undo/redo cleanly in a single step.
- **Cross-plan copy/paste (`ganttBulk.ts`):** Verified translation of calendars and resources by name across plans with different IDs (`C1 -> C9`, `R1 -> R9`), stripping of `leveling` and 3D bindings on copies, and `incomplete` count reporting.
- **Gantt drag preview vs. saved (`ganttLayout.ts`):** Fuzz test across 300 multi-calendar plans × 3 drag modes (`move`, `resize-start`, `resize-end`) with links, constraints, and levelling found 0 mismatches between `savedStepDates` preview and committed `applyBarDrag` dates (on unstarted tasks; started-task `resize-end` is G-10).
- **Schedule comparison (`scheduleCompare.ts`, `planVersion.ts`), quality checks (`scheduleHealth.ts`), time-location (`timeLocation.ts`), and SVG printing (`ganttPrint.ts`):** Checked empty schedules, milestone-only schedules, XML escaping, no `<rect>` elements in print SVGs, and multi-baseline comparison.
- **i18n (`es.ts`, `gl.ts`, `en.ts`):** Checked all new `gantt.production`, `gantt.baseline*`, `schedule4d.import*`, and `planning.*` keys across all three languages; keys match and Spanish/Galician wording is consistent (only `en.ts` G-19 found).

## Not Reviewed or Could Not Test

- **Real external MS Project `.xml` and Primavera P6 `.xer` files:** Only hand-crafted fixtures were tested; real-world exports from MS Project or Primavera P6 (such as recurring calendar exceptions, non-standard `rsrc_type` values, or `LevelingDelay` fields) were not available.
- **3D model QTO measurement (`stepQuantities.ts`, `elementQuantities.ts`) on large multi-model IFC files:** Code was audited statically and covered by `gantt-check.mjs` G9 on `SimpleWall.ifc`, but not stress-tested on large multi-model IFC scenes or with hidden/corrupt meshes in the browser.
- **Physical PDF rendering in a PDF viewer:** `ganttToSvgPages` output and `gantt-check.mjs` G6 byte generation were verified, but multi-page PDF visual layout was not manually inspected in a PDF reader.
- **Full non-Gantt E2E suites:** Only `E2E_SUITES=gantt` (plus custom Chrome/CDP scripts for embedded & detached planner windows) was run; unrelated viewer suites (`e2e`, `glb`, `compare`, `k1`, `a11y`, `p1`, `tree`, `tc`) were not run.
