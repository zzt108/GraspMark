# Tasks: the page "Work"

The details are in [spec.md](spec.md). Every rule and its examples stand in section 5 there.

**Decision (user, 2027-01-01):** a Markdown page that Graspmark shows, not a panel in the side bar. Graspmark collects the information itself and does not use `dwf`. **Why:** the user picked this sketch. `dwf` holds the rules of the user's own process, and its code is private (facts.md).

**Decision (user, 2027-01-01):** the page shows the opened folder, and all other projects where a question waits or work runs. **Why:** the user works on several projects at once.

**Decision (user, 2027-01-01):** not part of it: buttons on the page, a history of finished works, requests to GitHub, and any knowledge of `dev-workflow`. **Why:** the page only has to show where each work stands, for each way of working.

**Baseline (2027-01-01, commit 8ee9035):** `npm run lint` without errors, `npm test` green, no known failures. The slow tests did not run: the code has not changed since the last merge.

## Part 1: what has to hold first

**Decision (user, 2027-01-01):** if VS Code does not open the formatted view for a file in memory, Phase 3 stops and the user decides. This replaces the real file as an automatic way out. **Why:** a real file would write names from other projects to the disk (spec-review.md F8).

- [x] **1. Trial: a file in memory.** A throwaway extension outside of the repository, or a throwaway change that is undone. It runs in the test copy of VS Code, only on the hidden desktop (`test/support/ownDesktop.ps1`). Questions: does the formatted view open `Work.md` of a read-only `FileSystemProvider` with the scheme `graspmark-work`; does it fill itself again after a restart; does a change of the file reach the open page; what do the plain text and the other way back do. No test: the outcome is a fact about VS Code.
  **Verification:** each question has an answer in `facts.md`, and `git status` shows no other change. If the page does not open or stays empty after a restart, stop and ask the user.
  **Done:** the page opens, follows each change and fills itself after a restart; see "Trial: a file in memory" in `facts.md`. Task 12 needs the activation `onFileSystem:graspmark-work`: without it, the page shows an error after a restart. Task 11 has to stop typing and tick boxes itself: VS Code lets both into the document, without a message.

**Decision (user, 2027-01-01):** the formatted view hides the backslash of an escape in every document, and shows it while the cursor is beside it. **Why:** names from other projects are escaped, and the page has promised to show them letter by letter. Other Markdown viewers hide it too (spec-review.md F3).

- [x] **2. The hidden backslash.** `src/editor/preview.js`: a drawing for the node `Escape`. The new wording and the new examples of `View.MarksAtCursor` in `test/features/View.feature`. Fault caught: a backslash before a letter or in code disappears, or the hidden one cannot be reached with the cursor.
  **Verification:** `npm test` green; the new examples fail without the drawing.
  **Done:** also in `src/editor/tables.js`, because drawn tables write their cells themselves and would have kept the backslash. A cell now knows the place of each letter in the source, so a click still finds the right one (example in `View.TableClicked`). Unchanged: a backslash at the end of a line stays visible, and copied text is the Markdown, with its backslashes.

## Part 2: the bridge

**Decision (user, 2027-01-01):** Claude tells the stage and the file with the tasks, and Graspmark counts the tasks. **Why:** a count that Claude tells would be out of date after each task.

**Decision (Claude, approved by the user, 2027-01-01):** a record is found by the project and the pull request first, then by the name, as in `place`. It keeps its first name. **Why:** `progress`, `finish` and the page have to find the same record, and a later work must not write over it (spec-review.md F4).

- [x] **3. The record of a work.** New `src/workRecord.ts`: the form, the reading of a record, the name of its file, and the one function that finds the record of a work. `src/bridge/git.ts` and `src/bridge/project.ts`: the list of the linked working trees. What the host needs from `src/bridge/memory.ts` and `src/bridge/dialogue.ts` becomes an export. Unit tests in `test/support/`. Fault caught: a second name with a known pull request makes a second record, or a broken record is taken for one of a newer form.
  **Verification:** `npm test` green, also with a real linked working tree in a temporary folder.
  **Done:** the disk part is a file of its own, `src/bridge/works.ts`, because both `progress` and `finish` use it. The page finds the record of a work with `recordsOfWork`: the first one counts. While a project has a record of a newer form, `progress` refuses every call for this project, as the memories do.
