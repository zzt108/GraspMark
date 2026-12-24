# To do: Editor replacement (Milestone 1a)

Work from `spec.md`. One task at a time. Rule IDs name the rules of `spec.md` section 5; their feature files are in `test/features/`.

Limits for every task:

- Samples and `test/samples/roundtrip-baseline.json` do not change.
- New rules and examples are written first and seen failing.
- Lint and type check are clean at the end of every task.
- The fast tests (`npm test`) are green at the end of every task, with one exception: from task 2 to task 9 the editor is only partly there. Each of these tasks names what may still be red. Nothing else may be.
- Slow tests (about 90 seconds) run in tasks 4, 10 (twice, once to record), 12 and 14. Task 2 starts only the window half.
- Nothing is recorded as a known failure to make a task green. The record file changes only in task 10.

## Part 1: can it work at all?

- [x] **1. Marker file.** Add the empty file `.version/pr-<N>` with the number of the draft PR.
  - **Verification:** `npm test -- -t VersionFromPr` passes; the file name matches the PR.
- [x] **2. The way of an edit, and undo in the real VS Code.**
  - Put the seven CodeMirror packages of the spec into `package.json`, with exact versions. `ckeditor5` and the others stay until task 10.
  - `src/textChange.ts` with `smallestChange`, and `test/support/textChange.test.ts` first.
  - `src/markdownEditor.ts`: no Prettier, writes only the changed range.
  - `src/editor/editor.js` with `createMarkdownEditor(parent, onEdit)` as plain text without drawing; undo, redo and `standardKeymap`, all keys kept from VS Code; the Markdown package without its extras. `src/markdownEditorInitScript.js` and `src/pageHtml.ts` use it.
  - `test/window/`: finds the new editor, and carries out the first three examples of `File.UndoRestores` ("xyz" and undo; "x", pause, "yz" and undo; then redo), with the text of the view, the saved bytes and whether an error message appeared. The rule goes into `File.feature` with these three.
  - May be red: everything else that knows CKEditor.
  - **Verification:** the unit tests pass with all cases of the spec. The window half gives the right result for all three examples in 5 runs out of 5. With Ctrl+Z not kept from VS Code, at least one example turns red.
  - **Stop:** if undo does not hold, report and build nothing else.

## Part 2: the tests move to the new editor

- [x] **3. The page in Chromium.**
  - `test/browser/editorPage.ts` works with the new editor and is the only test file for the page that knows CodeMirror; the logo helpers go. "At the end of the text" is the end of the last line with text.
  - `File.steps.ts`, `View.steps.ts`, `Privacy.steps.ts`: the final newline is part of the text; `View.ShortcutsWork` compares spaces exactly.
  - Rules: `File.EditReachesFile` without `@defect` and the example without final newline as in the spec; `View.LogoVisible` and `File.FrontMatterClosed` are deleted; "a text received after a save" is added to `File.UndoRestores`.
  - `pagePolicy.check.ts`: the check for an image in the text tests that nothing is loaded and the source is shown.
  - May be red: `View.ShortcutsWork`, and the examples of `File.LineBreakKept` with Shift+Enter and the code block.
  - **Verification:** `npm test` fails only there. Replacing the whole text in the page turns `File.UndoRestores` red.
- [x] **4. The round trip and the host.**
  - `RoundTrip.BytesKept` replaces the two old rules: the document of the probe is the sample itself, without a placeholder, and one letter is typed at its end; the files under `.doc/` go through the page and come out unchanged. Decide the rule's tags so that the half with `.doc/` runs in the fast tests.
  - `File.OnlyEditChanged`: the examples for the list `* a`, `* b`, `* c`, the paragraph of `long-document`, the front matter, and the changed range that VS Code reports, with LF and CRLF where the spec says so. The probe records the range.
  - `runProbe.ts`, `samples.ts`, `samples.test.ts`, `paths.ts`, `editorTexts.ts` and its check, `records.ts`, `knownFailureReporter.ts`: without the old round trip. `test/records/editor-text.json` is deleted.
  - May be red: as in task 3, plus old entries of `known-failures.json` that pass now.
  - **Verification:** `npm run test:all`: all 39 samples and at least 20 real documents pass. Replacing the whole document on the host turns `File.OnlyEditChanged` red.

## Part 3: the look

