# QA review: the page "Work"

Phase 4, 2027-01-01. The reviewer did not write the code. Reviewed: `git diff main...HEAD` up to commit `c459dd1`, which holds the repair of task 18.

## Summary and verdict

**Verdict: ready for the next phase, after the slow tests have run.** There is no finding of high or medium severity. The page does what `spec.md` and the decisions in `todo.md` say. Seven findings are low. Four of them are rare orders of events, one is about a circle of answers that is mostly older than this branch, one is about tests, and one is about texts that are out of date.

| Check | Result |
| --- | --- |
| `npm run lint` | no errors |
| `npm --prefix test run typecheck` | no errors |
| `npm run check:page` | no errors |
| `npm test` | 8,828 passed, 748 skipped, no known failures |
| `npm run test:skill` | 546 passed |
| `npm run test:all` | not run by the reviewer. It last ran for commit `88f679a`, before the documents and task 18 |

The first three checks and `npm test` ran while task 18 was not committed yet. The commit holds the same code.

## The design as built

The page and its sources. Deviations from the spec are in the notes.

```plantuml
@startuml
!include ../style.puml
left to right direction
rectangle "Claude" as Claude
rectangle "Bridge\nprogress, finish" as Bridge
folder "~~/.graspmark/works\none record for each work" as Records
folder "~~/.graspmark/rounds\nmemories" as Memories
file "Question files,\nfiles with tasks" as Files
rectangle "Look every 3 seconds\nworks.ts, knownFiles.ts" as Look
rectangle "Markdown and picture\nworkPage.ts, workPicture.ts" as Writer
rectangle "Work.md in memory,\nstatus bar" as Page
Claude --> Bridge
Bridge --> Records : writes, deletes
Bridge --> Memories : writes
Records --> Look : only read
Memories --> Look : only read
Files --> Look : only read
Look --> Writer
Writer --> Page
note bottom of Bridge : F2: the end by name can leave a record\nF5: two bridges can lose a value
note bottom of Look : F3: two question files can show one record
@enduml
```

How a diagram is drawn since task 18:

```plantuml
@startuml
!include ../style.puml
start
repeat
  :Wait until the view is in the layout;
  :PlantUML draws;
  :Measure the boxes behind the texts;
  note right: F1: a cover only during this step\nis not noticed
  :Make the image;
repeat while (Drawn, and the view is covered now?) is (yes) not (no)
:Keep the drawing and show it;
stop
@enduml
```

## Spec compliance

| Part of the spec | Result |
| --- | --- |
| §1 A Markdown page for all projects, no buttons, no history, no request to GitHub | met |
| §3 Three sources, the host only reads | met |
| §3 The tool `progress`: inputs, refusals, kept values, names of the other works | met |
| §3 Which section: the 8 rows, the first one that fits | met |
| §3 One function finds the record for `progress`, `finish` and the page | met |
| §3 The end of a work deletes all its records | met, except F2 |
| §3 Last activity, 7 and 30 days, the year 1990 | met |
| §3 Counting the tasks | met |
| §3 The page can only be read; links, search and copying work | met |
| §3 The picture and the signs | met |
| §3 The look every 3 seconds, and the status bar | met |
| §4 Newer, broken and half-written files, paths to a server | met |
| §4 Privacy: no text in a log, no request | met. `docs/user-guide.md` names the same fields as the record holds |
| §2 Affected files | out of date, see F7 |
| `todo.md` task 18 | met, except F1 |

## Findings

### F1 (low, open): A short cover during the drawing still keeps an unreadable diagram

- **Where:** `src/editor/readableDrawing.js:68` and `src/editor/diagramFrame.js:100`.
- **Input:** a dark theme and a diagram with a light box. Another tab covers the view while the boxes are measured, and the view is shown again before the image is ready.
- **What happens:** `readableDrawing` gives the drawing back unchanged, and tells nobody. At the end the view has a size again, so `draw` accepts the result. The white text on the light box stays, because `Diagrams` keeps the result for the same source and theme.
- **Tried:** yes, in a page test on a copy. The text "Import" had the colour `#ffffff`; `#000000` is right. The test moved the end of the cover to the moment when the image is made. In real use this moment is very short.
- **Expected:** a drawing that could not be measured is drawn again.
- **Repair:** let the frame tell the page that it could not measure, and repeat in this case too. Or note each loss of the size during the drawing. Add an example with this order.
- **Also:** `todo.md` task 18 says "Bug class: made impossible by these examples". Examples can notice a fault, but not make it impossible. This finding shows a case that they miss.

### F2 (low, open): The end of a work by its name can leave a second record

