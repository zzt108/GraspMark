# Plans and issues

Backlog of milestones, ideas and issues.

## Milestones

Built in this order, each as one feature. Goals and first ideas for the checks are in the starting specification (linked). When a milestone is done, tick it and link its feature folder.

The notes under a milestone are input for its Phase 1. Those marked (R) come from the review of the starting state on 2026-12-22.

### [x] Milestone 0a: [Test safety net](project-starting-spec.md#0-clean-base)

- Decided 2026-12-22: Milestone 0 is split. 0a puts BDD tests around the original code and records its failures, without changing how it behaves. 0b makes the changes, protected by those tests.
- Decided 2026-12-22: tests run on Windows only. This replaces the starting specification's "Windows, macOS and Linux" check.
- Decided 2026-12-22: Node 24 LTS. Vitest 5 does not support Node 23. Pin it with `.nvmrc` and `engines`.
- (R) Add samples for: CRLF, BOM, no final newline, `|` inside code in a table cell, `<br>` in a table cell, a code block inside a list, a list starting at 3, `> [!NOTE]`, `json` and `js` code blocks, a relative image, one long realistic document. Leave the existing 25 as they are.

### [x] Milestone 0b: [Clean base](project-starting-spec.md#0-clean-base)

Finished on 2026-12-23: [feature folder](<26-12-22 Clean base/spec.md>). What is still open moved to Milestones 0c and 1.

- Decided 2026-12-22: the rest of Milestone 0 is split again. 0b changes everything except CKEditor, 0c upgrades CKEditor.
- From the starting specification's section 0: rename, `.vsix` build, no document text in logs, optional editor for `.md` files.
- Decided 2026-12-22: two data loss bugs are fixed here, see Done: "A reopened formatted view can overwrite newer text with old text" and "An edit is lost when one keystroke changes the text twice".
- (R) `.vscodeignore`: `!**/dist/**/*` pulls about 1,975 `node_modules` files into the package when the sub-package is installed, and also files from `test/node_modules`. Use anchored paths, drop the source maps, check the packaged file list.
- (R) Document text is logged by the extension host and by `markdownEditorInitScript.js`. The host also logs document paths, and the script inside the page's HTML (`markdownEditor.ts`) logs the whole editor object. Our code in the editor build (`ckeditor5-build-markdown/src/ckeditor.js`) logs only command names, so it needs no rebuild for this.
- (R) The scroll listener in `markdownEditor.ts` is never disposed, so closed editors leave listeners behind.
- (R) The webview policy sets only `script-src`, and there are no `localResourceRoots`. Start from `default-src 'none'`. The nonce uses `Math.random`.
- (R) Identity: extension ID, publisher, command and view IDs, starting version, README, minimum VS Code version. The licence is "version 3 or later" in `LICENSE.txt` but `GPL-3.0-only` in the starting specification's manifest: choose one.
- From Milestone 0a: when the document text leaves the logs, keep a log line without it for `View.Opens`; the test knows the page is ready from the host's log line about `initialized`.
- From Milestone 0a (review R3): nothing checks the types of the test code. Add TypeScript, a `tsconfig.json` and a `typecheck` script to `test/`, together with the repair of `npm run lint`.
- From Milestone 0a (test review T2): the tests load the real page only in Chromium. Decided 2026-12-22: Playwright drives the real VS Code to check that the page shows the text and accepts an edit.
- From Milestone 0a (test review): add examples for scrolling without document text in the logs, for undo right after opening (before the editor upgrade), and a rule for the commands that switch the views and for the active view.
- From Milestone 0a (test review), not checked by any test: pasting as plain text, the clean-up after closing a view, and that a posted text equal to the document changes nothing.

### [x] Milestone 0c: [CKEditor upgrade](project-starting-spec.md#0-clean-base)

Finished on 2026-12-23: [feature folder](<26-12-23 CKEditor upgrade/spec.md>).

- Upgrade CKEditor from 35 to 49, protected by the tests of 0a. Needs Milestone 0b.
- From Milestone 0b: delete the `@import` of a Google font in `ckeditor5-build-markdown/src/styles.css`. Browsers ignore it today only because of its place in the built style sheet; the page's policy would block it.
- (R) Start with a short block-editing spike before the full migration, because Milestone 1 may still replace CKEditor.
- (R) The failures of the old editor are recorded (0a). After the upgrade record a second baseline: the Markdown converter changed between the versions, so other samples will fail.
- (R) `ckeditor5-build-markdown`: the committed build is 35.4.0, the lock file pins 35.1.0. Make the build reproducible or stop committing its output.

### [x] Milestone 1a: [Editor replacement](project-starting-spec.md#1-safe-files)

Finished on 2026-12-24: [feature folder](<26-12-23 Editor replacement/spec.md>). What is still open is under Issues.

- Decided 2026-12-23: Milestone 1 is split. 1a makes an edit change only what the user touched, 1b handles changes from outside, 1c adds backups and what is left.
- Decided 2026-12-23 after a trial: CodeMirror 6 replaces CKEditor. The user edits the Markdown text itself and sees it formatted. Raw source cards and block identity are no longer needed. Design and trial: [feature folder](<26-12-23 Editor replacement/facts.md>).
- Decided 2026-12-23: a table is edited as Markdown source and shows as a table again after the edit.
- (R) The first keystroke is lost after any save where the text already matches.

