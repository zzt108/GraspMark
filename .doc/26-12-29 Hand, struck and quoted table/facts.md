# Facts

Read in the code and tried with the Markdown parser of the editor in Node on 2026-12-29. Nothing was tried in the view yet.

- **Hand:** `[data-address]` is on every link that can be opened, in the text and in drawn tables. No style gives it a pointer. `src/editor/linkMouse.js` checks the keys only at `mousedown`.
- **Struck:** `~~~~` at the start of a line is a `FencedCode` up to the end of the document. `~~ ~~` is a plain paragraph, also in a quote, in a list item and in front of a word (`~~ ~~word`). `~~a~~` is struck text. `~a~` is not struck in this parser, so single signs are no way out.
- **Bold in an empty line:** `****` is read as a horizontal line. It changes no other line.
- **Quote:** inside a quote the `QuoteMark` nodes from the second line on are children of the element that spans the lines. This holds for `Table`, `HTMLBlock`, `CommentBlock`, `HTMLTag`, `LinkReference` and `Image`. `quiet` in `src/editor/preview.js` returns `false`, so their children are not drawn.
- **Quote signs today:** a `>` shows only in the line with the cursor (`quoteMark`, `lineTouched`).
