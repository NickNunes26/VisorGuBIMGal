# feat(5d): budgets in BC3, from the model to the accounts

## What it adds
- **Budget:** opens, edits and saves BC3 (FIEBDC-3) files, next to the planner or in its own window. Spreadsheets can be imported, and a budget can be made from the model by rules.
- **With the model:** items linked to elements both ways, measured quantities compared, colours by cost and certification.
- **Work:** certifications by item or by measurement line, change orders, closing, forecast, earned value, price revision with the official formulas.
- **Purchases:** suppliers, price requests, contracts, delivery notes, invoices, real cost, cash flow and entries for the books.
- **Documents:** PDF and Excel reports with templates, specifications, waste, carbon, quality, safety, maintenance.
- **Help:** price banks, parametric prices, measuring on plans, and an assistant that works on the computer by default.

Nothing leaves the computer unless the user sets up an external model for the assistant.

- **Main screen:** the budget and the planner are in the top bar, and the tabs have plain names.

## Bug hunt
Six rounds, a second review of their fixes and a second pass of the interface, listed in `docs/25_5d_bug_hunt.md` §10. Each fix has a check, except those named below.

## Known limits
- Price revision: one formula per contract, and it has no report.
- In Galician, in browsers without that language, the months of the dates are in Spanish.
- Above 400 items, some fields take the code of the item instead of showing a list.
- In a small window (under 1000 px wide and 720 px high, or under 560 px high) the budget opens over the model.
- Maintenance: proposed tasks keep the old elements when the budget changes.

## Not tested
- The installer of the desktop app.
- The Excel files in a real spreadsheet program: only their contents are checked.
- A price revision against a real approved one.
- Rounds 2 to 6 and the later reviews had one reviewer, the same that wrote the fixes.
- Checked only by reading: the sign of provisional indexes when two amounts cancel out.

## Tests
On the last commit (`b784608`), on one Windows computer:
- Types: clean. Unit tests: 148 of 148 files.
- Browser: 58 of 58 suites in each of the three modes (`gpu`, `gl2`, `none`).
- Desktop: 16 of 16 checks, in the release and debug shells.
- CI: not run yet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
