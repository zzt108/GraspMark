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

### F1 (low, fixed): A short cover during the drawing still keeps an unreadable diagram

- **Where:** `src/editor/readableDrawing.js:68` and `src/editor/diagramFrame.js:100`.
- **Input:** a dark theme and a diagram with a light box. Another tab covers the view while the boxes are measured, and the view is shown again before the image is ready.
- **What happens:** `readableDrawing` gives the drawing back unchanged, and tells nobody. At the end the view has a size again, so `draw` accepts the result. The white text on the light box stays, because `Diagrams` keeps the result for the same source and theme.
- **Tried:** yes, in a page test on a copy. The text "Import" had the colour `#ffffff`; `#000000` is right. The test moved the end of the cover to the moment when the image is made. In real use this moment is very short.
- **Expected:** a drawing that could not be measured is drawn again.
- **Repair:** let the frame tell the page that it could not measure, and repeat in this case too. Or note each loss of the size during the drawing. Add an example with this order.
- **Also:** `todo.md` task 18 says "Bug class: made impossible by these examples". Examples can notice a fault, but not make it impossible. This finding shows a case that they miss.

### F2 (low, fixed): The end of a work by its name can leave a second record

- **Where:** `src/bridge/progress.ts:82` and `:91`, `src/bridge/finish.ts:85`, `src/bridge/works.ts:50`.
- **Input:** two records of one project have pull request 25, with the names "Guided tests" (newer) and "Test guide". Claude calls `progress` with `done` and only the name "Guided tests", or `finish` for a question file without a pull request.
- **What happens:** before the call, the page shows one work. The call deletes only the record with this name. Then "Test guide" appears under "Claude's turn".
- **Tried:** yes, with both tools. The two records were written by hand. In normal use they need two bridges that write at the same moment.
- **Expected:** the decision before task 5: the end deletes every record that fits, so that no older one comes back.
- **Repair:** in `remove`, use the pull request of the first record that fits if the call gives none. `take` in `src/works.ts:251` does this already. One shared function for both would keep them the same.

### F3 (low, fixed): Two question files can show the same record

- **Where:** `src/works.ts:251`. The comment in line 250 says "No other work gets them".
- **Input:** one record "Guided tests" with pull request 25. One question file belongs to "Guided tests" without a pull request, another one to "Test guide" with pull request 25.
- **What happens:** the page shows the stage and the pull request of the record under both works. `take` searches in all records, also in those that another question file has already got.
- **Tried:** yes, with files written by the bridge and one record written by hand.
- **Expected:** one record belongs to one work, as the comment says.
- **Repair:** let `take` leave out the records in `taken`, or correct the comment if this is wanted.

### F4 (low, fixed): With a round of another program, no tool can end the work

- **Where:** `src/bridge/progress.ts:72` (refusal), `src/bridge/finish.ts:75` (`replaced`), `src/bridge/place.ts:137`.
- **Input:** Claude has read the answers of a round. Then another program, or Claude without `place`, writes a round with another heading into the question file.
- **What happens:** `progress` with `done` names `finish`. `finish` answers "replaced" and names `place`. `place` names `hand_over`. `hand_over` refuses and names `place`. If the user has ticked the done box, `place` names `take`, and `take` names `place` again. The work stays under "Claude's turn" until 30 days have passed.
- **Tried:** yes, both with an empty and with a ticked done box.
- **Older part:** the circle between `place`, `hand_over`, `take` and `finish` was there before this branch. New is only that `progress` with `done` leads into it.
- **Expected:** at least one tool leads out.
- **Repair:** let the answer "replaced" of `finish` say what to do if the work has ended: ask the user, and delete or rename the question file. Then `progress` with `done` works. The older part fits into the backlog.

### F5 (low, fixed): Two bridges that write at once can lose a value

- **Where:** `src/bridge/progress.ts:77` to `:107`. The queue in `src/bridge/server.ts` works only inside one bridge.
- **Input:** two sessions call `progress` for the same work at the same moment, one with a stage and one with a pull request.
- **What happens:** both read the old record, and the later one writes it back without the value of the other. In a trial with 40 pairs of calls, 7 pairs lost a value. No call failed, no file was half written, and the page left out nothing.
- **Expected:** `spec.md` §3 says "What a call leaves out keeps its value". §4 says "the last call wins", but only for two sessions with the same name, and not that a value can get lost.
- **Repair:** one sentence in §4 is enough. The next call repairs the record. If it has to be safe, read the record again after the writing, and repeat if a value is missing.

### F6 (low, fixed): Some faults are noticed by no test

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

Re-review: the accepted part is done, the example for the pull request and the one for F1. By the decision of the user, these gaps stay: the line ends, the single escapes, and the check "PlantUML has asked for no file".

