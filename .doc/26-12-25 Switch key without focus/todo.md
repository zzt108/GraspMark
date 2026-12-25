# Tasks: a key of its own for the switch, wherever the focus is

Specification: `spec.md`. Approved by the user on 2026-12-25.

- [x] **1. Example in the real VS Code** (`View.SwitchCommands`, `View.feature`): `SKILL.md` outside the opened folder, focus in the Explorer, `Shift+Alt+V` twice. The other examples get the new key. Ctrl+Shift+E goes to the Explorer.
  - **Verification:** red with the keys of today.
- [x] **2. The two keys and their "when" clauses** in `package.json`, the new key in `README.md`, and the check of the clauses in `markdownFiles.test.ts`.
  - **Verification:** `npm test`; the check is red with the old clauses; the examples of task 1 are green.
- [x] **3. Finish:** `npm --prefix test run rules:overview`, lint, type check, and `npm run test:all` (about 2.5 minutes).
  - **Verification:** all green.
- **Bug class:** the examples of task 1 and the check of task 2.

## State on 2026-12-25, for the next session

- Phase 3 is finished, committed and pushed to the draft PR no. 6. `npm run test:all` on this code: 2055 passed, no known failure. The new scenario was red with the new key and the old conditions.
- Phase 4, 5 and 6 are done (`review.md`, `test-quality.md`, `dry-solid.md`). QA verdict: not ready to merge, the key closes a notebook (F1).
- **Next:** the user decides on the findings; the accepted ones become tasks here.
- Then closing the feature. After the merge the new version is installed into the user's VS Code (`CLAUDE.md`, "After each PR merge").
- Not tried: the key on a Mac, and whether Alt+Shift changes the keyboard language in Windows when V is pressed with it.
- After this bug comes Milestone 2 (PlantUML).
