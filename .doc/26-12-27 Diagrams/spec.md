# PlantUML diagrams in the formatted view (Milestone 2a)

Issue: `001 diagrams.md`. Trials and decisions: `facts.md`. Design options and critics: `roast.md`. Review: `spec-review.md`; the user accepted all its findings on 2026-12-27, and they are part of this text.

## 1. Context & Goal

Claude writes PlantUML into Markdown files, and the formatted view shows only its source. The user has to imagine the diagram, or copy the source into another program.

Goal: the formatted view draws the diagram, on this computer, without Java and without the network. The text of the file stays the only master copy.

Agreed with the user on 2026-12-27:

- Milestone 2 has three parts. This is 2a. Mermaid (2b) and SVG files for user documents (2c) follow.
- Editing works as for tables: the source takes the place of the drawing while the cursor is in it.
- A faulty source shows as source, with the error message below it.
- The user can have the source checked while editing, and can copy the error message together with the source for an AI chat.
- `!include` reads local files from the folders that images may come from.
- The layout engine built into PlantUML is used, not Graphviz.
- The diagrams of this project get a common style file, `.doc/style.puml`.

Not part of this feature: a live drawing beside the source, enlarging a drawing, comments on diagrams, `!include` from the web, and drawings inside lists and quotes. The icon libraries of PlantUML (`<C4/...>`) are a step of their own right after this one, before Mermaid. `%load_json` with a local file is not supported: PlantUML does not ask for the file and leaves the value empty, without an error.

Differences from the starting specification: no drawing beside the source; no dimmed old drawing at an error; no Graphviz; no background worker, because the engine needs a page; the limit of 10 seconds removes the whole frame, see section 4.

## 2. Affected Files

| File | Change |
| --- | --- |
| `src/editor/diagrams.js` (new) | Finds the blocks, shows drawing, source or message, and has the two buttons. |
| `src/editor/diagramFrame.js` (new) | Makes the closed frame, gives it the engine, and asks it for drawings one after another. |
| `src/editor/diagramWorker.js` (new) | The small script inside the frame. |
| `src/editor/drawnBlocks.js` (new) | What tables and diagrams share, moved out of `src/editor/tables.js`: when the source shows, and arrow keys that go into a drawing. |
| `src/editor/diagramResult.js` (new) | Tells a drawing from an error picture, reads message and line, and makes the text for the clipboard. Pure. |
| `src/imageAddress.ts`, `src/pageText.ts` | Move to `src/editor/`, as the backlog asks: only the page uses them. `src/outsideChange.ts` stays: since Milestone 1d the host uses it too (`src/fileJoin.ts`). `tsconfig.json`, `tsconfig.page.json`, `scripts/editorBuild.ts` and the steps of `Package` follow. |
| `src/clipboard.ts` (new) | Host: puts a text on the clipboard, and finds out whether it is there. |
| `src/includeFiles.ts` (new) | Host: decides whether an included file may be read, and reads it. |
| `src/editor/editor.js`, the style sheet of the editor | Wiring, and the look of drawing, message and buttons. |
| `src/editor/diagramMouse.js` (new) | The mouse on drawings: a click, a double click or a drag puts the cursor at the start of the source. |
| `src/editor/mouse.js` | Lets `diagramMouse.js` say that the button is down. |
| `src/editor/images.js` | Follows the move of `imageAddress.ts`. |
| `src/vsCodeDisk.ts` | Reads an included file through VS Code. |
| `src/editor/tables.js` | Uses `drawnBlocks.js`. Its behaviour does not change, apart from "Select all" with a table at the start or end of the document. |
| `src/editor/tableMouse.js` | Leaves a press on a diagram to `diagramMouse.js`. |
| `src/messages.ts`, `src/markdownEditorInitScript.js`, `src/openDocument.ts`, `src/markdownEditor.ts` | The new messages of section 3. `openDocument.ts` answers `needEngine`, `readInclude` and `copy`. |
| `scripts/editorBuild.ts` | Also builds `dist/diagramEngine.js` and `dist/diagramEmoji.js`, and counts the new sources. Its check of the installed versions also covers `@plantuml/`. It makes the licence file. |
| `package.json`, `package-lock.json` | `@plantuml/core` 1.2026.10, pinned, as a development dependency. |
| `.vscodeignore`, `dist/diagramEngine.LICENSE.txt` | The new files and their licences go into the package. |
| `test/features/Diagram.feature` (new) with its steps, `Package.feature` and `Privacy.feature` with their steps, `test/support/`, `test/window/` | The rules of section 5. |
| `test/browser/editorPage.ts` | Plays the host for the new messages. Its stand-ins stay out of the frame. It also reads what the browser itself logs. |
| `.doc/style.puml` (new, exists) | The common look of the diagrams of this project, from the styling guide of the user. Diagrams include it. |
| `docs/user-guide.md`, `README.md`, `claude-plugin/skills/graspmark/SKILL.md` | They say today that PlantUML shows as source. |
| `.doc/plans-issues.md`, `.doc/rules-overview.md` | Backlog and overview. |