### F7 (low, fixed): Some texts are out of date or too strong

- `spec.md` §2 does not name `src/workWatch.ts`, `src/knownFiles.ts`, `src/questionPlaces.ts`, `src/messages.ts`, `src/editor/toolbar.js`, and the two files of task 18, `src/editor/diagramFrame.js` and `src/editor/readableDrawing.js`.
- `spec.md` §1: the sample of the page has no signs, no bar and no picture. §3 and the user's decision before task 14 say that they are there.
- `spec.md` §3 says that a name or a stage is cut at 40 characters in the picture. The name of the project is cut too (decision before task 15).
- `spec.md` §3 says "A record of a newer form is refused too". In fact `progress` refuses every call for a project that has one such record, also for another work (task 3, "Done").
- `spec.md` does not say what happens when `progress` with a stage comes after `finish`. It makes a new record, so the finished work is on the page again until `done` or for up to 30 days. Tried: `done` removes it. This is a sensible behaviour, because a work can begin again, but it needs a sentence.
- `manual-check.md` names only the package from commit `88f679a`. Step 5 was accepted "with the repair of task 18", so it used another package. The record should name it.

### F8 (low, fixed): `progress` with `done` can end a work while its own question file is not finished

- **Where:** `src/bridge/progress.ts:63` and `:64`, called from `checkEnd`. The repair of F2 gives it all names of the records (`:89`).
- **Input:** the two records of F2, "Guided tests" and "Test guide", both with pull request 25. Each work has a question file without a pull request. Claude has read the answers in the one of "Guided tests", and the one of "Test guide" waits for the user. Claude calls `progress` with `done` and the name "Guided tests".
- **What happens:** `questionsOf` looks at only one question file, here the one of "Test guide". It waits for the user, so the end is accepted. Both records are deleted, and "Guided tests" stays under "Claude's turn" without a stage. Before the repair, the call was refused and named `finish` with the right file.
- **Tried:** yes, with records written by hand. In normal use they need two bridges that write at the same moment.
- **Older part:** the same happens with only one record, without any file written by hand, if the question file of "Test guide" has pull request 25. This was so before the repair too (tried with both versions).
- **Expected:** the comment of `checkEnd`: while the question file shows a turn of Claude, only `finish` can end the work.
- **Repair:** let `checkEnd` look at every running question file that fits by the pull request or a name, and refuse if one of them shows a turn of Claude. Add one example.

### F9 (low, fixed): A record can go to the work with its name, and not to the one with its pull request

- **Where:** `src/works.ts:252` to `:261`. The repair of F3 brought this.
- **Input:** the question file of "Other" has pull request 26, and the one of "Guided tests" has 25. Claude has told a stage for "Guided tests" with pull request 26, and one for "Test guide" with pull request 25.
- **What happens:** both question files have the pull request of some record, so the order of the memories decides. If "Guided tests" comes first, it takes the record with 25, and also the one with 26, because of the name. "Other" shows no stage. Before the repair it showed the stage of the record with 26.
- **Tried:** yes, only with the tools `place`, `hand_over` and `progress`. One of the two orders goes wrong. The input is odd: a name and the pull requests are crossed.
- **Expected:** `spec.md` §3: "if two question files fit, the one with its pull request gets it".
- **Repair:** before a work takes a record only by the name, leave out the records whose pull request belongs to another running question file. Add one example.

### F10 (low, fixed): The end of one work can delete the record that the page shows under another one

- **Where:** `src/bridge/works.ts:53`, called from `src/bridge/finish.ts` and `src/bridge/progress.ts`.
- **Input:** the two records of F2, both with pull request 25. The question file of "Guided tests" has no pull request, and its answers are read. The one of "Test guide" has pull request 25 and waits for the user. Claude calls `finish` for "Guided tests".
- **What happens:** the page has shown the stage only under "Test guide". After the call both records are gone, and "Test guide" shows no stage, although it goes on. Before the repair, its own record stayed.
- **Tried:** yes, with records written by hand.
- **Older part:** with only one record, "Guided tests" with pull request 25, the end by this name deletes it too, and the page has shown it under "Test guide". This was so before the repair (tried with `progress` and `done`, with both versions).
- **Expected:** the page and the end agree on which work a record belongs to.
- **Repair:** one sentence in `spec.md` §4 is enough: works with the same pull request count as one work, so the end of one deletes the record of both, and Claude can tell the stage again. Nothing else is lost.

### F11 (low, fixed): No test notices the part of the repair of F2 in `progress.ts`

