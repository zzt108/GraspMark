# Spec review: Live status on the page "Work"

## Summary & verdict

**Needs changes before Phase 2.** The design is sound and small: the record can take the new fields without a new form, and the page is made again every 3 seconds anyway. Three points need an answer in the spec first: the page cannot know today when the user answered (F1), the silence line has no form for hours and days (F2), and the files and rules are not complete (F3, F4). The other findings are small gaps in the text.

Checked on `main` at 6d46ff3, by reading only.

## Findings

### F1 (medium, fixed): Nothing on the disk says when the user's last answers came

Spec §3, line 31: "An estimate that was told before the user's last answers is not shown." The page cannot decide this with the data that is there.

- The memory has one time only, `changed` (`src/bridge/dialogue.ts:53-54`). Every save sets it (`src/bridge/memory.ts:64-65`): `take` (`src/bridge/take.ts:47`), but also `place` (`src/bridge/place.ts:180`, `:191`) and `hand_over`.
- The time of the question file does not help either: `take` and Claude's next round write into it too.

Input that goes wrong if `changed` is used: `take` at 10:00, `progress` with 30 minutes at 10:01, `place` for the next round at 10:20. The estimate of 10:30 disappears at 10:20, although the user has answered nothing. That is exactly while Claude works.

Between "Send" and `take` (stand `answered`, a turn of Claude, `src/bridge/dialogue.ts:132`) an old estimate would show too, because no memory has changed yet.

Recommendation: `answersRead` stores the time of `take` in the memory as a new optional field. The page hides an estimate that was told before it, and every estimate while the answers are not read. The field needs no new `FORM`: an older bridge keeps unknown fields, because `dialogueIn` and `textOf` pass on all of them (`src/bridge/memory.ts:42-46`, `:64-65`). §2 then needs `src/bridge/dialogue.ts` and `src/bridge/take.ts`, and `isDialogue` in `src/works.ts:75-85` has to check the field. A work without a question file has no answers, so its estimate stays.

### F2 (medium, fixed): The silence line counts minutes for up to 7 days, and each quiet work writes the page every minute

A work stays under "Claude's turn" until its last activity is 7 days old (`src/works.ts:132-135`, `STOPPED_DAYS` in `src/workRecord.ts:12`). Spec §3 gives only "No news for 12 minutes". A session that was closed yesterday gives "No news for 1440 minutes", and after 6 days "No news for 8640 minutes".

The text changes each minute for each such work, at its own second. `pageWriter` writes the page whenever its text differs (`src/workPage.ts:115-121`), so 5 quiet works mean up to 5 writes a minute for days, in each window that has the page open. Spec §4 says "each minute", which holds for one work only. Today a quiet page is not written at all.

Recommendation: minutes below one hour, then whole hours, then whole days: "No news for 3 hours", "No news for 2 days". It reads better, and old works then change the page once an hour or once a day. Also say what "1 hour" and "1 day" look like.

### F3 (medium, fixed): §2 leaves out files that have to change

| File | Why |
| --- | --- |
| `docs/user-guide.md` | Line 411 lists everything that a record holds, for the user's privacy. Reports and the estimated end are missing there. Lines 455-467 list what the page shows, and line 467 says what sessions with an old bridge do not tell. |
| `test/support/bridgeTools.test.ts` | Line 245 compares the whole answer of `progress`. Lines 235 and 238 check the sentences of `place` and `take`. |
| `test/support/worksOnDisk.ts` | `worksIn` (lines 29-53) keeps only the last paragraph of a work as its text and only the last list as its details. A second list for the reports replaces the stage and the tasks there. |
| `test/support/workRecord.test.ts` | Holds the unit tests of `progress` and of records that are broken or newer. |
| `src/bridge/dialogue.ts`, `src/bridge/take.ts` | Only if F1 is accepted. |

`src/bridge/works.ts` and `src/bridge/finish.ts` need no change: they save and delete whole records. After the change of the skill, `npm run test:skill` has to run (project `CLAUDE.md`, Tests). §5 does not say so.

### F4 (medium, fixed): The rules do not cover what the bridge keeps and refuses, nor several edge cases of the spec

