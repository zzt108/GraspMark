# Specification: hand over links, Struck at the start of a line, quoted tables

## 1. Context & Goal

Three small bugs of the formatted view, see the [request](<001 three small bugs.md>) and the [facts](facts.md).

1. **Hand:** the mouse pointer over a link stays the one for text, also while Ctrl is held and a click would open the link.
2. **Struck:** at the start of a line the button writes `~~~~`. Markdown reads this as the start of a code block, so the rest of the document shows as code until a letter is typed.
3. **Quote:** in a table inside a quote, every line from the second on shows its `>` and has no bar.
4. **Buttons in front of a sign** (found in the spec review, added by the user): with the cursor in front of the sign of a list item, Bold writes `****- apple`. The item becomes plain text, and a paragraph below leaves the list. The same happens to a quote, a heading and a table.

Decided by the user on 2026-12-29:

- The hand shows only while Ctrl is held (on a Mac Cmd), as in the plain-text editor of VS Code.
- At the start of a line, Struck writes `~~ ~~` with the space selected. The next letter takes its place. If the user deletes all text between the signs, in whatever way, the signs go too.
- In front of the signs of a list, quote, heading or table, the buttons Bold, Italic, Struck and Code write behind these signs. Today they write in front, and the line stops being a list item or a heading.
- The quote is repaired for every element that shows as grey source, not only for tables.
- A table in a quote or in a list shows in a font with letters of equal width.
- Rules and examples are written (Example Mapping).

Not part of this work: drawing a table inside a quote with rows and columns, and the other points of the backlog entry about the toolbar and Enter.

## 2. Affected Files

| File | Change |
| --- | --- |
| `src/editor/linkMouse.js` | knows whether the keys for opening are held, and marks the editor |
| `src/editor/styles.css` | the hand over a link in a marked editor |
| `src/editor/commands.js` | `format`, `startOfText`, a transaction filter for deletions |
| `src/editor/editor.js` | the filter as an extension |
| `src/editor/preview.js` | `quiet` and `table` |
| `test/features/Link.feature`, `View.feature` and their steps | the rules of section 5 |
| `test/browser/editorPage.ts` | reads the pointer; takes the focus from the window; moves the mouse with a key that the page never saw go down |
| `test/support/sweep.ts` | the exception for Struck goes away; a list item with an indented paragraph comes into the text |
| `.doc/plans-issues.md`, `.doc/rules-overview.md` | the finished entries, the generated overview |

## 3. Architecture & Data Flow

No new file, no message to the host, no setting.

**Hand.** `linkMouse` already has the question "do these keys open a link?" (`asksToOpen`). The same function now also answers for `mousemove`, `keydown` and `keyup` of the window. Its answer goes into a data attribute of the editor's element. One style gives every `[data-address]` inside a marked editor the pointer `pointer`. So the hand and the click cannot disagree. The attribute goes away when the window loses the focus (`blur`). A data attribute and not a class, because CodeMirror writes the class of this element itself.

**Formatting buttons.** In `format`, with nothing selected:

- **In front of the signs of a line** (spaces and the signs of quotes, lists and headings, in any order and number) all four buttons write behind them. In a line of a table that starts with `|`, they write into the first cell. `startOfText` finds the place. Today it knows only quotes, then one list sign, then a heading, so `- > ` and `- - ` are new.
- **At the start of the text of a line,** Struck inserts `~~ ~~` and selects the space. Everywhere else it writes `~~~~` as today.
- **The placeholder** is a selection of exactly one space with the same formatting signs on both sides, in mirrored order. The signs belong to no formatting that ends in front of the space or begins behind it, and `**` counts as Bold, never as Italic. One small function finds it.
- A formatting button on a placeholder takes its sign away if it is one of these signs, else it puts its sign around the space. The space stays selected. When the last sign goes, the space goes too. Without this, Bold after Struck would do nothing, which works today.

**No empty signs at the start of a line.** A transaction filter looks at each deletion by the user. If it removes everything between `~~` and `~~` at the start of the text of a line and puts nothing there, the four signs go too, in the same step of the undo history. This covers all keys, cut and drag in one place. It leaves these alone: code, HTML, front matter, undo, redo, changes from outside, and an input method that is still composing. So Backspace needs no branch of its own, and Delete no command.

If Struck is taken away from the placeholder while Bold or Italic is still there, the space goes too, because `* *` would read as a list. (Decision of Claude, approved by the user, 2026-12-29.)

After the QA review: only signs that the parser takes for signs count, so a wrapped line that begins with `1986. ` keeps its text together. A sign of a list or a heading without a space behind it gets one. In front of code and HTML the buttons do nothing, also directly behind the signs. The filter also works in tables, and only if the four signs still stand together in the new text.

