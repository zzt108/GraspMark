# Test review: a `graspmark` skill

Date: 2026-12-26. Reviewed: the tests in `git diff main` on `feature/graspmark-skill`, with the uncommitted changes. The reviewer did not write the code.

## Verdict

**The tests need follow-ups.** The base is sound: exact expected values, both scripts run every example, and each test has folders of its own. But one test cannot fail (T1), the "goes on" examples can pass without the script looking at the file (T2), and some protections of the scripts can be removed with all tests still green (T1, T4, T5, T6, T8, T9). No wrong behaviour of the product was found. Fix T1. T2 to T6 are recommended before the merge.

| Check | Result |
| --- | --- |
| `npm test` | 26 files, 2350 passed, 363 skipped (the slow examples), 0 known failures, 99 seconds |
| `QuestionFile` and `questionScripts` in a copy, unchanged | 139 passed, 48 seconds |
| `.doc/rules-overview.md` | Matches the diff: the four `QuestionFile` rules and `View.SettingsButton`, with the right numbers of scenarios and cases; the `Meta` checks are green |
| The user's own files | Not touched by the tests: `APPDATA` and the temporary folder point into a folder of each test, both scripts keep the remembered text there (seen), and no `graspmark-question-*` folder was left in `%TEMP%` |

## Protections broken in a copy

Both scripts were changed in the same way, one change at a time.

| Change | Result | Finding |
| --- | --- | --- |
| The remembered text is found by the file name only | All green | T1 |
| The first done box counts, not the last | All green | T4 |
| Another heading counts only when the box is ticked | All green | T5 |
| `done_box` of the bash script keeps `\r` | All green | T6 |
| A text without a heading counts as `replaced` | All green | T8 |
| A setting that is no text is ignored | All green | T9 |
| No comparison with the remembered text | Red, as it should be | |
| The same, and the script starts 3 seconds late | The "goes on" example is green; only the "remembered text is gone" tests are red | T2, T3 |

## Findings

### T1 [HIGH]: "keeps two files of the same name apart" cannot fail

- **Where:** `test/support/questionScripts.test.ts:75`.
- **What can go wrong:** the two files get the same memory, and the test stays green. It expects `answered`, and that is the result with and without the mix-up: the ticked text of `two` differs from the text of `one` and from its own.
- **Direction:** expect an outcome that the mix-up changes. For example: write `two` with a ticked answer through `written` and `take`, then call `written` on `one`, then expect that `watch` on `two` goes on.

### T2 [MED]: "goes on" can be green before the script has looked at the file

- **Where:** `test/features/steps/QuestionFile.steps.ts:45` and `:160`; feature lines 27, 28 and 40.
- **What can go wrong:** in the two outlines without "the scripts watch", the watching starts inside the `Then` step. The script then has 2.5 seconds to start and to look. If it needs longer, "goes on" passes whatever the script does. On this 32-core computer, one PowerShell start took 0.5 seconds and 24 at once took 1.5 seconds. A weaker or busy computer has little room. With a delay of 3 seconds, "After the answers were read, does nothing" was green although the comparison was removed.
- **The same kind of risk:** "the file is missing for 2 seconds" (`:147`, `:155`). A script that starts after 3 seconds never sees the file missing, and the example still passes.
- **Direction:** prove that the script was watching. After the quiet time, make a change that has to end it (tick the box, or change an answer) and expect `answered`. A longer wait alone only moves the limit.

### T3 [MED]: "notices the answer when the remembered text is gone" is shaky

- **Where:** `test/support/questionScripts.test.ts:99`, the wait at `:105`.
- **What can go wrong:** `forget()` runs 2 seconds after the start. A script that has not yet passed its check for the memory ends with `run "written" first`: a false red. Seen with a delay of 3 seconds, in both scripts. The other way round, nothing checks that `forget()` deleted something, so the test would still pass if the memory moved to another folder.
- **Direction:** wait for a sign that the script is watching instead of a fixed time, and expect that the temporary folder held the memory before it is deleted.

