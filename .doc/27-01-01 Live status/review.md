# QA review: Live status on the page "Work"

## Summary & verdict

**The feature works as specified. One test needs a repair before the PR is ready (F1).** I found no fault of high severity, no memory leak and no loss of data beyond what `spec.md` §4 accepts. The agreed example for the place of the reader cannot turn red: it compares an empty line with an empty line. The place itself is kept, I measured it. Two findings are about what the user sees after a wait or a report (F2, F3), one is about missing tests (F4), and one about an open task (F5).

Reviewed: `git diff main...HEAD` at 18e8eb6.

| Check | Result |
| --- | --- |
| `npm test` | green: 9171 passed, 753 skipped (the `@slow` examples) |
| `npm run test:skill` | green: 546 passed |
| `npm run lint` | green |
| `npm --prefix test run typecheck` | green |
| `npm run check:page` | green |
| `npm run test:all` | not run on this code (known) |

## Spec compliance

- [x] `report` and `minutesLeft`, their limits, and a refusal of the whole call: `src/bridge/progress.ts:41-54`, `:109-113`. All values are checked before the record is written.
- [x] `done` ignores both: `src/bridge/progress.ts:100-107`.
- [x] The answer gives the end and the number of the reports, not their texts: `src/bridge/answers.ts:203`. No test checks it (F4).
- [x] `reports` and `end` in the record, no new form, a broken list makes the record broken: `src/workRecord.ts:30-33`, `:56-68`.
- [x] A new report is added at the end, a new estimate replaces the old one.
- [x] Only in "Claude's turn": estimated end, "Overdue.", silence in minutes, hours and days, reports oldest first, the date only for another day, in the agreed order: `src/workPage.ts:43-68`, `:114-118`.
- [x] The picture shows none of this. Its order changes more often now (F3).
- [x] No estimate while sent answers are not read: `src/works.ts:288-289`.
- [ ] `take` notes when the answers were read. It keeps the old time when the text is the same as before, which neither the spec nor a Decision says (F2).
- [x] The instructions, the description of `progress`, the skill, and the answers `free`, `taken` and `recorded` ask for reports. `waiting` and `paused` do not. The limit of 4,096 characters holds (`bridgeTools.test.ts`).
- [x] Reports and estimate go away with `finish` and with `done`.
- [x] The user guide says what a record holds and what the page shows.
- [x] All examples of §5 are there with the agreed values.
- [ ] Task 5 of `todo.md` is not ticked (F5).

## Findings

### F1 (medium, open): The example for the place of the reader stays green when the page moves

`Work.PageUpToDate`, "A work above the place of the reader gets a report" (`test/features/Work.feature:582`, steps in `test/features/steps/Work.steps.ts:211-227`).

The example compares the text of the first line in view (`topLine`, `test/browser/editorPage.ts:1118`). After `scrollToEnd` in a view of 800 x 300 pixels, this line is an empty one between two paragraphs. So the test compares `''` with `''`. Every second line of the page is empty, and the guard `not.toBe('Work')` lets the empty text through.

Tried on a copy: I made the view keep its scroll position in pixels instead of the line, which is the fault that task 3 names.

| | First lines in view before | After the report |
| --- | --- | --- |
| As built | "" at -9, "Shop: Work 1" at 111 | the same |
| With the fault | "" at -9, "Shop: Work 1" at 111 | "" at -15, "Shop: Work 2" at 9, "Shop: Work 1" at 159 |

The page moved by 48 pixels, and all 53 tests of the filter stayed green.

The product is right: as built, the line stays at the same pixel, at the end of the page and also with "Shop: Work 3" at the top.

Recommendation: scroll to a heading such as "Shop: Work 3" with `scrollToTop`, and refuse an empty `topBefore`. Then try the fault once.

### F2 (low, open): After a wait for the user without new answers, the page blames Claude