### [x] Milestone 1b: [Outside changes](project-starting-spec.md#1-safe-files)

Finished on 2026-12-24: [feature folder](<26-12-24 Outside changes/spec.md>). What is still open is under Issues.

- An outside change appears within one second, typing afterwards keeps both changes, and the user sees both versions of a conflict. Also for two formatted views of one document.
- (R) Every formatted view refreshes when any file is saved.
- From Milestone 0b, accepted: a save in the few milliseconds between the start of a page that is loaded again and its `initialized` message can still give it an older text. From reading the code.

### [x] Milestone 1c: [Backups and leftovers](project-starting-spec.md#1-safe-files)

Finished on 2026-12-25: [feature folder](<26-12-25 Backups and leftovers/spec.md>). What is still open is under Issues.

- Decided 2026-12-25: no backup is built. Git and VS Code's Local History are enough. Design: [feature folder](<26-12-25 Backups and leftovers/spec.md>).
- Decided 2026-12-25: images from the computer are drawn too, without a click.
- Decided 2026-12-22: images from the web, blocked since Milestone 0b, load here after a click. Needs a check.
- Decided 2026-12-23: images embedded in the text (`data:`) are drawn again here. Since Milestone 1a every image shows as source.
- From Milestone 0b: no test checks pasting as plain text (`plainPaste`).
- From Milestone 0b: `src/messages.ts` holds the types of the messages, but the build does not check the page's script against them; only the editor does.
- From Milestone 0b: that images from `*.vscode-cdn.net` are blocked was seen in Chromium, not with a real image inside VS Code. Check it together with loading images after a click.

### [x] Milestone 1d: Joining unsaved changes with the file on disk

Finished on 2026-12-27: [feature folder](<26-12-27 Unsaved changes/spec.md>). What is still open is under Issues.

- Decided 2026-12-24, in Phase 1 of Milestone 1b: when the user has unsaved changes and another program writes the file, the two are joined automatically if they do not touch the same part, else the user is asked. The unsaved text has to be thrown away for a moment, and 1c builds no backups (2026-12-25), so this milestone needs a temporary copy of its own.
- Decided 2026-12-26: comes after the feature about screen space, the bug package and the links (see "Next" under Ideas), and before Milestone 2. Changed on 2026-12-27 (user): it comes before the links. The better text of the bar's "Not saved yet" is not part of it: it belongs to the feature about screen space (user, 2026-12-26).
- "Send" and "Save" over newer text of the same length or with an older time are part of the [bug package of 2026-12-27](<26-12-27 Shortcuts, switch and send/spec.md>). Left for this milestone: Ctrl+S, automatic saving, and "Save" in the question at the switch of the view can still overwrite it (tried with Ctrl+S on 2026-12-27).
- Newer text of the same length (read in the program files of VS Code 1.151.1 on 2026-12-26): VS Code refuses a save only when the file is newer and its size differs. If another program wrote text with the same number of bytes, the save overwrites it without a message. Found in the spec review of the feature about screen space; the host reads the file there anyway and could notice it. Tried in VS Code 1.151.1 on 2026-12-27, with an unsaved answer and "Send": the same happens when the text has another length but the modification time of the file is the same as before or older, for example after a copy that keeps the time. The bar said "Sent", and the text of the other program was gone. With a time that was 1 ms newer, VS Code refused the save and the bar said so. The buttons "Send" and "Save" no longer do this since PR 13.
- Trials, first design and its open risks: `facts.md` (2, 3, 9, 10) and `roast.md` (E) in the [feature folder of 1b](<26-12-24 Outside changes/roast.md>).
- Built on 2026-12-27, see the [feature folder](<26-12-27 Unsaved changes/spec.md>). Limits that stay: "File: Save without Formatting" and closing the window are not protected; text that nobody could read before the save, or that came during a save of more than 2 seconds, can get lost; network drives are not tried (`spec.md` §4).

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
    - First tasks, from the DRY and SOLID analysis of 2a, without a change that the user sees: one key for each block from language, source and theme, instead of five comparisons (`src/editor/diagrams.js`); the reading of PlantUML's errors in a file of its own, apart from the wording for every language (`src/editor/diagramResult.js`); the text "did not finish in 10 seconds" made from the number in `diagramFrame.js`.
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

**Next (chosen by the user, 2026-12-29), in this order:**

1. A package of three small bugs of the formatted view (user, 2026-12-28): "The mouse pointer does not become a hand over a link"; the button Struck at the start of a line, from "Toolbar and Enter in the formatted view can change how neighbouring lines read"; and the small repair of "A table in a quote shows broken Markdown with `>` signs".
2. "A sound when a question waits", in the scripts of the `graspmark` skill.
3. "Guided tests".
4. The rest of Milestone 2. Its icon libraries have a low priority.

### A second key after another first key than Ctrl+K is also typed (2026-12-27)

Left out of the [bug package of 2026-12-27](<26-12-27 Shortcuts, switch and send/spec.md>): the formatted view knows only Ctrl+K as the first key of a shortcut. For a shortcut of the user's own with another first key, the second key is typed into the text.

