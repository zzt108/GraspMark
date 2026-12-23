# Facts for the design

Collected on 2026-12-23. "Read" means from code or documentation, not tried.

## Today's editor build (read)

- The committed `ckeditor5-build-markdown/build/ckeditor.js` (1.07 MB, plus a 5.7 MB source map) is CKEditor 35.4.0. The lock file pins 35.1.0, so nobody can rebuild the same file.
- The sub-package imports 28 separate `@ckeditor/*` packages by their `src/` paths and builds with CKEditor's old webpack helpers (`ckeditor5-dev-utils` 27).
- `src/styles.css:1` imports a Google font. It has no effect today, and the page's policy would block it.
- The page uses `MarkdownEditor.create`, `getData`, `setData`, `data.processor.toView`, `data.toModel`, `model.insertContent` and read-only mode (`src/pageHtml.ts`, `src/markdownEditorInitScript.js`).
- The fast tests load the committed build in Chromium (`test/support/builtPage.ts`), so `npm test` needs no build step.
- Ctrl+Shift+Alt+B calls the command `quoteBlock`, but the toolbar's name for it is `blockQuote`. The shortcut probably does nothing.

## CKEditor 49

- Newest release on npm: `ckeditor5` 49.3.2. It is one package with all features.
- Since version 44 a `licenseKey` is required. `'GPL'` is allowed for self-hosted builds under GPL 2 or later, which fits our GPL 3 or later. The editor then shows a "Powered by CKEditor" logo; only a paid licence removes it.
- Version 46 replaced the Markdown converter: `marked` and `turndown` out, `remark` and `rehype` in. Bare web addresses become links when a text is loaded. The results of the samples will change; how is not known before a trial.
- `@ckeditor/ckeditor5-markdown-gfm` 49.3.2 depends on `remark-breaks`, which turns line wraps into line breaks. `hard-wrap` may therefore still fail.

Sources: <https://ckeditor.com/docs/ckeditor5/latest/getting-started/licensing/license-key-and-activation.html>, <https://ckeditor.com/docs/ckeditor5/latest/updating/guides/update-to-44.html>, <https://ckeditor.com/docs/ckeditor5/latest/updating/guides/update-to-46.html>, <https://ckeditor.com/docs/ckeditor5/latest/updating/guides/update-to-49.html>, npm registry.

## Trial of CKEditor 49.3.2 (tried in Chromium on 2026-12-23, throwaway code outside the repository)

Built with esbuild, with today's plugins and code languages, on the real page from `src/pageHtml.ts` with its policy. The old editor gave exactly the texts of `test/records/editor-text.json`, so the comparison is valid. "Unchanged" means after Prettier, with LF.

- It starts under today's policy and asks nothing from the network. The minified file is 2.2-2.3 MB with the styles (old: 1.07 MB).
- The logo appears at the bottom right while the editor has the focus.

### Samples written back unchanged

| Editor | Unchanged of 36 | Difference to the old editor |
| --- | --- | --- |
| 35.4.0 | 6 | |
| 49.3.2, same plugins | 8 | better: `hard-wrap`, `math`, `table-pipe-in-code`; worse: `hard-break` |
| the same with our line-break fix | 9 | nothing worse |
| 49.3.2 with more free features | 14 | also better: `task-list`, `list-start-3`, `mermaid-fence`, `plantuml-fence`, `image`, `link-title`; worse: `hard-break` |

"More free features": `TodoList`, start numbers of lists, more code languages, `GeneralHtmlSupport`, `HtmlComment`.

Tried separately, together with the line-break fix: `TodoList` alone repairs `task-list`; more code languages repair `mermaid-fence` and `plantuml-fence`, and keep the labels of `js-fence` and `json-fence`, where Prettier still reformats the code; `ListProperties` with start numbers repairs `list-start-3`. With all three, 13 of 36 samples come back unchanged and nothing gets worse. `image` and `link-title` need `GeneralHtmlSupport`, which lets any HTML into the editor.

### What gets worse without a fix

- Line breaks: the new editor writes every line break as a plain line wrap. Two spaces at the end of a line are lost, and so is the effect of Shift+Enter. The old editor did the opposite: it turned every wrap into a line break.
- Bare addresses: `https://example.com` becomes `[https://example.com](https://example.com)`, and a bare email address becomes a `mailto:` link. No sample covers it.
- A footnote now adds a "Footnotes" heading with links to the text. The old editor damaged it too, in another way.

