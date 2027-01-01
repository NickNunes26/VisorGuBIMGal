# Gantt planner bug hunt (Claude)

Branch `feat/gantt-resources` at `4e2714a`, compared with `main`. Report only: no code was changed.

| Severity | Bugs |
|---|---|
| Critical | 1 |
| High | 6 |
| Medium | 3 |
| Low | 5 |

"Also in `main`" marks a cause that is older than this branch.

## Critical

### C-01 A levelled task jumps back in time when its link or predecessor is removed
- Severity: Critical (wrong date without a warning; it needs a plan that changed after it was levelled)
- Status: Reproduced (real store)
- Where: `src/domain/schedule4d/schedule.ts:218` (`own = step.leveling?.original_date`); reached from `src/ui/stores/schedule4dStore.ts:328` `removeStepLink` and `src/ui/components/gantt/ganttBulk.ts:212` `removeSteps`
- Steps: Monday to Friday calendar, crew of 1. `Busy` (10 d, crew) and `Pred` (3 d) start on 2026-03-02; `Task` (5 d, crew) follows `Pred`.
  1. Level with "allow delay": `Task` moves to 2026-03-16.
  2. Move `Pred` to 2026-05-04: `Task` goes to 2026-05-07.
  3. Remove the link, or delete `Pred`.
- Expected: `Task` stays on 2026-05-07, as it does in the same plan without levelling. Actual: it jumps to 2026-03-16, with no message.
- Cause: an ordinary task without links keeps its current start, but a levelled one goes back to the dates stored on the day of the levelling.
- Fix idea: when a task loses its last link, drop `leveling` and keep its current start.

## High

### C-02 Every edit freezes the viewer for seconds in a plan of 2,000 tasks
- Severity: High
- Status: Reproduced (real app, development build, planner open inside the viewer; a production build may be faster)
- Where: `src/ui/components/Schedule4dPanel.tsx:943-957` (list of tasks); also in `main`
- Steps: load 2,000 tasks, one calendar, no holidays. Open the 4D panel and the planner. Change the duration of one task.
- Expected: close to the time of the calculation (about 0.4 s alone). Actual: 4.9 s blocked in two runs, 5.6 to 6.1 s until painted. With 28 holidays, 1,000 tasks take 2.6 s and 2,000 tasks take 6.5 to 8.1 s.
- Cause: the profile of the first case shows about 2.8 s of 4.5 s rebuilding the task list of the 4D panel, which sits behind the planner. Its groups are new objects after each calculation, so every row and icon is made again. The plan is also calculated twice, by the store and by the planner.
- Fix idea: key the groups by phase name and draw only the visible rows, or none while the planner covers them.

### C-03 Calculating a large plan with task calendars and holidays is slow
- Severity: High
- Status: Reproduced
- Where: `src/domain/schedule4d/schedule.ts:130` `latestLinkDate`; `src/domain/schedule4d/calendar.ts:45` `compileWorkCalendar`
- Steps: 2,000 tasks, about two links each, half of them with one of three calendars of their own. Time one `resolveScheduleDates`.
- Expected: about 0.2 s, as `docs/18_gantt_resources.md:139` says for 2,000 tasks. Actual:

| Holidays | One calendar | Task calendars |
|---|---|---|
| 0 | 0.4 s | 0.7 s |
| 28 | 1.8 s | 5.2 s |

- Cause: the backward pass tries dates one by one, and every date operation compiles the calendar again, with its holiday list. The cost with holidays and a single calendar is also in `main` (1.7 s).
- Fix idea: compile each calendar once per calculation and pass the compiled one down.

### C-04 The histogram names one resource and draws another
- Severity: High
- Status: Reproduced (real app, planner inside the viewer). Not reproduced in the separate window, where I only tried a change of the active date.
- Where: `src/ui/components/gantt/ResourceHistogram.tsx:178-199`
- Steps: a plan with `Crew` and `Crane`. Open the histogram and choose `Crane`. Change the units of the resources.
- Expected: the selector still says `Crane`. Actual: it says `Crew`, while the bars, the peak and the excess are those of `Crane`.
- Cause: the options are made again with the new resource objects, the browser goes back to the first one, and the value of the `select` is not set again because it has not changed.
- Fix idea: set `selected` on each option, as `CompareSidebar.tsx` does.