### Undo does not take the unsaved mark away (bug, 2026-12-26)

- **Actual:** after typing a letter in the formatted view, Ctrl+Z takes it out again, but the document stays marked as unsaved, although its text is the same as in the file. **Expected:** the mark goes away when undo brings back the saved text, as in the plain-text editor. Probable cause (read, not tried): the formatted view has an undo history of its own (`src/editor/editor.js`). The undo reaches the document as one more edit (`applyEdit` in `src/markdownEditor.ts`), not as an undo of VS Code. Until it is fixed, saving takes the mark away. Neighbours: redo, and Milestone 1d, because a document with the mark counts as having unsaved changes when another program writes the file. (Reported 26-12-26 during Phase 1 of the three small bugs.)
- **Left out by the user on 2026-12-27.** Tried: "Revert File" takes the mark away and keeps the text and the redo history. But the command takes no file and works on the active tab, so a change of the tab at that very moment can throw away the unsaved changes of another file. During a running save it takes the mark away without loading the file. VS Code's own undo took back only one of three typed letters. Wait for a way of VS Code to do this for one file. Details: `spec-review.md` (H2, M1, M2) and `facts.md` of the [bug package](<26-12-27 Shortcuts, switch and send/spec.md>).

### The mouse pointer does not become a hand over a link (bug, 2026-12-28)

- **Actual:** over a link that can be opened, the mouse pointer in the formatted view stays the one for text, also while Ctrl is held. **Expected:** a hand, so that the user sees that a click leads somewhere. Cause (read, not tried): no code sets it. `.cm-link` in `src/editor/styles.css` has only a colour and an underline, and `src/editor/linkMouse.js` looks at Ctrl only when the button goes down. The specification of the links does not mention the pointer. To decide: the hand always, or only while Ctrl is held (Cmd on a Mac), because a click without Ctrl puts the cursor into the link. Neighbours: links in drawn tables, the source of a link while it shows (it opens too), and images inside a link; a link that leads nowhere (no `data-address`) gets no hand. (Reported 26-12-28 during Phase 3 of the buttons on code blocks.)

### Limits of the links in the formatted view (2026-12-28)

Links open since 2026-12-28, see the [feature folder](<26-12-28 Open links/spec.md>). Left out, all low:

- There is no key that opens a link: see "Diagrams without a mouse or with a screen reader".
- A link with a label (`[a][label]`) in a table shows as source and does not open.
- An empty folder that the Explorer hides gets no message.
- Not tried: a Mac, a file outside the workspace in a running VS Code, links in an untitled document.

### Test runs on macOS and Linux

Parked on 2026-12-22: Windows only for now. Take it up when the project has a remote with CI, or before a public release. On 2026-12-26: the public GitHub repository is there, CI is not.

### What the new editor of the formatted view leaves out (2026-12-23)

From the design of Milestone 1a: editing a table in its cells, tables drawn inside lists and quotes (5 of 380 real tables; for quotes see "A table in a quote shows broken Markdown with `>` signs"), pasting formatted text from Word or a web page. Opening a link from the view has an entry of its own: "Limits of the links in the formatted view".

### Zoom of the formatted view (2026-12-24)

The user's wish after the manual check of Milestone 1a: change the text size of the formatted view with Ctrl+mouse wheel and/or toolbar buttons. Today the view has no size control of its own, and its text does not follow `editor.fontSize`; only the zoom of the whole VS Code window (Ctrl+= and Ctrl+-) changes it.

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

The user's wish: analyse the `graspmark` skill, and move everything deterministic into the logic of Graspmark, for example the sound when the question file is updated. Deterministic means: the same input always gives the same result, so no AI is needed. Today Claude carries out these steps from the text of `SKILL.md`. That costs tokens, and a step can be forgotten.

Candidates from a first look, not analysed yet:

- The sound when a new round of questions waits: see "A sound when a question waits" below.
- The state line at the top ("waiting for you", "answered, in progress"): the view could show the state by itself.
- The place and the name of the question file, and the line in `info/exclude` that keeps it out of Git.
- The checks of a question file before it waits: a heading, no heading twice, the done box as the last line, no forbidden signs.
- Opening the question file in the formatted view when it is new.

What stays with Claude: writing the questions, the recommendation, and understanding the answers.

To decide in Phase 1: for each step whether it goes into the extension or into the scripts of the skill. The extension works only while VS Code is open with the file or its project; the scripts run without VS Code, but only when Claude starts them. Also: how Claude learns the result of a step that the extension does, and what happens when the skill is used without the extension.

### A sound when a question waits (2026-12-27)

- Asked for by the user: Graspmark gives a sound when a question waits for the user. Today only the state line of the question file and the chat say so. One sound is not enough: the Bluetooth speaker of the user needs time to wake up, so there are two sounds, 10 to 15 seconds apart. They differ: a short one that wakes the speaker (`chimes.wav`), then the signal (`Ring01.wav`, chosen by the user). Until this is built, a rule in the user-level `CLAUDE.md` lets Claude play them.
- Decided (user, 2026-12-29): the scripts of the `graspmark` skill (`written` or the start of `watch`), because they run for every round, also when the question file is not open in VS Code. To decide in Phase 1: which of the two commands, a setting to turn it off, which sound, macOS and Linux.

