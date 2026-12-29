# Tasks: hand over links, Struck at the start of a line, quoted tables

Specification: `spec.md`. Facts: `facts.md`. Findings of the spec review: `spec-review.md`, all taken into the specification.

Every task ends with a green `npm test`, `npm run lint` and `npm --prefix test run typecheck`. Its **Verification** line names what comes on top. "Fault" names what no test of today would catch. No task needs `npm run test:all`, because nothing in the host changes. It runs once before the PR is marked ready.

**Decision (user, 2026-12-29):** a table in a quote is still not drawn with rows and columns. **Why:** this package holds small repairs; the full repair is a feature of its own.

**Decision (user, 2026-12-29):** rules with examples are written for all parts (Example Mapping). **Why:** not recorded.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.
  - **Done:** `.version/pr-21`, empty.

## Part A: the hand

**Decision (user, 2026-12-29):** the hand shows only while Ctrl is held (on a Mac Cmd). **Why:** a click without the key only puts the cursor into the link, and the plain-text editor of VS Code does the same.

- [x] **2. Hand over links** (`src/editor/linkMouse.js`, `src/editor/styles.css`, helpers in `test/browser/editorPage.ts`): one question for the click and for the hand, a data attribute on the editor, listeners of the window that `destroy` removes together with the attribute.
  - **Rules:** `Link.HandShown` (`Link.feature`), all examples, also those for a Mac.
  - **Fault:** the hand stays after the key or the focus has gone, or it shows where a click opens nothing.
  - **Verification:** red without the style, and the examples for the focus and for a key that went down outside the page are red without their listeners. After `destroy` no listener is left on the window.
  - **Done:** 37 cases. Red without the style, and without the listeners for `blur`, `mousemove` and `keyup`. A trial in Node counted the listeners: 4 on the window and 3 on the editor before `destroy`, none after it, and the attribute is gone.

## Part B: the formatting buttons

**Decision (user, 2026-12-29):** in front of the signs of a line, Bold, Italic, Struck and Code write behind the signs. **Why:** today the item, quote, heading or table is broken, and lines below it change too; the four buttons share one place in the code.

**Decision (Claude, approved by the user, 2026-12-29):** in front of the signs of a line whose item begins a code block or HTML, the buttons do nothing. **Why:** behind the signs they would break the code block, and in front of them the item.

- [x] **3. Behind the signs of the line** (`startOfText` and `format` in `src/editor/commands.js`): signs in any order and number, and the first cell of a table. Look at every other caller of `startOfText`.
  - **Rules:** `View.ToolbarWorks` (`View.feature`), the new examples.
  - **Fault:** a button in front of a sign changes how this line or its neighbours read. No example has the cursor there today.
  - **Verification:** the new examples are red before the change. The examples of the buttons that exist stay as they are.
  - **Done:** the new examples are red without `behindSigns`, and so is the sweep. The two other callers of `startOfText`: the parts of a selection now also start behind the signs of a quote in a list, and the heading buttons read only the first line of an underlined heading, where nothing changes. In front of the signs of a line that begins a code block (`- ` and three backticks), the buttons do nothing.

**Decision (user, 2026-12-29):** at the start of a line, Struck writes `~~ ~~` with the space selected. **Why:** Markdown reads `~~~~` there as the start of a code block.

- [x] **4. Struck at the start of a line** (`format`, the function for the placeholder): the selected space, the second click, and the other buttons on the placeholder.
  - **Rules:** `View.StruckAtLineStart` (`View.feature`), the examples without a deletion.
  - **Fault:** the text below the line turns into code; a button does nothing on the placeholder; the space between two struck words goes away; Italic takes a sign of Bold.
  - **Verification:** the examples are red before the change.
  - **Done:** the examples are red without the space, without the search for the placeholder, without the check for the space between two struck words, and with a plain count of `*`.

**Decision (user, 2026-12-29):** if the user deletes all text between the signs, the signs go too. **Why:** else a corrected typo brings the code block back. The other choice, the selected space coming back, needs more code and one more key press.

**Decision (Claude, 2026-12-29):** one transaction filter does this, not a command for each key. **Why:** cut, drag and the keys that delete a word do not go through the commands for Backspace and Delete.

- [x] **5. No empty signs at the start of a line** (transaction filter in `src/editor/commands.js`, added in `src/editor/editor.js`): not in code, HTML and front matter, not for undo, redo, changes from outside and an input method that is composing.
  - **Rules:** `View.StruckAtLineStart`, the examples with a deletion.
  - **Fault:** the code block comes back after a deletion, or the filter changes text that is not the user's deletion.
  - **Verification:** the examples are red without the filter. A plain test shows that the filter leaves each of the cases above alone.
  - **Done:** six examples are red without the filter. Examples show that it leaves code, HTML, front matter, the middle of a line, undo, changes from outside and an input method alone. They are red without the checks, except the one for undo: the history of CodeMirror already skips all filters. The examples with Ctrl+Z wait 0.6 seconds between the steps, because the editor undoes quicker steps as one.
**Decision (Claude, approved by the user, 2026-12-29):** if the user takes Struck away from the placeholder while Bold or Italic is still there, the space goes too. **Why:** `* *` and `** **` at the start of a line would read as a list or a line.

