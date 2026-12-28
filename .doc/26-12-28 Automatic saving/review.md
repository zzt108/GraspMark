# QA review: a reliable test of automatic saving

Reviewed on 2026-12-28: `git diff main...HEAD` of the branch `bug/automatic-saving` (commits `e5a7cd4` and `e554132`), against `spec.md`, the decisions in `todo.md` and the raw results of both measurements.

## Summary and verdict

**Approved.** The change does what the specification says. All tests are green. There are no findings of high or medium severity and four of low severity. None of them has to be repaired before the merge.

- The two causes in `facts.md` agree with the raw results, number by number.
- The lint rule reports both old lines when the old file is put back.
- The code of Graspmark (`src/`), the rule, the steps and the expected value did not change.
- A side effect that the specification does not name: the old step wrote the old settings back, and the same VS Code then ran the cases "Save at closing the tab" and "Merge". If VS Code had missed that second change, automatic saving would have stayed on for them. This cannot happen any more.

## Spec compliance

| Point of `spec.md` or `todo.md` | Result | How it was checked |
| --- | --- | --- |
| The automatic case has a window of its own, with `afterDelay` and 3000 ms before the start | Yes | `test/window/realVsCode.ts:1897`, `:1949`; `useWindow` writes the settings before the launch |
| The other 5 cases run in two windows with automatic saving off | Yes | `:1946`, 3 and 2 cases. All 6 cases are in the observations of the slow run |
| `joinUnsaved` writes no settings and does not wait 2 seconds; the rest is the same | Yes | diff |
| `File.steps.ts`, the feature file and `src/` do not change | Yes | list of files in the diff |
| Lint rule for `test/window/` only, both spellings, the message names `WindowPlan` | Yes | trial, see below |
| Two exceptions in `hideToolbar`, each with its reason | Yes | `:1156`, `:1174`. Both are needed: without them lint reports both lines |
| Backlog: the entry is gone, the order moved up, no link to the old entry | Yes | search in `.doc/`, `docs/` and the files in the root, without the question file |
| Backlog: corrections of the backlog review | Yes, one is doubtful | compared with the code and the older checks, see L4 |
| Version marker `.version/pr-19` | The file is there and empty | the number was not compared with GitHub |
| Measurement files in `test/out/` deleted | Yes | list of the folder |

### The numbers in `facts.md`

Counted again from `trial-1.jsonl` and `trial.jsonl`, 400 lines each, no line with an error of the harness.

- **First measurement:** 300 and 100 tries, 6 and 0 stay unsaved, 1 and 1 without the letter. All 6 had no planned save, the text of both in the view and no message, and all 6 were right after the second write.
- **Second measurement:** 200, 100 and 100 tries, none stays unsaved. The letter is missing in 25 tries, and in the same 25 the file held it before the other program wrote. The other 375 are right.
- **Time between typing and writing without an extra wait:** 61 to 1087 ms in 300 tries. With the delay of 3 seconds the longest was 800 ms.

### The check of the bug class

- **The old fault comes back:** `realVsCode.ts` of `main` was put into the working tree for a trial. Lint reported lines 657 and 688 (the old `joinUnsaved`), and 1164 and 1181 (`hideToolbar`, which had no exceptions there). The file was restored, and `git diff` is empty for it.
- **Ways past it:** see L1.

### Would the example still find a real fault?

Yes. This was read, not tried with a broken Graspmark.

- The step compares the whole file with `onex\ntwo\nnew three`. If the text of the other program is lost, or the typed letter, or if nothing is saved, the file has another text.
- The first measurement shows that two of these faults really give another text: "stays unsaved" and "letter is missing" both left `one\ntwo\nnew three` in the file.
- The longer delay takes nothing away. Graspmark reads a changed file after 200 ms (`QUIET_MS` in `src/fileSync.ts`), so also with 1 second the text was normally joined before the save. The case in which the save itself has to join the text belongs to "Ctrl+S at once". Graspmark does not look at the kind of the save (`src/markdownEditor.ts`, `onWillSaveTextDocument`).

## Findings

### L1 (low): some natural spellings get past the lint rule

`spec.md` section 4 accepts that the rule knows two names only. The trial shows what this means. Each of these lines in a file of `test/window/` gives no error:

- the same name with a small addition: `writeFileSync(settingsFile!, ...)`, `writeFileSync(settingsFile as string, ...)`, `writeFileSync(window?.settingsFile, ...)`
- another function: `appendFileSync`, `writeFile` of `node:fs/promises`, `copyFileSync`, `renameSync`
- another path: a constant with another name, `join(folder, 'user-data', 'User', 'settings.json')`, or the settings of the project, `join(work, '.vscode', 'settings.json')`

**Does it matter?** Not today: no file in `test/` does this. The likeliest way back is the settings file of the project, because `Window` has `work` and that file has nothing to do with `settingsFile`. Also, only `npm run lint` runs the rule. `npm test` and `npm run test:all` do not, and the repository has no hook or CI for it. So "no later test can bring the first cause back unnoticed" (`spec.md` section 1) is a little too strong.

Re-review 2026-12-29: accepted by the user, the finding stays as it is (`todo.md:34`).

### L2 (low): a red example does not say whether the test or Graspmark was at fault

