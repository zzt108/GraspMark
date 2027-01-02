# Work Dashboard

Input: [the wishes](<001 Work dashboard.md>). Facts and trials: [facts.md](facts.md). Options and critics: [roast.md](roast.md).

## 1. Context & Goal

The page "Work" shows where each piece of work stands, for all projects on the computer. Today it is a Markdown text in the formatted view. It becomes the **Work Dashboard**, a web page of its own in a tab of VS Code (a webview panel), because the user looks at it all the time and wants a rich page.

- **Two columns:** "Waiting for you" on the left, "In progress" on the right. If the tab is less than 800 pixels wide, they stand below each other. Each work has a card with a coloured edge: yellow for waiting, blue for in progress.
- **Each card** shows the work, the harness that does it (the program in which the AI runs, such as Claude Code, OpenCode or Codex), its state, links, start, estimate, stage, tasks with a progress bar, and the reports since the last Send.
- **Links open with a plain click:** the questions, the session of the harness, the next task, the pull request on GitHub, and the folder of the project.
- **The overview at the top** stays a picture in the manner of a mind map. A click on a work goes to its card.
- **Below the two columns,** over the full width, stand the works without progress, one line each, and the line that says how many works are left out.
- **The text size** follows the setting of the formatted view, and Ctrl with the wheel changes it, as on the page of today. The dashboard has no buttons "A-" and "A+".

Two bugs of today end with it: the finish is missing for works that wait for the user, and the reports never start again.

This replaces these decisions of 2027-01-01: the page is Markdown in the formatted view, all reports stay while the work lasts, reports and estimate are left out for a work that waits. These stay: no buttons that change a work, no history of finished works, no requests to GitHub, one estimate and one list of reports for each work, a fixed order by name in the column "In progress".

**Not in this feature:** other texts that say "Claude", such as the first line of a question file; links for Claude Code in a terminal or in VS Code; an estimate for each task.

## 2. Affected Files

New:

- `src/harnesses/claudeCode.ts`, `openCode.ts`, `codex.ts`: one adapter for each harness, with its name in the handshake, its title, how the id of its session is read, the pattern of the id, and the link. Bridge and host import them.
- `src/harnesses/index.ts`: the interface `HarnessAdapter`, the list of the adapters, and the choice by the name from the handshake
- `src/harness.ts`: what the bridge stores of a harness, and the function that reads the new entries of a memory or a record. Shared by bridge and host.
- `src/githubAddress.ts`: the address of a pull request from the text of `.git/config`
- `src/openFolder.ts`: the checks and the start of the program that opens a folder
- `src/dashboardHtml.ts`: the HTML of the page and its policy
- `src/dashboard/page.js`, `src/dashboard/overview.js`, `src/dashboard/styles.css`: the page itself, without a library
- `src/dashboardMessages.ts`: the types of the messages between host and page

Changed:

- `src/bridge/dialogue.ts`, `place.ts`, `handOver.ts`, `take.ts`, `elsewhere.ts`, `progress.ts`, `server.ts`, `memory.ts`: start, last Send, since when the user has the turn, harness, time needed after the answers
- `src/bridge/answers.ts`, `instructions.ts`: the "Next" lines of `place` and `elsewhere` name `minutesAfter`, else a harness forgets it. `INSTRUCTIONS` has about 450 signs left (3,636 of 4,096).
- `src/extension.ts`: gives the address of the extension and the text sizes to the dashboard
- `src/workRecord.ts`, `src/works.ts`: read the new entries and the settings of Git
- `src/workPage.ts`: gives the data of the page with finished texts, no Markdown any more
- `src/workWatch.ts`, `src/vsCodeWork.ts`: a webview panel instead of the file in memory
- `src/markdownEditor.ts`, `src/openDocument.ts`, `src/messages.ts`, `src/editor/editor.js`: the part for a page that can only be read goes away, because only the page "Work" used it
- `src/textSize.ts`, `src/vsCodeTextSize.ts`: the text size also for a page without a document
- `scripts/editorBuild.ts`, `.vscodeignore`, `tsconfig.page.json`, `package.json`: build, package and check `dist/dashboard.js` and `dist/dashboard.css`; the new setting; the title of the command; the activation event `onWebviewPanel` of the dashboard in the place of `onFileSystem:graspmark-work`
- `claude-plugin/` (the skill names the new parameter), `docs/user-guide.md`, `README.md` if it names the page
- `test/features/Work.feature`, `Bridge.feature`, `View.feature` (the scenario "The buttons ask for a step in a text that can only be read" goes away) with their steps, `test/features/steps/Package.steps.ts`, `test/window/`, `.doc/rules-overview.md`
- `test/support/`: `worksOnDisk.ts`, `bridgeOnDisk.ts`, `bridgeClient.ts`, `bridgeAsScript.ts`, `twoBridges.ts`, `fakeSizes.ts`, `questionFile.ts`, and the tests `bridge`, `bridgeServer`, `bridgeTools`, `works`, `workRecord`. `bridgeOnDisk.ts` passes on the variables of the computer, so the tests set `CLAUDE_CODE_HOST_SESSION_ID` themselves.
- `test/browser/editorPage.ts`: the part for a page that can only be read
- `.doc/plans-issues.md`: the three entries of the wishes, and the two things that are left out