### C-05 Availability edited in MS Project is ignored when the file came from this app
- Severity: High
- Status: Reproduced (exported file edited by hand, not saved by MS Project)
- Where: `src/domain/schedule4d/exchange.ts:1460`
- Steps: export a plan whose crew has 1 unit from 2026-04-01. Change `AvailabilityPeriods` to 5 units from 2026-05-01. Import.
- Expected: 5 units from 2026-05-01. Actual: 1 unit from 2026-04-01, no warning. Without the app's note the same file is read well.
- Cause: the list in the app's note wins over the one in the file.
- Fix idea: read the periods from the file; use the note only for the id and the kind.

### C-06 The end of an MS Project availability period is ignored
- Severity: High
- Status: Reproduced (file written by hand, not saved by MS Project)
- Where: `src/domain/schedule4d/exchange.ts:1461-1473`
- Steps: import a resource with one period: 2 units from 2026-03-02 to 2026-03-31.
- Expected: 0 units from 2026-04-01. Actual: 2 units for ever, so later overloads are not shown. No warning.
- Cause: `AvailableTo` is never read.
- Fix idea: add a change to 0 units the day after a period ends, unless another one starts there.

### C-07 Worked Saturdays and repeated holidays are lost on import, and a changed finish is not reported
- Severity: High
- Status: Reproduced (files written by hand). Also in `main`.
- Where: `src/domain/schedule4d/exchange.ts:990-995` and `:1861-1870`; `src/domain/schedule4d/exchangeXer.ts:264-268` and `:933-942`
- Steps: import a Monday to Friday calendar with one Saturday marked as worked, and a task that uses that Saturday. In the MS Project file the task finishes on 2026-03-12.
- Expected: the same finish, or a warning. Actual: it finishes on 2026-03-13 and no warning appears. A yearly or weekly holiday (`Type` other than 1) is also left out in silence. P6 worked days are left out in the same way.
- Cause: the plan has no worked exceptions, and the importers compare only the start of each task with the file. A successor that moves is reported, but not the task itself.
- Fix idea: compare the finish too, count the calendar exceptions left out, and expand yearly and weekly ones into dates.

## Medium

### C-08 Levelling breaks a link to a mandatory task without a warning
- Severity: Medium
- Status: Reproduced
- Where: `src/domain/schedule4d/leveling.ts:635-690` (`missedLimits`)
- Steps: crew of 1. `Busy` (5 d, crew) and `Wall` (3 d, crew) start on 2026-03-02. `Pour` (2 d) follows `Wall` and must start on 2026-03-05 (`MSO`). Level with "allow delay".
- Expected: a warning, as for deadlines, SNLT and FNLT. Actual: `Wall` moves to 2026-03-09, after `Pour` has finished. `missedLimits` and `worse` are empty.
- Cause: only the limits written in the moved task are checked, not the fixed dates of its successors.
- Fix idea: also report the links from moved tasks to fixed tasks that become violated.

### C-09 P6 import brings in the resources of other projects
- Severity: Medium
- Status: Reproduced (file written by hand)
- Where: `src/domain/schedule4d/exchangeXer.ts:418` and `:643`
- Steps: import a file where resource `Other` and a material are used only by a second project.
- Expected: only the resources of the chosen project. Actual: `Other` appears in the plan, and the warning counts a dropped material that this project does not use.
- Cause: the resource table is read whole, without looking at the assignments of the project.
- Fix idea: keep and count only the resources assigned to activities of the chosen project.

### C-10 Assignments are lost on import without a warning
- Severity: Medium
- Status: Reproduced (files written by hand)
- Where: `src/domain/schedule4d/exchange.ts:1490` (MS Project); `src/domain/schedule4d/exchangeXer.ts:886-901` (P6)
- Steps: (a) an MS Project file with a resource on a summary task; (b) a P6 assignment with `target_qty` 56 and `target_qty_per_hr` 0.
- Expected: the assignment, or a warning that it was left out. Actual: it is gone, and no counter mentions it. In (b) a blank rate works, but a 0 does not.
- Cause: (a) summary tasks do not become tasks, and their assignments are not counted; (b) a rate of 0 is taken as "no units" instead of using the total.
- Fix idea: count what is left out; in P6, use the total when the rate is 0.

## Low

### C-11 A P6 rate that starts in the future applies from the beginning
- Severity: Low
- Status: Reproduced (file written by hand)
- Where: `src/domain/schedule4d/exchangeXer.ts:465`
- Steps: a resource whose only rate is 5 units from 2027, in a plan of 2026.
- Expected: the default units until 2027. Actual: 5 units from the first day.
- Cause: the first rate is used as the base, whatever its date.
- Fix idea: use the default units as the base when the first rate starts after the project.

