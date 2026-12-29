# Tasks: hand over links, Struck at the start of a line, quoted tables

Specification: `spec.md`. Facts: `facts.md`. Findings of the spec review: `spec-review.md`, all taken into the specification.

Every task ends with a green `npm test`, `npm run lint` and `npm --prefix test run typecheck`. Its **Verification** line names what comes on top. "Fault" names what no test of today would catch. No task needs `npm run test:all`, because nothing in the host changes. It runs once before the PR is marked ready.

**Decision (user, 2026-12-29):** a table in a quote is still not drawn with rows and columns. **Why:** this package holds small repairs; the full repair is a feature of its own.

**Decision (user, 2026-12-29):** rules with examples are written for all parts (Example Mapping). **Why:** not recorded.

- [ ] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.

## Part A: the hand

**Decision (user, 2026-12-29):** the hand shows only while Ctrl is held (on a Mac Cmd). **Why:** a click without the key only puts the cursor into the link, and the plain-text editor of VS Code does the same.

- [ ] **2. Hand over links** (`src/editor/linkMouse.js`, `src/editor/styles.css`, helpers in `test/browser/editorPage.ts`): one question for the click and for the hand, a data attribute on the editor, listeners of the window that `destroy` removes together with the attribute.
  - **Rules:** `Link.HandShown` (`Link.feature`), all examples, also those for a Mac.
  - **Fault:** the hand stays after the key or the focus has gone, or it shows where a click opens nothing.
  - **Verification:** red without the style, and the examples for the focus and for a key that went down outside the page are red without their listeners. After `destroy` no listener is left on the window.

## Part B: the formatting buttons

**Decision (user, 2026-12-29):** in front of the signs of a line, Bold, Italic, Struck and Code write behind the signs. **Why:** today the item, quote, heading or table is broken, and lines below it change too; the four buttons share one place in the code.

- [ ] **3. Behind the signs of the line** (`startOfText` and `format` in `src/editor/commands.js`): signs in any order and number, and the first cell of a table. Look at every other caller of `startOfText`.
  - **Rules:** `View.ToolbarWorks` (`View.feature`), the new examples.
  - **Fault:** a button in front of a sign changes how this line or its neighbours read. No example has the cursor there today.
  - **Verification:** the new examples are red before the change. The examples of the buttons that exist stay as they are.

**Decision (user, 2026-12-29):** at the start of a line, Struck writes `~~ ~~` with the space selected. **Why:** Markdown reads `~~~~` there as the start of a code block.

- [ ] **4. Struck at the start of a line** (`format`, the function for the placeholder): the selected space, the second click, and the other buttons on the placeholder.
  - **Rules:** `View.StruckAtLineStart` (`View.feature`), the examples without a deletion.
  - **Fault:** the text below the line turns into code; a button does nothing on the placeholder; the space between two struck words goes away; Italic takes a sign of Bold.
  - **Verification:** the examples are red before the change.

**Decision (user, 2026-12-29):** if the user deletes all text between the signs, the signs go too. **Why:** else a corrected typo brings the code block back. The other choice, the selected space coming back, needs more code and one more key press.

**Decision (Claude, 2026-12-29):** one transaction filter does this, not a command for each key. **Why:** cut, drag and the keys that delete a word do not go through the commands for Backspace and Delete.

- [ ] **5. No empty signs at the start of a line** (transaction filter in `src/editor/commands.js`, added in `src/editor/editor.js`): not in code, HTML and front matter, not for undo, redo, changes from outside and an input method that is composing.
  - **Rules:** `View.StruckAtLineStart`, the examples with a deletion.
  - **Fault:** the code block comes back after a deletion, or the filter changes text that is not the user's deletion.
  - **Verification:** the examples are red without the filter. A plain test shows that the filter leaves each of the cases above alone.
- [ ] **6. The check for the class of the bug** (`test/support/sweep.ts`): the exception for Struck goes away, and the text of the sweep gets a list item with an indented paragraph below it.
  - **Bug class:** a button or key that changes how other lines read. The sweep tries all of them at every place of the text.
  - **Fault:** the class of the bug comes back through another button or another start of a line.
  - **Verification:** the sweep is green, and red when task 3, 4 or 5 is taken back for a trial. If it finds other known defects of the backlog in the new item, stop and report them.

## Part C: quotes and tables

**Decision (user, 2026-12-29):** the repair covers every element of a quote that shows as Markdown, not only tables. **Why:** HTML, comments and others have the same cause.

- [ ] **7. The bar on each line of a quote** (`quiet` in `src/editor/preview.js`): the `QuoteMark` nodes at any depth of the element, only in the visible part.
  - **Rules:** `View.QuoteLinesMarked` (`View.feature`).
  - **Fault:** the bar breaks and `>` shows inside an element that is not drawn.
  - **Verification:** the examples are red before the change. No line of a quote gets two bars.

**Decision (user, 2026-12-29):** a table that shows as Markdown has a font of equal width, also in a quote or in a list. **Why:** aligned columns line up then.

- [ ] **8. The font of a table that is not drawn** (`table` in `src/editor/preview.js`).
  - **Rules:** `View.TableSourceFont` (`View.feature`).
  - **Fault:** the columns do not line up in a quote or a list.
  - **Verification:** the examples for the quote and the list are red before the change.

## Part D: the end

- [ ] **9. Documents** (`.doc/plans-issues.md`, `.doc/rules-overview.md`, the user guide if it describes one of these things): close the finished entries, keep what is left of the entries about tables in quotes and about the toolbar and Enter.
  - **Verification:** `npm --prefix test run rules:overview` leaves no further change, and the `Meta` scenarios are green.
- [ ] **10. Guided manual check with the user** (`manual-check.md`, spec section 5): four steps in the test copy of VS Code, with one generated file.
  - **Verification:** the user has done each step, and the result stands in `manual-check.md`.
