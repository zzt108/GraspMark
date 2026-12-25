# Design options and their critics

Five sketches were shown; the user chose A and D on 2026-12-25. Dropped by the user: B (only the click made exact, no dragging), C (source already on the press, the text jumps under the mouse), E (writing in the cells, a milestone of its own).

## A: The source appears on the release

1. The user presses the mouse button on a letter in a drawn table. The table stays drawn. The selection of the editor becomes a cursor at that letter in the source.
2. The user drags. The end of the selection follows the mouse, letter by letter, in the table, over its edge into the text around it, and from the text into a table. The selected letters in the drawn table are coloured with `CSS.highlights`, in the colour of a normal selection.
3. The user releases the button. The table turns into its source with the same cursor or selection. The page scrolls so that the line of the released letter stays at the height of the mouse, as far as the document allows.
4. Typing, the toolbar and copying work on the source as today. When the cursor leaves the table, it is drawn again, as today.

- Double and triple click: the first release already shows the source. The scrolling keeps the line under the mouse, but the word can lie further left or right, because the source has bars and signs. So the word of a double click is taken from the place of the first press, not from the new place under the mouse. A triple click selects the line of the source, as elsewhere.
- Shift+click extends the selection to the letter in the table. Ctrl+click and the other buttons stay as they are.
- A click beside the text or into an empty cell goes to the nearest place in the cell. `\|` counts as one letter.
- A change from outside while the button is down: the kept start of the drag moves with the change.
- Where: `src/editor/tables.js` keeps the place of each text node and adds `EditorView.mouseSelectionStyle`; `ignoreEvent` lets the mouse press through; the colour goes into `styles.css`. Nothing is stored.

## D: The table stays a table until something is typed

1. The user presses the mouse button on a letter. The table stays drawn, and a cursor drawn by us blinks at that letter.
2. The user drags. The selection follows as in A, coloured in the drawn table.
3. The user releases the button. The table still stays drawn, with the cursor or the selection visible. Copying gives the Markdown source of the selection.
4. At the first key that changes the text (a letter, Enter, Backspace, paste) or a button of the toolbar, the table turns into its source, the change is applied at the cursor, and the page scrolls so that the line stays where it was.
5. The arrow keys move the cursor by letter, also in the drawn table. Up and down go to the cell above or below. The arrow keys no longer open the source when they enter a table.
6. When the cursor leaves the table after a change, it is drawn again. Without a change it was never anything else.

- Double click selects the word, triple click the cell, both in the drawn table. Nothing moves, so the second click lands where the first one did.
- The hidden signs of bold, code and links are skipped by the cursor. To change them, the user types a letter first or uses the toolbar.
- Undo of a change in a table shows the source, as today.
- Where: as in A, plus a drawn cursor, arrow keys of our own in the table, and a new state in `tables.js`: "this table is being edited". `View.TableDrawn` gets a new wording, because a click no longer shows the source.

## Results

One critic for each option, 2026-12-25; both read the code and ran nothing. The claims about A were then run with the throwaway trial in Chromium.

### A: recommended, no fatal flaw

| Finding | Severity | Result |
| --- | --- | --- |
| A tap on a touch screen no longer opens the source | serious | does not hold: the tap lands at the letter |
| A press inside an existing selection reads the place after the table has changed | serious | does not hold in the trial, which keeps the place of the press |
| The double click needs guesses about time and distance | serious | does not hold: the browser counts the clicks, and the kept place of the first press is enough. It must be limited to presses in a table |
| Something still moves: the letter goes sideways, the text above moves, and at the ends of the document scrolling cannot help | serious | holds, stays. Measured sideways: 9 to 45 pixels |
| Colouring was not tried; the browser's own selection may colour the table as well | serious | colouring works for a drag inside the table. A drag from above selects the whole table for the browser, so its own colour must be switched off there; to be checked |
| A change from outside inside the table while the button is down | minor | holds; the kept places must stay inside the document |
| The other mouse buttons, and a press beside the table | minor | in the trial a press beside the table opens the source, today it does nothing. Fix: only a press in a cell counts |

No fix needed a second critic: what was serious was run instead.

### D: not recommended

| Finding | Severity | Result |
| --- | --- | --- |
| Keys have nowhere to go: CodeMirror cannot place the browser's cursor inside a drawn table, so letters would land in the line next to it. Dead keys, paste and other ways of input all have to be caught first | fatal | agrees with `tables.js:77-80`; from reading, not run. Avoidable only with an input of our own |
| Home, End, word moves, Shift with arrows and deleting need versions of their own for a table | serious | holds |
| At the edge of bold, code or a link one visible place is several places in the source | serious | holds |
| The jump comes at the first letter instead of at the click | serious | holds |
| Close to writing in the cells, which was left for the backlog | serious | holds |
