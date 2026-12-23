# To do: CKEditor upgrade (Milestone 0c)

Work from `spec.md`. One task at a time; each ends with green fast tests (`npm test`), lint and type check.

Limits for every task:

- Existing samples and `test/samples/roundtrip-baseline.json` do not change.
- Known failures are recorded only in task 8.
- Slow tests (about 90 seconds) run in tasks 7, 8 and 11.

## Tasks

- [x] **1. Marker file.** Add the empty file `.version/pr-<N>` with the number of the draft PR.
  - **Verification:** `Package.VersionFromPr` passes; the file name matches the PR.
- [x] **2. Shortcuts, tested on the old editor.** Rule `View.ShortcutsWork` in `test/features/View.feature` with its steps; `editorPage.ts` can select text. The quote example is run once to see it fail, and is added in task 5 with its repair.
  - **Verification:** `npm test -- -t ShortcutsWork`: every example passes on CKEditor 35; the quote was seen failing there.
- [x] **3. Build of the editor.** Add the exact development dependencies, `scripts/editorBuild.ts` and `scripts/buildEditor.ts`. Rule `Package.EditorUpToDate` in `test/features/Package.feature`, in a temporary folder.
  - **Verification:** `npm test -- -t EditorUpToDate` passes for all examples of the spec.
- [x] **4. Editor source.** Create `src/editor/` with `editor.js`, `shortcuts.js` and `styles.css` (no Google font), with `TodoList`, `ListProperties`, the code labels and the task list button, but without the line-break fix. The quote shortcut calls `blockQuote`.
  - **Verification:** `node scripts/buildEditor.ts` writes `dist/editor.js` and `dist/editor.css`; a second run with the check says that nothing is to do; `fonts.googleapis.com` is not in the source or in the output.
- [x] **5. Switch the page to the new editor.** `pageHtml.ts`, `markdownEditor.ts`, `.vscodeignore`, the npm scripts, `builtPage.ts`, `builtPage.check.ts`, the Vitest global setup `currentEditor.ts`, `Package.OnlyNeededFiles`, the quote example of `View.ShortcutsWork`. Adapt `markdownEditorInitScript.js` only if a test shows the need. Delete `ckeditor5-build-markdown/`.
  - **Verification:** `npm test` passes, the quote included; no reference to `ckeditor5-build-markdown` is left outside `.doc/`; `npm test` builds the editor when `dist/` is missing and does not build it the second time.
- [x] **6. Line breaks and italics inside a word.** Rule `File.LineBreakKept` in `test/features/File.feature` first, seen failing; then `src/editor/markdownWriter.js` (own writer, the five packages at the exact versions that are installed) and `src/editor/lineBreaks.js`, with `lineWrap` turned into `softBreak` in code blocks.
  - **Verification:** `npm test -- -t LineBreakKept` passes for the paragraph, the list item, the quote and Shift+Enter; a check moves a line of such a code block in and out; `foo*bar*baz` comes back unchanged.
- [x] **7. New samples.** `line-breaks.md` and `italic-in-word.md` in `RoundTrip.MeaningKept`, `bare-link.md` in `RoundTrip.StyleKept`.
  - **Verification:** `npm run test:all`: the only failures are round trip results that differ from the records, and none of them is a sample that passed before.
- [x] **7b. Front matter stays closed.** Rule `File.FrontMatterClosed` in `test/features/File.feature` first, seen failing; then `src/editor/markdownWriter.js` underlines a level 2 heading of several lines with `---`.
  - **Verification:** `npm test -- -t FrontMatterClosed` passes; in the slow run the front matter of `front-matter` and `long-document` is closed with `---`.
- [x] **8. Record the new results.** Review the difference sample by sample, then `npm --prefix test run known-failures:record`.
  - **Verification:** `git diff -- test/records` shows no new known failure except `bare-link`; at least 13 of the 36 old samples and the samples `line-breaks` and `italic-in-word` come back unchanged; `npm run test:all` is green.
- [x] **9. Documents.** `README.md`, `NOTES.md`, `CLAUDE.md` (layout, build notes, tests, limits on parallel runs), `npm --prefix test run rules:overview`.
  - **Verification:** `Meta.OverviewCurrent` passes; no text tells the reader not to rebuild the editor.
- [x] **10. Clean install.** `npm ci` in the root, then `npm run webpack`, `npm run package`, `npm test`.
  - **Verification:** all succeed; the `.vsix` has the version of the PR and holds exactly the listed files.
- [x] **11. Whole check.** `npm run test:all`, `npm run lint`, `npm --prefix test run typecheck`.
  - **Verification:** all green; the number of known failures is noted here: 26 (2026-12-23, 555 tests passed).
- [x] **12. Look of the view (manual; done by Claude with screenshots at the user's request).** Write `manual-check.md`, prepare the generated document and the installed package, guide the user through a dark and a light theme. Fill in the **Manual check** slot in `CLAUDE.md`.
  - **Verification:** the user confirms that toolbar, menus, checkboxes, code labels and the logo are readable, nothing overlaps, and a long document scrolls; the outcome is in `manual-check.md`.

## Follow-ups of the review

- [x] **13. Logo (R1, R2, R3).** Rule `View.LogoVisible` in `test/features/View.feature` first, seen failing; then room for the logo below the text and below the cursor, and the theme's colours for the logo.
  - **Verification:** `npm test -- -t LogoVisible` passes; screenshots of the installed package in a dark and a light theme; `npm run test:all` is green.
- [x] **14. Backlog (R4, R5).** Both findings are in `.doc/plans-issues.md`.
  - **Verification:** each has an entry of its own.
