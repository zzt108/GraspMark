# Tasks: PlantUML diagrams in the formatted view (Milestone 2a)

Specification: `spec.md`. Approved by the user on 2026-12-27, with all findings of the spec review.

The slow tests take 2 to 3 minutes for each run. They are planned in task 16. A further run is needed only if code changed after it.

Each new or changed example is seen red before the code that makes it green. An example that describes what works today is named as such. The numbers of examples are those of `spec.md` §5.

A decision about the product or its checks stands in front of the first task that it caused.

**Decision (user, 2026-12-27):** Milestone 2 has three parts, and this one draws only PlantUML. Mermaid and SVG files for user documents follow. **Why:** not recorded.

**Decision (user, 2026-12-27):** no live drawing beside the source. It goes to the backlog. **Why:** not recorded.

**Decision (user, 2026-12-27):** comments on diagrams move to Milestone 5. **Why:** not recorded.

**Decision (user, 2026-12-27):** the icon libraries of PlantUML, such as C4, are a step of their own right after this one. **Why:** they are not in the npm package, and their size and licences are not checked yet.

**Decision (user, 2026-12-28):** the version is `0.<milestone>.<PR>` from now on, so `0.2.16` for this PR. **Why:** not recorded.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.

## Preparation, without a new behaviour

**Decision (Claude, 2026-12-27):** `src/outsideChange.ts` stays in `src/`. The spec and the backlog wanted to move it. **Why:** `src/fileJoin.ts` of the host uses it since Milestone 1d.

- [x] **2. Move two files of the page** (`Package.EditorUpToDate` in `test/features/Package.feature`): `src/imageAddress.ts` and `src/pageText.ts` to `src/editor/`. All imports, `tsconfig.json`, `tsconfig.page.json`, `scripts/editorBuild.ts`, `test/features/steps/Package.steps.ts` and four tests in `test/support/` (`imageAddress`, `pageText`, `outsideChangeOrder`, `sendOrder`) follow. The two rows of the example that name the old paths go away, because "a source file changed" covers every file in `src/editor/`.
  - **No new test:** the build, the type checks and the existing tests fail if a path is wrong.
  - **Verification:** `npm run webpack`, `npm test`, `npm run test-compile`, lint and the type check of the tests are green. No file names an old path, except for finished feature folders.

**Decision (Claude, 2026-12-28):** if the whole text is selected, every table stays drawn, not only one at its start or end. **Why:** "Select all" turned every table into source, and `spec.md` section 3 says that it leaves every drawing.

- [x] **3. What tables and diagrams share** (`src/editor/drawnBlocks.js`, new, out of `src/editor/tables.js`): when the source shows, and one handler of the arrow keys that takes the nearest drawing. Selecting the whole document leaves a table at its start or end drawn.
  - **Fault that no other test would catch:** "Select all" turns a table at the start or end of the document into source. One new example in the table rules of `test/features/View.feature`.
  - **Verification:** the new example is red before the change. All other table tests stay as they are and are green.

**Decision (user, 2026-12-27):** the layout engine built into PlantUML is used, not Graphviz. The licence has to be settled before a release. **Why:** not recorded. The trial drew every kind of diagram without Graphviz.

**Decision (user, 2026-12-27):** the emoji file goes into the package, although only codes such as `<:sunny:>` need it. **Why:** for now, what a diagram can express matters more than the size of the package.

- [x] **4. The engine in the build** (`Package.EditorUpToDate`, `Package.OnlyNeededFiles` in `test/features/Package.feature`): `@plantuml/core` 1.2026.10, pinned, as a development dependency. `scripts/editorBuild.ts` makes `dist/diagramEngine.js`, `dist/diagramEmoji.js` and `dist/diagramEngine.LICENSE.txt`. The licence of the package goes in whole. `.vscodeignore` lists the three files.
  - **Fault that no other test would catch:** a wrong installed version of the engine is built in without a word; a missing diagram file is not built again; the package lacks the engine or its licence.
  - **Verification:** the changed examples of `Package.EditorUpToDate` are red without the change and green with it. `Package.OnlyNeededFiles` is slow: it is seen in task 16. `viz-global.js` is not in `dist/`.

## The parts without a view

