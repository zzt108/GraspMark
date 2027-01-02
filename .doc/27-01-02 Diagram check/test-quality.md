# Test review: the check of diagrams

Phase 5, 2027-01-02. Scope: the tests in `git diff main` on `feature/diagram-check` (PR 30), with the uncommitted changes. The faults of `review.md` were not repeated. Its open findings F7, F9 and F10 are not repeated here.

## Summary and verdict

**Good tests with gaps. No finding is high. Nothing here shows a defect of the product.** The examples of the rules can fail, use exact texts and run the real engine. The gaps are in the cases between the examples: a file with two kinds of faults, the default limits, and some error paths.

- 12 new faults were put into a copy of the code, at places where a gap was suspected. Only 1 turned a test red. 11 stayed unnoticed. So this is not a measure of the whole suite.
- **Worth doing now:** F1 to F9. Each is one example row or one small test.
- **Later or never:** F10 to F14.
- Three tests can be deleted (see "Tests proposed for deletion").

## Test results

| Check | Result |
|---|---|
| `npm test` (in the repository) | green, 9445 passed, 753 skipped, 0 known failures, 107 s |
| `npm run lint` (in the repository) | no problems printed |
| Test files of this feature (on a copy, without a fault) | green, 2285 passed, 61 skipped, 61 s |
| `npm run test:skill`, type check of the tests | not run |
| `npm run test:all` | not run on purpose (see "What happened during the review") |

`.doc/rules-overview.md` matches the feature files. The `Meta` scenarios are green, and the counts of the five new or changed rules were also compared by hand. All agreed examples of `spec.md` §5 are in the feature files.

## Findings

### F1 (medium, fixed): A library in a file can silence the hook about a real fault, and no test notices

- **Location:** `src/bridge/claudeCode/editHook.ts:33`; `test/features/Bridge.feature:92` (rule `Bridge.EditChecked`).
- **Fault that stays unnoticed:** "if any fault is `onlyHere`, say nothing about the whole file". All tests of `editHook.check.ts` and `Bridge.steps.ts` stay green. Each example has one diagram.
- **Effect:** in a file with one C4 diagram, Claude never learns of a wrong diagram.
- **Proposal:** a row `spec.md with the library C4 and a wrong diagram | the path, the line and the message`. The step then also checks that no line names C4.
- **Recommendation:** now.

### F2 (medium, fixed): No test checks the default limits, and the example with "10 seconds" runs with 1 second

- **Location:** `src/bridge/diagrams/checkFile.ts:21`; `test/features/steps/Bridge.steps.ts:458`; `test/features/Bridge.feature:73`.
- **Fault that stays unnoticed:** `diagramMs: 600_000, fileMs: 600_000, memoryMb: 8192` as the defaults. All tests of `checkFile`, `editHook`, `bridge.test`, `bridgeTools` and `Bridge.steps` stay green. Each test of a limit passes a value of its own.
- **Effect:** the hook has 60 seconds. A diagram without end then runs into this limit, and Claude gets nothing. `hand_over` waits 10 minutes.
- **Step and words:** the row says "did not finish in 10 seconds". The text is a constant, and the test limit is 1 second. So the row does not show the time.
- **Proposal:** export the limits. One test checks two relations: the text of `TOO_LONG` names `diagramMs / 1000`, and `fileMs` is below the `timeout` of the hook entry. This goes well with F2 of `dry-solid.md`.
- **Recommendation:** now.

### F3 (low, fixed): A `ReferenceError` of the stand-in has no test

- **Location:** `src/bridge/diagrams/plantUml.ts:27`; `test/support/plantUml.check.ts:155`.
- **Fault that stays unnoticed:** `ReferenceError` removed from `OF_STAND_IN`. `spec.md` §4 names `TypeError` and `ReferenceError`. Only `TypeError` is tried.
- **Effect:** a new engine that needs a missing global name gives a `ReferenceError`. A correct diagram is then refused, and Claude "repairs" it.
- **Proposal:** a second case that removes a global name of the stand-in, such as `XMLSerializer`.
- **Recommendation:** now.

### F4 (low, fixed): A missing emoji file has no test