- No rule says that the bridge keeps the reports and the estimate. The existing rule `Bridge.ProgressKept` (`test/features/Bridge.feature:837-838`) names three things that Claude can tell, and says that the end of a work "deletes all three". With this feature the sentence is wrong. The table in §5 has only new rules and does not list it as changed.
- No example for: a report that is empty, has two lines or more than 100 characters; 0, 1441 or 2.5 minutes; only a stage is told, and reports and estimate stay; a new estimate replaces the old one.
- No example for: an estimate from before the last answers (§3); a broken list of reports (§4); a report with a link in it, which belongs to `Work.TextShownAsWritten`.
- `Bridge.ReportsRequested` has an example for `take` only. §3 names the instructions, `progress`, `take` and `place`.
- The wording of `Work.EstimatedEnd` does not say "While it is Claude's turn", but its example "waiting for the user → no line" depends on it.

The proposed rows are below.

### F5 (medium, fixed): The description of the tool `progress` says the opposite of the new request

`src/bridge/server.ts:51-52` tells Claude: "Call it when a work begins, when its stage changes, and when the work ends", and "do not call it for each task". Claude loads this text when it looks for the tool (`src/bridge/instructions.ts:2-3`). Spec §3, line 32, changes only the instructions and the answers. Claude would then read both "about every 5 minutes" and "only when the stage changes". The main risk of the feature is that Claude forgets to report, so the texts must agree.

Recommendation: §3 names the description of the tool too. The sentences that are there are changed, not only extended: `src/bridge/instructions.ts:31`, `src/bridge/answers.ts:205`, and line 19 of the skill.

### F6 (low, fixed): The place of the new lines on the page is not fixed

Spec §3, line 30, gives the texts but not where they stand. Today a work has a heading, one paragraph ("Claude has read your answers. Last activity: ...") and one list with stage, tasks and pull request (`src/workPage.ts:62-87`). Open are: the same paragraph or a new one, before or after "Last activity", and whether the reports are a list of their own or a part of the list that is there. Two lists directly below each other become one list in Markdown.

Recommendation: put an example of a whole work into §3, see below. A report that begins a list item needs `escapedAtStart`; if the time comes first, `escaped` is enough (`src/workPage.ts:17-22`).

### F7 (low, fixed): "14:30" and the time of a report do not say the day

`minutesLeft` goes up to 1440, so the end can be tomorrow. A work can last for weeks, so reports of several days stand in one list, and an estimate that is overdue can be from the day before yesterday. All other times of the page have the date (`timeText`, `src/workPage.ts:33-38`).

Recommendation: only the time for today, else date and time. The function needs the time of the look for this, and `workPage` does not get it today (`src/workPage.ts:99`). So `Works` or `Work` has to carry it, or the sentences are decided in `src/works.ts`, which has the clock (`src/works.ts:63`). The same holds for "Overdue" and "No news".

### F8 (low, fixed): What happens with a call that breaks a limit, and what the answer repeats, is not said

- A stage that is too long refuses the whole call, and nothing changes (`src/bridge/progress.ts:32-40`). The spec does not say that `report` works the same way. The limits of `minutesLeft` can be in the input schema, as for `pr` (`src/bridge/server.ts:157`), but then the error comes from the MCP library and not as "refused".
- The answer of `progress` repeats all that is recorded (`src/bridge/answers.ts:199-200`). With all reports in it, each call would cost more than the last one, 12 times an hour. The answer should give the estimated end and at most the number of the reports.
- `done` together with `report` or `minutesLeft`: today a stage is ignored then (`src/bridge/progress.ts:87-93`). The same for the new values is fine, but the spec should say so.

### F9 (low, fixed): The request in `place` and `take` fits only one of their answers

`place` also answers `waiting`, `answered`, `paused` and `unknown`, and `take` also `paused` and `replaced` (`src/bridge/answers.ts:68-93`, `:141-150`). In `waiting` and `paused` it is the user's turn, and `paused` says "begin nothing new". Only `free` and `taken` may ask for reports.

### F10 (low, fixed): No example checks that the reader keeps the place

Spec §4 names the risk: "The place of the reader has to stay." Until now a page was written only when a work had changed, and no example in `Work.feature` scrolls the page. Now it changes while the user reads, and each report makes the page longer above the works below it.

