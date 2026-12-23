# CKEditor upgrade (Milestone 0c)

## 1. Context & Goal

The formatted view uses CKEditor 35.4.0. Its finished file is in git, but its lock file pins 35.1.0, so nobody can build the same file again. This feature replaces it with CKEditor 49.3.2 (npm package `ckeditor5`, licence key `GPL`), built from source in the main project. A trial showed that version 49 can edit block by block, which Milestone 1 needs (`facts.md`).

Included beyond the upgrade itself:

- Line wraps and hard line breaks both survive (own code; version 49 alone loses hard breaks).
- Task lists, start numbers of numbered lists, and the code labels `plantuml`, `mermaid`, `json` and `js` survive.
- The shortcut for a quote works.

Accepted: the "Powered by CKEditor" logo while the editor has the focus, and a bare web address that becomes `[address](address)`.

Not in this feature: editing block by block, raw source cards, outside changes that are not saved (Milestone 1); titles of images and links (they need `GeneralHtmlSupport`); the underline that is never saved (backlog).

## 2. Affected Files

Create:

- `src/editor/editor.js`: plugins, configuration, the global `MarkdownEditor`
- `src/editor/lineBreaks.js`: the plugin that keeps both kinds of line break
- `src/editor/markdownWriter.js`: writes the view as Markdown
- `src/editor/shortcuts.js`: the keyboard shortcuts
- `src/editor/styles.css`: moved from the old package, without the `@import` of the Google font
- `scripts/buildEditor.ts`: the command that builds the editor
- `scripts/editorBuild.ts`: the build, and the check whether it is up to date
- `test/support/currentEditor.ts`: Vitest global setup of the project `page`
- `test/samples/roundtrip/line-breaks.md`, `test/samples/roundtrip/bare-link.md`, `test/samples/roundtrip/italic-in-word.md`

Modify:

