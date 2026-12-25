# Tasks: a key of its own for the switch, wherever the focus is

Specification: `spec.md`. Approved by the user on 2026-12-25.

- [ ] **1. Example in the real VS Code** (`View.SwitchCommands`, `View.feature`): `SKILL.md` outside the opened folder, focus in the Explorer, `Shift+Alt+V` twice. The other examples get the new key. Ctrl+Shift+E goes to the Explorer.
  - **Verification:** red with the keys of today.
- [ ] **2. The two keys and their "when" clauses** in `package.json`, the new key in `README.md`, and the check of the clauses in `markdownFiles.test.ts`.
  - **Verification:** `npm test`; the check is red with the old clauses; the examples of task 1 are green.
- [ ] **3. Finish:** `npm --prefix test run rules:overview`, lint, type check, and `npm run test:all` (about 2.5 minutes).
  - **Verification:** all green.
- **Bug class:** the examples of task 1 and the check of task 2.
