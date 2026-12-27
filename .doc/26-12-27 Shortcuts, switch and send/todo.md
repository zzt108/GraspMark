# Tasks: shortcuts, switch and send

Specification: `spec.md`. Approved by the user on 2026-12-27, with the findings of the spec review and without the repair of undo.

The slow tests take about 4 minutes for each run. They are planned three times: in task 2, in task 6 and in task 8. The last one is needed only if code changed after task 6.

Each new or changed example is seen red before the code that makes it green.

A decision about the product or its checks stands in front of the first task that it caused.

**Decision (user, 2026-12-27):** the unsaved mark that stays after undo is not repaired; no task follows from it. This replaces the plan of round 3, which had the repair in it. **Why:** the repair can throw away the unsaved changes of another file, if the user goes to another tab at that very moment. The mark that stays is only a nuisance.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.
  - Done: PR 13.
**Decision (user, 2026-12-27):** the behaviour is written down and tested as Example Mapping rules. **Why:** not recorded.

- [x] **2. The slow examples, seen red** (`View.VsCodeShortcuts`, `View.SwitchCommands` in `test/features/View.feature`; `Send.UnreadNotSent` in `test/features/Send.feature`; all `@slow`): Ctrl+K, then Z; the wrong tab; the button of a group that is not active, with both kinds of view in the active one; the only tab of a group, clean and with the three answers; newer text with the same length, and with an older time. Files: the steps, `test/window/realVsCode.ts`, `test/window/observations.ts`. With the new texts of the rules.
  - **Verification:** type check and lint are green. Slow run: the new examples are red for the reason that `facts.md` describes, except those that describe what works today; nothing else is new.
  - Done on 2026-12-27. The first slow run stopped at two mistakes in the new test code (the Explorer shows only the files in view; a step used twice), so the red examples were seen in a separate run of only the new parts in the test copy of VS Code: the wrong tab closed, the group lost, the newer text overwritten, "alphaz" after Ctrl+K, then Z.
**Decision (user, 2026-12-27):** the key after Ctrl+K is not typed for 5 seconds, also if the user has given Ctrl+K another meaning and that key is lost. **Why:** accepted as the price of the repair, with the specification.

- [x] **3. The key after Ctrl+K** (`View.VsCodeShortcuts`, `test/features/View.feature`, the examples without `@slow`): `src/editor/shortcuts.js`, `src/editor/editor.js`, steps, `test/browser/editorPage.ts` if needed. The example "Ctrl+K is left to VS Code" moves here from `View.ShortcutsWork`. Also AltGr+K, which writes "ł" on a Hungarian keyboard and must not start the waiting.
  - **Verification:** the examples are red without the handler; `npm test` is green, except for examples that name task 4.
  - Done on 2026-12-27: 10 steps red before, green after.
**Decision (user, 2026-12-27):** "Send" and "Save" that overwrite newer text belong to this package and do not wait for Milestone 1d. Ctrl+S and joining the two texts stay out. **Why:** the text of the other program is lost while the bar says "Sent", and the rule `Send.UnreadNotSent` promises the opposite.

**Decision (Claude, 2026-12-27):** "Send" does not save if another view changed the text while the file was read. Taken during task 4. **Why:** the random orders of events showed that text was sent which nobody had sent.

- [x] **4. No save over newer text** (`Send.UnreadNotSent`, `test/features/Send.feature`, the examples without `@slow`): `src/saveState.ts`, `src/openDocument.ts`, `src/markdownEditor.ts` (start and end of every save). First the stand-in of `test/support/sendOrder.test.ts` writes the file and reports the save a step later, and the test counts the saves that were left out although nobody else wrote. `test/support/saveState.test.ts`: the tests "is none while a save of ours runs" and "does not believe a reading during which a save of ours began" change, because the file is read before the save; what they check stays.
  - **Verification:** the count is above 0 without the exception for a running save, and 0 with it, also with 20000 runs (`GRASPMARK_ORDER_RUNS`, once). `npm test` is green.
  - Done on 2026-12-27: without the exception 100 of 5000 orders leave out a save, with it 0 of 20000. The random orders also showed that a letter typed in another view during the reading was sent; "Send" now does not save then. Bug class: `sendOrder.test.ts` lets readings end late.
**Decision (user, 2026-12-27):** Graspmark asks about unsaved changes itself when the only tab of a group is switched (round 3). Replaced by the next decision. **Why:** after "Cancel" in the question of VS Code both views stayed open.

**Decision (user, 2026-12-27):** an empty tab holds the group open, and VS Code asks (round 4). **Why:** the spec review found that "Don't Save" in a question of Graspmark can throw away the unsaved text of another file; a trial showed it. The price: the empty tab can be seen for a moment, or as long as the question is open.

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
**Decision (user, 2026-12-27):** the lost focus after Ctrl+K, then Z is repaired in this feature, although the bug is older. **Why:** found in the manual check: nothing could be typed into the document after Zen Mode.

**Decision (Claude, 2026-12-27):** the repair also covers the command palette and the buttons of the view. **Why:** they lost the focus for the same reason.