**Decision (Claude, 2026-12-28):** if the engine does not tell the line in the block, the message has no "Line N: ". A file that the engine does not name is "An included file". **Why:** for an included file with its own `@startuml`, the engine gives only a name of its own (`desc2`) and the line in that file. For a theme from a folder it gives no line of the block either. A guessed line would send the user to the wrong place.

- [x] **5. Reading the answers of the engine** (`src/editor/diagramResult.js`, new; unit tests in `test/support/diagramResult.test.ts`, new): drawing or error, message, line, included file, and the text for the clipboard. The tests use stored answers of the real engine.
  - **Fault that no other test would catch:** an error in an included file, broken JSON or an unsupported kind counts as a drawing; a diagram that only holds `[From textarea (line 3) ]` counts as an error; three backticks in a message open a fence in the copied text.
  - **Verification:** the unit tests are red without the code and green with it. There is one stored answer for each kind of error in `spec.md` §3.

**Decision (user, 2026-12-27):** `!include` reads local files, from the folder of the document and from the workspace. **Why:** not recorded. These are the folders that images may come from.

- [x] **6. The guard of the disk** (`src/includeFiles.ts`, new; unit tests in `test/support/includeFiles.test.ts`, new). First the text of the path is checked, then the real path, then the file is read. The disk comes in from outside, so that the tests can count its calls.
  - **Fault that no other test would catch:** a path that names a server is asked for on the network; `real-secret` counts as inside `real`; a workspace behind a link refuses every include; `style.puml:other` is read; `from` leads out of the folders; one file has two IDs; a file ID holds an absolute path.
  - **Verification:** the unit tests are red without the code and green with it. For each path that the text check refuses, the disk was called 0 times. Real links are tried in a temporary folder.

**Decision (user, 2026-12-28):** a link in the folder that leads to a server is followed before the file is refused, so the server gets a request. This stays as it is, and is in the backlog. **Why:** it needs a prepared folder, not only a document, and such a folder is dangerous in other programs too.

**Decision (Claude, 2026-12-28):** `src/openDocument.ts` answers `needEngine` and `readInclude`, and drops an answer whose page was closed in the meantime. **Why:** VS Code throws for a closed page, and both answers wait for the disk. This class already does the same for `sendEnded`, and its tests run without VS Code.

- [x] **7. Messages and host** (`src/messages.ts`, `src/openDocument.ts`, `src/markdownEditor.ts`, `src/vsCodeDisk.ts` if needed): `needEngine`, `engine`, `readInclude`, `include`, `copy`. `src/markdownEditor.ts` hands the two functions that read to `OpenDocument`, and does `copy` itself. If the engine cannot be read, one line without document text goes into the log.
  - **Fault that no other test would catch:** an answer goes to a page that was closed while the file was read. One unit test for both messages in `test/support/openDocument.test.ts`, with its helper `openedDocument`.
  - **No other new test here:** tasks 9, 13, 14 and 15 test the messages in the page, task 16 in real VS Code.
  - **Verification:** the unit test is red without the check and green with it. `npm run check:page`, `npm run test-compile` and `npm run webpack` are green. `src/pageHtml.ts` is unchanged.

- [x] **8. The test page** (`test/browser/editorPage.ts`): it answers the new messages with the files of `dist/` and with files that a test names, and records `copy`. Its stand-ins stay out of the frame. It also reads what the browser itself logs, and gives a test access to the frame.
  - **Fault that no other test would catch:** the privacy and security examples are green although the frame logs a name or could reach VS Code, because the stand-ins hide it.
  - **Verification:** `npm test` is green. A line logged by a trial frame shows up in the list of the tests, and `acquireVsCodeApi` does not exist in that frame.

## The view

**Decision (Claude, 2026-12-28):** the page takes only window messages with its own origin, instead of refusing those of the frame. **Why:** a frame that is made inside the frame would pass such a refusal and could replace the text. The first try compared the sender with `window.parent`. That dropped every message of VS Code, which sets `window.parent` to the page itself: `npm run test:all` failed with 206 tests, `npm test` stayed green. No fast test can show this, because the test page has no window around it. The slow tests are the check.

