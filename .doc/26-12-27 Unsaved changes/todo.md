# Tasks: joining unsaved changes with the file on disk

Specification: `spec.md`. Approved by the user on 2026-12-27, with the findings of the spec review.

The slow tests take about 4 minutes for each run. They are planned in tasks 2, 8 and 10. The last one is needed only if code changed after task 8.

Each new or changed example is seen red before the code that makes it green. An example that describes what works today is named as such.

A decision about the product or its checks stands in front of the first task that it caused.

**Decision (user, 2026-12-27):** a button "Merge" joins the two texts (round 1). Replaced in round 2: the new text appears by itself. **Why:** the reason for the button was the risk that a "revert" hits another file. The trial showed that no "revert" is needed.

**Decision (user, 2026-12-27):** the behaviour is written down and tested as Example Mapping rules. **Why:** not recorded.

**Decision (user, 2026-12-27):** "File: Save without Formatting" and closing the window are not protected. **Why:** VS Code does not call the handler of an extension there.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.
  - Done: PR 14.

**Decision (user, 2026-12-27):** Ctrl+S and automatic saving keep the text of the other program too. The old date of the file for a moment, and saved lines that the user has not seen yet, are accepted. **Why:** today the text of the other program can be lost without a message. The trials in VS Code worked.

- [x] **2. The slow examples, seen red** (`File.UnsavedJoined`, `File.SaveKeepsNewerText`, `File.MergeOffered` in `test/features/File.feature`; `Send.UnreadNotSent` in `test/features/Send.feature`; all `@slow`). Files: the steps, `test/window/realVsCode.ts`, `test/window/observations.ts`, `test/probe/` if needed. With the new texts of the rules.
  - **Fault that no other test would catch:** the join works with the stand-in, but not with the real save of VS Code in the formatted view or at closing a tab.
  - **Verification:** type check and lint are green. Slow run: the new examples are red for the reason that `facts.md` describes, and nothing else is new.
  - Done: 18 red tests, all in the new examples. Ctrl+S and "Save" at closing a tab overwrote text of the same length or with an older time without a message; the other saves were refused.
  - Technical repair of a test: the first run ended early, because the six new files made the Explorer longer. One turn of the wheel moves its list by about two rows only, so the search for a file did not reach the top. It now turns the wheel until the first row is there.

- [x] **3. A stand-in with the real check of VS Code** (`test/support/sendOrder.test.ts`, `test/support/questionFile.ts`): time, size and bytes, the handler that VS Code waits for, dropped edits, dropped loads. Writes over unsaved text, Ctrl+S and automatic saves join the random orders.
  - **Fault that no other test would catch:** a text of the known size, or a letter typed at the wrong moment, is lost in an order that nobody thought of.
  - **Verification:** the random orders are red for lost text of the other program, as today's code loses it. The rules that were green before stay green without the new events. `npm test` is otherwise green.
  - Done: `test/support/vsCodeFile.ts` (new) is the stand-in of both. With 40000 runs, 212 were red, all for a lost letter. `npm test` is otherwise green.
  - Technical repairs of the random orders: "Save" in the bar may save what was typed since the click, as Ctrl+S does; the check took that for text that nobody sent. An edit that VS Code refused counts as kept while it stands in its view.

**Decision (user, 2026-12-27):** if both changed the same line, both lines stay, without a question. **Why:** not recorded.

**Decision (Claude, 2026-12-27):** a done box that the user has emptied after a saved tick stays empty, also if the file still has the tick. **Why:** the random orders showed that a note of another program would otherwise send the change again. It refines "the line of the file counts" in `spec.md` §3.

- [x] **4. The last common text and the join** (`test/support/fileJoin.test.ts`, new): `src/fileJoin.ts` (new), `src/saveState.ts`, `src/doneBox.ts`. Load, save, typing during a save, undo to the saved text, text of another program right after a save, encoding, a dropped edit, the done box, joining without the common text.
  - **Fault that no other test would catch:** a wrong common text deletes typed letters, or takes our own save for the text of another program.
  - **Verification:** the unit tests are red without the code and green with it. `saveState.test.ts` is green; each changed test is named here with the reason.
  - Done: 28 unit tests in `fileJoin.test.ts`. They found one more fault: if only the common text has no done box, both boxes stayed.
  - Changed tests: `SaveState` no longer knows the common text, so its interface has `isInFile()` instead of `readText()` and `readFile()`. These tests moved out of `saveState.test.ts`: "newer text" and its end, the text that VS Code loaded later, a save that runs (now in `fileJoin.test.ts`), and the check before a save of ours (now in `fileSync.test.ts` and in the random orders). Corrected on 2026-12-27: the test that "Send" does not save what was typed during the check was lost here. Task 16 brings it back. `sending.test.ts` got the look at the file before the tick and before the save.

