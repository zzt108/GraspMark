# Tasks: Work Dashboard

The details are in [spec.md](spec.md). Every rule and its examples stand in section 5 there. Facts about today's code: [facts.md](facts.md).

**Decision (user, 2027-01-02):** the page becomes a web page of its own in a tab of VS Code (a webview panel), no longer Markdown in the formatted view. **Why:** the user looks at it all the time and wants a rich page. This replaces the decisions of 2027-01-01 that [spec.md](spec.md), section 1, names.

**Decision (user, 2027-01-02):** not part of it: buttons that change a work, a history of finished works, requests to GitHub, other texts that say "Claude", links for Claude Code in a terminal or in VS Code, an estimate for each task. **Why:** not recorded.

**Baseline (2027-01-02, commit a6775da):** `npm test` green, 9458 passed, 753 skipped, no known failures. The slow tests and `npm run test:skill` did not run: the code has not changed since the last merge.

The old page "Work" stays and works until task 11 replaces it. Each task ends with `npm test`, `npm run lint` and `npm --prefix test run typecheck` green.

## Part 1: what has to hold first

- [x] **1. Trial: a restored webview panel.** Throwaway code, in the test copy of VS Code on the hidden desktop only. Questions: can the extension see and close the tab of a panel that is restored and not shown; how does the tab name the panel's type; does `onWebviewPanel` activate the extension; does the old tab `graspmark-work:/Work.md` close without its file system. No test: the outcome is a fact about VS Code.
  **Verification:** each question has an answer in `facts.md`, and `git status` shows no other change. If a restored tab cannot be found or closed, stop and ask the user.

## Part 2: the bridge stores more

- [x] **2. The harnesses** (`src/harnesses/claudeCode.ts`, `openCode.ts`, `codex.ts`, `index.ts`, `src/harness.ts`): the adapters, their patterns and links, the shape of the stored harness, and the reading of the new entries, where a wrong form counts as missing. Rules `Work.HarnessShown`, `Work.SessionOpened` (unit tests). Fault: an id such as `x&y` gives a link; OpenCode with the variable of Claude Code gets a link to Claude; a name with a line break is kept.
  **Verification:** the new tests are red with each fault put in.
**Decision (agent Claude, approved by the user, 2027-01-02):** a new memory takes over the start and the last Send only if the old one has no other pull request. A call that names no harness keeps the entry from before. **Why:** another pull request is another work, and an unknown caller says nothing about the harness.

- [x] **3. Harness, start and "since when"** (`src/bridge/`: `server.ts`, `memory.ts`, `place.ts`, `handOver.ts`, `take.ts`, `elsewhere.ts`, `progress.ts`, `dialogue.ts`; `src/workRecord.ts`; `test/support/`): `harness`, `started`, `project`, `asked`; all writing tools run one after the other; `elsewhere` reads again before it saves. Rules `Work.HarnessShown`, `Work.StartShown`, `Work.WaitingTime`. Fault: a repeated `hand_over` starts the waiting time again; an old work gets a start; a deleted question file loses the first start; `elsewhere` brings a finished work back.
  **Verification:** the new tests are red with each fault put in.
- [x] **4. Last Send and time needed** (`src/bridge/`: `take.ts`, `handOver.ts`, `elsewhere.ts`, `server.ts`, `answers.ts`, `instructions.ts`; `claude-plugin/`): `sent`, `needs`, the parameter `minutesAfter`, named in the "Next" lines of `place` and `elsewhere`. Rules `Work.Reports`, `Work.EstimatedEnd`, `Bridge.ReportsRequested` (unchanged). Fault: a correction moves `sent.at`; `needs` of the round before counts; the instructions pass 4,096 characters.
  **Verification:** as above, and `npm run test:skill` green.

## Part 3: what the dashboard shows

**Decision (user, 2027-01-02):** `progress` with `done` also ends the memory of the work, if its question file is deleted. **Why:** a later work with the same name would else take over the old start and the last Send. Done with task 5.

**Decision (agent Claude, approved by the user, 2027-01-02):** the old page "Work" already uses the new reports and estimate. A round with a replaced heading shows no waiting time and no time needed. A correction that is sent and not read keeps the estimate from before. `progress` with `done` also ends the memory of a work whose question file was never written, and never that of another pull request. **Why:** one data source for both pages; Graspmark cannot tell which round a replaced heading belongs to; the spec has no other text for these cases.

- [x] **5. The works** (`src/works.ts`): harness, session, start, since when it waits, the reports since the last Send, the five cases of the estimate, project folder and key. Rules `Work.Reports`, `Work.EstimatedEnd`, `Work.WaitingTime`, `Work.LinksOpened` (unit tests in `test/support/works.test.ts`). Fault: a report between Send and reading is lost; `elsewhere` or a correction gives an estimate from the old time; two projects named "Shop" get one key.
  **Verification:** the new tests are red with each fault put in.