### C-12 A P6 maximum of 0 gives a resource with no units
- Severity: Low
- Status: Suspected. The result is reproduced, but a real P6 file is needed to know whether 0 means "not set".
- Where: `src/domain/schedule4d/exchangeXer.ts:423` and `:465`
- Steps: a rate with `max_qty_per_hr` 0 and a task of 7 days that uses the resource.
- Expected: if 0 means "not set", the default units. Actual: 0 units and 7 overloaded days.
- Cause: 0 is taken as a real limit.
- Fix idea: check real files; if it means "not set", ignore that rate or warn.

### C-13 A copy of a levelled task starts earlier than the original
- Severity: Low
- Status: Reproduced
- Where: `src/ui/components/gantt/ganttBulk.ts:330`
- Steps: level the plan of C-01, step 1, then copy and paste `Pred` and `Task` together.
- Expected: the copy starts on 2026-03-16; the code comment says "It keeps its date". Actual: it starts on 2026-03-05.
- Cause: the copy loses `leveling`, and its link takes it back to the earliest date. A copy without links does keep its date.
- Fix idea: keep the delay in the copy, or tell the user that its date is not levelled.

### C-14 Float is one day wrong in rare link combinations
- Severity: Low
- Status: Reproduced. Compared with brute force on 27,592 tasks: 19 wrong total floats and 13 wrong free floats, all by one day.
- Where: `src/domain/schedule4d/schedule.ts:382-541`
- Steps: Monday to Friday. `T3` (1 d, 2026-03-09), SF+0 to `T4` (4 d), SS+3 to `T5` (2 d); `T6` (6 d) starts on 2026-03-09.
- Expected: `T3` can slip 5 days without moving the finish. Actual: its total float is 4. In other cases it is 0 instead of 1, so the task looks critical. A milestone that falls after a weekend can show one day too many of free float.
- Cause: not isolated. The errors appear only next to SF and SS links or milestones by non-working days, so the rounding to working days in the backward pass is the likely place.
- Fix idea: check the late date of each task by moving it forward again, as `latestLinkDate` does for tasks with different calendars.

### C-15 A half-written availability change passes to another resource
- Severity: Low
- Status: Reproduced (real app)
- Where: `src/ui/components/gantt/ResourcesPanel.tsx:29-30`
- Steps: open a resource, type a date and units for a change without adding it, then choose another resource.
- Expected: empty fields. Actual: the date and units are still there, ready to be added to the wrong resource.
- Cause: the two fields live in a form that is not created again for the new resource.
- Fix idea: clear them when the resource changes.

## Reviewed and found correct

- **Dates:** 20,000 random plans against an independent calculation (links, lags, task calendars, constraints, progress): no difference. A second calculation changes nothing.
- **Levelling:** 5,000 plans in both modes. Promised finish and dates, no task moved earlier, repeat and removal, loads, peaks, overloaded days, unresolved days and missed limits are right, except C-08.
- **Our own files:** JSON (400 plans), MS Project XML (1,500) and CSV (without task calendars or levelling) come back equal, apart from the documented limits.
- **Saved session:** 400 plans with calendars, resources and progress are accepted. A levelled plan comes back identical.
- **Bulk moves, drag preview against saved result, late starts and start causes:** 2,500 plans, no difference. Pasting is right except C-13.
- **Undo:** one step for deleting a resource, levelling, changing calendars, deleting tasks, and an edit from the separate window.
- **Extreme plans:** 500 random plans (half with a circular link), an empty plan, a lone milestone, 5,000-day tasks and a week without working days: no crash in levelling, quality check, critical paths, loads, causes or printing, and no invalid number in the printed pages.
- **Texts:** all planner keys exist in es, gl and en, with the same parameters. I read the ones for calendars, resources, histogram and levelling.
- **Existing checks:** type check passes, planner browser suite passes 22 of 22, and the unit tests I ran (`t203` to `t216`, without `t207`) pass.

## Not reviewed or not tested

- Files saved by real MS Project or P6: every altered file was written by hand.
- The look of the printed PDF, and the figures inside the critical paths panel: only that they do not fail.
- Durations from quantities with a real model: code read only.
- Both windows editing the same plan at the same time.
- Plans with a circular link in MS Project XML: 19 of 250 came back with other dates. Not investigated, since such a plan has no right dates.
- The separate window with 2,000 tasks, and any production build.
- The keyboard beyond the existing browser suite.
- Parts of the branch outside the planner (coordinates, GIS, clashes).
