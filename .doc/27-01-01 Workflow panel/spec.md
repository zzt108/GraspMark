# Specification: the page "Work"

## 1. Context & Goal

The user works on several projects at once. Claude asks in question files, works for hours in between, and nothing shows at a glance where each work stands. The user has to remember which project waits, or look for the files.

**Goal:** one page shows, for all projects, what waits for the user and what Claude works on: the stage, the progress, the next task and the pull request.

Words in this document:

- **Work:** one job that Claude does in a project, such as "Guided tests". It has the name that Claude gives to the tools of the bridge.
- **Bridge:** the small program through which Claude reaches Graspmark (`dist/bridge.js`).
- **Stage:** one short line of Claude that says where the work stands, such as "Phase 3, implementation".
- **Activity:** something that shows that a work goes on: Claude asks, reads answers or tells something about the work through the bridge, the user sends answers, or its file with the tasks changes.

Decided by the user on 2027-01-01:

1. A Markdown page that Graspmark shows, not a panel in the side bar.
2. Graspmark collects the information itself. It does not use `dwf`. The idea of a merge of the two goes into the backlog.
3. The page shows the opened folder, and all other projects where a question waits or work runs.
4. Waiting questions are shown also if Claude has told nothing else.
5. Claude tells the stage and the file with the tasks. Graspmark counts the tasks.
6. A small text in the status bar opens the page.

What the page looks like:

````markdown
# Work

```plantuml
(the picture, see section 3)
```

## ⏳ Waiting for you

### Shop: Export to PDF