**Decision (user, 2026-12-27):** the new text appears by itself next to the unsaved text, as with saved text. **Why:** the user sees it at once, and the reason for the button is gone.

- [x] **5. The new text appears by itself** (`File.UnsavedJoined`, `test/features/File.feature`, the examples without `@slow`): `src/fileOnDisk.ts` (new; reading until quiet, watcher), `src/openDocument.ts`, `src/documentSync.ts`, `src/markdownEditor.ts`, `test/support/documentSync.test.ts`.
  - **Fault that no other test would catch:** a half-written file is joined as a deletion, or the text does not appear if the user types before VS Code has loaded the file.
  - **Verification:** the examples are red without the code; `npm test` is green, except for examples and random orders that name tasks 6 and 7.
  - Done: 9 examples. `src/fileSync.ts` (new) holds the order of the steps. The case without the mark for unsaved changes after typing during a save is in the random orders.

**Decision (Claude, 2026-12-27):** the handler writes the joined text itself and does not return it to VS Code. **Why:** trial 14: VS Code drops returned edits if the user types in the meantime, saves anyway, and overwrites the other text.

- [x] **6. No save loses text** (`File.SaveKeepsNewerText`, `test/features/File.feature`, the examples without `@slow`): the handler before a save in `src/markdownEditor.ts` and `src/openDocument.ts`, the old date and its restoring in `src/fileOnDisk.ts`, the join after a save of what was remembered.
  - **Fault that no other test would catch:** a failed or hanging step lets VS Code overwrite the text, or VS Code switches the handler off after four failures.
  - **Verification:** the examples are red without the code. Every step fails and hangs once, and the handler ends within 1 second without an error. The random orders lose no text, except for the counted writes that nobody could read; once with 40000 runs (`GRASPMARK_ORDER_RUNS`).
  - Done: 6 examples, 20 unit tests in `fileSync.test.ts` (each of the steps read, read the time, set the time and compare the encoding fails and hangs once). 100000 random orders are green.
  - Faults that the random orders found on the way, all repaired: a second lost text, a tick that came back, an edit that was on its way when a save began, and a program that writes between the end of our handler and the save.
  - Technical repairs of the random orders: half of the runs have a disk that answers at once. The limits are new, because another program now writes in most runs, and "Send" then stops as it should: `done` in more than 10% of the runs (before: 50%), and fewer than 10% with a text that nobody could read (before: 1%). Each such text is now checked: it came after the last look of our code, or the reading took 0.9 seconds. Otherwise the run is red. Accepted and counted (4 in 40000 runs): a text lost in a save of more than 2 seconds, see `spec.md` §4.

**Decision (user, 2026-12-27):** if the last common text is not known, the bar offers a button "Merge". A message alone is not enough. **Why:** the user must not be left alone with two texts.

**Decision (user, 2026-12-27):** Ctrl+S and automatic saving before the click on "Merge" always merge by themselves. **Why:** Graspmark cannot know whether VS Code would notice the newer text, and a wrong guess loses it. Doubled lines are the smaller harm.

**Decision (user, 2026-12-27):** the bar tells of newer text that cannot be joined in every Markdown file, not only in question files. **Why:** not recorded.

- [x] **7. "Merge" and careful sending** (`File.MergeOffered` in `test/features/File.feature`; `Send.UnreadNotSent`, `Send.UnsavedExplained`, `Send.BarShown` in `test/features/Send.feature`; the examples without `@slow`): `src/editor/sendBar.js`, `src/editor/editor.js`, `src/pageText.ts`, `src/messages.ts`, `src/sending.ts`, `src/openDocument.ts`, steps, `test/browser/editorPage.ts`.
  - **Fault that no other test would catch:** a tick that is on its way when new questions arrive is saved with them.
  - **Verification:** the examples are red without the code. In the random orders no ticked box is saved with text that was not in the view when the user ticked. `npm test`, lint and type check are green.
  - Done: 9 examples of `File.MergeOffered`, 6 of `Send.UnreadNotSent`, 1 of `Send.BarShown`. The examples of `Send.UnsavedExplained` about newer text are gone, as agreed.
  - In the example with the ticked `A` the new question stands between the two lines: `- [ ] A`, `- [ ] B`, `- [x] A`. `spec.md` §5 names the three lines without an order; §3 says that the lines of the other program stand first.