- **Location:** `src/bridge/diagrams/plantUml.ts:106`.
- **Fault that stays unnoticed:** the line `if (hasNoEmoji) return { notChecked: ... }` removed.
- **Measured:** without this line, a correct diagram with `<:smile:>` and no `diagramEmoji.js` gets the fault `Loader failed for emoji.js` in line 2. With the line it is "not checked".
- **Proposal:** a case with an engine folder without `diagramEmoji.js`, in `checkFile.check.ts` (a new worker, so the emoji are not loaded yet).
- **Recommendation:** now.

### F5 (low, fixed): No test looks at the dialog for an empty settings file or one with a byte order mark

- **Location:** `src/setUpClaude.ts:70`; `test/features/Setup.feature:152`; `test/features/steps/Setup.steps.ts:195`.
- **Faults that stay unnoticed:** `isBlank(text)` removed, and the removal of the byte order mark removed. Both were tried one at a time.
- **Effect:** the dialog says "Graspmark could not read ... If you have, press Cancel, or Claude sees the skill twice." This is wrong and can stop the user.
- **Why green:** the row "an empty file" checks only the settings, not the dialog. No test of the command has a byte order mark.
- **Proposal:** the check `a file with the hook` also checks that the dialog has no "could not read". Add a row or a test with a byte order mark.
- **Recommendation:** now.

### F6 (low, fixed): A worker that ends without a result has no test

- **Location:** `src/bridge/diagrams/checkFile.ts:107`.
- **Fault that stays unnoticed:** the handler of `exit` removed.
- **Effect:** the clock of the diagram fires later. A diagram then gets the wrong fault "PlantUML did not finish in 10 seconds".
- **Proposal:** a case like "a file without a diagram starts no worker": a bridge script that does nothing, and a text with a diagram. Expect "not checked: The check ended without a result." and no fault.
- **Recommendation:** now.

### F7 (low, fixed): The hook with a fault and an unchecked diagram has no test

- **Location:** `src/bridge/claudeCode/editHook.ts:34`.
- **Fault that stays unnoticed:** the lines of "not checked" are left out when there is a fault.
- **Effect:** Claude repairs one diagram and does not learn that others were not checked. `hand_over` has a test for this case (`Bridge.feature`, "One diagram is wrong, and another one cannot be checked"). The hook has none.
- **Proposal:** a test in `editHook.check.ts`. It needs a diagram that is not checked beside a wrong one, for example with the limit of time or with `diagramEmoji.js` missing.
- **Recommendation:** now, together with F4.

### F8 (low, fixed): No test has a file name that only begins like a Markdown name

- **Location:** `src/bridge/claudeCode/editHook.ts:11`; `test/support/editHook.check.ts:27`.
- **Fault that stays unnoticed:** the `$` removed from `IS_MARKDOWN`. Then `page.mdx` and `spec.md.bak` are checked.
- **Proposal:** a test for `page.mdx` and `spec.md.bak` with a wrong diagram: exit code 0 and no text.
- **Recommendation:** now.

### F9 (low, fixed): A long project name can cut the number out of the picture

- **Location:** `src/workPicture.ts:82`; `test/features/Work.feature:557`.
- **Fault that stays unnoticed:** `escaped(`${project}-${number}`)`, so the number is cut with the name. The comment in the code says that the number comes after the cut. All tests of `Work.steps.ts` stay green.
- **Proposal:** a row with a project name of more than 40 signs, in `Work.FileNumbered` or in the outline of the cut names.
- **Recommendation:** now.

### F10 (low, backlog): A newer copy of the engine that appears meanwhile has no test

- **Location:** `src/bridgeCopy.ts:39`; `test/features/Bridge.feature:754`.
- **Fault that stays unnoticed:** the last look before the renaming of a file beside the bridge removed. The scenario with two windows has one version only.
- **Effect:** when two windows with different versions start at once, the older one can put its engine beside the newer bridge. The next start of the newer one repairs it.
- **Proposal:** a test in `setUpClaude.test.ts` that puts a newer bridge there between the first and the last look.
- **Recommendation:** backlog.

### F11 (low, rejected): One test of the time of a diagram depends on the speed of the computer

