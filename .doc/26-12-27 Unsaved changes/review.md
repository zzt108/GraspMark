# QA review: joining unsaved changes with the file on disk

Reviewed on 2026-12-27: branch `milestone-1d` at `ce337b2` against `origin/main`. The reviewer did not write the code. Trials with changed code ran on copies outside the repository.

## Summary and verdict

**Approve with changes.** The feature does what `spec.md` describes. All tests are green, and all agreed examples are in the feature files. The core is sound: the join, the empty done box, the old date, and text that comes back after VS Code has saved over it.

There are no critical or high findings. Five are medium. Findings 1 to 4 are gaps in the order of events, each with a small repair. I recommend to repair them before the PR is ready for review. Finding 2 can lose the text of the other program without a message, which this feature exists to prevent.

| Severity | Findings |
| --- | --- |
| Critical | none |
| High | none |
| Medium | 1, 2, 3, 4, 5 |
| Low | 6, 7, 8, 9, 10, 11 |

## Spec compliance

| Rule or section | Met | Evidence |
| --- | --- | --- |
| `File.UnsavedJoined` | yes, except findings 1 and 4 | 10 examples with the agreed values, green, 1 of them in VS Code |
| `File.SaveKeepsNewerText` | yes, except finding 2 | 11 examples, green, 5 of them in VS Code |
| `File.MergeOffered` | yes | 10 examples (the spec has 8 rows, two are split), green |
| `Send.UnreadNotSent` | yes | 14 examples, green |
| `Send.UnsavedExplained` | yes | 4 examples, green; the examples about newer text are gone, as agreed |
| `Send.BarShown` | yes | 20 examples, green, with the new one |
| §3, order of the handler | yes | `src/fileSync.ts:221-238` |
| §3, handler ends within 1 second and never throws | yes | `src/fileSync.ts:197-218`; without the limit 7 tests turn red |
| §3, after the limit the handler "does nothing more" | **no** | finding 6 |
| §4, undo to the last saved text is joined again | **not after a refused save** | finding 2 |
| §4, the date is restored "at once if ... the extension stops" | **no** | finding 3 |
| §4, encodings | yes | tried in VS Code: UTF-8 with BOM, a BOM that the other program adds, UTF-16 LE |
| §4, line endings, special characters in the name | yes | tried in VS Code: CRLF, file name `a [b] {c}, d.md` |
| §4, no text in a log | yes | read: the logs in `src/` hold fixed texts only |
| §5, random orders and unit tests | yes, with gaps | findings 5 and 8 |
| Decisions in `todo.md` | yes | no behaviour found that contradicts one |

One difference is named in `todo.md` and is fine: in the example with the ticked `A`, the lines stand in the order `- [ ] A`, `- [ ] B`, `- [x] A`.

## Findings

### 1. [Medium] Two handlers that overlap stop the joining for good, and "Send" can hang

**Where:** `src/fileSync.ts:116-120`. `writingStarts` replaces `this.writing` and does not end the old one. Whoever waits at `src/fileSync.ts:143` or `:255` for the old one waits for ever.

**When:** the handler of one save still runs when the next save begins. VS Code gives up after 1.75 seconds for the handlers of all extensions together, so a slow handler of another extension is enough.

**Order of events, seen in VS Code 1.151.1:**

1. Another extension uses 1.2 seconds of the first save. The other program has just emptied the file, so our handler needs its whole time.
2. VS Code gives up after 1.75 seconds ("Aborted onWillSaveTextDocument-event after 1750ms"). The next save begins while our first handler still runs.
3. The other program writes new text. It does not appear, also not after 17 seconds.

`isFollowing` stays true, so no event of the watcher is followed until the view is opened again. Text that VS Code has saved over does not come back either, because `bringLostBack` runs in the same loop.

In 2 of 840000 random orders (seeds 2111134 and 4095252), "Send" waited for the same reason, and the bar said "Sending" for ever.

**Repair:** call `this.writingEnds()` at the start of `writingStarts`. Tried on a copy: the new text appears in VS Code, both random orders are green, and so are `fileSync.test.ts`, `fileJoin.test.ts` and the 5000 standard orders. The missing test: a second `beforeSave` while the first still runs, then a write by the other program.

