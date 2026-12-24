# Test review: Outside changes (Milestone 1b)

Phase 5, 2026-12-24. Scope: the tests in `57a97ff..HEAD` on `milestone-1b` and the production files they cover.

## 1. Verdict

**Good tests with a few real holes.** The main promises are held by tests that can fail: no lost letter, no lost outside change, both texts in a conflict. All examples of spec section 5 but one have a scenario, and the rule wording is the agreed one.

No fault in the product was found. But one path that would bring back the old data loss has no test at all (T1), and five behaviours can be broken without turning a fast test red (T2 to T6).

| No. | Severity | Finding |
| --- | --- | --- |
| T1 | High | No test opens a view again after all views of a document were closed |
| T2 | Medium | A selection that is not just a cursor is never checked after an outside change |
| T3 | Medium | Very large changes: keeping the equal start and end is untested |
| T4 | Medium | Cursor in the second line of the user's block of a conflict is untested |
| T5 | Medium | "One undo takes it out" is untested for two conflicts at once |
| T6 | Medium | The 50 ms window can be any length |
| T7 to T20 | Low | Sections 6 and 7 |

## 2. Test quality checklist (failures only)

| Item of `process.md` section 5 | Test | Finding |
| --- | --- | --- |
| 1 Can it fail? | "A text made without knowing the outside change is not written"; `pageText.test.ts` "lets go of an edit" | T12 |
| 2 and 7 Independent oracle | `documentSync.test.ts`, the examples with `COLLECT_MS` | T6 |
| 3 Name matches assertion | "A line without line end is not changed by a line added below it" | T10 |
| 3 Name matches assertion | "Typing is posted again after an outside change that was taken back" | T11 |
| 4 Exact assertions | `outsideChange.test.ts`, the conflict table | T13 |
| 6 Environment | `outsideChange.test.ts`, the very large text (wall clock) | T13 |
| 8 Near-duplicates, 10 Vocabulary | `File.steps.ts`, `View.steps.ts` | T14 |

No thinking-aloud comments and no shared paths were found.

## 3. Vocabulary, declarative steps, silent-green risks

- **Vocabulary:** T14.
- **Declarative steps:** the new scenarios read as behaviour. The probe and window examples only check recorded observations; that is the pattern of this project.
- **Edge spaces and line ends:** `·` and `\n` are explicit in the cells. One helper adds a final line end to every "lines from outside" (T10).
- **Null:** no new example has a null value.
- **Given never verified:** none that matters. Where a Given or When only checks part of its sentence (for example "was loaded again"), the Then fails without the rest.
- **Missing observations:** the steps expect exact values, so a missing observation turns them red. The exceptions are the checks that expect *nothing* (T12).
- **Waits and timing:** T13, T15. The probe's "nothing happens" checks wait a fixed 500 ms.
- **Simulation:** 8,272 of 10,000 runs have no refused edit, so the strict comparison of pages and document applies to them (measured on a copy). It has no CRLF (T8).

## 4. Rules and examples against spec section 5

| Point | Result |
| --- | --- |
| Wording of `View.OutsideChangeShown`, `File.OutsideChangeKept`, `File.ConflictShowsBoth` | Equal to the spec. No change proposed |
| Examples of `View.OutsideChangeShown` | All have a scenario. The one second is not checked for a file from another program (F6, backlog) |
| Examples of `File.OutsideChangeKept` | All but "a view closed while its text waits" (T7) |
| Examples of `File.ConflictShowsBoth`, `EditReachesFile`, `NewerTextKept`, `RefusedEditReported`, `Package.EditorUpToDate` | All have a scenario. `src/pageText.ts changed` is one example more |
| Unit tests named by the spec | All there; the `PageSync` cases are in `documentSync.test.ts`. The cases of the removed `pageSync.test.ts` are carried over |
| Random simulation | There, without CRLF (T8) |
| `.doc/rules-overview.md` | Matches: `Meta.OverviewCurrent` is green |
| `test/records/known-failures.json` | Empty, and `@defect` is gone, as the spec says |