- [x] **6. The address of a pull request** (`src/githubAddress.ts`, `works.ts`). Rule `Work.PullRequestLinked`. Fault: a password from the settings of Git stays in the address; `..` or another host gives a link; the settings of a project on a server are read.
  **Verification:** as above.
- [x] **7. Opening a folder** (`src/openFolder.ts`): the setting `graspmark.work.folderProgram` (`package.json`), the checks, `/O /T`, the file manager without the setting. Rule `Work.FolderOpened`. The tests start no program. Fault: a file in the place of the folder is started; a program on a network path is looked for on the disk.
  **Verification:** as above.
**Decision (agent Claude, approved by the user, 2027-01-02):** on a wide tab the overview puts the waiting works on the left and those in progress on the right. The card under the mouse, else the first card in view, stays in its place. A text colour of the theme with too little contrast is moved to 4.5 to 1. "Open the questions" is a filled button on a waiting card. The button "Show earlier reports" turns into "Hide earlier reports". An empty column says so. **Why:** the spec leaves these details open.

- [x] **8. The data of the page** (`src/workPage.ts`, `src/dashboardMessages.ts`): `DashboardPage` with all texts finished, next to the Markdown writer that task 11 removes. Rules `Work.WaitingShown`, `Work.InProgressShown`, `Work.WaitingTime`, `Work.StartShown`, `Work.StageShown`, `Work.Silence`, `Work.NoProgressShown`, `Work.TasksCounted`, `Work.FileNumbered`, `Work.OneWorkOneEntry`, `Work.RestShown`, `Work.TextShownAsWritten`. Fault: a sign that turns the direction stays; 90 minutes are written as minutes.
  **Verification:** as above.
- [x] **9. The page** (`src/dashboard/page.js`, `styles.css`, `src/dashboardHtml.ts`, `scripts/editorBuild.ts`, `.vscodeignore`, `tsconfig.page.json`, `Package.steps.ts`): two columns from 800 pixels, cards, links, reports that unfold, the place of the reader, the policy of the page. Rules `Work.PageReadable`, `Work.TextShownAsWritten`, `Work.PageUpToDate`, in Chromium. Fault: a text becomes HTML; an update moves the card that is read or closes unfolded reports; a text has a contrast below 4.5 to 1.
  **Verification:** as above, and `npm run package` writes a `.vsix` with `dist/dashboard.js` and `dist/dashboard.css`.
- [x] **10. The overview** (`src/dashboard/overview.js`). Rule `Work.OverviewDrawn`. Fault: more than 12 works by name; a click does not bring the card into view.
  **Verification:** as above.

## Part 4: the switch

**Decision (agent Claude, approved by the user, 2027-01-02):** the command is called "Graspmark: Show Work Dashboard", its id stays. An old `Work.md` tab in front becomes the dashboard without taking the focus, one behind another tab is only closed, and a second dashboard tab is closed. The dashboard takes the text size from the settings of the user and of the workspace, not of a single folder. "Reset text size" stays a command of the formatted view only. **Why:** the dashboard belongs to no file, and the spec leaves the rest open.

- [x] **11. The panel in VS Code** (`src/vsCodeWork.ts`, `workWatch.ts`, `extension.ts`, `package.json`): the panel, `ready`, the messages and their targets, old and restored tabs, the text "Work Dashboard". Remove the Markdown page, `src/workPicture.ts` and the part for a page that can only be read (`markdownEditor.ts`, `openDocument.ts`, `messages.ts`, `editor.js`, `View.feature`). Rename `Work.ClaudeTurnShown` to `Work.InProgressShown` and `Work.PageOnlyRead` to `Work.LinksOpened` in `Work.feature`, and move all its examples to the dashboard. Rules `Work.PageUpToDate`, `Work.LinksOpened`, `Work.StatusBarText`, with the `@slow` examples. Fault: an unknown key opens something; two dashboards in one window; a look runs for a tab that is not loaded.
  **Verification:** as above.
- [x] **12. Text size** (`src/textSize.ts`, `vsCodeTextSize.ts`, the page): the size of the formatted view, and Ctrl with the wheel. Rule `Work.PageReadable`. Fault: a size for `[markdown]` is missed; the wheel writes no size.
  **Verification:** as above.
- [ ] **13. Docs:** `docs/user-guide.md` (with "What it stores": the id of a session), `README.md` if it names the page, `.doc/plans-issues.md` (the three wishes and the two things left out), `npm --prefix test run rules:overview`.
  **Verification:** `npm test` green.
- [ ] **14. Guided manual check** (`manual-check.md`), in the installed `.vsix` of the test copy, with generated works, after `npm run test:all`: the four steps of [spec.md](spec.md), section 5. The folder of step 2 has a space and a comma in its path.
  **Verification:** the user has sent the result of each step.