The line-break fix was tried: about 20 lines, it marks which breaks are wraps, and both kinds survive, also with Shift+Enter. The Markdown-to-HTML half uses CKEditor's exported plugin chain; putting it into the editor used private fields in the trial. The address fix is not solved: turning the link back into text gave `https\://example.com`.

### Editing block by block

- The editor reports which top-level block changed, and one block can be turned into Markdown alone.
- Blocks keep their identity while typing, on split, merge, undo and redo.
- A block replaced from outside leaves the cursor in another block where it was, and undo then takes back only the user's own typing.
- Every list item is a top-level block of its own in the editor, while a Markdown parser sees one list. Milestone 1 has to match them.
- If the block being edited is itself replaced from outside, a later undo can bring back a piece of the old text ("XY para." appeared as a paragraph of its own). Milestone 1 has to handle it.

## Decision: how the finished editor file is made and kept

Must fit: the page loads one plain script and its styles (`src/pageHtml.ts`), the `.vsix` contains that one file, `npm test` runs in about 7 seconds and loads the file from `ckeditor5-build-markdown/build/ckeditor.js` (`test/support/builtPage.ts`), and the same source must always give the same version.

- The editor's `build/` output is in git and was committed 17 times so far. The source map alone is 5.7 MB.
- `npm run package` is the only build of the slow test run (`test/support/buildPackage.ts`). It runs webpack for the host only.
- The trial's editor bundle was built with esbuild in about 1.4 seconds.
- There is no CI; everything runs on the user's Windows computer.

## Keyboard shortcuts of the old editor (tried in Chromium on 2026-12-23)

- No test covers them. They work: Ctrl+1 to Ctrl+6, Ctrl+Shift+1, Ctrl+B, Ctrl+Q, Ctrl+I, Ctrl+Shift+C, Ctrl+Shift+Alt+C, Ctrl+Shift+B, Ctrl+Shift+N, Tab and Shift+Tab in a list. Tried: Ctrl+1 and Ctrl+6, not 2 to 5.
- Ctrl+Shift+Alt+B (quote) is broken: it asks for a command `quoteBlock` that does not exist, and the page throws an error.
- Underline (Ctrl+U and its button) shows in the view but is never written into the file: Markdown has no sign for it.

## Second trial of the line-break fix, with exported classes only (2026-12-23, Chromium)

- A data processor composed of `HtmlDataProcessor`, `MarkdownGfmMdToHtml` and `MarkdownGfmHtmlToMd` works; no private field is needed. A text that contains a private-use character keeps it, because the marker is chosen to be absent from the text.
- An attribute `wrap` on `softBreak` does not work. CKEditor's `ShiftEnter` removes, at the next change in the same block, every attribute of a soft break that the text after it does not have (`removeStaleSoftBreakAttributes` in `ckeditor5-enter`). After one typed letter every wrap of the paragraph became a hard break. The first trial did not type after loading and missed it.
- A model element of its own, `lineWrap` (`inheritAllFrom: 'softBreak'`, in the view `<br data-wrap="1">`), works. Tried: typing before, after and behind a wrap, Backspace and Delete over it, undo, arrow keys, splitting, bold over a wrap, copy and paste, lists, quotes, text replaced by the host's way (`insertContent`), and turning the paragraph into a code block.
- Not tried: moving the lines of a code block in and out after a paragraph with wraps was turned into one. CKEditor's code for it looks for `softBreak` only.

## Third trial: italics inside a word, with our own writer (2026-12-23, Chromium)

- CKEditor 49 writes `foo*bar*baz` as `fo&#x6F;_&#x62;a&#x72;_&#x62;az`. CKEditor 35 wrote `foo_bar_baz`, which is no longer italic. Bold and struck text are not affected.
- `MarkdownGfmHtmlToMd` has the sign `_` fixed in its code (`ckeditor5-markdown-gfm/dist/index.js:164`).
- A writer of our own from the same packages (`unified` 11.0.5, `remark-gfm` 4.0.1, `rehype-remark` 10.0.1, `remark-stringify` 11.0.0, `hast-util-from-dom` 5.0.1; all already installed by CKEditor) with `emphasis: '*'` keeps it. It also needs no marker character for line breaks: its handler for `<br>` sees `data-wrap`.
- All line-break cases of the second trial gave the right result with it, except that moving code lines was again not tried.
- Prettier keeps `*` inside a word and writes `_` elsewhere.