Round 2: the page size. [Open the questions](<file:///C:/Git/Shop/Shop-dialogue.md>)

- **Stage:** Phase 1, design (told 2027-01-01 10:12)
- **Pull request:** 25

## 🛠️ Claude's turn

### GraspMark: Workflow panel

Claude has read your answers. Last activity: 2027-01-01 11:40.

- **Stage:** Phase 3, implementation (told 2027-01-01 09:05)
- **Tasks:** 🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜ 4 of 11. Next: [5. Count the tasks](<file:///C:/Git/GraspMark/.doc/27-01-01%20Workflow%20panel/todo.md#L31>)

## 💤 No progress for more than 7 days

- Chess: Opening book. Last activity: 2026-12-20 18:02.
````

**Not part of it:** buttons on the page, a history of finished works, the steps inside one task, requests to GitHub for the state of a pull request, and any knowledge of `dev-workflow`. The stage is free text, so each way of working fits.

## 2. Affected Files

| File | Change |
| --- | --- |
| `src/workRecord.ts` | new: the form of a record of a work, and the reading of one. Shared by the bridge and the host |
| `src/bridge/progress.ts` | new: the tool `progress` |
| `src/bridge/works.ts` | new: reads, writes and deletes the records on the disk, for `progress` and `finish` |
| `src/bridge/server.ts`, `src/bridge/answers.ts`, `src/bridge/instructions.ts` | the tool, its answers, and the reminders in the answers of `take` and `place` |
| `src/bridge/finish.ts` | deletes the record of the finished work, after the closing page is written and before the state `finished` is saved. If the question file is gone, the refusal names `progress` with `done` |
| `src/bridge/memory.ts`, `src/bridge/dialogue.ts` | what the host needs to read the memories of the bridge, as exports |
| `src/bridge/git.ts`, `src/bridge/project.ts` | the list of the linked working trees. Without Git, only the folder itself counts |
| `src/taskList.ts` | new: counts the tasks of a Markdown text, and finds the next one |
| `src/works.ts` | new: makes the list of works out of the memories, the records and the question files. Knows no VS Code |
| `src/workPage.ts` | new: writes the list as Markdown, with all foreign texts escaped. Knows no VS Code |
| `src/workPicture.ts` | new: writes the picture at the top of the page as PlantUML, with all foreign texts escaped. Knows no VS Code |
| `src/knownFiles.ts` | new: reads a file again only if its time or size has changed. Knows no VS Code |
| `src/workWatch.ts` | new: decides when to look, every 3 seconds. Knows no VS Code |
| `src/vsCodeWork.ts` | new: the file in memory, the command and the status bar |
| `src/vsCodeQuestions.ts`, `src/questionPlaces.ts` | tell which question files Graspmark knows |
| `src/extension.ts`, `package.json` | the start, the command `graspmark.showWork`, the setting `graspmark.work.statusBar`, the activation `onFileSystem:graspmark-work`, without which the page shows an error after a restart |
| `src/markdownEditor.ts`, `src/openDocument.ts`, `src/messages.ts`, `src/editor/editor.js`, `src/editor/toolbar.js`, `src/editor/styles.css` | a page that can only be read |
| `src/editor/preview.js`, `src/editor/tables.js`, `test/features/View.feature` | in every document, the backslash of an escape such as `\[` is hidden, except at the cursor |
| `src/editor/diagramFrame.js`, `src/editor/diagramWorker.js`, `src/editor/readableDrawing.js`, `test/features/Diagram.feature` | a diagram that is drawn behind another tab stays readable |
| `webpack.config.js`, `tsconfig.json`, `eslint.config.mjs` | only if the shared file needs it |
| `claude-plugin/skills/graspmark/SKILL.md` | one paragraph: when Claude calls `progress` |
| `test/features/Work.feature` and its steps | new |
| `test/features/Bridge.feature`, `test/features/Privacy.feature` and their steps | a new rule, and new examples |
| `test/support/bridgeTools.test.ts` | the list of the tools |
| `test/support/` | unit tests for the new files |
| `.doc/rules-overview.md` | generated |
| `docs/user-guide.md`, `README.md`, `NOTES.md`, `CLAUDE.md` | the page, the setting, what Graspmark stores, the layout |
| `.doc/plans-issues.md` | the idea of a merge with `dwf` |

The `dev-workflow` skill lies in another repository. A line there that names `progress` at the start of each phase is a follow-up after this feature.

## 3. Architecture & Data Flow

### Three sources

1. **The memories of the bridge,** `~/.graspmark/rounds/`. They exist today: one for each question file, with the work, the round and the pull request. Only the last memory of each question file counts. `lookAt` compares it with the text that the file holds now.
2. **Question files without a running memory,** such as those that Claude writes with the scripts of the skill. Graspmark knows them already for the sound. One counts as waiting if its first line has `⏳` and its done box is empty. Its heading stands in place of the name of the work.
3. **The records of works,** `~/.graspmark/works/`, new. The tool `progress` writes one small JSON file for each work.

The host only reads. Only the bridge writes and deletes in `~/.graspmark/works/`.

### The tool `progress`

| Input | Meaning |
| --- | --- |
| `folder` | a folder of the project, as in `place` |
| `work` | the name of the work, as in `place` |
| `pr` | the number of the pull request, if there is one |
| `stage` | one line of up to 60 characters, in the user's language |
| `tasks` | the full path of a Markdown file with tasks |
| `done` | `true` when the work has ended: the record is deleted. Refused while the question file alone would keep the work under "Claude's turn" (rows 4, 6 and 7 of the table below): the answer then names `finish` |

- What a call leaves out keeps its value. The time of the stage changes with each call that gives a stage.
- `tasks` has to be an existing `.md` file in the main folder of the project or in one of its linked working trees. Else the call is refused with the reason, and nothing changes.
- An empty `stage` or `work` is refused. If a record of this project has a newer form, every call for this project is refused, because that record could be the one of any work. A broken record is replaced.
- The answer names the other works that are recorded for this project. So Claude notices when it has used a second name for the same work.
- The record holds: `form`, the main folder of the project, `work`, `pr`, `stage` with its time, `tasks`, `changed`. It holds no text of a document.
- It is written like the memories: first a temporary file, then a rename. So a reader never sees half a record.
- The tool needs no window of VS Code, so the number of the protocol stays.

Claude calls it when a work begins, when its stage changes, and when the work ends without `finish`. The instructions of the bridge say this. The answers of `take` and `place` repeat it, because Claude reads those at the right moment. The instructions stay below 4,096 characters.

### Which section

A record belongs to a work if it has the same project and the same pull request, else if it has the same project and the same name. This is the order of `place`. `progress`, `finish` and the page use the same function. So a second name with a known pull request changes the record that is there, and the record keeps its first name. The name of its file is `<hash of the project>-<hash of the name>`, with the name in small letters and without spaces at its ends. If several records fit, the one with the latest change counts, and the others are not shown. The end of the work deletes all of them, also those that have the pull request of the first one. A record belongs to one work only: if two question files fit, the one with its pull request gets it. If the memory and the record have different pull requests, the later change counts.

The first row that fits counts. "Box" is the done box of the question file, and the words in code are the results of `lookAt`. If the file is empty or cannot be read, the result of the last look stays for one more look.

| | The memory and the file | Section | Sentence on the page |
| --- | --- | --- | --- |
| 1 | `paused`, or the first line is the one of a pause and the box is empty | Waiting for you | "Paused. Press Send when you have finished." |
| 2 | the first line has `⏳`, and the box is empty, also without a running memory | Waiting for you | the round and its topic, or the whole heading if it does not begin as the memory says |
| 3 | `waiting` | Waiting for you | the same |
| 4 | `answered` | Claude's turn | "You have sent your answers. Claude has not read them yet." |
| 5 | `due`, the answers were read, and the first line has `⏳` ("elsewhere") | Waiting for you | the place and the task from the first line |
| 6 | `written` | Claude's turn | "Claude writes new questions." |
| 7 | `due`, and a round was handed over before | Claude's turn | "Claude has read your answers." if the state is `read`, else no sentence |
| 8 | all others: `due` without a round, `over`, finished, or no memory | Claude's turn if there is a record, else not shown | no sentence about questions |

For row 5 the page takes the first line without `> ⏳ ` and without its two pairs of `**`, removes the backslashes that the bridge has put there, and escapes the rest like every other text.

- **Last activity:** the latest of these times: the last change of the memory, of the record, and of the file with the tasks. If the user has sent answers that Claude has not read, the last change of the question file counts too. The time 1990-01-01, which Graspmark gives a file while VS Code saves it, does not count: the time of the last look stays.
- **No progress:** a work in "Claude's turn" whose last activity is older than 7 days moves to "No progress for more than 7 days". After 30 days it is not shown any more. Its record stays, so a new activity brings it back. A waiting question never moves there: it stays as long as its file exists.
- **Order:** the opened folder first, then the latest activity. A work belongs to an opened folder if its question file or the main folder of its record lies in it, or if the opened folder lies in this main folder. A linked working tree outside of the main folder is not recognised.
- An empty section is left out. If no work of an opened folder is known, one line says so.
- **The name of a project** is the name of its main folder. A memory gives it through the name of the question file.

### Counting the tasks

Lines such as `- [ ]` and `- [x]` at the beginning of a line count, outside of code blocks. Indented ones and the done box do not. The next task is the first open one. Its title is its first bold text, else its first 80 characters. The link leads to its line. A file that is missing or larger than 1 MB gives no count, and the page says "The file with the tasks cannot be read."

### The page

- `Work.md` is a file in memory, given by a `FileSystemProvider` with the scheme `graspmark-work`. Nothing is written into a project. There is one for each window, because the order depends on the opened folder.
- The formatted view shows it. Typing, the toolbar, pasting and tick boxes change nothing. Links, search, copying and the switch to the plain text work.
- Texts from files and from Claude are put on one line and escaped. So a name such as `[x](http://...)` is shown as it is, and makes no link, image or heading. Addresses without brackets are escaped too: `http\://`, `www\.` and `me\@`. The formatted view hides the backslash of an escape, in every document. It shows it while the cursor is directly beside it or its sign.
- The page gets a state of its own for "only read". `EditorState.readOnly` alone means today that the first text has not arrived, and then the page goes to no place.
- After a restart of VS Code, a page that was open fills itself again.

### The picture and the signs

The user has asked for this after the first look at the texts of the page (round 10).

- **The picture** stands directly below the heading "Work". It is a PlantUML block that the formatted view draws like every other one, without the network. On the left is one box for each section that is not empty, with its name and the number of its works. An arrow leads from "Waiting for you" and "Claude's turn" to one box for each of their works: project and name in bold, then the stage and the pull request, then the bar and the number of the tasks. What is not known is left out.
- **"No progress"** has only its box with the number, so the picture stays small. If no work waits and none is Claude's turn, there is no picture.
- **At most 12 works** are in the picture, in the order of the page. A box "and 3 more" stands for the rest. The name of a project, the name of a work or a stage with more than 40 characters is cut, with "…" at the end.
- **The colours** are those of `.doc/style.puml`, written into the block itself: a file in memory can include nothing. Each box has dark text on a light background, so it is readable in both themes.
- **No times in the picture,** so it is drawn again only if something else has changed.
- **It cannot be clicked** to open a file. The links stay in the text. A click shows its source, as in every document.
- **Foreign texts** are written so that PlantUML shows them letter by letter. Every sign that is not a letter, a digit or a space is written as its number. So a name cannot end its box, call a function of PlantUML, include a file, or make a link or an image.
- **The headings** get a sign: "⏳ Waiting for you", "🛠️ Claude's turn", "💤 No progress for more than 7 days".
- **The bar** in the line with the tasks has ten squares, before the number: "🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜ 4 of 11". It is rounded down, so it is full only when all tasks are ticked. The picture has the same bar out of small squares.

### The look every 3 seconds

Each window lists the two folders, asks for the time and the size of the known files, and reads only those that have changed. A new look begins 3 seconds after the last one has ended. It runs while the setting `graspmark.work.statusBar` is on or the page is open. Without the two folders and with the page closed, it only asks whether they are there. While the page is open, it also looks at the question files of source 2, so the page shows their waiting questions. The page changes only if its text differs, so the place of the reader stays.

### The status bar

The text is "Waiting for you: 2", or "Work" if nothing waits. A click opens the page, as does the command "Graspmark: Show work". The setting `graspmark.work.statusBar` (on by default) turns the text off. Without the folders `~/.graspmark/rounds` and `~/.graspmark/works`, there is no text, so people who do not use Claude do not see it.

## 4. Edge Cases & Risks

- **Claude forgets `progress`.** Then the stage is old or missing. The page never hides this: it shows when the stage was told. Questions, rounds and ticked tasks do not depend on it. This is the main risk of the feature, and the manual check looks at it.
- **Running sessions have the old bridge.** They learn `progress` only in a new session.
- **Claude works with the scripts.** Waiting questions are shown, "Claude's turn" is not: the files do not say it in a form that a program can read.
- **macOS and Linux:** question files of the scripts are found only in the opened folders. Those of the bridge are found everywhere.
- **A record or a memory that cannot be read,** because it comes from a newer Graspmark or is broken in two looks in a row: the page shows all others, and one line says how many are left out and that an update can help. Files with other names, such as `...-wait` and `new-...`, do not count.
- **Two sessions use the same name of a work:** the last call wins. If both call `progress` at the same moment, one value can get lost, for example the pull request. Claude can tell it again. No record is broken by this.
- **Two works have the same pull request:** they count as one work. The end of one deletes the record of both, and the other one shows no stage and no tasks until Claude tells them again.
- **`progress` with a stage comes after `finish`:** the work is on the page again, because a work can begin again. `progress` with `done` ends it.
- **Another program has written into the question file:** `finish` cannot end the work, and says what to do: the user deletes the file, and `progress` with `done` ends it.
- **A session ends in the middle of the work:** the work moves to "No progress" after 7 days and is gone after 30.
- **Claude calls `finish` while `progress` runs:** one bridge carries them out one after the other. If the record is already gone, this is no error.
- **A session with the old bridge finishes the work,** so the record stays: the page ignores a record that is not newer than a finished memory of the same work. It looks at all memories of the project for this.
- **`progress` with `done` while a question waits:** the record is deleted, the question stays on the page.
- **A question file in a folder of a stranger:** its heading gets on the page, escaped. It can only make a line with a link to itself.
- **The user changes the branch:** the file with the tasks can be missing there, and the page says so. When the file comes back, its new time counts as an activity.
- **Paths to a server** (`//server/...`) in a record or a memory are never read, because reading can send the name of the user to that server, and a server that does not answer would stop the look. `progress` refuses such a path in `tasks`. A work whose question file lies on a server is left out and counted.
- **Cost:** a look reads nothing if nothing has changed. The number of files is small: one memory for each piece of work so far.
- **Privacy:** the page shows names, headings and titles of tasks from other projects. It stays in the memory of VS Code. No text of it goes into a log, and no request leaves the computer.
- **To try out first in Phase 3:** whether the formatted view opens a file of an own scheme, also after a restart. If not, Phase 3 stops and the user decides. A real file in the storage folder would change `Work.PageOnlyRead` and the point "Privacy", would need a name for each window, and could be edited as plain text.

The change is risky in the sense of `dev-workflow`: several programs read and write the same folder. So the spec review (Phase 1b) is mandatory.

## 5. Verification Strategy — Rules & Examples

All rules are new, except `View.MarksAtCursor`, which gets the backslash. `Privacy.NoDocumentTextInLogs` gets an example: a question file and a file with tasks cannot be read → the log holds no text of them. `Bridge.FinishedOnlyAtEnd` stays as it is.

```gherkin
Rule: Work.WaitingShown
    A work is one job that Claude does in a project, for example "Export to PDF". The page "Work" lists the works of all projects on this computer. If a question of Claude waits for the user, the page shows the work under "Waiting for you", with a link to the file with the questions. It waits until the user sends the answers. So the user does not have to look for this file. The works of the folder that is opened in VS Code come first, then those with the latest activity.

Rule: Work.ClaudeTurnShown
    If Claude has no open question to the user in a work, the page shows the work under "Claude's turn". It also shows the time of the last activity. The latest of these counts: Claude asked, read answers or told something about the work, the user sent answers that Claude has not read yet, or the file with its tasks changed. So the user notices a work that does not go on.

Rule: Work.StageShown
    Claude can tell in one line where a work stands, for example "Phase 3, implementation". The page shows this line and the time when Claude told it. Claude can forget to tell a new line, and the time shows the user that the line can be out of date.

Rule: Work.OneWorkOneEntry
    The page shows each work once. Two names in one project are the same work if they differ only in capital letters, or if they have the same pull request. If Claude has told two pull requests for a work, the later one counts. If a stage fits two question files, the one with its pull request gets it, and the name counts only after that.

Rule: Work.NoProgressShown
    If the last activity of a work under "Claude's turn" is more than 7 days old, the page shows the work under "No progress for more than 7 days". If it is more than 30 days old, the page does not show the work. A work under "Waiting for you" stays there, however old it is, until the user sends the answers or the file with the questions is deleted.

Rule: Work.TasksCounted
    Claude can name a Markdown file with a list of tasks for a work. The page then shows how many tasks are ticked and how many there are, for example "4 of 11", and the first task without a tick, with a link to its line. Only a tick box at the beginning of a line counts, and none in a code block.

Rule: Work.OverviewDrawn
    At the top of the page, a picture shows which works wait for the user and which are Claude's turn, with the stage, the pull request and the ticked tasks of each work. Of the works without progress it shows only the number. It shows at most 12 works by name. If no work waits for the user or for Claude, there is no picture. So the user sees at a glance where everything stands.

Rule: Work.PageUpToDate
    While the page is open, Graspmark checks every 3 seconds whether a work has changed, and shows the change. The user does not have to open the page again.

Rule: Work.PageOnlyRead
    The user can read and copy the page, but not change it. Graspmark does not save the page as a file, so it adds nothing to the project of the user.

Rule: Work.TextShownAsWritten
    The page shows the names of works, the headings of questions and the titles of tasks letter by letter, also if they contain Markdown, such as a link. So a project that the user does not trust cannot put a link or an image of its own on the page.

Rule: Work.RestShown
    If Graspmark cannot read the data of a work, or if the data comes from a newer Graspmark, the page still shows all other works. One line says how many are left out. It never opens a file on a server in the network.

Rule: Work.StatusBarText
    A text in the status bar of VS Code shows how many works wait for the user, and a click on it opens the page. If none waits, the text is "Work". The user can turn this text off, and a command still opens the page. The text appears only after Claude has used the bridge for the first time on this computer.

Rule: View.MarksAtCursor
    The formatted view hides the signs of a formatting and shows the text as it is meant, for example bold. It also hides a backslash that makes the next sign an ordinary one, as in "\*". The signs appear only where the cursor or the selection is, so that the user can change them: those of a bold word while the cursor is in it or directly beside it, a backslash while the cursor is directly beside it or its sign, the `#` of a heading while it is in this line, those of a code block while it is in the block. If the focus is outside the text, these signs do not appear.

Rule: Bridge.ProgressKept
    The bridge is the small program through which Claude reaches Graspmark. Through it, Claude can tell where a work stands, its pull request and its file with tasks. If Claude tells only one of these, the bridge keeps the others as they were. If Claude says that the work has ended, the bridge deletes all three, and the page does not show the work any more. If a question of this work still waits for the user, the page goes on showing the work until Claude finishes it, or until the file with the question is deleted.
```

| Rule ID | Examples (input → expected) | Feature file |
| --- | --- | --- |
| `Work.WaitingShown` | round 2 handed over, not sent → "Waiting for you", with project, work, round, topic and link; the same in a project that is not opened → the same; box emptied after Send, before or after Claude has read the answers → there, "Paused"; the user has changed the heading of a waiting round → there; a round of the scripts in a file that the bridge knows → there; Claude needs the user in the terminal, and the user then corrects an answer and sends it → "Claude's turn"; Claude needs the user in the terminal → there, with the first line of the file; a question file of the scripts with `⏳` and an empty box → there, with its heading; the same with `✅` → not there; the question file is deleted → not there; no work of the opened folder is known → one line says so; two works, one in the opened folder → that one is first; neither `rounds` nor `works` exists, a question file of the scripts waits, and the user opens the page → there; a question file of the scripts in the opened folder, in the real VS Code → there, also after a restart | `Work.feature` |
| `Work.ClaudeTurnShown` | sent, not read → "Claude's turn", "Claude has not read them yet"; answers read → there, "Claude has read your answers"; the next round is written and not handed over → there, "Claude writes new questions"; only a stage was told → there, without a sentence about questions; the work is finished → not there; the same, but an old bridge has left the record → not there; `place` was called, nothing else → not there; the file with the tasks was changed last → its time is the last activity | `Work.feature` |
| `Work.StageShown` | told at 09:05, answers read at 11:40 → the stage with 09:05, the last activity 11:40; no stage told → no line for it | `Work.feature` |
| `Work.OneWorkOneEntry` | stage told under `guided tests`, questions under `Guided tests` → one entry; other names, the same pull request → one entry; the same name in two projects → two entries; the name of a stage fits one question file, its pull request another one → the one with the pull request shows it, in both orders | `Work.feature` |
| `Work.NoProgressShown` | last activity 6 days ago → "Claude's turn"; 8 days → "No progress"; 31 days → not there; 31 days, then a new stage → "Claude's turn"; a question that waits for 40 days → "Waiting for you"; the same, and the user sends the answers now → "Claude's turn", with the time of now; the page stays open while the 7 days pass, no file changes → it moves | `Work.feature` |
| `Work.TasksCounted` | 4 ticked, 7 open → a bar with 3 of 10 squares, "4 of 11" and the fifth; 10 of 11 → 9 squares; all ticked → a full bar, "11 of 11", no next one; a task in a code block, an indented one, a done box → not counted; a title in bold → only the bold text; no bold text, 100 characters → the first 80; the file has no tasks → no line; the file is missing → "cannot be read"; Windows line ends → the same numbers and the same line | `Work.feature` |
| `Work.OverviewDrawn` | 2 wait, 1 is Claude's turn, 3 without progress → three boxes with these numbers, and three boxes of works; a work with stage, pull request and 4 of 11 tasks → all three in its box; a work with only a stage → only the stage; only works without progress → no picture; no work → no picture; 14 works → 12 boxes and "and 2 more"; only the time of the last activity changes → the picture has the same source; the page is shown in Chromium, in a light and in a dark theme → PlantUML draws it, without an error | `Work.feature` |
| `Work.PageUpToDate` | a round is handed over while the page is open → shown after one look; a task is ticked → the number changes; nothing has changed → the page is not written again, and no file is read; a look fails → the next one still comes | `Work.feature` |
| `Work.PageOnlyRead` | a letter typed, text pasted, a button of the toolbar, Ctrl+Z → the text stays; the button "Bold" → grey; Ctrl+click on a link → the file opens at its line; text selected and copied → in the clipboard | `Work.feature` |
| `Work.TextShownAsWritten` | the work is called `[free](http://example.com)` → shown with its brackets, no link; a heading with `![a](b.png)` → no image; a title with a line break or `#` → one line, no heading; a path with a space, `#` and `)` → the link opens the file; in the picture: a name with `"`, `]`, `<b>`, `<img:...>`, `[[http://...]]`, `%getenv(...)`, `!include`, `&#60;`, `~`, `\n` or an emoji → drawn letter by letter, no file is asked for | `Work.feature` |
| `Work.RestShown` | one record of a newer form → all others, and the line names 1; one broken memory → the same; a record with the path `//server/a.md` → the server is not asked, the work is shown, "cannot be read" | `Work.feature` |
| `Work.StatusBarText` | 2 wait → "Waiting for you: 2"; none waits, one runs → "Work"; no work known, the folder `rounds` exists → "Work"; the folder appears while VS Code runs → the text appears after one look; neither `rounds` nor `works` exists → no text, also if a question file of the scripts waits; the setting is off → no text, and the command still opens the page | `Work.feature` |
| `View.MarksAtCursor` (new examples) | `a \* b`, the cursor at the beginning → `a * b`; the cursor behind the backslash → `a \* b`; a backslash in code or before a letter → stays | `View.feature` |
| `Bridge.ProgressKept` | stage, then only a pull request → both are kept; a new stage → replaces the old one; `done` → deleted; `done` twice → no error; `done` while a question waits → deleted, the page still shows the question; `done` after the answers were sent or read, or while the next round is written → refused, the answer names `finish`; the same, but another question file of the work waits for the user → refused; the record has the name of another work with a pull request of its own → deleted; Claude needs the user in the terminal → deleted; the same, but the user has deleted the question file → deleted; `finish` → deleted; `finish` refused, because a merge is open → kept; a stage with 61 characters or a line break → refused; a file with tasks outside of the project, a missing one, a `.txt` file → refused, the rest stays as it was; a file in a linked working tree → accepted; a second name in the same project → the answer names the first one; a call from a linked working tree → the same record as from the main folder; no window of VS Code → works | `Bridge.feature` |

**Slow examples** (`@slow`, with the installed package): the click on the status bar opens the page in the formatted view; a letter typed there changes nothing; after a restart of VS Code the page is filled again; a real bridge tells a stage, and it gets on the page. All others run with the fast tests: with real files in a temporary folder, a false clock, and the page in Chromium.

**Guided manual check:** the last task, as a round in the question file. It runs in the test copy of VS Code with a bridge folder of its own. It proves what no test can show:

1. The page is easy to read in a light and in a dark theme, and its English sentences are clear.
2. A new Claude session tells its stage by itself, without being asked to.
3. With the real projects of the user, the page shows nothing that is wrong or not wanted. For this, the test copy reads a copy of `~/.graspmark`.

## 6. Diagrams

Who writes and who reads:

```plantuml
@startuml
!include ../style.puml
left to right direction
rectangle "Claude" as C
rectangle "Bridge" as B
folder "Folder .graspmark\nof the user" {
  file "rounds/\n(exists)" as R
  file "works/\n(new)" <<planning>> as W
}
file "Question files" as Q
file "File with\nthe tasks" as T
rectangle "Graspmark:\na look every 3 seconds" <<planning>> as G
rectangle "Status bar" <<planning>> as S
rectangle "Page Work" <<planning>> as P
C --> B : place, take,\nprogress
B --> R
B --> W
R --> G
W --> G
Q --> G
T --> G
G --> S
G --> P
S --> P : click
@enduml
```

Where a work stands on the page:

```plantuml
@startuml
!include ../style.puml
state "Waiting for you" as You
state "Claude's turn" as Claude
state "No progress for more\nthan 7 days" as Stopped
[*] --> You : hand_over
[*] --> Claude : progress
You --> Claude : Send
You --> [*] : finish, or the\nquestion file is deleted
Claude --> You : hand_over, a pause,\nor elsewhere
Claude --> Stopped : 7 days without activity
Stopped --> Claude : a new activity
Stopped --> You : hand_over, a pause,\nor elsewhere
Stopped --> [*] : 30 days without activity,\nfinish, or progress with done
Claude --> [*] : finish, or\nprogress with done
@enduml
```