- [x] **9. The closed frame and the first drawing** (`Diagram.Drawn`, the examples about kinds, languages and what stays source; `Diagram.feature` and `test/features/steps/Diagram.steps.ts`, both new): `src/editor/diagramFrame.js`, `src/editor/diagramWorker.js`, `src/editor/diagrams.js`, wiring in `src/editor/editor.js` and `src/markdownEditorInitScript.js`, styles. The frame has its stricter policy, its own `MessageChannel` and no console from the start. The page's script drops window messages of the frame. `createMarkdownEditor` takes the function that draws as an option.
  - **Fault that no other test would catch:** a kind of diagram, a language or a missing `@startuml` is not drawn; a block in a list or without a closing fence is drawn; drawing changes the text.
  - **Verification:** the examples are red without the code and green with it. A document without a diagram makes no frame. The time of `npm test` before and after is noted here. Before: 41 seconds on 2026-12-28, 2884 passed, with nothing else running. After: 46 seconds, 3000 passed. If it is over 1 minute, say so and propose a repair.

**Repair of a test (2026-12-28):** `groupStates` in `test/window/realVsCode.ts` counted the visible views and then asked for the place of each one. If a view closed in between, Playwright waited 20 seconds for it, and all slow tests failed. It now reads all places in one step. Seen once in `npm run test:all`, and shown with a small page whose frame is removed between the two steps. No check of its own: only the timing of a real switch shows it.

- [x] **10. Theme, size, order and cache** (`Diagram.Drawn`, the other examples without `@slow`; `test/features/Diagram.feature`).
  - **Fault that no other test would catch:** a drawing keeps the colours of the old theme; a drawing is wider than the text; the limit of 8192 pixels refuses a long diagram; a change by another program leaves the old drawing.
  - **Verification:** the examples are red without the code and green with it. A drawing above the window does not move the text in it: checked in the page once, and noted here how.
  - **Checked (2026-12-28):** the built page in Chromium, 8 diagrams above a line at the top of the window. All 8 are drawn, then each becomes 20 messages longer; the place of the line is read after every frame. It moved 4 pixels in all, less than 1 for each drawing (the browser rounds the place it scrolls to). Without the layout after each drawing in `drawMissing` it moved by the height of a drawing or more.

**Decision (user, 2026-12-27):** the source takes the place of the drawing while the cursor is in it. **Why:** not recorded. Tables work in the same way.

**Decision (Claude, 2026-12-28):** `Diagram.SourceEdited` has one more example: a selection that reaches over a whole diagram leaves it drawn. **Why:** `spec.md` section 3 asks for it, and no agreed example showed it.

- [x] **11. Editing the source** (`Diagram.SourceEdited`, all 10 examples; `test/features/Diagram.feature`): `src/editor/diagrams.js`, `src/editor/drawnBlocks.js`, `src/editor/tableMouse.js`, `src/editor/diagramMouse.js` (new), `src/editor/mouse.js`.
  - `sourceShows` in `drawnBlocks.js` has the rule of the tables: any overlap with the selection shows the source. For a diagram only the cursor or an end of the selection in the block does (`spec.md` section 3). So a selection that reaches over a whole diagram leaves it drawn. The tables keep their rule.
  - **Fault that no other test would catch:** a click puts the cursor in front of the fence or behind the block; an arrow key jumps over a diagram into the table behind it; "Select all" opens a diagram at the start or end; a letter typed directly above a drawing is lost.
  - **Verification:** the examples are red without the code and green with it. The table tests stay green.

**Decision (user, 2026-12-27):** a faulty source shows as source, with the error message below it, and no dimmed old drawing. **Why:** not recorded.

**Decision (Claude, 2026-12-28):** six more examples than agreed: one each in `Diagram.SourceEdited`, `Diagram.ErrorShown`, `Diagram.SourceChecked` and `Diagram.TypingGoesOn`, and two in `Diagram.IncludeRead`. The one with a file that includes itself was asked for in `spec.md` section 4, but had no row. **Why:** each one shows a fault that was found on the way, or that no fast test would have shown. They stand in `spec.md` section 5.

- [x] **12. Errors** (`Diagram.ErrorShown`, the examples without includes; `test/features/Diagram.feature`): the message below the source, errors without a line, an SVG that the browser cannot show, an engine that cannot be loaded.
  - **Fault that no other test would catch:** the picture of an error shows as a drawing; the number of the line is wrong without `@startuml`; the message stays after the correction; a broken image shows.
  - **Verification:** the examples are red without the code and green with it.

**Decision (user, 2026-12-27):** the user can have the source checked while editing, and can copy the message together with the source for an AI chat. **Why:** not recorded.

