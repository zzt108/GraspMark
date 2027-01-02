# Text size of the formatted view: tasks

Spec: `spec.md`. Reviews: `spec-review.md`. Fast tests: `npm test`. Slow tests: `npm run test:all` (only before the PR is ready, or when the user asks).

Baseline (2027-01-02, before any code): fast tests 87 files, 8903 passed, 751 skipped, 0 known failures. Slow tests and `npm run test:skill` not run.

**Decision (user, 2027-01-01):** two sources of the size, `editor` (default, follows and writes `editor.fontSize`) and `graspmark` (own setting, default 14). **Why:** the user wants both, configurable.

**Decision (user, 2027-01-01):** pixels, steps of 1, limits 8 and 40. **Why:** `editor.fontSize` is in pixels.

- [x] **1. Try the wheel in real VS Code.** In the test copy of VS Code (portable, hidden desktop), find out if Ctrl+wheel reaches the page of the formatted view, if `preventDefault` works, and the amount of one notch. Throwaway code, not committed.
  - **Verification:** the result and the measured amount stand below this task. If the wheel does not arrive, stop and ask the user.

Result of task 1 (2027-01-02, VS Code 1.151.1, Playwright wheel, hidden desktop): Ctrl+wheel arrives in the page with `ctrlKey`, it can be cancelled, and nothing zooms or scrolls, also without `preventDefault`. The delta of a real notch was not measured (the manual check does it). So a step is taken when the sum of the deltas reaches 50, and the sum then starts at 0: one notch of 100 or 120 gives one step.

**Decision (user, 2027-01-02):** each document has its own effective size; a step writes the level whose value counts; one write at a time, only the newest. **Why:** `editor.fontSize` can differ by folder and language, and fast steps made the text jump back (spec-review.md F1, F2, F3).

- [x] **2. Host: the size and the writing** (`src/textSize.ts`): effective size per document as VS Code takes it (6 to 100, 0 or no number is the default), step without jumps, reset, the order of levels, one write queue, one message for a failed write. Rules `View.TextSizeSource`, `View.TextSizeStep`, `View.TextSizeReset` in `test/features/View.feature`. Fault that no test catches today: a step writes a level that does not count, or an old write brings back an old size.
  - **Verification:** `npm test` green, and each new example is red when its fault is put in.
- [x] **3. Settings, command, messages:** `graspmark.view.fontSizeSource` and `graspmark.view.fontSize` (scope `application`), the command "Graspmark: Reset text size" while a formatted view is active (`src/activeView.ts` gives its document), `textSize` and `stepTextSize` in `src/messages.ts`, wiring in `src/markdownEditor.ts` and `src/extension.ts`. `@slow` example: `View.SettingsButton` lists the two new settings.
  - **Verification:** `npm run lint`, `npm run check:page`, `npm run webpack` clean. The `@slow` example is not run before the next slow run.
- [x] **4. Page: size and wheel** (`src/editor/textSize.js`, `editor.js`): a theme in a compartment, among the extensions of `load` too; the wheel over the text with the sum of small movements; Ctrl, on macOS Ctrl or Cmd. Rule `View.TextSizeStep` in the page. Fault: a click lands in the wrong line in a short document after a change of size, or one notch makes no step or several.
  - **Verification:** `npm test` green.

**Decision (user, 2027-01-01):** controls are the wheel, the command and the buttons `A-` and `A+`. **Why:** not recorded.

- [x] **5. Toolbar buttons** `A-` and `A+` (`src/editor/toolbar.js`), also in a read-only view. Rule `View.TextSizeStep`. Fault: a button is dead in a read-only view, or takes the focus from the text.
  - **Verification:** `npm test` green.

**Decision (user, 2027-01-02):** the buttons inside the text, the note below a diagram and the tick boxes grow with the text; the toolbar and the bars do not. **Why:** they sit in the lines of the text.

- [x] **6. Diagrams and fixed sizes** (`src/editor/diagrams.js`, `styles.css`): width `natural width / 14` in `em`, estimated height follows, the note below a diagram and the tick boxes in `em`. Rule `Diagram.FollowsTextSize`. Images keep their size. Fault: a diagram keeps its size, or gets wider than the window.
  - **Verification:** `npm test` green.
- [x] **7. Docs:** `docs/user-guide.md` (settings, controls), `NOTES.md`, `npm --prefix test run rules:overview`, the backlog entry "Zoom of the formatted view".
  - **Verification:** `npm test` green (it draws the diagrams of all Markdown files).
- [x] **8. Guided manual check** (`manual-check.md`), in the installed `.vsix` of the test copy: wheel and buttons change text and diagrams; a code editor beside it follows; Reset; the size stays after a restart; with the own source the code editor does not change. Before it, the slow tests.
  - **Verification:** the user has sent the result of each step.
  - Done (2027-01-02): see `manual-check.md`. The user saw steps 1, 2 and 5; steps 3 and 4 were checked by Claude on a hidden desktop only.

**Decision (user, 2027-01-02):** all findings of the QA review are repaired before the merge; no test review and no DRY and SOLID analysis. **Why:** the review has already named the gaps of the tests.

- [x] **9. The place in a long text (review.md F1).** The change of the size keeps the top line. Rule `View.TextSizeStep` or a new example near the end of a long text.
  - **Verification:** `npm test` green, the new example red without the repair.
- [x] **10. The tick boxes (review.md F2).** The tick boxes of task lists grow with the text.
  - **Verification:** `npm test` green, an example that measures a tick box at two sizes is red without the repair.
- [x] **11. The small findings (review.md F4, F5, F6, F8).** Tests for dead buttons in a read-only view, for a second view and for a second folder; the page keeps one theme for each size; the quiet time starts only with a shown message; the height of the note follows the size.
  - **Verification:** `npm test` green, each new example red with its fault.
- [x] **12. VS Code itself (review.md F3).** One slow example: a workspace value and a user value, "A+", "Reset text size", a change by hand.
  - **Verification:** `npm run test:all` green.
- [x] **13. The documents (review.md F7).** `spec.md` says how a width of a diagram follows the size and names the real files; the comment of `View.ToolbarWorks` excludes "A-" and "A+".
  - **Verification:** `npm test` green, `dwf lint` finds no problem.
  - Done (2027-01-02). Each new fast example was red with its fault put back; the slow example was red with a folder value written to the user settings. F8 has no example of its own. A `[markdown]` value was not tried in the real VS Code. The full slow run after the repairs was green: 10348 tests, no known failure.