Deleted: `src/workPicture.ts` and its tests.

## 3. Architecture & Data Flow

**What the bridge stores.** All new entries are optional, so old files stay valid and the number of their form stays. A new entry with a wrong form counts as missing, and the rest of the file counts. An old bridge drops the new entries from a record, but keeps them in a memory. So `sent` and `needs` name their round, and count only for it.

- `harness: { name, client, session?, told }` in the memory of a question file and in the record of a work. These answers write it: `free` of `place`, a round that `hand_over` has handed over, `taken` of `take`, `written` of `elsewhere`, and `recorded` of `progress`. The entry with the later `told` counts.
- `started` in both: the time of the first call for this work. The bridge sets it only when it makes the file. The earlier one counts. If the memory or the record of a work has none, the work is an old one, and the card shows no start.
- `project` in the memory: the main folder, which until now only the record had.
- `asked` in the memory: the time since when the user has the turn. `hand_over` sets it for a new round, and a repeated call keeps it. `elsewhere` sets it at each call.
- `sent: { round, pr?, at }` in the memory: the time of the first Send of a round. `take` sets it only if the stored one is of another round, so a correction does not change it. The time is that of the question file before the bridge writes its first line, or the time of `take` if the file is older than `asked`. Without an entry for the last round that was read, `readAt` counts.
- `needs: { round, pr?, minutes }` in the memory: the time that the harness needs after the answers. `hand_over` and `elsewhere` get the optional parameter `minutesAfter` (1 to 1440). Each of these calls replaces the value, also by nothing.

A new memory takes `started` and `sent` over from the last memory of the same work that is not finished. So a deleted question file does not bring old reports back.

All tools that write run one after the other in a bridge. Before `elsewhere` saves, it reads the memory again and changes only its own entries. It saves nothing if the work is finished or has a new round. Two bridges can still write in the same moment, as today. Then the later one wins.

**Ports and adapters.** `HarnessAdapter` has `client` (the name in the handshake), `title`, `sessionOf(call)`, which gets the environment and the `_meta` of the call, `session` (the pattern of an id) and `linkOf(id)`. `server.ts` and the host know only the interface. An unknown harness has no adapter: its `title` or else its `name` from the handshake is shown, on one line and with at most 40 characters, and it has no link. The patterns: `local_` and a UUID for Claude Code, `ses_` and 1 to 64 letters and digits for OpenCode, a UUID for Codex.

**The estimate of a work,** the first that fits:

1. It waits for the user: "Claude Code needs about 40 minutes after your answers", from `needs`.
2. The first answers of a round are sent and not read: the same text without "after your answers".
3. It is in progress, and `progress` has told an end after the last reading: "Estimated end: 18:50", later with "Overdue".
4. It is in progress, without such an end, but with `needs`: the time of `readAt` plus `needs`. So the time counts from the last reading, also after a correction and after `elsewhere`.
5. Else: "No estimate".

From 60 minutes on, the text has hours: "about 1 hour 30 minutes", "about 24 hours".

**The reports:** those told after `sent.at`, so from the first Send of the last answered round on, also while the work waits for the next answers. A correction of answers that were sent before does not shorten the list (user, 2027-01-02). While the first answers of a round are sent and not read yet, the time of the question file counts. A work without any Send shows all its reports.