### 2. [Medium] Undo within 10 seconds of a refused save can lose the text of the other program

**Where:** `src/fileJoin.ts:105`. `markChanged` ignores that the mark went away while `isSaving` holds. After a refused save, `isSaving` holds for 10 seconds (`src/fileJoin.ts:30`, `:75-77`), because nothing resets `saveBegan`.

**Order of events, tried with the stand-in:**

1. The user changes `one` to `onex`. The other program changes `three` to `new three`. Both are joined.
2. Ctrl+S is refused, for example because another program holds the file.
3. Within 10 seconds the user undoes everything in the plain-text editor, back to the last saved text. `new three` is gone from the document, and the mark goes away.
4. `spec.md` §4 says: "the file is compared again and joined again". It is not: the common text is still that of the file, so the comparison says "same".
5. The user types and saves. The file has `three`. `new three` is lost without a message.

Without the refused save, step 4 works. **Repair:** let `saveRefused` tell `FileJoin` that no save runs, or let the mark count when the text is the one that VS Code loaded or saved last. I did not try a repair.

### 3. [Medium] The old date stays on the file when VS Code closes

**Where:** `src/extension.ts` has no `deactivate`, and `src/markdownEditor.ts:151` registers nothing that calls `FileSync.close`. `spec.md` §4 promises the real date "at once if ... the extension stops".

**Seen in VS Code:** another program holds the file open for reading only. The save is refused after the old date was set, and VS Code closes within 5 seconds. The file keeps the date 1 January 1990. When VS Code stays open, the date comes back, as described. The user guide names only the 5 seconds (`docs/user-guide.md:242`).

**Repair:** return a promise from `deactivate` that restores the dates of all open documents.

### 4. [Medium] One failed reading ends the search for new text

**Where:** `src/fileSync.ts:149-153`. An error leaves the loop. There is no second try, and an event that came during the reading is forgotten, although `followAgain` is set.

**Order of events, tried with the stand-in:** the user has unsaved changes, and the other program writes. The first reading fails, for example with `EBUSY`, because the program still holds the file. A second event of the watcher comes during that reading. 60 seconds later the new text is still not in the view. The next event, "Send" or a save finds it, so no text is lost.

**Repair:** after an error, go on while `followAgain` is set, and try again a few times with a pause. The tests let steps fail only in the handler, not in the watcher's loop.

### 5. [Medium] Five guards have no test

I put 26 faults into copies of the code, one at a time, and ran the unit tests with the random orders. The faults that stayed green there also ran with the page tests of `File` and `Send`, except two catches of the same error in the handler: they cover each other, and without both, 4 tests turn red. Six faults stayed green everywhere: the five guards below and the one named after the table. I did not run the slow tests with them.

| Guard | Without it |
| --- | --- |
| `src/openDocument.ts:118`, "Send" does not save what was typed since | a letter can go out that nobody sent |
| `src/openDocument.ts:117`, a save of ours waits for a running handler | VS Code answers "not saved", and the bar names a refusal without a message |
| `src/fileSync.ts:213`, the date is restored before VS Code saves after a failed handler | VS Code can overwrite newer text that it would have refused |
| `src/fileSync.ts:255`, readings wait for a running save | a text from before the save can be joined |
| `src/fileSync.ts:160`, a second look when VS Code has not loaded the file | the new text does not appear |

The first one is a step back. On `origin/main` the same fault turned a unit test red ("does not save what was typed during the reading, for "Send"") and 32 of 5000 random orders. The test is gone. `todo.md` task 4 says that the check before a save is now in `fileSync.test.ts` and in the random orders, but neither catches this fault, also not with 40000 orders.

`DocumentSync.changeText` (`src/documentSync.ts:68-73`) also has no test of its own: without the queue all fast tests stay green. `todo.md` task 5 names `test/support/documentSync.test.ts`, which the branch does not change.

### 6. [Low] The old date can be set after the handler has given up

**Where:** `src/fileOnDisk.ts:78-86`, `src/fileSync.ts:230-231`. If `setTime` is still on its way when the 900 ms are over, `restoreTime` forgets the real date, sees that the file still has it, and does nothing. Then the old date arrives. If VS Code refuses the save, it stays for good. The same can happen when the view closes at that moment.

