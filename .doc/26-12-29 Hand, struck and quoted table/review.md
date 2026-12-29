# QA review: hand over links, Struck at the start of a line, quoted tables

Reviewed on 2026-12-29: `git diff origin/main...HEAD` on `bug/hand-struck-quote`, HEAD `906323c`.

## Summary and verdict

**Verdict: good, with two findings to repair before the merge (F1 and F2).** The hand and the bar of the quote do what the specification says, and no fault was found in them. The buttons are right for all inputs of the specification. The faults are in the transaction filter `noEmptyStruck`: in a table without outer `|` the code block still comes back, and one kind of drag loses a letter of the user's text.

| Severity | Findings |
| --- | --- |
| high | none |
| medium | F1, F2 |
| low | F3, F4, F5, F6, F7, F8 |

| Check | Result |
| --- | --- |
| `npm test` | green: 5689 passed, 672 skipped |
| `npm run lint` | green |
| `npm --prefix test run typecheck` | green |
| `npm run check:page` | green |
| `npm run test:all` | not run, as agreed |

## Spec compliance checklist

| Requirement | Result |
| --- | --- |
| The hand shows only while a click would open the link; click and hand use the same check | met |
| The hand goes away with the key, another key, or the focus of the window | met |
| `destroy` removes the listeners and the attribute | met by reading; no automated test (F8) |
| Bold, Italic, Struck and Code write behind the signs of the line, or into the first cell | met for the examples; F4, F5 and F6 are inputs beside them |
| Link and Image write behind the signs too (decision) | met |
| In front of the signs of a line that begins a code block or HTML, the buttons do nothing (decision) | met; directly behind the signs they still break the block (F5) |
| Struck at the start of a line writes a selected space | met |
| The other buttons on the placeholder; the space goes with the sign of Struck (decision) | met; F3 for a line that begins with `~` |
| If the user deletes all text between the signs, the signs go too, "in whatever way" | **not met** in a table without outer `\|` (F1) and in front of another `~` (F3) |
| The filter leaves code, HTML, front matter, undo, redo, outside changes and a composing input method alone | met |
| The filter changes nothing but the four signs | **not met** for a drop between them (F2) |
| A bar on each line of a quote, `>` only in touched lines, only the visible part searched | met |
| Font of equal width for a table that is not drawn, also in a quote or a list | met |
| The exception for Struck is gone from the sweep; an item with an indented paragraph is in its text | met |

## Findings

### F1 (medium, fixed): In a table without outer pipes, deleting brings the code block back

`src/editor/commands.js:615`, the check `isKept(blockAt(state, from))` in `noEmptyStruck`.

`isKept` is also true for a table. The specification names only code, HTML and front matter as exceptions. The text of a table row that does not start with `|` begins at the start of the line, so Struck writes its placeholder there, but the filter then does nothing.

Input: the table below, cursor in front of `c`, then Struck, `x`, Backspace.

```text
a | b
--- | ---
c | d
e | f

end
```

Result: `~~~~c | d`. The parser reads a `FencedCode` from there to the end of the document: the table breaks and all text below shows as code. This is the bug that this change repairs. Tried in Node and in the page in Chromium. Deleting the placeholder at once, a word that was struck before, the header row, and such a table in a quote all give the same result.

**Proposal:** let the filter also work in tables, for example with `block.name !== 'Table'` as in `behindSigns`. Add an example to `View.StruckAtLineStart`.

### F2 (medium, fixed): Dropping dragged text between two signs of Struck loses letters

`src/editor/commands.js:609-620`, `noEmptyStruck`.

For a drag, CodeMirror sends one transaction with the deletion and the insertion (`move.drop`). The filter looks at the deletion and at the old text around it. It then removes the four characters around that place in the **new** text, without a check that they are still the four signs.

Input: `~~word~~ bcd`, select `word`, drag it and drop it between the two closing `~`, one character to the right of the word.

Result: `ord~ bcd`. The `w` is gone without a message. Expected: `~~~word~ bcd`, the plain result of the drop. With one letter, `~~a~~ bcd`, the whole text is lost: `~ bcd`. A drop between the two opening signs loses letters too. Tried with the real mouse in Chromium, and in Node. Undo brings the text back, because it is one step.

**Proposal:** remove the signs only if the four characters around the place in `transaction.newDoc` are `~~~~`. Add an example with a drag; none exists (F8).

### F3 (low, fixed): Struck in front of text that begins with `~` still opens a code block