## 5. Coverage

Line coverage is not measured in this project (`CLAUDE.md`, slot "Coverage"), so there is no command and there are no totals, and **no changed production file has coverage data**. Instead each changed branch was read and matched with the test that would fail.

"Sab" means: the branch was broken on a copy and the named test turned red. "QA" means `review.md` did that. "Read" means from reading only.

| File and branch | Test that would fail | How known |
| --- | --- | --- |
| `outsideChange.ts`: paired lines are split line by line | "outside empties the text" and others | Sab |
| ... more than 2,000 differing lines | "adds only the lines of the user when more than 2,000 lines differ" | Read |
| ... equal start and end of such a change | **none (T3)** | Sab |
| ... spaces at the end taken from outside | "outside trims a line that the user leaves alone" | Sab |
| ... same new lines of both, once | "the same new line of both" | Sab |
| ... outside deleted, the user's lines stay | "outside empties the text" | Sab |
| ... same change of both, once | "both make the same change" | Sab |
| ... user deleted, outside rewrote | "the user deletes a line that outside changes" | Read |
| ... new text behind a last line without line end | "a new line below the last line without a line end" and others | Sab |
| ... last line gone right after a replacement | **none (T16)** | Sab |
| ... cursor: line pushed down; line deleted | the cursor table | Sab |
| ... cursor behind a conflict | "the cursor below a conflict" | Sab |
| ... cursor in the second line of the user's block | **none (T4)** | Sab |
| ... cursor behind the end of the text | `View` "The page shows a changed text" | Sab |
| `textChange.ts`: only new exports | no new branch | Read |
| `pageText.ts`: ignore before the first text | "A change from outside does not reach a view before its first text" | Sab |
| ... first text sets document text and edit number | the simulation | Sab |
| ... first text sets the outside counter | the simulation only (T9) | Sab |
| ... a second first text | the simulation | Sab |
| ... `written`, `confirm`, post again | `pageText.test.ts` | QA |
| ... older counter ignored | none (F8, known) | QA |
| `documentSync.ts`: only the first change of a write is the own one | "takes only the first change during a write for the own one" | Sab |
| ... out of date, equal text, result of the write | `documentSync.test.ts` | QA |
| ... `writing` cleared after an exception | **none (T19)** | Sab |
| ... a closed view with a waiting text is kept | "does not forget a closed view ..." | QA |
| `pageSync.ts`: loading again, `written` while loading | "sends a page that is loaded again only the newest text" | Sab |
| ... closed before its first text | **none (T18)** | Sab |
| ... texts put together | "sends the first of several outside changes ..." | QA |
| ... for how long | **none (T6)** | Sab |
| `editQueue.ts`: one text for each view, three results, `holds` | `editQueue.test.ts` | QA and read |
| `markdownEditor.ts`: one sync for a document with two views | two views (probe) | Read |
| ... only changes of this document, only with a change in them | "Saving sends nothing to the page" (`@slow`) | Read |
| ... `\n` for the page | the CRLF examples (`@slow`) | Read |
| ... end of the sync with its last view | **none (T1)** | Read |
| `editor.js`: outside changes not in the undo history; history starts again; step of its own | page examples | QA |
| ... outside changes not posted back | **none (T17)** | Sab |
| ... cursor kept | "New lines at the place of the cursor ..." | Read (seen red in task 7) |
| ... selection kept | **none (T2)** | Sab |
| ... one undo step for all places | **none (T5)** | Sab |
| `markdownEditorInitScript.js`: hands every message on | every page example | Read |
| `editorBuild.ts`: two more sources | `Package.EditorUpToDate` | Read |

Accepted without a test, with the reason:

- `outsideChange.ts`, `length > 0` for the new text behind the last line: a text always has at least one line.
- `documentSync.ts`, `before > 0`: it only stops a second end of an already ended sync.
- `pageSync.ts`, `Math.max` for the written edit and the timer ended in `close()`: edit numbers only rise, and the timer checks for a page itself.
- `markdownEditor.ts`, "no change, so written": `DocumentSync` has already answered an equal text.

`src/markdownEditor.ts` is run by the slow tests only.

## 6. Findings

"Green" means: the change was made on a copy and all fast tests stayed green (1,193 examples in Chromium, 177 other tests).

### T1. High: the end of a document's sync is untested

**Fixed (`todo.md`, task 18):** proposal carried out; the new test was seen red with this place broken.

`src/markdownEditor.ts:115-120`.

When the last view closes, the listener is removed and the sync is forgotten. If only the listener is removed, a view that is opened again on the same document (still open in the plain-text editor, or unsaved) gets the old, deaf sync. It shows no outside change, and the next key takes it out of the document: the data loss that this feature ends.

**Proof (from reading):** only `test/probe/hostCode.ts` imports the provider. `openStandInPage` makes a new provider for each page unless one is given, and the functions that give one never open a view again after closing all. The window run switches views but checks no outside change afterwards. The code is correct today.

**Proposal:** a `@slow` scenario under `File.OutsideChangeKept`: open a view, close it, open it again with the same provider, add a line outside; the page receives it.

### T2. Medium: a selection is never checked

**Fixed (`todo.md`, task 18):** proposal carried out; the new test was seen red with this place broken.

`src/editor/editor.js:77-80`; spec section 3, "Cursor and selection keep their line and column".

**Proof:** with `range(place(head), place(head))`, which drops every selection, all is green. The current code keeps the selection (checked in Chromium).

**Proposal:** a scenario under `View.OutsideChangeShown`: "ab" selected, a line added above, "x" typed; "x" replaces "ab".

### T3. Medium: the equal start and end of a very large change

**Fixed (`todo.md`, task 18):** proposal carried out; the new test was seen red with this place broken.

`src/outsideChange.ts:50-58` (`betweenEqualEnds`).

**Proof:** returning the whole texts as one run is green. With 3,000 lines, a letter typed in line 1 and lines 501 to 3,000 rewritten outside, the real code gives 3,000 lines; the broken one gives 3,001, with line 1 there twice (old and typed). Both large unit tests have no equal start or end on the side that is too large to compare.

**Proposal:** that case as a unit test.

### T4. Medium: cursor in the second line of the user's block

**Fixed (`todo.md`, task 18):** proposal carried out; the new test was seen red with this place broken.

`src/outsideChange.ts:203`.

**Proof:** `at += 0` is green. Then the cursor jumps into the first of the user's lines: the user splits `abcd` into `ab`/`cd`, the outside change makes `abcdX`, and the next letter lands behind `ab`.

**Proposal:** a row in the cursor table: `abcd`, `ab/cd|`, `abcdX` gives `abcdX/ab/cd|`.

### T5. Medium: one undo for two conflicts

**Fixed (`todo.md`, task 18):** proposal carried out; the new test was seen red with this place broken.

`src/editor/editor.js:95-99`; spec section 3, "one undo takes it out".

**Proof:** one undo step for each conflict is green. The current code takes out both with one undo (checked: `cat`, `k`, `dog` against `cow`, `k`, `fox`).

**Proposal:** that case as a scenario under `File.ConflictShowsBoth`.

### T6. Medium: the 50 ms can be any length

**Fixed (`todo.md`, task 18):** proposal carried out; the new test was seen red with this place broken.

`src/pageSync.ts:5`; `test/support/documentSync.test.ts:143-180`.

The tests wait for `COLLECT_MS`, the constant they should check.

**Proof:** `COLLECT_MS = 5000` is green. A second outside change directly after a first one would then show after five seconds, against the rule's one second. The slow examples make one change at a time (read).