Tried with the stand-in: a reading takes 300 ms and `setTime` 400 ms. After 60 seconds the date is still 1990. This needs a very slow disk, such as a network drive.

### 7. [Low] A reading that never ends blocks "Send"

**Where:** `src/fileSync.ts:172-186`. Only the handler has a time limit. If `read` hangs, `hasNewText` never answers, and the bar says "Sending" for ever. Tried with the stand-in, 10 minutes. The case is a network drive that has gone away. `spec.md` calls network drives not tried.

### 8. [Low] The limits of the random orders are wider than needed

Measured with the 5000 standard orders:

| Counter | Measured | Limit |
| --- | --- | --- |
| `done` | 1091 (22%) | more than 10% |
| `failed` | 97 (1.9%) | more than 1% |
| `unread` | 220 (4.4%) | less than 10% |
| `lostInSlowSave` | 1 (0.02%) | less than 0.1% |

- `unread` could double without a red test. A limit of 6% would still have room.
- `lostInSlowSave` uses the slowest save of the whole order (`test/support/sendOrder.test.ts:219`), not the save in which the letter was lost. So one slow save excuses each lost letter of another program in that order.
- `handlerTime >= 900` (`:158`) excuses each text that nobody read when the handler ran out of time, whatever the cause. A handler without a limit is still found (151 red orders).

The limits do not hide findings 1 to 4 by themselves: the stand-in does not create the events for 2, 3 and 4, and finding 1 is too rare for 5000 orders.

### 9. [Low] The user guide and the README promise a little too much

- `docs/user-guide.md:230`: "If you save without a click, Graspmark merges by itself." This is not true if the other program wrote before the view was opened. Then the save is refused again until the user presses "Merge", as `spec.md` §4 and its example say.
- `docs/user-guide.md:233-238` leaves out limits of `spec.md` §4: text with an older time in the last moment, newer text that Graspmark cannot read and VS Code does not notice, saves of more than 2 seconds, and another extension that uses up the time.
- `README.md:12` ("saving keeps both") and `README.md:81` ("a save no longer overwrites that text") name no exception. A link to "What is not protected" is enough.

### 10. [Low] No test runs "File: Revert File" any more

The slow scenario went away with the examples about newer text. The new message about unreadable text still sends the user to this command (`src/editor/sendBar.js`). `revert` is only in the random orders, with the stand-in.

### 11. [Low] Two done boxes: a join can leave the ticked one

If a document has two lines with the sign of the done box, only the last one counts. If the user ticks the first, and the other program removes the last and adds a question, the join leaves the ticked box as the only one. The next save sends a question that nobody has read. Found in 1 of 840000 random orders (seed 1003732) and repeated with `joinWithFile` (`src/fileJoin.ts:223-235`). A normal question file has one box.

## Known before this feature

Of 840000 random orders with new seeds, 18 were red: 2 are finding 1, 1 is finding 11, and 15 are "sent what nobody sent". `origin/main` fails about equally often: 18 of 800000 and 4 of 100000. The test prints only the first five of each run, and all of these are of the last kind. In the order that I followed, a letter typed in a second view goes into the save of the first. `plans-issues.md` lists this.

## Bugs fixed on the way

| Fault named in `todo.md` | Check | Fails without the repair |
| --- | --- | --- |
| Both done boxes stay when only the common text has none | `fileJoin.test.ts` | read only |
| A second lost text; a program that writes between handler and save | random orders, `fileSync.test.ts` | yes: 18 of 5000 orders and 1 unit test, with no lost text brought back |
| A tick that comes back | `fileJoin.test.ts`, random orders | yes: 1 unit test and 5 orders |
| An edit on its way when a save begins | random orders | yes: 6 orders, with a reading that is out of date |
| Bug class "silent overwriting" | slow examples with the same length and an older time | without the old date 6 fast tests are red; the slow ones only read |

More faults that turned tests red: no second reading (1 page test, 3 of 40000 orders), a box that the join does not empty, an empty file that counts at once, a tick on its way that stays on the page (59 orders), "Send" or "Save" without a look at the file, a common text that moves although VS Code dropped the edit, no date back after 5 seconds or at closing the view, and an own save in a poor encoding.

## Documentation, backlog, manual check

