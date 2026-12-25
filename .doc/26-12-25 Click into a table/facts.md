# Facts: a click into a drawn table

## Requirement

The cursor lands at the letter that was clicked, and dragging selects from there (backlog, 2026-12-25).

## Decisions that stay

- 2026-12-23, user: a table is edited as Markdown source and shows as a table again after the edit. Editing in the cells is in the backlog.
- Rule `View.TableDrawn`: "A table shows as a table, as source while it is edited, and as a table again afterwards." One example: a click on a cell shows the source with the cursor in that cell.
- While the mouse button is down, no drawing changes: the text would move under the mouse, and a click would select letters (`src/editor/mouse.js:1-4`, `mouseHeld`).

## Today's code

- `src/editor/tables.js:110-113`: the press on a cell is stopped (`preventDefault`), and `editAt` puts the cursor at `content.cursor`, one place for each cell: behind its text (`:158`). The place of the mouse is not used.
- `src/editor/tables.js:81-84`: `editAt` shows the source on the press, not on the release.
- `src/editor/tables.js:132-134`: `ignoreEvent` returns true, so CodeMirror sees no mouse event of the table and starts no selection.
- `src/editor/tables.js:47-75`: `write` builds a cell from text nodes. The signs of bold, code and links are left out, and `\|` shows as `|`. The place of each text node in the source is known there but not kept.
- `src/editor/tables.js:191-208`: the drawing covers the whole document and stays as it is while `mouseHeld` is true.
- CodeMirror 6.44.4 has a hook for this: `EditorView.mouseSelectionStyle` turns a mouse event into a selection. CodeMirror itself does the dragging and the scrolling at the edge.

## Measured in Chromium, 2026-12-25

Today (`dist/editor.js`):

| Action | Result |
| --- | --- |
| Click inside "quick" of `the quick **brown** fox jumps` | cursor behind "jumps" |
| Click on the second letter of "alpha" | cursor behind "alpha" |
| Drag from "quick" to "jumps" in one cell | nothing is selected |
| Drag from the paragraph above into a cell | the selection ends in front of the table |
| Double click on `value12x`, row 13 of 25 | `value13x` is selected, the row below; with long cells another word, "then" |

The double click goes wrong because the first click already shows the source, whose lines lie elsewhere. The clicked line moves by 3 to 38 pixels in the tries, and by 74 pixels (about 3 lines) in the last row of a table with 25 short rows.

A throwaway trial, not in the repository: the hook of CodeMirror, the kept places of the text nodes, and the source shown on the release.

- All four clicks land at the letter. The drag in the cell selects `quick **brown** fox jump`. The drag from above goes on into the cell.
- Second trial, the same day: the selection is coloured with `CSS.highlights` while dragging. The page scrolls on the release: the clicked line moves by 1 pixel instead of up to 74. The double click selects `value12x`, also with long cells.
- Not measured: the trial inside VS Code; the colours of a drag that comes from the text above.

## Limits

- Tables inside lists and quotes show as source; nothing changes there.
- The change is in the page only. No host code is needed.
- Never write document text to a log.