**Host to page.** `works.ts` collects, as today. `workPage.ts` turns it into `DashboardPage`: plain data in which all texts are finished, with the durations. Control signs and signs that change the direction of writing are taken out there. The page is told only if the data differs, or if the page says `ready`. VS Code throws a hidden page away, so `ready` comes again each time it is shown. The answer is the last data of a look for the page. If there are none, the host looks at once, and until then the page says "Looking for works...".

**Page to host.** The page never sends an address. It sends `{ type: 'open', key, what }` with `what` one of `questions`, `session`, `task`, `pullRequest`, `folder`. The host looks the work up in its last data and builds the target itself. An unknown key opens nothing. The key is a hash of the path of the question file, or else of the full path of the project and the name of the work.

**The targets:**

- `questions`, `task`: as a link in the formatted view does today (`src/openLink.ts`).
- `session`: the adapter of the known `client` builds the address, if the id fits its pattern exactly.
- `pullRequest`: `https://github.com/<owner>/<repository>/pull/<number>`, from `remote "origin"` in `.git/config` of the main folder. The forms `https://`, `git@github.com:` and `ssh://git@github.com/` count, a user name or password in it is never taken over. Owner and repository hold only letters, digits, `-`, `_` and `.`, and are not `.` or `..`. Any other host or form: only the number, no link. `works.ts` reads the file, only for a work with a pull request and a project that is not on a network path, and keeps only owner and repository.
- `folder`: the setting `graspmark.work.folderProgram` names an `.exe` with its full path. Its scope is `machine`, so a project cannot set it and Settings Sync leaves it out. Without it, `vscode.env.openExternal` gives the folder to the file manager of the system. Total Commander (`TOTALCMD.EXE`, `TOTALCMD64.EXE`) also gets `/O /T`, so that it opens a tab in the window that is open.

**The page.** It changes only the elements whose text differs. Foreign text is set only with `textContent`. It keeps the unfolded cards and the place of the topmost visible card with `setState`, so they come back after the tab was hidden and after a restart. The policy is `default-src 'none'` with one nonce for the script and the style file of the extension: no images, no network. `localResourceRoots` is only `dist`, and links with commands stay off.

**An old tab** with the address `graspmark-work:/Work.md` is closed at the start, in both views. If it was in front, the dashboard opens in its group.

**A restored tab** of the dashboard has no panel until it is shown. If the user opens the dashboard before, Graspmark closes this tab and opens the dashboard in its group. So there is only one. No look runs for a tab that is not loaded.

## 4. Edge Cases & Risks

- **Foreign texts:** names, reports and titles of tasks come from other projects. They are never HTML, never an address and never part of a command.
- **Starting a program:** only from the setting, only an existing `.exe` with a full local path, without a shell, with the folder as one argument of its own. The folder has to be a local folder that exists, and a file is refused, because Windows would start a program in the place of the folder. This holds also without the setting. Network paths are refused before the first look at the disk. If the folder is missing or the program does not start, a message says so.
- **Session links:** the one for Claude Code is not documented and can stop working with an update. Then the app opens something else or nothing, and the rest of the card works. If no program is registered for a link, Windows or VS Code says so.
- **A session inside another one:** a harness that Claude Code has started inherits its variables. The variable counts only for `claude-code`. A second Claude Code in the same app session leads to that app session.
- **Two harnesses on one work:** the last one that called counts. If the last one has an old bridge, the card still names the one before, and nothing can notice it.
- **Links to GitHub:** a submodule has no link, because its `.git` is a file. In a fork, the link leads to the fork.
- **The user corrects answers and sends them again:** the list of reports goes on. It starts again only with the first Send of the next round.
- **Many reports:** the card shows the last 3, the others unfold. The file keeps all until the work ends.
- **A look fails or a file is half written:** the last page stays, as today.
- **The page is hidden:** the host goes on looking only while the tab exists, as today. A selected text gets lost when the tab is hidden.
- **Two windows of VS Code:** each has its own dashboard. Nothing is shared but the files of the bridge, which the dashboard only reads.
- **Privacy:** the id of a session is stored in `~/.graspmark`. It goes into no log and into no message of an error. The user guide names it under "What it stores".

## 5. Verification Strategy — Rules & Examples