`test/window/realVsCode.ts:666` writes the text of the other program without a look at the file. If the save came first after all, the file ends as `one\ntwo\nnew three`. A fault in Graspmark that loses the letter gives the same text. `spec.md` section 4 says that a real fault "would now stand out, because the two other causes are gone", but the second cause is only much rarer.

The second measurement had the answer: it read the file directly before the write (`fileBefore`). The same in the observation, with an `expect` for the opened text, would name the cause of a red run at once.

Re-review 2026-12-29: fixed. The file is read directly before the write (`test/window/realVsCode.ts:662-665`) and checked (`test/features/steps/File.steps.ts:481`); the check was red in the trial run (`red.txt` in the scratchpad).

### L3 (low): the comment at the delay names only one of its two limits

`test/window/realVsCode.ts:1896` says why the delay must not be too short. It must not be too long either. `isSaved` waits at most 4 seconds (`JOIN_LIMIT_MS`, `:614`), and `crossedState` reads the file 1.5 seconds later. The delay starts again when Graspmark joins the text, so about 2 seconds are left for a slow computer. If someone raises the delay to 6000 after a red run, the example is always red. `spec.md` section 4 names this limit, the code does not.

Re-review 2026-12-29: fixed. The comment names both limits (`test/window/realVsCode.ts:1906-1909`); 4 s (`:617`, `:629`) plus 1.5 s (`:504`) is 5.5 s.

### L4 (low): the new backlog line about a narrow window is partly out of date

`.doc/plans-issues.md:306` lists "The formatted view in a narrow window" under "Checks that were never made". Milestone 0c left it out, but that was the old editor. The view of today was looked at later:

- `.doc/26-12-23 Editor replacement/manual-check.md`, step 1: "narrow the window", result OK (user).
- `.doc/26-12-26 Screen space/manual-check.md`, step 6: two splits with the toolbar, "Everything can be reached in the narrow views", result OK.

What is not covered is what came after these checks, for example drawn diagrams and the buttons on code blocks.

Re-review 2026-12-29: fixed. The line about the narrow window is gone from `.doc/plans-issues.md:303-307`.

## Recommended follow-ups

1. **L2 and L3 together:** a few lines in `test/window/realVsCode.ts` and one `expect`. Worth it, because the next red run would explain itself.
2. **L4:** remove the line from the backlog, or limit it to the parts that were not looked at.
3. **L1:** leave it. If the rule is changed for another reason, add the settings file of the project.

## Manual check

None ran, as `spec.md` section 5 says. Nothing changes for the user of the extension, so none is missing.

## The design as built

No deviation from the diagram in `spec.md`. The note shows the open point of L2.

```plantuml
@startuml
!include ../style.puml
participant "Test\n(joinUnsaved)" as Test
participant "VS Code\n(a window of its own)" as Code
participant Graspmark
participant "The file" as File

Test -> Code : write the settings, then start\n(afterDelay, 3000 ms)
Test -> Code : type a letter
Test -> File : another program writes
note right of Test : L2: nobody looks whether\nthe letter was already saved
Graspmark -> File : reads the new text
Graspmark -> Code : puts it into the document
note right of Code : the 3 seconds start again
Code -> Graspmark : asks before the automatic save
Code -> File : saves the text of both
Test -> Code : waits for the saved mark,\nat most 4 seconds
Test -> File : reads it 1.5 seconds later
@enduml
```

## Test results

| Command | Result |
| --- | --- |
| `npm test` | green: 4455 passed, 660 skipped, 72 seconds |
| `npm run lint` | green |
| `npm --prefix test run typecheck` | green |
| `npm run test:all`, once | green: 5318 passed, no known failures, 184 seconds |

In the slow run the file of the automatic case held `onex\ntwo\nnew three`, nothing was unsaved and no message was shown. One green run does not prove that the example is reliable now. The 200 tries of the second measurement are the evidence for that.

## What was not checked

- The example was not run against a Graspmark with a fault put in.
- The measurements were not repeated. Their scripts and results were only read.
- That the delay starts again after the join was read from the number of planned saves (3 in each good try) and the code, not from a log with times.
- Why VS Code misses the change of its settings is still not known.
- That `hideToolbar` does not depend on whether VS Code noticed the broken file was read, not measured, as `facts.md` says.
- The number of the PR and its description on GitHub.
- The time of the slow run before the change (172 seconds in `todo.md`) was not measured again.

## Notes of the main session (2026-12-28)

- **L4:** holds. Both manual checks were read again, and both looked at the narrow window.

## Re-review

Re-review 2026-12-29 of the uncommitted follow-ups (`git diff HEAD`) and the code that calls them.

**Verdict: approved.** L2, L3, L4, T1, T3, D1 and D2 are fixed. The user accepted L1 and T2. No new findings.

- `spec.md:19-35` and `todo.md:30-44` say what the code does.
- Both new checks were red for the right reason in the trial run (2 failed, 61 passed, `File.SaveKeepsNewerText` only). A search of the changed test files finds nothing of the trial, and `git diff HEAD` shows none.
- `npm run lint` and `npm --prefix test run typecheck`: green.
- Not repeated: `npm test` (4455 passed) and `npm run test:all` (5318 passed, no known failures); their outputs were read.
