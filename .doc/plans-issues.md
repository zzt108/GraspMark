# Plans and issues

Backlog of milestones, ideas and issues.

## Milestones

Built in this order, each as one feature. Goals and first ideas for the checks are in the starting specification (linked). When a milestone is done, move it to "Finished" as one line with a link to its feature folder. Finished ideas and issues are deleted: Git and the feature folders keep them.

The notes under a milestone are input for its Phase 1. Those marked (R) come from the review of the starting state on 2026-12-22.

Finished:

- [x] 0a: Test safety net, 2026-12-22. [Feature folder](<26-12-22 Test safety net/spec.md>).
- [x] 0b: Clean base, 2026-12-23. [Feature folder](<26-12-22 Clean base/spec.md>).
- [x] 0c: CKEditor upgrade, 2026-12-23. [Feature folder](<26-12-23 CKEditor upgrade/spec.md>).
- [x] 1a: Editor replacement, 2026-12-24. [Feature folder](<26-12-23 Editor replacement/spec.md>).
- [x] 1b: Outside changes, 2026-12-24. [Feature folder](<26-12-24 Outside changes/spec.md>).
- [x] 1c: Backups and leftovers, 2026-12-25. [Feature folder](<26-12-25 Backups and leftovers/spec.md>).
- [x] 1d: Joining unsaved changes with the file on disk, 2026-12-27. [Feature folder](<26-12-27 Unsaved changes/spec.md>).

### [ ] Milestone 2: [PlantUML and Mermaid diagrams](project-starting-spec.md#2-plantuml)

- The user wants this as a following feature (2026-12-26): question files have PlantUML diagrams, and the formatted view shows their source. PlantUML also draws other things than UML, such as JSON.
- Decided 2026-12-26: comes after Milestone 1d (on 2026-12-25 it was before it). Needs only Milestones 1a to 1c.
- Decided 2026-12-27 (user): the formatted view draws Mermaid diagrams too. The starting specification planned them for later. Mermaid needs a renderer of its own; its licence, its size and the page policy it needs are not checked yet.
- Decided 2026-12-27 (user): Git graphs (`gitGraph`), Sankey diagrams, user journeys and Kanban boards are created in Mermaid. Everything else stays with PlantUML, especially Salt (sketches of screens), ArchiMate and timing diagrams. The rule also has to go into the `graspmark` skill and the texts of the setting `graspmark.questions.diagrams`, which name only PlantUML today.
- Decided 2026-12-27 (user): documents for users, such as the user guide, get an SVG that is generated from PlantUML. Open for Phase 1: which documents count, who generates the SVG (a command of Graspmark, a script or the `graspmark` skill), and where the PlantUML source stays, so that the SVG can be made again, and whether the four kinds from Mermaid get an SVG too.
- Decided 2026-12-27 (user): three parts, each with its own feature folder and PR.
  - [x] 2a: PlantUML in the formatted view, with the parts that both languages need. [Feature folder](<26-12-27 Diagrams/spec.md>).
  - [ ] Icon libraries of PlantUML, such as C4 and the cloud services, without the network. Low priority (user, 2026-12-28; on 2026-12-27 it was right after 2a, before 2b). They are not in the npm package `@plantuml/core`. Open for Phase 1: where they come from, their size and their licences.
    - First task, from the DRY and SOLID analysis of 2a: the emoji file is a special case in the host, the frame and the worker (`src/messages.ts`, `src/markdownEditor.ts`, `src/editor/diagramFrame.js`, `src/editor/diagramWorker.js`, copied in `test/browser/editorPage.ts`). Make it "a file that the engine asks for by its name", with one list of allowed names in the host. The host has to check the name against that list, and the check needs a test.
    - In the same place: "Loader failed for emoji.js" stays after "Check", although the file can be read again. A result with a missing file must not be kept (`canChange` in `diagramFrame.js`). Rare, because the file is part of the package.
  - [ ] 2b: Mermaid, and the rule which kind of diagram goes into which language. Results of a first trial: [facts](<26-12-27 Diagrams/facts.md>).
    - First tasks, from the DRY and SOLID analysis of 2a, without a change that the user sees: one key for each block from language, source and theme, instead of five comparisons (`src/editor/diagrams.js`); the reading of PlantUML's errors in a file of its own, apart from the wording for every language (`src/editor/diagramResult.js`). (The text "did not finish in 10 seconds" has come from the number since "Diagram check".)
    - The check of diagrams names PlantUML for every language: `TOO_MUCH_MEMORY` and `TOO_LONG` in `src/bridge/diagrams/checkFile.ts`, and the first line in `src/bridge/claudeCode/editHook.ts`. Give `DiagramChecker` a `name`, and use it there. The second engine also has to go into the list `BESIDE` of `src/bridgeCopy.ts`.
    - One frame for both languages. A second frame in the same view would most likely break the limit of 10 seconds, because VS Code runs the frames of all views in one process (concluded, not tried).
    - The check of the installed versions in `scripts/editorBuild.ts` knows only `@codemirror`, `@lezer`, `@plantuml`, `@shikijs` and `tm-grammars`. It would pass over the package `mermaid` without a word.
    - From the DRY and SOLID analysis of PR 20 (user, 2026-12-29): `src/editor/diagrams.js` reads the word behind a fence and looks for the closing fence by itself. `languageOf` and `isClosed` in `src/editor/codeText.js` do the same. The words for PlantUML also stand twice, in `diagrams.js` and in `src/editor/codeLanguages.js`.
    - From the same analysis: `isDark` stands in `diagrams.js`, but the colours of the code use it too. A small file for the theme would be the better place.
  - [ ] 2c: SVG from PlantUML in documents for users.
- Decided 2026-12-27 (user): `!include` of local files works, from the folder of the document and from the workspace.
- Later, after 2a: the source beside the drawing while editing (option C in the [design options](<26-12-27 Diagrams/roast.md>)), and enlarging a wide drawing.
- (R) Licence, **to be settled before anyone else gets the `.vsix`**: `@plantuml/core` is MIT, but the layout engine built into it (Smetana) is a translation of Graphviz under EPL 1.0, which does not fit the GPL. Leaving out `viz-global.js` (Graphviz itself), as decided on 2026-12-27, does not settle it.

### [ ] Milestone 3: [Comments and Claude in the plain-text editor](project-starting-spec.md#3-comments-and-claude-in-the-plain-text-editor)