`answersRead` keeps the old `readAt` when the text of the file is the same as at the last `take` (`src/bridge/dialogue.ts:235-239`). `spec.md` §3 and the Decision of 2027-01-02 say only that `take` notes the time. Two inputs, both tried on a copy with the real tools of the bridge:

- **Another place.** `take`, then `progress` with 20 minutes at 14:10, then `elsewhere`. The user needs until 15:00, and Claude calls `take` again, as its instructions say. The page shows "Estimated end: 14:30. Overdue."
- **A pause without a change.** `progress` with 20 minutes at 14:10, the user empties the done box, and sends the same answers again at 15:00. Before `take`, the page shows "Estimated end: 14:30. Overdue. No news for 49 minutes." `take` removes only the silence.

In both cases it was the user's turn, not Claude's. The line goes away with the next `minutesLeft`, so it is wrong for about 5 minutes. It stays longer if Claude sends only a `report`.

The test "the time of the answers changes only with new answers" (`test/support/workRecord.test.ts:155`) fixes this behaviour on purpose, so it needs a decision. Recommendation: set `readAt` at every `take`. The price: if Claude calls `take` twice without a wait, the estimate is hidden until the next one. If the behaviour stays, write it into `spec.md` §3.

### F3 (low, open): Each report moves its work to the top of the list

The works are sorted by their last activity (`src/works.ts:212`), and a report is an activity. The sorting is older than this feature, but a report comes about every 5 minutes, much more often than a new stage. With several works in Claude's turn, they change places with each report. The source of the picture changes too, so it is drawn again. `spec-review.md` says that a new report does not change the picture, which holds only if the order stays.

Input: the works A, B and C report in this order, so the page shows C, B, A. A reports again: the page shows A, C, B, and the text of the picture differs (tried).

For the reader: with 12 works and "Shop: Work 1" in view, a report of Work 1 takes this work away, and "Shop: Work 2" stands in its place (measured in the view). The spec promises only that a report of a work above does not move the page, and this holds.

Recommendation: let the user decide. One way is to sort the works of Claude's turn by something that a report does not change, such as the name. It can also go into the backlog.

### F4 (low, open): No test covers the two parameters of the tool and the new lines of its answer

Tried on a copy, with the tests of `Work`, `Bridge`, `workRecord`, `works`, `bridge` and `bridgeTools`:

| Fault | Result |
| --- | --- |
| The tool `progress` has no `report` and no `minutesLeft` (`src/bridge/server.ts:160-161` deleted), so the server refuses each call with one of them | all green |
| The answer of `progress` has no expected end and no number of reports (`src/bridge/answers.ts:203`) | all green |
| The answer gives the texts of all reports, which `spec.md` §3 excludes | all green |
| The instructions do not ask for reports (`src/bridge/instructions.ts:31`) | all green |
| The description of `progress` does not ask for reports (`src/bridge/server.ts:52`) | all green |
| `readAt` does not count once the question file is deleted (`src/works.ts`, `endOf(record, own)`) | all green |

The tests call the function `progress` directly with the new values, so they do not go through the tool.

The manual check shows that the parameters work today. Recommendation: in the test of `progress` in `test/support/bridgeTools.test.ts:241`, which talks to the real server, send `report` and `minutesLeft` once, and compare the lines `expected end:` and `reports: 1`. Check there too that the instructions and the description name `minutesLeft`.

### F5 (low, open): Task 5 is open in `todo.md`, although its work is in the branch

`todo.md:23` has `- [ ] **5. Docs:**`. The user guide is changed in both places, and the overview of the rules is up to date: `npm test` checks it and is green. Nothing seems to be missing. `dwf close --check` will report the open task. Recommendation: check the task against the guide and tick it.

## Do the new tests turn red?

Each fault was put into a copy of the repository, and the tests named in F4 ran on it.

25 faults in all: 19 turned the tests red, 6 did not (the table in F4). The fault of F1 was tried separately.