**Decision (user, 2026-12-29):** Link and Image also write behind the signs of the line. **Why:** the wider sweep showed the same fault there, and the function exists. Table, Line, Quote, Code block and Enter in an item with a second paragraph stay in the backlog.

**Quote.** `quiet` makes an element grey and skips its inside. Before it returns, it now draws the `QuoteMark` nodes inside the element, at any depth, with the existing `quoteMark`: the bar on each line, and `>` hidden unless the cursor is in this line. It looks only at the visible part. `table` gives the lines of a table that is not drawn the existing class `cm-table-source`, which has the font.

**Decision (user, 2026-12-29):** the font also applies to a table in a list. **Why:** it shows as source for the same reason, and the code does not tell the two apart today.

## 4. Edge Cases & Risks

- **The key goes down outside the page:** no `keydown` arrives. The next movement of the mouse brings the state of the key. The same holds for a release outside the page.
- **AltGr** is Ctrl and Alt for Windows. `asksToOpen` refuses it already, so there is no hand.
- **A link that leads nowhere** has no `data-address`, so no hand. A box of a web image keeps the hand that it has.
- **Memory:** the listeners of the window have to be removed in `destroy`, as those of the editor are.
- **The placeholder stays** if the user types nothing and leaves: `~~ ~~` is plain text and changes no other line.
- **A space between two formattings,** as in `~~a~~ ~~b~~`, is no placeholder. The button does nothing there, as today.
- **An input method** (such as for Japanese) can empty its own text for a moment. The filter leaves that alone, so `~~~~` can stay until the next letter.
- **The line of a table with the dashes:** a sign written there breaks the table, as today.
- **A line of a quote without `>`** (Markdown still counts it to the quote) gets no bar, as today.
- **Undo:** one Ctrl+Z after the button brings the text back as it was.
- **`****` in an empty line** (Bold) is a horizontal line for Markdown. It changes no other line and stays as it is.
- **A long HTML block or table in a quote** is drawn again with each movement of the cursor. So only the visible part is searched.
- **Two decorations on one line** (`cm-quote` and `cm-table-source`) are both classes, and the bar and the font do not touch each other. To be looked at in a light and a dark theme.

## 5. Verification Strategy — Rules & Examples

All examples run in the fast tests, in Chromium. No slow test is needed: nothing in the host changes.

| Rule ID | State | Feature file |
| --- | --- | --- |
| `Link.HandShown` | New | `Link.feature` |
| `View.StruckAtLineStart` | New | `View.feature` |
| `View.QuoteLinesMarked` | New | `View.feature` |
| `View.TableSourceFont` | New | `View.feature` |
| `View.ToolbarWorks` | Same text, new examples | `View.feature` |

In the texts `\n` is a line end, `·` a space, `^` the cursor, and `[·]` a selected space.

### Rule: Link.HandShown

> While the user holds Ctrl (on a Mac Cmd), the mouse pointer is a hand over each link that leads somewhere, because a click then opens the link. Without the key, the pointer over a link is the one for text.

| The mouse is over | Keys | Pointer |
| --- | --- | --- |
| the text of `[a](b.md)`, in the text and in a drawn table | none | text |
| the same | Ctrl | hand |
| the same | Ctrl, then released | text |
| the same | Ctrl+Shift | text |
| the same | Ctrl+Alt | text |
| `[a]()`, which leads nowhere | Ctrl | text |
| a word beside the link | Ctrl | text |
| the text of `[a](b.md)` | Ctrl, then the window loses the focus | text |
| the text of `[a](b.md)` | Ctrl went down outside the page, then the mouse moves | hand |
| the same, on a Mac | Cmd | hand |
| the same, on a Mac | Ctrl | text |

### Rule: View.StruckAtLineStart

> If the cursor is at the start of a line and nothing is selected, the button "Struck" writes `~~ ~~` with the space selected, and the next typed letter takes the place of the space. Markdown would read `~~~~` there as the start of a code block and show the text below as code. So if the user deletes all text between the signs, the signs go too. Elsewhere in a line the button writes no space.