- Open question: should comments be shared through git? Assumed: no, with a setting to allow it.
- (R) Too big for one feature. Proposed split: 3a review engine, storage and plain-text comments without Claude; 3b bridge, tools, suggestions, Share/Hold and quick buttons.
- (R) "Claude can never accept, resolve or delete" holds only for the bridge tools. Claude Code can edit the review files directly. Describe it as a rule of the tools and consider flagging outside status changes.
- (R) `@mrsf/cli` 0.8.0 attaches a comment on a deleted sentence to another line with score 0.8, above the 0.6 limit. Decide from the text found at the position, not from the score or the reason message.
- (R) The Sidemark format says tools must not give meaning to `x_` fields of other tools, but the starting specification reuses some of them.
- (R) No check covers: comments moving on rename, unreadable review files set aside, the bridge being off in untrusted workspaces.

### [ ] Milestone 4: [Claude Desktop](project-starting-spec.md#4-claude-desktop)

- Decision point at the end: is Milestone 5 needed?
- (R) One check needs a clean macOS computer. Decide whether it stays.

### [ ] Milestone 5: [Comments in the formatted view](project-starting-spec.md#5-comments-in-the-formatted-view)

- Moved here from Milestone 2 on 2026-12-27 (user): comments on a diagram, and both drawings side by side before the user accepts a change of its source. No check covers this yet.
- Optional, see Milestone 4.
- (R) The scope table puts private notes and comments in the formatted view into Version 1, but this milestone is optional. Decide whether Version 1 ends with Milestone 4 or 5.

### [ ] Milestone 6: [Later improvements](project-starting-spec.md#6-later-improvements)

## Ideas

**Next (chosen by the user, 2026-12-30), in this order:**

1. "A panel with the state of the workflow". Its data can come from `dwf status --json`.
2. The rest of Milestone 2. Its icon libraries have a low priority.

### The page "Work" must show the expected finish time for all tasks (bug, 2027-01-02)

- **Actual:** "Estimated end" shows only for a work that is Claude's turn, and only if the last `progress` call gave `minutesLeft` (`newsOf` in `src/workPage.ts`). **Expected (user):** the expected finish time is displayed for all tasks. Open question for Phase 1: "tasks" means every work on the page, also those that wait for the user or have stopped, or also each task of the task list. Neighbours: the rules of the estimate in `Work.feature`, the tool `progress` (`src/bridge/progress.ts`). (Reported 27-01-02 during Diagram check, Phase 4.)

### The page "Work" shows every report since the work began (bug, 2027-01-02)

- **Actual:** under a work that is Claude's turn, the page lists all its reports since the first one. **Expected (user):** only the reports since the user last pressed "Send" for this work; the earlier ones are dropped for this work. Cause: `src/bridge/progress.ts` appends each report to the record and nothing ever empties the list; `reportsOf` in `src/workPage.ts` shows all of them. Neighbours: the rules and tests of the reports in `Work.feature`. (Reported 27-01-02 during Diagram check, Phase 4. The user asked for it again in round 19.)

### The name of the connected harness instead of "Claude" (2027-01-02)

- The user wants other harnesses than Claude Code to work with Graspmark. The page "Work" shows the real name of the harness in which a work runs; the bridge can take it from the MCP handshake (`clientInfo.name`). Other texts that say "Claude", such as the state lines of a question file, need a look too. A feature of its own, after PR 30 (user).

### Graspmark on the VS Code Marketplace (2027-01-01)

The user's wish: everybody can find and install Graspmark from VS Code, with an impressive presentation. Wanted after the repair of "Set up Claude Code can fail in the terminal of VS Code", so that the first users get the good version. The same holds for a `.vsix` to download from the GitHub releases.

Checked in the documentation of VS Code on 2027-01-01:

- **Needed:** a publisher, made by the user with a Microsoft account. The package can be uploaded by hand on the page of the publisher, without an access token. Global access tokens of Azure DevOps end on 2027-01-27, so a later automatic way is "Trusted Publishing" from GitHub Actions.
- **The page** is the `README.md`. Its images need `https` addresses and must not be SVG. A PNG icon of at least 128x128 pixels is missing, and so are `repository`, `keywords` (30 at most) and the colour of the banner in `package.json`.
- **Cannot be undone:** the name of a removed extension can never be used again, and neither can the number of a deleted version.
- **Not found there:** the price, and whether a GIF or a video is allowed.

### A second key after another first key than Ctrl+K is also typed (2026-12-27)

Left out of the [bug package of 2026-12-27](<26-12-27 Shortcuts, switch and send/spec.md>): the formatted view knows only Ctrl+K as the first key of a shortcut. For a shortcut of the user's own with another first key, the second key is typed into the text.

### Undo does not take the unsaved mark away (bug, 2026-12-26)

- **Actual:** after typing a letter in the formatted view, Ctrl+Z takes it out again, but the document stays marked as unsaved, although its text is the same as in the file. **Expected:** the mark goes away when undo brings back the saved text, as in the plain-text editor. Probable cause (read, not tried): the formatted view has an undo history of its own (`src/editor/editor.js`). The undo reaches the document as one more edit (`applyEdit` in `src/markdownEditor.ts`), not as an undo of VS Code. Until it is fixed, saving takes the mark away. Neighbours: redo, and Milestone 1d, because a document with the mark counts as having unsaved changes when another program writes the file. (Reported 26-12-26 during Phase 1 of the three small bugs.)
- **Left out by the user on 2026-12-27.** Tried: "Revert File" takes the mark away and keeps the text and the redo history. But the command takes no file and works on the active tab, so a change of the tab at that very moment can throw away the unsaved changes of another file. During a running save it takes the mark away without loading the file. VS Code's own undo took back only one of three typed letters. Wait for a way of VS Code to do this for one file. Details: `spec-review.md` (H2, M1, M2) and `facts.md` of the [bug package](<26-12-27 Shortcuts, switch and send/spec.md>).

### Limits of the links in the formatted view (2026-12-28)

Links open since 2026-12-28, see the [feature folder](<26-12-28 Open links/spec.md>). Left out, all low:

- There is no key that opens a link: see "Diagrams without a mouse or with a screen reader".
- A link with a label (`[a][label]`) in a table shows as source and does not open.
- An empty folder that the Explorer hides gets no message.
- Not tried: a Mac, a file outside the workspace in a running VS Code, links in an untitled document.

### Test runs on macOS and Linux

Parked on 2026-12-22: Windows only for now. Take it up when the project has a remote with CI, or before a public release. On 2026-12-26: the public GitHub repository is there, CI is not.