`src/pageHtml.ts` keeps its policy.

## 3. Architecture & Data Flow

**Which blocks.** A fenced code block at the top level of the document whose language is `plantuml` or `puml`, in any case, also with more words behind it (`plantuml title="x"`). A fence that is not closed stays source.

**What a block shows.** Exactly one of these:

| State | Shows |
| --- | --- |
| the cursor or an end of the selection is in the block, and the view has the focus | the source, and below it the button "Check" |
| the drawing is not ready | the source as a code block. If this block had a drawing before, that one stays until the new result is there |
| drawn | the drawing, at most as wide as the text |
| error | the source, and below it the message with the button "Copy error and source" |

Selecting the whole document leaves every drawing, also one at the start or end of the document. A click on a drawing puts the cursor at the start of the first line of the source, below the fence line. A double click or a drag that starts on a drawing does the same. Arrow keys go into the nearest drawing, table or diagram, instead of over it. One handler knows both. While a mouse button is down, nothing is drawn again, as for tables.

**The closed frame.** The engine runs in an `<iframe sandbox="allow-scripts">` that cannot be seen. It has no access to the page, to the text, or to VS Code. It gets one source at a time and gives back one SVG. The policy of the page also holds in the frame. The HTML of the frame adds a stricter one without `https:` images: `default-src 'none'; script-src 'nonce-...'; style-src 'unsafe-inline'; img-src data:`. So the frame cannot load anything from the network. The frame writes nothing to the console, because the engine would write the names of included files there.

**Page and frame.** They talk over a `MessageChannel` of their own. The page's script takes only window messages with the origin of the page, as those of VS Code have. The frame and every frame inside it have no origin. So neither the frame nor a frame inside it can pass for the host. The frame takes a port only from its parent, and only once. The page does not trust the answers: it checks their types, takes only an answer to the open request, and passes `readInclude` on only while a drawing is being made.

**Loading.** The frame is made when the first diagram is found, so a document without one costs nothing. A frame cannot load a file by its address inside VS Code (trial). So the page asks the host, the host reads the engine and sends it as text, and the frame runs it with the nonce of the page. The frame sets `PLANTUML_STDLIB_LOADER`. When the engine asks there for `emoji.js`, the emoji file comes in the same way. Every other name is refused, so the engine never adds a script by itself, which the browser would log with its name.

**Messages.** `src/messages.ts` gets:

| Message | Direction | Content |
| --- | --- | --- |
| `needEngine` | to the host | `part`: `engine` or `emoji` |
| `engine` | to the page | `part`, `code`; no `code` if the file cannot be read |
| `readInclude` | to the host | `id`, `path`, `from`: the file that holds the include, if it is not the document |
| `include` | to the page | `id`, and `text` with `file`, or nothing. `file` is the path of the file relative to the document, or with `/` at the start relative to the workspace, never absolute. The engine gets it as the ID, and it comes back as `from`. One file always has the same ID. |
| `copy` | to the host | `id`, and `text` for the clipboard |
| `copied` | to the page | `id`, and `isCopied`: whether the clipboard holds the text |
| `shown` | to the page | `shown`: `false` when another tab covers the view, `true` when it no longer does. Without it the page counts as shown |

The clipboard goes through the host (`vscode.env.clipboard`), which works without the permission of a browser. VS Code does not say when Windows refuses the text, because another program has the clipboard open. So the host (`src/clipboard.ts`) reads the clipboard after writing, and tries again for 2 seconds. It never logs what it reads.