Example Mapping: yes (user, 2027-01-02). Feature file for all: `test/features/Work.feature`. In the examples "Claude" stays the name of the agent, and its harness is Claude Code if nothing else is said.

| Rule ID | State | Examples (input → expected) | Open questions |
| --- | --- | --- | --- |
| Work.WaitingShown | Changed | question waits → card under "Waiting for you"; the other examples of today stay | none |
| Work.WaitingTime | New | asked 25 minutes ago → "Waiting for 25 minutes"; 0 minutes → "Waiting for less than a minute"; 2 hours 10 → "Waiting for 2 hours"; waits in the terminal → the same from that call on; `hand_over` again after 25 minutes → still 25; paused after sending, file of the scripts, or round of an old bridge → no line; a work that has waited longer, with an earlier activity → stays below | none |
| Work.InProgressShown | Changed, was Work.ClaudeTurnShown | answers sent → card under "In progress"; the other examples stay with the new title | none |
| Work.HarnessShown | New | `claude-code` → "Claude Code"; `opencode` → "OpenCode"; `codex-mcp-client` → "Codex"; `my-agent` with the title "My Agent" → "My Agent"; OpenCode goes on with a work of Claude Code → "OpenCode"; old work → "The agent" in sentences; name with 60 characters and a line break → one line, 40 characters; file of the scripts → "The agent"; entry with a wrong form → "The agent", and its reports stay | none |
| Work.SessionOpened | New | Claude Code with `local_1b…` → `claude://code/continue?session=local_1b…`; OpenCode with `ses_d2…` → `opencode://session/ses_d2…`; Codex with a UUID → `codex://threads/…`; id `x&y` → no link; OpenCode with the variable of Claude Code → no link to Claude; Claude Code in a terminal → no link; unknown harness → no link | none |
| Work.StartShown | New | first call at 09:00, asked at 09:20 → "Started 09:00"; next day → with the date; old work → no line; old work, first call of a new bridge → no line; question file deleted and a new round → the first start | none |
| Work.Reports | Changed | reports at 09:05 and 09:10, Send, report at 09:30 → only 09:30; waiting → shown; the user corrects an answer and sends again at 09:40 → still the report of 09:30; the next round is asked → still shown; the next round is answered → empty; 5 reports → the last 3 and the button "Show earlier reports"; Send at 10:00, report at 10:02, read at 10:05 → 10:02 is shown; no Send yet → all; round answered through an old bridge → the list starts at this reading; question file deleted → old reports stay away | none |
| Work.EstimatedEnd | Changed | waits, 40 minutes told → "Claude Code needs about 40 minutes after your answers"; nothing told → "No estimate"; answers read at 14:00, 40 needed → "Estimated end: 14:40"; 14:41 → "Overdue"; sent and not read → "Claude Code needs about 40 minutes"; read at 14:00, 60 minutes told at 14:10 → 15:10; then a correction read at 14:20 with 40 needed → 15:00; `elsewhere` with 30, ready at 15:30 → 16:00; the 40 minutes were told for the round before → "No estimate"; 90 minutes → "about 1 hour 30 minutes" | none |
| Work.PullRequestLinked | New | `https://github.com/a/b.git`, 7 → `https://github.com/a/b/pull/7`; `git@github.com:a/b.git` → the same; `https://me:secret@github.com/a/b` → the same without `me:secret`; GitLab → "Pull request 7", no link; `ssh://git@github.com/a/b` → the link; `https://github.com/a/b/../../x` → no link; project on a server → no link, and its settings are not read | none |
| Work.FolderOpened | New | no program set → file manager; `C:\Tools\x.exe` set → started with the folder; `x.exe`, `C:\x.cmd`, `\\server\x.exe` → message, nothing starts; folder on a server → message, nothing starts; `TOTALCMD.EXE` → with `/O /T`; folder deleted, or a file in its place → message, nothing starts; program does not start → message; project not known → no link | none |
| Work.LinksOpened | New, replaces Work.PageOnlyRead | plain click on the next task → file at its line; card is gone meanwhile → nothing opens; page sends an address of its own → nothing opens; two projects named "Shop" with a work "Icons" → each link opens its own folder | none |
| Work.OverviewDrawn | Changed | the examples of today without those about PlantUML; click on a work → its card is in view | none |
| Work.TextShownAsWritten | Changed | the texts of today → shown letter by letter, no link, no image; a sign that turns the direction → taken out | none |
| Work.PageUpToDate | Changed | the examples of today; report above the place of the reader → the card stays where it is; unfolded, tab hidden and shown → still unfolded; restart → the page comes back; old tab → replaced; opened before the first look has ended → "Looking for works..."; restored tab behind another one, then a click in the status bar → one tab | none |
| Work.PageReadable | New | tab 800 px wide → two columns; 799 px → one; text size 18 → 18; Ctrl with the wheel → one step larger; the themes of VS Code, light, dark and high contrast → every text has a contrast of at least 4.5 to 1 | none |
| Work.StatusBarText | Changed | none waits → "Work Dashboard" | none |
| Work.StageShown, Silence, OneWorkOneEntry, NoProgressShown, TasksCounted, FileNumbered, RestShown | Same meaning, new steps | "Claude's turn" becomes "In progress", squares become a progress bar | none |

