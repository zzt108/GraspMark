# Specification: a click into a drawn table lands at the letter

Status: approved by the user on 2026-12-25, changed the same day after the review of the specification (`spec-review.md`). Issue: `001 click into a table.md`. Measurements: `facts.md`. Options: `roast.md`.

## 1. Context & Goal

The formatted view draws a table in place of its Markdown source. A press on a cell puts the cursor behind the text of the cell and shows the source at once; a drag selects nothing. A double click can select a word of another row, because the lines have moved after its first click.

Goal: the cursor lands at the clicked letter, and dragging selects from there. The table stays drawn while the button is down and turns into its source on the release, with the same cursor or selection. The clicked line stays at the height of the mouse.

Not part of it: writing in the cells, tables in lists and quotes, copying (it still gives the Markdown source).

## 2. Affected Files

- `src/editor/tables.js`: keeps the place in the source for each text of a cell; lets the press of the left button in a cell through to CodeMirror; its own `mousedown` for cells goes.
- `src/editor/tableMouse.js` (new): turns the mouse into a selection, colours it in the drawn table, scrolls on the release.
- `src/editor/editor.js`: adds the new part.
- `src/editor/styles.css`: the colour of the selection in a drawn table.
- `test/features/View.feature`, `test/features/steps/View.steps.ts`: the rule `View.TableClicked`.
- `test/browser/editorPage.ts`: pressing, dragging and releasing at a letter of a cell, the coloured text, the height of a line. `clickCell` clicks behind the text of the cell: today's examples type there, and the middle of the cell no longer means its end. It returns only after the page has scrolled.
- `test/window/realVsCode.ts`, `test/window/observations.ts`: one click and one drag in VS Code.
- `docs/user-guide.md`: the section "Tables" says where a click lands and that dragging selects; its "Known problem" goes.
- `.doc/rules-overview.md` (generated), `.doc/plans-issues.md`.

`scripts/editorBuild.ts` takes every file of `src/editor/` by itself.

## 3. Architecture & Data Flow

`tables.js` draws; `tableMouse.js` handles the mouse. `tables.js` offers two things: the places of the texts of a drawn cell, and whether the document has a drawn table. The second comes from the state, because tables outside the window are not in the page. `tableMouse.js` knows nothing of how a table is read.

- **Places.** `write` already knows from where to where in the source each text node goes. It notes that place, counted from the start of the table, so that a change above the table does not make it wrong. `\|` in the source is one letter `|` in the cell.
- **From the mouse to the source.** Inside a cell the browser says which letter is under the mouse (`caretPositionFromPoint`), and the noted place gives the position in the source. Beside the text or in an empty cell it is the nearest place of that cell. Beside a table, at its height, it is the nearest place of the nearest cell of that row; so a drag past the right side ends at the end of the row. In a missing cell of a short row it is the end of that row. In the text CodeMirror's own `posAndSideAtCoords` answers, and the cursor keeps the side it gives, else a click at the end of a wrapped line would show the cursor on the next one.
- **Selecting.** CodeMirror offers `EditorView.mouseSelectionStyle`. We answer only for the left button, with or without Ctrl, when the document has a drawn table; else CodeMirror goes on as today. CodeMirror does the dragging and the scrolling at the edge. The place of the press is taken once and kept.
- **Double and triple click.** The browser counts the clicks (`event.detail`). When the first press was in a drawn table, the later ones use its kept place and not the new place under the mouse, until the mouse moves more than 5 pixels. Every left press with a count of 1 forgets the kept place, also one that we do not answer, and so does every change of the text. Double selects the word, triple the line of the source. Those that begin in the text stay with CodeMirror.
- **Colour.** While the button is down, the selected letters of drawn tables are coloured with `CSS.highlights`, which changes no element, in the selection colour of VS Code's theme. Selected text gets the same colour (user, 2026-12-25, after the manual check: the system colour differed from it). The browser's own selection colour is switched off inside a drawn table, else a drag from the text above would colour the whole table. The colouring ends on the release.
- **Release.** `mouseHeld` (`mouse.js`) already keeps the drawing while the button is down and draws anew after it. After that, when the press was in a drawn table, CodeMirror's `scrollIntoView` brings the line of the released letter to the height of the mouse. It also works for lines that are not rendered yet; a distance measured once was wrong by up to 1,499 pixels in large tables. A drag that begins in the text does not scroll.
- **Letting the press through.** The table lets only `mousedown` in a cell through to CodeMirror, not `touchstart`: else CodeMirror would treat a tap as its own and leave the press out.

