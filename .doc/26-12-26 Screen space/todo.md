# Tasks: screen space

Specification: `spec.md`. Approved by the user on 2026-12-26, with the findings of the spec review.

The slow tests take about 2.5 minutes for each run. They are planned three times: in task 1, in task 9 and in task 11 (only if code changed after task 9). The user approved these three runs on 2026-12-26; any other run needs a new approval.

Each new or changed example is seen red before the code that makes it green.

## First: what VS Code really does

- [x] **1. Slow examples of newer text, seen red** (`Send.UnsavedExplained`, `Send.UnreadNotSent`, `test/features/Send.feature`, `@slow`; `test/window/realVsCode.ts`, `observations.ts`): another program writes the file during the countdown; after that "File: Revert File". With the new texts of the two rules. Also `.version/pr-<N>`.
  - **Verification:** slow run. Red is the text of the bar and nothing else new. The run shows that VS Code refuses the save and that "File: Revert File" brings the new text into the formatted view. If it does not, stop: the text of the bar has to change, and the user decides.

## The toolbar

- [x] **2. The setting and the command in the host:** `package.json` (setting with `"scope": "application"`, command, description of `askInFile`), `src/toolbarSetting.ts` (new), `src/messages.ts`, `src/markdownEditor.ts`, `src/extension.ts`. A message of its own when the setting cannot be written. `questionScripts.test.ts` and `plugin.test.ts` look only at `graspmark.questions.*`. `View.SettingsButton` gets the new setting in its table.
  - **Verification:** `npm run webpack`, lint, type check and `npm test` are green. The two support tests still fail when a setting of `graspmark.questions.*` is missing from a table (tried once, then taken back).
- [x] **3. The toolbar can be hidden in the page** (`View.ToolbarHidden`, `test/features/View.feature`, the examples without `@slow`): `src/editor/toolbar.js`, `corner.js` (new), `editor.js`, `styles.css`; a stand-in for the host in `test/browser/editorPage.ts`. "No toolbar at any moment" with an observer that starts before the first text. The text gets the focus when a focused button goes away.
  - **Verification:** `npm test` is green. The observer example is red when the page builds the toolbar first and hides it afterwards (tried once).

## The button and the bar

- [x] **4. "Send" has its two places, and the bar goes when it has nothing to say** (`Send.ButtonShown`, `Send.BarShown`, `Send.SignHidden`, `Send.StateTrue`, `Send.ChangeAfterSending`, `test/features/Send.feature`): `src/editor/sendBar.js`, `toolbar.js`, `corner.js`, `styles.css`. The scenarios with "Not sent yet" and "Two views of one file" change as section 5 says. "No Send" looks in both places.
  - **Verification:** `npm test` is green, except examples that name tasks 5 to 7. `sendOrder.test.ts` checks in its random orders that there is never more than one button to press.
- [x] **5. The times** (`Send.BarShown`, `Send.CountdownFirst`): "Sent" for 3 seconds and only in the view that sent, half a second before "not saved", no "Undo" in the first half second. `sendOrder.test.ts` waits before "Undo".
  - **Verification:** `npm test` is green, except examples of tasks 6 and 7. "No bar at any moment" uses an observer.
- [x] **6. The bar does not get in the way** (`Send.BarShown`, `Send.ButtonShown`): the line of the cursor and the done box stay in view when the bar appears; the last line is not under the floating buttons; focus; one hidden element with `role="status"`.
  - **Verification:** `npm test` is green, except examples of task 7. An example checks that each state is announced once.

## Why it was not saved

- [x] **7. The host finds the reason, the bar says it** (`Send.UnsavedExplained`, the examples without `@slow`): `src/saveState.ts`, `openDocument.ts`, `messages.ts`, `src/editor/sendBar.js`; `test/support/saveState.test.ts`, `questionFile.ts`. Three texts. "Newer text" holds until the document is saved or loaded again, also while the user types.
  - **Verification:** `npm test` is green. `saveState.test.ts` has the five cases of section 5. No text of a document goes to a log.

## Finish

