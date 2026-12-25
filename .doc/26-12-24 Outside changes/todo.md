# To do: Outside changes (Milestone 1b)

Work from `spec.md`. One task at a time. Rule IDs name the rules of `spec.md` section 5; their feature files are in `test/features/`.

Limits for every task:

- New rules and examples are written first and seen failing.
- Lint, type check and the fast tests (`npm test`) are green at the end of every task.
- Slow tests (`npm run test:all`, about 90 seconds) run in tasks 6, 8, 10 and 12, nowhere else. From task 4 to task 7 host and page do not fit together; task 6 names what may be red.
- Nothing is recorded as a known failure to make a task green. The record file changes only in task 10.
- No sample changes. No new package.

## Part 1: can it work at all?

- [x] **1. Marker file.** Add the empty file `.version/pr-<N>` with the number of the draft PR.
  - **Verification:** `npm test -- -t VersionFromPr` passes; the file name matches the PR.
- [x] **2. The order of events in VS Code.** A throwaway script outside the repository, in the test copy of VS Code: does the change event of an own write come before the answer of `applyEdit`? Small and 500 KB document, LF and CRLF, with an outside change at the same moment, each many times. Write the result into `facts.md`.
  - **Verification:** the event came first in every run, and a write that was out of date was refused in every run.
  - **Stop:** if not, report and build nothing else.

## Part 2: the parts that need neither VS Code nor a page

- [x] **3. Joining three texts.** `src/outsideChange.ts`; `src/textChange.ts` gives it the runs of differing lines, compared without line ends. It also says which lines are the user's side of a conflict, for the cursor and for undo.
  - **Verification:** `test/support/outsideChange.test.ts` with every text example of `File.ConflictShowsBoth`, changes above, below and on both sides of the typing, split and joined lines, empty texts, more than 2,000 lines. `textChange.test.ts` stays green.
- [x] **4. Queue and page sync.** `src/editQueue.ts`: one waiting text for each view, three results. `src/pageSync.ts`: counter, check before writing, `load`, `documentChanged`, `written`, the 50 ms, closed views. `src/messages.ts`.
  - **Verification:** `editQueue.test.ts` and `pageSync.test.ts` with the cases of spec 3 and 5. The examples "after a save" there are replaced.
- [x] **5. The random simulation.** `test/support/outsideChangeOrder.test.ts` with the real queue, page sync and joining function, as spec 5 describes. The part of the page that decides what to post must be the real one too: keep it apart from CodeMirror if that is needed.
  - **Verification:** green in at most about 5 seconds with fixed seeds; once with many more seeds in a run of about a minute. Each of these turns it red: the counter ends with the view; no post without a difference; the text of the old edit as the base; one waiting text for all views; the counter is not checked.

## Part 3: host and page

- [x] **6. The host.**
  - `src/markdownEditor.ts`: one listener for each document with its queue, own or outside, nothing sent after a save.
  - `test/probe/`: one provider for all views of a document, the stand-in page sends the counter back, no waiting for a text after a save.
  - Rules, all `@slow`: `View.OutsideChangeShown` (a line without saving, a file written by another program, two views, another document saved), `File.OutsideChangeKept` (LF and CRLF, two views, an edit that does not know the outside change), `File.RefusedEditReported` ("out of date"), `File.EditReachesFile` (its two slow examples of spec 5), `File.NewerTextKept`.
  - May be red until task 7: what uses the real window, because the page still speaks the old messages.
  - **Verification:** `npm run test:all` fails only there.
- [x] **7. The page.**
  - `src/markdownEditorInitScript.js`, `src/editor/editor.js`: the new messages, the document text, the edits that are not confirmed, joining, posting again. The cursor keeps its line and column.
  - `scripts/editorBuild.ts`: `src/outsideChange.ts` counts as a source.
  - `test/browser/editorPage.ts`: sends `load`, `documentChanged` and `written` with their numbers.
  - Rules: the fast examples of `View.OutsideChangeShown` (cursor above, at the start of a line, in the empty last line), `File.OutsideChangeKept` and `File.EditReachesFile`; `Package.EditorUpToDate`.
  - **Verification:** `npm test` is green; the two cursor examples were seen red with CodeMirror's own rule.
- [x] **8. Conflicts in the page.** The user's line below the outside one, the cursor goes with it, a step of its own in the undo history, the outside version replaces the whole line.
  - **Verification:** `File.ConflictShowsBoth` with all its examples, also undo pressed twice and letters typed after a conflict; then `npm run test:all` is green.

