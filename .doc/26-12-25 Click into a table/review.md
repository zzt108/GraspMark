# QA review: a click into a drawn table (Phase 4, 2026-12-25)

Reviewed: `git diff origin/main` on `bug/table-click` with the uncommitted colour change, against `spec.md`. Commit 4215316 (a backlog idea) is left out.

## Summary and verdict

**Good, with one finding to decide before the merge.** The cursor lands at the clicked letter, dragging selects from there, and the line stays under the mouse. No try lost a typed letter or threw an error.

The exception is F1: near the start of a document, the second press of a double click can hit something else than the table. In the worst case it ticks a task of the list below and so changes the document. The version before this branch does the same, but the specification promises that a double click uses the place of the first one.

| Finding | Severity | Topic |
| --- | --- | --- |
| F1 | medium | The second press of a double click can tick a task below the table |
| F2 | low | A double click on a sign or an emoji in a cell selects nothing |
| F3 | low | Without the focus, a selection over a drawn table is not coloured in the table |
| F4 | low | Seven parts of the new code can be broken without a red test |

## Compliance with the specification

- [x] Places of the letters: middle of a word, bold, `\|`, links, code, strike-through, HTML, emoji, empty and missing cells.
- [x] Left button with and without Ctrl, right button, Shift+click, a tap.
- [x] Drag inside a cell, over cells, over two tables, from and into the text, past the right side, with scrolling at the edge into a table that was not in the page yet.
- [x] The table stays drawn while the button is down, and exactly the selected letters are coloured.
- [x] The clicked line stays at the height of the mouse.
- [ ] Double and triple click use the place of the first click: **not when the second press hits a drawing of a list, see F1.**
- [x] A key while the button is down ends the hold. Tried with a letter, Backspace, Enter, an arrow and Ctrl+B.
- [x] An outside change while the button is down: above the table, one that shortens the table, one that removes it.
- [x] A press beside the table does nothing.
- [x] A table that cannot be drawn: a drag over its replacement works, without errors.
- [x] The user guide, the backlog and the rules overview fit the behaviour.

## Findings

### F1, medium: the second press of a double click can tick a task

**Status after follow-ups: fixed** (see the re-review below).

`src/editor/tableMouse.js:143` (the kept place), `src/editor/preview.js:49` (the signs of a list keep every event from CodeMirror).

After the first click the table shows as source, which is lower than the drawn table. Near the start of the document the page cannot scroll far enough, so the lines below move up under the mouse. The kept place only helps when CodeMirror gets the second press. A bullet or a task box keeps it.

Input: a document that begins with a table of 6 rows (`ab0` to `ab5` in the first column), then an empty line and a task list. Double click on the first letter of `ab5`.

- Expected: `ab5` is selected.
- Result: nothing is selected, and `- [ ] task 0` becomes `- [x] task 0`. A triple click in a table of 14 rows posted two changes.
- With 5 rows, or with bullets in place of tasks (14 rows), nothing changes in the text, but the cursor jumps into the list and nothing is selected.
- With 2 to 4 rows, or with enough text above the table to scroll, the right word is selected.

Reproduced in Chromium. `origin/main` ticks the task as well, so it is not a regression.

### F2, low: a double click on a sign selects nothing

**Status after follow-ups: in the backlog** (`.doc/plans-issues.md`).

`src/editor/tableMouse.js:74`: `wordAt` knows only letters and digits.

Input: the cells `✅`, `yes → no` and `...`; a double click on `✅`, `→` or `...`. Result: only a cursor. In a paragraph CodeMirror selects `→` and `...` (tried). Reproduced.

### F3, low: a selection without the focus

**Status after follow-ups: fixed.**

`src/editor/styles.css:177` switches the browser's colour off in drawn tables at all times, but the own colour exists only while the button is down.

Input: `above`, a table, `below`; drag from `ab|ove` to `bel|ow`, then the view loses the focus. The table is drawn again. The text above and below is coloured, the table between them is not, although it is selected. On `origin/main` it was coloured. Reproduced with screenshots.

### F4, low: parts without a test

**Status after follow-ups: fixed, except the upper bound of `STILL`** (see N2).

Each of these changes, made in a copy, left `View.TableClicked` and `View.ThemeColours` green (179 passed):

| Change | What no test notices |
| --- | --- |
| `STILL` set to 0, and to 500 | The 5 pixels of the double click |
| The rule `.cm-table ::selection` removed | The browser colours the whole table in a drag from above; example 7 looks only at our own colouring |
| `kept` not forgotten after a change of the text | A double click with an outside change between the clicks |
| `end` not moved with a change of the text | The scroll after an outside change during the drag |
| `event.preventDefault()` removed | It is there against dragging the old selection's text away |
| `hasDrawnTable` asks the page, not the state | A drag into a table that is not in the page yet |
| The limit at the end of the document removed | An outside change that shortens the text during the drag |

The behaviour itself was right where I tried it: a second press moved by 4 pixels, a drag without focus over an old selection, a drag into a table outside the page, a shortened table. For the change between two clicks I only read the code.

## Recommended follow-ups

1. F1: while a place is kept, handle the second and third press before the drawings get them, and keep the `click` from the task box. Add the table of 6 rows with tasks below as an example.
2. F4: at least examples for the browser's colour in a drag from above and for the shaking double click, both named in the specification.
3. F2 and F3: backlog, or accept them.

