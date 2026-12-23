# Design options for block editing

Method: five sketches, the user picked three, one critic each, one check of the fix (2026-12-23). "The trial" is the second trial in `facts.md`.

| Sketch | Axis | Result |
| --- | --- | --- |
| A. The view remembers the source of every block | identity is kept in the page | survives, fixed; first recommended |
| B. Comparison afterwards | identity is computed | dropped; its text comparison is now part of A |
| C. One small editor per block | how much one editor holds | not picked: no selection over several blocks |
| D. An editor on the Markdown text itself | no conversion | survives with open flaws; **chosen** after a trial |
| E. Read-only formatted view | no editing in the view | not picked: gives up formatted editing |

Decision, 2026-12-23, user: D. The trial (third trial in `facts.md`) showed that drawing the formatting over the text works, also for tables, and that nothing else in the file changes. A stays here as the way back.

## A. The view remembers the source of every block

Axis: identity is kept, in the page.

1. The host sends the document's text and version number. The page parses it with `remark-parse` (already in the bundle) into top-level blocks with exact start and end positions.
2. Each block is converted for CKEditor on its own. The page writes it back at once and compares: same meaning → an editable block; meaning lost, or front matter, HTML, footnotes, definitions, reference links → a raw source card, a box with the Markdown text, editable as text and never converted.
3. Each top-level element of the editor carries the ID of its source block. A Markdown list is one block, although the editor holds one element per list item: all its items carry the same ID.
4. The user types. The editor's change report names the changed elements. Only their blocks are written as Markdown. The page posts `{ version, changes: [{ start, end, text }] }`. The host checks the version, replaces only these characters and answers with the new version. Prettier no longer runs.
5. Split: both halves carry the ID; the first keeps it, the second becomes new. Merge: the replaced range covers both sources. Paste: an element with no ID, or with an ID already in use, is new. New blocks are separated by one blank line. The space between untouched blocks is never touched.
6. Undo: if a block's Markdown equals what the editor wrote for it at loading, its original source goes back into the file, so undo restores the exact bytes.
7. Way of writing: an edited block is rewritten as a whole in the writer's style, with the sign for bullets and italics taken from the block's source. Its neighbours stay as they are.
8. Room for later: an outside change replaces only the blocks whose source changed; PlantUML is a kind of raw card with a picture.

### Findings of the critic

- Fatal, holds: every save replaces the whole content, because `getData()` nearly always differs from a text whose bytes are kept. Fixed (5).
- Fatal, holds: offsets are wrong in CRLF documents. Fixed: no offsets (1, 4).
- Fatal, holds: `editQueue.ts` keeps only the newest message, partial changes would be lost. Fixed: the whole text is posted (1).
- Fatal as written: another view or editor changes the version. Without versions nothing is rejected; unsaved outside changes stay as today until 1b (9).
- Serious, holds: deleted and moved blocks, list groups, blocks that fuse, reference links. Fixed (2, 3, 6, 8) and the corrections below.
- Serious, disproved by the trial: identity is lost when a paragraph becomes a heading, list or code block. Only a quote makes a new object, and it is written new anyway.

### Fix after the critic round

1. **The page posts the whole text, put together from pieces.** At loading the page keeps an ordered list of pieces: source text of the block, the gap after it (blank lines), and what the editor writes for it ("written form"). Identity is the editor's element object in a `WeakMap`, no attribute.
2. After an edit the page goes through the editor's top-level elements in their order. Elements of the same Markdown list form one group. An untouched group gives its source; a group whose elements changed, or that has a new element, is written by the editor. So order, deletion and moving follow from the editor itself; there are no offsets. A gap is kept while the same two blocks are still neighbours, otherwise it is one blank line. The end of the file is kept.
3. A written group whose text equals a known written form gets that block's source back: undo, and cut and paste, restore the original bytes.
4. **The host compares the posted text with the document** and applies only the lines that differ. Line endings are converted before, as today. `EditQueue` stays as it is, because every message is still the whole text. Prettier no longer runs.
5. **The page compares a received text with the last text it put together or received**, not with `getData()`. Equal → it does nothing, so a save touches neither cursor nor undo, and no flag waits to swallow a keystroke. Different → everything is loaded again, as today; replacing only the changed blocks comes with 1b.
6. Raw cards are leaf elements in the editor, with their source as text. When a card is left after an edit, or when a written block and its neighbours, parsed together, do not give the same blocks, the affected pieces are read again from their text.
7. Lists: one edited item rewrites the whole list, with the bullet sign of its source. A list with a part that would be lost is a raw card as a whole.
8. Reference links: the document's definitions are added when a block is converted, so such a block is editable; if it is edited, its reference link becomes a normal link. Footnotes stay raw cards.
9. Not in 1a, as today: unsaved changes from another view or editor can be overwritten by the next edit in this view. The posted text and the text it was based on are the input that 1b needs to combine both.

### Check of the fix, and corrections

