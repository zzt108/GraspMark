# QA review (Phase 4): the buttons "Copy" and "Run"

Reviewed on 2026-12-28: `git diff main...HEAD` at commit 3a5aa66, and the uncommitted `todo.md` and `manual-check.md`. Base: `spec.md` and the decisions in `todo.md`.

## 1. Summary and verdict

**Needs changes.** The design holds: the host checks everything again, a run starts the text of the second click, the quoting is right for all shells and signs that were tried, and all tests are green. Two findings break a promise of the feature, and each has a small repair:

- **F1 (high):** a double click during which the mouse moves by 3 pixels runs the script. A double click must run nothing.
- **F2 (medium):** with Windows PowerShell 5, a script in a folder with a `[` but no `]` after it does not run in this folder. A relative path then leads to `C:\`.

The other four findings are low.

## 2. Findings

### F1 (high): a double click with a small movement of the mouse runs the script

- **Where:** `src/editor/codeButtons.js:237`, `if (event.detail !== 1) return;`. It is the only guard against a double click.
- **Why:** Windows counts two clicks as a double click only if they are close together. The limit here is a square of 4 x 4 pixels around the first click, so 2 pixels to each side (`GetSystemMetrics` says 4 x 4, the usual value). After a larger movement the second click has the count 1 again, and Graspmark takes it for the second, deliberate click.
- **Tried** in the test copy of VS Code 1.151.1 on the hidden desktop, with the package of the test run, a `cmd` script and mouse messages of Windows. The screen scale was 125 %.

| Movement between the clicks | Time from the first click to the second | Counts | Runs |
| --- | --- | --- | --- |
| 0 pixels | 0.16 s | 1, 2 | 0 |
| 2 pixels | 0.17 s | 1, 2 | 0 |
| 3 pixels | 0.17 s | 1, 1 | **1** |
| 4 pixels | 0.16 s | 1, 1 | **1** |
| 5 pixels | 0.17 s | 1, 1 | **1** |
| 5 pixels | 0.37 s | 1, 1 | **1** |

- **Against:** the rule `CodeBlock.RunAsksBack` ("So a click by mistake runs nothing"), its example with the double click, and the sentence "A double click counts as one click" in `docs/user-guide.md`.
- **Why no test sees it:** `clickCodeButton` in `test/browser/editorPage.ts` sets the count itself (`clickCount`) and does not move the mouse.
- **Proposal:** keep the check of the count, and also ignore a click on "Run now?" that comes less than about 0.5 to 0.7 seconds after the first one. The question then stays. Add an example with two clicks of the count 1 that are 0.2 seconds apart. The agreed example "a second click after one second" stays as it is.

### F2 (medium): with one `[` in the folder, Windows PowerShell 5 runs the script without a folder

- **Where:** `src/scriptStart.ts:54`, `/\[.*\]/.test(folder)`. The test at `test/support/scriptStart.test.ts:39` even asks for `-File` in `C:\a]b[`.
- **Input:** a project folder `my [draft project`, a computer without PowerShell 7, and a script in a `powershell` block. Tried in the test copy of VS Code, and outside of it with the line from `startOf`.
- **Result:** the script runs, but `$PWD` is empty and `Resolve-Path .` gives `C:\`. `Get-ChildItem` listed the files of `C:\`, and `Set-Content out.txt` tried to write `C:\out.txt`. A script such as `Remove-Item * -Recurse` would work on `C:\`, although the hint of "Run" names the project.
- **Also wrong:** `a[b` and `a]b[`. Right are a pair of brackets, a single `]`, a backtick, `$x` and `~`. PowerShell 7 is right with all of them.
- **Proposal:** take the way with `-Command` as soon as the folder has a `[`. It was tried in `a[b` and `a]b[` with both versions of PowerShell, and the folder was right. With this change only the unit test named above turned red. Correct the unit test, the sentence in `spec.md` section 3 and the decision in `todo.md` ("a pair of brackets"), and add a folder with one `[` to the real starts in `scriptStart.test.ts`.

### F3 (low): "Copy" and "Run" lose spaces when the block and its code are indented in different ways

- **Where:** `textOf` in `src/editor/codeButtons.js:23`. The extra spaces are measured in signs, from the first line with code only.
- **Inputs, tried in the page:**

| Markdown (`→` is a tab, `~~~` stands for three backticks) | The clipboard gets | Right by the rules of Markdown |
| --- | --- | --- |
| `> ~~~bash`, `>a() {`, `>  b`, `>}`, `> ~~~` | `a() {`, `b`, `}` | ` b` in the second line |
| below `10. x`: the fence with four spaces, the code `→a` and `→    b` | `a`, ` b` | `b` stands four spaces further to the right than `a` |

- In the first case the view shows ` b`, so not exactly the shown text runs. This matters only for texts in which spaces count, such as Python or YAML in a heredoc. Both cases are rare. `facts.md` says that tabs were not tried.
- **Proposal:** measure the extra columns once for the fence, from the start of its own container, or write the limit into the user guide.

### F4 (low): the test for a caught error of the clean-up cannot turn red

- **Where:** `test/support/runScript.test.ts:255`, "an error is caught, and nothing of it goes into a log". The code itself is right.
- **Fault, tried:** in `src/runScript.ts:214`, `void system.remove(own)` in place of `void cleanUp(own, system)`. Then nobody catches the error, and its text holds the path of the script file. All tests stay green.
- **Why:** the test relies on Vitest, which reports an error that nobody catches. But the stand-in is a `vi.fn`, and with it Vitest reported nothing. With a plain function that counts its calls, the same fault turned the run red, and the right code stayed green (both tried).
- **Proposal:** use a plain function there. The specification asks for this test ("an error of the clean-up is caught").

### F5 (low): some documents are behind the code

- `spec.md` section 2 names `test/features/steps/View.steps.ts`, which did not change (`todo.md`, task 5, says why).
- `docs/user-guide.md` does not say that an emoji made of several ones (such as a family) and a digit in a box (`1️⃣`) keep "Run" away. Both are plainly visible, so "invisible sign" is a riddle there. `spec.md` section 4 has them as a known limit.
- `CLAUDE.md` (not in Git) lists the files that the page shares with the host, in "Layout" and in "Build notes". `src/script.ts` is missing in both.

### F6 (low, read only): a script file can be deleted while its script still runs

- **Where:** `removeOldRuns` in `src/runScript.ts:249`. It looks only at the age of the folder.
- **Input:** a `cmd` script that has been running in one window for more than a week, such as a local server started in a loop, and a second window that starts then. `cmd` reads its file line by line, so the script would end with an error at its next line. Not tried.
- `spec.md` accepts the limit of a week, but says only that a younger folder can belong to another window. **Proposal:** a sentence in section 4 of the spec is enough.

## 3. Checklist of the specification

| Point | Met | Evidence |
| --- | --- | --- |
| Buttons in the line of the opening fence, also in lists and quotes | yes | examples of `CodeBlock.Copied` and `CodeBlock.RunOffered` |
| "Copy": the text without fences, signs of a quote and indent | yes, but F3 | examples, and 13 more texts tried |
| "Run" only for the named languages, with a closing fence and with `runPlace` | yes | examples |
| Invisible signs, with the number of the line | yes | `script.test.ts` |
| Two clicks within three seconds; a double click counts as one | **no, F1** | tried in VS Code |
| A change of the text, the language or the folder takes the question away | yes | examples; the second click compares the text again |
| The host checks the language, the text and the trust again | yes | read, and tests that turn red |
| Programs with full paths, never WSL, no relative entry of `PATH` | yes | `runScript.test.ts` |
| A new terminal in the named folder | yes, but F2 | examples in VS Code |
| The terminal stays open after `exit 3`; one run after a restart | yes | examples in VS Code |
| Unsaved text runs, and nothing is saved | yes | example in VS Code |
| The script file goes with the terminal, old ones after a week | yes, see F6 | examples and unit tests |
| No text and no path in a log | yes | `Privacy.NoDocumentTextInLogs`; the code logs one fixed sentence |
| The messages | yes | examples |
| All examples of section 5 have a test | yes, but F4 | compared row by row |

**The way from the click to the program:** a click on "Run" that belongs to an old text only asks again, because the second click compares place, language and text with the document of that moment. Each view has its own question. A frame that draws a diagram cannot send `runPlace` or `run`: the page takes messages only from its own origin.

## 4. Tests

- `npm run test:all`, once, on the unchanged code: **5284 of 5284 green**, no known failure, 184 seconds.
- `npm run lint`, `npm --prefix test run typecheck`, `npm run check:page`: clean.

**Do the new tests turn red?** Tried in a copy of the code outside of the repository, one fault at a time, with the fast tests of `CodeBlock`, `script`, `scriptStart` and `runScript`:

**25 of 26 faults turned a test red.** The one that stayed green is F4.

| Part | Faults that turned a test red |
| --- | --- |
| The two clicks | the count of the click not checked; the text or the language not compared; the place not moved with the text; two blocks ask at a time; a new folder keeps the question |
| The buttons | "Run" on a block without a closing fence; the extra spaces stay; the button moves the cursor |
| Signs | U+2800 allowed; `Emoji` in place of `Extended_Pictographic` |
| The host | trust not checked; signs not checked; `stat` in place of `lstat`; a relative entry of `PATH` counts; the line goes out twice; the line goes out after the terminal has closed; the clean-up ignores the age; `cmd` starts in a network folder |
| The start | bare `chcp`; only `'` doubled; no folder in the line for Bash; `&` not protected in `cmd`; no `-Command` for brackets |
| The build | `src/script.ts` is no source of the editor |

**Only read:** the faults of task 9, because each needs a slow run: without `isTransient`, with the script typed, with the document saved first, with the text in a log.

## 5. Texts

`README.md`, `NOTES.md` and section 6 of the skill are true for the code. In `docs/user-guide.md` one sentence is not true (F1), and one limit is missing (F5).

## 6. Manual check

`manual-check.md` covers all that `spec.md` asked for: copy and paste, a script of several lines, one that asks for an answer, and one click with waiting. It answers both questions: the user found the buttons easily, they do not disturb, and the user noticed the question. All seven steps are OK. The box of step 5 was empty at first, and the user confirmed it later; the file says so. The package came from commit 17eafb7. Since then only documents changed, so the check is still valid for the code. After a repair of F1, steps 2 and 3 are worth a repetition.

## 7. Not checked

- macOS, Linux, remote windows, `pwsh` from the Microsoft Store.
- A computer on which `cmd` reads `!` as the sign of a variable, by a setting of the registry. Then a `!` in the path of the temporary folder could matter (suspicion).
- A few signs that Unicode does not call invisible and that some fonts could show as nothing, such as U+1D159 or U+13441, pass the check. Whether they show depends on the fonts of the computer (suspicion).

A suspicion that did not hold: VS Code replaces names such as `${userHome}` in the folder of a terminal by its code, but a `cmd` script in a project folder with exactly this name ran in the right folder.

## 8. How it is built

The two clicks. The difference from the specification is in the note.

```plantuml
@startuml
!include ../style.puml
state "Run" as Idle
state "Run now?" as Asks
state "message run to the host" as Sent
[*] --> Idle
Idle --> Asks : click with the count 1
Asks --> Sent : click with the count 1,\nplace, language and text are the same
Asks --> Idle : 3 seconds, a change of the block,\nanother folder, "Run" of another block
Sent --> Idle : at once
note right of Asks
F1: a double click with a small movement
has the count 1 twice, so it runs the script.
The specification says that it runs nothing.
end note
@enduml
```

The run in the host. It follows the sequence diagram of the specification, apart from the two notes.

```plantuml
@startuml
!include ../style.puml
start
:check trust, language and text again;
:find the program with its full path;
:write the script file into a new temporary folder;
if (shell?) then (cmd)
  :open the terminal with the start as its arguments;
else (PowerShell, Bash)
  :open the terminal;
  :wait for the shell integration, at most 3 seconds;
  :send one line that names the folder again;
  note right
    F2: wrong folder for Windows PowerShell 5
    if the folder has a "[" without a "]" after it
  end note
endif
:the terminal closes;
:delete the temporary folder;
note right
  Not in the diagram of the specification:
  at each start of Graspmark, folders
  older than a week go too (F6)
end note
stop
@enduml
```

## 9. Re-review of the follow-ups

2026-12-28. Scope: `git diff` against efded7c (not committed), and the code that calls it.

**Verdict: the follow-ups are good.** F1, F2, F4, F5 and F6 are fixed, and the entry for F3 is right. No repair broke something else. Two new findings and one note on a document are low. Task 16 of `todo.md` still has steps 2 and 3 of the manual check, with the user.

| Finding | State | Evidence |
| --- | --- | --- |
| F1 | fixed (see F8 for a rare case) | In the test copy of VS Code 1.151.1 on the hidden desktop, two clicks with the count 1: 170 ms and 3 px, 170 ms and 5 px, 370 ms and 5 px, 450 ms and 4 px apart. Nothing ran, "Run now?" stayed. Control: 700 ms apart ran once. A double click with 5 px on the question ran once; then the button asked again, and nothing more ran. The clicks were those of Playwright, not mouse messages of Windows. |
| F2 | fixed | The line of `startOf` in Windows PowerShell 5 and PowerShell 7: the script ran in the right folder for `a[b`, `a]b[`, `[`, names with `[` and apostrophes of all kinds, `$HOME`, `$(...)`, two spaces, `& ( ) ^ %`. No text of a name ran as a command. One exception, older than the repair: F7. |
| F3 | in the backlog | The entry in `.doc/plans-issues.md` agrees with the finding and with `textOf`, stands without this file, and records the decision of the user. |
| F4 | fixed | With `void system.remove(own)` in `src/runScript.ts:214` the run now ends with an unhandled error `EBUSY`. |
| F5 | fixed | `docs/user-guide.md` names both cases; `INVISIBLE_SIGN` in `src/script.ts` refuses both. `spec.md` section 2 and `CLAUDE.md` are right. |
| F6 | fixed | `spec.md` section 4 agrees with `removeOldRuns`, which `src/extension.ts:13` calls at each start. |

**The other questions.**

- The clock: `performance.now()` moves with the clock of the tests, also when it is stopped. The question still goes away three seconds after the first click. An ignored click does not start the time again. A change of the block takes away the question and its time, a change elsewhere keeps both.
- Expected values of agreed examples did not change. `test/features/CodeBlock.feature` has one new outline, new words of the rule, and "1 seconds pass" in four older scenarios.
- The changed sentences of `spec.md` and `docs/user-guide.md` are true for the code, with the limits of F8 and F9, and in plain English.

**Do the changed tests turn red?** One fault at a time, taken back at once:

| Fault | Red |
| --- | --- |
| no half-second check | 6 steps of the new outline |
| no check of the count | 1: "A double click on the question runs the script once" |
| an ignored click starts the time again | 2 |
| `-Command` only for a pair of brackets | 2: the unit test and the real start in `my [draft project` |
| `void system.remove(own)` | 1 unhandled error |

The examples "Fast clicks count as one" stay green without the check of the count, because the half second now covers them. The check is still tested by the double click on the question.

### New findings

**F7 (low, older than the repair): a backtick directly in front of `[` in the folder.** `src/scriptStart.ts:58`. Input: a folder `` a`[b `` (also `` a`[b] ``, ``` a``[b ```). `Set-Location` goes there, but the script gives no output in PowerShell 5 and 7, and Graspmark shows no message. PowerShell itself cannot start programs there (`cmd /c cd` prints nothing). The line with `-File`, as before the repair, does the same. No script runs in a wrong folder. Such a name is very rare; no repair proposed.

**F8 (low): the half second counts from when the page handles the clicks, not from when they happen.** `src/editor/codeButtons.js:244` and `:252`. Input: the page is busy for more than half a second right after the first click, and the second click of a double click with a moved mouse comes in meanwhile. Tried with a busy loop of 900 ms in the test copy, twice: the second click, sent while the loop ran, ran the script. It needs two rare things at once. If it is to be closed, compare `event.timeStamp` of both clicks (the clock of the tests may need a change for it; not tried).

**F9 (low, document): `spec.md`, the sequence diagram** still says "second click within 3 seconds" and does not show the half second.

### Tests and what was not checked

- `npm test`: 4448 passed, 660 skipped, 68 seconds. `test:all`, lint and type check were not repeated (the main session ran `test:all`: 5311 green).
- Not checked: real mouse messages of Windows this time; a double-click time of Windows set longer than 500 ms (then two clicks with a moved mouse, more than half a second apart, run the script, by the design that the user agreed; not tried); macOS, Linux, a remote window; steps 2 and 3 of the manual check.

**Note of the main session, after the re-review:** F8 is repaired as proposed, with an example that was red before. The clock of the tests needed no change. F9 is corrected. F7 stands in section 4 of `spec.md` as a known limit. The check of the follow-ups is now task 17.
