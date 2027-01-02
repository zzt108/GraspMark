# Developer notes

## Commands

Run in the repository root, with Node 24.5 or a newer 24.x.

```
npm ci
npm --prefix test ci

npm run webpack                     # development build
npm run package                     # production build and .vsix
npm test                            # fast tests, without VS Code (about 1.5 minutes)
npm run test:skill                  # the scripts of the skill (about 2 minutes)
npm run test:all                    # all tests, with VS Code on a hidden desktop (4 to 5 minutes, Windows)
npm run lint
npm --prefix test run typecheck

code --install-extension graspmark-<version>.vsix
```

The version of the package is `0.3.<N>`, for example `0.3.26` for pull request 26. The first two numbers come from `package.json`, and `<N>` is the highest pull request number among the empty files `.version/pr-<N>`. Each pull request adds its own file.

The editor of the formatted view is built from `src/editor/` into `dist/editor.js` and `dist/editor.css`. The build also makes `dist/diagramEngine.js`, `dist/diagramEmoji.js` and `dist/diagramEngine.LICENSE.txt` from `@plantuml/core`, one script for each language of code in `dist/code/` from `tm-grammars`, and a file with the licence texts. None of them is in Git. `npm run webpack`, `npm run package` and `npm test` build it when needed. Do not run them at the same time: they write the same files.

The editor packages (`@codemirror/*`, `@lezer/*`), `@plantuml/core`, `@shikijs/*` and `tm-grammars` are pinned to exact versions in `package.json`; the build stops when the installed ones differ.

## Architecture