- [x] **9. The focus comes back** (`View.FocusReturns`, `test/features/View.feature`; found in task 8): `src/editor/editor.js`, steps, `test/browser/editorPage.ts`, `test/window/realVsCode.ts`.
  - **Verification:** the examples are red without the repair; slow run: all green, no known failure.
  - Done on 2026-12-27: the last slow run is green (3333 steps, no known failure). Of the two slow runs before it, one failed at "the command palette is opened and closed". The cause is not known: 70 more tries passed (4, 6 and 60) and so did the two runs after it. The other failed because the test read `at-once.md` while VS Code was probably still writing it; the test now waits half a second.
  - Open again on 2026-12-27: "the command palette is opened and closed" failed also in the slow run of the QA review. The task stays open until the cause is found or the user accepts the risk.
  - Closed on 2026-12-27 with task 10: the user accepted the risk.

## Follow-ups of the QA review

The findings were in `review.md`, which was deleted when the feature was closed; the history of the branch keeps it. The test review and the DRY and SOLID analysis are left out (user, 2026-12-27).

**Decision (user, 2026-12-27):** a very quick Escape after F1 may lose the focus now and then; the user then has to click into the text. The test waits 300 ms before Escape. **Why:** the page gets no sign from VS Code in these cases, so nothing in the page can repair it. The letter was lost in 6 of 432 tries with Escape at once, and in 0 of 430 after 300 ms. That the quick Escape is the cause is very likely, not proved.

- [x] **10. The palette test waits like a person** (QA-1; `View.FocusReturns`): `test/window/realVsCode.ts`, with the reason in a comment. No silent retry. Closes task 9.
  - **Verification:** slow run green.
  - Done on 2026-12-27.

**Decision (user, 2026-12-27):** the focus also comes back after "Cancel" in the question at the switch, in this package. If the repair does not work, it goes to the backlog. **Why:** it is the same fault for the user as the one after Zen Mode, although it is older (6 of 6 tries, also with `main`).

- [x] **11. Typing goes on after "Cancel"** (QA-2; `View.FocusReturns`, `test/features/View.feature`, `@slow`): `src/switchView.ts`, `test/window/realVsCode.ts`.
  - **Fault that no other test catches:** after "Cancel" the letters go nowhere.
  - **Verification:** the example is red without the repair and green with it.
  - Done on 2026-12-27. A second example covers the only tab of a group, where an empty tab closes after the question. Both red without the repair, green with it.

**Decision (user, 2026-12-27):** the box may stay ticked if the other view already knew the tick when a letter was typed in it. The specification changes, not the program. **Why:** nothing is lost, "Send" does not save, and the bar says that the tick is not saved.

- [x] **12. Texts** (QA-3, QA-6): the sentence in `spec.md` section 3; the fifth repair in `.doc/plans-issues.md`.
  - **Verification:** read again.
  - Done on 2026-12-27.

**Decision (user, 2026-12-27):** the three other small findings are repaired too. **Why:** somebody could take out an untested condition without a red test, and an assumption stood there as a fact.

- [x] **13. The two conditions of `isFileNewer`** (QA-4): `test/support/saveState.test.ts`.
  - **Fault that no other test catches:** our own save is taken for newer text of another program, and "Send" is refused.
  - **Verification:** each test is red without its condition. If that is not possible, the condition goes.
  - Done on 2026-12-27: each test was red without its condition.
- [x] **14. The focus of a button that is gone** (QA-5; `View.FocusReturns`): `src/editor/editor.js`, one example.
  - **Fault that no other test catches:** the button with the focus is removed while VS Code has the focus, and letters go nowhere.
  - **Verification:** the example is red without the repair.
  - Done on 2026-12-27: red before, green after.
- [x] **15. `at-once.md`** (QA-7): `test/window/realVsCode.ts` waits until the file is not empty, at most 5 seconds.
  - **Verification:** slow run green.
  - Done on 2026-12-27.
- [x] **16. All tests after the follow-ups.**
  - **Verification:** lint, type check, `check:page`, `npm test` and the slow run are green.
  - Done on 2026-12-27: 2880 fast steps and 3348 steps of the slow run, no known failure.
- [x] **17. README and user guide** (asked by the user, 2026-12-27): `README.md`, `docs/user-guide.md`: typing goes on after "Cancel", the command palette and Zen Mode, with the limit of the quick Escape; only the tab of the file is replaced; "Send" and newer text; the message "The active tab is not a formatted view."; the number of tests.
  - **Verification:** `plugin.test.ts`, which reads the documents, is green; read against the code.
  - Done on 2026-12-27.
- [x] **18. Finding of the re-review** (QA-8, low): the test of `at-once.md` waits half a second again before it reads the file, and then until the file is not empty. Without the half second the file could be read before the second save.
  - **Verification:** slow run green.

**Bug class:** task 2 (all tabs of all groups are compared, and the file after each send), task 3 (any second key, not only Z) and task 4 (random orders of events, with a count of saves that were left out). Task 9: the page's examples take the focus away and give it back, for the text and for a button, and the slow test types after Zen Mode and the command palette without a click. Task 11: the slow test types after "Cancel", with one and with two tab groups. Task 14: the button that had the focus is gone.