### A button that leads to new text (2026-12-27)

The user's wish: "move to top/change button when something new appears in the editor". When another program changes the document, for example when Claude writes the next round of questions, the formatted view keeps its place, so the user may not notice the new text or has to look for it. A small button that shows only then leads to the top of the text or to the change. It could float beside "Show toolbar" and "Send" (`src/editor/corner.js`).

To be decided in its Phase 1: one button or two (top, change); where it leads when several places changed or the whole text was replaced; when it goes away; whether the new text is marked too.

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

### Guided tests (2026-12-26)

A long-term goal of the user (2026-12-25): Graspmark leads the user through a manual check, step by step, with "OK", "Something else" and a comment for each step. The outcome is written into the file, and Claude reads it. Design: sketch D of the [long-term goals](<26-12-25 Long-term goals/roast.md>). Its place in the order: see "Next".

Open questions from its review:

- Does the user want to do the manual checks, if they were easier? The last one (PR 12, 8 steps) was done with the user.
- Claude and the user write into the same file: possible since Milestone 1d, which joins unsaved changes with the file.
- Testing Graspmark with Graspmark can open the page in the wrong window.

### The diff beside the approval of a commit (2026-12-29)

A question file lists the files of a commit that waits for approval. One click there would show what changed in each file. Not checked: whether a link can open a diff today.

### A panel with the state of the workflow (2026-12-29)

High priority (user, 2026-12-29). A panel shows the phase, the progress, the next task and the question that waits. It only shows what another program finds out, and has no logic of its own.

- The source of its data does not exist yet.
- Graspmark is a public product, and `dev-workflow` is the user's own process. So the panel can be turned off, or is an extension of its own. To decide in Phase 1.

## Issues

### A typed letter can get lost in a very rare order of saves (2026-12-29)

Seen only in the test `test/support/sendOrder.test.ts`, which plays typing, sending and saving in random orders: in 1 of 60,000 orders (seed 7154) a typed letter is missing at the end. The code without the pause of a question file fails in the same way, so the fault is older. The usual 5000 orders of a test run are green.

Likely cause, not proven: a step before the save took 5 seconds, VS Code stopped waiting for it after 1.5 seconds, and wrote its older text. The user has not reported such a loss. First step: play this order alone, and find out whether real VS Code can do the same. To repeat it: set the variable `GRASPMARK_ORDER_RUNS` to 7154 or more.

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

### Light boxes of a diagram are unreadable in a dark theme (2026-12-28)

- A PlantUML element with a light background of its own, such as `rectangle "Import" as a #FFD9D9`, has white text in a dark theme. **Actual:** white on `#FFD9D9` has a contrast of about 1.3 to 1, on `#D9F2D9` about 1.2 to 1. **Expected:** the text is readable in both themes, at least 4.5 to 1. **Cause:** for a dark theme Graspmark draws with PlantUML's option `dark` (`src/editor/diagramWorker.js:61`). It makes the text white, and a colour in the source changes only the background. Not caused by a missing file: the diagram includes no `style.puml`, and its project has none. With this project's `.doc/style.puml` it would not happen, because each status there sets the text colour too. **Neighbours:** a dark background in a light theme (not tried), and the `plantuml` skill, whose rules for colours apply only when the project has a `style.puml`. **Ideas:** let Graspmark choose dark or light text by the background when the source sets no text colour, and tell Claude in the `graspmark` and `plantuml` skills to set the text colour with every background. (Reported by the user 26-12-28 during Phase 1b of "Open links", seen in a question file of another project.)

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

### Clipboard tests fail while the screen is locked (2026-12-25)

A slow test that uses the clipboard fails while the screen of Windows is locked. Last seen on 2026-12-29: 7 tests were red, and green again with an unlocked screen. Decided (user, 2026-12-29): such a result is inconclusive. It does not block a PR or anything else.

### A table in a quote shows broken Markdown with `>` signs (2026-12-26)