`src/editor/commands.js:614` (the pattern wants exactly two `~` on each side) and `src/editor/commands.js:530` (`placeholder` wants the same signs on both sides and nothing more).

Input: `~~b~~ c`, cursor at the start of the line, Struck. The text is now `~~ ~~~~b~~ c` with the space selected.

- Backspace, or a letter and then Backspace, gives `~~~~~~b~~ c`. That is the start of a code block, and all text below shows as code.
- A second click on Struck does nothing, although the space is a placeholder.

The first two were tried in Node and in the page. The same happens in a list item, and in front of a single `~`.

**Proposal:** drop the condition on the character behind the four signs, and let `placeholder` accept more signs behind the space than in front of it. The second part needs a trial with `~~a~~ ~~b~~`, which must stay as it is. If the repair costs too much, the backlog is a fair place: the input is rare.

### F4 (low, fixed): Signs that are not signs move the place of writing

`src/editor/commands.js:430` (`SIGNS`) and `src/editor/commands.js:446` (`behindSigns`).

`SIGNS` reads only the text of the line, not the syntax tree. Some lines begin like a list item but are none:

| Input (`^` is the cursor) | Bold, then `x` | Expected |
| --- | --- | --- |
| `foo\n^2. bar`, a wrapped paragraph | `foo\n2. **x**bar` | `foo\n**x**2. bar` |
| `He was born in\n^1986. That was …` | `1986. **x**That was …` | `**x**1986. That was …` |
| `^- - -`, a horizontal line | `- - -**x**`, two nested list items | no list |

Before this change, the text was written at the cursor. No other line is damaged.

**Proposal:** go behind the signs only if the tree has a `ListItem`, `Blockquote` or heading that starts in this line; or accept it and write it down as a known limit. `itemOf` has the same weakness for other commands.

### F5 (low, fixed): Directly behind the signs, a button still breaks a code block or HTML

`src/editor/commands.js:454-455`, the order of the two last lines of `behindSigns`.

In front of the signs the buttons do nothing if the line holds code or HTML. With the cursor directly behind them, the place for the check of `noFormatting` still belongs to the item, and `behindSigns` returns this place before it looks at the block.

Input: an item with a code block, cursor directly in front of its three backticks, Bold. Result: `- ****` and the backticks. The opening fence turns into text, and the closing fence opens a new code block, so all lines below it change. The same happens with `> ^<div>`, and with the cursor in front of the four spaces of an indented code block. Tried in Node. `origin/main` does the same, so this is not new, but it belongs to the class of bug that task 3 describes.

**Proposal:** check `isKept(block) && block.name !== 'Table'` before `at >= line.from + start`. Put an item that begins with a fence into the text of the sweep.

### F6 (low, fixed): An item or heading whose sign has no space behind it is broken

`src/editor/commands.js:455`.

Input: `- a\n^-\n- c` (an empty item without a space, as editors leave it that cut off spaces at the end of a line), Bold, `x`. Result: `-**x**`, which is text of the item above, not an item. `^#` gives `#**x**`, which is no heading. The specification says that the line stays an item. Before this change, the line was broken in another way.

**Proposal:** insert a space first if the character in front of the place is a sign of a list or a heading. Or accept it as a known limit.

### F7 (low, fixed): `placeholder` is slow in a line with a very long row of signs