- [x] **4. The tool `progress`.** New `src/bridge/progress.ts`, and `src/bridge/server.ts`, `src/bridge/answers.ts`, `src/bridge/instructions.ts`: the inputs, the refusals, the names of the other works, and the reminders in the answers of `take` and `place`. `Bridge.ProgressKept` in `test/features/Bridge.feature`, without its examples for `done` and `finish`. `test/support/bridgeTools.test.ts` expects seven tools. Fault caught: a call with only a pull request deletes the stage, or a file outside of the project is accepted.
  **Verification:** `npm test` green; the instructions stay below 4,096 characters.

**Decision (user, 2027-01-01):** `progress` refuses `done` while the question file alone would keep the work under "Claude's turn", and names `finish`. If the user has deleted the question file, `done` works. **Why:** each work with questions ends in one way, and its question file gets the outcome (spec-review.md F6).

**Decision (user, 2027-01-01):** a finished work leaves the page also if an older session has finished it, or if the deletion has failed once. **Why:** otherwise it would stay there for up to 30 days (spec-review.md F5).

**Decision (Claude, approved by the user, 2027-01-01):** the end of a work deletes every record that fits, by its pull request or by its name, not only the one that counts. **Why:** else an older record of the same work would come back on the page.

- [x] **5. The end of a work.** `done` in `src/bridge/progress.ts`. `src/bridge/finish.ts` deletes the record after the closing page is written and before the state `finished` is saved, and its refusal for a deleted question file names `progress` with `done`. One bridge carries out `progress` and `finish` one after the other. The other examples of `Bridge.ProgressKept`. Fault caught: `progress` writes a record back that `finish` has just deleted, or `done` and `finish` send Claude to each other for ever.
  **Verification:** `npm test` green, also with both tools called at the same time.
  **Done:** the rows of the table in `spec.md` §3 are the function `standOf` in `src/bridge/dialogue.ts`, and the page uses it too.

## Part 3: the content of the page

- [x] **6. Counting the tasks.** New `src/taskList.ts`. `Work.TasksCounted` in the new `test/features/Work.feature` and `test/features/steps/Work.steps.ts`, the examples for the count, the title and the line. Fault caught: a task in a code block or the done box counts, or Windows line ends move the line of the link.
  **Verification:** `npm test` green.

**Decision (user, 2027-01-01):** a question that waits for the user always stands under "Waiting for you", also if the user has changed its heading. The first row of the table in `spec.md` §3 that fits counts. **Why:** else the question is not counted in the status bar, and disappears after 30 days (spec-review.md F2).

**Decision (Claude, approved by the user, 2027-01-01):** the texts of the page that `spec.md` does not give: "No work of the opened folder is known.", "No work is known.", and "The data of 1 work cannot be read and is left out. An update of Graspmark can help." The link "Open the questions" stands only under "Waiting for you". **Why:** the page needs a sentence for each of these cases, and under "Claude's turn" there is nothing to answer.

- [x] **7. What waits for the user.** New `src/works.ts` (the list) and `src/workPage.ts` (the Markdown, with all foreign texts escaped): the rows 1 to 3 and 5, source 2, the order, the line for an opened folder without a work. `Work.WaitingShown` and `Work.TextShownAsWritten`, the second one in the real page in Chromium. Fault caught: a name makes a link or an image, or a round that waits is shown as Claude's turn.
  **Verification:** `npm test` green; each of the 8 rows has an example after task 8.

**Decision (user, 2027-01-01):** a work that is Claude's turn moves to "No progress for more than 7 days" after 7 days without activity, and is not shown after 30 days. **Why:** nobody ends a work whose session was closed, and the list would grow for ever.

**Decision (user, 2027-01-01):** "Send" counts as an activity. **Why:** else a question that is answered after 31 days disappears at the moment of "Send", before Claude has read the answer (spec-review.md F1).

- [x] **8. What Claude works on.** `src/works.ts` and `src/workPage.ts`: the rows 4 and 6 to 8, the records, the stage, the tasks, the last activity, the 7 and the 30 days, with a false clock. `Work.ClaudeTurnShown`, `Work.StageShown`, `Work.NoProgressShown`, and the last examples of `Work.TasksCounted`. Fault caught: a save in VS Code sets the time of a file to 1990 for a moment, and the work leaves the page; or a record that an old bridge has left shows a finished work.
  **Verification:** `npm test` green.
  **Done:** a deleted question file makes no entry of its own. If the work has a record, the page shows it under "Claude's turn", and the last change of the memory still counts as an activity.
- [x] **9. Data that cannot be read.** `src/works.ts`: a newer form, a broken file in two looks in a row, paths to a server, other files in the two folders. `Work.RestShown`, and the new example of `Privacy.NoDocumentTextInLogs`. Fault caught: one broken file empties the page, the small file of the command `wait` counts as left out, or a server is asked.
  **Verification:** `npm test` green.
  **Done:** a broken memory counts only if it is the last one of its question file. An older one hides no work.