- **Actual:** with the cursor outside the quote, the first row of the table has the bar of the quote and no `>`. Every row below it shows its `>` and has no bar, so the bar of the quote breaks. The table is not drawn, only its Markdown shows. **Expected:** at least the same look on every line of the quote: the bar, and no `>`. Best: the table is drawn with rows and columns inside the quote.
- **Cause** (code and syntax tree read, not yet tried in the view): the `>` of the first row stands in front of the `Table` node, but those of the other rows are inside it. For a table in a quote, `table` in `src/editor/preview.js` makes the text grey and returns `false`, so the drawing skips these `QuoteMark` nodes.
- **Not drawn:** a known limit, a decision of Milestone 1a, also named in "What the new editor of the formatted view leaves out". `draw` in `src/editor/tables.js` takes only tables at the top level, and a comment in the rule `View.TableDrawn` says so. Drawing it changes that rule.
- **Neighbours:** other elements over several lines that `quiet` skips have the same cause by the code: an HTML block and a comment block in a quote.
- **Example:** a quote with a bold line, an empty quote line, a table of four columns and three rows, an empty quote line and a paragraph (`> **Where to put them**`, `>`, `> | City | Best gain | ...`, `> |---|---|---|---|`, ...).
- **Repair, small:** every line of the table gets the bar and hides its `>`; the table stays Markdown.
- **Repair, full (Claude's proposal, not decided):** the table is drawn inside the quote too. The rule `View.TableDrawn` and its comment change. The small repair is still needed for the time when the cursor is in the table and its Markdown shows.
- Branch `bug/table-in-quote`, to be created when picked up.
- (Reported 26-12-26 during the rule wording work, PR 10, with a screenshot.)

### Toolbar and Enter in the formatted view can change how neighbouring lines read (2026-12-24)

Found by the button and key sweep of the test review of Milestone 1a. No letter is lost, and one undo takes each back. Repeated on 2026-12-26 by running the commands in Node, all cases.

- Struck at the start of a line writes `~~~~`, which opens a code block: the rest of the document shows as code until a word is typed. `test/support/sweep.ts` leaves this one case out; take the exception out with the fix. Since PR 11 it also happens with the cursor in front of inline code at the start of a line.
- Enter at the start of an item directly under a paragraph or under the text of its parent item (on 2026-12-26 only with a numbered parent, not with a bullet): the new empty `- ` is read as an underline, so that text shows as a heading until a word is typed.
- Bullet list on an empty line under text or a table does the same to the text above.
- Table or Line inside a list item that goes on: the lines below leave the item.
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

### Gaps in the tests of the code colours and of the pause (2026-12-29)

Found by the QA review of "Colours for code" (PR 20). The code is right today, but no test turns red when one of these lines is taken out. Decided (user, 2026-12-29): later, not in PR 20.

- **First, because it is about sending answers:** `src/sending.ts`, `look`: nothing is saved if the user ticks the box again while the save of the pause waits. Idea: in `test/support/sending.test.ts`, let `save` ask `isWanted` only after a wait, and call `ends()` during the wait.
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

## Done

Ideas and issues that are finished. Their texts are as they were.

### Colours for code in fenced code blocks (2026-12-26, done in PR 20)

The user's wish from the trial of the rules: a fenced code block shows its code in colours (syntax highlighting), for example Gherkin, JSON or TypeScript. Belongs near "More colours in the formatted view" and "A copy button on fenced code blocks".

Specification: [Colours for code](<26-12-29 Colours for code/spec.md>).

### Taking back an answer after "Send" (2026-12-29, done in PR 20)

Taken into the feature "Colours for code" (user, 2026-12-29), section 7 of its `spec.md`.

The user's wish: if the user empties or deletes the done box after "Send", Claude stops, says that it waits, and goes on only after the next "Send". Today the `watch` of the `graspmark` skill reports only a ticked box with a new text, so Claude works on with the old answers and does not notice. Idea: `watch` ends with a word of its own, such as `reopened`, when the box was ticked at the last `take` and is empty or missing now, in both scripts (`question-file.sh`, `question-file.ps1`), and the skill says what Claude does then. To decide: what happens with a step that already runs, and that a deleted box takes the "Send" button away, so the user needs a way to get it back. Also the user's idea (2026-12-29): the label of the done box shows the state, for example "Paused" while it is empty and "Ready to send" when it is ticked. To decide: the exact words, in which language, and whether only the view shows them or the file changes. Until then Claude does this by hand in this project.

Specification: section 7 of [Colours for code](<26-12-29 Colours for code/spec.md>).

### [Fixed in PR 20] The package lacks the licence notices of the bundled libraries (2026-12-23)

Found in the spec review of Milestone 0c. The editor (CodeMirror since Milestone 1a) brings libraries under the MIT licence, whose text has to go with every copy that is given to others. The bundled file keeps only the notices that stand in the code.

Partly done: since Milestone 2a the package holds the licence of PlantUML (`dist/diagramEngine.LICENSE.txt`). The notices of the editor libraries (CodeMirror, Lezer) are still missing.

Must be done before the `.vsix` is given to anyone. Fix idea: the editor build writes a file with the notices from the list of bundled packages. Settle it together with the licence question of Milestone 2.

The build writes the licence texts of all bundled packages and grammars into the package, and stops if one is missing (`Package.LicencesIncluded`).

### [Fixed in PR 13] Shortcuts, focus, switching and sending (bug package, 2026-12-27)

Specification and tasks: [Shortcuts, switch and send](<26-12-27 Shortcuts, switch and send/spec.md>).

Repaired: "The second key of a VS Code shortcut is also typed into the text", "The switch of the view can close the tab of another file", the tab group that is lost when its only tab is switched, "Send" and "Save" over newer text, and the focus that did not come back after the command palette, Zen Mode or "Cancel" (found in the manual check and the QA review). "Undo does not take the unsaved mark away" was left out (user, 2026-12-27) and stays under Ideas.

### A copy button on fenced code blocks (2026-12-25, done in PR 18)

Asked by the user while answering a question file in the formatted view: a button or an action that copies the text of a fenced code block (between the ``` lines) to the clipboard, without the fences.

Since Milestone 2a the code that copies a text and checks that it is on the clipboard is there (`src/clipboard.ts`, the message `copy`).

Specification: [Code block buttons](<26-12-28 Code block buttons/spec.md>).

### Run a script from a fenced code block (2026-12-28, done in PR 18)

Asked by the user during the manual check of Milestone 2a, whose question file holds a command to run: a fenced code block with a script, for example `powershell` or `bash`, can be run from the formatted view.

Notes from Claude for Phase 1, nothing is decided:

- Safety: the document can come from somebody else. Nothing runs without a click, the user sees the whole command before, and a workspace that VS Code does not trust gets no button.
- To decide: run at once in the terminal of VS Code, or only put the command there so that the user presses Enter; which languages; what happens with several lines; the folder in which it runs; whether Claude gets the output.
- Belonged near "A copy button on fenced code blocks" (the same place for the button) and "Guided tests" (steps with commands).
- What was decided stands in the [specification](<26-12-28 Code block buttons/spec.md>).

### A Send button in the formatted view (2026-12-25, done in PR 8)

The user's wish after answering Claude's questions in a file for the first time: one button that says "filled in, the answer can go back to Claude", instead of saving and writing "done" in the chat. After the press it counts down 5 seconds and offers Undo; only then is the answer sent (user, 2026-12-25). See [its specification](<26-12-25 Send button/spec.md>). Belongs to sketch B of the [long-term goals](<26-12-25 Long-term goals/roast.md>).

### A `graspmark` skill for question files (2026-12-26, done in PR 9)

Decided (user, 2026-12-26): a separate `graspmark` skill for any project. The rules for a question file, which are the sign of the done box, the state line, the ticked recommendation and the watching script, move out of `dev-workflow` into it, and `dev-workflow` then only names it. The skill lives in this repository (user, 2026-12-26). See [its specification](<26-12-26 Graspmark skill/spec.md>).

### Exact and simple wording of all rules (2026-12-26, done in PR 10)

The user's wish: it is very important that the feature files and the rules are easy to understand and exact. After PR 9, as a small task of its own.

- Review the text of every rule with the BDD Simple English review of the `test-review` skill: whether the text is exact, whether it is simple, and whether a new reader without any context understands it. The user decides on each new text, from a table with the text of today and the proposed one.
- Change a step of a scenario only where a reader can misunderstand it, because the steps are bound to the code of the tests. The IDs of the rules and the behaviour of the tests stay.
- Decided (user, 2026-12-26): in a new session, in small portions, one area after the other, for example first `QuestionFile` and `Send`. After the first portion the user says whether the direction is right.
- Decided (user, 2026-12-26, after the first portion): the direction is right, but the user does not want to check every rule by hand. Claude learns from the remarks and applies the rest itself, about 10 rules in a portion. Only a text that Claude is not sure about becomes a question. The approval of each commit stays.
- Known examples: `View.ShortcutsWork` says nothing that can be broken, `View.EnterWorks` does not mention Backspace and Tab, `Package.CarriesVersion` can only be understood together with the rule before it.
- `QuestionFile.OnlyNewAnswers` speaks only of watching, but its scenario "The answers to another round are not read" is about `take`.
- The user read eight rules with one example each on 2026-12-26. The hardest were the technical terms and that the text does not say why the rule matters. The plain English, the signs (`\n`, `·`, `^`), the tables and the Given / When / Then form were not marked as hard.

  | Rule | Rule clear? | Example clear? | What was not clear |
  | --- | --- | --- | --- |
  | `File.ConflictShowsBoth` | no | no | "an outside change change" (grammar), "both sides", "the lines "12"" for one line, "last post". Took about 10 minutes |
  | `File.LineBreakKept` | yes | yes | Needs to know how Graspmark works inside |
  | `View.EnterWorks` | no | yes | "what fits the place of the cursor" |
  | `View.ShortcutsWork` | yes | yes | Nothing |
  | `Send.StateTrue` | not marked | not marked | "VS Code gets slow", "has the ticked box and all changes" (too short), "without a button" |
  | `QuestionFile.SameDoneBox` | yes | no | "as Graspmark in every example" |
  | `Package.VersionFromPr` | yes | yes | Nothing, because the user knows this problem well |
  | `Privacy.WebImagesAfterClick` | not marked | not marked | "until the view is closed" (what does it have to do with loading?), "all of the document" should be "all of the document's images" |

### [Fixed in PR 12] The Send bar takes too much of the screen (bug, 2026-12-26)

Specification and tasks: [Screen space](<26-12-26 Screen space/spec.md>). The button is now on the toolbar or floats in the corner, not at the end of the file; the bar appears only when it has something to say.

- The bar of the Send button is in view all the time and takes room from the text. **Actual:** in a question file the bar (about 36 px, over the whole width) stays at the bottom of the view, wherever the user has scrolled. **Expected:** the button is at the end of the file, below the last line, and comes into view only there (the user's suggestion). Cause: by design, not by accident: `src/editor/sendBar.js` adds the bar with `showPanel`, and a CodeMirror panel stays in view; the specification of the Send button says so too ("a CodeMirror panel at the bottom"). To decide in its Phase 1: what the user sees after scrolling away while the countdown runs ("Undo"), or when the bar has something to say ("Not saved yet", "The file has changed. Not sent."). Neighbours: the `Send` rules in `test/features/Send.feature`, `docs/user-guide.md`. (Reported 26-12-26 during Phase 1 of the `graspmark` skill.)

### [Fixed in PR 12] "Not saved yet" does not say why, nor what to do (bug, 2026-12-26)

- The user has unsaved answers and presses "Send", and Claude writes new questions into the file during the countdown. **Actual:** VS Code refuses to save, and the bar says "Not saved yet" with the button "Save". The user (2026-12-26): "totally meaningless. why? what to do?" **Expected:** the bar says that the file has new questions, that nothing was sent, and what the user can do. Cause: VS Code does not tell the view about the newer file, and `src/editor/sendBar.js` shows the same text for each ticked box that is not saved. The user guide explains it, but the bar does not. Decided (user, 2026-12-26): the text is repaired here, joining the two texts is Milestone 1d.

### [Done in PR 12] A toolbar that can be hidden (2026-12-26)

The user's wish, "screen estate economy": the toolbar of the formatted view can be hidden. It has to be possible to bring it back without the toolbar. Fits together with the two entries about the Send bar.

### [Dropped in PR 12] The kind of the Send button as a setting (2026-12-26)

Decided in Phase 1 (user, 2026-12-26): no setting for the Send button.

The user's wish: "the type of the Send button should be configurable". Probably where and how it appears: always in view as a bar, as today, or only at the end of the file; to be confirmed in its Phase 1, also whether "type" means more than that (a smaller button, no countdown). Belongs together with "The Send bar takes too much of the screen" above: one feature could do both, with the end of the file as the default. Graspmark has no setting of its own for the formatted view's look yet.

### [Fixed in PR 12] Two sentences in the documentation (2026-12-26)

- `NOTES.md` gives old times for the tests: "seconds" for the fast ones and "about 1.5 minutes" for all. Today it is about 1 minute and about 2.5 minutes.
- `docs/user-guide.md` should say how the formatted view fills the screen in Zen Mode: with `"zenMode.centerLayout": false`. The report behind it follows.

Zen Mode, reported as a bug, but no bug of Graspmark:

- **Actual:** in Zen Mode an empty band stays at the left and at the right of the whole editor, its tabs included (screenshot of the user: each band is about a fifth of the window). **Expected:** the editor fills the width of the screen. The bands are outside the tab row, which VS Code draws, so they are not part of the page of Graspmark. Cause: VS Code's own setting `zenMode.centerLayout` is on by default and centres the editor; the user's settings do not change it, and `src/editor/styles.css` does not limit the width of the text. Confirmed by the user on 2026-12-26: with `"zenMode.centerLayout": false` the bands are gone. The setting holds for all editors, also plain text. So this is no bug of Graspmark; what is left is a sentence in `docs/user-guide.md`. Neighbour: the feature about screen space. (Reported 26-12-26 during Phase 1 of the three small bugs.)

### [Fixed in PR 11] The link and image buttons write signs into inline code (bug, 2026-12-26)

Specification and tasks: [Three small bugs](<26-12-26 Three small bugs/spec.md>).

- Found by reading the code while the rule `View.ToolbarWorks` was reworded, not tried in the view. Repeated on 2026-12-26 by running the commands in Node: a link in `` `code` `` gives `` `co[]()de` ``. With the cursor inside inline code, the buttons for a link and an image write `[]()` and `![]()` there, where they are only text. The buttons for bold, italic and struck do nothing in this place. Cause: `link` and `image` in `src/editor/commands.js` look only at the block, not at inline code.

### [Fixed in PR 11] The tests take over the `vscode://` links (bug, 2026-12-26)

Specification and tasks: [Three small bugs](<26-12-26 Three small bugs/spec.md>).

- **Actual:** after a slow test run or a manual check, Windows opens `vscode://` links with the VS Code in `.vscode-test/`. **Expected:** the user's own VS Code keeps them. Cause: every VS Code registers itself for the links when it starts, unless it runs in portable mode (the variable `VSCODE_PORTABLE`). To try: start it in portable mode in `test/support/runProbe.ts` and `test/window/realVsCode.ts`, and see that the separate user data and extension folders still work. The links were set back by hand on 2026-12-26. The real entry of Windows was still right later that day. A program inside the Claude app reads and writes a copy of the registry of its own, and there the entry named the test copy; so check the real entry from outside the app. (Reported 26-12-26 during Phase 1 of the `graspmark` skill.)
- First seen on 2026-12-23: `HKCU\Software\Classes\vscode\shell\open\command` points to `.vscode-test/`, and a link clicked in another program opened the test copy with the user's own profile. The cause was read in its `mainImpl.js`. Until it is repaired, starting the normal VS Code puts the entry right. If portable mode does not work: put the entry back after the run.

### [Fixed in PR 7] A click into a drawn table puts the cursor in another place (2026-12-25)

Specification and tasks: [Click into a table](<26-12-25 Click into a table/spec.md>).

Reported by the user while the follow-ups of the switch key were made: bad for selecting and for editing.

- **Actual:** the cursor lands somewhere else in the cell than where the mouse was clicked.
- **Expected:** the cursor lands at the letter that was clicked, and dragging selects from there.
- **Cause** (from reading `src/editor/tables.js`): a click anywhere in a cell sends the cursor to one fixed place of that cell, `content.cursor`; the place of the mouse is not used. The table then turns into its source, so the text also moves under the mouse, and a drag does not start a selection.

### [Fixed in PR 11] "Cancel" at the save question still opens the formatted view (2026-12-25)

Specification and tasks: [Three small bugs](<26-12-26 Three small bugs/spec.md>).

Found in the QA review of the switch key; older than it. With unsaved changes the switch asks whether to save. After "Cancel" the other view opens anyway, in a second tab. Cause: `src/extension.ts` does not look at whether the tab was closed.

### [Fixed in Milestone 0b] A reopened formatted view can overwrite newer text with old text (2026-12-22)

Found in the review of the starting state. When VS Code restores the formatted view, `markdownEditorInitScript.js` loads the text saved in the webview state without suppressing the change event, so the view sends the old text to the host as if the user had typed it, and the host replaces the whole document. Changes made since then can be lost. The webview half was reproduced in a browser harness; the host half is from reading the code, not yet seen in VS Code.

Fix idea: never restore document text from the webview state. Add a check that restarts VS Code with a file changed in the meantime. Planned for Milestone 0b.

### [Fixed in Milestone 0b] Remote images load as soon as a document is opened (2026-12-22)

From reading the code, not run. The webview policy allows it, but the starting specification wants remote content only after a click. Decided 2026-12-22: Milestone 0b blocks all images from the web, Milestone 1c adds loading after a click.

### [Fixed in Milestone 0b] An edit is lost when one keystroke changes the text twice (2026-12-22)

Found in the test review of Milestone 0a. Typing the last `*` of `**b**` makes the editor post two texts directly after each other: first `\*\*b\*\*`, then `**b**`. The host starts the second change without waiting for its first one, and the second is lost. The document keeps `\*\*b\*\*` until the next edit. The two posts were seen in Chromium and the loss in VS Code. Seen with real key presses on 2026-12-22: of letters typed without a pause directly after opening, only the first reaches the file, and after a save the view loses the others too. Known failure in `File.EditReachesFile` ("two texts posted together").

Fix idea: carry out the changes of a document one after the other. Planned for Milestone 0b.

### [Fixed in Milestone 1b] An unsaved outside change does not reach the formatted view (2026-12-22)

Found in the backlog review. When the document changes outside the formatted view, the host only writes a log line; the view gets the new text after the next save. Known failure in `View.OutsideChangeShown`. From reading the code, not run: the next keystroke in the view then replaces the whole document with the view's old text, so the outside change is lost.

Planned for Milestone 1b, which has a check for it ("typing afterwards keeps both changes").

### [Gone in Milestone 1b] The cursor can jump to the start after a save (2026-12-22)

Seen in the spec review of Milestone 0b, in the test copy of VS Code driven by Playwright: in an empty document, `b`, save, `c` gave `cb` instead of `bc` in 1 of 2 trials. Cause not known.

First step: repeat it often enough to see when it happens. Planned for Milestone 1b.

Repeated in Milestone 1b with the new editor: `bc` in 20 of 20.

### [Fixed in Milestone 1a] Underlined text loses its underline when it is saved (2026-12-23)

Found while preparing Milestone 0c, seen in Chromium with the old editor. Ctrl+U and the toolbar button show the text underlined in the formatted view, but nothing is written into the file, because Markdown has no sign for it. After the file is opened again the underline is gone.

Goes away with Milestone 1a: the new editor has no underline that the file does not have.

Fixed in Milestone 1a: the toolbar and the shortcuts offer no underline.

### [Fixed in Milestone 1a] A paragraph with a line wrap only half becomes a small heading (2026-12-23)

Found in the review of Milestone 0c, seen in Chromium; the old editor does the same. In a paragraph that is wrapped in the file, Ctrl+3 to Ctrl+6 show one heading, but the file gets a heading of the first line and a paragraph of the rest. Headings of level 1 and 2 are not affected.

The code behind it goes away in Milestone 1a. Check the new heading command with such a paragraph.

Checked in Milestone 1a: the line with the cursor becomes a heading alone (`View.ShortcutsWork`).

### [Fixed in Milestone 1a] Typing in a very large document is slow (2026-12-23)

Measured once in the review of Milestone 0c, in Chromium: every keystroke writes the whole document as Markdown again, 0.4 s at 100 KB and 1.8 s at 500 KB. The old editor needed 1.4 s and 34 s.

Milestone 1a replaces the editor; its trial needed about 3 ms at 488 KB, without the host. Measure again there.

Measured in VS Code on 2026-12-24, from a key to the changed document: 33-34 ms (median) at 100 KB, 48-49 ms at 500 KB, worst 65 ms.

### [Fixed in Milestone 1a] The code block shortcut does not turn a code block without a language back into text (2026-12-23)

Found in Milestone 0c, seen in Chromium; the old editor does the same. Ctrl+Shift+Alt+C turns a paragraph into a code block, but pressed again in a code block without a language it does not turn it back into text.