`src/editor/commands.js:528`, `/[~*`]*$/` over the whole text in front of the selection.

The pattern starts again at each sign. For a line with 100,000 `*`, then `x` and a selected space, one click on Struck took 2.5 seconds in Node (`origin/main`: 1.4 ms). Text that people write has no such line. The other new patterns took at most about 0.1 seconds on lines of up to 120,000 characters.

**Proposal:** look only at the last characters in front of the space, for example 10. More than 6 signs cannot be a placeholder.

### F8 (low, fixed): Two parts of the change have no test that turns red

- **`move` in the filter** (`src/editor/commands.js:610`): without it, all 617 tests of the changed rules stay green. A drag is named in `spec.md` section 3 and in the decision of task 5, but no example has one. F2 was hidden by this gap.
- **`destroy` of the hand** (`src/editor/linkMouse.js:65-68`): with the listeners left on the window, all these tests stay green. `todo.md` says so openly: a trial in Node was used. Today a page makes the editor once, so the risk is small.

**Proposal:** an example with a drag, together with the repair of F2. For `destroy`, a small test, or accept the trial.

### F9 (low, fixed): Struck in an empty item directly under a paragraph writes a code block again

`src/editor/commands.js:461-464` (`atStartOfText` now uses `startBehindSigns`), used at `src/editor/commands.js:601`.

The parser takes no list sign in an empty item that cannot interrupt a paragraph. `atStartOfText` then says that text stands in front of the cursor, so Struck writes no space. With the four signs behind it, the sign becomes a list item and the signs open a code block in it.

Input: `a\n1. ^`, Struck. Result: `a\n1. ~~~~`, which the parser reads as a `FencedCode` in the item; indented lines below it show as code too. A second click does nothing, and Backspace leaves `~~~`. The same with `* `, `+ ` and `- `, also under the text of an item. Typing a word at once repairs it. Tried in Node. HEAD `906323c` wrote `~~ ~~` with the space selected here (tried in Node), so the repair of F4 brought this in.

**Proposal:** for Struck, also write the space if only signs by `startOfText` stand in front of the cursor and nothing stands behind it. Add an example to `View.StruckAtLineStart`.

### F10 (low, fixed): The new exception of the sweep hides more than the backlog says

`test/support/sweep.ts:126` and `:129`, `known`.

For Table, Line and Shift+Tab in an item that begins with a code block, all checks for changed lines and kinds are off, in the whole document. In `MIXED_DOCUMENT`, Table and Line at the start of the fence line split the code block: the closing fence opens a new one, and the lines down to the next fence turn into code. The backlog describes this effect for Shift+Tab. For Table and Line it only says that lines leave the item.

Input: `- ~~~\n  x\n  ~~~\n\ntail`, cursor at the start, Line. Result: `- ~~~\n\n---\n\n  x\n  ~~~\n\ntail`, and `tail` is code. Tried in Node. The command is not changed by this work.

**Proposal:** add the effect to the backlog entry about Table and Line, or repair it there and take `known` out.

## Re-review

2026-12-29, the uncommitted diff against `906323c` with `test/support/linkMouse.test.ts`. Trials in Node with the real parser and `commands.js`.

- F1 to F6: the inputs of the findings give the expected text now. F2 also for the one-letter word and for a drop between the opening signs.
- F7: the line with 100,000 `*` takes under 1 ms.
- F8: with the clean-up taken out of a copy of `linkMouse.js`, 7 listeners stay, so the new test turns red. The drag examples were checked by reading and run green.
- Also tried: empty lines and items, checkboxes, nested quotes and lists, underlined headings, tables in quotes and items, the end of the document, selections, the buttons on a placeholder. New: F9.
- Not tried: a large document that is not parsed up to the cursor; the new examples against the code without each repair.
- `npm test`: 5752 passed, 672 skipped. `npm run lint` and the type check of the tests: green. `npm run test:all` not run.
- The manual check's step 3 (Struck) touches changed code: offer to run it again.
- F9 and F10 were repaired after this re-review (task 14). The main session checked them, not a reviewer: the example for F9 is red without the repair, and `npm run test:all` passes.

## Were the tests red with the fault?

Each fault below was put into a copy of the repository, one at a time. Then the rules `Link.HandShown`, `View.ToolbarWorks`, `View.StruckAtLineStart`, `View.QuoteLinesMarked`, `View.TableSourceFont` and `File.OnlyEditChanged` (the sweep) ran.

| Task | Fault put in | Result |
| --- | --- | --- |
| 2 | no style; no `blur`; no `mousemove`; no `keyup`; hand with any Ctrl or Cmd | each red |
| 2 | listeners stay after `destroy` | **green** (F8) |
| 3 | write in front of the signs | red, also the sweep |
| 3 | no first cell; write in front of a code block in an item | each red |
| 3, 6 | Link and Image in front of the signs | red, also the sweep |
| 4 | no space | red, also the sweep |
| 4 | space everywhere; no placeholder; no check for the space between two struck words; plain count of `*`; space kept without Struck | each red |
| 5 | no filter | red; the sweep stays green, as known |
| 5 | filter also in code, HTML and front matter; in the middle of a line; for all events | each red |
| 5 | filter without `move` | **green** (F8) |
| 7 | the signs inside the element are not drawn | red |
| 7 | the check `inner.from >= from` in `quiet` is gone | **green**; by reading, the view is the same without it: the first sign would only be drawn twice in `><div>`, a quote without a space |
| 8 | a table in a quote or a list keeps the font of the text | red |

**Check for the class of the bug:** it exists (`test/support/sweep.ts`) and is red without the repairs of tasks 3 and 4. `withOwnParagraph` lets through only the paragraph of an item with its cursor in it, and not for the buttons for text, links and images. What the sweep cannot find: faults that need two steps (F1, F3), and starts of a line that its text does not have (F1, F5).

## Checked and fine

- **Listeners of the hand:** all four on the window are removed with the same arguments as they were added. AltGr, Shift, Alt and the Mac are covered by the same check as the click.
- **Attribute on the editor:** nothing else writes it.
- **Undo:** the signs that the filter removes are in the same step as the deletion.
- **Read-only views:** `noFormatting` stops the buttons, and nothing in the filter starts a change by itself.
- **Several edits in one transaction:** each place is mapped into the new text correctly. The one fault is F2.
- **Other callers of `startOfText`:** a selection in a quote inside a list now starts behind the `>` (better than before); the heading buttons on an underlined heading stay the same.
- **Buttons on the placeholder:** Struck, Bold, Italic and Code in different orders gave valid Markdown. With Code on it, the other buttons do nothing, as everywhere in inline code.
- **Text in more than one formatting:** after deleting the letter in `~~**a**~~`, the text `~~****~~` stays. It is plain text and changes no other line.
- **Drawing of the quote:** `quiet` finds the signs at any depth and not the one in front of the element, so no line gets two bars. Its search in the syntax tree is fast: under 1 ms for 600 HTML tags at the end of a document with 20,000 paragraphs, and about 1 ms for 3,000 characters of a quoted table with 20,000 rows.
- **Row of dashes in a table:** Bold in front of it breaks the table, as the specification says.
- **Documents:** the entries in `plans-issues.md`, the overview and the sentence in the user guide fit the code.

## Not checked

- `npm run test:all` and `npm run probe`; VS Code itself; a Mac; a real input method.
- The look in a light and a dark theme. Only the manual check covers it.
- A drag between two views, and a drag that VS Code handles.
- Redo together with the filter was only read.

## Manual check

It ran on 2026-12-29 with the user in the test copy of VS Code (`manual-check.md`). All four steps did what was expected: the hand with the key, the hand while the focus is elsewhere, Struck with typing and deleting, and the quoted table in both themes. Link and Image changed after it; no step covers them, but automated examples do. If F1, F2 or F3 is repaired, step 3 touches that code, so offer to run it again.

## Recommended follow-ups

1. Repair F1 and F2 in the filter, each with an example. Both are small changes in one function.
2. Repair F5 with them: one line changes its place.
3. Decide on F3, F4, F6 and F7: repair, or backlog.
4. For the backlog, not part of this change: the heading buttons read the start of a line with `itemOf`, not with `startOfText`. "Heading 1" on `- > a` gives `- # > a`, and the quote is gone. The file now has three patterns for the start of a line (`ITEM`, `QUOTE`, `SIGNS`).