Drafts of the new rules and of those whose text changes. In `FileNumbered`, `OneWorkOneEntry`, `TasksCounted` and `RestShown` only "the page Work" becomes "the dashboard", and "Claude" becomes "the harness":

```gherkin
Rule: Work.WaitingTime
  A card under "Waiting for you" says for how long the work has been waiting for the user. If Graspmark does not know it, for example after a pause, the card leaves it out. The time does not change the order of the cards.

Rule: Work.HarnessShown
  A harness is the program in which the AI runs, such as Claude Code, OpenCode or Codex. Each card names the harness that does the work. If several harnesses have worked on it, the card names the last one. If Graspmark does not know the harness, the card says "The agent".

Rule: Work.SessionOpened
  A session is one conversation with a harness. If Graspmark knows the session that does the work, the card has a link that opens this session in the desktop app of the harness. This works for Claude Code, if it runs in its desktop app, for OpenCode and for Codex. All other cards have no such link.

Rule: Work.StartShown
  Each card shows when the work began: the time at which a harness told Graspmark of it for the first time. If this time is not known, the card leaves it out.

Rule: Work.Reports
  A report is one line in which the harness says what it has finished or does now. Each card lists the reports since the user first answered the latest round of questions, with their times. If the user corrects these answers and sends them again, the list goes on. If the user answers the next round, the list starts again. The card shows the last 3 reports, and the button "Show earlier reports" shows the others.

Rule: Work.EstimatedEnd
  Each card of a work in progress says at what time the harness expects to end. When that time has passed, the card says that the work is overdue. While the work waits for the user, or the harness has not read the answers yet, the card says instead how long the harness needs. In all cases, the card says "No estimate" if the harness has not told one.

Rule: Work.PullRequestLinked
  A card shows the number of the pull request that the harness has told. If the project comes from github.com, the number is a link to the pull request. Graspmark builds the address from the address of the repository in the settings of Git, and asks nobody on the network.

Rule: Work.FolderOpened
  If Graspmark knows the folder of the project, the card has a link that opens it. The user can name a program for it in a setting, and it must be an .exe file on this computer. Without the setting, the file manager of the system opens the folder, such as the Explorer. If the program is something else, if the folder is missing, or if one of them is on a network path, such as \\server\share, Graspmark opens nothing and says so.

Rule: Work.LinksOpened
  A click on a link of the dashboard opens it, without Ctrl. If the work has left the dashboard since then, the click opens nothing.

Rule: Work.WaitingShown
  A work is one job that a harness does in a project, for example "Export to PDF". The Work Dashboard shows the works of all projects on this computer. If a question waits for the user, the card of the work stands under "Waiting for you", with a link to the file with the questions. It stays there until the user sends the answers. The works of the folder that is opened in VS Code come first, then those with the latest activity.

Rule: Work.InProgressShown
  If no question waits for the user in a work, its card stands under "In progress". It also shows the time of the last activity: the harness asked, read answers or told something, the user sent answers, or the file with the tasks changed. The works of the opened folder come first, then the order is by project and name, so that a report does not move a card.

Rule: Work.StageShown
  A harness can tell in one line where a work stands, for example "Phase 3, implementation". The card shows this line and the time when the harness told it. The harness can forget to tell a new line, and the time shows the user that the line can be out of date.

Rule: Work.Silence
  If a work in progress shows no activity for 7 minutes, its card says how long there has been no news.

Rule: Work.NoProgressShown
  If the last activity of a work in progress is more than 7 days old, the dashboard shows the work in one line under "No progress for more than 7 days", without a card. If it is more than 30 days old, the dashboard does not show the work. A work under "Waiting for you" stays there, however old it is, until the user sends the answers or deletes the file with the questions.

Rule: Work.OverviewDrawn
  At the top of the dashboard, a picture shows which works wait for the user and which are in progress, with the stage, the pull request and the ticked tasks of each work. A click on a work goes to its card. Of the works without progress, the picture shows only the number. It shows at most 12 works by name. If no work waits or is in progress, there is no picture.

Rule: Work.TextShownAsWritten
  The dashboard shows the names of works, the reports, the headings of questions and the titles of tasks letter by letter, also if they contain Markdown or HTML, such as a link. It leaves out only invisible signs that could change how the text around them looks. So a project that the user does not trust cannot put a link or an image of its own on the dashboard.

Rule: Work.PageUpToDate
  While the dashboard is open, Graspmark checks every 3 seconds whether a work has changed, and shows the change. The card that the user reads stays in its place, and reports that the user has unfolded stay unfolded. After a restart of VS Code the dashboard comes back. There is never more than one in a window.

Rule: Work.StatusBarText
  A text in the status bar of VS Code shows how many works wait for the user, and a click on it opens the dashboard. If none waits, the text is "Work Dashboard". The user can turn this text off, and a command still opens the dashboard. The text appears only after a harness has used the bridge of Graspmark for the first time on this computer.

Rule: Work.PageReadable
  The dashboard shows its two lists side by side if its tab is at least 800 pixels wide, else below each other. Its text has the size that the user has set for the formatted view of Graspmark, and Ctrl with the mouse wheel changes this size. Its colours are those of the VS Code theme, and with the themes of VS Code every text is easy to read.
```

