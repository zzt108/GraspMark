# Tasks: a click into a drawn table lands at the letter

Specification: `spec.md`. Approved by the user on 2026-12-25. Every example goes into `test/features/View.feature`, rule `View.TableClicked`, unless another place is named.

- [x] **1. The mouse of the tests** (`test/browser/editorPage.ts`, `View.steps.ts`): press, move and release at a letter of a cell; the coloured text; the height of a line. `clickCell` clicks behind the text of the cell. The version marker `.version/pr-<N>` goes in here.
  - **Verification:** `npm test` is green with today's editor.
- [x] **2. Places of the letters** (`tables.js`) **and the click** (new `tableMouse.js`, `editor.js`): the left button with and without Ctrl, the right button, empty and missing cells, `\|`, a tap, a key while the button is down. The source shows on the release. Examples 1, 2, 3, 10 and those of this list.
  - **Verification:** the examples are red with today's editor and green after the change; `View.TableDrawn` stays green.
- [x] **3. Dragging:** in a cell, over cells, over the edge in both directions, past the side; Shift+click; an outside change while the button is down; the side of the cursor in wrapped text. Examples 4, 5, 6, 11.
  - **Verification:** as in task 2.
- [x] **4. Colour while dragging** (`tableMouse.js`, `styles.css`). Example 7. Measure a drag over a table of 2,000 rows and write the result down here.
  - **Verification:** exactly the selected letters are coloured, also for a drag from above.
  - **Measured** (Chromium, 2,000 rows with three cells, a drag from the text above): 12 to 20 ms for each move of the mouse, with the way from the test to the page and back.
- [x] **5. The line stays under the mouse, double and triple click.** Examples 8 and 9, and the double click in a paragraph right after a click into the table.
  - **Verification:** as in task 2. Afterwards the four sabotage checks of `spec.md` section 5, one by one; each turns the rule red.
  - **Result:** red steps in the rule: cursor at the end of the cell 25, source on the press 13, no scrolling 3 (only the example of the clicked line), no kept place 2 (only the example of two and three clicks). With the editor from before the change: 34.
- [x] **6. VS Code** (`test/window/`): one `@slow` example with a click and a drag in a cell.
  - **Verification:** `npm run test:all` (about 2.5 minutes, asked for before).
- [x] **7. Texts:** `docs/user-guide.md`, `rules:overview`, the entry in `.doc/plans-issues.md`.
  - **Verification:** `npm test`, lint, type check, `npm run check:page`.
- [x] **8. Guided manual check** (done by Claude in the test copy of VS Code, agreed with the user): a drag in a table and one from above, in a light and a dark theme.
  - **Verification:** screenshots in the chat, the result in `manual-check.md`.
  - **Result** (2026-12-25): the selection in a drawn table had another blue than the one in the text. By the user's decision both now have the selection colour of VS Code's theme; two examples in `View.ThemeColours` keep it. Ran again, in order.
- **Bug class** ("the mouse lands elsewhere than the letter under it"): examples 1, 2, 6, 9 and 11, from tasks 2, 3 and 5.
- **Note on touch:** a tap, like the right button, puts the cursor at the letter without CodeMirror's selecting. CodeMirror ignores the mouse for two seconds after a touch in the text, so a tap into a table right after one would have done nothing.

## Follow-ups of the QA review (`review.md`, chosen by the user on 2026-12-25)

- [x] **9. F1: the second press of a double click on a drawing** (`tableMouse.js`): it selects at the place of the first press and never reaches the drawing under the mouse, such as a task box.
  - **Verification:** an example with a task list and one with bullets below a table of six rows, red before the change. Bug class: these two examples.
  - **Result:** both examples; without the change 3 red.
- [x] **10. F3: the colour of a selection without the focus** (`styles.css`, `tableMouse.js`): the browser's colour is off in a drawn table only while the button is down.
  - **Verification:** an example, red before the change.
  - **Result:** red with the old rule in `styles.css`, green now.
- [x] **11. F4: an example for each of the seven parts without a test.**
  - **Verification:** breaking each part turns its example red.
  - **Result:** each of the seven, broken alone in a copy: its own example red, all others green.
- [x] **12. F2 into the backlog; all tests with VS Code** (`npm run test:all`).
- [x] **13. N1 and N2 of the re-review:** a click by a key is not stopped after such a double click; an example for the upper side of the 5-pixel limit.
  - **Verification:** both examples red with the fault, green without.