- **Where:** `src/bridge/progress.ts:88` to `:92`, and the first new example in `test/features/Bridge.feature`.
- **Input:** `src/bridge/progress.ts` as it was before the repair, with the rest of the repair.
- **What happens:** all tests of the bridge stay green. But then the answer of `done` names "Test guide" under "Other works that are recorded for this project", although its record was just deleted. The names for `checkEnd` are not tested either, see F8.
- **Tried:** yes, with all tests of `Bridge.feature` and `bridge*.test.ts`. The code itself is right: with the repair, the answer names only the works that are left.
- **Repair:** let the example "The work has ended, and a second record has its pull request" also check that the answer names no other work.

### F12 (low, fixed): `progress` with `done` can be refused because of a question file of another work

- **Where:** `src/bridge/progress.ts:60`, with the names from `:84`. The repair of F8 brought this.
- **Input:** Claude has told a stage for "Guided tests" with pull request 26. Then the question file of "Guided tests" gets pull request 25, and Claude has read its answers. The question file of "Other" has pull request 26 and waits for the user. Claude calls `progress` with `done`, the name "Other" and pull request 26.
- **What happens:** the page shows two works, and the stage stands under "Other". But the end of "Other" is refused, and the answer names the question file of "Guided tests": "Call "finish" with this file instead: it ends the work". If Claude does this, it ends the wrong work, and the closing page replaces the text of its question file. The name "Guided tests" comes from the record with pull request 26.
- **Tried:** yes, only with the tools `place`, `hand_over`, `take` and `progress`, up to the refusal. Before the repair of F8 the same call was accepted. The input is as odd as the one of F9: a name and the pull requests are crossed.
- **Expected:** the page and the end agree on which question files belong to a work. F9 was repaired only for the page.
- **Repair:** in `checkEnd`, leave out a question file that fits only by a name of a record and has another pull request than the work. Add one example. Or describe it in `spec.md` §4, as for F10.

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

## Re-review

2027-01-01, by a reviewer who did not write the code. Reviewed: the repairs of tasks 19 and 20, `git diff 888ce2b b71c5bb`, and the code that calls them.

**Result:** F1 to F7 are fixed. There are four new findings, F8 to F11, all low. F8, F9 and F10 are rare: two works share a pull request, or their names and pull requests are crossed. In each of them the page shows a wrong or missing stage, or a work that stays too long. No document and no answer of the user gets lost.

| Check | Result |
| --- | --- |
| `npm run lint` | no errors |
| `npm --prefix test run typecheck` | no errors |
| `npm run check:page` | no errors |
| `npm test` | 8,863 passed, 748 skipped, no known failures |
| `dwf lint` | no problem found |

The checks ran shortly before the commit. The code and the tests in the commit are the same, compared byte by byte.

**Do the new examples turn red?** Each part was taken out in a copy outside of the repository. Without a fault, the tests were green there.

| Finding | Taken out | Result |
| --- | --- | --- |
| F1 | the old `diagramFrame.js`; the frame always says "measured" | red, 1 example each |
| F2 | the old `src/bridge/works.ts` | red, 2 examples |
| F2 | the old `src/bridge/progress.ts` | **green**, see F11 |
| F3 | the old `src/works.ts`; only the order by pull request | red, 2 examples and 1 example |
| F4 | the old answer of `finish` | red, 1 example |
| F6 | the pull request of the record always counts | red, 2 examples |

**Checked and fine:**

- **Drawing again:** a normal diagram is drawn once. If the frame always says "not measured", or leaves the word out as a hostile frame could, the diagram is drawn 4 times and then shown. An error and a drawing that takes too long are not repeated for this reason. So a hostile frame can hold up the next diagram for at most about 40 seconds.
- **The way out of F4:** the example goes the whole way: `finish` says "replaced", the user deletes the file, `progress` with `done` deletes the record. The entry in the backlog describes the rest.
- **`others`:** after the end, the answer names only works that still have a record.
- **The order on the page** comes from the last sorting, by the opened folder and the last activity. The repair does not change it. Only works with exactly the same time can change places.
- **Silent question files** take no record, as before, and still count as an activity.
- **Files on a server:** a question file there takes its record, as before, and no path of a server was asked for.
- **The end with a pull request that no record has:** if both records of F2 have 25 and Claude says `done` with 30, "Test guide" stays. This was so before. `progress` without `done` acts in the same way.
- **The texts:** the changed sentences of `spec.md` fit to the code, except for the one in F9. The sample of the page has the right signs, and 4 of 11 tasks give 3 green squares.

**Bug class in task 19:** the wording "noticed by the new example" is right for F1, and it corrects task 18. The task says nothing about F2 and F3. There it could say: one function decides which records belong to a work, and the new examples notice a caller that does not use it, except for the gap in F11.

**Not checked:**

- `npm run test:all`, `npm run test:skill` and everything that opens VS Code. The cover by another tab was tried only in Chromium, by taking the page out of the layout.
- The sentence in `manual-check.md` about the test results before the second package. The reviewer cannot see this run.
- macOS and Linux, and two real bridge programs at once.

