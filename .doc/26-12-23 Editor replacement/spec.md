# Editor replacement (Milestone 1a)

## 1. Context & Goal

The formatted view turns the Markdown file into CKEditor's own form and writes the whole file back after every edit. That changes places the user never touched, and it loses content: of 16,954 blocks in 390 real documents, 9 % lost meaning or hold something CKEditor cannot keep (`facts.md`).

This feature replaces CKEditor with CodeMirror 6, a text editor under the MIT licence. The text in the editor is the text of the file. The formatting is only drawn over it: signs such as `**` are hidden, and appear where the cursor is ("live preview"). Nothing is converted, so nothing can get lost.

Goal: an edit in the formatted view changes only what the user edited (and the numbers of a numbered list that got a new item), in every document, with both kinds of line ending.

Not in this feature:

- Unsaved changes from outside, two views of one document (1b).
- Backups, drawing images (1c). Until then every image shows as source, also one embedded in the text (`data:`), which is shown today.
- Editing a table in its cells, tables drawn inside lists and quotes, pasting formatted text, opening a link from the view, a "Format document" command. The first four go to the backlog.

## 2. Affected Files

Create:

- `src/editor/preview.js`: draws headings, bold, lists, quotes, code blocks and so on over the text
- `src/editor/tables.js`: draws tables
- `src/editor/commands.js`: what the toolbar, the shortcuts and Enter do to the text
- `src/editor/toolbar.js`: the toolbar
- `src/textChange.ts`: the smallest change between two texts, used by the host and by the page
- `test/support/textChange.test.ts`

Rewrite: `src/editor/editor.js`, `src/editor/shortcuts.js`, `src/editor/styles.css`, `src/markdownEditorInitScript.js`

Modify:

- `src/markdownEditor.ts`: no Prettier, writes only the changed range; its comments no longer name CKEditor, nor do those of `src/pageHtml.ts`
- `src/pageHtml.ts`: a place for the toolbar, no inline script that starts the editor
- `scripts/editorBuild.ts`: checks the installed editor packages instead of `ckeditor5`; `src/textChange.ts` counts as an input of the editor, so a change in it builds the editor again
- `package.json`, `package-lock.json`: in, with exact versions, `@codemirror/state` 6.7.6, `@codemirror/view` 6.44.4, `@codemirror/commands` 6.11.2, `@codemirror/language` 6.13.1, `@codemirror/lang-markdown` 6.5.3, `@lezer/markdown` 1.8.3, `@lezer/highlight` 1.2.5; out: `ckeditor5`, `unified`, `remark-gfm`, `rehype-remark`, `remark-stringify`, `mdast-util-to-markdown`, `hast-util-from-dom`, `unist-util-visit`, `prettier`, the tag `ckeditor`
- `README.md`: the credit as worded in the issue file (Adam Rose's copyright stays, Tóth Zsolt Zsigmond's is added), CodeMirror instead of CKEditor, the limits and the changes
- `CLAUDE.md` (stack, build notes, tests), `NOTES.md`
- `test/browser/editorPage.ts`, `test/probe/`, `test/window/`, and in `test/support/`: `editorTexts.ts` and its check, `records.ts`, `runProbe.ts`, `samples.ts`, `samples.test.ts`, `paths.ts`, `knownFailureReporter.ts`, `pagePolicy.check.ts`, as far as they know CKEditor or the old round trip
- `test/features/File.feature`, `Package.feature`, `RoundTrip.feature`, `View.feature` and their steps; `Privacy.steps.ts`
- `test/records/known-failures.json`; `.doc/rules-overview.md` (generated); `.doc/plans-issues.md`

Delete: `src/editor/lineBreaks.js`, `src/editor/markdownWriter.js`, `test/records/editor-text.json`.

Unchanged: `src/editQueue.ts`, `src/pageSync.ts`, `src/messages.ts`, all samples and `test/samples/roundtrip-baseline.json`.

## 3. Architecture & Data Flow

### Between the page and the host

The messages stay: the page posts its whole text with the number of the edit, and `EditQueue` keeps only the newest one. What changes is how each side applies a text.