## 4. Edge Cases & Risks

- **Something still moves:** the letter goes sideways (9 to 45 pixels in the tries), because the source has bars and signs. At the ends of the document scrolling cannot help fully.
- **A selection over several cells** holds the bars. Typing over it breaks the table; one undo takes it back. The same as today with a selection in the source.
- **An outside change while the button is down:** the start of the drag moves with the change. When the table itself changed, its drawing is old until the release; every place is kept inside the document.
- **Shift+click** extends the selection to the letter. **The right button** in a cell puts the cursor at the letter and shows the source, as today but at the right place, so that a paste from the menu goes there (user, 2026-12-25). A right click into a selection cannot happen in a drawn table with the focus: it shows as source then.
- **A press beside the table** does nothing, as today; only a cell counts. For a drag see section 3.
- **A key while the button is down** first ends the hold: the source shows, and the letter lands at the cursor. Without this it would land on a new line behind the table.
- **Touch:** CodeMirror leaves touch to the browser. In the trial a tap landed at the letter; an example keeps it.
- **No `CSS.highlights`:** no colour while dragging, everything else works.
- **A table that cannot be drawn** shows as source, as today; its own `mousedown` stays.
- **Cost:** the colouring goes through the cells at each move of the mouse, only while a drag is on. To be measured with the 2,000 rows of the backlog.
- **Logs:** no document text.

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Examples (input → expected) | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `View.TableClicked`: A click in a drawn table puts the cursor at the clicked letter, and dragging selects from there. | New (user, 2026-12-25) | see the list below | none | `View.feature` |
| `View.TableDrawn` | Wording and examples stay; only the step "the cell is clicked" clicks behind the text | | none | `View.feature` |

Examples of `View.TableClicked`:

1. Click in the middle of `quick`, a letter typed → the letter is in the middle of `quick`.
2. The same in a bold word, and behind `\|` in a cell → the letter is in its place.
3. Click into an empty cell → the cursor is in that cell.
4. Drag inside a cell → exactly those letters are selected.
5. Drag from one cell to another → the part between the two letters, with the bars.
6. Drag from the text above into the table, and from the table into the text below → the selection ends at the letter of the release.
7. While the button is down → the table is drawn, and exactly the selected letters are coloured, also for a drag from above.
8. Click in a lower row of a long table whose cells hold long links → the line moves by at most 2 pixels.
9. Double click on a word behind a link with a long address in the same row → the clicked word is selected.
10. Click beside the table → nothing happens.
11. Drag from a word past the right side of the table → the selection ends at the end of that row.

Examples 8, 9 and 11 are approved by the user in this form (2026-12-25, after the review).

Further examples without a decision of their own: a tap, Ctrl+click, a right click followed by typing, a letter typed while the button is down, a missing cell, a double click in a paragraph right after a click into the table, a click at the end of a wrapped line of a paragraph, Shift+click, a click into a selection of a view without focus, an outside change above the table while the button is down.

- One `@slow` example: a click and a drag in a cell in the real VS Code.
- Sabotage checks, each must turn the rule red: the cursor at the end of the cell; the source shown on the press; no scrolling; no kept place for the double click.
- Bug class: "the mouse lands elsewhere than the letter under it" is caught by the examples 1, 2, 6, 9 and 11.
- Guided manual check: yes, short, done by Claude in the test copy of VS Code: a drag in a table and one from above, in a light and a dark theme, with screenshots for the user. It shows what tests cannot: whether the colour looks like a normal selection. The user tries the installed version after the merge.

## 6. Diagrams

```plantuml
@startuml
actor User
participant "Drawn table" as T
participant "Table mouse" as M
participant "CodeMirror" as C

User -> T : presses on a letter
T -> C : lets the press through
C -> M : which place is this?
M -> T : place of this letter in the source?
T --> M : place
M --> C : cursor at the place
note right of T : stays drawn while\nthe button is down
loop while dragging
  User -> C : moves the mouse
  C -> M : which selection now?
  M --> C : from the press to this letter
  M -> T : colours the letters
end
User -> C : releases
C -> T : shows the source,\nsame selection
opt the press was in a table
  M -> C : scrollIntoView: the line\nstays under the mouse
end
@enduml
```
