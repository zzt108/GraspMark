# Tasks: three small bugs

Specification: `spec.md`. Approved by the user on 2026-12-26.

The slow tests take about 2.5 minutes for each run and need the approval of the user. They are planned three times: in task 2, in task 4 and in task 7.

## Links

- [ ] **1. A test copy in portable mode:** `test/support/portableVsCode.ts` (new), used by `test/support/runProbe.ts` and `test/window/realVsCode.ts`. Both runs stop with an error when VS Code is not in portable mode. No Rule ID: this is not behaviour of Graspmark.
  - **Verification:** type check and `npm test` are green. The slow run of task 2 shows the rest.

## Cancel

- [ ] **2. Examples with "Cancel", seen red** (`View.SwitchCommands`, `test/features/View.feature`, `@slow`): from the plain text with the button, and from the formatted view with Shift+Alt+V. With the new text of the rule.
  - **Verification:** slow run. Only the two new examples are red, because a second tab opens. Both runs of VS Code start in portable mode. The registry entry for `vscode://` in the copy of the Claude app is set to the user's own VS Code before the run, and still names it after the run (section 4 of `spec.md`). Without the variable, each of the two runs stops with its error (tried apart from the slow run).
- [ ] **3. The switch stops when the tab stays open:** one function in `src/extension.ts` for both directions, with `vscode.window.tabGroups.close`.
  - **Verification:** `npm run webpack`, lint and `npm test` are green.
- [ ] **4. The examples of task 2 are green.** Look also at a pinned tab: a difference from today is reported.
  - **Verification:** slow run, no known failure. If `tabGroups.close` does not give `false` after "Cancel", stop and report.

## Buttons

- [ ] **5. Examples in inline code, seen red** (`View.ToolbarWorks`, `test/features/View.feature`): the table in section 5 of `spec.md`, with the new text of the rule.
  - **Verification:** `npm test`. Red are the examples that `facts.md` names as wrong today; the others are green.
- [ ] **6. One check for the five buttons** in `src/editor/commands.js`. "Link" still takes a link away whose text is code.
  - **Verification:** `npm test` is green.

## Finish

- [ ] **7. Texts and all tests:** `docs/user-guide.md` (the row about "Cancel" goes away, one sentence about the buttons), `CLAUDE.md` (slot "Manual check": portable mode), `npm --prefix test run rules:overview`, `.version/pr-<N>`, lint, type check.
  - **Verification:** `npm test`, then the slow run: all green, no known failure.

- **Bug class:** the stop of both runs outside portable mode (task 1); the examples with "Cancel" (task 2); the examples in inline code for all five buttons (task 5).
- **Manual check:** none, see section 5 of `spec.md`.
