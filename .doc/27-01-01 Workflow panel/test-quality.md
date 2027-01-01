# Test review: the page "Work"

Phase 5, 2027-01-01. The reviewer did not write the tests. Scope: the tests that `feature/workflow-panel` adds or changes against `main` (`git diff main -- test`). The branch changes no test of the skill.

## Summary and verdict

**Verdict: the tests are good enough to go on.** There is one finding of medium severity and seven of low severity. The rules of `spec.md` §5 all have their block and their examples, and most planted faults turned tests red. The medium finding is about a line that joins two parts of Graspmark inside VS Code: no fast and no slow test reaches it.

The reviewer planted 16 faults in a plain copy outside of the repository. Without a fault, `Work.steps.ts` was green there (646 passed, 18 slow ones skipped).

| Planted fault | Tests run | Result |
| --- | --- | --- |
| The page is not "only read" (`editor.js`) | `Work.PageOnlyRead` | red: the 10 tries to change and the 2 clicks; Ctrl+Z stays green |
| The same, and a change from outside goes into the undo history | the Ctrl+Z example | red |
| The buttons of the toolbar are not grey | `Work.PageOnlyRead` | **green**, F4 |
| The host refuses only a changed text, not send, save and join | `Work.PageOnlyRead` | **green**, F3 |
| No escaping and no "one line" in the picture | `Work.TextShownAsWritten` | red, but never at the check for an asked file, F2 |
| A failed look and a failed reading are written into the log | `Privacy.NoDocumentTextInLogs` | red, 2 examples |
| `progress` and `finish` run at the same time | `Bridge.ProgressKept` | red, in 4 of 4 runs |
| The watching never stops | `Work.StatusBarText` | red |
| A missing or empty file loses its value at once | `Work.PageUpToDate` | red |
| `@` and `www.` are not escaped | `Work.TextShownAsWritten` | red |
| The page is written after each look | `Work.PageUpToDate` | red |
| The opened folder does not come first | `Work.WaitingShown` | red |
| "Waiting for you: 0" in the place of "Work" | `Work.StatusBarText` | red |
| `done` is accepted for a round that is written and not handed over | `Bridge.ProgressKept`, two unit test files | **green**, F5 |
| `done` is also refused while Claude waits elsewhere or the user pauses | the same | **green**, F5 |
| A pipe sign in code in a drawn table keeps its backslash | the examples of `View.feature` with "Table" in their name | no change, see Coverage |

`.doc/rules-overview.md` matches the feature files: the `Meta` steps, with `Meta.OverviewCurrent`, were green on the copy (64 passed).

## Findings

### F1 (medium, fixed): No test notices when VS Code does not give the page its question files

- **Where:** `src/extension.ts:21` (`showWorks(() => questions.files())`), `src/vsCodeQuestions.ts:89` and `:125`.
- **Input:** `files()` gives an empty list, for example because the line in `report` that fills it is lost.
- **What happens:** the page in VS Code shows no waiting question file of the scripts, and the status bar does not count them. This is the second of the three sources in `spec.md` §3. All tests stay green: the fast tests set `scene.questionFiles` themselves (`test/support/worksOnDisk.ts`), and the slow window with the page "Work" uses only the real bridge. The record of the manual check names no such file either.
- **Tried:** no, this needs VS Code. Found by reading and by a search for `files()` in `test/`.
- **Repair:** in the slow window of `useWorkPage`, write a question file with "Your turn" into the opened folder before VS Code starts, and expect it on the page.

### F2 (low, fixed): The check for an asked file cannot turn red where it stands

- **Where:** `test/features/Work.feature:649`, `test/features/steps/Work.steps.ts` ("PlantUML has asked for no file"). See `review.md` F6, which the user accepted as a gap. New here: it can be proved.
- **Input:** no escaping and no "one line" in `src/workPicture.ts`.
- **What happens:** the examples of "The picture shows a name and a stage" fail earlier, at the drawing, and the row `!include a.puml` stays green. No text of a table cell begins a line of the source, so this step can never fail there.
- **What proves it:** a name with a real line break. Tried on the copy with the existing steps: `the record has the name and the stage "one\n!include a.puml\ntwo"`, then `the page is shown in the formatted view`, then `PlantUML has asked for no file`. It is green with the code as it is. Without both defences it is red, and the step itself reports `readInclude`.
- **Repair:** add this as a scenario under `Work.TextShownAsWritten`, and remove the step from the outline. Without the new scenario, remove the step: it proves nothing.