The code looks good: the view gets only the part that differs (`src/editor/editor.js`, `join`), and CodeMirror keeps the line at the top when something above it grows (`@codemirror/view`, `scrollAnchorPos`). I did not try it, also not in VS Code. One example under `Work.PageUpToDate` is enough, see below.

### F11 (low, fixed): A work that waits for the user in the chat looks overdue

`elsewhere` needs a question file whose answers were read (`src/bridge/elsewhere.ts:57-59`). If Claude asks in the chat and the work has no such file, the work stays under "Claude's turn". The page then says "No news for 2 hours" and "Overdue", although Claude waits for the user. The wrong section exists today, but the new lines make it louder. Nothing has to be built for it. One sentence in §4 and in the user guide is enough.

## Proposed spec changes

The wording of the rules is the user's. These are proposals.

§2:

```diff
 - `src/works.ts`, `src/workPage.ts` (collect and show)
+- `src/bridge/dialogue.ts`, `src/bridge/take.ts` (the time at which the answers were read)
 - `claude-plugin/` skill `graspmark` (the same request)
+- `docs/user-guide.md` (what a record holds, what the page shows)
-- `test/features/Work.feature`, `test/features/Bridge.feature`, their steps, `.doc/rules-overview.md` (generated)
+- `test/features/Work.feature`, `test/features/Bridge.feature`, their steps, `test/support/worksOnDisk.ts`, `test/support/bridgeTools.test.ts`, `test/support/workRecord.test.ts`, `.doc/rules-overview.md` (generated)
```

§3:

```diff
-- `progress` takes two new optional values: `report` (one line, at most 100 characters) and `minutesLeft` (a whole number from 1 to 1440).
+- `progress` takes two new optional values: `report` (one line, at most 100 characters) and `minutesLeft` (a whole number from 1 to 1440). A value that breaks a limit refuses the whole call, as for the stage. With `done`, both are ignored. The answer gives the estimated end and the number of the reports, not their texts.
-- The page, only in the section "Claude's turn": `Estimated end: 14:30.`, with ` Overdue.` after that time; `No news for 12 minutes.` from 7 minutes after the last activity; the reports as a list, oldest first, each with its time.
+- The page, only in the section "Claude's turn": `Estimated end: 14:30.`, with ` Overdue.` after that time; `No news for 12 minutes.` from 7 minutes after the last activity, from one hour on in whole hours, from one day on in whole days; the reports as a list, oldest first, each with its time. A time of another day has its date. The picture shows none of this.
-- An estimate that was told before the user's last answers is not shown.
+- `take` notes in the memory when the answers were read. An estimate that was told before is not shown, and none is shown while sent answers are not read.
-- The instructions and the answers of `progress`, `take` and `place` ask: [...]
+- The instructions, the description of `progress`, and the answers `recorded`, `taken` and `free` of `progress`, `take` and `place` ask: [...] The sentences that name only a change of the stage are replaced.
```

An example for §3, as a proposal for F6:

```markdown
### Shop: Export to PDF

Claude has read your answers. Last activity: 2027-03-01 14:20. No news for 12 minutes. Estimated end: 14:30. Overdue.

- **Stage:** Phase 3, implementation (told 2027-03-01 14:05)
- **Tasks:** 🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜ 4 of 11. Next: [Task 5](...)
- **Reports:**
  - 14:10: The tests of the margins are written.
  - 14:20: The margins work, the page size is next.
```

§4:

```diff
-- The instructions are cut after 4,096 characters: the new sentence has to fit.
+- The instructions are cut after 4,096 characters. They have 3,480 today, so 615 are free. `bridgeTools.test.ts` checks the limit.
-- The silence line changes each minute, so the page is written each minute. The place of the reader has to stay.
+- The silence line changes each minute in the first hour, for each quiet work, and the page is written each time. The place of the reader has to stay.
+- If Claude waits for the user in the chat and the work has no question file, the page still shows Claude's turn, with the silence and "Overdue".
```

§5, rows:

