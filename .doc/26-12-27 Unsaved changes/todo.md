# Tasks: joining unsaved changes with the file on disk

Specification: `spec.md`. Approved by the user on 2026-12-27, with the findings of the spec review.

The slow tests take about 4 minutes for each run. They are planned in tasks 2, 8 and 10. The last one is needed only if code changed after task 8.

Each new or changed example is seen red before the code that makes it green. An example that describes what works today is named as such.

A decision about the product or its checks stands in front of the first task that it caused.

**Decision (user, 2026-12-27):** a button "Merge" joins the two texts (round 1). Replaced in round 2: the new text appears by itself. **Why:** the reason for the button was the risk that a "revert" hits another file. The trial showed that no "revert" is needed.

**Decision (user, 2026-12-27):** the behaviour is written down and tested as Example Mapping rules. **Why:** not recorded.

**Decision (user, 2026-12-27):** "File: Save without Formatting" and closing the window are not protected. **Why:** VS Code does not call the handler of an extension there.

- [ ] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.

**Decision (user, 2026-12-27):** Ctrl+S and automatic saving keep the text of the other program too. The old date of the file for a moment, and saved lines that the user has not seen yet, are accepted. **Why:** today the text of the other program can be lost without a message. The trials in VS Code worked.

- [ ] **2. The slow examples, seen red** (`File.UnsavedJoined`, `File.SaveKeepsNewerText`, `File.MergeOffered` in `test/features/File.feature`; `Send.UnreadNotSent` in `test/features/Send.feature`; all `@slow`). Files: the steps, `test/window/realVsCode.ts`, `test/window/observations.ts`, `test/probe/` if needed. With the new texts of the rules.
  - **Fault that no other test would catch:** the join works with the stand-in, but not with the real save of VS Code in the formatted view or at closing a tab.
  - **Verification:** type check and lint are green. Slow run: the new examples are red for the reason that `facts.md` describes, and nothing else is new.

- [ ] **3. A stand-in with the real check of VS Code** (`test/support/sendOrder.test.ts`, `test/support/questionFile.ts`): time, size and bytes, the handler that VS Code waits for, dropped edits, dropped loads. Writes over unsaved text, Ctrl+S and automatic saves join the random orders.
  - **Fault that no other test would catch:** a text of the known size, or a letter typed at the wrong moment, is lost in an order that nobody thought of.
  - **Verification:** the random orders are red for lost text of the other program, as today's code loses it. The rules that were green before stay green without the new events. `npm test` is otherwise green.

**Decision (user, 2026-12-27):** if both changed the same line, both lines stay, without a question. **Why:** not recorded.

- [ ] **4. The last common text and the join** (`test/support/fileJoin.test.ts`, new): `src/fileJoin.ts` (new), `src/saveState.ts`, `src/doneBox.ts`. Load, save, typing during a save, undo to the saved text, text of another program right after a save, encoding, a dropped edit, the done box, joining without the common text.
  - **Fault that no other test would catch:** a wrong common text deletes typed letters, or takes our own save for the text of another program.
  - **Verification:** the unit tests are red without the code and green with it. `saveState.test.ts` is green; each changed test is named here with the reason.

**Decision (user, 2026-12-27):** the new text appears by itself next to the unsaved text, as with saved text. **Why:** the user sees it at once, and the reason for the button is gone.

- [ ] **5. The new text appears by itself** (`File.UnsavedJoined`, `test/features/File.feature`, the examples without `@slow`): `src/fileOnDisk.ts` (new; reading until quiet, watcher), `src/openDocument.ts`, `src/documentSync.ts`, `src/markdownEditor.ts`, `test/support/documentSync.test.ts`.
  - **Fault that no other test would catch:** a half-written file is joined as a deletion, or the text does not appear if the user types before VS Code has loaded the file.
  - **Verification:** the examples are red without the code; `npm test` is green, except for examples and random orders that name tasks 6 and 7.

**Decision (Claude, 2026-12-27):** the handler writes the joined text itself and does not return it to VS Code. **Why:** trial 14: VS Code drops returned edits if the user types in the meantime, saves anyway, and overwrites the other text.

- [ ] **6. No save loses text** (`File.SaveKeepsNewerText`, `test/features/File.feature`, the examples without `@slow`): the handler before a save in `src/markdownEditor.ts` and `src/openDocument.ts`, the old date and its restoring in `src/fileOnDisk.ts`, the join after a save of what was remembered.
  - **Fault that no other test would catch:** a failed or hanging step lets VS Code overwrite the text, or VS Code switches the handler off after four failures.
  - **Verification:** the examples are red without the code. Every step fails and hangs once, and the handler ends within 1 second without an error. The random orders lose no text, except for the counted writes that nobody could read; once with 40000 runs (`GRASPMARK_ORDER_RUNS`).

**Decision (user, 2026-12-27):** if the last common text is not known, the bar offers a button "Merge". A message alone is not enough. **Why:** the user must not be left alone with two texts.

**Decision (user, 2026-12-27):** Ctrl+S and automatic saving before the click on "Merge" always merge by themselves. **Why:** Graspmark cannot know whether VS Code would notice the newer text, and a wrong guess loses it. Doubled lines are the smaller harm.

**Decision (user, 2026-12-27):** the bar tells of newer text that cannot be joined in every Markdown file, not only in question files. **Why:** not recorded.

- [ ] **7. "Merge" and careful sending** (`File.MergeOffered` in `test/features/File.feature`; `Send.UnreadNotSent`, `Send.UnsavedExplained`, `Send.BarShown` in `test/features/Send.feature`; the examples without `@slow`): `src/editor/sendBar.js`, `src/editor/editor.js`, `src/pageText.ts`, `src/messages.ts`, `src/sending.ts`, `src/openDocument.ts`, steps, `test/browser/editorPage.ts`.
  - **Fault that no other test would catch:** a tick that is on its way when new questions arrive is saved with them.
  - **Verification:** the examples are red without the code. In the random orders no ticked box is saved with text that was not in the view when the user ticked. `npm test`, lint and type check are green.

- [ ] **8. All slow examples are green.**
  - **Verification:** slow run, no known failure. If the handler does not work in the formatted view or at closing a tab: stop and ask the user.

- [ ] **9. Texts:** `docs/user-guide.md` (the table of the bar, "Merge", what a save does, saves that are not protected, network drives not tried), `README.md`, `npm --prefix test run rules:overview`, `.doc/plans-issues.md` (limits that stay open).
  - **Verification:** `npm test`, lint and type check are green. No text says any more that a later version will merge.

- [ ] **10. Guided manual check (manual, with the user),** in the test copy of VS Code: the user types an answer, a script writes new questions; then Ctrl+S; then "Merge" in a file that was unsaved before the formatted view was opened. Test data: generated `.md` files in a temporary folder.
  - **Verification:** the user sees each expected result in `manual-check.md`, and says whether the new text is easy to notice and the cursor stays calm. If code changed after task 8, a slow run follows: all green, no known failure.