## Diagrams of the as-built design

The states of the hand are as in the specification. The diagram of the button has two more branches than the specification: the line that holds code or HTML (decision in `todo.md`), and the order of the checks.

```plantuml
@startuml
!include ../style.puml
title As built: a formatting button (format in commands.js)
start
if (Read-only, or the cursor is in code or HTML?) then (yes)
  :Do nothing;
  stop
endif
if (Is something selected?) then (no)
  :behindSigns: find the place behind\nthe signs, or in the first cell;
  note right
    F4: also for lines that only
    look like a list item
    F5: directly behind the signs,
    code and HTML are not seen
  end note
  if (In front of the signs of\na line with code or HTML?) then (yes)
    :Do nothing;
  elseif (Between two such signs?) then (yes)
    :Remove the signs;
  elseif (Struck at the start of the text?) then (yes)
    :Write the signs with a selected space;
  else (no)
    :Write the signs;
  endif
elseif (Is it the space of a placeholder?) then (yes)
  :Add or remove this sign around the space;
  note right
    F3: not found if another
    sign follows
  end note
else (no)
  :Format each selected part;
endif
stop
@enduml
```

```plantuml
@startuml
!include ../style.puml
title As built: a deletion and the filter noEmptyStruck
actor User
participant "CodeMirror" as CM
participant "noEmptyStruck" as Filter
User -> CM : delete, cut or drag
CM -> Filter : transaction
alt not a deletion or a move by the user
  Filter --> CM : unchanged
else text stays between the signs,\nor the place is not the start of a line
  Filter --> CM : unchanged
else the place is in code, HTML, front matter or a table
  Filter --> CM : unchanged
  note right of Filter : F1: the specification\ndoes not name tables
else
  Filter --> CM : also remove four characters,\nin the same undo step
  note right of Filter : F2: does not check that these\nare still the signs
end
CM --> User : new text
@enduml
```
