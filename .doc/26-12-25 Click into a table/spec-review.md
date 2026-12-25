# Spec review: a click into a drawn table (Phase 1b, 2026-12-25)

## Summary and verdict

**Needs changes.** The design holds: CodeMirror's hook, the kept places of the text nodes and the source on the
release work. Two things fail in ordinary use and need a change in `spec.md` before Phase 2: dragging past the side
of a table (S1) and the scroll on the release in larger tables (S2). The rest are gaps to close in the text.

The measurements below ran in Chromium with the throwaway trial and with small variants of it
(the scratch folder). The trial is not the implementation; where a result depends on how it was written, the
finding says so.

| Finding | Severity | Topic |
| --- | --- | --- |
| S1 | high | A drag past the side of a table selects up to the start or end of the whole table |
| S2 | high | The scroll on the release misses in larger tables, the line can leave the window |
| S3 | medium | Ctrl+click in a cell puts the cursor at the end of the table |
| S4 | medium | Right click in a cell: a paste from the menu goes to the old cursor |
| S5 | medium | A letter typed while the button is down lands behind the table |
| S6 | medium | The kept place of a double click can be a stale one |
| S7 | medium | `docs/user-guide.md` is not in the affected files |
| S8 | medium | Example 9 does not turn red without the kept place |
| S9 | low | A missing cell of a short row is not specified |
| S10 | low | Which line stays under the mouse after a drag |
| S11 | low | When a second press becomes a drag |
| S12 | low | Text outside tables must keep the side of the cursor |
| S13 | low | Small inaccuracies in §3 and §4 |

## Findings

### S1, high: a drag past the side of a table

`spec.md:43`: "A drag that ends there goes to the nearer end of the table."

A table is usually narrower than the window, so dragging to the end of a cell's text easily ends beside the table.
CodeMirror knows only the two ends of a block drawing there.

Input: rows `alpha | the quick fox`, `beta`, `gamma`; press on the `q` of `quick`, move right to x=500 at the same
height, release. Selected: `| Name | What |\n| --- | --- |\n| alpha | the `, that is, everything **before** the
word, not `quick fox`. The same from `alpha` to the right. From `beta` to the left it happened to select `be`; from a
row in the lower half it would go to the end of the table.

A line of text behaves differently: a drag past its right end stops at the end of that line.

### S2, high: the scroll on the release

`spec.md:35` says the page scrolls by the distance between the line and the mouse. The trial does that once, with
`coordsAtPos` after the release. CodeMirror renders only the lines near the window and estimates the height of the
others, so this is wrong when the source is much taller or lower than the drawn table.

Table between 30 paragraphs on each side (room to scroll), window 700×600, click on `value<row>x`:

| Cells | Rows, clicked row | Line moved |
| --- | --- | --- |
| short | 60/50, 200/150, 500/400 | 0 to 1 px |
| short | 2000/1500 | 32 px |
| long, wrapping | 60/50 | 9 px |
| long, wrapping | 200/150 | 404 px, out of the window |
| links with long addresses | 60/50 | 173 px |
| links with long addresses | 200/150 | 485 px, out of the window |
| links with long addresses | 500/400 | 1499 px, out of the window |

The same cases with CodeMirror's own `EditorView.scrollIntoView(pos, { y: 'start', yMargin })`, where `yMargin` is
the height of the mouse in the editor minus half a line: 3 to 5 px in every case, a constant offset of my rough
margin, all lines in view. CodeMirror renders and measures until the place is right.

The "at most 2 pixels" of example 8 must be checked on a table that shows the difference, or the simple approach
passes it.

### S3, medium: Ctrl+click in a cell

`spec.md:32` leaves Ctrl to CodeMirror, and §2 removes the cells' own `mousedown` (`tables.js:110-113`), which today
takes every click. CodeMirror then sees a point in a block drawing.

Input: Ctrl+click on `second` in the row `beta`. Today: cursor at the end of that cell. Trial: the typed letter lands
at `| gamma | third row |¤`, the end of the table. In a text line Ctrl+click is a plain click here, because the editor
does not allow several selections (`editor.js:46-61`), so there is nothing to leave to CodeMirror.

### S4, medium: the right button

`spec.md:42` says the menu opens "as in the text". In the text the right press also moves the cursor to the clicked
place. In a drawn table that CodeMirror does not get, the cursor stays where it was.