### F3 (low, fixed): Of the writing messages that the host refuses, only one is tested

- **Where:** `test/features/Work.feature:535`, `test/features/steps/Work.steps.ts:496` to `:500`, `src/openDocument.ts:29`.
- **Input:** `WRITES` holds only `webviewChanged`.
- **What happens:** the scenario stays green, although its title and its step say "to change, to send and to save". The document of the scenario has no done box and no unsaved text, so `save`, `saveAnswer` and `merge` have nothing to do. `send` waits for edit 1, which the host has just refused.
- **Tried:** yes. With a done box in the text and `send` with `edit: 0`, the same fault turns the scenario red, and without the fault it stays green.
- **Repair:** make these two changes in the step. For `save`, a document with unsaved text would be needed; not tried.

### F4 (low, fixed): No test notices that the buttons of the toolbar are not grey

- **Where:** `src/editor/toolbar.js:98`. Decision in `todo.md` before task 11: the buttons that change the text are grey on the page.
- **Input:** the line `element.disabled = view.state.readOnly` is removed.
- **What happens:** all examples of `Work.PageOnlyRead` stay green, because each command refuses by itself. The user sees buttons that look usable and do nothing.
- **Tried:** yes.
- **Repair:** one step that expects the button "Bold" to be disabled.

### F5 (low, fixed): When `done` is refused is only partly tested

- **Where:** `src/bridge/progress.ts:71`. `spec.md` §3 says: refused for the rows 4, 6 and 7 of the table.
- **Input:** `written` (row 6) is taken out of the list, or `elsewhere` and `paused` are added to it.
- **What happens:** `Bridge.ProgressKept`, `workRecord.test.ts` and `bridgeTools.test.ts` stay green. With the first fault, Claude can end the work while its new round is not handed over, and the page then shows it under "Claude's turn" without a stage.
- **Tried:** yes, both faults.
- **Repair:** make "The work has ended, and its question file is not finished" an outline with the states sent, read and written, and add one example in which Claude waits elsewhere and `done` is accepted.

### F6 (low, backlog): Two checks wait a fixed time and can pass on a slow computer

- **Where:** `test/support/worksOnDisk.ts:227` (50 ms in `expectNoLook`), `test/features/steps/Diagram.steps.ts:86` (1.5 s in `whileCovered`).
- **Input:** a busy computer, as in a full test run.
- **What happens:** `expectNoLook` counts pauses. A watching that has not stopped reaches its next pause only after a look at the real disk. If this takes more than 50 ms, "Graspmark does not look any more" is green. In `Diagram.TextReadable`, a drawing that takes more than 1.5 s while covered ends after the cover, so the fault has no chance.
- **Tried:** not under load. On this computer the fault "the watching never stops" was red.
- **Repair:** let `expectNoLook` count the calls of `look`, which happen directly after the pause ends. For the diagram, wait for the answer of the frame if there is a cheap way, else leave it.

Note of the user, 2027-01-01: if the time is over and there is no result, the test has to end as inconclusive, not green.

### F7 (low, fixed): Examples about the pull request stand under a rule that does not name it

- **Where:** `test/features/Work.feature:204` to `:246`, under `Work.StageShown`.
- **Input:** a reader asks which rule says which pull request the page shows.
- **What happens:** no rule says it. `Work.StageShown` speaks only about the line of the stage and its time. Several of its examples are about the pull request and about which names are one work.
- **Repair:** add a rule with a new ID, for example `Work.OneWorkOneEntry`, and move these examples there. The user decides the wording.

### F8 (low, backlog): A slow example does not check which tab is in front