### T4 [MED]: the scripts are not tested for which box is the done box

- **Where:** `test/support/doneBoxExamples.ts` (rule `QuestionFile.SameDoneBox`, `QuestionFile.feature:8`).
- **What can go wrong:** no shared example has two boxes outside code blocks. A script that takes the first one passes all tests. "The last one counts" is tested for `src/doneBox.ts` only (`doneBox.test.ts`, "takes the last one").
- **Direction:** add two examples to the shared list: empty then ticked, and ticked then empty.

### T5 [MED]: a new round with an empty done box is not tested

- **Where:** `QuestionFile.feature:53` and `:55`.
- **What can go wrong:** both examples use a new round that is already ticked. The usual case is a round that another session has just written, with an empty box. A script that looks at the heading only after the box is ticked passes all tests, and would go on watching a round that is not its own.
- **Direction:** one more row, "another round is written", with the result `ends with replaced`.

### T6 [MED]: Windows line ends never go through `check`, `written` or `watch`

- **Where:** only `take` gets a CRLF file (`QuestionFile.TextKept`). `question-file.sh:37`.
- **What can go wrong:** without the `tr -d '\r'` of `done_box`, all tests pass. A CRLF file with a code block before the done box would then never close the block: `written` refuses it, and `watch` never ends.
- **Direction:** a CRLF example with a closed code block and a done box, in the shared list or as a row that watches.

### T7 [LOW]: "changes the first line only" proves nothing before the read

- **Where:** `QuestionFile.feature:28`.
- **What can go wrong:** the done box is empty here, so the script goes on whatever it does with the first line. It says the same as "ticks an answer only". The protection itself is covered by "After the answers were read, does nothing".
- **Direction:** move the row to "After the answers were read", or delete it.

### T8 [LOW]: a half-written file is not tested

- **Where:** `question-file.sh:62`, `question-file.ps1:106`.
- **What can go wrong:** the file can be empty or have no heading for a moment while a program writes it. Without the protection, `watch` says `replaced`. All tests pass without it; only a missing file is tried.
- **Direction:** a row "the file is empty for 2 seconds and comes back ticked".

### T9 [LOW]: some settings inputs have no example

- **Where:** `question-file.sh:82`, `question-file.ps1:123` (rule `QuestionFile.SettingsRead`).
- **What can go wrong:**
  - A value that is no text, such as `"graspmark.questions.folder": 5`, should count as the default. No example; ignoring it passes all tests.
  - An empty folder in the project over a folder of the user. No example says which one holds.
  - A setting inside a `/* */` comment. By reading, both scripts would take it as set, while the specification says that a commented setting gives the default. Only `//` is tried. Not run.
- **Direction:** rows for the first two. For the third, decide whether to support it or to accept it as a limit.

### T10 [LOW]: the PowerShell "save while reading" depends on a count

- **Where:** `test/support/questionScripts.ts:73`.
- **What can go wrong:** the save happens at the 4th `New-Object`. One more `New-Object` earlier in the script moves the save to before the read is finished. The test then stays green without the second read. `wasSaved` shows that a save happened, not when. By reading, not tried.
- **Direction:** hook something with a meaning, such as the second `IO.MemoryStream`, or expect that the first read held the old text.

### T11 [LOW]: the rule text does not cover two of its examples

- **Where:** `QuestionFile.feature:15`, against `:53` and `:55`.
- **What can go wrong:** "Watching ends only when the done box is ticked and the text differs ..." does not speak of another round. The scenario at `:55` is about `take`, not about watching.
- **Direction:** a rule of its own, for example "The scripts do not take the answers of another round for their own." The wording is the user's decision.

### T12 [LOW]: rows of the error test can pass for another reason