- **Where:** `src/bridge/progress.ts:82` and `:91`, `src/bridge/finish.ts:85`, `src/bridge/works.ts:50`.
- **Input:** two records of one project have pull request 25, with the names "Guided tests" (newer) and "Test guide". Claude calls `progress` with `done` and only the name "Guided tests", or `finish` for a question file without a pull request.
- **What happens:** before the call, the page shows one work. The call deletes only the record with this name. Then "Test guide" appears under "Claude's turn".
- **Tried:** yes, with both tools. The two records were written by hand. In normal use they need two bridges that write at the same moment.
- **Expected:** the decision before task 5: the end deletes every record that fits, so that no older one comes back.
- **Repair:** in `remove`, use the pull request of the first record that fits if the call gives none. `take` in `src/works.ts:251` does this already. One shared function for both would keep them the same.

### F3 (low, open): Two question files can show the same record

- **Where:** `src/works.ts:251`. The comment in line 250 says "No other work gets them".
- **Input:** one record "Guided tests" with pull request 25. One question file belongs to "Guided tests" without a pull request, another one to "Test guide" with pull request 25.
- **What happens:** the page shows the stage and the pull request of the record under both works. `take` searches in all records, also in those that another question file has already got.
- **Tried:** yes, with files written by the bridge and one record written by hand.
- **Expected:** one record belongs to one work, as the comment says.
- **Repair:** let `take` leave out the records in `taken`, or correct the comment if this is wanted.

### F4 (low, open): With a round of another program, no tool can end the work

- **Where:** `src/bridge/progress.ts:72` (refusal), `src/bridge/finish.ts:75` (`replaced`), `src/bridge/place.ts:137`.
- **Input:** Claude has read the answers of a round. Then another program, or Claude without `place`, writes a round with another heading into the question file.
- **What happens:** `progress` with `done` names `finish`. `finish` answers "replaced" and names `place`. `place` names `hand_over`. `hand_over` refuses and names `place`. If the user has ticked the done box, `place` names `take`, and `take` names `place` again. The work stays under "Claude's turn" until 30 days have passed.
- **Tried:** yes, both with an empty and with a ticked done box.
- **Older part:** the circle between `place`, `hand_over`, `take` and `finish` was there before this branch. New is only that `progress` with `done` leads into it.
- **Expected:** at least one tool leads out.
- **Repair:** let the answer "replaced" of `finish` say what to do if the work has ended: ask the user, and delete or rename the question file. Then `progress` with `done` works. The older part fits into the backlog.

### F5 (low, open): Two bridges that write at once can lose a value

- **Where:** `src/bridge/progress.ts:77` to `:107`. The queue in `src/bridge/server.ts` works only inside one bridge.
- **Input:** two sessions call `progress` for the same work at the same moment, one with a stage and one with a pull request.
- **What happens:** both read the old record, and the later one writes it back without the value of the other. In a trial with 40 pairs of calls, 7 pairs lost a value. No call failed, no file was half written, and the page left out nothing.
- **Expected:** `spec.md` §3 says "What a call leaves out keeps its value". §4 says "the last call wins", but only for two sessions with the same name, and not that a value can get lost.
- **Repair:** one sentence in §4 is enough. The next call repairs the record. If it has to be safe, read the record again after the writing, and repeat if a value is missing.

### F6 (low, open): Some faults are noticed by no test

The reviewer planted faults in a copy and ran the tests of this feature. These stayed unseen:

| Fault | Place | Judgement |
| --- | --- | --- |
| The pull request of the record counts always, also if the question file got another one later | `src/works.ts:303` | a real gap: a rule of `spec.md` §3. The examples in `test/features/Work.feature:217` have only the order "first the question file, then the record" |
| A diagram is covered only while it is measured | `src/editor/readableDrawing.js:68` | a real gap, see F1 |
| The Windows line ends are not converted | `src/taskList.ts:36` | nearly harmless. In 20,000 random texts only 11 gave another result. The one that the reviewer looked at began with `---` and held a code block |
| `<`, `&`, `^` or the sign for a table is not escaped, one at a time | `src/workPage.ts:17` | harmless in the formatted view: the examples hold such texts, and it shows them letter by letter also without the backslash. Other Markdown viewers can differ |

- **The check "PlantUML has asked for no file"** (`test/features/steps/Work.steps.ts:440`) could not be made red. Without any escaping in `src/workPicture.ts`, a stage `!include secret.puml` still asked for no file, because the text never stands at the beginning of a line of the source. So this check proves nothing. The picture is safe all the same, because of this place and because of the escaping.
- **Two bridges that write at once** have no test, see F5.
- **Repair:** one more example for the pull request (an hour later Claude asks with another one), and one for F1. One unit test for the line ends is cheap. Leave the rest.

### F7 (low, open): Some texts are out of date or too strong