- **Location:** `test/support/checkFile.check.ts:57`.
- **Problem:** the test expects more than 4100 ms with a limit of 4000 ms. It needs the first diagram to take more than 100 ms and less than 4000 ms. The test of the limit for the file (`checkFile.check.ts`, next test) has the same upper bound.
- **Measured:** one check of that diagram took 298 to 358 ms on this computer.
- **Proposal:** none that is clearly better. A much faster or a very busy computer turns it red, not green by mistake.
- **Recommendation:** leave.

Rejected by the user: a much faster or a very busy computer turns the test red, never green by mistake, and no better form is known.

### F12 (low, rejected): A test of the group without a build reads a built file

- **Location:** `test/support/licences.test.ts:62`.
- **Problem:** the project `meta` has no build step. Alone and without `dist/editor.LICENSE.txt` the test fails with `ENOENT` (tried on the copy). In `npm test` the build of the other projects runs first. The test can also read an old file.
- **Proposal:** build the text in the test with `collectLicences`, or accept it.
- **Recommendation:** leave.

Rejected by the user: in `npm test` the build always runs first.

### F13 (low, rejected): The test of unknown settings accepts any of three messages

- **Location:** `test/support/claudeHook.test.ts:97`.
- **Problem:** each case allows every message of the list (found by reading, no fault tried). The user reads this message. "The file holds no JSON object." has no exact check anywhere.
- **Proposal:** each row of the table names its message.
- **Recommendation:** leave, or do it with the next change of this file.

Rejected by the user: the risk is small; the next change of this test can name each message.

### F14 (low, fixed): The test of all diagrams of the repository does not use the worker

- **Location:** `test/support/plantUml.check.ts`, test "every diagram of this repository is correct"; `spec.md` §5.
- **Problem:** `spec.md` says "all diagrams of the repository through the worker". The test calls `plantUml.check` in the thread of the test. The worker of the built bridge is tried only with small diagrams.
- **Proposal:** correct the sentence in `spec.md`. The test finds the fault that it is for, a stand-in that is too small.
- **Recommendation:** leave the test, correct the sentence.

## Faults put in on purpose

On a copy outside the repository, one at a time, with the fast tests of the area. A first fault as a control (the hook ends with 1 for a fault) turned 4 tests red, so the tests used the code of the copy.

| Fault | What | Noticed |
|---|---|---|
| A | the hook says nothing about a file with an `onlyHere` fault | no (F1) |
| B | the hook leaves out "not checked" beside faults | no (F7) |
| C | very large default limits | no (F2) |
| D | no `ReferenceError` in `OF_STAND_IN` | no (F3) |
| E | no "not checked" for a missing emoji file | no (F4) |
| F | `hasPlugin` does not know an empty file | no (F5) |
| G | `hasPlugin` does not remove the byte order mark | no (F5) |
| H | no last look for the files beside the bridge | no (F10) |
| I | the number of the picture is cut with the name | no (F9) |
| J | no handler for the end of the worker | no (F6) |
| L | `IS_MARKDOWN` without `$` | no (F8) |
| Q | the clock of the file is not stopped, so the hook waits 30 s | yes, 6 rows of `Bridge.EditChecked` |

Note on Q: only the time limit of a step notices it. The tests of `editHook.check.ts` stay green and only become slow.

## Coverage

Not measured. The project's Coverage slot says so: the tested code runs in Chromium and in VS Code, where Vitest's coverage does not see it. So there are no totals. The changed production files were read for branches that no test runs. This reading is not complete, as a measurement would be.

| Branch | What breaks if it is wrong | Severity and proposal |
|---|---|---|
| `checkFile.ts:107`, the worker ends without a result | wrong fault after 10 s | low, F6 |
| `plantUml.ts`, missing emoji file | a correct diagram has a fault | low, F4 |
| `plantUml.ts:27`, `ReferenceError` | a correct diagram has a fault | low, F3 |
| `setUpClaude.ts:70`, empty file and byte order mark | wrong note in the dialog | low, F5 |
| `bridgeCopy.ts:39`, a newer copy appears meanwhile | older engine for a short time | low, F10 |
| `plantUml.ts`, the kind `jcckit` | the hook reports a correct diagram of this kind | accept: same pattern as `ditaa` |
| `editHook.ts`, reading fails for another reason than a missing file | the bridge stops with exit code 1 and a reason | accept: the handler of `main.ts` covers it |
| `claudeHook.ts`, the folder of the target of a link is missing | "Set up" gives the full error | accept: rare, and the error is shown |