**Order.** One drawing at a time, first the ones in the window, then the rest. Between two drawings the page gets time for keys. A result counts only if the block still has that source.

**Cache.** Results are kept by source and theme, at most 100, for as long as the page lives. A result with an include is not kept over a change of the source of its block or the opening of the document, so a changed included file is read again then. Two results say nothing about the source and are not kept either: "PlantUML did not finish in 10 seconds." and "The diagram engine could not be loaded."

**Errors.** The engine reports a faulty source as a picture, through its callback for success. `diagramResult.js` recognises it by its first two texts: the version of PlantUML, and `[From <name> (line N) ]`. `<name>` is `textarea` for the source itself, else the included file. Then one such text follows for each including file, and the last one names the line in the block. A diagram that only holds such a text somewhere else is no error.

The message is "Line N: " and the red text of the picture. For an error in an included file it also names the file and its line: "Line 2: common/bad.puml, line 2: Syntax Error? (...)". The line counts from the first line below the fence. The engine already leaves out an `@startuml` that it added, so nothing is subtracted. After a line that ends with `\` the engine counts one line too few; this is accepted.

For two kinds of files the engine does not tell the line in the block, so the message has no "Line N: " at its start:

- An included file with its own `@startuml`: the engine does not name it either. "An included file, line 3: Syntax Error? (...)"
- A theme from a folder (`!theme own from looks`): "own from looks, line 2: Syntax Error? (...)"

These are errors without a line. The message then has no "Line N: ", and the copied text begins with "PlantUML error: ":

- errors through the other callback, without `java.lang.RuntimeException: ` at the start, and exceptions
- a picture whose only text is "Your data does not sound like ... data", or that begins with "Diagram not supported by this release of PlantUML"
- an SVG that the browser cannot show as an image: "The drawing cannot be shown."
- no answer within 10 seconds: "PlantUML did not finish in 10 seconds."

**Size.** A drawing may be up to 32768 pixels wide or high (`maxSvgSize`); the default is 8192.

**"Check".** Draws the source as it is now, without leaving it. After one of the two messages that say nothing about the source it tries again, and loads a missing engine again. Below the source then stands "No error found." or the message with "Copy error and source". Typing takes the result away, because it no longer belongs to the source.

**"Copy error and source".** Puts this text on the clipboard, with the fence as long as the source needs it. When the text is there, the button says "Copied" for 2 seconds. If Windows takes no text for 2 seconds, it says "Not copied" for 2 seconds. The message can hold text of the source, so it becomes one line, and backticks in it become `'`.

````markdown
PlantUML error in line 3: Syntax Error? (Assumed diagram type: sequence)

```plantuml
@startuml
Alice -> Bob: ok
this is no plantuml
@enduml
```
````

Both buttons keep the cursor and the focus in the editor.

**Includes.** The engine asks the frame, the frame the page, the page the host. `includeFiles.ts` resolves the path: relative to the including file, or to the document; with `/` at the start relative to the workspace, as for images. `!includesub` and `!theme ... from <folder>` ask in the same way.

First the text of the path is checked, without touching the disk or the network. Refused are: a path that names a server (`\\` or `//` at the start), a drive or a scheme, or that holds a `:` anywhere, and a path whose `..` lead out of both folders. `from` comes from the frame and is checked in the same way. Only then the host asks for the real path of the file, with links followed. It must be inside the real path of the folder of the document or of the workspace. The comparison includes the separator, so `real-secret` is not inside `real`. The host reads the file at this real path, up to 1 MB, as UTF-8. In every other case the answer is empty, and the message says `cannot include` with the name that stands in the source. The host does not say why, and logs nothing.

**Theme.** Drawings follow the light or dark theme of VS Code. When it changes, every diagram is drawn again. A high-contrast theme counts as dark or light. A drawing has no background of its own, unless the source sets one.

**Responsibilities.** `diagrams.js` decides what shows, `diagramFrame.js` gets results, `diagramResult.js` reads them, `includeFiles.ts` guards the disk. The first knows the frame only as a function from source and theme to a result, so tests can replace it: `createMarkdownEditor` takes the function as an option, and makes the frame if it gets none.

## 4. Edge Cases & Risks