- `spec.md` §2 does not name `src/workWatch.ts`, `src/knownFiles.ts`, `src/questionPlaces.ts`, `src/messages.ts`, `src/editor/toolbar.js`, and the two files of task 18, `src/editor/diagramFrame.js` and `src/editor/readableDrawing.js`.
- `spec.md` §1: the sample of the page has no signs, no bar and no picture. §3 and the user's decision before task 14 say that they are there.
- `spec.md` §3 says that a name or a stage is cut at 40 characters in the picture. The name of the project is cut too (decision before task 15).
- `spec.md` §3 says "A record of a newer form is refused too". In fact `progress` refuses every call for a project that has one such record, also for another work (task 3, "Done").
- `spec.md` does not say what happens when `progress` with a stage comes after `finish`. It makes a new record, so the finished work is on the page again until `done` or for up to 30 days. Tried: `done` removes it. This is a sensible behaviour, because a work can begin again, but it needs a sentence.
- `manual-check.md` names only the package from commit `88f679a`. Step 5 was accepted "with the repair of task 18", so it used another package. The record should name it.

## Do the new tests turn red?

Yes. The reviewer planted the faults in a copy outside of the repository and ran the tests against them. Without a fault, all tests were green there.

| Task | Faults tried | Result |
| --- | --- | --- |
| 3 | a second name makes a second record; a broken record is taken for a newer one | red |
| 4 | a call with only a pull request deletes the stage; a file outside of the project is accepted | red |
| 5 | `progress` and `finish` run at the same time; `done` is never refused; `finish` keeps the record; `remove` looks only at the name | red |
| 6 | a task in a code block counts; the done box counts | red |
| 6 | the Windows line ends are not converted | **green**, see F6 |
| 7 | a name is not escaped; a waiting round is Claude's turn | red |
| 8 | the year 1990 counts; the record of an old bridge counts; 9 days in place of 7; the time of "Send" does not count | red |
| 8 | the pull request of the record always counts | **green**, see F6 |
| 9 | the small file of `wait` counts; a server is asked | red |
| 10 | a failed look is the last one; each look reads all files | red |
| 11 | the host lets a change in; the page is not "only read"; a link with `#` goes to no place | red |
| 12 | no text in the status bar until a restart; the watching goes on after its end | red |
| 14 | the bar is rounded up | red |
| 15 | a name is not escaped in the picture; signs that PlantUML cannot draw stay | red |
| 18 | the repair is taken out; only the waiting is taken out; only the check after the drawing is taken out | red: 3, 2 and 1 examples |

**Only read, not tried:** tasks 1, 2, 13 and 16, and all examples with `@slow`.

**Bug class of task 18:** the check exists and fails without the repair. It does not cover the order of F1.

## Checked and fine

- **Looks:** two looks never run at once. A failed look is not the last one. The end of the watching stops the timer.
- **Files:** a file that is missing, empty or half written for one look changes nothing. The time is read before the text, so a change in between is read in the next look.
- **Records:** each write goes to a temporary file first, then a rename. If `finish` cannot delete the record, the next call does it. A record of an older bridge stays hidden after the end.
- **Servers:** no path that begins with `//` or `\\` is asked for, neither in a record, in a memory nor in the list of VS Code.
- **Foreign names:** 17 more names were tried in the picture with the real engine, such as `* list`, `== title ==`, `---- x`, `1. one`, Hindi, Hebrew and Arabic. All were shown letter by letter.
- **Only read:** the host refuses all five messages that would write. No other message of the page writes.
- **Task 18:** the waiting cannot hang while the view is in the layout, because a new observer reports at once. It ends its observer at the first size. Each further drawing needs a new cover, so nothing is drawn again and again. An error ends the loop. While the view is covered, the frame is released as before.
- **Backticks in the link of a task:** the name is shown letter by letter, as `spec.md` says. This is no finding.
- **English:** the texts of the page, the setting, the command and the user guide are clear and use the same words.

## Guided manual check

It ran on 2027-01-01, see `manual-check.md`. The user accepted steps 2 to 5. Step 5, the light and the dark theme, was accepted in a second round with the repair of task 18. The reviewer has read only the record, and has not looked at the page in VS Code.

## Not checked

- `npm run test:all` and everything that opens VS Code: the page after a restart, the status bar and the click on it. Their code and tests were only read.
- macOS and Linux.
- Two real bridge programs at once. The trial for F5 used two calls in one program without the queue.
- The wording of the rules, and whether tests are unnecessary. That is Phase 5.

## Recommended follow-ups

1. Before the pull request is ready for review: `npm run test:all`. Nothing slow has run since task 18.
2. F1, F2 and F3: small repairs, each with one example. They fit together into one task.
3. F6: the missing examples. They are cheap.
4. F5 and F7: correct the texts.
5. F4: one sentence in the answer now, and the older circle into the backlog.
6. In the other repository: the line in the `dev-workflow` skill that names `progress`.