- [x] **10. The look.** `src/works.ts`: reads only what has changed, goes on after a failed look, keeps the last result for one look while a file is empty. `Work.PageUpToDate`. Fault caught: a look that fails is the last one, or each look reads all files.
  **Verification:** `npm test` green; an example counts the files that were read.
  **Done:** the reading of changed files is a file of its own, `src/knownFiles.ts`. A file that is missing for one look keeps its last result too, because some programs save by deleting and renaming. Task 12 uses `WorksLook` and `keepLooking` of `src/works.ts`, and `pageWriter` of `src/workPage.ts`. Without the two folders of the bridge, only a look for the page gives the question files of the scripts (task 12).

## Part 4: the page in VS Code

**Decision (Claude, approved by the user, 2027-01-01):** on the page, the buttons of the toolbar that change the text are grey. **Why:** they would do nothing there.

- [x] **11. A page that can only be read.** `src/markdownEditor.ts`, `src/openDocument.ts`, `src/editor/editor.js`, `src/editor/styles.css`: a state of its own for "only read". `Work.PageOnlyRead`. Fault caught: a button of the toolbar or a tick box still changes the text, or a link with `#` goes to no place.
  **Verification:** `npm test` and `npm run check:page` green.
  **Done:** the page gets the message `onlyRead` before its first text. The host refuses each message that would write, because VS Code does not refuse it by itself. The buttons of the toolbar that change the text are grey there.

**Decision (user, 2027-01-01):** a small text in the status bar opens the page, and a setting turns it off. It also appears if Claude uses the bridge for the first time while VS Code runs. **Why:** the user wants to see without a click how many works wait (spec-review.md F7).

**Decision (user, 2027-01-01):** if the bridge was never used on a computer, the open page still shows the waiting questions of the scripts. The status bar stays empty there. **Why:** else the page says "No work is known." while a question waits.

**Decision (Claude, approved by the user, 2027-01-01):** the page opens as a lasting tab, and the command goes to the tab that is open, also in another group. The setting counts for all projects of the user. **Why:** else the first link that the user opens would replace the page, and a second click would open it twice.

- [x] **12. The page, the command and the status bar.** New `src/vsCodeWork.ts`; `src/vsCodeQuestions.ts` tells which question files it knows; `src/extension.ts`; `package.json` with the command `graspmark.showWork`, the setting `graspmark.work.statusBar` and the activation. `Work.StatusBarText`. The existing tests that list the settings and commands get the new ones. Fault caught: the text stays away on a new computer until VS Code starts again.
  **Verification:** `npm test` and `npm run lint` green.
  **Done:** the decision when to look lies in `src/workWatch.ts`, without VS Code, so that the fast tests reach it. `src/vsCodeWork.ts` holds only what needs VS Code.
- [x] **13. The slow examples.** The four examples with `@slow` of `spec.md` §5: the click on the text, a typed letter, the restart, a real bridge. They use the existing hidden desktop and no clipboard. Fault caught: the package lacks a part, or the page stays empty after a restart. Then `npm --prefix test run rules:overview`.
  **Verification:** `npm run test:all` green (4 to 5 minutes), and no window on the user's screen.
  **Done:** six examples in one window of its own. They found a fault that the fast tests cannot see: VS Code asks for the state and for the content of the page side by side, so both have to wait for the first look.

## Part 5: the picture and the signs

**Decision (user, 2027-01-01):** a picture at the top of the page gives an overview of the works. There is no picture for each single work. **Why:** the user wants diagrams and a page that is nice to look at. Many pictures would make the page long and say hardly more than the line beside them.

**Decision (user, 2027-01-01):** the three headings get a sign, and the tasks get a bar of ten squares, rounded down. **Why:** the same wish; it costs little.

- [x] **14. The signs and the bar.** `src/workPage.ts`: the signs in the headings, and the bar before the number of the tasks (`spec.md` §3, "The picture and the signs"). `Work.TasksCounted`. Fault caught: the bar is full although a task is open.
  **Verification:** the examples of `Work.feature` green, and a link to a heading of the page still works.
  **Done:** the sign stays out of the name of a heading, but the space behind it becomes a `-`, as on GitHub. So the link is now `#-waiting-for-you`.