Input, with only the left press let through: cursor in `Intro`, right click on `quick` in a cell, paste. The table
stays drawn and the result is `InPASTEDtro text`. Today the source opens and the paste lands in the cell. "Cut" in the
menu would likewise act on an old selection elsewhere. (The paste was a `paste` event sent by the script; the native
menu was not driven.)

### S5, medium: typing while the button is down

Today the source shows on the press, and `tables.js:77-80` explains why the focus is set at once: a key pressed
earlier would be typed behind the table. In the new design the table stays drawn for as long as the button is down,
and the cursor is inside a replaced range, where the browser has no place for it.

Input: press on `second`, type `¤` before the release. Result: `¤` on a new line behind the table. A key typed right
after the release landed correctly. Commands on keys (Backspace, Enter, paste) use the editor's selection and were not
affected by this reading of the code; typed letters go through the browser.

### S6, medium: the lifetime of the kept place

`spec.md:33`: "When the first press was in a drawn table, the later ones use its kept place". `event.detail` counts
the browser's clicks, also those that the new part never saw. `spec.md:32` answers only when the document has a drawn
table.

Input, from reading (the trial answers in every document, so it cannot show this): one table. The user clicks into
it (place kept), so it shows as source. They then double click a word in a paragraph. First press: no drawn table, so
CodeMirror takes it and nothing is kept. Release: the table is drawn again. Second press: there is a drawn table,
`detail` is 2, and the kept place is still the one in the table: a word far away is selected.

The same after a first press that the new part refuses (Ctrl). Also, a change from outside between the two clicks
leaves the kept place stale, possibly past the end of the document, where a dispatch throws.

### S7, medium: the user guide