- **A very large diagram, or a source that never ends.** Such a source can be written with functions that call themselves. VS Code 1.151.1 runs the frame outside the thread of the page: during a drawing that did not end, the longest pause of the page was 6 ms (measured on 2026-12-27). After 10 seconds the frame is removed, and the next drawing gets a new one, which was ready after 0.9 s. The source that failed is not drawn again until it changes or the user presses "Check". Diagrams behind it wait that long.
- **The same with several documents** (seen on 2026-12-28; the trial before it did not try this). VS Code runs the frames of all open views in one process, and removing a frame ends the program in it only if no other view has a frame. So a view gives up its frame when it draws nothing: 1 second after its last drawing if another tab covers it, 30 seconds after it if the user sees it. The next drawing starts a new frame. The host tells the page with the message `shown` when a tab covers it. A covered view first draws what is missing.
  - **What stays:** a diagram that is drawn in another document while the endless one runs gets the false message "PlantUML did not finish in 10 seconds." (seen). The same may happen to views that are visible side by side (not tried). It stays until the source changes, the user presses "Check" or the document is opened again. In the backlog.
- **The tests run in Playwright's Chromium,** where frame and page share a thread, so a test with a source that does not end needs real VS Code. If a later version of VS Code shares the thread too, such a source would freeze the view. The plain-text editor still opens the file.
- **The first drawing after the start** took about 1.2 s in VS Code, with the loading. Until then the source shows. The text below can move once when the drawing arrives. A drawing above the window must not move the text in it.
- **The error picture can change** with a new version of PlantUML. Then an error would show as a drawing. The version is pinned, and a test holds a real error of each kind.
- **Security.** Claude or a stranger can write the source. The drawing is shown as an `<img>` with a `data:` address: scripts, links and outside images in it do nothing. The frame can ask for included files only through the host, which checks the path. What it reads can appear only in the drawing or the message.
- **Files that are not on this computer** (a scheme other than `file`): includes work through the file system of VS Code; the check of the real path is left out if VS Code cannot tell it. Untitled documents have no folder, so every include fails.
- **Includes inside includes** and a file that includes itself end by themselves; a test checks it.
- **Two diagrams in one block:** only the first is drawn. **An empty block** shows the message of PlantUML.
- **`<C4/...>` and web addresses** give an error message, and nothing is loaded.
- **Undo, saving, line endings:** a drawing never changes the text. Buttons are not part of the text either.
- **The engine cannot be read or started:** every diagram stays source, with the message "The diagram engine could not be loaded." and no button. The log gets one line without document text.
- **Closing the view** removes the frame with the page. The host sends no answer to a closed page, because VS Code throws an error for it.
- **Size:** the package grows from 0.2 MB to about 1.9 MB, of which the emoji file is 0.6 MB.
- **Licence.** The built-in layout engine (Smetana) is a translation of Graphviz under EPL 1.0, which does not fit the GPL. As long as nobody else gets the package, this is no problem. It must be settled before a release (backlog).

## 5. Verification Strategy — Rules & Examples

The head of `Diagram.feature` explains the words: PlantUML is a language that describes diagrams as text. The source is this text in the code block. The drawing is the picture made from it. The view is the formatted view. It has the focus when typed letters go into it. An include is a line that brings in another file. The workspace is the folder open in VS Code.

"Valid source" is `@startuml`, `Alice -> Bob: Hi`, `@enduml`. "Faulty source" has the line `this is no plantuml` before `@enduml`.

The column "Examples" counts the rows of the tables below.

| Rule ID | New / Changed | Examples | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `Diagram.Drawn` | New | 15 | none | `Diagram.feature` |
| `Diagram.SourceEdited` | New | 11 | none | `Diagram.feature` |
| `Diagram.ErrorShown` | New | 12 | none | `Diagram.feature` |
| `Diagram.SourceChecked` | New | 8 | none | `Diagram.feature` |
| `Diagram.ErrorCopied` | New | 8 | none | `Diagram.feature` |
| `Diagram.IncludeRead` | New | 14 | none | `Diagram.feature` |
| `Diagram.NothingRuns` | New | 5 | none | `Diagram.feature` |
| `Diagram.TypingGoesOn` | New | 11 | none | `Diagram.feature` |
| `Package.OnlyNeededFiles` | Changed | 1 | none | `Package.feature` |
| `Package.EditorUpToDate` | Changed | 3 | none | `Package.feature` |
| `Privacy.NoDocumentTextInLogs` | Changed | 4 | none | `Privacy.feature` |
| `Privacy.NoNetworkRequests` | Changed | 1 | none | `Privacy.feature` |