**Decision (user, 2026-12-29):** Link and Image are repaired here too, the other buttons and Enter stay in the backlog. **Why:** the same fault with the same small repair; for the others it is open where the second paragraph belongs.

- [x] **6. The check for the class of the bug** (`test/support/sweep.ts`): the exception for Struck goes away, and the text of the sweep gets a list item with an indented paragraph below it.
  - **Bug class:** a button or key that changes how other lines read. The sweep tries all of them at every place of the text.
  - **Fault:** the class of the bug comes back through another button or another start of a line.
  - **Verification:** the sweep is green, and red when task 3, 4 or 5 is taken back for a trial. If it finds other known defects of the backlog in the new item, stop and report them.
  - **State (2026-12-29):** the exception for Struck is gone and the new item is in the text. The sweep is red when task 3 or 4 is taken back. It stays green without the filter of task 5, because it tries single steps only; the examples of task 5 cover that.
  - **Found:** with the cursor in the item, these take the indented paragraph below out of the item: Table and Line (known in the backlog), and, new, Quote, Code block, Enter at the end of the item's line, and Link and Image in front of the sign of the item. Bullet list, Numbered list and Tab rightly move it with the item. For the buttons and keys that work on the whole item the sweep allows a change of that paragraph (`withOwnParagraph`).
  - **Done:** Link and Image write behind the signs too, and the sweep checks them. The rest stands in the backlog.

## Part C: quotes and tables

**Decision (user, 2026-12-29):** the repair covers every element of a quote that shows as Markdown, not only tables. **Why:** HTML, comments and others have the same cause.

- [x] **7. The bar on each line of a quote** (`quiet` in `src/editor/preview.js`): the `QuoteMark` nodes at any depth of the element, only in the visible part.
  - **Rules:** `View.QuoteLinesMarked` (`View.feature`).
  - **Fault:** the bar breaks and `>` shows inside an element that is not drawn.
  - **Verification:** the examples are red before the change. No line of a quote gets two bars.
  - **Done:** 8 examples, all red without the change.

**Decision (user, 2026-12-29):** a table that shows as Markdown has a font of equal width, also in a quote or in a list. **Why:** aligned columns line up then.

- [x] **8. The font of a table that is not drawn** (`table` in `src/editor/preview.js`).
  - **Rules:** `View.TableSourceFont` (`View.feature`).
  - **Fault:** the columns do not line up in a quote or a list.
  - **Verification:** the examples for the quote and the list are red before the change.
  - **Done:** the examples for the quote and the list are red without the change. They measure the width of `i` and `W`.

## Part D: the end

- [x] **9. Documents** (`.doc/plans-issues.md`, `.doc/rules-overview.md`, the user guide if it describes one of these things): close the finished entries, keep what is left of the entries about tables in quotes and about the toolbar and Enter.
  - **Verification:** `npm --prefix test run rules:overview` leaves no further change, and the `Meta` scenarios are green.
  - **Done:** the overview is current. The user guide has a sentence about the hand.
- [x] **10. Guided manual check with the user** (`manual-check.md`, spec section 5): four steps in the test copy of VS Code, with one generated file.
  - **Verification:** the user has done each step, and the result stands in `manual-check.md`.
  - **Done:** all four steps as expected (user, 2026-12-29), see `manual-check.md`. Link and Image changed after it; the check does not cover them.

## Part E: follow-ups of the QA review

**Decision (user, 2026-12-29):** all eight findings of the QA review (F1 to F8) are repaired now. No test review and no DRY and SOLID analysis. **Why:** the change is small.

- [x] **11. F1, F2, F3, F7: the filter and the placeholder** (`noEmptyStruck`, `placeholder` in `src/editor/commands.js`): the filter also works in tables and in front of other struck text, and takes away only four signs that still stand together. The search for the placeholder reads at most seven characters.
  - **Rules:** `View.StruckAtLineStart`.
  - **Fault:** the code block comes back, or dragged text loses letters.
  - **Verification:** the new examples are red without each repair. F7 has no test: a limit of time in a test depends on the computer.
- [x] **12. F4, F5, F6: the place behind the signs** (`startBehindSigns`, `behindSigns`): only signs that the parser takes for signs count, code and HTML are checked first, and a sign without a space behind it gets one.
  - **Rules:** `View.ToolbarWorks`; the sweep has an item that begins with a code block.
  - **Fault:** a button writes behind "1986. " in a sentence, breaks a code block in an item, or ends an empty item.
  - **Verification:** the new examples are red without each repair.
  - **Found:** Shift+Tab in the code block of an item takes the code out of the item. It is older than this work and stands in the backlog. The sweep names it as a known defect, together with Table and Line.
- [x] **13. F8: the two missing tests:** a drag in `View.StruckAtLineStart`, and `test/support/linkMouse.test.ts` for the listeners of the hand.
  - **Fault:** a drag is not covered by the filter, or listeners stay on the window.
  - **Verification:** red without `move` in the filter, and red without the clean-up in `destroy`.
- [x] **14. F9 and F10 of the re-review:** Struck writes the space again in an empty item directly below a paragraph, which task 12 had broken. The exception of the sweep only covers the kind of the lines, and the backlog names Table and Line too.
  - **Rules:** `View.StruckAtLineStart`.
  - **Fault:** `~~~~` opens a code block in the empty item.
  - **Verification:** the new example is red with the code of task 12.