- `smallestChange(before, after)` in `textChange.ts` returns `{ from, to, insert }` or nothing. It skips what both texts have in common at the start and at the end. It never cuts between `\r` and `\n` or inside a character of two code units. It knows neither VS Code nor CodeMirror.
- Host: converts the line endings of the posted text to those of the document, as today, and replaces only this range. An equal text changes nothing.
- Page: a received text is applied as small changes, one for each place that differs (`smallestChanges`, compared line by line; user, 2026-12-24, after the QA review), so that a cursor between two changed places keeps its place. It is marked as not the user's own: it is not posted back, and undo does not take it back. An equal text does nothing. As today, a text from before the last edit is ignored, and a page that is loaded again takes over the number of its first text. The flag that swallowed the first keystroke after a save goes away.
- The first text after loading starts a new editor state, so undo cannot go back to an empty view.

### The editor (`src/editor/`)

JavaScript, one file for each job, as today. `editor.js` puts the parts together and sets one function on `window`:

`createMarkdownEditor(parent, onEdit)` → `{ load(text), receive(text), text() }`

The init script handles the messages and uses only these. It does not know CodeMirror, and neither do the tests apart from `editorPage.ts`. Until `load`, nothing can be typed.

### Drawing (`preview.js`, `tables.js`)

- The base is the syntax tree that CodeMirror keeps up to date. `preview.js` draws only the visible part. Tables cover several lines, and CodeMirror accepts such drawings only for the whole document, so they are a part of their own.
- Signs are visible while the cursor or the selection touches their element: the word for bold, italics, struck text, code and links; the line for headings and quotes; the whole block for code fences and tables. Without focus nothing counts as touched, so a file that was just opened is completely drawn.
- While the mouse button is down, the drawing stays as it is; signs appear when it is released. Otherwise the text would move under the mouse, and a click would select letters.
- Bullets show as dots. Checkboxes can be clicked and change only the letter between the brackets. Wrapped lines of a list item start below its text.
- Line wraps are shown where the file has them.
- The line under an underlined heading is hidden like a sign. Backslashes (`\*`), addresses in `<...>` and codes such as `&amp;` show as they are.
- `[text]` without an address and without a definition in the document is plain text. So `[!NOTE]` and `[[wiki links]]` do not look like links.
- Front matter, HTML, footnotes, definitions, images and tables inside lists or quotes show as source, in quieter colours.
- A table is built from text nodes, never as HTML. A click on a cell puts the cursor at that cell in the source. Arrow keys go into the table instead of over it. When the cursor leaves, it is drawn again.
- When a document is loaded, it is parsed completely if that takes at most 100 ms (488 KB took 81 ms in the trial), so that no table shows as source first. In a longer document or on a slow computer, tables further down may appear only while scrolling.
- A drawing that fails leaves its element as source, and the edit goes through. One fixed line is logged, without the error object. This holds for the table field (CodeMirror would drop the user's keystroke), for the other drawings and for CodeMirror's own error handler (`exceptionSink`).
- Colours and fonts come from VS Code's theme variables.

### Toolbar and commands (`toolbar.js`, `commands.js`, `shortcuts.js`)

14 controls: heading, bold, italic, struck, code, bullet list, numbered list, task list, quote, code block, link, image, table, line. Our own small icons, no icon package. A click leaves the focus in the text.

- Formatting buttons put the signs around the selection and take them away if the selection already has them. Spaces at the edges stay outside. A selection over several blocks is formatted block by block. Lines of code, tables, front matter and HTML that the selection only takes in are left alone, and Link, Image, Table, Line and Code block then do nothing (user, 2026-12-24, after the QA review). Enter at the very start of an item puts an empty item above it. Without a selection the pair of signs is inserted with the cursor between them. Inside code they do nothing.
- Block buttons take their sign away again when pressed a second time. Bullet list, numbered list, task list, quote and code block take every paragraph that the selection touches as a whole: in a list the first line gets the sign and the other lines its indent.
- The heading control is a menu, "Paragraph" and six levels. It takes only the cursor's line or the selected lines and joins none. An underlined heading becomes one with `#`, and its underline goes.
- In a table, front matter or HTML the block buttons do nothing.
- Link: `[ab]()` around the selection, or `[]()` without one. The cursor stands between the round brackets, without a selection between the square ones. Pressed on a link, it leaves only the text.
- When a command adds, removes or moves an item of a numbered list, the items after it in the same list are numbered again. This is the only change outside the edited place. A list whose items all have the same number keeps it. Typing in an item changes no number.
- New signs: `-` for bullets, `*` for italics, `---` for a line. A new item takes the sign of its list.
- Image: `![]()` with the cursor between the round brackets; a selection becomes the description. No file is copied.
- Table: a header row, the line below it and one row, with two empty columns: `|  |  |`, `| --- | --- |`, `|  |  |`. The cursor stands in the first cell.
- Table, line and code block get blank lines around them where needed. Without one, `---` would turn the paragraph above into a heading.
- Every key that the editor uses is kept from VS Code (`stopPropagation`), also when there is nothing to undo. All others, such as Ctrl+S and Ctrl+Shift+E, still reach it.
- Shortcuts as today, without Ctrl+U: those of `shortcuts.js`, and CKEditor's own Ctrl+B, Ctrl+I, Ctrl+Shift+X (struck), Ctrl+Enter (tick a task), Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z. From CodeMirror only the keys for moving, selecting and deleting (`standardKeymap`). Ctrl+K is not taken (user, 2026-12-24, after the manual check): VS Code starts several of its shortcuts with it, such as the theme switch. A link is inserted with the toolbar.
- Tab in a list indents by the width of the sign above: two spaces under `- `, three under `1. `. In code it puts a tab in front of each selected line. Shift+Tab takes it back.
- The extras of the Markdown package are off: its Enter and Backspace, turning a pasted address into a link, completing HTML tags. So pasting always inserts plain text. Ctrl+Shift+V still asks the host to paste.

| Place | Enter | Shift+Enter |
| --- | --- | --- |
| Paragraph, heading with `#` | blank line, new paragraph | two spaces and a new line; in a heading one new line |
| Underlined heading | at its end: blank line and new paragraph below the underline | the same |
| Empty line | one new line | one new line |
| List | new item with the sign of the list; in a task list with `[ ]`; in a list with blank lines between its items with a blank line | line break inside the item |
| Empty list item | one level out; on the outermost level the list ends | one new line |
| Quote | new paragraph inside the quote: a line with only `>`, then a new line with `> ` | line break inside the quote |
| Empty line at the end of a quote | the quote ends | one new line |
| Code block, table, front matter, HTML | one new line, with the indent and the `>` of the line above | the same |

Backspace directly behind the sign of an item or a quote removes the sign.

## 4. Edge Cases & Risks

- **Two undo histories:** VS Code and the editor each keep one, and VS Code gets every key that the page does not keep from it. In a trial with CodeMirror's own settings, Ctrl+Z after quick typing left another text in the file than in the view; with the keys kept from VS Code both stayed equal (`spec-review.md`, F1). The first task checks this with Graspmark in the real VS Code, with several letters typed quickly. If it does not hold, stop and report before anything else is built. "Undo" in VS Code's menu works on the document; its result reaches the view only after a save, as every outside change until 1b.
- **Live preview is our own code.** The trial needed about 150 lines, the finished one needs clearly more. Each kind of element has its own function, so that one can be repaired without the others.
- **Unsaved outside changes** are still overwritten by the next edit, as today; known failure until 1b.
- **CRLF:** the page knows only `\n`; the host converts before it compares. Tested with both.
- **Mixed line endings:** VS Code gives a document one kind when it opens it, in the plain-text editor too. So the first save changes the lines of the other kind. Named in the README.
- **Settings that tidy up on save** (`files.trimTrailingWhitespace`) together with automatic saving could take away a space that was just typed. Not tried; part of the manual check.
- **Refused edit:** as today, one message, and the text stays in the view.
- **Half-written Markdown** while typing, such as `**bold`, is simply text until it is complete. Tables and code blocks appear and disappear while they are typed; the text itself is never touched.
- **Height:** a table and its source differ in height, so the text below moves when the cursor enters or leaves.
- **Tab** indents in a list and in code; elsewhere it does nothing, so that it cannot turn a paragraph into a code block.
- **Speed:** the trial needed about 3 ms for a key at 488 KB, without the host. The host compares two whole texts for every edit. Measure it in VS Code; the aim is under 50 ms at 500 KB.
- **Page policy:** unchanged. The trial ran under it.
- **Privacy:** no document text in logs and no requests; the rules of `Privacy` check both. For errors see "Drawing" in section 3.
- **Listeners:** the editor lives as long as its page; no listeners outside it.
- **Lost against today:** pictures embedded in the text until 1c, editing in cells and the table tools, pasted formatting, underline, the link window with its "open" button.
- **Licences:** all 22 installed packages are MIT. Their notices have to go with the package before it is given to anyone (backlog).
- **Way back:** option A in `roast.md`, and CKEditor in the Git history.

## 5. Verification Strategy — Rules & Examples

Example Mapping, approved by the user on 2026-12-23. "s" means `@slow`, it needs VS Code.

| Rule ID | State | Examples (input → expected) | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `File.OnlyEditChanged`: An edit in the formatted view changes only the text the user edited. | New; decided exception: the numbers of a numbered list | list `* a`, `* b`, `* c`, a letter typed at `b` → only that letter is new, LF and CRLF (s); a paragraph of `long-document` → one line differs; front matter followed by text, a letter in the text → front matter as before; a cell of a table → only that cell; a checkbox clicked → only `[ ]` becomes `[x]`; a letter in the middle of a document → VS Code reports a change of one letter, LF and CRLF (s) | none | File |
| `File.UndoRestores`: Undo takes back the user's last step and restores the exact text. | New | "xyz" typed quickly, Ctrl+Z in the real window, saved → original bytes (s); "x" typed, pause, "yz" typed quickly, one Ctrl+Z, saved → only "yz" is gone, in the view and in the file, no error message (s); then Ctrl+Y, saved → "yz" is back in both (s); a list made with the button, undone → original text; a text received after a save → undo takes back only the user's typing | none | File |
| `View.MarksAtCursor`: The signs of a formatting are visible only where the cursor is. | New | `a **b** c`: cursor at `a` → shows "a b c", cursor at `b` → "a **b** c"; the same for italics, code, struck text and a link; `# h`, `> q`: cursor in the line or not; code fences: cursor in the block or not; no focus → no signs; a click on a bold word while the mouse moves one pixel → nothing selected; `> [!NOTE]` and `[[page]]` → not a link | none | View |
| `View.TableDrawn`: A table shows as a table, as source while it is edited, and as a table again afterwards. | New | opened → table; click on a cell → source, cursor in that cell; left by click, by arrow key down and up → table with the new value; undo → source with the old value, cursor in the table; left → table with the old value; a table that cannot be drawn → source, and the typed letter is kept; typed new and left → table; `:--` and `--:` → left and right | none | View |
| `View.ToolbarWorks`: Every button of the toolbar writes its Markdown, and the formatting buttons take it away again. | New | one row for each of the 14 controls, with the results of section 3; bold: `ab` → `**ab**` → `ab`; link: `ab` → `[ab]()` → `ab`; line below `ab` → `ab`, blank line, `---`; bullet list on `a`, `b` in one paragraph → `- a`, `  b`; heading 2 with the cursor in `b` → `a`, `## b`; bullet list inside a table → unchanged; struck over two paragraphs → each on its own; selection `ab␣` → `**ab**␣` | none | View |
| `View.EnterWorks`: Enter and Shift+Enter write what fits the place of the cursor. | New | each row of the table in section 3, for both keys, with "b" typed afterwards: `a` → `a`, blank line, `b`; `> a` → `> a`, `>`, `> b`; `- a` → `- a`, `- b`; `- [x] a` → `- [x] a`, `- [ ] b`; `- a`, `  - ` → `- a`, `- b`; `Title`, `===` → `Title`, `===`, blank line, `b`; `1. a`, `2. b`, `3. c`, Enter behind `a` → `1. a`, `2. b`, `3. b`, `4. c`; `1. a`, `1. c` → `1. a`, `1. b`, `1. c`; code inside `- a` → the new line keeps its indent; Backspace behind `- ` → no sign | none | View |
| `RoundTrip.BytesKept`: A document that went through the formatted view has the same bytes, apart from the user's edit. | New, replaces `RoundTrip.MeaningKept` and `RoundTrip.StyleKept` | each of the 39 samples is the document itself, no placeholder: one letter typed at the end and saved → the sample's bytes and that letter (s); every Markdown file under `.doc/` (more than 20 real documents) goes into the page and comes out unchanged (the page only ever gets `\n`; CRLF is checked with the samples `plain` and `long-document` through the host, s) | none | RoundTrip |
| `File.EditReachesFile` | Changed: no `@defect` any more | first key after a save, without final newline → posted at once | none | File |
| `File.LineBreakKept` | Changed examples | Shift+Enter as today; code block example with the first 7 characters selected: `a\nb··\nc` → "```\na\nb··\nc\n```", Tab → a tab before each of the three lines, Shift+Tab → without them; the two spaces stay | none | File |
| `View.ShortcutsWork` | Changed examples | new lists with `-`; an existing `*` list keeps its sign: Tab on `* one`, `* two` → `* one`, `  * two`; Ctrl+Shift+X and Ctrl+Enter are added; Ctrl+K is left to VS Code; Ctrl+B in the real window → bold, and VS Code's side bar stays (s) | none | View |
| `Package.EditorUpToDate` | Changed wording of one scenario | "another version of an editor package is installed" → the build stops and names `npm ci`; new row: `src/textChange.ts` changed → built | none | Package |
| `View.LogoVisible`, `File.FrontMatterClosed` | Deleted | no logo any more; the front matter example moves to `File.OnlyEditChanged` | none | View, File |

Unit tests: `smallestChange` with equal texts, an insertion, a deletion, a replacement, repeated letters (`aa` → `aaa`), empty texts, CRLF, an emoji that shares its first code unit with another.

The wording of all other rules stays. Their steps change where they relied on CKEditor: the editor's text now includes the final newline, "at the end of the text" means the end of the last line with text, and `View.ShortcutsWork` compares spaces exactly. After this feature the only known failure is the unsaved outside change of `View.OutsideChangeShown`.

Sabotage checks, each must turn a rule red: replacing the whole document on the host; replacing it in the page; not keeping Ctrl+Z from VS Code; not drawing a table again.

### Guided manual check

What the tests cannot show: how it looks and feels. In the test copy of VS Code, with generated files and a copy of one long real document.

1. A document with every kind of element, in a light and in a dark theme → everything is readable, wrapped list items line up, nothing jumps unexpectedly.
2. Correct a word in the table → table, source, table.
3. Write a short text with headings, a list and bold, with toolbar and shortcuts → feels right.
4. `git diff` of the real document after one corrected word → one line.
5. With automatic saving and `files.trimTrailingWhitespace` switched on, type a sentence with pauses → no space is lost. If one is, it is a finding, not a failed feature.

## 6. Diagrams

### The way of an edit

```plantuml
@startuml
title An edit changes only its own place in the file

actor User
participant "Editor\n(CodeMirror)" as editor
participant "Page script" as page
participant "Edit queue" as queue
participant "Host" as host
participant "VS Code document" as doc

User -> editor : types a letter
editor -> editor : changes the text,\ndraws the visible part again
editor -> page : text changed
page -> queue : whole text, number of the edit
note right of queue : keeps only the newest text
queue -> host : write the text
host -> host : line endings of the document,\nsmallest change
host -> doc : replaces only that range
doc -> host : saved
host -> page : text of the document, number
page -> page : equal: does nothing
@enduml
```

### Parts

```plantuml
@startuml
title Who knows what

rectangle "Page" {
  rectangle "Page script\nmessages" as script
  rectangle "Editor\nputs the parts together" as editor
  rectangle "Preview\ndraws over the text" as preview
  rectangle "Tables\ndraw a table" as tables
  rectangle "Toolbar and shortcuts" as toolbar
  rectangle "Commands\nchange the text" as commands
}
rectangle "Host" {
  rectangle "Page sync and edit queue\nunchanged" as sync
  rectangle "Document writer" as writer
}
rectangle "Smallest change\nknows no editor" as change

script --> editor
editor --> preview
editor --> tables
editor --> toolbar
toolbar --> commands
script <--> sync
sync --> writer
writer --> change
editor --> change
@enduml
```

### A table

```plantuml
@startuml
title A table while it is edited

state "Drawn as a table" as drawn
state "Shown as source" as source

[*] --> drawn : file opened
drawn --> source : click on a cell,\narrow key into it,\nundo of a change in it
source --> source : typing
source --> drawn : cursor leaves,\nview loses the focus
@enduml
```