- Fatal, holds: deleting or moving a list item leaves the other items untouched, so the old list would go back into the file. Corrected: a group counts as untouched only if it holds exactly its original elements, in the original order, one after the other, and none of them changed.
- Serious, holds: reading pieces again during editing (6) disturbs cursor and undo. Corrected: nothing is read again while the view is open. A raw card stays a card until the next loading. Two lists that would fuse get different bullet signs.
- Minor, corrected: a written form restores a source only if that block is missing from the document at that moment. Blank lines at the start of the file are a piece too.
- Minor, stays: a program that changes the text during a save makes the view load everything again, as today; 1b.
- Dropped: mixed line endings. VS Code itself makes them uniform when it opens a file (known behaviour, not tried).

The corrections were not sent to a further critic.

### Flaws left

- An edited list is written new as a whole; in 33 % of the lists more changes than bullet signs and blank lines. Open decision: pieces for each top-level list item.
- An unclosed code fence typed into a raw card changes how the text after it is read, as in every Markdown editor. The view shows it only after the next loading.
- Wiki links and `> [!NOTE]` get backslashes when their own block is edited, unless the writer is changed.

## B. Comparison afterwards

Axis: identity is not kept but computed.

1. At loading the page parses the source into top-level blocks and writes the whole editor content back once. This gives pairs: source block and the editor's version of it ("before" list). Blocks that would lose meaning are raw source cards here too, written back word for word, so that the lists have the same length.
2. The user types. As today, the page writes the whole document as Markdown and posts it. No IDs, no change report from the editor.
3. A comparison without VS Code and CKEditor splits the new text into blocks and aligns it with the "before" list (longest common subsequence, like `diff`).
4. Blocks found in both lists get their original source bytes. Only the others are replaced in the document, as minimal text edits. Prettier no longer runs.
5. Split, merge, paste, move and undo need no rules of their own: whatever the new text is, it is compared with the "before" list. Undo gives the original bytes back, because the block matches again.
6. Two identical blocks are ambiguous; the alignment then prefers the neighbours' order. A wrong choice matters only if their sources differ (`* a` and `- a`).
7. After each write the "before" list is updated with the new pairs.
8. Speed: the whole document is written at every keystroke, as today; a pause of about 300 ms after the last key can collect the keys.
9. Room for later: an outside change is a comparison of three texts (before, file, editor), block by block.

### Findings of the critic, and why it was dropped

- Fatal, fixable: updating the "before" list loses the original bytes; the 300 ms pause loses keys at a save; the comparison with `getData()` at every save, as in A.
- Serious, not fixable inside the idea: the whole document is written at once, and the writer lets neighbouring lists influence each other, so untouched blocks look changed. Pairing needs equal numbers of blocks on both sides. The way out is to write every block alone and to know which one it is, and that is A.
- Serious: the whole document is still written at every keystroke (0.7 s at 488 KB).

## D. An editor that works on the Markdown text itself

Axis: no conversion at all; the text in the editor is the text of the file.

1. CKEditor is replaced with CodeMirror 6 (MIT licence) in the same webview. Its document is the Markdown text itself, so opening and closing cannot change anything, and every edit is an exact text change (position, old length, new text) that the host applies one to one.
2. Formatting is only drawn over the text ("live preview", as in Obsidian): headings are large, `**` and link addresses are hidden, and appear when the cursor enters that element. Code blocks, quotes, lists with bullets and checkboxes are drawn in place.
3. Tables, images and later PlantUML diagrams are drawn as pictures or widgets in place of their source; a click on them shows the Markdown source to edit. Cells are not edited in the drawn table.
4. No raw cards: footnotes, front matter, HTML, wiki links and maths stay visible as slightly styled source text.
5. The toolbar and the shortcuts are written new: bold puts `**` around the selection, heading puts `#` in front, and so on. Drawing the preview is our own code or an open-source package with a fitting licence.
6. Dropped: `src/editor/` (editor setup, Markdown writer, line breaks, shortcuts), the CKEditor package and its logo, Prettier at every edit. `test/browser/editorPage.ts` and the records are rewritten; the rules stay.
7. Room for later: an outside change is a text change too, which CodeMirror applies while keeping cursor and undo; comments attach to exact text positions.
8. The decision "keep or replace CKEditor", planned for the end of 1b, is made now.

### Findings of the critic

- Fatal as written, fixable like A: position edits need the same text on both sides. If the page posts the whole text and the host applies only the lines that differ, versions, CRLF and the queue are no problem. This fix was not sent to a critic of its own.
- Serious, stays: editing tables in cells, adding rows and columns, and pasting formatted text from Office are lost or have to be built.
- Serious, stays: editor, toolbar, shortcuts, preview, tables and the test adapter are all new inside one milestone. The work of Milestone 0c is thrown away.
- Serious, stays: the live-preview packages the critic found are young or need React ([Silkdown](https://github.com/magarcia/silkdown), [Atomic Editor](https://github.com/kenforthewin/atomic-editor)).
- Serious, stays: tables and diagrams drawn in place of several lines cannot use the cheap way of drawing only what is visible ([CodeMirror documentation](https://codemirror.net/examples/decoration/)).
- Two undo histories: thought to be true today as well. Corrected by the spec review (F1): CKEditor keeps its keys from VS Code, CodeMirror does so only when told to.
- Minor: `View.LogoVisible` falls away; images need a change of the page's policy.
