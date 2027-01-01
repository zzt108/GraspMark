# DRY and SOLID analysis: the page "Work"

Phase 6, 2027-01-01. The analyst did not write the code. Analysed: the production code of `git diff main`, with the changes that are not committed yet (tasks 19 and 20), and the older code that it calls or repeats.

The names in this document:

- **DRY:** Don't Repeat Yourself. Each piece of knowledge has one place.
- **SOLID:** five principles: Single Responsibility (SRP), Open/Closed (OCP), Liskov Substitution (LSP), Interface Segregation (ISP) and Dependency Inversion (DIP).
- **YAGNI:** You Aren't Gonna Need It. An abstraction with one user is no goal.

## Summary and verdict

**Verdict: the structure is good, and nothing has to change before the merge.** There is no finding of high or medium severity. The parts have clear borders: the bridge writes, the host reads, and the texts, the picture and the timing are apart from VS Code. Nine findings are low. Most are one rule that stands in two places.

| Finding | Principle | Cost of the change | Recommendation |
| --- | --- | --- | --- |
| F1 The search for a work stands twice | DRY | about 10 lines | do it now |
| F2 Whose turn it is stands twice | DRY, OCP | about 10 lines | do it now |
| F3 Limits stand as a number and again in a text | DRY | 2 lines | do it now |
| F4 "Lies in this folder" stands twice | DRY | about 5 lines | do it now |
| F5 Memories and records are read by different rules | DRY, SRP | about 40 lines in the bridge | backlog |
| F6 `works.ts` has several duties | SRP | half of the file moves | backlog, with the next change there |
| F7 The line of `elsewhere` is written and read in two files | DRY | a new small file | leave |
| F8 Small helpers exist twice | DRY | a few lines each | leave, except one line |
| F9 Whether the colours were checked is decided outside of the check | DRY, SRP | small, but in fragile code | leave |

F1 to F4 fit into one task without a change that the user sees. The slow tests have to run before the pull request is ready anyway, so now is the cheapest moment.

## Findings

### F1 (low, fixed): The search for the question file of a work stands twice

- **Principle:** DRY.
- **Where:** `src/bridge/place.ts:174` to `:176`, and `src/bridge/progress.ts:62` to `:65`. Both take the running dialogues and search first by the pull request, then by the name. The comment in `progress.ts:53` says "in the order of `place`", so the repetition is known. `recordsOfWork` in `src/workRecord.ts:78` has the same order for records.
- **Cost today:** if the order or the comparison of names changes in `place`, somebody has to remember `progress`. Else `done` finds no question file where `place` finds one. Then it deletes the record, and the work stays on the page. `review.md` F2 and F3 came from the same kind of cause: the rule for "the same work" was applied a little differently in each place. Task 19 has repaired this for records, but not for dialogues.
- **Proposal:** one function in `src/bridge/dialogue.ts`, which already holds `isSameWork`. It gets the running dialogues, the names and the pull request, and gives the one that fits. `place` passes one name, `progress` passes several.
- **Benefit:** one place for the rule. **Risk:** very small, the examples of `Bridge.feature` cover both tools. `recordsOfWork` stays as it is: it gives a list and also sorts by time.

### F2 (low, fixed): Whose turn it is, is decided in two places

- **Principle:** DRY, and OCP: a new value needs changes in places that do not report it.
- **Where:** `src/works.ts:276` names the stands of the user (`paused`, `waiting`, `elsewhere`). `src/bridge/progress.ts:71` names those of Claude (`answered`, `written`, `read`). The type `Stand` in `src/bridge/dialogue.ts:113` says the same a third time, in its comments.
- **Cost today:** if `Stand` gets a new value, the compiler reports neither place. The page would show the work under "Claude's turn", and `progress` with `done` would not refuse it. But `spec.md` §3 wants exactly these two to agree: `done` is refused while the question file alone keeps the work under "Claude's turn".
- **Proposal:** a table `Record<Stand, 'user' | 'claude' | undefined>` beside `standOf`. Both places ask it. With a new value, the compiler asks for its entry.
- **Benefit:** the two cannot differ any more. **Risk:** very small, each row of the table in `spec.md` has an example.

### F3 (low, fixed): Limits stand as a number and again in a text

- **Principle:** DRY.
- **Where:**
  - 7 days: `STOPPED_DAYS` in `src/works.ts:16`, and the heading "No progress for more than 7 days" in `src/workPage.ts:9`.
  - 60 characters: `LONGEST_STAGE` in `src/bridge/progress.ts:15`, and the description for Claude in `src/bridge/server.ts:158`.
- **Cost today:** who changes the number leaves a wrong text. The first one is a wrong statement to the user. The second one makes Claude write stages that are refused.
- **Proposal:** export both numbers and put them into the texts. The user guide (`docs/user-guide.md:450`) keeps its own number, because it is prose.
- **Benefit:** small, but the change is two lines. **Risk:** none that the examples do not notice. `workPage.ts` imports only types from `works.ts` today. To keep it so, pass the number on or put it into a file without the disk.
- **Known kind:** the backlog has the same point for the text "did not finish in 10 seconds" of the diagrams.

