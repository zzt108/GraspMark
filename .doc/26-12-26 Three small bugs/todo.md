# Tasks: three small bugs

Specification: `spec.md`. Approved by the user on 2026-12-26.

The slow tests take about 2.5 minutes for each run and need the approval of the user. They are planned three times: in task 2, in task 4 and in task 7.

## Links

- [x] **1. A test copy in portable mode:** `test/support/portableVsCode.ts` (new), used by `test/support/runProbe.ts` and `test/window/realVsCode.ts`. Both runs stop with an error when VS Code is not in portable mode. No Rule ID: this is not behaviour of Graspmark.
  - **Verification:** type check and `npm test` are green. The slow run of task 2 shows the rest.

## Cancel

- [x] **2. Examples with "Cancel", seen red** (`View.SwitchCommands`, `test/features/View.feature`, `@slow`): from the plain text with the button, and from the formatted view with Shift+Alt+V. With the new text of the rule.
  - **Verification:** slow run. Only the two new examples are red, because a second tab opens. Both runs of VS Code start in portable mode. The registry entry for `vscode://` in the copy of the Claude app is set to the user's own VS Code before the run, and still names it after the run (section 4 of `spec.md`). Without the variable, each of the two runs stops with its error (tried apart from the slow run).
- [x] **3. The switch stops when the tab stays open:** one function in `src/extension.ts` for both directions, with `vscode.window.tabGroups.close`.
  - **Verification:** `npm run webpack`, lint and `npm test` are green.
- [x] **4. The examples of task 2 are green.** Look also at a pinned tab: a difference from today is reported.
  - **Verification:** slow run, no known failure. If `tabGroups.close` does not give `false` after "Cancel", stop and report.

## Buttons

- [x] **5. Examples in inline code, seen red** (`View.ToolbarWorks`, `test/features/View.feature`): the table in section 5 of `spec.md`, with the new text of the rule.
  - **Verification:** `npm test`. Red are the examples that `facts.md` names as wrong today; the others are green.
- [x] **6. One check for the five buttons** in `src/editor/commands.js`. "Link" still takes a link away whose text is code.
  - **Verification:** `npm test` is green.

## Finish

- [x] **7. Texts and all tests:** `docs/user-guide.md` (the row about "Cancel" goes away, one sentence about the buttons), `CLAUDE.md` (slot "Manual check": portable mode), `npm --prefix test run rules:overview`, `.version/pr-<N>`, lint, type check.
  - **Verification:** `npm test`, then the slow run: all green, no known failure.

- **Bug class:** the stop of both runs outside portable mode (task 1); the examples with "Cancel" (task 2); the examples in inline code for all five buttons (task 5).
- **Manual check:** none, see section 5 of `spec.md`.

## Follow-ups of the QA review (decided by the user on 2026-12-26)

- [x] **8. Texts** (F3 of the QA review): the rule `View.ToolbarWorks` and the user guide say that "Link" still takes a link away; the example has a scenario of its own.
  - **Verification:** `npm test`, then the slow run: all green, no known failure.
- **To the backlog:** F1, F2, F5 and F6. **Stays as it is:** F4.
- **No re-review:** only texts and the place of one example change.

## State on 2026-12-26

- Phase 3 is finished. The last slow run: 2883 passed, no known failure. `npm test`, lint and type check are green.
- **Task 2:** the two examples were red because of a second tab. The committed overview of the rules was red too, because it was not generated yet.
- **Links, tried both ways:** in portable mode the registry entry kept the user's own VS Code. Without portable mode both runs stopped with their error, and the test copy had written itself into the entry. So the check can tell the two apart.
- `--user-data-dir` is still passed. Portable mode ignores it; without that mode it keeps VS Code away from the user's own profile until the run stops.
- **Task 5:** 15 examples were red, as `facts.md` says.
- **Tasks 4 and 7** share one slow run, because tasks 5 and 6 were done before it.
- **A pinned tab (read in VS Code, not tried):** the old command did not close a pinned tab, so the file stayed open in it and the other view opened beside it or in another tab. The new call closes the pinned tab, and the other view opens in a tab that is not pinned.