## Part 4: in the real VS Code, and closing

- [x] **9. The installed package.** `test/window/`: a file written by another program while the formatted view is open, then a typed letter; two formatted views side by side, a letter in each.
  - **Verification:** the examples of `View.OutsideChangeShown` and `File.OutsideChangeKept` that use the window pass (window half only).
- [x] **10. Records, sabotage, documents.**
  - `test/records/known-failures.json` without `View.OutsideChangeShown`; the rule loses `@defect`.
  - The sabotage checks of spec 5 that task 5 did not cover, each seen red once: an own write is nothing for the other view; joining letter by letter.
  - `README.md`, `CLAUDE.md`, `npm --prefix test run rules:overview`, the issues in `.doc/plans-issues.md` that this feature settles.
  - **Verification:** `npm run test:all` is green and reports no known failure.
- [x] **11. Measuring in VS Code.** Throwaway scripts outside the repository.
  - The time from a key to the changed document at 100 KB and 500 KB, and from an outside change to the view.
  - The issue "The cursor can jump to the start after a save": empty document, `b`, save, `c`, 20 times.
  - **Verification:** under 50 ms for a key at 500 KB (median), under one second for an outside change, `bc` in 20 of 20. Otherwise report.
- [x] **12. Guided manual check (manual, with the user).** Done by Claude at the user's request, see `manual-check.md`. Steps 1 to 3 of spec 5, written into `manual-check.md`, with a generated file in the test copy of VS Code.
  - **Verification:** the user saw both changes in every step; the saved files hold them; `npm run test:all` is green on the final code.

## Part 5: fixes after the QA review

Accepted by the user on 2026-12-24; numbers from `review.md` (deleted at closing, see the history of the branch).

- [x] **13. Undo after a conflict (F1).** `src/editor/editor.js`: the undo history starts again at a conflict, so that nothing older can be put into the outside text.
  - Rule: `File.ConflictShowsBoth`, new examples with a replaced and with a deleted letter, undo pressed once and twice.
  - **Bug class:** these examples; the old one had only an inserted letter.
  - **Verification:** the new examples were seen red, then green.
- [x] **14. Very large rewrites (F2).** `src/outsideChange.ts`: an index instead of `shift()`.
  - **Verification:** 100,000 changed lines take under one second in Node; a unit test with a wide limit.
- [x] **15. Tests that were missing (F4, F5).** The simulation counts doubled texts in the runs with empty lines and fails above 1 %. New `test/support/pageText.test.ts`: a confirmed edit is let go.
  - **Verification:** the unit test is red when `written` is ignored and when confirmed edits are kept.
- [x] **16. Tidying (F3, F4, F6, F7, F8).** Two sentences of `spec.md`; `EditQueue.holds` goes (taken back in task 17); F6 and F7 into `.doc/plans-issues.md`.
  - **Verification:** lint, type check and `npm run test:all` are green.
- [x] **17. Findings of the re-review (F9 to F11).** `EditQueue.holds` comes back with its reason and a test in `documentSync.test.ts`; the window trial records what the view typed in showed, instead of an error for all examples; the 1 % limit counts from 10,000 runs on.
  - **Verification:** the new test is red without `holds`; `npm run test:all` is green.
- Note on the window trial with two views: it failed in one of two full runs (the first typed letter was in no view). 76 tries with the same steps did not repeat it. The trial now waits until the second view has opened and records whether each key arrived in the view it was typed in.

## Part 6: tests that were missing after the test review

Accepted by the user on 2026-12-24; numbers from `test-quality.md` (deleted at closing, see the history of the branch). Only tests change.

- [x] **18. The six main findings (T1 to T6).**
  - `File.OutsideChangeKept`: a document opened again after its views were closed (`@slow`). `File.ConflictShowsBoth`: one undo for two conflicts. `View.OutsideChangeShown`: a selection stays.
  - Unit tests: typing above and below a very large change, the cursor in the second line of the user, 50 ms written out as a number.
  - **Verification:** each test was seen red with its place in `src/` broken on purpose; `npm run test:all` is green.
  - New step phrases for the document opened again: the existing ones check other observations of the probe.
- [x] **19. The low findings (T7 to T20)** go into `.doc/plans-issues.md`.