| Before | Then | After |
| --- | --- | --- |
| `^\n\nb` | Struck | `~~[·]~~\n\nb`, and `b` is still a paragraph |
| `^\n\nb` | Struck, `a` typed | `~~a~~\n\nb` |
| `^word` | Struck, `a` typed | `~~a~~word` |
| `>·^` | Struck, `a` typed | `>·~~a~~` |
| `-·^` | Struck, `a` typed | `-·~~a~~` |
| `^\n\nb` | Struck twice | `\n\nb` |
| `^\n\nb` | Struck, Ctrl+Z | `\n\nb` |
| `^\n\nb` | Struck, Backspace | `\n\nb` |
| `^\n\nb` | Struck, Delete | `\n\nb` |
| `^\n\nb` | Struck, `a` typed, Backspace | `\n\nb` |
| `^\n\nb` | Struck, Ctrl+X | `\n\nb` |
| `^\n\nb` | Struck, ArrowRight, Backspace | `\n\nb` |
| `^\n\nb` | Struck, `ab` typed, Ctrl+Backspace | `\n\nb` |
| `^\n\nb` | Struck, `a` typed, Backspace, Ctrl+Z | `~~a~~\n\nb` |
| `-·>·^` | Struck, `a` typed | `-·>·~~a~~` |
| `~~a~~[·]~~b~~` | Struck | unchanged |
| `^\n\nb` | Struck, Bold, `a` typed | `~~**a**~~\n\nb` |
| `^\n\nb` | Struck, Bold twice, `a` typed | `~~a~~\n\nb` |
| `^\n\nb` | Struck, Bold, Italic, `a` typed | `~~***a***~~\n\nb` |
| `a·^` | Struck | `a·~~^~~`, as today |

The shortcut Ctrl+Shift+X runs the same command. The sweep over all buttons and keys (`test/support/sweep.ts`) covers it when its exception for Struck is gone. This is the check for the class of the bug: a button that changes how other lines read.

### Rule: View.QuoteLinesMarked

> Each line that begins with the `>` of a quote has a bar at its left instead of the `>`, also if the line belongs to a table, HTML or a comment. So the user sees which lines belong to the quote. In the lines with the cursor or the selection, the `>` shows beside the bar.

| The quote holds | Cursor | Expected |
| --- | --- | --- |
| a table of three lines | outside the quote | a bar on each line, no `>` |
| a table of three lines | in its second line | a bar on each line, `>` only in the second line |
| `<div>`, `x`, `</div>` | outside | a bar on each line, no `>` |
| a comment over two lines | outside | a bar on each line, no `>` |
| an image whose Markdown goes over two lines | outside | a bar on each line, no `>` |
| the definition of a link over two lines | outside | a bar on each line, no `>` |
| a table in a quote in a quote | outside | a bar on each line, no `>` |
| a table of three lines | its first two lines are selected | a bar on each line, `>` only in the first two |

### Rule: View.TableSourceFont

> A table that shows as Markdown, also in a quote or in a list, has letters of equal width, so that columns which are aligned in the Markdown also line up in the view.

| The table stands | Cursor | Expected |
| --- | --- | --- |
| in the text | in the table | the font for code |
| in a quote | outside | the font for code |
| in a list item | outside | the font for code |

### Rule: View.ToolbarWorks (new examples)

The text of the rule stays. The cursor stands in front of the signs of the line, and then `x` is typed.

| Before | Button | After |
| --- | --- | --- |
| `^-·c\n\n··d` | Bold | `-·**x**c\n\n··d` |
| `^-·c\n\n··d` | Struck | `-·~~x~~c\n\n··d` |
| `^-·c\n\n··d` | Link | `-·[x]()c\n\n··d` |
| `^-·c\n\n··d` | Image | `-·![](x)c\n\n··d` |
| `^#·Title` | Italic | `#·*x*Title` |
| `^>·quoted` | Code | `` >·`x`quoted `` |
| `^\|·a·\|·b·\|` as the first line of a table | Bold | `\|·**x**a·\|·b·\|` |

Open questions: none.

### Guided manual check

A test reads the style of the pointer, but not what Windows draws. With the user, in the test copy of VS Code, one generated file:

1. Rest the mouse on a link, press and release Ctrl without moving the mouse: the hand comes and goes.
2. Click into the plain text beside the view, hold Ctrl, move the mouse over the link: the hand shows.
3. Press "Struck" in an empty line in the middle of the file, look at the text below, type a word, delete it again letter by letter.
4. Look at a quoted table, in a light and a dark theme.

## 6. Diagrams

```plantuml
@startuml
title When the hand shows
hide empty description
state "Pointer for text" as text
state "Hand over links" as hand
[*] --> text
text --> hand : key goes down, or the mouse\nmoves while the key is held
hand --> text : key goes up, another key joins,\nor the window loses the focus
hand --> hand : click opens the link
@enduml
```

```plantuml
@startuml
title The button Struck without a selection
start
if (Is the space of a Struck\nplaceholder selected?) then (yes)
  :Take the signs and the space away;
elseif (Cursor at the start of a line, in front\nof its text or of its signs?) then (yes)
  :Go behind the signs of the line;
  :Write the signs with a space between them;
  :Select the space;
else (no)
  :Write or remove the signs as today;
endif
stop
@enduml
```