### F4 (low, fixed): "This path lies in this folder" stands twice

- **Principle:** DRY.
- **Where:** `isIn` in `src/works.ts:105` to `:108`, and the last line of `holds` in `src/bridge/project.ts:46`. Both are new in this feature. Both compare with `keyOf` and add the separator only if the folder does not end with one.
- **Cost today:** the case of a drive such as `C:\` was solved twice. A repair for one place, for example for another form of a path, can miss the other one.
- **Proposal:** move `isIn` to `src/questionPlaces.ts`, beside `keyOf`, and use it in `holds`. It also accepts the folder itself, which does not matter there: `progress` asks only for files.
- **Benefit:** one rule. **Risk:** very small. `src/openLink.ts:133` looks similar but is another thing: it works on the relative path, for both systems.

### F5 (low, backlog): Memories and records are read by different rules

- **Principle:** DRY, and SRP for the check in the host.
- **Where:**
  - Reading the JSON text and its form: `parsed` and `dialogueIn` in `src/bridge/memory.ts:32` to `:47`, and `readRecord` in `src/workRecord.ts:51` to `:62`.
  - The result: `dialogueIn` throws for a newer form, `readRecord` returns `newer`. So `readDialogue` in `src/works.ts:89` has to turn the error back into a value.
  - The check of the fields: the one for a record stands beside its type (`src/workRecord.ts:39`). The one for a dialogue stands in the host (`src/works.ts:76`), far from its type in `src/bridge/dialogue.ts:35`. The bridge itself does not check the fields.
  - The last memory of each question file: `src/bridge/memory.ts:131` to `:148`, and `src/works.ts:213` to `:230`.
- **What differs already:** a record is newer only if its number is higher. A memory counts as newer with every other number, also a lower one. Today there is only form 1, so nothing goes wrong. If `FORM` becomes 2, an old memory would be called "newer", and the page would advise an update that does not help.
- **Cost today:** a new field of `Dialogue` needs a change in `works.ts`, and nothing reminds of it.
- **Proposal:** in this order, each step is useful alone: move `isDialogue` beside `Dialogue`; let a function `readDialogue` return `whole`, `newer` or `broken` like `readRecord`, and let only the bridge turn `newer` into a `Refusal`; use one function for the form in both.
- **Benefit:** the trap with a second form is gone. **Risk:** medium for its size, because `place`, `take`, `finish` and `wait` all read memories in this way.
- **Better later:** do it at the latest when one of the two forms gets the number 2. Leave the two loops for the last memory apart: the bridge waits for a half written file, and the page counts looks instead.

### F6 (low, backlog): `works.ts` has several duties

- **Principle:** SRP.
- **Where:** `src/works.ts`, 378 lines. It holds the types of the page (`:22` to `:65`), the check of a dialogue (`:76`), the sentences out of a question file (`:115` to `:136`), the reading of two folders (`:187` to `:243`), the decision which record belongs to which question file (`:245` to `:288`), and the loop with the pause (`:362`).
- **Cost today:** `worksOf` reads files and decides in the same loop. So the decision can be tested only with files on a disk. `review.md` F3 was a fault in this decision, and its repair (`:250` to `:258`, a set, a closure and a sorted copy) has made the loop harder to read.
- **Proposal:**
  1. Move the decision into a function without the disk. It gets the dialogues with their stands and the records of one project, and gives pairs. The reading stays in `WorksLook`.
  2. Move `keepLooking` to `src/workWatch.ts`, its only user in the product.
- **Benefit:** the most difficult rule of the page can be read and tested alone. **Cost:** about half of the file moves, and the unit tests of `keepLooking` change their import. **Risk:** medium: the order of the steps matters, for example a question file on a server also takes its record.
- **Better later:** the code works, and the examples cover it. Do it when the next rule comes into this loop, not for its own sake. A split into more files than these two would only spread the code.

### F7 (low, rejected): The line of `elsewhere` is written in one file and read in another

Rejected by the user: the gain is too small for the change.

- **Principle:** DRY: the form of the line is known twice.
- **Where:** written by `lineFor` in `src/bridge/elsewhere.ts:30` and `:41`, read by `taskInLine` in `src/works.ts:115`. The beginning `> ⏳` also stands in `src/bridge/dialogue.ts:15`, `src/works.ts:116` and, older, `src/bridge/place.ts:84`.
- **Cost today:** if the bridge escapes another sign, the page shows a backslash too much. But a test notices most of this: the example in `test/features/Work.feature:64` writes the line with the real bridge and reads it on the page.
- **Proposal:** put both functions side by side into a file without the disk.
- **Leaving it is better:** the comment of `taskInLine` names its writer, the example guards the pair, and the worst result is one wrong sign. If the line ever gets another form, move them then.

### F8 (low, rejected): Small helpers exist twice

Rejected by the user: the gain is too small for the change.

- **Principle:** DRY.
- **Where:**

| Helper | Places |
| --- | --- |
| Date and time as text | `timeOf` in `src/bridge/answers.ts:46`, `timeText` in `src/workPage.ts:32` |
| A pause as a promise | `pause` in `src/bridge/outside.ts:32`, again in `src/vsCodeWork.ts:118`, which already imports from that file. Older copies: `src/fileOnDisk.ts:27`, `src/vsCodeQuestions.ts:36`, `src/clipboard.ts:18` |
| `isText`, `isNumber` | `src/workRecord.ts:36`, `src/works.ts:72` |
| Removing the byte order mark and making plain line ends | `src/taskList.ts:36`. Older: `src/bridge/dialogue.ts:70`, `src/bridge/take.ts:29`, `src/questionRound.ts:75` |
| What counts as one line | `isOneLine` in `src/stateLine.ts:17`, used for the stage. `isLine` in `src/bridge/place.ts:142`, used for the name of the work, knows only two of these signs |

- **Cost today:** nearly none. These lines hardly ever change. The two texts with the time have different readers, Claude and the user, and can change for different reasons.
- **Proposal:** use `pause` in `src/vsCodeWork.ts` if somebody works there. Leave the rest. A file with mixed helpers would cost more than it saves.
- **Noticed on the way:** `src/works.ts:7` imports `hashOfPath` and does not use it. The lint rule for this is off. Remove it with the next change.

### F9 (low, rejected): Whether the colours were checked is decided outside of the check

Rejected by the user: the gain is too small for the change.

- **Principle:** DRY and SRP.
- **Where:** `readableDrawing` knows that it could not measure (`src/editor/readableDrawing.js:68`), but returns only the drawing. So `src/editor/diagramWorker.js:54` and `:61` measure the size again, on another element, to tell the page `isMeasured`.
- **Cost today:** two conditions have to agree. If `readableDrawing` gets another reason to give up because of the layout, the worker still says "measured", and the unreadable drawing stays. This is the fault of `review.md` F1 in a new form.
- **Proposal:** let `readableDrawing` return the drawing and whether it could measure.
- **Leaving it is better for now:** both conditions run one directly after the other in the same script, so they agree today. The change touches the closed frame and the tests that call `readableDrawing` directly. Do it if the check gets one more condition.
- **No finding:** `hasSize` in `src/editor/diagramFrame.js:32` looks the same, but it asks about the page and not about the frame. The worker can use nothing from outside of its function.

## Checked and fine

- **DIP:** `WorksLook`, `KnownFiles` and `WorkWatch` get the disk, the clock and the window from outside. Each of these has two real users: the product and the tests. Only `src/vsCodeWork.ts` knows VS Code.
- **ISP:** `WorkPlaces`, `LookDisk` and `WorkWindow` hold only what their user calls.
- **LSP:** `PageInMemory` refuses each writing with the error that VS Code expects, and says before that it can only be read. No other class takes the place of another one.
- **OCP:** `textOfQuestions` in `src/workPage.ts:39` has a case for each kind, and the compiler notices a missing one.
- **Two escapings:** `escaped` in `src/workPage.ts:16` and in `src/workPicture.ts:61` have the same name, but one is for Markdown and one for PlantUML. They share `onOneLine`, and that is all they have in common.
- **Two lists of the sections:** `TITLES` in `src/workPage.ts:6` and `SECTIONS` in `src/workPicture.ts:36` have another order, other texts and other data. The type makes sure of the names.
- **The colours in `src/workPicture.ts:10`** are a copy of `.doc/style.puml`. The page can include no file, and the style of our own documents can change for other reasons.
- **The two looks every 3 seconds,** in `src/vsCodeQuestions.ts:117` and `src/works.ts:362`, have the same pause and another purpose: one always runs and rings, the other one stops when nobody needs it. `Look` in `src/questionPlaces.ts` keeps only a time and a size, `KnownFiles` also the content and the misses. A common part would be two lines.
- **`recordsOfWork` and `allRecordsOfWork`:** two questions, "which one counts" and "which ones belong to it". The bridge and the page use the same two functions.
- **`progress` and `finish`** delete through the same `remove`. The answer "replaced" of `finish` has its own text, because only there the work can have ended.
- **The host imports from `src/bridge/`.** It did so before this feature. The imported parts are facts about a text and a form, so a third folder would only move them.
- **`WRITES` in `src/openDocument.ts:29`** is the only list of the messages that write.

## Not checked

- No build, no test and no lint ran: this is a reading task. The costs are estimates.
- The code of the tests, apart from a search for who uses a function.
- The older code of `src/editor/tables.js`, `src/editor/editor.js` and `src/bridge/`, apart from what this branch changes, calls or repeats.
- Whether the code is correct. That is `review.md`.