- [x] **8. All slow examples are green.**
  - **Verification:** slow run, no known failure. If the handler does not work in the formatted view or at closing a tab: stop and ask the user.
  - Done: all green, no known failure. The handler works in the formatted view and with "Save" at closing a tab.
  - Before it, 14 faults were put into the code one at a time (for example: no old time, no second reading, an empty file counts at once). Each turned at least one test red. The weakest: a tick on its way while the user types was red in only 1 of 5000 random orders.

- [x] **9. Texts:** `docs/user-guide.md` (the table of the bar, "Merge", what a save does, saves that are not protected, network drives not tried), `README.md`, `npm --prefix test run rules:overview`, `.doc/plans-issues.md` (limits that stay open).
  - **Verification:** `npm test`, lint and type check are green. No text says any more that a later version will merge.
  - Done.

- [x] **10. Guided manual check (manual, with the user),** in the test copy of VS Code: the user types an answer, a script writes new questions; then Ctrl+S; then "Merge" in a file that was unsaved before the formatted view was opened. Test data: generated `.md` files in a temporary folder.
  - **Verification:** the user sees each expected result in `manual-check.md`, and says whether the new text is easy to notice and the cursor stays calm. If code changed after task 8, a slow run follows: all green, no known failure.
  - Done by the user on 2026-12-27, all steps as expected, see `manual-check.md`. No code changed after task 8, so no further slow run.

## Follow-ups of the QA review

**Decision (user, 2026-12-27):** the slow tests have to become fast before anything else. **Why:** development was unbearably slow with them.

**Decision (user, 2026-12-27):** the tests may not show VS Code on the user's screen. **Why:** the user could not use the computer meanwhile.

**Decision (Claude, 2026-12-27):** `npm test` no longer runs the tests of the skill scripts (about 30 seconds). `npm run test:skill` and `npm run test:all` run them. **Why:** they test `claude-plugin/`, which most changes do not touch.

**Decision (user, 2026-12-27):** accept that the cause of one failure of `View.TableClicked` is not known. It goes into the backlog. **Why:** it was not seen again in 960 tries, and no table code has changed.

- [x] **11. Fast tests** (`test/support/parts.ts`, `test/vitest.config.ts`, `test/support/runProbe.ts`, `test/support/ownDesktop.ps1`, `test/window/realVsCode.ts`): the scenarios run in 6 parts side by side, and 10 copies of VS Code run side by side on a hidden desktop of Windows.
  - **Verification:** three slow runs in a row are green. No window of the test copy is on the user's desktop.
  - Times: `npm test` 120 s before, 41 s after; `npm run test:all` 295 s before, about 137 s after.
  - Repairs of the tests that became necessary, each with its cause. No expected value has changed:
    - After opening a second file the page of the first was still in view: the test waits for the new one.
    - "Cancel" was pressed at once, and VS Code did not give the focus back in 7 of 360 tries: the test waits 300 ms, as a person would. After that 0 of 360.
    - The setting that shows the buttons in all tab groups was written while VS Code started, and it can miss that: the setting is there before the start.
    - The clipboard was put back after a fixed second, before VS Code had read it: the test waits for the pasted text.
    - The test looked for the text of a view that a switch had just taken away: it looks again.
    - With many copies of VS Code side by side, reading a view took up to 2.9 seconds, and the test took it for empty after 1 second: where nothing changes any more, it now waits until the view can be read.
    - The process id was asked for after VS Code had ended, and the run crashed: it is read at the start.
  - Three slow runs in a row were green (134, 132 and 139 s). The wait for a view that can be read came after them; the VS Code part alone was green with it six times.
  - Open: "A click beside a table does nothing" (`View.TableClicked`) failed once in a slow run: after the click the view showed no table. Not seen again in 960 targeted tries. The cause is not known. A failure now also tells where the focus was. No table code changed in this milestone.