**Rule: Diagram.Drawn.** The formatted view shows a code block with the language `plantuml` or `puml` as a drawing, so that the user sees the diagram and not its source. The drawing has the colours of the light or dark theme of VS Code, and changes with it. After a change of the source the old drawing stays until the new one is there, and no drawing changes while the user holds the mouse button down. Drawing changes nothing in the file.

| Input | Expected |
| --- | --- |
| a sequence, class, activity, component and state diagram, JSON and a mind map | a drawing for each |
| the language `puml`; `PlantUML`; `plantuml title="x"` | a drawing for each |
| a source without `@startuml` | a drawing; the text stays as it was |
| the language `text` with a valid source | source |
| a valid source in a list, in a quote | source |
| a block without a closing fence | source |
| two diagrams in one block | the first drawing |
| a source with ✅, and one with `<:sunny:>` | a drawing for each |
| a drawing that is wider than the text | as wide as the text |
| the theme changes from light to dark | the drawing has the colours for dark |
| a source with 700 messages, about 20000 pixels high | a drawing |
| another program changes the source | the new drawing |
| the same, and the new drawing is not ready | the old drawing |
| the same, and the new drawing is ready while the mouse button is down | the old drawing; after the release the new one |
| a class diagram in real VS Code (`@slow`) | a drawing |

**Rule: Diagram.SourceEdited.** While the cursor is in a diagram and the formatted view has the focus, the view shows the source, so that the user can edit it. As soon as the cursor leaves the diagram or the user goes to another window, the view draws the diagram from the present source.

| Input | Expected |
| --- | --- |
| a click on the drawing | source, the cursor is at the start of its first line |
| then `Hi` becomes `Hello`, and the cursor leaves | a drawing with `Hello` |
| arrow down in the line above; arrow up in the line below | the cursor is in the source |
| arrow down above a diagram that a table follows directly | the cursor is in the diagram |
| the whole document is selected, with a diagram at its start and one at its end | both drawings stay |
| a selection ends inside the block | source |
| a selection reaches over the whole diagram | the drawing stays |
| a letter typed at the end of the closing fence, directly above "Check" | the next line stays a line of its own |
| the view loses the focus | the drawing |
| Ctrl+Z after leaving | the old text; the source shows, with the cursor in it |
| a letter is typed in the line directly above the drawing | the letter is there |

**Rule: Diagram.ErrorShown.** If PlantUML cannot draw a source, the view shows the source instead of a drawing, and below it the message of PlantUML, so that the user can find the mistake. The message appears when the document is opened or the cursor leaves the diagram, not while the user types. It names the line, counted from the first line of the source.

| Input | Expected |
| --- | --- |
| the faulty source | source, and "Line 3: Syntax Error? (Assumed diagram type: sequence)" |
| the same without `@startuml` and `@enduml` | the number of the same line, counted in the block |
| a valid source is made faulty, and the cursor leaves | source and message, no drawing |
| the mistake is corrected, and the cursor leaves | the drawing, no message |
| an empty block | source and a message |
| line 2 includes `common/bad.puml`, whose line 2 is faulty | source, and "Line 2: common/bad.puml, line 2: Syntax Error? (Assumed diagram type: sequence)" |
| line 2 includes a file that includes a missing `gone.puml` | source, and a message with "cannot include gone.puml" |
| `@startjson` with broken JSON | source, and "Your data does not sound like JSON data" without a line |
| a drawing larger than 32768 pixels | source, and a message without a line |
| a label with the character U+0008 | source, and "The drawing cannot be shown." |
| a valid source with a note that holds `[From textarea (line 3) ]` | a drawing |
| the engine cannot be loaded, or its file holds other code | source, and "The diagram engine could not be loaded." |

**Rule: Diagram.SourceChecked.** While the user edits a diagram, the button "Check" stands below the source. After a click on it the view says below the source whether PlantUML can draw it. The cursor stays in its place, so that the user can go on typing.