**Proposal:** write 49 and 1 ms in "sends the first of several outside changes at once".

## 7. Low findings

In the backlog (`.doc/plans-issues.md`), as the user decided on 2026-12-24.

| No. | Where | Finding and proof | Proposal |
| --- | --- | --- | --- |
| T7 | `File.feature`; spec section 5 | "A view closed while its text waits, then an outside change" is a unit test only (also noted in `review.md` section 2) | A `@slow` scenario, or say "unit test" in the spec |
| T8 | `test/support/outsideChangeOrder.test.ts:15` | The spec lists CRLF for the simulation; its texts have `\n` only. CRLF is covered by the slow examples | Accept, and say so in the spec |
| T9 | `src/pageText.ts:41` | No example gives a first text with an outside counter above 0. Without the line only the simulation is red (116 of 10,000) | A case in `pageText.test.ts` |
| T10 | `test/features/steps/File.steps.ts:465`, `File.feature:357` | The step adds a final line end to the outside text, so it is not the spec's case. It still fails when the path for a missing line end breaks (checked). The step also fixes the edit number at 0 | Accept: the unit test has the exact case |
| T11 | `File.steps.ts:480`, `File.feature:309` | "Typing is posted again" can only fail by the outside counter that "the view and its last post hold the lines" also checks; the step does not say so | A comment at the scenario |
| T12 | `test/probe/hostCode.ts:393`; `test/support/pageText.test.ts:27` | "Not written, no error" is also green if the post never reaches the host. "Lets go of an edit" is also green if the message is ignored | Post once more with the change known and expect it written; expect the shown text too |
| T13 | `test/support/outsideChange.test.ts:57, 113-120` | Conflicts expect only "something is kept", not which part is the user's (the part that undo takes out). The large text has a wall-clock limit of 3 s | Also expect the text without the user's lines; accept the limit |
| T14 | `View.steps.ts:109, 121, 139`; `File.steps.ts:234` | "... was opened with the installed package" means another observation in each file. "in the first view" and "in the first one" are one action. Four phrases send an outside change. "A number replaced on both sides" repeats the setup of the undo outline | Tidy when the files are next changed |
| T15 | `test/window/realVsCode.ts:262-270` | The trial with two views waits fixed times (100, 900, 1,000 ms) and does not use `save()`. A slow machine turns it red, not green. See F10 | Wait for the texts and use `save()` |
| T16 | `src/outsideChange.ts:155` | Branch for a last line gone right after a replacement: green. Without it `\nd`, user `d`, outside `b\n` gives an extra line end | That case as a unit test |
| T17 | `src/editor/editor.js:86` | Without `received` every outside change is posted back: green. Only `PageText` alone is checked | "Then nothing was posted" after an outside change without typing |
| T18 | `src/pageSync.ts:33` | A view closed before its first text would get a message after closing: green | A unit test |
| T19 | `src/documentSync.ts:81` | `writing` stays set after an exception of VS Code: green | A unit test with a change that throws |
| T20 | `test/features/steps/Privacy.steps.ts:18-24` | No log check while an outside change or a conflict arrives. The new code has no `console` call | A row "outside change" |

## 8. Test results

| Check | Result |
| --- | --- |
| `npm run lint` | No message |
| `npm --prefix test run typecheck` | No message |
| `npm run test:all` | 18 files, 1,670 tests passed, 91 s, known failures: 0 |
| `npm test` on the unchanged copy | 1,370 passed, 298 skipped (`@slow`) |

The copy and its changes were in the scratchpad and are deleted; no file of the repository was changed except this one.

## 9. Not checked

- No change on purpose was run against the slow tests. T1, and that no slow example catches T6, are from reading.
- The rows marked "Read" and "QA" in section 5 were not broken again.
- The test probe and the window code were read, not tested with changes of their own.
- Nothing was tried in VS Code by hand. Input with an on-screen or Asian keyboard, F6 and F7 were not looked at again.