**Decision (user, 2026-12-27):** repair findings 1 to 6 of the QA review, each with a test that is red first, then a slow run and a short second review. **Why:** four of them can lose text of another program or leave the file with a wrong date.

- [x] **12. Two handlers that overlap** (finding 1; `src/fileSync.ts`, `fileSync.test.ts`). A new save ends the waiting for the one before.
  - **Fault that no other test would catch:** nothing new appears any more, and "Send" waits for ever.
  - Done: red without the repair. The first form of the test stayed green without it, because it also asked for new text itself. The two random orders of the review (seeds 2111134 and 4095252) are green.

- [x] **13. Undo after a refused save** (finding 2; `src/fileJoin.ts`, `fileSync.test.ts`). `FileJoin` remembers the text that VS Code loaded or saved last. If the mark goes away at this text, it counts as undone, also while a save may still run.
  - **Fault that no other test would catch:** the text of the other program is gone after an undo and the next save.
  - Done: red without the repair.

- [x] **14. Errors while reading** (finding 4; `src/fileSync.ts`, `fileSync.test.ts`). After an error the search goes on, up to 5 readings that fail in one search.
  - **Fault that no other test would catch:** new text does not appear, because the other program still held the file.
  - Done: red without the repair. A file that is gone is not read for ever.

- [x] **15. The old date** (findings 3 and 6; `src/extension.ts`, `src/markdownEditor.ts`, `src/openDocument.ts`, `src/fileOnDisk.ts`, `fileSync.test.ts`, `File.SaveKeepsNewerText` in `File.feature`). The extension restores the dates when it stops. The changes of the date run one after the other.
  - **Fault that no other test would catch:** the file keeps the date 1 January 1990.
  - Done: the unit tests with a slow disk were red. The new slow example closes the real VS Code after a refused save; without the repair the file kept the old date.

- [x] **16. Tests for the guards** (finding 5; `openDocument.test.ts`, new, `fileSync.test.ts`, `documentSync.test.ts`).
  - **Fault that no other test would catch:** the five of finding 5, and a change by the host that does not wait for its turn.
  - Done: each guard was taken out once, and at least one test turned red. One more fault was found: "Send" and "Save" asked for their save in the same moment in which the handler ended, before VS Code had heard of it. The bar could say for a moment that VS Code refused. They now wait until VS Code was told.

**Decision (user, 2026-12-27):** repair findings 8, 9 and 10 now. Findings 7 and 11 go into the backlog. **Why:** both are rare.

- [x] **17. Limits of the random orders** (finding 8; `sendOrder.test.ts`, `vsCodeFile.ts`). At most 6 percent unread texts (measured: 4.4). A lost letter is excused only if the save that wrote over it was slow.
  - Done: 5000 standard orders are green. Of 60000 with new seeds 1 was red ("sent what nobody sent"), the known fault in the backlog that `main` has too.

- [x] **18. Texts** (finding 9; `docs/user-guide.md`, `README.md`, `spec.md`).

- [x] **19. "File: Revert File" in real VS Code** (finding 10; `File.MergeOffered` in `File.feature`).
  - **Fault that no other test would catch:** the bar sends the user to a command that does not help.
  - Done: slow run, no known failure. The command shows the new text, and the bar goes away.

## Follow-ups of the re-review and of the DRY and SOLID analysis

**Decision (user, 2026-12-27):** repair the findings 12 to 17 of the re-review, and the small findings 1, 3 and 4 of `dry-solid.md`, with a slow run and a short review. **Why:** finding 12 can lose text.

**Decision (user, 2026-12-27):** no second manual check. **Why:** the slow tests try the changed parts in real VS Code.

- [x] **20. Undo after "File: Revert File"** (finding 12; `src/fileJoin.ts`, `fileSync.test.ts`). If the file has the text of a document without unsaved changes, `FileJoin` remembers it as the text that VS Code loaded last.
  - **Fault that no other test would catch:** the text of the other program is lost after a refused save, a revert and an undo within 10 seconds.
  - Done: red without the repair.

- [x] **21. Guards of the repairs** (finding 13; `fileSync.test.ts`): the text saved last, the text loaded last, no old date after closing, and closing waits for the date.
  - **Fault that no other test would catch:** the four of finding 13.
  - Done: with each fault put in, exactly its own test turned red. The repair of task 20 then hid two of the faults, see task 29.

