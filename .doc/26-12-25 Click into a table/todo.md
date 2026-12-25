# Tasks: a click into a drawn table lands at the letter

Specification: `spec.md`. Approved by the user on 2026-12-25. Every example goes into `test/features/View.feature`, rule `View.TableClicked`, unless another place is named.

- [ ] **1. The mouse of the tests** (`test/browser/editorPage.ts`, `View.steps.ts`): press, move and release at a letter of a cell; the coloured text; the height of a line. `clickCell` clicks behind the text of the cell. The version marker `.version/pr-<N>` goes in here.
  - **Verification:** `npm test` is green with today's editor.
- [ ] **2. Places of the letters** (`tables.js`) **and the click** (new `tableMouse.js`, `editor.js`): the left button with and without Ctrl, the right button, empty and missing cells, `\|`, a tap, a key while the button is down. The source shows on the release. Examples 1, 2, 3, 10 and those of this list.
  - **Verification:** the examples are red with today's editor and green after the change; `View.TableDrawn` stays green.
- [ ] **3. Dragging:** in a cell, over cells, over the edge in both directions, past the side; Shift+click; an outside change while the button is down; the side of the cursor in wrapped text. Examples 4, 5, 6, 11.
  - **Verification:** as in task 2.
- [ ] **4. Colour while dragging** (`tableMouse.js`, `styles.css`). Example 7. Measure a drag over a table of 2,000 rows and write the result down here.
  - **Verification:** exactly the selected letters are coloured, also for a drag from above.
- [ ] **5. The line stays under the mouse, double and triple click.** Examples 8 and 9, and the double click in a paragraph right after a click into the table.
  - **Verification:** as in task 2. Afterwards the four sabotage checks of `spec.md` section 5, one by one; each turns the rule red.
- [ ] **6. VS Code** (`test/window/`): one `@slow` example with a click and a drag in a cell.
  - **Verification:** `npm run test:all` (about 2.5 minutes, asked for before).
- [ ] **7. Texts:** `docs/user-guide.md`, `rules:overview`, the entry in `.doc/plans-issues.md`.
  - **Verification:** `npm test`, lint, type check, `npm run check:page`.
- [ ] **8. Guided manual check** (done by Claude in the test copy of VS Code, agreed with the user): a drag in a table and one from above, in a light and a dark theme.
  - **Verification:** screenshots in the chat, the result in `manual-check.md`.
- **Bug class** ("the mouse lands elsewhere than the letter under it"): examples 1, 2, 6, 9 and 11, from tasks 2, 3 and 5.