**Kinds of tests:** the rules run against the real files of a bridge and the real page in Chromium, as today. `@slow`, in the real VS Code: the page opens from the status bar, a plain click opens the next task, Ctrl+F finds a text, a restart brings the page back, an old tab is replaced. The tests never start a program or another app: they look at what Graspmark would start.

**Guided manual check,** in the test copy of VS Code, with generated works:

1. The dashboard next to the picture of round 2.
2. The folder opens in Total Commander, set to `C:\Users\zzt\OneDrive\Utility\TotalCmd\TOTALCMD.EXE`, in the window that is open.
3. The links to sessions of Claude Code, OpenCode and Codex open the right session. If the user has no Codex app, this one stays unverified, and the report says so.
4. A link to a pull request opens in the web browser.

## 6. Diagrams

```plantuml
@startuml
!include ../style.puml
left to right direction
rectangle "Claude Code" as C
rectangle "OpenCode" as O
rectangle "Codex" as X
rectangle "Bridge\none adapter for each harness" as B
database "~/.graspmark\nmemories and records" as D
rectangle "Host\ncollects the works, writes the texts" as H
rectangle "Work Dashboard\ndraws the cards" as P
C --> B
O --> B
X --> B
B --> D : harness, start,\nlast Send, estimate
D --> H : a look every\n3 seconds
H --> P : data, only\nif it differs
P --> H : key and kind\nof a link
@enduml
```

```plantuml
@startuml
!include ../style.puml
actor User
participant "Work Dashboard" as P
participant "Host" as H
participant "App of the harness,\nweb browser, file manager" as A
User -> P : clicks "Switch to OpenCode"
P -> H : key of the work, "session"
H -> H : look up the work in the last data
alt the work is there and its id fits
  H -> A : opens the address that the host has built
else
  H -> H : opens nothing
end
@enduml
```

The states of a card:

```plantuml
@startuml
!include ../style.puml
state "Waiting for you" as W <<inProgress>>
state "In progress" as P <<planning>>
state "No progress\none line, no card" as N <<info>>
[*] --> P : a harness tells of the work
P --> W : asks, or needs the user elsewhere
W --> P : Send; the reports start again only\nwith the first Send of a round
W --> [*] : finished, or question file deleted\nand 30 days without activity
P --> N : 7 days without activity
N --> P : new activity
P --> [*] : finished
N --> [*] : 30 days without activity
@enduml
```