- [x] **5. Drawing over the text (`preview.js`, `styles.css`).**
  - Headings, bold, italics, struck text, code, links, lists, tasks, quotes, code blocks, lines; quieter colours for what stays source. One function for each kind of element.
  - Signs where the cursor is, none without focus, no change while the mouse button is down; checkboxes can be clicked; wrapped list lines start below the text.
  - Parsing completely at the start, for at most 100 ms. A drawing that fails leaves the source and logs one fixed line; `exceptionSink` too.
  - Rule `View.MarksAtCursor`; the checkbox example of `File.OnlyEditChanged`.
  - May be red: as in task 3.
  - **Verification:** `npm test -- -t MarksAtCursor` and `-t OnlyEditChanged` pass; `Privacy` passes, also with a drawing that is made to fail; Claude looks at screenshots of `long-document` in light and dark colours.
- [x] **6. Tables (`tables.js`).**
  - Drawn from text nodes, with alignment. Click on a cell, arrow keys into it, drawn again when the cursor leaves, source when a table cannot be drawn.
  - Rule `View.TableDrawn`; the table example of `File.OnlyEditChanged`.
  - May be red: as in task 3.
  - **Verification:** `npm test -- -t TableDrawn` passes. Not drawing a table again turns it red. A cell with HTML in it shows the HTML as text.

## Part 4: writing

- [x] **7. Enter, Shift+Enter, Backspace, Tab (`commands.js`).**
  - The table of section 3, for both keys; new numbers after an added, removed or moved item; Tab and Shift+Tab in lists and code.
  - Rule `View.EnterWorks`; `File.LineBreakKept` with Shift+Enter.
  - May be red: `View.ShortcutsWork` apart from Tab, and the code block example of `File.LineBreakKept`.
  - **Verification:** `npm test -- -t EnterWorks` passes with every row of the table for both keys; each example is also undone in one step.
- [x] **8. Formatting and block commands with their shortcuts (`commands.js`, `shortcuts.js`).**
  - Bold, italics, struck, code, link; heading, the three lists, quote, code block; image, table, line. What each does nothing in: code, tables, front matter, HTML.
  - Rules `View.ShortcutsWork` with the changed and added examples, `File.LineBreakKept` with the code block.
  - **Verification:** `npm test -- -t ShortcutsWork` and `-t LineBreakKept` pass. `ab` as the second line of a wrapped paragraph becomes a heading alone (backlog entry on half headings).
- [x] **9. Toolbar (`toolbar.js`, `pageHtml.ts`, `styles.css`).**
  - 14 controls with our own icons, each with a name for screen readers; the heading menu; the focus stays in the text.
  - Rule `View.ToolbarWorks`; "a list made with the button, undone" of `File.UndoRestores`.
  - May be red: nothing.
  - **Verification:** `npm test` is green, with every row of `View.ToolbarWorks`; the page's policy reports no violation.

## Part 5: finish

- [x] **10. CKEditor goes.**
  - Out of `package.json`: `ckeditor5`, `prettier`, the seven Markdown packages, the tag `ckeditor`. Delete `lineBreaks.js` and `markdownWriter.js`. No comment in `src/` names CKEditor.
  - `scripts/editorBuild.ts`: checks every editor package of `package.json`, counts `src/textChange.ts` as an input. `Package.EditorUpToDate` with the changed wording and the new row.
  - Ctrl+B in the real window (`View.ShortcutsWork`, slow).
  - Record the results: `npm --prefix test run known-failures:record`, then review `git diff -- test/records`.
  - **Verification:** `npm ci`, `npm run package`, `npm test` and `npm run test:all` succeed. The only known failure is the unsaved outside change of `View.OutsideChangeShown`. A search for `ckeditor` and `prettier` outside `.doc/`, `node_modules/` and the baseline finds nothing that is still meant. The four sabotage checks of the spec were each seen red.
- [x] **11. Speed in VS Code.** Measure the time from a key to the changed document, in the installed package, at 100 KB and 500 KB, top, middle and end. A throwaway script outside the repository.
  - **Verification:** the numbers are noted here. The aim is under 50 ms at 500 KB; if it is missed, report before changing anything.
  - **Measured 2026-12-24** (installed package, 7 keys at each place, median / worst): 100 KB 33-34 ms / 47 ms; 500 KB 48-49 ms / 65 ms. The times include Playwright's own round trip. The aim is met by the median; one worst value is above it. Nothing changed.
