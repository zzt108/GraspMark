# Tasks: a key of its own for the switch, wherever the focus is

Specification: `spec.md`. Approved by the user on 2026-12-25.

- [x] **1. Example in the real VS Code** (`View.SwitchCommands`, `View.feature`): `SKILL.md` outside the opened folder, focus in the Explorer, `Shift+Alt+V` twice. The other examples get the new key. Ctrl+Shift+E goes to the Explorer.
  - **Verification:** red with the keys of today.
- [x] **2. The two keys and their "when" clauses** in `package.json`, the new key in `README.md`, and the check of the clauses in `markdownFiles.test.ts`.
  - **Verification:** `npm test`; the check is red with the old clauses; the examples of task 1 are green.
- [x] **3. Finish:** `npm --prefix test run rules:overview`, lint, type check, and `npm run test:all` (about 2.5 minutes).
  - **Verification:** all green.
- **Bug class:** the examples of task 1 and the check of task 2.

## Follow-ups of the reviews (approved by the user on 2026-12-25)

- [x] **4. Stronger example** (T1, T2, T3, T4, T6 of `test-quality.md`): what is selected in the Explorer, the real keys, a longer limit, the view ID from `package.json`.
  - **Verification:** `npm test`; the example is red when the file lies in the opened folder.
- [x] **5. Notebook** (F1 of `review.md`): the clause, its fast check, an example of `View.SwitchCommands` in VS Code.
  - **Verification:** seen red with the old clause and the old command: the tab became "cells.ipynb • Cell 1". With the new command alone the notebook stays too; the clause itself is held by the fast check.
- [x] **6. The command takes the file of the active tab** (F2, F5): `src/extension.ts`, an example with the focus in the Output panel.
  - **Verification:** the example is red with the old command.
- [x] **7. Texts** (F3, F6, T5): `README.md`, the new wording of the rule, `rules:overview`.
  - **Verification:** `npm test`; the setting for the terminal was tried.
- [x] **8. Finish:** lint, type check, `npm run test:all` (approved), then the re-review.
  - **Verification:** all green.
- **Bug class:** the examples of tasks 5 and 6 and the check of the clause.
- **New step phrases:** no existing step can say that a file is outside the folder, that two keys are pressed in turn, or where the focus is.

## State on 2026-12-25, for the next session

- Phase 3 is finished, committed and pushed to the draft PR no. 6. `npm run test:all` on this code: 2055 passed, no known failure. The new scenario was red with the new key and the old conditions.
- Phase 4, 5 and 6 are done (`review.md`, `test-quality.md`, `dry-solid.md`). QA verdict: not ready to merge, the key closes a notebook (F1).
- Tasks 4 to 8 are done. `npm run test:all`: 2061 passed, no known failure.
- The re-review found everything resolved: ready to merge. Its wording finding is corrected in `README.md` and `spec.md`.
- `review.md`, `test-quality.md` and `dry-solid.md` are deleted when the feature is closed; the history of the branch keeps them. What stays open is in `.doc/plans-issues.md`.
- **Next:** the merge, when the user asks for it. After it the new version is installed into the user's VS Code (`CLAUDE.md`, "After each PR merge").
- Not tried: the key on a Mac, and whether Alt+Shift changes the keyboard language in Windows when V is pressed with it.
- After this bug: Milestone 2 (PlantUML), or first the click into a table (backlog, Issues); the user decides.
