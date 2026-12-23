# Facts for the design

The feature is Milestone 1a: an edit changes only what the user touched, no lost first keystroke. Decided on 2026-12-23 after the third trial: CodeMirror 6 replaces CKEditor. Changes from outside (1b), backups and web images (1c) follow, and the design must leave room for them.

Collected on 2026-12-23. "Read" means from code or documents, "measured" means run.

## What is asked for

From `.doc/project-starting-spec.md`:

- "Editing one paragraph changes only that paragraph in `git diff`"
- "All 25 samples, plus at least 20 real documents, open and close unchanged"
- "With a file open in the formatted view, an outside edit appears within one second, and typing afterwards keeps both changes"
- "The first keystroke after a save reaches the file"
- "The same tests pass with Windows line endings"
- "No outside change is ever overwritten without the user seeing both versions."
- "Prettier runs only from an explicit 'Format document' command."
- "A backup is saved before the extension first writes to a file each day. The last 20 per file are kept, and a command restores them."
- Blocks that cannot be reproduced are raw source cards: editable as text, never converted.
- Decision point at the end: keep CKEditor or replace it.

Later milestones build on the formatted view: PlantUML diagrams inside it (2), comments beside passages in it (5, optional).

Backlog notes: separate exact, style-only change and loss of meaning, only the last needs a raw card. Say how blocks keep their identity through split, merge, paste and undo. Pass link definitions to the blocks that use them.

## Limits

- GPLv3; no paid CKEditor features. The page's policy allows no network and no inline script.
- Two formatted views and a plain-text editor can show the same document.
- The rules in `test/features/` do not mention CKEditor; `test/browser/editorPage.ts`, the records and more test files depend on it; the list is in `spec-review.md` (F7).
- CKEditor 49.3.2 was put in on 2026-12-23 (Milestone 0c), with our own writer and line-break plugin.

## Today's code (read)

- Every edit posts the whole text: `post({ type: 'webviewChanged', text: editor.getData(), edit: ++editCount })` (`src/markdownEditorInitScript.js`).
- The host runs Prettier over it and replaces the whole document (`src/markdownEditor.ts`, `updateTextDocument`).
- `src/editQueue.ts` carries out one change after the other. Only the newest text waits, because every text is the whole document.
- The view gets the document's text only after a save, and after a save of any file (`onDidSaveTextDocument(() => sync.documentSaved())`). Changes that are not saved never reach it; the next keystroke then overwrites them.
- A text from the host replaces the whole content (`insertContent` over the root), then the cursor is put back by position.
- `suppressNextDataChangeEvent` is set for every received text. If the text already matches, nothing changes, the flag stays set and swallows the next keystroke.

## CKEditor block by block (measured in Milestone 0c, `../26-12-23 CKEditor upgrade/facts.md`)

- It reports which top-level block changed, and one block can be turned into Markdown alone.
- Blocks keep their identity while typing, on split, merge, undo and redo.
- Replacing a block from outside leaves the cursor in another block where it was, and undo takes back only the user's own typing.
- Every list item is a top-level block in the editor, while a Markdown parser sees one list.
- If the block being edited is itself replaced from outside, a later undo can bring back a piece of the old text.

## How much the editor keeps (measured in Chromium on 2026-12-23, throwaway script outside the repository)

Every top-level block of a document was given to today's editor alone and written back, without Prettier. The comparison uses the tree of `remark-parse` with `remark-gfm`. Front matter, HTML, and blocks with reference links, footnotes or definitions were counted as raw without trying them.

| | Samples | Real documents |
| --- | --- | --- |
| Documents | 39 | 390 (`.doc/` of this project and the AiPrompts folder) |
| Blocks | 79 | 16,954 |
| Exactly the same | 43 | 11,721 (69 %) |
| Only the way of writing differs | 15 | 3,638 (21 %) |
| Meaning lost, needs a raw card | 21 | 1,595 (9 %) |