Changed files without any coverage data: all of them, because nothing is measured.

## Wording

Five rules of the diff were read at the level "ultra": `Bridge.DiagramsChecked`, `Bridge.EditChecked`, `Bridge.OwnCopyKept`, `Setup.HookInstalled` and `Work.FileNumbered`. Four new readers with a cheap model saw only the texts. Of 9 questions, 8 were answered correctly and 1 with "I don't know" (old syntax: the notes of the first reader had left it out, the rule names it). No answer was wrong. Two small corrections came after the readers and were not read again.

| Rule or scenario | Problem | Now | Same meaning? |
|---|---|---|---|
| `Bridge.EditChecked` | [LOW] "the check of Graspmark" is a second name for the hook | "the hook of Graspmark checks the PlantUML diagrams of the file" | yes, without "Claude needs to know nothing about the check" |
| `Setup.HookInstalled` | [LOW] "the check of diagrams" is a third name | "the hook that checks diagrams" | yes |
| Head of `Bridge.feature` | [MED] "hook" and "engine" are not explained | both are defined | new text |
| `Bridge.DiagramsChecked` | [MED] unclear when the check "does not work" | "for example because its engine is missing" | yes |
| `Bridge.DiagramsChecked`, table | [MED] a reader saw a contradiction: refused here, silent in `Bridge.EditChecked` | a comment gives the reason | new text |
| `Work.FileNumbered`, second scenario | [LOW] the title reads like a lack | "A work without progress for a week keeps its number" | yes |

Left as it is: the value "none, only a stage" and the column "number" in two outlines of `Work.feature`. The readers understood the first one, and the second one is needed for the expected text. The readers also named "PlantUML", "tokens" and "home folder" as not explained. The users of this project know them.

Checked and fine, with limits that are known:

- "Claude gets the path, the line and the message": the step takes the line from the file of the example. The row does not show it. This is still a behaviour, not a script.
- "unchanged, and the dialog does not name it" looks for the absence of "check of diagrams". A new wording would keep it green. The tests of the command in `setUpClaude.test.ts` would then turn red.
- "The user presses Cancel" does not check that the dialog was shown. The other rows do.

## Tests proposed for deletion

The user decides. Each was compared with one fault, not with all faults.

| Test | Same fault is caught by | Seen how |
|---|---|---|
| `plantUml.check.ts:94`, row "no program can draw it: a missing file" | `plantUml.check.ts:69`, "a fault: a missing file". The same input, and `toEqual` refuses `onlyHere`. Also `Bridge.EditChecked`, "spec.md with a missing file" | with every fault marked `onlyHere`, both rows are red |
| `checkFile.check.ts:50`, "a diagram that never ends has a fault, and the ones behind it are not checked" | `Bridge.DiagramsChecked`, "One diagram is wrong, and another one cannot be checked" (same worker, same engine) | with an empty reason for the diagrams behind, both are red |
| `checkFile.check.ts:84`, row "the engine is missing" | `Bridge.DiagramsChecked`, "The engine is missing", and `editHook.check.ts:40` | with a missing engine as a fault of the diagram, all three are red |

Kept on purpose: the rows "no PlantUML" and "broken JSON" of `plantUml.check.ts` also repeat rows of `Bridge.DiagramsChecked`, but they are fast and say where the fault is.

## What happened during the review

The reviewer ran Vitest on the copy once without `--project`. So the slow projects started too:

- It downloaded VS Code 1.151.1 into the copy.
- Test windows ran for about 2.5 minutes on the hidden desktop, in portable mode and without sound. The reviewer then stopped the processes of this run.
- The downloaded copy and the folder of the probe were deleted. `git status` and the times of `dist/` in the repository did not change.

No other file of the repository was changed. The copy is deleted. Runs that were stopped can have left test folders `graspmark-*` in the temporary folder of Windows.

## Not checked

- The slow tests, the package, Node 18, other systems than Windows.
- The tests of the skill, although `SKILL.md` changed. The tick of task 12 in `todo.md` says that they were green.
- The type check of the tests.
- No fault was put in for `diagramResult.test.ts`, `findDiagrams.test.ts`, `bridgeTools.test.ts` and `Package.feature`. They were only read.
- The wording by readers who do not know the project.