## Bug class

"The mouse lands elsewhere than the letter under it" has its check: the examples 1, 2, 6, 9 and 11 in `View.TableClicked`. `todo.md` records 34 red steps with the editor from before the change; I did not repeat that run. My own spot check in a copy: cursor at the end of the cell 25 red, no scrolling 3, no kept place 2, the same numbers as in `todo.md`. F1 belongs to this class and has no example yet.

## Manual check

It ran, done by Claude in the test copy of VS Code (`manual-check.md`). First run: the right letters, but the table had another blue than the text. The user decided for the theme's selection colour. Second run with that change: the same blue in the light and in the dark theme. My own picture in Chromium with dark colours agrees, also for links and code.

## Tests

- Fast tests: 1,886 passed, 344 not run (the `@slow` ones), no known failures. The two halves (697 and 1,189) add up to the full run.
- Lint, type check of the tests and `check:page`: no errors.
- Slow tests: not run by me. They passed before the colour change and have not run on it.

Speed: 6 ms for a move of the mouse in a cell of 3,000 letters, 15 ms with 12,000. A drag over 2,000 rows with ten columns took about 19 ms for each move, with the way from the test to the page.

## Not checked

- Nothing inside VS Code; only Chromium with the built page.
- A real touch screen, a pen, an input method (IME), a screen reader, macOS.
- The native menu of the right button.
- A high contrast theme.
- A release of the button that the page never hears of. Then the table stays drawn until the next key or click; I found no way in which it happens in practice.

## As-built design

It matches the diagram of the specification. Two differences: the right button and a tap take a way of their own (noted in `todo.md`), and F1.

```plantuml
@startuml
start
:Press in a cell;
if (left button, no finger?) then (yes)
  :CodeMirror asks tableMouse.js
  for the selection;
  :Keep the place, table stays drawn;
  :Drag: colour the selected letters;
  :Release: show the source;
else (no)
  :Put the cursor at the letter;
  note right: Own way, not in the spec diagram
endif
:Scroll the line to the mouse;
stop
@enduml
```

```plantuml
@startuml
start
:Second press of a double click;
if (a sign of a list is under the mouse now?) then (yes)
  :The drawing keeps the press;
  note right: F1: a task box gets ticked,\nthe kept place is not used
else (no)
  :CodeMirror asks tableMouse.js;
  :Select the word at the kept place;
endif
stop
@enduml
```

## Checked by the main session

F1 reproduced again with the table of 6 rows: with tasks below, the first task is ticked; with bullets, nothing is selected.

## Re-review after follow-ups (2026-12-25)

Reviewed: the uncommitted diff with the code that calls it.

**Verdict: good to commit.** F1, F3 and F4 are resolved, apart from a small rest of F4. The fix of F1 brought one new low finding, N1.

F1 was tried with a double and a triple click on the table of 6 rows, with these below it: task list, rules, code blocks, web images, missing images, another table, quote with links. Every double click selected `ab5`, every triple click the line, and the text did not change. A single click on a task box right after a table click still toggles it.

### N1, low: after such a double click, a click without a mouse press is swallowed

`src/editor/tableMouse.js:131-143`: `taken` is set when a drawing gets the second press, and only the next `mousedown` inside the editor clears it. A `click` that has no `mousedown` before it is stopped until then.

Input: the document of F1, double click on `ab5`, then one of these: Enter on the focused Bold button, `.click()` on that button, or Space on a focused task box. Result: nothing happens. After a single click in place of the double click all three work. Reproduced in Chromium. Screen readers and other assistive tools also send such clicks (not tried).

Possible fix: stop the click only when it comes from the mouse (`event.detail > 0`), with an example.

### N2, low: nothing fails when `STILL` is too large

`test/features/View.feature`, "The mouse shakes a little during a double click": it moves 3 pixels, so it fails for a `STILL` below 3. No example drags after a double click in a table, so `STILL = 500` should stay green, and dragging word by word would be untested. Read, not run.

### Notes, not counted as findings

- The second press on a drawing starts no drag, so dragging word by word does not work from there. Read.
- Chromium counts a second click by time and place, not by what is under the mouse. A quick click elsewhere starts at 1 and toggles a task box as usual. If the wheel is turned between two quick clicks at the same point, a box that arrives there may not toggle. Read; Playwright sets the click count itself, so this cannot be tried there.
- After an outside change between the two clicks the kept place is forgotten, so a drawing under the mouse gets the second press as before this branch. Read.

The examples are meaningful. F1, the Bug class case, has its two examples (tasks and bullets), and F3 has its example.

### Test results

- Fast tests: 747 + 1,189 = 1,936 passed, 344 skipped (the `@slow` ones), no failures.
- Lint and type check of the tests: no errors.
- Slow tests, `package`, `webpack`: not run here; `test:all` passed on this code before this re-review (2,286 passed, no known failures).

### Not checked

- The claim in `todo.md` that each of the seven parts, broken alone, turns its own example red: not repeated.
- Nothing inside VS Code, no real mouse, touch, pen or screen reader.

### After the re-review (main session)

- N1 fixed: only a click by the mouse is stopped (`event.detail > 0`). The new example "A button still answers the keyboard after such a double click" was red before the fix.
- N2 closed: the new example "A drag after a double click selects whole words" is red with `STILL = 500`.