## Second re-review

2027-01-01, by a reviewer who did not write the code. Reviewed: tasks 21 to 24, only commit `d055638` and the code that calls what it changed.

**Verdict:** the repairs work, and nothing of high or medium severity is left. All findings in question are fixed, except F10 here. Three new findings are low: F12 here, and F9 and F10 in `test-quality.md`.

| File | Fixed | Open |
| --- | --- | --- |
| `review.md` | F8, F9, F11 | F10, F12 (new) |
| `test-quality.md` | F1, F2, F3, F4, F5, F7 | F9, F10 (both new) |
| `dry-solid.md` | F1, F2, F3, F4 | none |

**Why F10 stays open:** the new point in `spec.md` §4 says that the other work only loses its stage and "Nothing else is lost". But the record also holds the file with the tasks. Tried: before the end the page showed "1 of 2" and the next task under the other work, after the end it showed neither. Claude can tell the file again, so a corrected sentence is enough.

| Check | Result |
| --- | --- |
| `npm test` | 8,889 passed, 751 skipped, no known failures |
| `npm run lint`, the type check of the tests, `npm run check:page` | no errors |
| The rules in `spec.md` §5 and in the feature files | the same text, all 14 |

**Do the new examples turn red?** Each fault was planted alone, in a copy outside of the repository. The tests of the bridge and of the page "Work" ran against it. Without a fault, they were green there.

| Fault | Result |
| --- | --- |
| `checkEnd` looks only at the first question file | red |
| a name also gets a record whose pull request belongs to another question file | red |
| the answer of `done` names a record that was just deleted | red |
| `answered` or `written` is no turn of Claude; `elsewhere` is one | red, 3 of 3 |
| the button "Bold" is not grey | red |
| the host refuses only a changed text | red |
| no escaping and no "one line" in the picture | red, also at the check for an asked file |
| `liesIn` forgets the separator | red |
| `dialoguesOfWork` ignores the pull request | red |
| `dialoguesOfWork` does not put the pull request first | **green**, see F10 in `test-quality.md` |

**Checked and fine:**

- **`worksOf`:** the old and the new version made the page out of 260 random mixes of question files and records, all written by the tools. 5 pages differ. In each of them the old version showed a question file without the stage of its own pull request, and the new one shows it. No stage stood under two works.
- **Files on a server** still take their record and are not read. Question files that say nothing about the work still take none.
- **`place`:** the old search and `dialoguesOfWork` gave the same dialogue in 20,000 random lists.
- **`checkEnd`** does not ask `lookAt` any more whether a dialogue is over. This changes nothing, because `standOf` gives such a dialogue no turn of Claude.
- **`liesIn`** also accepts the folder itself. This does not matter for `holds`, because `progress` asks first whether the path is a file.
- **The note about the bug class in task 22** is right for question files. For records it says a little too much: the page also leaves out records whose pull request belongs to another question file, and the end of a work does not (F10).

**Not checked:**

- `npm run test:all`, `npm run test:skill` and everything that opens VS Code. So the slow example for F1 of `test-quality.md` was only read. It writes a question file that the bridge does not know, and expects it on the page, also after a restart.
- In F12, the call of `finish` with the wrong file was not made. Its effect follows from the code.
- macOS and Linux.

## Third re-review

2027-01-01, by the same reviewer as the second one. Reviewed: only the changes since `d055638` (task 25), before their commit.

**Verdict:** F10 and F12 here, and F9 and F10 in `test-quality.md`, are fixed. There is no new finding.

- **F12:** the end of "Other" is accepted now. The refusals for F8 stay. In 200 random mixes of question files and records, Claude ended one work of the page with its name and its pull request there. In 199, the answer agreed with the page: refused with the file of this work if it was Claude's turn there, else accepted. No end was accepted while the page showed a turn of Claude for this work.
- **The one that differs** is no finding. Claude told pull request 1 for "C", and the question file of "A" has the same pull request. So the end of "C" is refused because of the file of "A". By `spec.md` §4 the two count as one work. The same happens if Claude leaves out the pull request in the input of F12 and ends "Guided tests".
- **The sentences** in `spec.md` §4 and in `Bridge.ProgressKept` are right now. The text of the rule is the same in `Bridge.feature`, `spec.md` and the overview.
- **F10 of `test-quality.md`:** without the sorting, the new unit test is red in one of its two orders.
- **`moveToNewGroup`** hides no fault of a link: it only prepares the window, before the click that is tested, and it still expects exactly two groups. It would hide that a view which is just opening swallows a key. No rule speaks about this, and the cause is not proven.

**Tests:** `npm test -- -t "ProgressKept|PlaceKept|question files of a work"`: 236 passed. Not run: the other tests and everything that opens VS Code.