| Task | Faults that turned the tests red |
| --- | --- |
| 1 | a broken list of reports is accepted |
| 2 | a stage alone removes the reports, or the end; a refused call changes the record; 101 characters or 1441 minutes are allowed; the newest report comes first; the same answers read again set a new time |
| 3 | news and reports show in the user's turn; a report is not escaped; `readAt` is ignored, or `changed` is used in its place; an estimate shows while answers are not read; the silence begins after 8 minutes, or counts only minutes; no date for another day; no "Overdue." |
| 4 | the answer `paused` asks for reports; the answer `waiting` asks for them |

The fault of task 3 "the place of the reader moves" does not turn its example red (F1).

## Recommended follow-ups

1. F1: repair the example before the PR is ready for review.
2. F4: extend one test. It is cheap, and it can go together with F1.
3. F2 and F3: each needs a decision of the user.
4. F5: tick the task.
5. Run `npm run test:all` before the PR is ready. It has not run on this code.

Two small points without a finding: the text of the rule `Work.TextShownAsWritten` names works, headings and tasks, but not the reports that its new example covers. And the user guide does not say that a work can look overdue while Claude waits for an answer in the chat, which `spec.md` §4 accepts.

## As-built design

How a report gets to the page:

```plantuml
@startuml
!include ../style.puml
participant Claude
participant Bridge
database "Record\n(works)" as R
database "Memory\n(rounds)" as M
participant "Page Work" as P
Claude -> Bridge : take(file)
Bridge -> M : readAt, only if the text is new
note right of M : Not in the diagram of the spec.\nF2: the same text keeps the old time
Claude -> Bridge : progress(report, minutesLeft)
Bridge -> Bridge : check all limits first
Bridge -> R : add report, replace end
Bridge --> Claude : expected end, number of reports,\n"call progress about every 5 minutes"
loop every 3 s, while the page is open
  P -> R : look
  P -> M : look
  P -> P : write the page if its text differs
end
@enduml
```

When the page shows which line:

```plantuml
@startuml
!include ../style.puml
start
if (Claude's turn?) then (no)
  :No estimate, no silence, no reports;
  stop
else (yes)
endif
if (Estimate told, sent answers read,\nand told after readAt?) then (yes)
  :Estimated end;
  if (Time has passed?) then (yes)
    :Overdue;
  else (no)
  endif
else (no)
endif
if (7 minutes or more without activity?) then (yes)
  :No news for ...;
else (no)
endif
:All reports, oldest first;
stop
@enduml
```

**Deviations from the diagram of the spec:** the spec shows only the record. As built, the page also reads `readAt` from the memory of the question file, as the text of §3 says. The rest is the same.

## Manual check

It ran on 2027-01-02 and passed (user, `manual-check.md`). A real Claude session reported twice. The page showed the estimated end, both reports with their times and the stage, and later "Overdue." and "No news for ... minutes." by itself. The first run failed because of its start script, not because of the product. It did not cover question files, so neither `readAt` nor F2, and not several works at once (F3).

## Checked and fine

- **Concurrency:** `progress` and `finish` of one bridge run one after another (`src/bridge/server.ts`, `inTurn`). Two sessions on one work can lose a report, as the spec accepts. A record and a memory are replaced as whole files, so the page never reads half of one.
- **`readAt` on the disk:** a new optional field. `place`, `hand_over` and `finish` pass it on, and a new dialogue in the same file begins without it. Between the writing of the question file and of the memory, the page still sees unread answers and shows no estimate.
- **Foreign text:** a report with a link, an image, HTML, an address without brackets, a table sign and code is escaped (tried).
- **Memory:** the page keeps nothing new between two looks. `now` is in the result of a look, but the page is compared as text, so it is not written more often because of it.

## Not checked

- The slow tests, and anything in a real VS Code window.
- How often Claude follows the request in long sessions.
- A page with hundreds of reports.
- The change between summer and winter time in a silence of days: read only.