### What the new editor of the formatted view leaves out (2026-12-23)

From the design of Milestone 1a: editing a table in its cells, tables drawn inside lists and quotes (5 of 380 real tables; for quotes see "Draw a table inside a quote with rows and columns"), pasting formatted text from Word or a web page. Opening a link from the view has an entry of its own: "Limits of the links in the formatted view".

### Rare cases of the Send button (2026-12-26)

Found in the QA review of the Send button. All low; the user put them here.

- Cutting the line of the done box after sending and pasting it again brings the tick back. The bar says "Ticked, but not saved"; with automatic saving, new text would go out without "Send".
- A code block that begins in the line of a list item (``- ```ts``) hides the done box, so there is no bar (`src/doneBox.ts`; the scripts of the `graspmark` skill have the same definition).
- A letter typed in the line of the done box a few milliseconds before the tick arrives doubles the line. The bar is right.
- Two views of one file: typing in the second while the save of the first runs keeps the tick. Both bars say "Ticked, but not saved".
- Three rare ways past the half second in which the bar ignores a click meant for the old name: "Undo" that becomes "Save"; new questions during the save that ends well; a "changed" of the host that comes more than half a second after the countdown (`src/editor/sendBar.js`).
- Quick further clicks after a click in that half second do nothing either until the user pauses. The bar tells the truth.
- `keepTabOpen` (`src/markdownEditor.ts`) has no test where it should do nothing.
- The random orders (`sendOrder.test.ts`) type nothing into the line of the done box, and their VS Code takes the text for the file when the save begins; so they cannot find the last two.
- From the QA review of the feature about screen space (2026-12-27): "Save" is pressed and has not reached the host, the host reports newer text, the user reverts the file, whose box is ticked, and types a letter within milliseconds. The waiting "Save" then saves the letter with a ticked box (`src/editor/sendBar.js`, `saveStateChanged`). With 40000 random orders instead of 5000, `sendOrder.test.ts` finds 3 wrong sendings (5400, 17240, 25672); the code before that feature had 1 (25672). The cause of the other two is not known. On 2026-12-27, after PR 13, 40000 random orders found none. The test itself changed in PR 13, so this does not prove that the case is gone. With the test of Milestone 1d the fault still comes, rarely: "sent what nobody sent" in 15 of 840000 random orders, and in 2 of 60000 at the end (40015101, 40031141). In the one order that was followed, a letter typed in a second view goes into the save of the first.
- From the same review: a file that was sent before is opened, and reading it takes longer than half a second. The bar can say "Ticked, but not saved" and then "Sent" for 3 seconds, although nothing was sent now. Read, not tried: a view that opens during a slow save can also say "Sent". Nothing is lost. A fix needs a message "still comparing" from the host.
- From the QA review of Milestone 1d (2026-12-27), left out by the user: a reading of the file that never ends, for example on a network drive that has gone away, lets the bar say "Sending" for ever. Only the handler before a save has a time limit (`FileSync.hasNewText`). Tried with the stand-in for VS Code.
- From the same review, left out by the user: in a document with two done boxes only the last one counts. If the user ticks the first, and another program removes the last and adds a question, the ticked box is the only one left, and the next save sends a question that nobody has read (`joinWithFile` in `src/fileJoin.ts`). Found in 1 of 840000 random orders.
- Accepted by the user on 2026-12-27: if another editor ticks the box and the user saves with Ctrl+S, the bar goes without "Sent".
- From the feature about screen space (2026-12-27), read, not tried: the bar says "Ticked, but not saved", and "File: Revert File" loads a file with a ticked box. The bar can say "Sent" for 3 seconds, although nothing was sent (`follow` in `src/editor/sendBar.js`).

### Rare cases of the `graspmark` skill (2026-12-26)

Found in the QA review of the skill. Low.

- A zero byte in a question file gets lost when `question-file.sh` reads the answers; `question-file.ps1` keeps it. Markdown files have none.
- If a program writes the question file about 50 times a second, `question-file.sh take` does not end. No editor saves like that.
- A setting inside a `/* */` comment of `settings.json` counts as set. The specification says that a commented setting gives the default; only `//` works.
- The tests of the two scripts run on Windows only. Nothing tests `question-file.sh` on macOS or Linux, for example that it drops the `\r` of Windows line ends.

### Move the fixed steps of the `graspmark` skill into Graspmark (2026-12-29)

The user's wish: analyse the `graspmark` skill, and move everything deterministic into the logic of Graspmark. Deterministic means: the same input always gives the same result, so no AI is needed. Today Claude carries out these steps from the text of `SKILL.md`. That costs tokens, and a step can be forgotten.

PR 25 ("Guided tests") has moved the state line, the place and name of the file, the checks and the opening into the bridge. What is left has to be looked at again.

Candidates from a first look, not analysed yet:

- The state line at the top ("waiting for you", "answered, in progress"): the view could show the state by itself.
- The place and the name of the question file, and the line in `info/exclude` that keeps it out of Git.
- The checks of a question file before it waits: a heading, no heading twice, the done box as the last line, no forbidden signs.
- Opening the question file in the formatted view when it is new.

What stays with Claude: writing the questions, the recommendation, and understanding the answers.

To decide in Phase 1: for each step whether it goes into the extension or into the scripts of the skill. The extension works only while VS Code is open with the file or its project; the scripts run without VS Code, but only when Claude starts them. Also: how Claude learns the result of a step that the extension does, and what happens when the skill is used without the extension.

### The sounds of the question files on macOS and Linux (2026-12-30)

Left out of [the sound for waiting questions](<26-12-29 Waiting sound/spec.md>): the extension and the scripts of the `graspmark` skill play sounds on Windows only. Elsewhere they are silent, and do the rest of their work.

- To decide in Phase 1: the program that plays the sound (macOS has `afplay`; Linux has no program that is always there), and the default sounds.
- The four settings for sound files accept only a path on a drive of Windows that ends with `.wav`.
- The tests of the scripts run on Windows only, so somebody has to try it on these systems.

### The outline of a document in VS Code while the formatted view is open (2026-12-25)

The user's wish: VS Code's Outline shows the headings of the document in the formatted view too, and a click goes there. To check first: whether VS Code lets a custom editor fill the Outline. If not, a list of headings of our own is the other way.

### More colours in the formatted view (2026-12-25)

The user's wish from the same file. Decided (user, 2026-12-25): the view gives the colours by itself (headings, ticked boxes, notes), and the file does not change. Colours that the writer gives to a text are out: Markdown has no sign for them.

### The output of a script for Claude (2026-12-28)

Left out of the "Run" button by the user on 2026-12-28. Claude asks in a question file for a command to be run, and wants to know what came out. Today the user copies the output from the terminal. Belongs to "Guided tests".

- The output can hold passwords or personal data, and could get into Git with the file.
- The Claude Code extension in VS Code can read the terminal by itself. For the Code tab of the desktop app this is not documented. See the [facts](<26-12-28 Code block buttons/facts.md>).

### Dependabot tells about new versions of the packages (2026-12-29)

Wanted by the user. All packages that the editor uses are pinned, and the grammars for the colours of code (`tm-grammars`, Shiki) are too. So nothing changes by itself, but nobody hears about a new version or a security repair either. Today `npm outdated` has to be run by hand.

Dependabot is a service of GitHub that opens a PR for each new version. It needs a file `.github/dependabot.yml`. To decide or check:

- Which packages: the root and `test/` are two npm packages.
- `@plantuml/core` and `@mrsf/cli` keep the versions of the starting specification, so they need an exception.
- How often, and packages that belong together in one PR (CodeMirror with Lezer, Shiki with `tm-grammars`), so that the user does not get many small PRs.
- The repository has no CI. The tests of such a PR have to be run by hand before the merge, or a CI comes first.

### A button that draws a JSON block as a diagram (2026-12-29)

The user's idea: PlantUML can draw JSON, so a `json` code block could get a button that shows it as a drawing. Today Graspmark draws JSON only in a `plantuml` block between `@startjson` and `@endjson`, so the writer has to change the block.

Idea: a button beside "Copy" changes between the code and the drawing. Only the view changes, the file stays the same. YAML could work the same way (`@startyaml`).

Decided (user, 2026-12-29): a feature of its own, after the colours for code. The user asks for XML and DTD too. Tried with `@plantuml/core` 1.2026.10: it draws `@startyaml`, but answers `@startxml` and `@startdtd` with "Unsupported diagram type". So XML would have to be turned into JSON first, for example, and it is open how attributes and the order of the parts are shown. A DTD describes the structure of XML files and has no data, so it would need a drawing of its own kind, for example a tree of the elements.

To decide in Phase 1: whether the choice is remembered when the file is opened again; YAML too or not; what happens with very large JSON, with JSON that has mistakes or comments (`jsonc`), and while the user writes in the block.

### A second try for a slow line of code (2026-12-29)

To be talked about (user, 2026-12-29). A line of code that takes longer than 100 ms to read stays plain. In the first C++ block this hits the first line, for example `#include <iostream>`: it takes 150 to 320 ms, because the engine prepares its patterns then. In a block of 3 lines the second line, `int main() ...`, stayed plain too, in 6 of 6 runs in Chromium. The user accepted this for the feature "Colours for code".

Idea: the reader tries such a line once more, because the patterns are ready then. Tried in Node: a second try right after the first took 101 to 136 ms in 5 runs, so it can hit the limit again. A second try after the whole block was read once took at most 17 ms for each line (1 run). So the better time is after the first reading. Price: a line that is really slow holds the view up twice, about 0.2 seconds. The other way, a limit of 500 ms, is simpler, but a bad line could hold the view up for half a second at each reading.

### The diff beside the approval of a commit (2026-12-29)

A question file lists the files of a commit that waits for approval. One click there would show what changed in each file. Not checked: whether a link can open a diff today.

### A button on a `diff` code block that opens a diff program (2026-12-29)

Asked for by the user: a fenced code block with the language `diff` gets a button that opens the change in an external diff program, p4merge or KDiff3. It is about the code block, not about the files of a commit.

Notes from Claude for Phase 1, nothing is decided or checked:

- A `diff` block holds only the changed parts. The two sides for the program can come from it: the lines with `-` and the unchanged ones give the old text, the lines with `+` and the unchanged ones the new text.
- The program can come from the Git settings of the user (`diff.tool`).
- The place of the button is the same as for "Copy" and "Run".

### A panel with the state of the workflow (2026-12-29)

High priority (user, 2026-12-29). A panel shows the phase, the progress, the next task and the question that waits. It only shows what another program finds out, and has no logic of its own.

- Source of the data (checked 2026-12-30): `dwf status --json` gives the feature, the phase, the tasks with the next one, the open findings and the PR. It does not give the question that waits. That could come from the first line of the question file.
- Graspmark is a public product, and `dev-workflow` is the user's own process. So the panel can be turned off, or is an extension of its own. To decide in Phase 1.

### Merge `dwf` into Graspmark (2027-01-01)

An idea of the user from Phase 1 of the page "Work". Decided on 2027-01-01: not now. `dwf` stays a program of its own, and the page does not use it. Facts: [facts.md](<27-01-01 Workflow panel/facts.md>).

- For it: one installation, and `dwf commit` already reads the question files of Graspmark.
- Against it: `dev-wf-cli` is private and has no licence. Inside Graspmark its code becomes public under the GPLv3, and that cannot be undone.
- Against it: `dwf` holds the rules of the user's own process. In Graspmark, each change of a rule needs a release of a general product.
- Against it: about 6060 lines of source and 8230 lines of tests. The part for `dwf status` alone has about 1240 lines, but `dwf lint` and `dwf close` use the same rules, so a copy has to be kept in step by hand.
- Against it: `dwf` has to work on the command line, without VS Code.

### Find new projects without Claude Code (2026-12-31)

The sound for question files outside the opened folders finds new projects in the project list of Claude Code (`~/.claude.json`). In the long run Graspmark must not depend on Claude Code: it has to work with other AI tools too. To decide: other project lists, or a way for any tool to announce a question file. See [the specification](<26-12-31 Question sound outside the workspace/spec.md>). (Decided by the user on 2026-12-31: later.)

## Issues

### "Set up Claude Code" can fail in the terminal of VS Code (bug, 2027-01-01)

The user ran "Graspmark: Set up Claude Code" of version 0.2.25 in the daily VS Code. The skill and the bridge were copied, but the line `claude mcp add ...` did not work in the terminal that the command opened (PowerShell 7). Copied by hand into a PowerShell window, the same line worked. The error message is gone.

- **Hint, not a proof:** the history of PowerShell holds the line only once. So it probably did not start in the terminal of VS Code.
- **To do:** try to reproduce it in the test copy with the same terminal profile, without touching the user's Claude settings. If that does not work, the command should at least say what to do when the line fails.

### A typed letter can get lost in a very rare order of saves (2026-12-29)

Seen only in the test `test/support/sendOrder.test.ts`, which plays typing, sending and saving in random orders: in 1 of 60,000 orders (seed 7154) a typed letter is missing at the end. The code without the pause of a question file fails in the same way, so the fault is older. The usual 5000 orders of a test run are green.

Played alone on 2026-12-30 with a log of each step: the order still loses the letter. Before the loss, the user reverts the file, and then types into a second view that does not show the reverted text yet. Later the host joins the file with the document (`DocumentSync.changeText`, asked by `src/fileSync.ts`), and that change takes the new letter out. So the earlier guess, a step before the save that VS Code stopped waiting for, does not fit this trace. Not proven: why the join drops the letter, and whether real VS Code can do the same. The window is very small: a key stroke between the revert and the update of the other view.

Next step: find the common text that the join uses in this order (`src/fileJoin.ts`). A repair touches saving, so it takes the full phases with the spec review. To repeat it: set the variable `GRASPMARK_ORDER_RUNS` to 7154 or more.

### A line of code stays plain after a short stop of the computer (bug, 2027-01-02)

- **Actual:** if reading a line of code takes more than 100 ms (`LINE_LIMIT_MS` in `src/editor/codeReader.js`), the line stays without colours for good, also when only the computer was busy for a moment. **Expected:** the line gets its colours later.
- **Seen:** most likely the cause of one red run of `CodeBlock.LanguageGuessed` (Python) in five full runs of `npm test`. Not proven: the text of that run was not kept. With a limit of 1 ms, the same step fails in all languages.
- The ways to repair it, with measured times, are in the idea "A second try for a slow line of code" above. (Found during Diagram check. Decided by the user on 2027-01-02: a bug of its own.)

### The guess of the language is slow for an odd line of Python (2026-12-29)

- **Actual:** in a code block without a language, a line that begins with `def a(`, goes on with `):` up to 10,000 signs and ends with `!` takes about 350 ms, again at each typed letter and each scroll step. **Expected:** no guess is slow enough to be felt. **Cause:** the pattern `def \w+\(.*\).*:[ \t]*$` in `src/editor/guessLanguage.js` has two `.*`, so its time grows with the square of the length of the line. **Idea:** `def \w+\(.*:[ \t]*$`, and a test with such a line. No real file with such a line is known. (Found by the QA review of PR 20. Decided by the user on 2026-12-29: later.)

### "Copy" and "Run" can lose spaces of a code block with mixed indents (2026-12-28)

Found in the QA review of the buttons "Copy" and "Run". If the fence and the code are indented in different ways, the text that is copied or run can have fewer spaces than the shown one (`textOf` in `src/editor/codeText.js`). Tried with a quote in which the fence has `> ` and the code only `>`, and with a list whose code is indented with tabs and the fence with spaces.

Low: such a mix is rare, and it matters only where spaces count, such as Python or YAML in a heredoc. A repair would measure the extra columns once, for the fence. (User, 2026-12-28: backlog.)

### A diagram that never ends can take others with it (2026-12-28)

Found in Milestone 2a, seen in VS Code 1.151.1. VS Code runs PlantUML for all open documents in one process. While a diagram that never ends is being drawn, up to 10 seconds, no other document can draw. A correct diagram that was changed there 3 seconds after the start of the endless one got "PlantUML did not finish in 10 seconds." after 10.1 seconds. The message stays until its source changes, the user presses "Check", or the document is opened again.

The same may happen with documents that are visible side by side (not tried): a view that the user sees keeps PlantUML for 30 seconds after its last drawing, and until then the endless program cannot be stopped.

Low: such a source is rare. Since the QA review of Milestone 2a "Check" draws again. Idea: let the host tell all views to give up PlantUML after a timeout.

### Diagrams without a mouse or with a screen reader (2026-12-28)

Found in the QA review of Milestone 2a. A small feature of its own: how it should work is open for Phase 1.

- The keyboard cannot reach "Check" and "Copy error and source", and no shortcut calls them (`src/editor/diagrams.js`).
- The keyboard cannot reach the buttons "Copy" and "Run" of code blocks either (`src/editor/codeButtons.js`).
- Every drawing has the name "Diagram" for a screen reader, and the result of "Check" is not announced.
- The keyboard cannot open a link either: that needs Ctrl+click, and the hint with the address shows only under the mouse (`src/editor/linkMouse.js`, decided on 2026-12-28).
- Nothing shows that "Check" is working. A second "Check" with the same result changes nothing that can be seen.
- Five places make a button that leaves the focus in the text, each in its own way (`toolbar.js`, `sendBar.js`, `images.js`, `diagrams.js` and `codeButtons.js` in `src/editor/`). Use one shared function, so that one place decides whether the keyboard reaches a button.

### Smaller rough edges of the diagrams (2026-12-28)

Found in Milestone 2a and its QA review. All low.

- The text of a message below a source cannot be selected with the mouse. The copy button covers most of the need. Cause: `mousedown` is stopped on the whole line, not only on the buttons (`src/editor/diagrams.js`).
- Eight different faulty diagrams above the window move the text in it by 3.5 pixels, correct ones by 0. Likely cause, not proven: the place to scroll to is rounded each time.
- After "The diagram engine could not be loaded." a "Check" repairs only its own diagram. The others keep the message until they are checked, changed or opened again.
- Two repairs of the tests have no check: windows that block each other while one closes, and the share of the threads that Vitest uses. `test/support/projects.test.ts` finds a browser that is closed after each rule only by one spelling.
- The example for the text that must not move stays green without `view.lineBlockAtHeight(0)` (`src/editor/diagrams.js`), so it does not show that this line is needed.
- The mouse on diagrams takes two helpers from the mouse on tables (`lineToMouse` and `stop` in `src/editor/tableMouse.js`). The mouse on links takes `stop` from there too (`src/editor/linkMouse.js`). They belong into `src/editor/mouse.js`.

### Typing is slower with thousands of links in tables (2026-12-28)

- **Actual:** in a document with 100 tables and 6000 links in them, one letter takes about 35 ms, before the links feature 15 ms. **Expected:** as before. Cause: `src/editor/tables.js` draws all tables again after each letter, and now each link in them also gets its address and hint. Other documents show no difference worth a repair. Low. (Found in the QA review of the links; the user put it here.)

### The sounds for finished work and for a new session depend on Claude (2026-12-30)

The scripts of the `graspmark` skill play them only when Claude runs `finish` or `handoff`. If Claude forgets it, there is silence. Idea: a hook of Claude Code, a command that Claude Code itself runs, for example when Claude ends its answer. It works with Claude Code only and has to be installed. (Decided by the user on 2026-12-30: later.)

### An included file that is a link can lead to a request to a server (2026-12-28)

Found in Milestone 2a, from reading the code. If a file in the folder is a link to `\\server\share`, Graspmark learns where it leads only by following it. The file is not read, but Windows has already asked the server. A diagram alone cannot do this: somebody has to prepare the folder. Accepted by the user on 2026-12-28. A repair would read each link before it is followed (`src/includeFiles.ts`).

### Smaller rough edges of the switch key (2026-12-25)

Found in the reviews of the switch key. All low.

- VS Code's own Markdown preview is the active tab: Shift+Alt+V shows "The active tab is not a Markdown file." VS Code does not tell an extension which file the preview shows.
- From reading only: the merge editor and a comparison of several files show the same message.
- Which files are ours is written in three ways in `package.json` and `src/switchView.ts`. Put them together only when a second ending such as `.markdown` is wanted.
- The example with the notebook waits a fixed 3 seconds to see that nothing happens.
- A pinned tab loses its pin when the view is switched (read in the review of PR 11, not tried).

### Checks that were never made (2026-12-26)

Found in the backlog review. All low.

- The switch key on a Mac, and whether Alt+Shift changes the keyboard language in Windows when V is pressed with it.
- The key after Cmd+K on a Mac (`src/editor/shortcuts.js`).
- The formatted view in a theme with high contrast (left out of the manual check of Milestone 0c). The diagrams were checked there on 2026-12-28 and the colours of code on 2026-12-29; the rest of the view was not.
- Installing the plugin of the `graspmark` skill from GitHub: its `todo.md` says done, its `manual-check.md` says open. The user does not remember such an installation (2026-12-26), so try it again.

### Smaller rough edges of images (2026-12-25)

Found in the re-review of Milestone 1c. All low.

- A missing picture whose Markdown fills several lines: the text below moves for a moment when any image file changes.
- A document outside a workspace: a folder that is created after the view was opened, or that is a link, is not watched. One watcher for each folder, without an upper limit; the cost with thousands of folders was not measured.
- Old HTML names without `;` in an address are read as a sign: `a.png?x=1&copyright;y` asks for `?x=1©right;y`.
- An SVG without a size of its own stays 300 pixels wide when the text is between 298 and 302 pixels wide at its first arrival.
- From reading only: three or more pictures directly side by side can lose their place for a moment when an image file changes.
- From reading only: other content under the same address, without a report (from the web, or in a folder that is not watched), keeps the old width; a click below it can reach the wrong line.
- From reading only: the `error` event of an old address that arrives just after the new one was set could mark the new one as failed.

### `SendBar` both decides what is shown and draws it (2026-12-27)

Low.

- `src/editor/sendBar.js`. Found in the DRY and SOLID analysis of the feature about screen space (2026-12-27). Looked at again in Milestone 1d: it grew a little, and only on the side that decides. Split it if a second place draws the state of the sending, or if its texts are translated.

### A click beside a table: the table was gone twice (2026-12-27)

The example "A click beside a table does nothing" (`View.TableClicked`) failed twice in Milestone 1d: once in a slow run, and once in the fast tests on a reviewer's copy. After the click the view showed no table, so probably its source, as if the cursor stood in it. Not seen again in more than 5000 targeted tries, also on a busy computer. The cause is not known: a clumsy test, or a rare real fault. No text is changed. A failure now also tells where the focus was: keep the output if it happens again.

### Draw a table inside a quote with rows and columns (2026-12-26)

- A table in a quote shows as Markdown. Since PR 21 each of its lines has the bar of the quote, its `>` is hidden, and its letters have equal width.
- **Not drawn:** a known limit, a decision of Milestone 1a, also named in "What the new editor of the formatted view leaves out". `draw` in `src/editor/tables.js` takes only tables at the top level, and a comment in the rule `View.TableDrawn` says so. Drawing it changes that rule.
- **Repair (Claude's proposal, not decided):** the table is drawn inside the quote too. The rule `View.TableDrawn` and its comment change.
- (Reported 26-12-26 during the rule wording work, PR 10, as "A table in a quote shows broken Markdown with `>` signs".)

### Toolbar and Enter in the formatted view can change how neighbouring lines read (2026-12-24)

Found by the button and key sweep of the test review of Milestone 1a. No letter is lost, and one undo takes each back. Repeated on 2026-12-26 by running the commands in Node, all cases.

- Enter at the start of an item directly under a paragraph or under the text of its parent item (on 2026-12-26 only with a numbered parent, not with a bullet): the new empty `- ` is read as an underline, so that text shows as a heading until a word is typed.
- Bullet list on an empty line under text or a table does the same to the text above.
- Table or Line inside a list item that goes on: the lines below leave the item. Also seen on 2026-12-29 in an item with an indented paragraph below an empty line: Quote, Code block and Enter at the end of the line of the item. `withOwnParagraph` in `test/support/sweep.ts` lets them pass; take it out with the fix.
- The heading buttons do not know a quote in a list item: "Heading 1" on `- > a` gives `- # > a`, and the quote is gone (found on 2026-12-29 by the QA review).
- Shift+Tab in the code block of a list item takes away the indent that the item needs, so the code leaves the item and the closing fence opens a new code block (found on 2026-12-29 by the sweep; `known` in `damageOf` lets it pass). Table and Line on the first line of such a code block split it in the same way, and the lines below turn into code.
- A formatting button in the line of dashes of a table: it is no table any more.
- Bold, italic and struck on a selection that begins or ends with a sign and touches a letter there: `(ab)` in `x(ab)`, and since PR 11 also `` `todo` `` in `` `todo`s ``. The signs stay visible as text, and every further click adds more. Ctrl+Z takes them back. To be solved for all texts at once (user, 2026-12-26).

### Numbered lists and list buttons can leave a quote or code outside its item (2026-12-24)

Found in the reviews of Milestone 1a. `·` is a space. Repeated on 2026-12-26 by running the commands in Node, except a tab inside a quote (not tried) and the code behind a wrapped line (not repeated: it stayed in its item).

- Enter also numbers anew a list behind a quote that ends the list: `9. x`, `10. y`, `···> q`, `11. z`; Enter behind `x` makes `12. z`.
- A quote indented with a tab stops the numbering, and two items keep the same number.
- A tab counts too narrow when a number grows to three digits, and inside a quote: the indented block falls out of its item.
- Enter on an empty inner item: when the new number is longer, what follows is not moved and falls out of the item.
- A list button leaves behind a quote that follows without an empty line, and code behind a wrapped line without indent.
- Tab on an item leaves its quote with the item above.

### Smaller rough edges of the formatted view (2026-12-24)

Found in the reviews of Milestone 1a.

- A heading over a selection breaks an underlined heading that is not the first line (`### ===`).
- Enter behind `* * *` or `- - -` writes a new list item; so does Enter behind a wrapped line such as `14. bar`.
- Shift+Tab in a code block inside a list can move the code out of the list. "Code block" on a fence right behind `- ` also removes the `- `.
- Bold over several rows of one table breaks the table.
- A document that starts with `---` as a rule counts as front matter up to the next `---`: grey, and the buttons do nothing. Tables in it are still drawn.
- Arrow Left from the line behind a table goes to the start of its last row, not to its end.
- The cursor goes to the edge of the replaced part when an outside change replaces its line together with a different number of lines, or changes more than 2,000 lines at once (left out of Milestone 1b).
- `drawnTableAt` in `tables.js` is not used.
- A double click on a sign in a cell of a drawn table (`→`, `...`, `✅`) selects nothing; in a paragraph `→` and `...` are selected (QA review of PR 7).
- A space typed just before a save that trims (`files.trimTrailingWhitespace`) is taken away under the cursor: `word·`, save, `next` gives `wordnext`. Idea: keep spaces directly in front of the cursor (review of Milestone 1b).
- Undo of a deleted letter in a line that an outside change has rewritten since puts the letter at the edge of that line. Only without a conflict; that is how CodeMirror moves an undo step (review of Milestone 1b).

### Very large content makes the formatted view slow (2026-12-24)

Found in the review of Milestone 1a, measured in Chromium and in Node.

- One very large table makes every key slow, also outside it: 135 KB (2,000 rows) 96 ms, 417 KB about 1.1 s.
- With `---` in the first line and no second one, a button on a large selection is very slow: 100 KB 4 s, 500 KB 150 s.

### Gaps in the tests of the formatted view (2026-12-24)

Found in the test review of Milestone 1a.

- No example for: numbering after leaving a numbered list from an empty inner item, Ctrl+Shift+Z, a reference link, formatting in table cells, the drawn line of `---`, the place of the cursor after Link and Image.
- Of the keys of the formatted view, only Ctrl+Z, Ctrl+Y, Ctrl+B, Ctrl+Shift+V and the key after Ctrl+K (Z) are pressed in VS Code; that the other keys are kept from it is not checked.
- The button sweep does not check the block that holds the cursor, beyond lost letters and undo. Its document has no rule, indented code, image, link definition, footnote or comment.
- The page harness stops comparing the texts once a part is broken on purpose, and accepts the last text the page ever posted.
- "Within one second" is not checked for a file that another program writes; it was measured by hand at about 0.2 s (review of Milestone 1b).
- No scenario for the build that stops because the repair of `@codemirror/view` no longer fits.
- The examples for typing above a table sit under `View.TableDrawn`. `File` and `View` have two step vocabularies and escape alphabets.
- `.trim()` on the text of the window hides spaces; `placeCursor` does not check where the cursor landed; fixed waits; the files under `.doc/` are test data.

### Gaps in the tests found by the review of the rule texts (2026-12-26)

From the QA review of PR 10.

- `Privacy.WebImagesAfterClick`: no example for an image from the web that another program adds after the click. By the code it loads without another click.

### Gaps in the tests of outside changes (2026-12-24)

Found in the test review of Milestone 1b. All low. "Not noticed" means: the fast tests stayed green when it was broken on purpose.

- Not noticed: a last line that is gone right after a replaced one (`outsideChange.ts`); an outside change that the page posts back (`editor.js`); a message to a view that closed before its first text (`pageSync.ts`); a write that stays marked as running after an exception of VS Code (`documentSync.ts`).
- A first text that already counts outside changes is checked only by the simulation (`pageText.ts`).
- "A view closed while its text waits" is a unit test only, not a scenario. The simulation has no CRLF; the slow examples do.
- No check that the log stays free of document text while an outside change or a conflict arrives.
- Two checks that "nothing happened" would also pass if the message never arrived (`editUnaware` in `hostCode.ts`, "lets go of an edit" in `pageText.test.ts`).
- The conflict table in `outsideChange.test.ts` does not say which part is the user's. The check of a very large text has a time limit of 3 seconds.
- "Typing is posted again after an outside change that was taken back" rests on a check of the counter that its step does not name. "A line without line end" gets a line end from its step; the unit test has the exact case.
- Step phrases that nearly repeat each other in `View.steps.ts` and `File.steps.ts`. "... was opened with the installed package" means another observation in each of the two files. "A number replaced on both sides" repeats the setup of an undo example. The window trial with two views waits fixed times.

### Gaps in the tests of the code colours (2026-12-29)

Found by the QA review of "Colours for code" (PR 20). The code is right today, but no test turns red when one of these lines is taken out. Decided (user, 2026-12-29): later, not in PR 20.

- `src/editor/codeColours.js`, `update`: no new colours while the mouse button is held, when the text or the visible part changes meanwhile. A second guard in `read` covers only results that come late.
- `src/editor/codeColours.js`, `draw`: old colours stay until the reading is done (two places).
- `src/editor/codeColours.js`, `update`: a block that has failed gets another try after a change.
- `src/editor/codeColours.js` and `src/editor/readableColours.js`, `destroy`: the timer and the observer of the theme end with the editor. The user would see nothing, because VS Code throws the page away.

### The build does not notice a host file that is missing in its list (2026-12-29)

`hashInputs` in `scripts/editorBuild.ts` names by hand the six files that the editor takes from `src/`. The list is complete today. If the editor imports another one and nobody adds it, a change of that file does not start a new build, so `npm run webpack` and the fast tests use an old editor. `npm run package` always builds. Idea: after the bundling, compare the list with the inputs in the `metafile` of esbuild, and stop if one is missing. (Found by the DRY and SOLID analysis of PR 20. Decided by the user on 2026-12-29: later.)

### Gaps in the checks of the build (2026-12-26)

Found while the rules of `Package` were reworded. Read in the code, not tried out.

- `npm run check:page` checks only the messages of `src/markdownEditorInitScript.js`. The files in `src/editor/` send messages too (for example `openSettings`), and a mistyped name there is not found.
- `npm run webpack` does not notice that `package.json` names another version of an editor library, if `package-lock.json` has not changed too, `npm ci` has not run and no source has changed: `package.json` is not in the list of inputs in `scripts/editorBuild.ts`. `npm run package` notices it.

### A file that cannot be read is tried each second (2026-12-31)

A question file that cannot be read is tried again each second, without an end. Low. (26-12-31 Question sound outside the workspace, review.md F5, low)

### Rare orders of events while sending (2027-01-01)

Found by the random test `test/support/sendOrder.test.ts`, which mixes typing, undo, saving and another program that writes the file, in two views. Nobody has seen them in use. Its normal 5,000 runs are green; with 40,000 runs, 11 fail, all with two views. The code before task 25 of "Guided tests" has the same kinds. Low.

- Two views of one file are open. A letter typed in one of them, in the milliseconds while the other one saves the sending, is saved with the tick, so Claude reads a text that was not sent as it is.
- Ctrl+Z comes while VS Code saves over a text, or while another program's change is undone: the page shows a pause, but the file keeps the older sent text with its tick.
- A typed letter is lost while another program writes the file again and again during saves and reloads. One of these runs happens with one view too (run 5344). The order of events in runs 10624 and 16739 is not known.
- A save is left out (run 13633, order not known), or a tick is in the document and not in the file. With one view this was 3 of 40,000 runs, and the bar then offers "Save".

### The tools of the bridge send Claude in a circle after a strange round (2027-01-01)

Found by the QA review of "Workflow panel" (F4). Low.

- After Claude has read the answers, another program writes a round with another heading into the question file. Then `place` names `hand_over`, and `hand_over` refuses the file and names `place`. With a ticked done box, `place` names `take`, and `take` names `place`.
- Since "Workflow panel", `finish` names a way out if the work has ended: the user deletes the file. If the work goes on, no tool names one.
- Seen in use on 2027-01-01 in the project dev-wf-cli: Claude itself wrote the round into the file before it called `place`. The way out was to take the draft out of the file, call `place`, and then write the round again.
- Wanted: `place` says how the file gets free, or takes the strange round over.

### One stuck test window turns all slow tests red (2027-01-01)

In the slow run of the review of "Guided tests", one window got stuck in the preparation of a link test: a tab did not move into a second group within the time limit (`openLinks` in `test/window/realVsCode.ts`). 392 tests were red, and they hid a test that was red for a reason of its own.

- **Cause of the stuck window:** not proven. It came back at the same place in a slow run of "Workflow panel" (407 red). The keys that move the tab did nothing, probably because the view was still opening. Since then the test presses them again while there is no second group (`moveToNewGroup`).
- **To change:** an error of one window turns only the tests red that need this window (`test/support/observed.ts`).

### Harness adapters for Claude Code, OpenCode and Codex (2027-01-02)

Wanted by the user: Graspmark must not be coupled to one harness. Target design: ports and adapters. The host and the bridge depend on an interface, and each harness implements it in one adapter. OpenCode gets its own adapter too, even if it is small.

- Coupled to Claude Code today:
  - Registration of the bridge, and the check for an existing entry: `src/setUpClaude.ts`.
  - The folder of the skill and the update of its copy: `src/questionPlaces.ts` (`claudeFolder`), `src/skillCopy.ts`.
  - Discovery of projects through the trusted folders in `.claude.json`: `src/questionPlaces.ts` (`claudeListFile`, `trustedProjects`).
  - Notification of the agent: the command `wait` relies on a harness that resumes the agent when a background process exits. OpenCode 2.7.0 does this (tried). Codex did not in the only trial, see below.
  - Texts for the agent and for the user that name Claude. The first line of the question file says "Claude works on them" also while OpenCode works (seen on 2027-01-02).
- Already independent of the harness: the protocol of the bridge. Codex 0.164.0-alpha.11.1 starts it, lists its seven tools, and `settings` and `place` answer (tried on 2027-01-02, without a model).
- OpenCode can take over a work from Claude Code between two rounds and give it back, also after a broken session (tried on 2027-01-02, with OpenCode 2.7.0 and a free model).
- Codex asked a question with Graspmark, but did not go on after Send (tried on 2027-01-02 with `gpt-6-luna`, through `codex app-server`). It started the command `wait` with `Start-Process`, as a program of its own. Not tried: the same command in a terminal of Codex itself.

### The page "Work" as a dashboard (2027-01-02)

Next feature after the diagram check (user, 2027-01-02).

- The picture at the top stays about as it is, in the style of a mind map.
- Below it, each work that waits for the user or is in progress gets a card of its own, easy to tell from the others: links to click, the list of the reports, start and end time, and everything else that helps.
- Open for Phase 1: whether PlantUML draws the cards, or the page gets a view of its own. Graspmark's Markdown knows no cards.

### Shorten the `plantuml` skill (2027-01-02)

Decided by the user on 2027-01-02, after the merge of the diagram check. When the hook works, take the check by hand and the errors that the program finds out of the skill. The choice of the kind, the style file and the colours for a dark theme stay. The skill is in the AiPrompts repository, so it gets a commit of its own there.

### TypeScript 7 when the lint supports it (2027-01-01)

The project stays on TypeScript 6.0.3, because `typescript-eslint` does not support version 7 yet. Look again when it does.

## From reviews

- [ ] Two checks wait a fixed time and can pass on a slow computer (27-01-01 Workflow panel, test-quality.md F6, low)
  - Wanted by the user: if the time is over and there is no result, the test ends as inconclusive, not green.
- [ ] A slow example does not check which tab is in front (27-01-01 Workflow panel, test-quality.md F8, low)
- [ ] Memories and records are read by different rules (27-01-01 Workflow panel, dry-solid.md F5, low)
- [ ] `works.ts` has several duties (27-01-01 Workflow panel, dry-solid.md F6, low)
- [ ] A newer copy of the engine that appears meanwhile has no test (27-01-02 Diagram check, test-quality.md F10, low)
- [ ] `setUpClaude` collects, words and acts in one function (27-01-02 Diagram check, dry-solid.md F6, low)
- [ ] With settings that are no UTF-8, the start of VS Code can now update the skill beside the plugin (27-01-02 Diagram check, dry-solid.md F8, low)