**Decision (Claude, approved by the user, 2027-01-01):** in the picture, the empty squares are darker than in the sample of round 11. The project and the name of a work are cut at 40 characters each. The box "and 2 more" is grey. **Why:** the formatted view turns the lighter grey black, and a long project name must not hide the name of the work.

- [x] **15. The picture.** New `src/workPicture.ts`, without VS Code: the source of the picture, used by `src/workPage.ts`. `Work.OverviewDrawn`, and the new examples of `Work.TextShownAsWritten`, drawn by the real PlantUML in Chromium. Fault caught: a name from a strange project changes the picture, or asks for a file.
  **Verification:** `npm test` green, then `npm --prefix test run rules:overview`, then `npm run test:all` green (4 to 5 minutes), and no window on the user's screen.
  **Done:** tried out in the pinned engine. `<U+003C>` is shown letter by letter with four or five digits, not with six, so a sign beyond U+FFFF is written as its two halves. U+E100 to U+E1FF, U+FFFE and U+FFFF have no form that works and become "�". PlantUML draws the last box of the left column at the top, so the source names the sections from the bottom. The empty squares are `#6b6b6b`: the formatted view turns the lighter `#9e9e9e` of the first sample black, because its contrast is too low for a text.

## Part 6: documents and the last check

- [x] **16. Documents and the skill.** `docs/user-guide.md`, `README.md`, `NOTES.md`, `CLAUDE.md`, and one paragraph in `claude-plugin/skills/graspmark/SKILL.md`: when Claude calls `progress`. No test: the texts hold no logic.
  **Verification:** `npm run test:skill` green (about 2 minutes), and the setting, the command and the tool have the same names everywhere.
- [x] **17. Guided manual check (manual, with the user).** A round in the question file, and `manual-check.md` as the record. The test copy of VS Code with the package, and `GRASPMARK_HOME` with a copy of `~/.graspmark`. It shows the three points of `spec.md` §5: the page is easy to read in a light and a dark theme, a new Claude session tells its stage by itself, and with the real projects nothing wrong is on the page.
  **Verification:** the user has pressed "OK" in each step, and the record of the stage in the copied folder has the time of the new session.

**Decision (Claude, approved by the user, 2027-01-01):** a fault in the colours of diagrams, which the user reported during the manual check, is repaired in this feature. **Why:** the page "Work" has such a picture too, and it stays open behind other tabs while it changes.

- [x] **18. A diagram drawn behind another tab stays readable.** `src/editor/diagramFrame.js`, `src/editor/readableDrawing.js`. Cause: VS Code takes a covered view out of the layout, so nothing in it has a size. Graspmark did not find the box behind a text, took the dark background for it, and painted dark text white. Now the view draws only while it is in the layout, and draws again if it was covered meanwhile. Fault caught: a diagram arrives, or is being drawn, while another tab covers the view. `Diagram.TextReadable`, three new examples.
  **Verification:** the new examples red without the repair and green with it, `npm test` green, and the same in a real VS Code.
  **Bug class:** made impossible by these examples.

## Part 7: the findings of the QA review

**Decision (user, 2027-01-01):** F1, F2, F3 and the missing example of F6 are repaired now. For F5 and F7 only the texts change. For F4, `finish` gets one sentence with the way out, and the rest goes into the backlog. **Why:** the repairs are small, the lost value of F5 is rare and can be told again, and the circle of F4 is older than this feature.

**Decision (Claude, approved by the user, 2027-01-01):** if two question files fit to one record, the one with its pull request gets it, and the other one shows no stage. **Why:** the pull request comes before the name everywhere else.

- [x] **19. Repair the rare cases (review.md F1, F2, F3, F6).** F1: the frame tells whether the drawing had a size while its colours were checked, and the view draws again if not, at most three times more. F2 and F3: `allRecordsOfWork` in `src/workRecord.ts`, used by the bridge and the page. F6: two examples of `Work.StageShown`. Fault caught: a cover only during the check; a second record that stays after the end; one record shown under two works; the pull request of an older record counts.
  **Verification:** the new examples of F1, F2 and F3 red before the repair and green after it. Those of F6 red if the pull request of the record always counts. `npm test` green.
  **Bug class:** of F1, noticed by the new example of `Diagram.TextReadable`. This also corrects the words "made impossible" in task 18.
- [x] **20. The way out, and the texts (review.md F4, F5, F7).** The answer "replaced" of `finish`, `spec.md`, `manual-check.md` and the backlog. Fault caught: `finish` names only `place`, so the work cannot be ended.
  **Verification:** the new example of `Bridge.ProgressKept` red before the repair and green after it. `dwf lint` finds no problem.