| Input | Expected |
| --- | --- |
| valid source, "Check" | "No error found.", the source still shows |
| faulty source, "Check" | the message with the line, the source still shows |
| then a letter is typed | the letter is at the cursor, the result is gone |
| the cursor is outside the block | no button "Check" |
| the mistake in an included file is corrected, "Check" | "No error found." |
| the engine could not be loaded and is there again, "Check" | "No error found." |
| PlantUML did not finish and works again, "Check" | "No error found." |
| PlantUML did not finish and works again, and a change of the source is taken back | the drawing |

**Rule: Diagram.ErrorCopied.** Beside each error message of PlantUML stands the button "Copy error and source". It puts the message and the whole source of the diagram on the clipboard, so that the user can paste both into an AI chat. Then the button says whether the text is really there.

| Input | Expected on the clipboard |
| --- | --- |
| the faulty source | the text of section 3, "Copy error and source" |
| the source holds a line with three backticks (the block has a longer fence) | the same form, with a fence longer than any in the source |
| broken JSON | begins with "PlantUML error: ", without a line |
| the message holds three backticks and a line break | they do not end the first line or open a fence |
| the click is done | the button says "Copied", after 2 seconds its old text |
| the clipboard takes no text | the button says "Not copied", after 2 seconds its old text |
| the same in real VS Code (`@slow`) | the text of section 3 |
| the same while another program holds the clipboard for half a second (`@slow`) | the text of section 3 |

**Rule: Diagram.IncludeRead.** A diagram can include files from the folder of the document, from the workspace, and from the folders inside them. If it includes any other file, Graspmark does not read it, and the user sees an error message instead of the drawing. The reason: somebody else may have written the diagram.

| Include | Expected |
| --- | --- |
| `style.puml` beside the document | the drawing has its content |
| `common/style.puml`, which includes `colours.puml` beside itself | the drawing has the content of both |
| `../style.puml` in the workspace; `/style.puml` | the drawing has its content |
| `../style.puml` outside of both folders | "cannot include" with this name |
| `\\server\share\a.puml`; `//server/share/a.puml`; `C:\a.puml`; `C:a.puml`; `style.puml:other` | "cannot include", and the disk was not asked |
| a file in a workspace that is opened through a link | the drawing has its content |
| a file in `real-secret` beside the workspace `real`, reached through a link | "cannot include" |
| a link inside the folder that leads to a file outside | "cannot include" |
| a file that does not exist; one larger than 1 MB | "cannot include" |
| `https://example.com/a.puml`; `<C4/C4_Container>` | a message, and no request left the page |
| the included file changes, then the document is opened again | the new content |
| the included file changes, then a change of the source is taken back | the new content |
| a file that includes itself | the drawing has its content |
| a file beside the document in real VS Code (`@slow`) | the drawing has its content |

**Rule: Diagram.NothingRuns.** The user can safely open a file with diagrams from somebody else: a diagram cannot run a program, load anything from the network, or read the text around it. A click on a link in a drawing opens no page. It shows the source, like any other click on a drawing.

| Input | Expected |
| --- | --- |
| a label with `<script>` | it does not run |
| `[[https://example.com link]]`, a click on it | the source shows, no page opens |
| `<img:https://example.com/a.png>` | no request left the page |
| code that runs in the frame | it reaches neither the page nor VS Code, and cannot load an image from the web |
| code in the frame that posts a message of the host, such as `documentChanged` | the text stays as it was |

**Rule: Diagram.TypingGoesOn.** The user can read and type while the view draws diagrams. The view draws one after another, and first those in the window. Typed letters do not wait for the last drawing, and a drawing above the window does not move the text in it. If PlantUML does not finish a diagram in 10 seconds, the view stops it, shows an error message, and draws the next one.

| Input | Expected |
| --- | --- |
| ten diagrams, letters typed while they are drawn | every letter is in the text before the last drawing is there |
| one diagram above the window that never gets ready, and one in it | the one in the window is drawn |
| eight diagrams above the window are drawn | the text in the window has not moved |
| a letter typed outside of a diagram | no diagram is drawn again |
| an included file that never arrives, with a valid diagram behind it | after 10 seconds the message, then the second drawing |
| a source that does not end, with a valid diagram behind it, in real VS Code (`@slow`) | typed letters appear at once; after 10 seconds the message, then the second drawing |
| the same, while the tab covers another document with diagrams | the same (one example for both) |
| nothing drawn for 28 and for 31 seconds | PlantUML is still loaded; no longer loaded, and the next change is drawn |
| a new drawing begins after 28 seconds and takes 5 | PlantUML is still loaded |
| another tab covers the view for 2 seconds; only for a moment | PlantUML is no longer loaded; still loaded |
| another tab covers the view while it still draws | it draws what is missing, then PlantUML is no longer loaded |

