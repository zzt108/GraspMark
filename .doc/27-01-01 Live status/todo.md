# Live status on the page "Work": tasks

Spec: `spec.md`. Reviews: `spec-review.md`. Fast tests: `npm test`. Skill tests: `npm run test:skill`. Slow tests: `npm run test:all` (only before the PR is ready, or when the user asks).

**Decision (user, 2027-01-01):** one estimate and one list of reports per work; the page shows all reports while the work lasts. **Why:** not recorded.

**Decision (user, 2027-01-01):** Graspmark asks for the reports in its texts; no hook, the user's Claude settings stay. **Why:** it extends the existing rule of the five-minute sign of life.

- [x] **1. The record** (`src/workRecord.ts`): `reports` and `end`, read and checked; a broken list makes the record broken. Rule `Work.RestShown`. Fault: a broken list stops the page, or is shown.
  - **Verification:** `npm test` green, the new example red with the fault.

**Decision (user, 2027-01-02):** `take` notes when the answers were read; an older estimate is not shown. **Why:** the memory had no such time (spec-review.md F1).

- [x] **2. The bridge** (`src/bridge/progress.ts`, `server.ts`, `take.ts`, `dialogue.ts`): `report` (one line, at most 100 characters) and `minutesLeft` (1 to 1440); a value over a limit refuses the whole call; `done` ignores both; the answer gives the end and the number of reports. Rule `Bridge.ProgressKept` (changed). Fault: a refused call changes the record, or a stage alone removes the reports.
  - **Verification:** `npm test` green, `test/support/bridgeTools.test.ts` adjusted to the new answer.

**Decision (user, 2027-01-02):** silence in minutes up to an hour, then whole hours, then whole days; the date only for another day. **Why:** "No news for 8640 minutes" is useless (spec-review.md F2, F7).

- [x] **3. The page** (`src/works.ts`, `src/workPage.ts`): estimated end with "Overdue", the silence line from 7 minutes, the reports oldest first, escaped. Rules `Work.Reports`, `Work.EstimatedEnd`, `Work.Silence`, `Work.TextShownAsWritten`, `Work.PageUpToDate`. Fault: a report makes a link; the place of the reader moves; an estimate shows while it is the user's turn.
  - **Verification:** `npm test` green.
- [x] **4. Ask for the reports** (`src/bridge/instructions.ts`, `answers.ts`, the description of `progress`, the skill in `claude-plugin/`): about every 5 minutes, and before a longer step; only in `recorded`, `taken` and `free`; the instructions stay under 4,096 characters. Rule `Bridge.ReportsRequested`. Fault: a waiting or paused answer asks for work.
  - **Verification:** `npm test` and `npm run test:skill` green.
- [x] **5. Docs:** `docs/user-guide.md` (what a record holds, what the page shows), `npm --prefix test run rules:overview`.
  - **Verification:** `npm test` green.
- [x] **6. Guided manual check** (`manual-check.md`): a real session reports twice; estimate and both reports show; after the silence and the estimate pass, both lines appear.
  - **Verification:** the user has sent the result of each step.

- [x] **7. The example for the place of the reader can turn red (review.md F1).** It scrolls to a heading in the middle and refuses another top line. Tried: with the editor keeping its scroll position in pixels, it is red.
  - **Verification:** `npm test` green.

**Decision (user, 2027-01-02):** every `take` sets the time of the answers, also without new answers; this replaces keeping the old time. **Why:** else the page says "Overdue" for a time in which it was the user's turn (review.md F2).

- [x] **8. Every reading sets the time (review.md F2).** Rule `Work.EstimatedEnd`, two examples.
  - **Verification:** `npm test` green.

**Decision (user, 2027-01-02):** the works under "Claude's turn" keep a fixed order. **Why:** each report would move its work to the top (review.md F3).

**Decision (Claude, 2027-01-02):** the fixed order is by project and work name, numbers as numbers; the opened folder still comes first. **Why:** it needs nothing new in the record.

- [x] **9. A fixed order for Claude's works (review.md F3).** Rule `Work.WaitingShown` (wording).
  - **Verification:** `npm test` green.
- [x] **10. Tests for the tool and for the request (review.md F4).** `test/support/bridgeTools.test.ts`, and the example with a deleted question file.
  - **Verification:** `npm test` green.

- [x] **11. The example for the place of the reader keeps away from its time limit (review.md F6).** It scrolls in steps of an eighth.
  - **Verification:** `npm test` green; the step takes well under 5 seconds.
- [x] **12. An example for the order of Claude's works (review.md F7),** and the two outdated comments.
  - **Verification:** `npm test` green.