- `src/extension.ts` registers the custom editor and five of the six commands, and starts the page "Work", which registers "Show work".
- `src/markdownEditor.ts` (`MarkdownEditorProvider`) is the host side: it shows the webview and writes its text into the document. `src/vsCodeDisk.ts` reads and watches the file of the document, `src/documentImages.ts` watches the images. `src/includeFiles.ts` decides which files a diagram may include, and reads them. `src/clipboard.ts` copies a text and checks that it is there. For links, `src/linkTarget.ts` decides what an address means, `src/openLink.ts` the steps that open it, `src/vsCodeLinks.ts` carries them out, and `src/formattedViews.ts` sends a view to a heading.
- `src/fileSync.ts` joins unsaved text with newer text of the file: `src/fileJoin.ts` decides what the text is, `src/lostTexts.ts` which text has to come back after a save, and `src/fileOnDisk.ts` touches the file.
- For the button "Run", `src/script.ts` decides which shell a language means and whether a text may run, for the host and the page. `src/scriptStart.ts` decides what the script file holds and what starts it, `src/runScript.ts` the steps of a run, and `src/vsCodeTerminal.ts` carries them out.
- `src/openDocument.ts` holds what the views of one document share: `src/sending.ts` carries out "Send", "Save" and the pause after sending, and `src/saveState.ts` knows what the bar has to say about the file.
- `src/guidedSteps.ts` reads the steps of a manual check in a question file, for the page and for the bridge. `src/editor/guidedSteps.js` draws their buttons and carries out a click.
- `src/pageSync.ts` decides which text the page gets and when; `src/messages.ts` lists the messages between page and host.
- `src/activeView.ts` knows which formatted view is active.
- The text size: `src/textSize.ts` says which setting value counts and writes a step, one write at a time; `src/vsCodeTextSize.ts` does the same through VS Code; `src/editor/textSize.js` sets the size in the page and watches the wheel.
- For the sound of new questions, `src/questionBell.ts` decides when a round gets its sound, `src/questionMemory.ts` remembers the rounds on the disk, `src/questionSound.ts` plays it, `src/questionPlaces.ts` finds the question files outside the opened folders, and `src/vsCodeQuestions.ts` watches the question files and reads the settings through VS Code.
- `src/markdownEditorInitScript.js` runs inside the webview, together with the editor.
- `src/editor/` is the editor: `editor.js` puts it together, `preview.js` draws the formatting over the text, `tables.js` draws tables, `drawnBlocks.js` holds what all drawings of whole lines share, `diagrams.js` decides what a PlantUML block shows, `codeButtons.js` draws the buttons of code blocks, `links.js` finds the address of a link, `linkMouse.js` opens it with Ctrl+click, `arrival.js` colours the line to which a link has led, `commands.js` changes the text, `shortcuts.js` and `toolbar.js` call the commands, `styles.css` is the look.
- For the colours of code, `src/editor/codeColours.js` finds the visible blocks and draws them, `codeText.js` finds the language and the lines of a block, `codeReader.js` reads them with a grammar, `codeLanguages.js` loads the grammars, `guessLanguage.js` guesses a missing language, `codeRoles.js` turns the names of a grammar into our roles, and `readableColours.js` makes the colours of the theme readable. Our own grammars are in `src/editor/grammars/`. `src/keywordStyle.ts` reads the setting for the look of keywords.
- PlantUML runs in a closed frame, because somebody else may have written the source. `src/editor/diagramFrame.js` makes the frame and asks it for drawings, `diagramWorker.js` is the script inside it, `src/diagramResult.ts` tells a drawing from an error, also for the bridge, and `diagramMouse.js` handles clicks on a drawing.
- `src/bridge/` is the bridge, a local MCP server that connects Claude Code with the VS Code windows. `main.ts` is its beginning, `server.ts` has the tools, `wait.ts` the command that waits for the user in the background, and `claudeCode/editHook.ts` the command `check-edit`, which checks a Markdown file after Claude Code has written it. `scripts/bridgeBuild.ts` makes one file of it, `dist/bridge.js`. In `diagrams/` it checks the diagrams of a Markdown file: `checkFile.ts` runs the engine in a worker with limits, `checkers.ts` lists the checker of each language, `browserStandIn.ts` gives the engine what it needs of a browser, and `diagramLines.ts` writes what the check has found as lines for Claude.
- In a window of VS Code, `src/bridgeServer.ts` listens for the bridge, `src/bridgeWindow.ts` starts and ends the listening, `src/bridgeMessages.ts` lists the requests and answers of both sides, and `src/pageOpening.ts` decides where a page opens.
- `src/questionRound.ts` finds the heading of a round, and tells whether the user can answer and send it.
- `src/bridgeCopy.ts` keeps a copy of the bridge and of the diagram engine in the home folder, and `src/skillCopy.ts` keeps the skill in the folder of Claude Code. `src/claudeHook.ts` puts the check of diagrams into the settings of Claude Code: `jsonc-parser` finds the place, and every other character stays. `src/wholeFile.ts` holds what all three need to write a file that nobody finds half. `src/setUpClaude.ts` has the steps of the command "Set up Claude Code", and `src/vsCodeBridge.ts` carries all this out through VS Code.
- For the page "Work", the bridge writes a record for each work that Claude tells about: `src/bridge/progress.ts` is the tool `progress`, `src/bridge/works.ts` reads, writes and deletes the records, and `src/workRecord.ts` has their form and which one belongs to a work. The host only reads: `src/works.ts` collects the works of all projects, `src/knownFiles.ts` reads a file again only when it has changed, and `src/taskList.ts` counts the tasks. `src/workPage.ts` writes the Markdown of the page and the text of the status bar, `src/workPicture.ts` the picture, `src/workWatch.ts` looks only while the status bar or the page needs it, and `src/vsCodeWork.ts` carries this out through VS Code: the page is a file in memory with the scheme `graspmark-work`.
- `claude-plugin/` is the `graspmark` skill for Claude Code, listed in `.claude-plugin/marketplace.json`. The package of the extension holds the skill too, and the command "Set up Claude Code" installs it. Its two scripts are for a session without the bridge (`references/scripts.md`). They do the same in bash and in PowerShell, and `src/doneBox.ts` has the same definition of a done box; `QuestionFile.feature` compares all three.
- `src/textChange.ts` finds the smallest change between two texts, for the host and the page: only that range of the document is replaced.
- `src/stateLine.ts` knows the first line of a question file, which says whose turn it is, and what a pause after "Send" makes of it. The bridge, the host and the page use it.
- `src/headings.ts` finds the line of a heading by its name, and `src/shownAddress.ts` makes an address safe to show, both for the host and the page.
- `scripts/editorBuild.ts` bundles the editor with esbuild and decides whether it is up to date. `scripts/codeGrammars.ts` writes the grammars, and `scripts/licences.ts` the licence texts; the build stops if one is missing.
- Host and webview talk with [`postMessage`](https://code.visualstudio.com/api/extension-guides/custom-editors#custom-text-editor).

## More to read

- [Rules](.doc/rules-overview.md): what the extension promises, each checked by automatic tests
- [Backlog](.doc/plans-issues.md): milestones, ideas and known issues
- `.doc/` also holds the specification and the decisions of each feature

## Libraries

The formatted view uses [CodeMirror](https://codemirror.net/), under the MIT licence. [PlantUML](https://plantuml.com/) draws the diagrams, with the npm package `@plantuml/core`. The colours of code come from the engine of [Shiki](https://shiki.style/) and the grammars of `tm-grammars`. `jsonc-parser`, under the MIT licence, finds the place for an entry in the settings of Claude Code. The licence texts of all of them are in the package.

## Changes from the original

Changed since December 2026:

- New name, publisher, version and command IDs.
- The formatted view is no longer the default editor for Markdown files.
- Edits reach the document one after the other, so typing fast directly after opening no longer loses text.
- An edit that VS Code refuses is reported with an error message.
- A reopened view never replaces newer text with older text.
- Changes from outside appear in the formatted view without a save, and typing no longer takes them out.
- Unsaved changes are joined with newer text of the file, and a save no longer overwrites that text, with the [exceptions in the user guide](https://github.com/zzt108/GraspMark/blob/main/docs/user-guide.md#changes-from-outside).
- CodeMirror instead of CKEditor. You edit the Markdown itself and see it formatted; nothing is converted, so nothing is lost. The document is no longer reformatted.
- No network requests, except for images from the web after a click. The web font is gone.
- Document text and paths are not written to logs. Only an error of the bridge can name a path.
- The package contains only the files the extension needs.
- More than 3,300 automatic tests, and counting.
