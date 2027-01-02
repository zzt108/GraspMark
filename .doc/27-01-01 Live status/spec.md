# Live status on the page "Work"

## 1. Context & Goal

The page "Work" shows, for a work in Claude's turn, its stage, its tasks, its pull request and its last activity. The user cannot see when Claude will be done, or whether Claude still works. The user's global rule already asks background subagents for a "sign of life" every 5 minutes; this feature puts such reports on the page.

Agreed (user, 2027-01-01 and 2027-01-02):

- One estimate and one list of reports per work, not per subagent or command.
- The page shows all reports of a work while the work lasts.
- After 7 minutes without activity the page says how long Claude has been silent. After the estimated end it says that the work is overdue.
- Graspmark asks for the reports in its instructions and tool answers, and in the skill. No hook.

Limit: Graspmark cannot fetch anything from Claude. Claude reports only between two steps.

## 2. Affected Files

- `src/workRecord.ts` (reports and estimated end in the record)
- `src/bridge/progress.ts`, `src/bridge/server.ts` (parameters `report` and `minutesLeft`)
- `src/bridge/answers.ts`, `src/bridge/instructions.ts` (the request for reports)
- `src/works.ts`, `src/workPage.ts` (collect and show)
- `src/bridge/dialogue.ts`, `src/bridge/take.ts` (the time at which the answers were read)
- `docs/user-guide.md` (what a record holds, what the page shows)
- `claude-plugin/` skill `graspmark` (the same request)
- `test/features/Work.feature`, `test/features/Bridge.feature`, their steps, `test/support/worksOnDisk.ts`, `test/support/bridgeTools.test.ts`, `test/support/workRecord.test.ts`, `.doc/rules-overview.md` (generated). Run also `npm run test:skill`.

## 3. Architecture & Data Flow

- `progress` takes two new optional values: `report` (one line, at most 100 characters) and `minutesLeft` (a whole number from 1 to 1440). A value that breaks a limit refuses the whole call, as for the stage. With `done`, both are ignored. The answer gives the estimated end and the number of the reports, not their texts.
- The record gets `reports?: { text: string; told: number }[]` and `end?: { at: number; told: number }`. The host does not need a new record form: an older program ignores the new fields.
- A new report is added at the end. A new estimate replaces the old one.
- The page, only in the section "Claude's turn": `Estimated end: 14:30.`, with ` Overdue.` after that time; `No news for 12 minutes.` from 7 minutes after the last activity, from one hour on in whole hours, from one day on in whole days; the reports as a list, oldest first, each with its time. A time of today is shown as hour and minute, a time of another day with its date. The picture shows none of this. Order in a work: questions and last activity, estimated end and silence, the reports, then stage, tasks and pull request.
- Every `take` notes in the memory when the answers were read, also without new answers. An estimate that was told before is not shown, and none is shown while sent answers are not read.
- The instructions, the description of `progress`, and the answers `recorded`, `taken` and `free` of `progress`, `take` and `place` ask (sentences that name only a change of the stage are replaced; the answers `waiting` and `paused` do not ask): while it is your turn, call `progress` with a report and the minutes that are left, about every 5 minutes, and before a step that takes longer. A sign of life of a subagent goes in the same way.
- The works under "Claude's turn" are in the order of project and work name, numbers as numbers, so that a report does not move a work. The works of the opened folder still come first, and the other lists keep the latest activity first.
- Reports and estimate go away with the record (`finish`, or `progress` with `done`).

## 4. Edge Cases & Risks

- Two calls for one work at the same time can lose a report, because the record is read and then written. The calls of one bridge run one after another; two sessions on one work are not protected further than today.
- The instructions are cut after 4,096 characters. They have 3,480 today, so 615 are free. `bridgeTools.test.ts` checks the limit.
- A long work collects many reports (12 an hour). The page grows; the record stays small.
- The silence line changes each minute in the first hour, for each quiet work, and the page is written each time. The place of the reader has to stay.
- If Claude waits for the user in the chat and the work has no question file, the page still shows Claude's turn, with the silence and "Overdue".
- Report texts are foreign text: escaped like the stage.
- A record with a broken report list counts as broken, as for other fields.
- An old bridge that writes the record drops the new fields.
- Claude can forget to report. The silence line then shows it.
- Accepted (user, 2027-01-02): if the user pauses and sends the same answers again, the page can show the old estimate and the silence until Claude calls `take` (review.md F8).

## 5. Verification Strategy — Rules & Examples

| Rule ID | State | Examples (input → expected) | Open | Feature file |
|---|---|---|---|---|
| `Work.Reports` | New | two reports → both listed, oldest first; `finish` → none | none | `Work.feature` |
| `Work.EstimatedEnd` | New | 14:10 with 20 minutes → "14:30"; 14:31 → "Overdue"; waiting for the user → no line; told 14:10, answers read 14:20 → no line; told 14:10, `place` at 14:20 → "14:30"; 23:50 with 20 minutes → with the date of the next day | none | `Work.feature` |
| `Work.Silence` | New | 6 minutes → no line; 7 minutes → "No news for 7 minutes"; 59 minutes → "59 minutes"; 60 minutes → "1 hour"; 3 days → "3 days"; 8 days → only the line under "No progress" | none | `Work.feature` |
| `Work.PageUpToDate` | New example | reader scrolled to the last work, the first work gets a report → the line at the top does not move | none | `Work.feature` |
| `Work.TextShownAsWritten` | New example | report `[free](http://example.com)` → shown letter by letter, 0 links | none | `Work.feature` |
| `Work.RestShown` | New example | record with a broken report list → left out and counted | none | `Work.feature` |
| `Bridge.ProgressKept` | Changed | only a stage told → reports and estimate stay; a second estimate replaces the first; report of 101 characters, two lines or empty → refused; 0, 1441 or 2.5 minutes → refused | none | `Bridge.feature` |
| `Bridge.ReportsRequested` | New | `taken`, `free`, `recorded` → asks for a report about every 5 minutes; `paused`, `waiting` → does not ask | none | `Bridge.feature` |

```gherkin
Rule: Work.Reports
  While it is Claude's turn, the page lists all that Claude has reported about the work, with the time of each report. The list ends with the work.

Rule: Work.EstimatedEnd
  While it is Claude's turn, the page shows when Claude expects to be done. When that time has passed, the page says that the work is overdue. An estimate from before Claude last read the user's answers does not count any more.

Rule: Work.Silence
  If Claude's turn shows no activity for 7 minutes, the page says how long there has been no news.

Rule: Bridge.ProgressKept
  (changed) Claude can tell where a work stands, its pull request, its file with tasks, a report and the minutes that are left. If Claude tells only one of these, the bridge keeps the others as they were. The bridge keeps all reports. If Claude says that the work has ended, the bridge deletes all of this.

Rule: Bridge.ReportsRequested
  Graspmark asks Claude to report about every 5 minutes, with the minutes that are left.
```

Manual check (guided): a real session reports twice; the page shows the estimate and both reports; after the silence and the estimate pass, both lines appear.

## 6. Diagrams

```plantuml
@startuml
participant Claude
participant Bridge
database "Record" as R
participant "Page Work" as P
Claude -> Bridge : progress(report, minutesLeft)
Bridge -> R : add report, set end
P -> R : look (every 3 s)
P -> P : Estimated end, reports,\nNo news, Overdue
@enduml
```