- **Where:** `test/support/questionScripts.test.ts:36`.
- **What can go wrong:** each row expects any error with any message. `watch` without a heading also fails because `written` never ran, so removing the heading check of `watch` would not be seen.
- **Direction:** expect a part of the message in each row.

### T13 [LOW]: a fixed wait in the slow settings test

- **Where:** `test/window/realVsCode.ts:587`.
- **What can go wrong:** the names are read 1.5 seconds after the first one appears. On a slow computer the screen may not be complete: a false red. By reading, not run.
- **Direction:** wait until the number of names stays the same.

## Coverage

Not measured in this project. The changed code was compared with the tests by reading.

| Code | Reached by | Risk and proposal |
| --- | --- | --- |
| `done_box`, last box wins | No test of the scripts | T4 |
| `done_box` of bash, `\r` | No CRLF input | T6 |
| `is_replaced` / `Test-Replaced`, no heading | No test | T8 |
| Setting that is no text (`!`) | No test | T9 |
| `memory_of` / `Get-MemoryPath`, different folders | Run, but not checked | T1 |
| `take` on a file of one line without a line end | No test | Low, accept: it needs a question file without heading and box |
| User settings path on macOS and Linux, `Get-UserSettingsFile` without `APPDATA` | No test | Accept: tests run on Windows only |
| `done_box` of bash, byte order mark | No test | Accept: line 1 of a question file is the state line |
| `question-file.ps1` in PowerShell 7 | By hand once (task 3) | Accept |
| `src/doneBox.ts`, both changed lines | `doneBoxExamples.ts` | Covered |
| `src/editor/toolbar.js`, `editor.js`, the gear | `View.SettingsButton`, fast | Covered |
| `src/markdownEditor.ts`, `src/extension.ts`, opening the settings | `View.SettingsButton`, `@slow` only | Accept. The "..." menu entry is only listed, never clicked; it runs the same command |
| `package.json`, the three settings | `questionScripts.test.ts`, `markdownFiles.test.ts` | Covered |

## Not checked

- `npm run test:all`, `npm run package`, and so the `@slow` example of the gear.
- The 8 changes of task 7 were not repeated.
- A run on a loaded or a smaller computer. T2 and T3 were shown with a delay put into the scripts.
- macOS, Linux and PowerShell 7.
- `test/probe/` (not changed).

## After the fixes (2026-12-26)

Checked by reading the changed tests, helpers and steps. No test ran in this check. The author broke 19 protections in copies, and 18 turned a test red (not repeated here).

| Finding | Status | Note |
| --- | --- | --- |
| T1 two files of the same name | Fixed | With one shared memory, `watch` would say `answered` before it is allowed to |
| T2 "goes on" without a look | Fixed | `goesOn` waits for two looks, so one of them began after the last change. A hook that does not load, or a script that ends, cannot give green |
| T3 remembered text gone is shaky | Fixed | Waits for a look, and expects that one memory was deleted |
| T4 the last box counts | Fixed | Two shared examples |
| T5 new round with an empty box | Fixed | New row |
| T6 Windows line ends | Fixed, with a known limit | New test. Without `tr -d '\r'` in `done_box` it stays green on Windows, because awk of Git for Windows drops the sign itself |
| T7 "first line only" before the read | Fixed | Row moved |
| T8 half-written file | Fixed | New row, empty file |
| T9 settings inputs | Fixed, the `/* */` comment is in the backlog | Rows for a number and for an empty folder |
| T10 count of `New-Object` | Fixed | Hooks the second `IO.MemoryStream`: after the first read, before the second one |
| T11 rule text | Fixed for watching | The scenario "The answers to another round are not read" is about `take`, and still stands under a rule that speaks of watching. The wording is the user's choice |
| T12 error rows | Fixed | Each row expects a part of its message |
| T13 fixed wait | Fixed | Waits until no more names come |

`close` first asks the watching scripts to end, and kills what is left after 5 seconds. Nothing found that could turn a test green through it.