**Repair (2026-12-28):** `scripts/editorBuild.ts` repairs a second fault of `@codemirror/view`: a letter typed at the end of the line above a drawn block joined that line with the next one. The build stops if a new version no longer has that code. The example "directly above the button "Check"" was red without it.

- [x] **13. "Check" and "Copy error and source"** (`Diagram.SourceChecked`, 4 examples; `Diagram.ErrorCopied`, 5 examples without `@slow`; `test/features/Diagram.feature`).
  - **Fault that no other test would catch:** a button takes the cursor or the focus; an old result stays after typing; the fence of the copied text is too short.
  - **Verification:** the examples are red without the code and green with it.

- [x] **14. Includes** (`Diagram.IncludeRead`, 11 examples without `@slow`; the 2 examples with includes of `Diagram.ErrorShown`; `test/features/Diagram.feature`): from the engine through the frame, the page and the host to `src/includeFiles.ts`, and back.
  - **Fault that no other test would catch:** an include inside an included file looks in the wrong folder; an included file that changed shows its old content after the document is opened again; a refused include shows no message.
  - **Verification:** the examples are red without the code and green with it. A file that includes itself ends by itself.

**Repair of a test (2026-12-28):** `RoundTrip.BytesKept` handles 12 documents at a time instead of 4. **Why:** the step took 12 seconds alone, but up to its limit of 30 seconds beside the new tests. The limit and what is checked are the same.

**Repair of the tests (2026-12-28):** each file with steps now closes its browser once, after its last rule. **Why:** two slow runs were red (44 and 26 tests). `AfterAllScenarios` also runs after each rule, so one run started and closed 198 browsers, and with the diagrams in six parts closing one took up to 13.6 seconds at the busiest moment (measured), while Vitest waits 10. The scenario after it then found its browser closed. No limit and no expected value changed. `test/support/projects.test.ts` fails if a file closes the browser after each rule again.

**Repair of the tests (2026-12-28):** Vitest uses 60% of the threads of the computer. **Why:** closing one browser still took more than 10 seconds in one run. With 31 workers `pagePolicy.check.ts` took 13.2 seconds, with 20 workers 2.4, and all fast tests together only 4 seconds longer.

**Repair of a test (2026-12-28):** `View.ShortcutsWork` says that Windows refused the clipboard, instead of showing a text without the pasted part. **Why:** Windows gives the clipboard to no program while the screen is locked (tried), and VS Code gets no error. The slow tests need an unlocked screen.

**Decision (user, 2026-12-28):** the example "automatic saving" of `File.SaveKeepsNewerText` may turn red now and then. Its fault goes into the backlog without a date. **Why:** not recorded.

- [x] **15. Safety, privacy and typing** (`Diagram.NothingRuns`, 5 examples; `Diagram.TypingGoesOn`, 2 examples without `@slow`, in `test/features/Diagram.feature`; `Privacy.NoDocumentTextInLogs` and `Privacy.NoNetworkRequests` in `test/features/Privacy.feature`). Also the limit of 10 seconds that removes the frame and makes a new one.
  - **Fault that no other test would catch:** the frame passes for the host and replaces the text; the frame loads an image from the web; the browser logs the name of a library or theme; typing waits for the last of ten drawings.
  - **Verification:** each example is green. Each protection is taken out once (policy of the frame, check of the sender, refusal of other library names, silent console), and at least one example turns red each time.
  - **Not proven by an example:** the check of the name alone (`name !== 'emoji.js'`), because the loader still answers without it, and the catching of errors that nobody caught in the frame. Both stay as a second line of protection.