- **Where:** `test/features/steps/Work.steps.ts:357`, scenario "The user opens the page with the command".
- **Input:** the page is still visible when the command is chosen, for example in a second group, and the command does nothing.
- **What happens:** "the real page ... is open, and another tab is in front" checks only that there are two tabs. The later step reads the visible view and counts one tab of the page. So the example can be green although the command did nothing.
- **Tried:** no, only read. It needs VS Code.
- **Repair:** note the name of the front tab before and after the command (`frontTab` in `test/window/realVsCode.ts`) and assert both.

### F9 (low, fixed): A rule says that a work is shown only until the user has answered

- **Where:** `test/features/Bridge.feature:830`, the last sentence of `Bridge.ProgressKept`, and the same text in `spec.md` §5. The proposal for it stands under "Wording" in this file.
- **Input:** a question waits for the user. Claude calls `progress` with `done`, and then the user sends the answers.
- **What happens:** the rule says "the page goes on showing the work until the user has answered". But after the answer the page still shows the work, now under "Claude's turn", with "You have sent your answers. Claude has not read them yet."
- **Tried:** yes. The code is right: row 4 of the table in `spec.md` §3 wants this.
- **Repair:** correct the sentence, for example: "If a question of this work still waits for the user, the page goes on showing the work, until Claude finishes it or the file with the question is deleted."

### F10 (low, fixed): No test notices when the name of a work comes before its pull request

- **Where:** `src/bridge/dialogue.ts:252`, the sorting in `dialoguesOfWork`, used by `place`.
- **Input:** the sorting is taken out. The question file of "Guided tests" has no pull request, the one of "Test guide" has pull request 25. Claude calls `place` with the name "Guided tests" and pull request 25.
- **What happens:** the bridge gives the file of "Guided tests", and not the one with the pull request. `Bridge.steps.ts`, `Work.steps.ts` and the unit tests of the bridge and of the works stay green (1,809 passed).
- **Tried:** yes, both the tests and the input. It goes wrong only if the file of "Guided tests" was made first. The code as it is gives the right file in both orders.
- **Repair:** one example under `Bridge.PlaceKept` with these two files, the one without a pull request first.

## Proposed deletions

The user decides.

| Delete | The same fault is caught by | Why |
| --- | --- | --- |
| Row `clicks the button "Table"` of "The user tries to change the page" | row `clicks the button "Bold"` of the same outline | a grey button gets no click, so the three rows of buttons turn red only together |
| Row `clicks the button "Task list"` of the same outline | the same row | the same |

The gain is small, about 2 seconds. The agreed example "a button of the toolbar" stays. No other test is proposed: the unit tests in `works.test.ts` and `workRecord.test.ts` reach branches or states that the scenarios do not.

## Coverage

Coverage is not measured in this project. These are the parts of the changed production files that no test reaches, found by reading. `src/vsCodeWork.ts` is reached only by the slow tests.

| Risk | What breaks if it is wrong | Severity | Proposal |
| --- | --- | --- | --- |
| `files()` of the question watch, F1 | question files of the scripts are not on the page in VS Code | medium | slow example |
| The key of the setting and the listener for its change (`src/vsCodeWork.ts:14`, `:110`, `:126`) | the user cannot turn the text off, or only after a restart | low | accept: checked by hand in `manual-check.md` |
| The command goes to a page that is open in another group (`src/vsCodeWork.ts:91`) | a second tab of the page | low | accept |
| The limit of three repeats (`src/editor/diagramFrame.js:29`, `:104`) | a drawing whose colours can never be checked is drawn again for ever | low | accept: the re-review tried it by hand |
| A pipe sign in code in a drawn table (`src/editor/tables.js`, `shownText`) | the cell shows the backslash | low | one example with such a cell. Planted: no table example noticed it |
| The line "No work is known." (`src/workPage.ts:95`) | the page says nothing | low | add the line to "No work is known, so there is nothing to draw" |
| "2 works cannot be read" (`src/workPage.ts:90`), no ticked task (`src/workPage.ts:70`, `src/workPicture.ts:75`), a question file of the scripts without a heading (`src/works.ts:339`) | a wrong word, a wrong bar or a wrong name | low | accept |
| The answer of `done` that names other works (`src/bridge/answers.ts`, `progressAnswer`) | Claude does not notice a second name | low | accept |