## 10. Re-review

2026-12-24. Scope: the uncommitted changes (`git diff HEAD`). No file in `src/` differs from HEAD.

**Verdict: T1, T2, T4, T5 and T6 are resolved. T3 is resolved for the equal start only (T21).** Rule wording is unchanged. No silent green was found in the new scenarios.

| Finding | State | Why the new test fails when its place breaks |
| --- | --- | --- |
| T1 | Resolved | With `syncs.delete` gone, the new view gets the deaf sync, `waitUntil` returns `false` without throwing, and only the `Then` is red. The wait lets `forgetClosedViews` run (it waits for `queue.whenEmpty()`); `document.isClosed` guards against a new document object |
| T2 | Resolved | A dropped selection gives `new\nabx`. A selection that was never made gives `new\nxab`, so the `And` step cannot pass silently |
| T3 | **Half open** | The equal start is held. The equal end is not (T21) |
| T4 | Resolved | `at += 0` puts the cursor into the first line of the user |
| T5 | Resolved | One step for each conflict leaves `cats` after one undo; the first `Then` shows that both conflicts happened |
| T6 | Resolved | 49 ms and 1 ms are written out: a longer and a shorter window are both red |

These reasons are from reading the code; the red runs themselves are as reported for `todo.md`, task 18. T21 was run.

### T21. Medium: the equal end of a very large change is still untested

`src/outsideChange.ts:56` (the `end` loop of `betweenEqualEnds`); `test/support/outsideChange.test.ts:84`.

The new test has an equal start only. **Proof** (on a copy of `outsideChange.ts`, run with Node): with the `end` loop removed, the new test and the older large one with one typed line still pass. The mirror case (3,000 lines, outside rewrites lines 1 to 2,500, the user types in line 3,000) gives 3,001 lines instead of 3,000: the typed line and the old one. The third large test has no equal end either. No other test reaches this function, as it needs more than 2,000 differing lines. The real code passes the mirror case.

**Proposal:** that mirror case as a second unit test, or a second row of the new one. Until then "Fixed" under T3 holds for half of it.

### T22. Low: a new step phrase beside an existing one

`test/features/steps/File.steps.ts:467`. "the line {string} is added to it from outside" stands next to "the line {string} is added outside" (same file, two other observations). `todo.md` does not say why a new phrase was needed (checklist item 10). **Proposal:** count it under T14.

### T23. Low: the backlog leaves out part of T14

`.doc/plans-issues.md:254` names "step phrases that nearly repeat each other". Missing: the same phrase "was opened with the installed package" means another observation in each file, and "a number replaced on both sides" repeats the setup of the undo outline. **Proposal:** add both. T7 to T13 and T15 to T20 are there and agree with section 7.

### T24. Low: the wait is named for something else

`test/probe/hostCode.ts:401` uses `ANSWER_DELAY_MS`, whose comment speaks of a text that arrives while a change runs. The 100 ms are plenty here. **Proposal:** a comment or a constant of its own when the file is next changed.

### Documents

`spec.md` section 5, `todo.md` part 6 and `.doc/rules-overview.md` match the new tests.

### Test results

| Check | Result |
| --- | --- |
| `npm run lint` | No message |
| `npm --prefix test run typecheck` | No message |
| `npm run test:all` | 18 files, 1,689 tests passed, 97 s, known failures: 0 |

### Not checked

- T1, T2, T4, T5 and T6 were not broken again.
- `npm test` was not run alone, and no change on purpose ran against the whole suite.
- Nothing was tried in VS Code by hand. Coverage is not measured in this project.

The copy for T21 was in the scratchpad, held no links and is deleted.

**After the re-review:** T21 to T24 are fixed (`todo.md`, tasks 18 and 19). T21: the case below the change was seen red without the `end` loop.