## Part 8: the findings of the last reviews

**Decision (user, 2027-01-01):** all gaps in the tests are closed now (test-quality.md F1 to F5). **Why:** the user took the recommendation.

**Decision (user, 2027-01-01):** of the three rare cases, F8 and F9 of review.md are repaired. F10 is only described in `spec.md` §4. **Why:** F10 loses only a stage that Claude can tell again.

- [x] **21. The missing examples (test-quality.md F1, F2, F3, F4, F5; review.md F11).** F1: a slow example with a question file of the scripts in the real VS Code. F2: the check for an asked file gets a scenario in which the picture is drawn. F3: the page sends "send" first, in a text with a done box. F4: the button "Bold" is grey. F5: `done` is refused in all three states of Claude's turn, and accepted while Claude needs the user elsewhere. F11: no second record is left after the end. Fault caught: VS Code gives the page no question files; the picture asks for a file; the host sends a page that can only be read; the buttons are not grey; one of the three states is forgotten; only the newest record is deleted.
  **Verification:** each new example red with its fault, and `npm test` and `npm run test:all` green.
- [x] **22. Repair two rare cases (review.md F8, F9), and describe the third (review.md F10).** F8: the end is refused if any question file of the work shows a turn of Claude, not only the first one. F9: a name gets no record whose pull request belongs to another question file. Fault caught: `done` ends a work that the page still shows; the stage stands under the wrong work.
  **Verification:** the new examples red before the repair and green after it. `npm test` green.
  **Bug class:** noticed by the new examples of `Bridge.ProgressKept` and `Work.OneWorkOneEntry`. One function decides which question files belong to a work (`dialoguesOfWork`), and one which records (`allRecordsOfWork`).

**Decision (user, 2027-01-01):** the four rules that stand twice get one place each (dry-solid.md F1 to F4). F5 and F6 go into the backlog, F7 to F9 are dropped. **Why:** the user took the recommendation.

- [x] **23. One place for each rule (dry-solid.md F1, F2, F3, F4).** `dialoguesOfWork` and `TURN` in `src/bridge/dialogue.ts`, `STOPPED_DAYS` in `src/workRecord.ts`, `LONGEST_STAGE` in the description of the tool, `liesIn` in `src/questionPlaces.ts`. No new test: the behaviour stays the same.
  **Verification:** `npm test`, `npm run lint` and the type checks green.

**Decision (user, 2027-01-01):** six rules and the head of `Work.feature` get a clearer text. The examples about names and pull requests move to a rule of their own, `Work.OneWorkOneEntry`. The rows "Table" and "Task list" of "The user tries to change the page" are deleted. **Why:** test readers got 3 of 14 questions wrong, and a grey button gets no click, so the row "Bold" catches the same fault.

- [x] **24. The texts of the rules (test-quality.md F7).** `Work.feature`, `Bridge.feature`, `spec.md` §5 and the overview.
  **Verification:** the texts are the same in the feature files and in `spec.md`. `dwf lint` finds no problem.

**Decision (user, 2027-01-01):** test-quality.md F6 and F8 go into the backlog. A test that waits a fixed time has to end as inconclusive, not green, if the time is over and there is no result. **Why:** else it can be green by mistake.

## Part 9: the findings of the second re-review

**Decision (user, 2027-01-01):** F12 of review.md is repaired, the two wrong sentences are corrected, and the missing example is written. **Why:** the user took the recommendation.

- [x] **25. The last small points (review.md F10, F12; test-quality.md F9, F10).** `checkEnd` in `src/bridge/progress.ts`, `Bridge.feature`, `spec.md` §4 and §5. Fault caught: `done` is refused because of the question file of another work; the name comes before the pull request.
  **Verification:** the example of F12 red before the repair and green after it. The fault of test-quality.md F10 (the sorting in `dialoguesOfWork` is missing) turns `test/support/dialoguesOfWork.test.ts` red. The example alone notices it only in some runs, because the order of the files on the disk depends on the path. `npm test` and `npm run test:all` green.
  **Done:** the first slow run had 407 red tests, because one test window got stuck in its preparation (`openLinks` in `test/window/realVsCode.ts`), as once before in "Guided tests". The cause is not proven: probably a lost key. The preparation now presses the keys again while there is no second group. This changes no expected value.
  **Bug class:** noticed by the new example of `Bridge.ProgressKept`. It corrects a part of the repair of F8 in task 22.

After this feature: a line in the `dev-workflow` skill that names `progress` at the start of each phase. It lies in another repository.