## Wording

Read: 13 rules that the branch adds or changes, and the examples of 12 of them, by three readers that knew only the text. 11 of 14 questions were answered correctly from the notes of the first reader. What they did not find: which event gives the time of the last activity, how many works the picture shows, and what stands there if all tasks are ticked. The second reader found the rule behind each of the 12 groups of examples.

Seven rules say less than their examples show, or can be read in two ways. Each is medium, because it fails step 1 or a reader misunderstood it.

| Rule or text | Problem | Proposed | Same meaning? |
| --- | --- | --- | --- |
| `Work.WaitingShown` | Its examples show an order that it does not name | Add: "The works of the folder that is opened in VS Code come first, then those with the latest activity." | says more, tested |
| `Work.ClaudeTurnShown` | It does not say which of the events counts | "It also shows the time of the last activity. The latest of these counts: Claude asked, ..." | yes |
| `Work.StageShown` | Its examples show when two names are one work, and which pull request counts | Add: "Two names in one project are the same work if they differ only in capital letters, or if they have the same pull request. If Claude has told two pull requests for a work, the later one counts." | says more, tested |
| `Work.TasksCounted` | It does not say what counts as a task | Add: "Only a tick box at the beginning of a line counts, and none in a code block." | says more, tested |
| `Work.OverviewDrawn` | The limit and the case without a picture are missing | Add: "It shows at most 12 works by name. If no work waits for the user or for Claude, there is no picture." | says more, tested |
| `Work.RestShown` | "Broken" says nothing to a reader, and the files on a server are missing | "If Graspmark cannot read the data of a work, or if the data comes from a newer Graspmark, ..." and add: "It never opens a file on a server in the network." | says more, tested |
| `Bridge.ProgressKept` | The last sentence can be read as if only the question stays, and not the work | "If a question of this work still waits for the user, the page goes on showing the work until the user has answered." | yes |

The head of `Work.feature` does not explain some words that its examples use. Low. Proposed lines:

- Stage: one line in which Claude tells where a work stands.
- Record and memory: what the bridge keeps of a work on the disk. The record holds the stage, the pull request and the file with the tasks. The memory holds the rounds.
- Done box: the last box of a question file. "Send" ticks it. While it is empty, the answers are not sent.
- Script: the older way, without the bridge, in which Claude asks in a question file.

Dropped, with the reason: "pull request", "Markdown", "status bar", "cursor" and the like are words that a user of VS Code and Git knows. That a file with the tasks on a server cannot be read stands in `Work.RestShown`. The gap between the numbers 12 and 15 came from the list that the reader got.

## Checked and fine

- Each example of the table in `spec.md` §5 has a scenario. The page side of "`done` while a question waits" comes from `Work.WaitingShown`; the example in `Bridge.feature` checks the file and `place`.
- `worksIn` stops at an unknown heading, and the checks with `toMatchObject` expect the exact number of works. So a second, unwanted entry is noticed.
- "the server is not asked" first expects that some path was asked for, so it cannot pass on an empty list.
- The times come from a false clock in the local time zone. "40 days" crosses the start of summer time and keeps 09:00.
- The Ctrl+Z example turns red only if both defences are gone. It is a second layer and an agreed example.
- "Windows line ends give the same line" cannot turn red if the line ends are not converted: `review.md` F6, left by the decision of the user.
- The assertions use Vitest's `expect`, and the new step phrases read as behaviour.

## Not checked

- `npm run test:all`, the probe and everything that opens VS Code. The examples with `@slow` were only read.
- `npm test` as a whole, and `npm run test:skill`.
- This review planted no fault for `Diagram.TextReadable`, the new rows of `View.MarksAtCursor` and the unit tests of the records and the looks. `review.md` tried faults for the first and the last, and only read the rows of `View.MarksAtCursor`.
- The fixed waits of F6 under load.
- macOS and Linux.
