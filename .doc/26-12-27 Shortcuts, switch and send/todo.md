# Tasks: shortcuts, switch and send

Specification: `spec.md`. Approved by the user on 2026-12-27, with the findings of the spec review and without the repair of undo.

The slow tests take about 4 minutes for each run. They are planned three times: in task 2, in task 6 and in task 8. The last one is needed only if code changed after task 6.

Each new or changed example is seen red before the code that makes it green.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.
  - Done: PR 13.
- [x] **2. The slow examples, seen red** (`View.VsCodeShortcuts`, `View.SwitchCommands` in `test/features/View.feature`; `Send.UnreadNotSent` in `test/features/Send.feature`; all `@slow`): Ctrl+K, then Z; the wrong tab; the button of a group that is not active, with both kinds of view in the active one; the only tab of a group, clean and with the three answers; newer text with the same length, and with an older time. Files: the steps, `test/window/realVsCode.ts`, `test/window/observations.ts`. With the new texts of the rules.
  - **Verification:** type check and lint are green. Slow run: the new examples are red for the reason that `facts.md` describes, except those that describe what works today; nothing else is new.
  - Done on 2026-12-27. The first slow run stopped at two mistakes in the new test code (the Explorer shows only the files in view; a step used twice), so the red examples were seen in a separate run of only the new parts in the test copy of VS Code: the wrong tab closed, the group lost, the newer text overwritten, "alphaz" after Ctrl+K, then Z.
- [x] **3. The key after Ctrl+K** (`View.VsCodeShortcuts`, `test/features/View.feature`, the examples without `@slow`): `src/editor/shortcuts.js`, `src/editor/editor.js`, steps, `test/browser/editorPage.ts` if needed. The example "Ctrl+K is left to VS Code" moves here from `View.ShortcutsWork`. Also AltGr+K, which writes "ł" on a Hungarian keyboard and must not start the waiting.
  - **Verification:** the examples are red without the handler; `npm test` is green, except for examples that name task 4.
  - Done on 2026-12-27: 10 steps red before, green after.
- [x] **4. No save over newer text** (`Send.UnreadNotSent`, `test/features/Send.feature`, the examples without `@slow`): `src/saveState.ts`, `src/openDocument.ts`, `src/markdownEditor.ts` (start and end of every save). First the stand-in of `test/support/sendOrder.test.ts` writes the file and reports the save a step later, and the test counts the saves that were left out although nobody else wrote. `test/support/saveState.test.ts`: the tests "is none while a save of ours runs" and "does not believe a reading during which a save of ours began" change, because the file is read before the save; what they check stays.
  - **Verification:** the count is above 0 without the exception for a running save, and 0 with it, also with 20000 runs (`GRASPMARK_ORDER_RUNS`, once). `npm test` is green.
  - Done on 2026-12-27: without the exception 100 of 5000 orders leave out a save, with it 0 of 20000. The random orders also showed that a letter typed in another view during the reading was sent; "Send" now does not save then. Bug class: `sendOrder.test.ts` lets readings end late.
- [x] **5. The switch** (`View.SwitchCommands`, `test/features/View.feature`): `src/switchView.ts` (new), `src/extension.ts`, `src/activeView.ts` without `lastActiveDocument`, `package.json` (the buttons ask for `activeCustomEditorId`), `test/support/markdownFiles.test.ts`.
  - **Verification:** `npm run webpack`, lint, type check and `npm test` are green. `markdownFiles.test.ts` still fails when the conditions of `package.json` and the code disagree (tried once, then taken back). The slow run of task 6 shows the rest.
  - Done on 2026-12-27.
- [x] **6. All slow examples are green.**
  - **Verification:** slow run, no known failure.
  - Done on 2026-12-27: 3312 steps green, no known failure. Two runs before it stopped or failed at the test code: a click on "Don't Save" that still waited answered the question of the next case. Repeated 8 times for each of the three answers after the correction, always as expected.
- [x] **7. Texts:** `docs/user-guide.md` (shortcuts that begin with Ctrl+K and their limit; the switch in a split window; "Send" and "Save" do not overwrite newer text, Ctrl+S and automatic saving can), `npm --prefix test run rules:overview`, `.doc/plans-issues.md` (the repaired bugs leave the list of ideas).
  - **Verification:** `npm test`, lint and type check are green.
  - Done on 2026-12-27.
- [x] **8. Guided manual check (manual, with the user),** in the test copy of VS Code: Ctrl+K, then Z on a real keyboard; the switch of the only tab in a split window, without and with unsaved changes. Test data: generated `.md` files in a temporary folder.
  - **Verification:** the user sees each expected result in `manual-check.md`. If code changed after task 6, a slow run follows: all green, no known failure.
  - First round on 2026-12-27: steps 1 and 2 of `manual-check.md` failed. After Ctrl+K, then Z no "z" is typed, but nothing can be typed at all. Repaired in task 9. Second round after it: steps 1 and 2 as expected, also typing after the command palette.
- [x] **9. The focus comes back** (`View.FocusReturns`, `test/features/View.feature`; found in task 8): `src/editor/editor.js`, steps, `test/browser/editorPage.ts`, `test/window/realVsCode.ts`.
  - **Verification:** the examples are red without the repair; slow run: all green, no known failure.
  - Done on 2026-12-27: the last slow run is green (3333 steps, no known failure). Of the two slow runs before it, one failed at "the command palette is opened and closed". The cause is not known: 70 more tries passed (4, 6 and 60) and so did the two runs after it. The other failed because the test read `at-once.md` while VS Code was probably still writing it; the test now waits half a second.

**Bug class:** task 2 (all tabs of all groups are compared, and the file after each send), task 3 (any second key, not only Z) and task 4 (random orders of events, with a count of saves that were left out). Task 9: the page's examples take the focus away and give it back, for the text and for a button, and the slow test types after Zen Mode and the command palette without a click.