- [x] **16. Real VS Code, and every diagram of this repository.** The 4 `@slow` examples of `test/features/Diagram.feature`: a class diagram (`Diagram.Drawn`), the clipboard (`Diagram.ErrorCopied`), a file beside the document (`Diagram.IncludeRead`), a source that does not end (`Diagram.TypingGoesOn`). Files: `test/window/realVsCode.ts`, `test/window/observations.ts`. One fast test draws all diagrams in the Markdown files of this repository with the real engine (`test/support/`), and skips the faulty example inside a longer fence.
  - **Fault that no other test would catch:** the frame or the clipboard works in Chromium but not in VS Code; a source that does not end freezes the view; a diagram of ours has an error.
  - The clipboard test uses the clipboard for a moment and puts it back, as the paste test does.
  - **Verification:** `npm run test:all` is green with no known failure, also `Package.OnlyNeededFiles`. The size of the `.vsix` is noted here; the spec expects about 1.9 MB.
  - **Size of the `.vsix`:** 1,925,222 bytes (1.9 MB; `vsce` says 1.84 MB, because it counts 1024 x 1024).
  - **Technical repair of the tests in the window (2026-12-28):** the program that runs all windows stopped for 1.3 to 1.5 seconds each time it closed one of them, because it waited for `taskkill`. In that time it measured nothing: a letter that was in view after 1 ms counted as 1.3 seconds, and once "Sent" (3 seconds) was gone before the test read it. Now it goes on while a window closes, and it finds and reads "Sent" in one step.
  - **Fast test of all diagrams:** `test/support/ownDiagrams.check.ts`, 32 diagrams in 19 files on 2026-12-28, 1.5 seconds.

**Decision (Claude, 2026-12-28):** a view gives up the frame of PlantUML when it draws nothing: after 1 second if another tab covers it, after 30 seconds if the user sees it. The host tells the page with a new message `shown` whether a tab covers it. **Why:** in real VS Code the limit of 10 seconds did not work when a second document with diagrams was open. VS Code runs the frames of all views in one process, so the endless program went on, and correct diagrams after it got the message "PlantUML did not finish in 10 seconds." too.

- **Why not always after 1 second:** from leaving a block to the new picture it takes 29 ms (median of 11, worst 31) with the frame, and 876 ms (worst 922) with a new one. Everybody who edits a diagram would pay that.
- **Why the page cannot tell by itself that a tab covers it** (tried in VS Code 1.151.1):
  - `document.visibilityState` stays `visible`, no event comes, and the size stays the same.
  - An `IntersectionObserver` says nothing reliable.
  - Animation frames usually stop, but in 3 of 7 runs they went on, at least once while the user typed in another view.
  - An `IntersectionObserver` with `trackVisibility` says "not visible" for good after the first time, also when the view is in front again.
- **Seen after the repair:** the example with the endless source was green 4 times in a row, with the other document covered. Without the repair it was red each time, and a diagram changed in the other document got the false message after 10.1 seconds. In a first version of the repair it was drawn there after 1.0 second.
- **What stays:** a diagram that is drawn in another document while the endless one runs gets the false message (seen: 10.1 seconds). The same may happen to views side by side (not tried). See `spec.md`, section 4, and the backlog.

- [x] **17. Texts:** `docs/user-guide.md`, `README.md`, `claude-plugin/skills/graspmark/SKILL.md` (PlantUML is drawn now), `npm --prefix test run rules:overview`, `.doc/plans-issues.md`, and the two moved files in `CLAUDE.md` (not in Git).
  - **Verification:** `npm test`, `npm run test:skill`, lint and type check are green. No text for users says any more that PlantUML shows as source.

**Decision (user, 2026-12-28):** The button says "Copied" only when the text is on the clipboard. Graspmark tries for 2 seconds, then the button says "Not copied". **Why:** in the manual check the button said "Copied", but the old text was pasted.
- **Cause, most likely:** Windows takes no text while another program has the clipboard open, and VS Code reports no error. Claude held the clipboard for 1.5 seconds in real VS Code: the button said "Copied", and the old text was pasted, as the user saw it. Which program held it on the user's computer is not known.

- [x] **17a. Copy for certain:** `src/clipboard.ts`, the message `copied`, and the button. **Bug class:** the new `@slow` example of `Diagram.ErrorCopied` holds the clipboard of Windows; `test/support/clipboard.test.ts` checks the attempts; a fast example checks "Not copied".
  - **Fault that no other test catches:** the clipboard refuses the text, and the button says "Copied".
  - **Verification:** `npm test`, lint, type check and `npm run test:all` are green. A replay of the new `@slow` example with the package from before the repair shows the fault: "Copied", and the old text is pasted.

**Decision (user, 2026-12-28):** one successful repeat of step 5 is enough to finish the manual check; if the copy fails again, it becomes a bug report. **Why:** the fault does not show up every time, and more repeats are not worth the effort.