- `.doc/plans-issues.md` is correct. Milestone 1d is still open there, which is right until the feature is closed. Finding 3 would be a new limit if it is not repaired.
- The guided manual check ran on 2026-12-27 with the user: 4 steps, all as expected. The new question was easy to notice, and the cursor stayed calm. No code changed after the last slow run of the tasks.
- `README.md` and the user guide: finding 9. The rest that I compared with the code is true.

## Test results

| Run | Result |
| --- | --- |
| `npm test` | 28 files, 3034 passed, 491 slow ones skipped, no known failure, 113 seconds |
| `npm run test:all` | 31 files, 3531 passed, no known failure, 288 seconds |
| `npm run lint`, type check of the tests, `npm run check:page` | green |
| 5000 standard random orders | green |
| 840000 more random orders | 18 red, see above |

## Not checked

- The faults of finding 5 were not tried with the slow tests.
- Findings 2, 4, 6 and 7 were tried with the stand-in, not in VS Code.
- Network drives, automatic saving while VS Code closes, a crash of VS Code, `files.saveConflictResolution`, very large files, Mac and Linux.
- Whether the "Save" question at closing the window skips the handler. The spec marks this as not confirmed.
- A tab that is closed with "Save" after the handler ran out of time: from reading the code, text that VS Code then overwrites cannot come back, because the document is closed. Not tried.

## Recommended follow-ups

1. Repair findings 1 to 4, each with a test that is red first.
2. Bring back the test for "Send" and typed text, and add tests for the other guards of finding 5.
3. Correct the sentences of finding 9.
4. Repair finding 6 together with finding 3: both are about the date.
5. Findings 7, 8, 10 and 11: decide, or put them into `plans-issues.md`.
6. After the repairs, run the slow tests again, because host code changes.

## Diagrams as built

A save with newer text in the file:

```plantuml
@startuml
title Ctrl+S with newer text in the file, as built
participant "VS Code" as Code
participant "FileSync" as Sync
participant "FileJoin" as Join
participant "FileOnDisk" as Disk
participant "Edit queue" as Queue
Code -> Sync : before the save (waits)
Sync -> Join : a save begins
Sync -> Disk : read until quiet for 50 ms
Disk --> Sync : new text
Sync -> Queue : change the document
Queue -> Join : compare
Join --> Queue : joined text, done box empty
Queue -> Code : edit
Code -> Join : text changed: new common text
Sync -> Disk : set the old date
Sync -> Disk : read again
alt same text
  Sync --> Code : ready
else other text
  Sync -> Sync : start again
else 0.9 seconds are over, or a step failed
  Sync -> Disk : restore the date
  note right : Finding 6: an old date that is\nstill on its way arrives later
  Sync --> Code : ready
end
Code -> Disk : writes, or refuses
alt saved
  Code -> Sync : saved
  Sync -> Queue : text that was saved over comes back
else refused
  Sync -> Sync : after 2 seconds: counts as refused
  Sync -> Disk : after 5 seconds: restore the date
  note right : Finding 3: not when VS Code closes
end
@enduml
```

The states of one document in `FileSync`:

```plantuml
@startuml
title FileSync: what happens with one save, as built
state "No save" as Idle
state "Handler runs\n(at most 1 second)" as Handler
state "VS Code writes\n(readings wait)" as Writing
[*] --> Idle
Idle --> Idle : the watcher tells of a change:\nread, compare, join
Idle --> Handler : a save begins
Handler --> Writing : handler ends
Writing --> Idle : saved: bring lost text back
Writing --> Idle : refused, or 2 seconds are over
Writing --> Handler : the next save begins
Idle --> [*] : last view closed: date restored
note right of Handler
  Finding 1: a second handler can start here.
  Then "VS Code writes" begins twice, and whoever
  waits for the end of the first waits for ever.
end note
note bottom of Idle
  Finding 4: an error while reading ends the join
  until the next event.
end note
@enduml
```

**Differences from the diagrams in `spec.md` §6:**

- The first diagram (another program writes) is built as drawn. A failed reading is not in it (finding 4).
- In the second diagram a dropped edit goes on to the old date and the second reading. The code starts again at once (`src/fileSync.ts:227`). This is safer, and it agrees with the text of §3.
- The second diagram shows one handler. Two that overlap are not foreseen (finding 1).
- The limit is 0.9 seconds plus 0.1 seconds for restoring the date, together the 1 second of the spec.