- Of the 1,595 raw blocks, 751 are code blocks. Seen in the samples: a label that is not in the editor's list, or text after the label, is lost. Not looked at one by one in the real documents.
- The other 844 (5 %): lists 232, reference links and footnotes 227, tables 122 (in the samples: the alignment), front matter 96, paragraphs 76, HTML blocks 41, HTML inside other blocks 33, quotes 15, headings 2.
- 279 of 390 documents have at least one raw block; the median document has 5 % of them.
- About 530 of the "only the way of writing" blocks get extra backslashes. The tree is the same, but tools that know `[[wiki links]]` or `> [!NOTE]` no longer see them (samples `wikilink`, `alert-note`).
- Limits: the documents come from one author, mostly written with AI. Dropping blank lines between list items counts here as a way of writing.

## Second trial: identity, speed, lists (measured in Chromium on 2026-12-23, throwaway script outside the repository)

Identity was followed by the editor's own element object (a `WeakMap` in the page), not by an attribute.

- Delete, merge with Backspace, split with Enter, paragraph to heading, to list or to code block, Enter in a list: every untouched block and the first half of a split keep their object; the second half and a new list item are new objects.
- A quote around a paragraph, and a paragraph that is cut and pasted, are new objects.
- After undo every original object is back in its place, in all nine cases, also after deleting a block.

| Text | Blocks | Load | Write everything (today, every keystroke) | Write one top-level element | Convert and write back every block once |
| --- | --- | --- | --- | --- | --- |
| largest real document, 86 KB | 226 | 0.23 s | 0.08 s | 0.4 ms | 0.25 s |
| 98 KB, joined | 595 | 0.34 s | 0.13 s | 0.2 ms | 0.5 s |
| 488 KB, joined | 2,961 | 1.5 s | 0.7 s | 0.1 ms | 2.5 s |

One block can be converted and written without touching the open document (`processor.toView`, `data.toModel`, `data.stringify`).

What the editor makes of a list when it has to write it (892 of the 1,784 different lists): 75 exact, 496 differ only in the bullet sign (`*` instead of `-`), 28 only in blank lines, 293 (33 %) in more. In those last two groups about half of the lines change.

## Third trial: CodeMirror 6 instead of CKEditor (Chromium, 2026-12-23, throwaway code outside the repository)

About 150 lines of own code draw the formatting over the Markdown text. Packages: `@codemirror/state` 6.7.6, `view` 6.44.4, `commands` 6.11.2, `language` 6.13.1, `lang-markdown` 6.5.3, `@lezer/markdown` 1.8.3, `@lezer/highlight` 1.2.5. All 22 installed packages are MIT. The minified file is 508 KB (CKEditor: 2.2-2.3 MB).

- 432 files (samples, `.doc/`, AiPrompts) open unchanged, and one inserted letter changes nothing else. Texts were given with `\n`, as the host does today; 300 of the files have CRLF.
- Table: drawn; a click on a cell shows the source with the cursor in that cell; after leaving it by click or arrow key the table is drawn again; undo restores the bytes; a newly typed table is drawn after leaving it.
- Arrow keys pass through the long sample line by line in both directions. Accented letters and one input-method composition arrive correctly. A checkbox can be clicked.
- An outside change keeps the cursor, and undo takes back only the user's own typing.
- It runs under the policy of today's page without a violation.

| Text | Load | One key: median / 95 % |
| --- | --- | --- |
| largest real document, 86 KB | 28 ms | 1.0 / 1.8 ms |
| 98 KB | 32 ms | 1.5 / 3.0 ms |
| 488 KB | 31 ms | 2.8 / 4.0 ms |

Parsing the rest of the document after loading took 14, 23 and 81 ms.

Slowest of three places in the document (top, middle, end); script and layout, without painting and without the host.

Seen on the pictures, to be solved: wrapped lines of a list item start at the margin; line wraps of the file show as line ends; `[!WARNING]` looks like a link; the fences of code blocks are visible.

Not tried: inside VS Code, tables inside lists or quotes, very wide tables, images, a toolbar, pasting formatted text, moving the mouse selection over a table.