- [x] **12. Documents.**
  - `README.md` (credit as worded in the issue file, limits, changes), `NOTES.md`, `CLAUDE.md` (stack, layout, build notes, tests, records), `npm --prefix test run rules:overview`.
  - `.doc/plans-issues.md`: close the issues this feature solves (underline, half headings, code block shortcut, speed), each only after it was seen.
  - Then the whole check: `npm run test:all`, lint, type check.
  - **Verification:** all green, `Meta.OverviewCurrent` included; no document describes CKEditor as today's editor.
- [x] **13. Guided manual check.** Write `manual-check.md` with the five steps of the spec and prepare the generated files, the copy of one long real document and the installed package in the test copy of VS Code. Then lead the user through it.
  - **Verification:** the outcome of each step is in `manual-check.md`; findings are tasks or backlog entries.
- [x] **14. Last slow run.** Only if code changed after task 12.
  - **Verification:** `npm run test:all` is green on the final code.

## Follow-ups of the QA review (2026-12-24)

The user accepted F1 to F8 of the QA review. Each fix gets an example that is seen failing first.

- [x] **15. F1: the table drawing stays while the mouse button is down.** Also released after a drag, which sends no `mouseup`.
  - **Verification:** `View.TableDrawn`: a click that leaves a table and moves one pixel selects nothing.
- [x] **16. F2: a received text is applied as several small changes.** `smallestChanges` in `textChange.ts`; spec 2 names it.
  - **Verification:** unit tests of `smallestChanges`; `View.OutsideChangeShown`: changes above and below the cursor leave it in its place, and undo still takes the typing back.
- [x] **17. F4: the buttons work in an empty document.**
  - **Verification:** `View.ToolbarWorks`: Bold, Bullet list, Quote and Code block in an empty document.
- [x] **18. F3: buttons leave code, tables, front matter and HTML of a selection alone.**
  - **Verification:** `View.ToolbarWorks`: a selection over paragraphs, a code block and a table.
- [x] **19. F5, F6, F7: numbered lists and Enter at the start of a line.**
  - **Verification:** new examples in `View.EnterWorks`.
- [x] **20. F8: the `.doc/` half of `RoundTrip.BytesKept` types a letter.** Then lint, type check, rules overview and the slow tests.
  - **Verification:** `npm run test:all` is green.

## Follow-ups of the re-review (2026-12-24)

The user accepted F18 to F22 of its re-review.

- [x] **21. F18: text typed directly above a drawn table reaches the file.**
  - **Verification:** `View.TableDrawn`: typing in an empty line and in a heading directly above a table.
- [x] **22. F19: a drop on another line releases the mouse.**
  - **Verification:** `View.TableDrawn` or `View.MarksAtCursor`: after a drop on another line the view draws again.
- [x] **23. F20, F21, F22: renumbering and list kinds keep what belongs to an item.**
  - **Verification:** new examples in `View.ToolbarWorks` and `View.EnterWorks`; then lint, type check and `npm run test:all`.
- [x] **24. F27: letters typed inside a hidden list sign keep their order.** The raw sign shows while the cursor is inside it.
  - **Verification:** `View.MarksAtCursor`: bullet, number, checkbox and the indent of a further line.

## Follow-ups of the test review (2026-12-24)

The user accepted all five follow-ups of the test review.

- [x] **25. T1: every page test fails on an error that the editor caught, and on a text the host never got.**
  - **Verification:** fast tests green; both sabotaged once and seen red.
- [x] **26. T3: examples for code, tables, front matter and HTML.**
  - **Verification:** new rows in `View.EnterWorks` and `View.ToolbarWorks`, each block type with its guard seen red when removed.
- [x] **27. T2: letters typed at every place of a mixed document arrive there.**
  - **Verification:** a scenario under `File.EditReachesFile`.
- [x] **28. T7: every button and key on every line loses nothing and undoes in one step.**
  - **Verification:** a scenario under `File.OnlyEditChanged`.
- [x] **29. T4: no drawing or command that fails logs document text.**
  - **Verification:** a scenario under `Privacy.NoDocumentTextInLogs`, seen red with a logged error; then `npm run test:all`.
- [x] **30. Third re-review: F27 also for a selection, F34 the sweep sees changed lines.**
  - **Verification:** `View.MarksAtCursor` with a selection seen red first; the sweep seen red on a changed line in another block.
- [x] **31. Manual check: the cursor can not be seen in a dark theme.** The library's rule for a light theme made it black.
  - **Verification:** `View.ThemeColours`, the cursor seen red first; then by the user in VS Code.