## Re-review after the follow-ups (2026-12-27)

Reviewed: the working tree against `ce337b2` (tasks 11 to 19 in `todo.md`) and the code that calls the changed parts. The reviewer did not write the code. Faults and trials ran on a copy outside the repository, with the stand-in for VS Code.

### Verdict

**Approve.** All nine accepted findings are repaired, and findings 7 and 11 are in the backlog. I found no critical, high or medium problem. There are six new low findings, 12 to 17. Finding 12 is a rest of finding 2: a text of the other program can still be lost without a message, but only with five events within 10 seconds.

### The findings 1 to 11

"Red" means: I took the repair out on the copy, and the named test failed.

| Finding | State | Evidence |
| --- | --- | --- |
| 1, two handlers that overlap | fixed | `src/fileSync.ts`, `writingStarts` ends the old waiting. Red: "goes on after two handlers that overlapped", and 1 of 5000 random orders. The seeds 2111134 and 4095252 are green |
| 2, undo after a refused save | fixed for the described order | `src/fileJoin.ts:109`. Red: "... with an undo after a refused save". The same loss after "File: Revert File" is still possible: finding 12 |
| 3, old date when VS Code closes | fixed | `deactivate` returns the promise of `MarkdownEditorProvider.stop`. The slow example is green in real VS Code. That it is red without the repair: only read |
| 4, one failed reading | fixed | `src/fileSync.ts:146-166`. Red: "goes on after the file could not be read", once and three times |
| 5, guards without a test | fixed | Each of the five guards and the queue of `changeText` taken out, one at a time: at least one test is red each time |
| 6, old date after giving up | fixed | `src/fileOnDisk.ts`, `inTurn`. Red without the queue: 2 tests. Closing at six moments with a slow disk: the real date was back each time when the promise of `close` ended |
| 7, reading that never ends | in the backlog | `.doc/plans-issues.md` |
| 8, limits of the random orders | fixed, except one part | 6 percent for `unread`; a lost letter is excused only by the save that wrote over it. `test/support/sendOrder.test.ts:165` still excuses each unread text when the handler ran out of time. Task 17 does not name this part |
| 9, user guide and README | fixed | The sentences agree with `spec.md` §4. The links lead to an existing heading |
| 10, "File: Revert File" | fixed | New slow example in `File.MergeOffered`, green in real VS Code |
| 11, two done boxes | in the backlog | `.doc/plans-issues.md`. Seed 1003732 is still red, as expected |

### New findings

#### 12. [Low] "Revert File" soon after a refused save, then an undo, can lose the text of the other program

**Where:** `src/fileJoin.ts:109`. For 10 seconds after a refused save, the mark that goes away counts only if the text is `last`. A revert in this time takes the mark away with another text, so `last` keeps the text from before.

**Order of events, tried with the stand-in, all within 10 seconds after the save began:**

1. The user has `onex`, the other program wrote `THREE!`. A save is refused.
2. The user runs "File: Revert File". The document is `one`, `two`, `THREE!`.
3. The user types `oney`. The other program writes `new two`. Both are joined.
4. The user undoes everything. The document is `one`, `two`, `THREE!` again, without the mark. `new two` does not come back.
5. The user types and saves. VS Code saves, and `new two` is lost without a message.

With 12 seconds between steps 2 and 3, `new two` comes back. **Repair:** in `FileJoin.compare`, at `src/fileJoin.ts:172`, set `this.last = text` if the file has the text of the document and the document has no unsaved changes. Tried on the copy: the text comes back, and `fileSync.test.ts`, `fileJoin.test.ts` and the 5000 standard orders are green.

#### 13. [Low] Parts of the repairs have no test

These faults stayed green in the unit tests of the sync, the save state and the sending, with the 5000 random orders:

| Fault | Effect |
| --- | --- |
| `src/fileJoin.ts:132`, `fileSaved` does not set `last` | after a good save, finding 2 is back: tried, the text of the other program does not come back |
| `src/fileJoin.ts:115`, `loaded` does not set `last` | the same after VS Code has loaded the file: only read |
| `src/fileSync.ts:246`, no look at `isClosed` before the old date | the old date can be set after the extension has stopped: only read |
| `src/fileSync.ts:365`, `close` does not wait for the date | VS Code can end before the date is back. The unit test lets all steps run before it awaits the promise, so it cannot see this |

**Repair:** one unit test for each. For the first: a good save, then the order of finding 2. For the last: a slow disk, and a check of the date at the moment when the promise of `close` ends.

#### 14. [Low] Nothing notices if the parts leave scenarios out

**Where:** `test/support/allScenarios.ts:12-14`. The scenarios of the other parts are taken out of the feature, so vitest-cucumber does not report them any more. `parts.test.ts` tests only `partOf`, not its use.

**Tried:** with `partOf(feature.rules, 0)` in place of `Number(part)`, each worker runs the same part. `npm test` stays green with 2224 instead of 2855 passed tests, and most scenarios of `View`, `File` and `Send` do not run.

**Today nothing is missing.** I compared the report of the slow run with the feature files, read with the official Gherkin parser: 340 scenarios with 745 examples and 3218 steps, and the number of passed steps is the same for each scenario. **Repair:** let `knownFailureReporter.ts` do this comparison after each run without a filter.

#### 15. [Low] The slow tests can stop a program that is not theirs

**Where:** `test/window/realVsCode.ts:1357`, `:1415` and `:731`. `closeAfterRefusal` closes VS Code. Afterwards `stop` still runs `taskkill /t /f` with the remembered process id. If Windows has given this id to another program in the meantime, that program ends with all its children, without a question. This is very unlikely, but it could hit a program of the user. Only read. **Repair:** forget the id as soon as the process has ended (`app.process().once('exit', ...)`).

#### 16. [Low] Texts that are not up to date

- `NOTES.md:13-14`: `npm test` "about 2 minutes", `npm run test:all` "starts VS Code twice (about 4 minutes)". Now it is under 1 minute, and 11 copies in 2 to 3 minutes. `npm run test:skill` is missing.
- `spec.md` §5 names 12 and 9 examples for `File.SaveKeepsNewerText` and `File.MergeOffered`, but its tables still have 11 and 8 rows. The two new examples are not in them.
- `todo.md` task 14 says "up to 5 readings in a row that fail". `src/fileSync.ts:147` does not start again from 0 after a good reading, so it is 5 in one search.

#### 17. [Low] A slow run that is stopped can go on in the hidden desktop

**Where:** `test/support/runProbe.ts`, `runOnOwnDesktop`, and `test/support/ownDesktop.ps1`. The program on the hidden desktop has its own hidden console, so Ctrl+C in the terminal should not reach it. It would then go on for some minutes, where nobody sees it. A new run in this time deletes `dist/` and the observations under it. Only read, not tried. **Repair:** let the program end when its parent has ended, for example with a Windows job object, or say it in `CLAUDE.md`.

### The faster tests

- No window of the test copy was on the user's desktop during the slow run: 0 windows seen, checked about each 0.7 seconds, with up to 121 processes of the test copy.
- An error in one of the VS Code windows makes every step red that reads the window results. An error of the whole run stops all `rules` projects. The old results are deleted before each run.
- The feature files have only new lines, so no expected value has changed. No sample and no record has changed.
- The tests now wait up to 20 seconds for a view after a switch in tab groups. They no longer notice a switch that becomes slow. No rule names a time for it.

### Test results

| Run | Result |
| --- | --- |
| `npm test` | 43 files, 2855 passed, 500 slow ones skipped, no known failure, 41 seconds |
| `npm run test:all`, one run | 53 files, 3557 passed, no known failure, 145 seconds. `View.TableClicked` was green |
| `npm run lint`, type check of the tests, `npm run check:page` | green |
| 5000 standard random orders | green |
| 120000 random orders with new seeds, from 9100000 | 3 red, all "sent what nobody sent", the known fault |
| 18 faults on a copy, one at a time | 12 red, 6 green: the four of finding 13, and two without a visible effect (a limit of 20 also ends the search for a file that is gone, and one waiting instead of a loop in `whenWritten`) |

### Not checked