```diff
-| `Work.EstimatedEnd` | New | 14:10 with 20 minutes → "14:30"; 14:31 → "Overdue"; waiting for the user → no line | none | `Work.feature` |
+| `Work.EstimatedEnd` | New | 14:10 with 20 minutes → "14:30"; 14:31 → "Overdue"; waiting for the user → no line; told at 14:10, answers read at 14:20 → no line; told at 14:10, `place` at 14:20 → "14:30"; 23:50 with 20 minutes → with the date of the next day | none | `Work.feature` |
-| `Work.Silence` | New | 6 minutes → no line; 7 minutes → "No news for 7 minutes" | none | `Work.feature` |
+| `Work.Silence` | New | 6 minutes → no line; 7 minutes → "No news for 7 minutes"; 59 minutes → "59 minutes"; 60 minutes → "1 hour"; 3 days → "3 days"; 8 days → only the line under "No progress" | none | `Work.feature` |
+| `Work.PageUpToDate` | New example | the reader has scrolled to the last work, and the first work gets a report → the line at the top does not move | none | `Work.feature` |
+| `Work.TextShownAsWritten` | New example | a report `[free](http://example.com)` → shown letter by letter, 0 links | none | `Work.feature` |
+| `Work.RestShown` | New example | a record with a broken list of reports → left out and counted | none | `Work.feature` |
+| `Bridge.ProgressKept` | Changed | only a stage told → reports and estimate stay; a second estimate → replaces the first; report with 101 characters, with two lines or empty → refused, nothing changes; 0, 1441 or 2.5 minutes → refused | none | `Bridge.feature` |
-| `Bridge.ReportsRequested` | New | answer of `take` → asks for a report every 5 minutes | none | `Bridge.feature` |
+| `Bridge.ReportsRequested` | New | answers `taken`, `free` and `recorded` → ask for a report about every 5 minutes; answers `paused` and `waiting` → do not ask | none | `Bridge.feature` |
```

§5, rule texts:

```diff
 Rule: Work.EstimatedEnd
-  The page shows when Claude expects to be done. When that time has passed, the page says that the work is overdue.
+  While it is Claude's turn, the page shows when Claude expects to be done. When that time has passed, the page says that the work is overdue. An estimate from before the user's last answers does not count any more.

 Rule: Bridge.ProgressKept
-  [...] Claude can tell where a work stands, its pull request and its file with tasks. If Claude tells only one of these, the bridge keeps the others as they were. If Claude says that the work has ended, the bridge deletes all three, [...]
+  [...] Claude can tell where a work stands, its pull request, its file with tasks, a report and the minutes that are left. If Claude tells only one of these, the bridge keeps the others as they were. The bridge keeps all reports. If Claude says that the work has ended, the bridge deletes all of this, [...]
```

## Checked and fine

- **Length of the instructions:** 3,480 characters with the sign of the done box filled in, limit 4,096. The description of `progress` has 594.
- **No new record form:** `isRecord` ignores unknown fields (`src/workRecord.ts:42-52`), so an older window shows the work without the new lines. An older bridge builds the record from the five fields that it knows and drops the new ones (`src/bridge/progress.ts:98-106`), as §4 says.
- **Calls one after another:** holds for `progress` and `finish`, the only tools that write records (`src/bridge/server.ts:60-67`, `:148`, `:163`). Another session can still overwrite, as §4 says.
- **A broken list counts as broken:** the record is then left out and counted, like other broken records (`src/works.ts:226-236`; a work with a question file still shows, without its stage), and the next `progress` replaces the record (`src/bridge/works.ts:43-47`).
- **Size of a record:** records have no limit for reading (`src/works.ts:156`). 96 reports of an 8-hour day are roughly 15 KB (estimated, not measured).
- **The picture:** it has no times, so a new report or a new minute does not change its source, and it is not drawn again (`src/workPicture.ts:79-83`).
- **The look every 3 seconds** in the diagram of §6: `LOOK_MS = 3000` (`src/questionPlaces.ts:12`).
- **Section "No progress":** has one line for each work, without the new texts (`src/workPage.ts:85`), as §3 says.
- **Scope:** nothing beyond the request. I found no simpler design that keeps all reports.

## Not checked

- No test, build or VS Code was run. The behaviour of the view in F10 is read from the code only.
- Whether Claude Code really cuts at 4,096 characters: taken from the comment in `src/bridge/instructions.ts:2` and from the test.
- How often Claude follows the request in real sessions. Only the manual check shows it.
- The real data in `~/.graspmark` and `~/.claude` was not opened.