`docs/user-guide.md:112` ("Click into it, and it shows as Markdown source") and `:116` ("Known problem: a click puts
the cursor at the end of the cell, not where you clicked") become wrong. The file is not in §2.

The other users of `clickCell` (`File.steps.ts:562`, the rule `File` for one changed cell; `View.steps.ts:371`) are
covered by changing `clickCell` itself. Once the page scrolls on the release, the helper should return only after the
scroll, because the next step measures positions (`A click that leaves a table selects nothing`).

### S8, medium: example 9 and its sabotage

`spec.md:73` demands that "no kept place for the double click" turns the rule red. With the scroll in place the line
stays under the mouse, and a "long table" is not enough: without the kept place the double click still selected the
right word in all four tries (`value12x` twice, `end12x`, `row12x`, 25 rows).

It did turn wrong for a word behind a link with a long address in the same row (the letter moves 289 px sideways;
selected `example` instead of `zzz`), and for a table at the start of the document (`value14x` instead of
`value12x`).

### S9, low: a missing cell

`tables.js:105-108` draws a `td` without content for a row with fewer cells than the header, and it has no listener.
Input `| a | b |\n| --- | --- |\n| 1 |`, click on the empty second cell: today nothing happens. In the trial the
source shows with the cursor at the end of the table. §3 and §4 do not say which of "nothing", "the end of the row"
or something else is meant.

### S10, low: which line stays under the mouse

`spec.md:35` says "the line", `spec.md:9` "the clicked line". After a drag there are two. The trial keeps the line of
the release, and only when the press was in a table. So for a drag from the text above into a table there is no
scroll, although the released line moves as in S2. This may be wanted (the start stays still), but it should be
written down.

### S11, low: when a second press becomes a drag

The second press of a double click lies over the source, not over the kept letter. If any movement makes the end
follow the mouse, a small shake selects from the word to whatever lies under the pointer. The trial ignores up to
3 px. Table at the start of the document, second press moved 4 px: the selection ran from `value12x` over two more
rows. With room to scroll, 4 px stayed within the word. Windows allows about that much movement in a double click.

### S12, low: the side of the cursor in text

As long as the document has a drawn table, the new part handles single presses in the text too. CodeMirror's
`posAndSideAtCoords` returns a side that belongs into the cursor. The trial drops it: a click at the right end of the
first visual line of a wrapped paragraph draws the cursor at the start of the second visual line. Today it stays on
the first.

### S13, low: small points in §3 and §4

- `spec.md:28`: `tableMouse.js` also has to ask whether the document has a drawn table. That answer must come from the
  state, not from the page: tables outside the window are not in the DOM.
- `spec.md:34`: no colour is named. `::highlight` with `Highlight` / `HighlightText` gives the browser's normal one.
  Switching the browser's colour off needs `color: inherit` too, or the unselected letters turn white.
- `spec.md:44`: a tap lands at the letter because the table's drawing ignores `touchstart`, so CodeMirror does not
  treat the following mouse press as touch. Letting more than the mouse press through would break it. A touch
  elsewhere in the last 2 seconds still makes CodeMirror ignore the press (`@codemirror/view`, `handlers.mousedown`).

## Checked and in order

- The colour of a drag from the text above, listed as not checked: with `.cm-table ::selection` transparent exactly
  the selected letters are coloured (screenshots `above-on.png`, `above-off.png` in the scratch folder).
- `caretPositionFromPoint`: `package.json` needs VS Code 1.150 or later. Beside the text of a tall right-aligned cell
  (above, below, left) the cursor stayed in that cell.
- The diagram matches §3. Nothing in the design goes beyond the request.

## Proposed spec changes

For S7, in §2:

```diff
+- `docs/user-guide.md`: the section "Tables": where a click lands, dragging; the "Known problem" goes.
```

For S6, S11, S13, in §3:

```diff
-`tables.js` draws; `tableMouse.js` handles the mouse. `tables.js` offers one function: the places of the texts of a drawn cell.
+`tables.js` draws; `tableMouse.js` handles the mouse. `tables.js` offers two things: the places of the texts of a drawn cell, and whether the document has a drawn table.
```

```diff
-When the first press was in a drawn table, the later ones use its kept place and not the new place under the mouse.
+When the first press was in a drawn table, the later ones use its kept place and not the new place under the mouse, until the mouse moves more than 5 pixels. Every left press with a count of 1 forgets the kept place, also one that we do not answer, and so does every change of the text.
```

For S2 and S10, in §3:

```diff
-After that the page scrolls by the distance between the line and the mouse, when the press was in a drawn table.
+After that, when the press was in a drawn table, CodeMirror's `scrollIntoView` brings the line of the released letter to the height of the mouse; it also works for lines that are not rendered yet. A drag that begins in the text does not scroll.
```

For S3, in §3:

```diff
-We answer only for the left button without Ctrl, when the document has a drawn table; else CodeMirror goes on as today.
+We answer only for the left button, with or without Ctrl, when the document has a drawn table; else CodeMirror goes on as today. A cursor in the text keeps the side that `posAndSideAtCoords` gives (S12).
```

For S1, S4, S5 and S9, in §4:

```diff
-- **Shift+click** extends the selection to the letter. **The right button** in a cell no longer opens the source; the browser's menu opens as in the text.
+- **Shift+click** extends the selection to the letter. **The right button** in a cell puts the cursor at the letter and shows the source, as today but at the right place, so that the menu's paste goes there.
```

```diff
-- **A press beside the table** does nothing, as today; only a cell counts. A drag that ends there goes to the nearer end of the table.
+- **A press beside the table** does nothing, as today; only a cell counts. A drag that moves beside the table goes to the nearest place of the nearest cell at that height.
+- **A missing cell** of a short row: the cursor goes to the end of that row.
+- **A key while the button is down** first ends the hold, so the source shows and the letter lands at the cursor.
```

S4 has a second way, if the right button should not open the source: keep the sentence, drop "as in the text", and
say that paste and cut in that menu act on the old cursor.

Wording of the examples (the user decides; not applied):

```diff
-8. Click in a lower row of a long table → the line moves by at most 2 pixels.
+8. Click in a lower row of a long table whose cells are much longer as source (links) → the line moves by at most 2 pixels.
-9. Double click in a long table → the clicked word is selected.
+9. Double click on a word behind a link with a long address in the same row → the clicked word is selected.
```

For S1, one further example without a decision of its own:

```diff
+A drag from a word past the right side of the table → the selection ends at the end of that row.
```

## Not checked

- Nothing inside VS Code; only Chromium with the built page.
- No real touch device, pen, right click menu, IME or screen reader.
- Shift+click and Shift+drag: the trial does not implement them.
- A change from outside while the button is down, and autoscroll at the edge of the window during a drag.
- The cost of colouring and of the kept places with 2,000 rows.
- A light and a dark VS Code theme.
- `npm test`, the lint and the type check were not run; nothing is implemented.

## Checked by the main session

S1, S2, S3, S5 and S8 were repeated with a script of its own, with the same outcome (S2: the line moved by 545 pixels, row 150 of 200 with long addresses). S7 was read in the file. S4 and S6 were checked by reading `tables.js` and `spec.md`; S6 cannot be seen in the trial. Nothing was dropped.