- The slow examples without their repairs (`deactivate`, "File: Revert File").
- Finding 12 in real VS Code.
- The cause of the one failure of `View.TableClicked`. It is still open in task 11.
- The claims in task 11 about earlier runs: 360 and 960 tries, three runs in a row.
- Network drives, a crash of VS Code, Mac and Linux.

## Second re-review (2026-12-27)

Reviewed: the uncommitted changes since `c4f69da` (tasks 20 to 27 in `todo.md`), the new files included, and the code that calls them. The reviewer did not write the code. Faults and trials ran on a copy outside the repository, with the stand-in for VS Code.

### Verdict

**Approve.** I found no critical, high or medium problem. The moves of code change no behaviour. There are five new low findings, 18 to 22. Finding 18 is a rest of finding 12: if the user types very soon after the revert, a text of the other program can still be lost without a message.

### The findings 12 to 17

"Red" means: I put the fault in on the copy, and the named test failed.

| Finding | State | Evidence |
| --- | --- | --- |
| 12, "Revert File" after a refused save | fixed for the described order | `src/fileJoin.ts:181`. Red: "finds the text again after a refused save, "File: Revert File" and an undo". Not fixed if the user types before Graspmark has read the file again: finding 18 |
| 13, parts without a test | two of four fixed | Red: the look at `isClosed`, and `close` that waits. The tests for the text saved last and loaded last stay green with their faults: finding 19 |
| 14, scenarios left out | fixed for the described fault | With the same part in each worker, `npm test -- features/steps/File` ends with an error and 79 messages. Some other faults stay silent: finding 20 |
| 15, process id | fixed | `test/window/realVsCode.ts:1417`. Only read |
| 16, texts | fixed | `NOTES.md` is right. The tables of `spec.md` §5 have 12 and 9 rows. Task 27 names the limit of task 17. Other texts are out of date now: finding 21 |
| 17, stopped slow run | fixed | `CLAUDE.md` says that it can go on, and to wait. Only read |

### The findings 1 to 5 of `dry-solid.md`

| Finding | State | Evidence |
| --- | --- | --- |
| 1, names and comments | fixed | `OWN_SAVE_MS` and `HANDLER_LIMIT_MS`. The comments name the other places. The values are the same as before |
| 2, `LostTexts` | fixed, no change of behaviour | Compared line by line: the order of the calls, the resets of `canWrite`, the counting, the dropping of texts, the edit that fails, and the edit that throws. 20000 random orders gave the same result with the old and the new `src/fileSync.ts` |
| 3, `betweenEqualEnds` | fixed, no change of behaviour | `commonLines` compares exactly, and `src/outsideChange.ts:37` still ignores spaces at the end of a line |
| 4, `compare` | fixed | The comment says that it also changes the common text |
| 5, access to the file and the images | fixed, no change of behaviour | Apart from `export`, the moved lines are the same as before, in the same order |

### Can the repair of finding 12 set `last` wrongly?

I found no order in which this matters. It sets `last` only if the document has no mark and the file has the same text.

- Tried and right: an undo during a slow save, and a formatter that changes the text at the save. A document that is clean but differs from the file does not reach the line.
- Only read: VS Code tells of typed text a moment before it sets the mark. If the other program has written exactly the typed text, and Graspmark compares in this moment, `last` is wrong. This is too rare for a finding.

### New findings

#### 18. [Low] Typing soon after "File: Revert File" can still lose the text of the other program

**Where:** `src/fileJoin.ts:112` and `:181`. The repair works only when `FileSync` reads the file after the revert. After a refused save it waits up to 2 seconds before it reads (`src/fileSync.ts:269`, `REFUSED_AFTER_MS`). If the user types before that, the document has its mark again, and `last` keeps the old text.

**Order of events, tried with the stand-in:** the order of finding 12, but the user reverts 0.5 seconds after the refusal and types 0.5 seconds later. After the undo `new two` does not come back. The next save succeeds, `new two` is not in the file, and there is no message.

I tried 20 pairs of times. The text is lost in 11 of them: each time the user typed within about 2 seconds after the save.

**Possible repair:** in `markChanged`, let the mark count as loaded also if `text === this.common`. Tried on the copy: all 20 pairs are right, and `fileSync.test.ts`, `fileJoin.test.ts`, `openDocument.test.ts` and the 5000 standard orders are green.