**Changed rules.**

- `Package.OnlyNeededFiles`: the list also has `dist/diagramEngine.js`, `dist/diagramEmoji.js` and `dist/diagramEngine.LICENSE.txt`.
- `Package.EditorUpToDate`: the editor file is also built again if one of the two diagram files is missing. The build stops if the installed `@plantuml/core` is not the version in `package.json`.
- `Privacy.NoDocumentTextInLogs`: a faulty diagram and an include that fails write neither text nor file name into a log, also not `<secret/x>` and an unknown theme. The test also reads the lines of the browser itself.
- `Privacy.NoNetworkRequests`: opening a document with a diagram asks nothing outside the page.

Further checks:

- **Unit tests:** `openDocument.ts` with a page that is closed while a file is read or a text is copied; `diagramResult.js` with stored answers of the engine; `includeFiles.ts` with folders, `..`, links, upper and lower case, other spelling of Windows paths, and a drive letter.
- **All diagrams of this repository** are drawn without an error, in one test with the real engine. It reads the Markdown properly, so the faulty example of section 3, inside a longer fence, does not count. The ones that use `.doc/style.puml` test the include too.
- **Round trip:** the samples with PlantUML stay the same bytes (`RoundTrip.BytesKept`, exists).
- **Tables:** their tests stay as they are and stay green after the move to `drawnBlocks.js`.
- **Test runs:** `npm test`, lint and type check; `npm run test:all` (2 to 3 minutes) before the PR is ready for review.
- **Manual check:** yes, short, with the user, in the test copy of VS Code. Look at diagrams in the light and the dark theme, edit one, make a mistake, press "Check", copy the error and paste it into a chat. Only a person can judge whether the drawings are easy to read beside the chat, and whether the text jumps.

## 6. Diagrams

```plantuml
@startuml
!include ../style.puml
title What a diagram block shows
[*] --> Source : document opened
state "Source as code" as Source
state "Drawing" as Drawing <<complete>>
state "Source and message" as Error <<blocked>>
state "Source with the Check button" as Editing <<inProgress>>
Source --> Drawing : drawn
Source --> Error : error, or no answer in 10 seconds
Source --> Editing : cursor goes in
Drawing --> Editing : click or arrow key
Error --> Editing : cursor goes in
Editing --> Editing : "Check" shows the result below
Editing --> Drawing : cursor leaves, source is right
Editing --> Error : cursor leaves, source is faulty
Drawing --> Error : another program makes\nthe source faulty
note bottom of Drawing
  After a change of the source
  the old drawing stays until
  the new result is there.
end note
note bottom of Error
  "Check" tries again if the message
  says nothing about the source.
end note
@enduml
```

```plantuml
@startuml
title From the source to the drawing
participant "Formatted view" as View
participant "Closed frame\nwith PlantUML" as Frame
participant "Graspmark in VS Code" as Host
participant "Disk and clipboard" as Disk
View -> Host : first diagram: engine, please
Host -> View : engine as text
View -> Frame : engine
View -> Frame : source and theme
opt the source has an include
  Frame -> View : file, please
  View -> Host : file, please
  Host -> Host : path allowed, and in the folder of\nthe document or in the workspace?
  Host -> Disk : read
  Host -> View : text, or nothing
  View -> Frame : text, or nothing
end
alt drawing
  Frame -> View : SVG
  View -> View : show it as an image
else error picture, or a reason
  Frame -> View : SVG, or the reason
  View -> View : show source and message
else no answer in 10 seconds
  View -> Frame : removed
  View -> View : show source and message
end
Host -> View : another tab covers the view, or no longer does
View -> Frame : removed after 30 seconds without a drawing,\n1 second if covered
View -> Host : copy this error and source
Host -> Disk : write and read back, for up to 2 seconds
Host -> View : copied or not
note right of Host : No answer goes to a closed page
@enduml
```