- `package.json`, `package-lock.json`: exact versions of `ckeditor5` 49.3.2, `esbuild`, `unist-util-visit`, `unified`, `remark-gfm`, `rehype-remark`, `remark-stringify`, `mdast-util-to-markdown` and `hast-util-from-dom` as development dependencies; the scripts
- `src/pageHtml.ts`: a `<link>` for the style sheet
- `src/markdownEditor.ts`: paths of the editor files, `localResourceRoots`
- `src/markdownEditorInitScript.js`: only if version 49 needs it
- `.vscodeignore`, `README.md` (the logo, CKEditor's licence, the limits: task lists and the listed code labels now survive), `NOTES.md`, `CLAUDE.md` (layout, build notes, tests)
- `test/support/builtPage.ts`, `test/support/builtPage.check.ts` (compares `href` like `src`), `test/vitest.config.ts`, `test/browser/editorPage.ts`
- `test/features/File.feature`, `Package.feature`, `RoundTrip.feature`, `View.feature` and their steps
- `test/records/known-failures.json`, `test/records/editor-text.json`: recorded again
- `.doc/rules-overview.md` (generated), `.doc/plans-issues.md`

Delete: `ckeditor5-build-markdown/`.

Unchanged: the existing samples and `test/samples/roundtrip-baseline.json`, which describes the original editor.

## 3. Architecture & Data Flow

### Editor source (`src/editor/`)

One file for each job, so that Milestone 1 can replace one without the others. The files are JavaScript, like the page's init script: the root project's TypeScript 4 is not checked against the type declarations of version 49.

- `editor.js` imports from `ckeditor5` and our own files only, lists the plugins of today plus `TodoList`, `ListProperties`, `KeepLineBreaks` and `Shortcuts`, and sets `window.MarkdownEditor`. The page still calls `MarkdownEditor.create(element)`. The toolbar gets a button for task lists. The invalid toolbar entry `imageStyle:full` goes. The CKEditor logo is placed inside the editor, because at its default place there is no room and CKEditor hides it.
- `shortcuts.js` keeps today's keys. The quote shortcut calls `blockQuote`. The debug lines in the console go.

### Line breaks (`lineBreaks.js`)

`KeepLineBreaks` replaces the editor's data processor (the part that turns Markdown into the view and back) with its own. It is composed of `HtmlDataProcessor` and `MarkdownGfmMdToHtml` with an extended plugin chain, both exported by `ckeditor5`, and of our own writer. Tried in Chromium, see the second and the third trial in `facts.md`.

- Reading: a step before `remark-breaks` marks the hard breaks of the source. The breaks that `remark-breaks` adds afterwards are wraps and get the attribute `data-wrap` on their `<br>`.
- In the editor: a wrap is a model element of its own, `lineWrap`. It inherits the rules of `softBreak` and shows as `<br data-wrap>`. A break typed with Shift+Enter is a `softBreak`, so it is a hard break. An attribute on `softBreak` would not do: CKEditor removes it with the next keystroke in the block.
- In a code block, a `lineWrap` is replaced by a `softBreak`, because CKEditor's code for moving lines in and out knows only that element.
- Writing: `markdownWriter.js` gives a `<br>` with `data-wrap` a line end, and any other `<br>` two spaces and a line end.

A hard break written as `\` at the end of a line comes back as two spaces, as today.

### Markdown writer (`markdownWriter.js`)

CKEditor's own writer (`MarkdownGfmHtmlToMd`) always marks italics with `_`. Inside a word that sign does not count as italics, so the writer replaces the letters around it with character codes: `foo*bar*baz` becomes `fo&#x6F;_&#x62;a&#x72;_&#x62;az`. The sign cannot be configured.

Our writer is the same chain of published packages with three differences: italics are marked with `*`, it writes the two kinds of line break, and a level 2 heading of several lines is underlined with exactly `---`. The editor takes front matter for such a heading, and the published writer makes the underline as long as the text. The block was then no longer closed, and Prettier took everything up to the next `---` for front matter and left it unformatted.

Afterwards Prettier turns `*` into `_` wherever that is safe, so other italics look as before. When CKEditor is upgraded, compare this file with CKEditor's writer and set the package versions to the ones it uses.

### Build (`scripts/`)

- `buildEditor(options)` bundles `src/editor/editor.js` with esbuild into `dist/editor.js` and `dist/editor.css`: minified, no source map, licence comments kept. CKEditor's styles come first, ours after them.
- `editorIsCurrent(options)` compares a stamp file with a hash of the inputs: every file in `src/editor/`, both build scripts, `package-lock.json` and `node_modules/.package-lock.json` (what is really installed), read with LF line ends. The stamp is in `dist/`. It is deleted before a build and written last, so a build that was interrupted never counts as current. A missing `editor.js` or `editor.css` counts as out of date too.
- Before building, the installed version of `ckeditor5` is compared with the one in `package.json`. If they differ, the build stops and says to run `npm ci`.
- The folders and the bundling step are parameters, so the rule can be tested in a temporary folder and with a build that fails.

| Command | Editor |
| --- | --- |
| `npm run package` | always built, through `vscode:prepublish` |
| `npm run webpack` | built if missing or out of date |
| `npm run webpack-dev` | not built; run `npm run webpack` once before |
| `npm test` | built if missing or out of date |
| `npm run test:all` | always built, because it makes the package |

`npm test` and `npm run test:all` must not run at the same time, because the package build deletes `dist/`.

esbuild and not the project's webpack: it needs no loaders for the styles and took 1.4 seconds in the trial, and the fast tests may have to wait for it.

### Page

`pageHtml` gets `editorStyleUri` and writes a `<link rel="stylesheet">`. The policy does not change: `style-src` already allows the extension's own files. `localResourceRoots` becomes `src` and `dist`.

## 4. Edge Cases & Risks

- **Look:** our style sheet overrides CKEditor's variables and class names, and they may have changed since version 35. No test sees this; the manual check does.
- **Styles as a file of their own:** if the page may not load it, the toolbar has no layout. `View.Opens` checks the toolbar in the real VS Code.
- **Text after a hard break** such as `- x` or `# x` is escaped, so it does not become a list or a heading (tried).
- **Break inside a table cell** (`<br>`): still breaks the table, as today. Known failure `table-br`.
- **Accepted, as in the old editor:** pasted plain text gets hard breaks, Shift+Enter in a table cell breaks the table, Shift+Enter in a heading splits it.
- **Accepted, no worse than the old editor:** in bold and italic together inside a word (`***a***b`), one letter is still written as a character code, but the formatting stays. Shift+Enter pressed twice becomes two paragraphs after a save.
- **Licence notices** of the bundled libraries: backlog, before the `.vsix` is given to anyone.
- **Footnotes** become plain links and get an extra "Footnotes" heading; accepted until Milestone 1. Known failure, with a new recorded result.
- **Prettier** still reformats JSON and JavaScript code blocks. Known failures until Milestone 1.
- **Unlisted code labels** are still lost until Milestone 1.
- **Privacy:** the new editor must log no document text and ask for nothing on the network. The rules of `Privacy` check both.
- **Known failures** are recorded again only after the difference was reviewed sample by sample. A sample that passes today must not start to fail.
- **Size:** the editor's files grow from about 1.1 MB to about 2.3 MB. The effect on opening a file is not measured.

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Examples (input → expected) | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `File.LineBreakKept` | New | "ab", Shift+Enter, "c" → `ab··⏎c`; a wrap and a hard break in one block, then a letter typed into the same block → both breaks as before; once in a paragraph, a list item and a quote (`··` = two spaces); a paragraph with a wrap and a hard break turned into a code block → Tab and Shift+Tab move its lines in and out | none | `File.feature` |
| `File.FrontMatterClosed` | New | front matter with two keys, text, a line `---`, text; a letter typed at the end → the block still ends with `---` | none | `File.feature` |
| `RoundTrip.MeaningKept` | Changed | sample `line-breaks`: a wrap and a hard break in a paragraph, a list item and a quote → same bytes; sample `italic-in-word`: italics at the start, in the middle and at the end of a word, with and without accented letters → same bytes | none | `RoundTrip.feature` |
| `RoundTrip.StyleKept` | Changed | sample `bare-link` → same bytes; known failure `[address](address)` | none | `RoundTrip.feature` |
| `View.ShortcutsWork` | New | table below | none | `View.feature` |
| `View.LogoVisible` | New | cursor in the text → logo visible; 100 paragraphs, end reached by scrolling, typing or Enter → logo below the last line | none | `View.feature` |
| `Package.EditorUpToDate` | New | table below | none | `Package.feature` |

Descriptions:

- `File.LineBreakKept`: A line break that the user typed and a line wrap in the file stay what they are.
- `File.FrontMatterClosed`: A front matter block stays closed when the formatted view writes the document.
- `View.LogoVisible`: CKEditor's logo, which its free licence key asks for, is visible while the user writes and does not cover the end of the document.
- `View.ShortcutsWork`: Each keyboard shortcut of the formatted view does what it is for.
- `Package.EditorUpToDate`: The editor file is built from its source whenever it is missing or out of date.

`View.ShortcutsWork`, with the text "ab" unless the example says otherwise. For bold, italic and inline code "ab" is selected first.

| Key | Text in the editor afterwards |
| --- | --- |
| Ctrl+1 to Ctrl+6 | heading of level 1 to 6 |
| Ctrl+Shift+1 on a heading | plain paragraph |
| Ctrl+B, Ctrl+Q | bold |
| Ctrl+I | italic |
| Ctrl+Shift+C | inline code |
| Ctrl+Shift+Alt+C | code block |
| Ctrl+Shift+Alt+B | quote |
| Ctrl+Shift+B, Ctrl+Shift+N | bulleted list, numbered list |
| Tab, Shift+Tab on the second list item | item moves in, item moves out |
| Ctrl+Shift+V | unchanged; the page posts `plainPaste` |

These examples are written first and run against the old editor. There only the quote may fail.

`Package.EditorUpToDate`:

| State before | Built? |
| --- | --- |
| no editor file | yes |
| a source file changed | yes |
| `package-lock.json` changed | yes |
| `node_modules/.package-lock.json` changed | yes |
| the last build was interrupted | yes |
| nothing changed | no |
| installed CKEditor is not the version in `package.json` | no, error that names `npm ci` |

Other checks:

- `Package.OnlyNeededFiles`: `dist/editor.js` and `dist/editor.css` replace the old editor file.
- All rules of 0a and 0b still pass. Expected to pass now: `task-list`, `list-start-3`, `mermaid-fence`, `plantuml-fence`, `hard-wrap`, `math`, `table-pipe-in-code`. With today's 36 samples, 13 come back unchanged (trial).
- `npm run test:all`, `npm run lint` and the type check are green.
- No request to `fonts.googleapis.com` is left in the source.

**Manual check: yes, short.** It proves what no test sees: that the view looks right in a dark and in a light theme. Test data: a generated document with a heading, text, a quote, a task list, a table, code and a link. Expected: toolbar, menus, checkboxes, code labels and the logo are readable, nothing overlaps, and long documents scroll.

## 6. Diagrams

### From the source to the page

```plantuml
@startuml
folder "src/editor" as source {
  [editor.js]
  [lineBreaks.js]
  [markdownWriter.js]
  [shortcuts.js]
  [styles.css]
}
[ckeditor5 49.3.2] as cke
[scripts/buildEditor.ts] as build
folder "dist (not in git)" as dist {
  [editor.js + editor.css] as finished
}
[Page of the formatted view] as page
[Fast tests in Chromium] as tests
[Installable .vsix] as vsix
source --> build
cke --> build
build --> finished
finished --> page
finished --> tests
finished --> vsix
@enduml
```

### Line breaks, from the file and back

```plantuml
@startuml
participant "Markdown text" as md
participant "KeepLineBreaks" as keep
participant "Editor" as editor
md -> keep : text with wraps and hard breaks
keep -> editor : wrap: lineWrap\nhard break: softBreak
note over editor : Shift+Enter adds a softBreak
editor -> keep : lineWrap: br with data-wrap\nsoftBreak: plain br
keep -> md : with data-wrap: line end\nwithout: two spaces and line end
@enduml
```