- [x] **22. Scenarios that no part runs** (finding 14; `leftOut.ts`, new, `leftOut.test.ts`, `knownFailureReporter.ts`). After each run the scenarios that ran are compared with the feature files.
  - **Fault that no other test would catch:** scenarios are left out, and the run stays green.
  - Done: with the same part in each worker, `npm test` now fails and names the scenarios.

- [x] **23. The test ends only its own VS Code** (finding 15; `realVsCode.ts`). It forgets the process id when the process ends.
  - No test: Windows would have to give the same id to another program.

- [x] **24. Texts and names** (findings 16 and 17; findings 1, 3 and 4 of `dry-solid.md`): `NOTES.md`, `spec.md` §5, `CLAUDE.md` (a stopped slow run can go on), the names of two constants, the comment of `compare`, and one `betweenEqualEnds` in `src/textChange.ts`.

**Decision (user, 2026-12-27):** do the two larger changes of `dry-solid.md` now, not later. **Why:** not recorded.

- [x] **25. `LostTexts`** (finding 2 of `dry-solid.md`; `src/lostTexts.ts`, new, `lostTexts.test.ts`): the rule for texts that VS Code can save over moves out of `FileSync`. No change of behaviour.

- [x] **26. Access to the file and to the images** (finding 5 of `dry-solid.md`; `src/vsCodeDisk.ts` and `src/documentImages.ts`, new): moved out of `src/markdownEditor.ts`. No change of behaviour.

- [x] **27. All tests** on the final code: fast tests, tests of the skill, slow tests, lint, type checks, new random orders.
  - Done: one slow run in 134 seconds, 3572 passed, 0 known failures. 60000 new random orders without an error.
  - A limit of the random orders that task 17 does not name: `sendOrder.test.ts` still excuses every text that was not read if the handler ran out of time.
  - The slow tests wait up to 20 seconds for a view after a switch in tab groups, so they do not notice a slow switch. No rule names a time.

## Follow-ups of the second re-review

**Decision (Claude, 2026-12-27):** repair the findings 18 to 21 without asking again. **Why:** they are the rest of the findings 12 to 16, which the user has accepted.

- [x] **28. Typing at once after "File: Revert File"** (finding 18; `src/fileJoin.ts`, `fileSync.test.ts`). If the mark for unsaved changes goes away and the document has the common text, VS Code has loaded that text.
  - **Fault that no other test would catch:** the text of the other program is lost if the user types before Graspmark has read the file again.
  - Done: red without the repair.

- [x] **29. Tests for the guards that had none** (finding 19; `fileJoin.test.ts`, `fileSync.test.ts`): the text saved last, the text loaded last, and a joined line that the user deletes before the save.
  - **Fault that no other test would catch:** those of finding 19. The last one brings the deleted line back.
  - Done: with each fault put in, its test turned red. Without a test: the calls of `saveBegins` and `isLast` in `FileSync`. The reviewer found no order of events in which they make a difference, and `lostTexts.test.ts` tests what they do.

- [x] **30. Files and parts that no project has** (finding 20; `projects.test.ts`, new). Compares `vitest.config.ts` with the feature files.
  - **Fault that no other test would catch:** a steps file or a part runs nowhere, and the run stays green.
  - Done: red with only 5 of the 6 parts.

- [x] **31. Texts** (findings 21 and 22): `spec.md` §2, this file, and the backlog entry about the click beside a table, which described the failure wrongly.
  - 4378 more tries on a busy computer, 15 pages side by side, did not show the failure of finding 22 again.

- [x] **32. All tests** on the final code, as in task 27.
  - Done: one slow run in 140 seconds, 3584 passed, 0 known failures. Of 60000 new random orders 2 were red ("sent what nobody sent"), the known fault in the backlog. The same two are red without task 28, and with the code of `c4f69da`.

## Closing

**Decision (user, 2026-12-27):** accept that the cause of the two failures of `View.TableClicked` is not known, now with the right description. It stays in the backlog. **Why:** nothing points to a loss of text, 4378 more tries did not show it, and no table code has changed.

`review.md` and `dry-solid.md`, which this file names, are deleted at the closing. The history of the branch keeps them: `git show d731a19`.