- [x] **18. Guided manual check (manual, with the user),** in the test copy of VS Code. Test data: a generated `.md` file with several diagrams, in a temporary folder. Steps: look at the diagrams in the light and the dark theme, edit one, make a mistake, press "Check", copy the error and paste it into a chat.
  - **Verification:** the user sees each expected result in `manual-check.md`, and says whether the drawings are easy to read beside the chat and whether the text jumps. If code changed after task 16, a slow run follows: all green, no known failure.

**Decision (user, 2026-12-28):** the test data of the manual check stays until the milestone is closed. Deleting it then needs the user's approval. **Why:** a repair after the review may need the manual check again.

- **Where, both generated and not in Git:** `%TEMP%\claude\s\784045109699\scratchpad\kezi-proba\` (68 MB: files, settings of the test copy, `repro\`; a cleanup of Windows can remove it), and `manual-check-tools/` in this folder (19 KB).
- **`manual-check-tools/start.ps1`** starts the test copy of VS Code. With the argument `install` it installs `graspmark-0.2.16.vsix` there first. The copy in this folder needs one run with `install`.
- **`manual-check-tools/replay-copy.mjs`** with `hold.ps1` replays the copy fault. Its paths point into the temporary folder: if that is gone, change `S`, and put `hold.ps1` into `repro/` there. Run it in the repository root, only through `test/support/ownDesktop.ps1`. It uses the clipboard for some seconds.

## Follow-ups of the QA review

**Decision (user, 2026-12-28):** "Check" tries again after "PlantUML did not finish in 10 seconds." and "The diagram engine could not be loaded." **Why:** today the button says something false about a correct source.

**Decision (Claude, 2026-12-28):** the two results are not kept at all, like those with an include. So the message also goes away when a change of the source is taken back. **Why:** one rule for all results that can change. The price: an endless diagram is drawn again, for up to 10 seconds, when its block disappears for a moment, for example while somebody types a new fence above it.

- [x] **19. "Check" tries again** (`Diagram.SourceChecked`, 3 new scenarios): `src/editor/diagrams.js`, `src/editor/diagramFrame.js`, `src/editor/editor.js`. **Bug class:** the new examples; a result that can change has the mark `canChange` in one place.
  - **Fault that no other test catches:** one of the two messages is kept; "Check" does not load a missing engine again.
  - **Verification:** the examples were red before the repair. Four faults put into a copy turn them red.

**Decision (user, 2026-12-28):** a test for each of the four promises that no test noticed. **Why:** a later change could break them unseen.

- [x] **20. Four tests** (`Diagram.Drawn` and `Diagram.TypingGoesOn`, 2 new scenarios each). The wording of both rules now names the promises.
  - **Fault that no other test catches:** the four faults that the QA review put into a copy without any test turning red: always the first missing diagram is drawn, no layout after a drawing, a new result is drawn while the mouse button is down, and the source shows until the new result.
  - **Verification:** each of the four faults, put into a copy, turns exactly its example red.

**Decision (user, 2026-12-28):** no answer to "Copy error and source" goes to a closed page. **Why:** it caused an unhandled error in VS Code.

- [x] **21. `copy` goes through `src/openDocument.ts`,** which has the check for closed pages. **Bug class:** the test in `test/support/openDocument.test.ts` for the other answers now also covers this one. An answer sent past `openDocument.ts` would not be noticed.
  - **Verification:** the test was red before the repair, and is red again with `send` instead of `answer`.

**Decision (user, 2026-12-28):** the small findings (5 and 6, known points 1, 4 and 5) go into the backlog. **Why:** none of them hinders the use, and the keyboard and screen readers need a design first.

- [x] **22. Texts:** `spec.md` (files, numbers of examples, both diagrams), `NOTES.md`, `docs/user-guide.md`, the overview of the rules, and the backlog.
  - **Verification:** `npm test`, which also draws the diagrams of `spec.md`.

**Decision (user, 2026-12-28):** "Loader failed for emoji.js" may stay after "Check" for now. It is repaired with the icon libraries. **Why:** it is very rare, and that step rewrites the same code.

**Decision (user, 2026-12-28):** all six findings of the DRY and SOLID analysis go into the backlog, each to the step that it belongs to. **Why:** none is a fault, and what PlantUML and Mermaid share is known only with Mermaid.

**Decision (user, 2026-12-28):** no part of the manual check is repeated after the repairs. **Why:** the tests cover "Check" and the copying, the latter also in VS Code.