#### 19. [Low] Some guards still have no test that turns red

- **The two tests at `test/support/fileSync.test.ts:197`:** with the fault in `fileSaved` (`src/fileJoin.ts:135`) or in `loaded` (`:118`) all tests stay green. The new line `:181` sets `last` a moment later and hides the fault. Without that line the two tests turn red. So "exactly its own test turned red" (`todo.md:155`) is not true for the final code.
- **Three calls from `FileSync` to `LostTexts`:** `saveBegins` (`src/fileSync.ts:216`), `areInDocument` and `isLast` (both `:299`). Each one taken out: the unit tests and the 5000 random orders stay green. `lostTexts.test.ts` tests the class, not the calls.
- **Effect, tried for `areInDocument`:** a line of the other program that the user has deleted comes back after the save.

**Repair:** a test for the last case is the most useful one. For the first two, check `last` in `fileJoin.test.ts`, where nothing reads the file in between.

#### 20. [Low] The check for left-out scenarios is silent if a part or a file runs nowhere

**Where:** `test/support/leftOut.ts:49`, and `ranFiles` in `test/support/knownFailureReporter.ts`. The check sees only files that ran, and it says nothing if the number of parts is not `PARTS`.

**Tried on the copy:**

| Fault in `test/vitest.config.ts` | Result |
| --- | --- |
| only 5 of the 6 parts are set up | `npm test -- features/steps/File` is green, 291 instead of 361 passed tests, no message |
| `File.steps.ts` is in no project | `npm test` gives no message about it |

Today nothing is missing. **Repair:** in a run without a filter, compare with the list of all feature files, and expect all parts.

**No false alarm found.** Tried: `-t Privacy`, `-t File.LineEndingsKept`, a file path, `npm run test:skill`, one project only, a file that does not load in one part, and `--bail 1`. The `@slow` examples of a fast run are registered as skipped, so they count as there.

#### 21. [Low] Texts that are not up to date

- `spec.md` §2 does not name `src/lostTexts.ts`, `src/vsCodeDisk.ts`, `src/documentImages.ts` and `src/textChange.ts`.
- `spec.md:40` says that `src/outsideChange.ts` "does not change". Now it does: `betweenEqualEnds` moved out.
- `todo.md:155`: see finding 19.

#### 22. [Low] A click beside a table: failed once more, now in the fast tests

**Seen once:** during a run of `npm test` on the copy, a step expected the table cells "a, quick" and found no table. Only the scenario "A click beside a table does nothing" has this step (`test/features/View.feature:436`, rule `View.TableClicked`). The output was overwritten by the next trial, so I have only the text of the error.

The copy had a changed `test/vitest.config.ts` (the second fault of finding 20) and my own trial tests, but the product code was unchanged. Five more runs of `npm test` in the repository were green.

**What it adds to the backlog entry:** `.doc/plans-issues.md` says that the slow example failed once, that it was not seen again, and that typed letters were missing. Now the fast tests, without VS Code, have failed too, and the table was not drawn. The cause is not known. This milestone changes no table code. **Repair:** correct the entry, and keep the output when it fails again.

### Test results

| Run | Result |
| --- | --- |
| `npm test`, six runs | each: 45 files, 2870 passed, 500 slow ones skipped, no known failure, about 41 seconds |
| `npm run test:skill` | 7 files, 196 passed, 31 seconds |
| `npm run test:all`, one run | 55 files, 3572 passed, no known failure, 136 seconds |
| `npm run lint`, type check of the tests, `npm run check:page` | green |
| 60000 random orders with new seeds, from 20000001 | green |

### Not checked

- The cause of finding 22.
- Finding 18 in real VS Code.
- An `edit` that throws: only read. The old and the new code both forget the text that was to come back. `DocumentSync.changeText` catches a refused edit, so I know no way to reach it.
- That a run stopped with Ctrl+C gives no false alarm.
- The process id of finding 15, and network drives, Mac and Linux.

### After this review

Note of the main session: findings 18 to 21 are repaired in tasks 28 to 31 of `todo.md`, except two calls without a test of their own (task 29). Finding 22 stays open: the backlog entry is corrected, the cause is not known.