- [x] **8. The other slow examples** (`View.ToolbarHidden`, `test/features/View.feature`, `@slow`): two views, the command, a setting that cannot be written. `realVsCode.ts` looks for "Send" outside the bar.
  - **Verification:** type check, lint and `npm test` are green. The slow run of task 9 shows the rest.
- [x] **9. All slow examples are green,** also those of task 1.
  - **Verification:** slow run, no known failure.
- [x] **10. Texts:** `docs/user-guide.md` (bar, table, way out, toolbar, Zen Mode, the sentence of the old tooltip of "Sent", when the settings count, a warning about the button "Overwrite" in the message of VS Code), `README.md`, `NOTES.md` (times of the tests), `npm --prefix test run rules:overview`.
  - **Verification:** `npm test`, lint and type check are green. Each text of the bar in the user guide is the same as in the code.
- [x] **11. Guided manual check (manual, with the user):** in the test copy of VS Code, section 5 of `spec.md`: a light and a dark theme, the floating buttons over real text, Zen Mode, a narrow split view, a notification of VS Code beside the floating buttons. Test data: two generated question files and a plain `.md` file.
  - **Verification:** the user sees each expected result in `manual-check.md`; the sent file has its box ticked and saved. If code changed after task 9, a slow run follows: all green, no known failure.

## Follow-ups of the QA review

- [x] **12. "Show toolbar" keeps the line of the cursor in view** (finding 1): `src/editor/editor.js`, `View.ToolbarHidden`.
  - **Verification:** the new example is red without the fix, `npm test` is green.
- [x] **13. No "Sent" in a view that did not send, also when the save takes long** (finding 2a): `src/editor/sendBar.js`, `Send.BarShown`, table in `spec.md`.
  - **Verification:** the two new examples are red without the fix, `npm test` is green.
- [x] **14. Tests for two branches** (finding 3): `View.ToolbarHidden`, `Send.UnsavedExplained`. The date in `knownFailureReporter.ts` (finding 5).
  - **Verification:** each example is red when its branch is taken out.
- [x] **16. The entries of the heading menu have their room again** (DRY and SOLID analysis, finding 1): the buttons of `button()` get a class of their own; `styles.css`, `toolbar.js`, `View.ToolbarWorks`.
  - **Verification:** the new example is red with the old style.
- [x] **17. One place for each of two repeated pieces** (DRY and SOLID analysis, findings 2 and 3): `changeLayout` in `editor.js`, `allSaved` in `sendBar.js`. No change of behaviour.
  - **Verification:** `npm test` is green.
- [x] **15. Slow run on the final code.**
  - **Verification:** `npm run test:all` is green, no known failure.

## Bug classes

- **Bug class, "the bar takes room all the time":** `Send.BarShown`, "no bar at any moment" (tasks 4 and 5).
- **Bug class, "Not saved yet" without a reason:** `Send.UnsavedExplained` has an example for each kind of failed save (tasks 1 and 7).

## Batches (decided by the user on 2026-12-26)

| Batch | Tasks | Reads in `spec.md` | Model |
| --- | --- | --- | --- |
| A | 1 | "Noticing newer text", rules `Send.UnsavedExplained` and `Send.UnreadNotSent` | opus |
| B | 2, 3 | "Hiding the toolbar", section 4, `View.*` rules | opus |
| C | 4, 5, 6 | "What is shown when", section 4, `Send.*` rules, first diagram | opus |
| D | 7 | "What is shown when", "Noticing newer text", section 4, `Send.UnsavedExplained` | opus |
| E | 8, 9, 10 | section 2, the `@slow` examples, section 1 | sonnet |
| Main session | 11 | section 5 | |

Each batch is run by a subagent, one after the other, because they share files. The main session checks each batch and asks for its commit.

## For the QA review

Two rare cases, found by reading during task 7, not tried:

- The user types a letter in the milliseconds between VS Code writing the file (Ctrl+S, automatic save) and reporting the save. The bar could say "newer text" until that report.
- The bar says "Ticked, but not saved", and "File: Revert File" loads a file with a ticked box. The bar can say "Sent" for 3 seconds, although nothing was sent.
