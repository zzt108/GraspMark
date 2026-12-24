# QA review: Editor replacement (Milestone 1a)

Reviewed on 2026-12-24 by a sub-agent that did not write the feature. Reviewed: `git diff main...HEAD` on `milestone-1a` (commit `9e9ac26`), against `spec.md`.

## Summary and verdict

This part describes commit `9e9ac26`. For the state after the fixes see "Re-review after follow-ups" and "Second re-review" below.

**Needs changes before the merge.** The design holds: the text in the editor is the text of the file, the host replaces only the smallest range, and undo and shortcuts stay apart from VS Code. No case was found in which opening, showing or plain typing changes other text.

Two defects can still put text in the wrong place or delete text without the user noticing. Both were seen in the real VS Code with the current package, and no test covers them.

| No. | Severity | Finding | After the follow-ups |
| --- | --- | --- | --- |
| F1 | high | A click that leaves a table selects text; the next key deletes it | fixed |
| F2 | high | A save that changes two places moves the cursor, and undo loses the last typing | fixed; rare rests in F23 |
| F3 | medium | Buttons on a selection rearrange the code blocks and tables inside it | fixed; side effect F20, rest F24 |
| F4 | medium | In an empty document the buttons and formatting shortcuts do nothing | fixed |
| F5 | medium | A new item that turns 9 into 10 takes the nested list out of that item | fixed for nested lists; side effect F21, rest F22 |
| F6 | medium | Enter in a quoted list renumbers the list of the next quote | fixed |
| F7 | medium | Enter at the very start of an item or quote nests it | fixed; rest F26 |
| F8 | medium | Tests: the cases above are missing, and one rule half cannot catch a loss | fixed |
| F18 | high | Typed text directly above a table is lost | fixed |
| F19-F21 | medium | Side effects of the first fixes | fixed; rests of F20 in F28 |
| F22 | low | A quote is not moved when 9 becomes 10 | partly open |
| F27 | medium | Letters typed inside a hidden list sign come out in reverse | new, older than the fixes |
| F23-F26, F28-F30 | low | See the two re-reviews | open |
| F9-F16 | low | See below | not asked for; F12 only partly better, see F19 |

### Results of the checks

| Check | Result |
| --- | --- |
| `npm test` | passed: 772 passed, 264 skipped (`@slow`), 0 known failures |
| `npm run test:all` | passed: 1038 passed, 1 known failure (unsaved outside change, Milestone 1b), 78 s; it also builds the production package |
| `npm run lint`, type check of the tests | clean |
| Tracked files changed by the runs | none |
| `graspmark-0.1.3.vsix` in the root | same content as the package that `test:all` built |

### Guided manual check

It ran on 2026-12-24, see `manual-check.md`. All five steps are OK: four by the user's word, step 4 checked with `git diff`. It gave one finding, unwanted empty links from Ctrl+K. The shortcut was removed afterwards; the user confirmed the cause and then saw the dark theme. The five steps were not repeated on the changed code, only the automatic tests were. The change is small, so that is acceptable.

The manual check did not catch F1, F2 and F4. Step 5 (automatic saving with `files.trimTrailingWhitespace`) looked for a lost space, not for a moved cursor.

Main session check (2026-12-24): F1 to F8 hold on reading the code at the named lines. The main session did not reproduce them again.

## Findings

"Chromium" means the project's built page in Playwright's Chromium; "VS Code" means the package in the test copy 1.151.1; "commands" means the real `commands.js` on an editor state in Node.

### High

**F1. A click that leaves a table selects text; the next key deletes it.** `src/editor/tables.js:195-200`

- Input: a table with 12 rows and paragraphs below it. Click a cell, then click into a paragraph below while the mouse moves one pixel, then type `Z`.
- Result: several lines are selected, and `Z` replaces them. In VS Code, a click into `line3 some words here` made the saved file lose the whole paragraph `line2 some words here` and the start of `line3`. In Chromium it also happened with 2 and 6 rows. A click without any movement is fine.
- Cause: `preview.js` keeps the drawing while the mouse button is down, but the table field does not. The table is drawn again on the press, the text below moves, and the mouse is over another line when it is released.
- Spec: section 3, "While the mouse button is down, the drawing stays as it is ... a click would select letters". Dragging over a table has the same cause: the end of the selection was two paragraphs too low.
- Reproduced: Chromium and VS Code.

**F2. A save that changes two places moves the cursor, and undo loses the last typing.** `src/editor/editor.js:69-75`, `src/textChange.ts:20`

- Input: `files.trimTrailingWhitespace` on; `a··`, `middle word`, `b··` (`·` is a space). Type `XY` behind `middle word`, save, type `Q`, save.
- Result: the file holds `aQ`, `middle wordXY`, `b`. The `Q` went into another paragraph. Three times Ctrl+Z takes back `Q` but never `XY`.
- Cause: `smallestChange` gives one range from the first to the last difference. The page replaces everything between them, with the cursor and the typed text inside.
- It needs any save or outside edit that changes a place above and one below the cursor: trimming, a formatter on save, or another program that edits the file.
- The code does what the spec says ("the same kind of small change"), so the spec has the gap. It may also explain the backlog entry "The cursor can jump to the start after a save" (not checked).
- Reproduced: Chromium and VS Code.

### Medium

**F3. Buttons on a selection rearrange the code blocks and tables inside it.** `src/editor/commands.js:384`, `:488`, `:528`, `:559`, `:591`

- Every command checks only the block at the start of the selection.
- Input: a paragraph, a Python code block and a paragraph, all selected, then "Bullet list". Result: the code becomes a list item and **loses its indents** (`:504-508`). Pressing the button again does not bring them back; one Ctrl+Z does.
- With "Heading 2" every code line gets `##`. With "Bold" the fences become `` **``` `` and the block breaks. "Code block" puts a fence around a fence. A table in the selection becomes a list item, or gets `**` around it.
- Spec: inside code the formatting buttons do nothing; in a table, front matter or HTML the block buttons do nothing.
- Medium and not high, because the user pressed the button, sees the result and can undo it in one step.
- Reproduced: commands.

**F4. In an empty document the buttons and formatting shortcuts do nothing.** `src/editor/commands.js:91`

- Input: an empty file; Bold, Bullet list, Table, Quote, Code block, Ctrl+B. Result: nothing happens. The same when the first line is empty and the cursor is in it.
- Cause: without front matter `frontMatterEnd` returns 0, and the end of an empty first line is also 0, so the line counts as front matter.
- Reproduced: Chromium; Bold and Bullet list also in VS Code.

**F5. A new item that turns 9 into 10 takes the nested list out of that item.** `src/editor/commands.js:60-70`, `:119`

- Input: `8. a`, `9. x`, `···- child`; Enter behind `a`. Result: `10. x`, `···- child`. Under `10. ` a nested item needs four spaces, so `child` becomes a list of its own.
- The text stays, but the structure of a place the user did not touch changes.
- Reproduced: Chromium (the drawn level changes) and the syntax tree.

**F6. Enter in a quoted list renumbers the list of the next quote.** `src/editor/commands.js:39-51`

- Input: `> 3. a`, `> 4. b`, empty line, `> 1. c`, `> 2. d`; Enter behind `b`. Result: the second quote becomes `> 6. c`, `> 7. d`.
- Cause: `siblings` skips empty lines, also those without `>` that end a quote.
- Spec: only "the items after it in the same list"; so it breaks `File.OnlyEditChanged`.
- Reproduced: commands.

**F7. Enter at the very start of an item or quote nests it.** `src/editor/commands.js:177-185`, `:214`

- Input: `- two`, Home, Enter. Result: an empty line and `- - two`. With `> one`: an empty line, `>`, `> > one`.
- Home goes in front of the hidden sign, so this is an easy way to try to add an item above.
- Reproduced: Chromium.

**F8. Missing and weak tests.**

- No test covers F1 to F7. The most important ones: a mouse press that moves while a table is left (`View.TableDrawn`), a received text with two changes around the cursor (`File.EditReachesFile` or `File.UndoRestores`), an empty document (`View.ToolbarWorks`), a selection over several kinds of block.
- `RoundTrip.BytesKept`, "Every document of the project goes through the view unchanged" (`RoundTrip.steps.ts:52`) only puts a text into CodeMirror and reads it back, without an edit. It can hardly fail. The slow half, with a typed letter and the saved bytes, is the real check.

### Low

- **F9. A heading over a selection breaks an underlined heading that is not first** (`commands.js:601-609`): `para`, `Title`, `===` selected, Heading 3 gives `### ===`. The spec wants the underline gone. Commands.
- **F10. Enter behind a line written as `* * *` or `- - -` writes a new list item** (`commands.js:6`, `:170`). The same check takes a wrapped line such as `14. bar` for an item. Commands.
- **F11. Shift+Tab in a code block inside a list can move the code out of the list** (`commands.js:305`): it takes up to four spaces, also those that belong to the item. "Code block" on a fence that starts right behind `- ` also removes the `- ` (`:563`). Commands.
- **F12. After dragging text with the mouse the drawing stands still until the next click** (`preview.js:353-360`): the browser sends no `mouseup` after a drop, so `pressed` stays true. `**new**` typed afterwards kept its signs; without the drag they were hidden. Chromium.
- **F13. One very large table makes every key slow, also outside it** (`tables.js:150`, `:195-200`): all tables are built again for every key and cursor move, and the search for a cell grows with the square of the table. In Chromium, without the host: 135 KB (2,000 rows) 96 ms, 417 KB (6,000 rows) about 1.1 s. 60 small tables: 5-7 ms.
- **F14. The cursor is invisible inside the sign of a list item** (`preview.js:239`): behind `- [ ] `, Arrow Left needs about six presses without a visible cursor, and Backspace there deletes a hidden character (`- [] two`). Chromium.
- **F15. A document that starts with a `---` line as a rule** counts as front matter up to the next `---` (`preview.js:81`): grey, and the buttons do nothing. Tables in it are still drawn, because `tables.js` does not know front matter. Chromium.
- **F16. `drawnTableAt` is not used** (`tables.js:206`). Read.

- **F17. Arrow Left from the line behind a table goes to the start of its last row, not to the end** (`tables.js:224`). Low; found by the main session while fixing F8. Read, and seen in a test.

## Re-review after follow-ups

2026-12-24, by a sub-agent that did not write the fixes. Reviewed: the uncommitted changes on top of `9e9ac26`, and the code that calls them.

**Verdict: F1 to F8 are fixed, but the branch still needs changes before the merge.** F18 loses typed text without a sign of it; it is older than the fixes. F19, F20 and F21 are side effects of the fixes.

| Check | Result |
| --- | --- |
| `npm test` | passed: 882 passed, 264 skipped (`@slow`), 0 known failures |
| `npm run test:all` | passed: 1148 passed, 1 known failure (the same as before), 76 s |
| `npm run lint`, type check of the tests | clean |

### F1 to F8

| No. | State | Checked with |
| --- | --- | --- |
| F1 | fixed | Chromium: tables with 2, 6 and 12 rows, click below and above with one pixel of movement, dragging over text below a table; VS Code: the click below 12 rows |
| F2 | fixed | the review's input in Chromium and VS Code, with undo. `smallestChanges`: 300,000 random pairs, all gave the new text, none cut a CRLF; 460 KB in at most 35 ms |
| F3 | fixed | all buttons over paragraphs, code, table, HTML and indented code; pressed twice gives the old text for list, quote and bold. 4,000 random documents for each button: no exception, and no lost letters apart from the language name of a fence that "Code block" takes away |
| F4 | fixed | all buttons in an empty document; front matter is still left alone |
| F5 | fixed | nested lists, paragraphs, code and tables in the item, inside a quote, 9 to 10 and 99 to 100 |
| F6 | fixed | the review's input, nested quotes, a list with `>` lines between its items |
| F7 | fixed | items, tasks, numbers, nested items and quotes, headings in quotes |
| F8 | fixed | the new examples cover F1 to F7; the `.doc/` half of `RoundTrip.BytesKept` now types a letter |

### New findings

**F18 (fixed). High: what is typed in the line directly above a drawn table is lost.** `node_modules/@codemirror/view/dist/index.js:4251` (6.44.4, the version in `package.json:101`), reached through the block drawing in `src/editor/tables.js`

- Input: `alpha`, empty line, a table. Cursor in the empty line, by key or click; type `QRS`; save.
- Result: in VS Code the view **shows** `QRS`, but the saved file does not have it. In Chromium each key gives `RangeError: Invalid array length`. The same for pasted text, for an empty first line above a table, and for a heading directly above a table (`# head`), also in the middle of its text. Enter first, then typing, works, because the cursor is then not directly above the table.
- Cause: `isAtDocEnd` in CodeMirror looks at what follows the line. If that is a drawn block, its loop never moves on and fills a list until it breaks.
- Not caused by the fixes: the editor of `9e9ac26` does the same. The first review missed it, and no test types there.
- Idea: another version of `@codemirror/view`, if one has this repaired (not checked), and an example in `File.EditReachesFile`.
- Reproduced: Chromium and VS Code.

**F19 (fixed). Medium: after dragged text is dropped on another line, the drawing stands still until the next click; now tables too.** `src/editor/mouse.js:24-25`

- Input: `moved`, `middle`, a table. Select `moved`, drag it behind `middle`. Then type `**new**`: its signs stay visible.
- Then Arrow Down, Arrow Down, Arrow Right and `QR`: the table does not open, and `QR` lands **below** the table. With `9e9ac26` the table opened, so for tables this is new.
- Cause: the drop takes the dragged line out of the page. `dragend` then goes to an element that is no longer part of it and never reaches the document. The new example drags within one line, where it does arrive.
- Released outside the window, Escape during a drag, typing and received texts while the button is held: all fine.
- Idea: also release on `drop`, and on a mouse move without a pressed button.
- Reproduced: Chromium (events recorded); the visible signs also in VS Code.

**F20 (fixed, rests in F28). Medium: changing the kind of a list pushes code and tables out of its items.** `src/editor/commands.js:539`, `:549`

- Input: `- a`, `··` and a code fence with code, `- b`; "Numbered list" with the cursor in `a` or all selected. Result: `1. a`, but the fence keeps two spaces. `1. ` needs three, so the code is no longer part of the item, and the list is cut in two. The same with a table in the item.
- Side effect of F3: `9e9ac26` moved the code along correctly (`···` and the fence) when it follows the item without an empty line.
- Reproduced: commands and the syntax tree, old and new compared.

**F21 (fixed). Medium: an item that turns 10 into 9 loses its nested list if that is indented with a tab.** `src/editor/commands.js:79`

- Input: `8. a`, `9. b`, `10. c`, tab and `- child`; Tab or Backspace at the start of `b`. Result: `9. c`, `- child`: the tab is gone, and `child` is a list of its own. The same for a paragraph with a tab.
- Cause: one column less is taken as one character less, and that is the whole tab.
- Side effect of F5: `9e9ac26` left the tab, which was right.
- Reproduced: commands and the syntax tree, old and new compared.

Low:

- **F22 (partly open, see the second re-review). A quote inside an item is not moved when 9 becomes 10** (`commands.js:76`): `8. a`, `9. x`, `···> q`; Enter behind `a` takes the quote out of the item, and the quote takes in a following `10. y`. A rest of F5; not new. Commands and syntax tree.
- **F23. Rests of F2** (`textChange.ts:36`, `:118`): the cursor still jumps, and undo loses the typing, when a formatter adds a line next to the cursor's line and also changes that line (`# t`, `middleXY··` becomes `# t`, empty line, `middleXY`), and when a save trims more than 1,000 lines. Chromium.
- **F24. Bold over several rows inside one table breaks it** (`commands.js:420`): the whole table selected, without the line end behind it, gives `**` in front of the first row and behind the last one. Not new. Commands.
- **F25. Buttons are very slow on a large selection if the first line is `---` and no second one follows** (`commands.js:136`): the search for the end of the front matter runs again for every line. Everything selected, Bold: 100 KB 4 s (Quote 12 s), 500 KB 150 s; before the fixes under 0.1 s. Commands.
- **F26. Enter at the start of an item directly below a paragraph** (`commands.js:176`): `para`, `- two` gives `para`, `- `, `- two`. Until something is typed in the new item, Markdown reads `- ` as an underline, and `para` shows as a heading. It happens to the text of the item above a first nested item, too. Syntax tree.

### Not checked

- F20 to F22 and F24 to F26 in Chromium and VS Code; they do not depend on the page.
- Automatic saving; F2 was tried with Ctrl+S.
- macOS, Linux, touch, input methods, and how it looks.
- Whether the new examples fail without the fixes; `todo.md` says they were seen failing.
- The manual check was not repeated. Its steps 2 (table) and 5 (saving while typing) touch changed code.

## Second re-review (F18 to F22)

2026-12-24, by a sub-agent that did not write the fixes. Reviewed: the uncommitted changes on top of `996db95`, and the code that calls them.

**Verdict: F18, F19, F20 and F21 are fixed. F22 is fixed for its input, but still open when Enter is pressed in the item that holds the quote.** Nothing found in this round loses text. F27 puts typed letters in the wrong order; it is older than the fixes.

| Check | Result |
| --- | --- |
| `npm test` | passed: 921 passed, 264 skipped (`@slow`), 0 known failures |
| `npm run test:all` | passed: 1187 passed, 1 known failure, 81 s |
| `npm run lint`, type check of the tests | clean |

| No. | State | Checked with |
| --- | --- | --- |
| F18 | fixed | VS Code: typing in an empty line and in a heading directly above a table, LF and CRLF, saved bytes, undo. Chromium: 11 documents with tables, at every place typing, pasting, an input method, Delete and Backspace (2,810 edits): no error, and no wrong text apart from F27 |
| F19 | fixed | Chromium: drop on another line, below a table, on a table, on the toolbar, on itself, outside the window, as a copy, Escape, and a received text that replaces the dragged line; the review's input opens the table again. VS Code: drop on another line |
| F20 | fixed; rests in F28 | the review's inputs, nested items, tabs, all selected; old and new compared on 6,000 random lists for each list button: no exception, no lost word |
| F21 | fixed | Backspace and Tab, nested list and paragraph with a tab |
| F22 | **partly open** | the review's input, with an empty line, inside a quote: fixed. Enter in the item itself: see below |

**The patch of `@codemirror/view` is correct.** `cur = next` is the step the loop lacks: it goes on behind the drawn block and ends at the next line or at the end of the text. The result is only different where the loop never ended before. The editor in the package of `test:all` is byte for byte the one in `dist/` that the tests use, and it has the patch. The host does not use the library, and only one copy of it is installed. The build stops if the line is not found exactly once.

### Still open and new

**F22, rest. Low: Enter in item 9 takes the quote out of that item.** `src/editor/commands.js:179`, `:83`

- Input: `8. a`, `9. x`, `···> q`, `10. y`; Enter behind `x`, then a letter. Result: `10. ` is new, `···> q` is not moved, falls out of the list and takes in the following `11. y`.
- Cause: `newItem` calls `moveBelonging` on the new, already longer item. Its text column is 4, the quote stands at 3, so the search stops there. Everything below the quote in that item stays behind, too.
- From 99 to 100 this is new: the old code moved a quote with four spaces there.
- Reproduced: commands and the syntax tree, old and new compared.

**F27. Medium: letters typed inside the hidden sign of a list item come out in reverse.** Not in the changed code; belongs to F14 (`preview.js:239`)

- Input: `- item`, cursor at the start of `item`, Arrow Left once, type `Quick`. Result in the editor and in the text sent to the host: `- kciuQitem`. The same for `1. ` and `- [ ] `. An input method leaves its half-finished letters in the text (`- 愛あいあitem`).
- Not caused by the fixes: the editor in `graspmark-0.1.3.vsix` of the root, built before them, does the same.
- Reproduced: Chromium, with pauses between the keys. The input method only with the cursor set by script.

Low:

- **F28. Rests of F20** (`commands.js:84`, `:597-602`), both not new: a list button leaves the quote behind if it follows the item without an empty line (`- a`, `··> q`; Numbered list gives `1. a`, `··>····q`), and leaves code behind a wrapped line without indent (`- a`, `wrapped`, empty line, `··` and a code fence). In both the block falls out of the item. Commands and syntax tree.
- **F29. A tab is too narrow in two places** (`commands.js:88`), not new: `98. a`, `99. x`, tab and `- child`, Enter behind `a`: under `100. ` five columns are needed, and a space in front of the tab adds none. The same inside a quote (`> - a`, `>`, `> ` and a tab, Numbered list). Commands and syntax tree.
- **F30. Tab on an item leaves its quote with the item above** (`commands.js:348`), not new: `- a`, `- b`, `··> q`, Tab in `b`: `b` moves in, `q` now belongs to `a`. Commands and syntax tree.

Note: `graspmark-0.1.3.vsix` in the root is from 05:53 and has none of these fixes. Build it again before the next manual check.

### Not checked

- F20 to F22 and F28 to F30 in Chromium and VS Code; they do not depend on the page. F27 in VS Code.
- F23 to F26: not asked for.
- Whether each new example fails without its fix. The old code gave the wrong result for the inputs of F18 to F22 in the first re-review; here it was compared again for F19 to F22.
- macOS, Linux, touch, real input methods, automatic saving, and how it looks. The manual check was not repeated.

## Spec compliance

| Part of the spec | Result |
| --- | --- |
| Host replaces only the smallest range, LF and CRLF | yes |
| Page applies a received text as a small change, no post back, undo leaves it alone | partly, F2 |
| First text starts a new state; nothing can be typed before it | yes |
| `createMarkdownEditor` as the only interface; tests know CodeMirror only in `editorPage.ts` | yes, apart from the class names in `test/window/realVsCode.ts`, which the spec plans |
| Signs at the cursor, none without focus | yes |
| Drawing stays while the mouse button is down | text yes, tables no: F1 |
| Tables from text nodes, click, arrow keys, drawn again, failure shows source | yes |
| Errors log one fixed line; no document text in logs | yes |
| 14 controls with their results | yes for one block; F3, F4, F9 |
| Enter and Shift+Enter table, Backspace, Tab | every row yes; F5, F6, F7, F10, F11 beside the table |
| Keys of the editor kept from VS Code, others let through, Ctrl+K free | yes |
| Extras of the Markdown package off | yes |
| Packages: exact versions in, the old ones out; build check; `textChange.ts` as input | yes; all 22 are MIT |
| Files to delete and to keep unchanged | yes |
| README, NOTES, overview of the rules | yes; README does not name F2 |
| Speed under 50 ms at 500 KB | the median by a hair (48-49 ms), the worst 65 ms; numbers from `todo.md`, not measured again. Good enough for text, not for one huge table (F13) |
| Page policy unchanged | yes |

Deviations that are fine: the toolbar is a panel of CodeMirror instead of a place in `pageHtml.ts`; Ctrl+K was removed and the spec updated.

Security: no way found to get HTML or script from a document into the page. Tables and icons are built from nodes, scripts need the nonce, and nothing is loaded from outside.

Memory: no leak found. The listener on the page's document is removed with the editor, and the host's save listener with the view.

## Recommended follow-ups

1. Before the merge: F1. Let the table field keep its drawing while the mouse button is down, as `preview.js` does.
2. Before the merge: F2, or the user moves it to Milestone 1b on purpose, with a line in the README. Idea: compare line by line and apply several small changes instead of one range.
3. Before the merge, small: F4 (one condition), F3 (check every block that the selection touches).
4. Each fix with an example that was seen failing first (F8).
5. F5 to F7 now or in the backlog; F9 to F16 in the backlog.

## Not checked

- Input methods (composition), screen readers, high contrast themes, touch.
- macOS and Linux.
- "Undo" in VS Code's menu, two views of one document, an unsaved outside change while typing (Milestone 1b).
- Automatic saving; F2 was reproduced with Ctrl+S.
- Typing speed inside VS Code was not measured again.
- The four sabotage checks were not repeated; `todo.md` says each was seen red.
- How it looks: no screenshots were judged.

A random test of the commands (up to 60,000 runs on small documents) found no exception, no lost letter apart from the address that the link button removes on purpose, and no change that one undo did not take back. It does not see lost spaces, and it does not compare Enter with a selection.

## Diagrams

### The way of an edit, as built

```plantuml
@startuml
title An edit, and what comes back after a save

actor User
participant "Editor" as editor
participant "Page script" as page
participant "Edit queue" as queue
participant "Host" as host
participant "VS Code document" as doc

User -> editor : types a letter
editor -> page : whole text
page -> queue : whole text, number of the edit
queue -> host : newest text
host -> doc : replaces only the smallest range
User -> doc : saves
doc -> doc : may trim or format\nin several places
doc -> host : saved
host -> page : text of the document, number
page -> editor : text, unless it is older than the last edit
editor -> editor : one range from the first\nto the last difference
note right of editor
  F2, not in the spec's diagram:
  with two differences the cursor
  and the last typing are inside
  the replaced range
end note
@enduml
```

### Parts, as built

```plantuml
@startuml
title Who knows what

rectangle "Page" {
  rectangle "Page script" as script
  rectangle "Editor" as editor
  rectangle "Preview" as preview
  rectangle "Tables" as tables
  rectangle "Toolbar\na panel of the editor" as toolbar
  rectangle "Shortcuts" as shortcuts
  rectangle "Commands" as commands
}
rectangle "Host" {
  rectangle "Page sync and edit queue" as sync
  rectangle "Document writer" as writer
}
rectangle "Smallest change" as change

script --> editor
editor --> preview
editor --> tables
editor --> toolbar
editor --> shortcuts
editor --> commands : Enter, Tab, Backspace
toolbar --> commands
shortcuts --> commands
commands --> preview : end of the front matter
script <--> sync
sync --> writer
writer --> change
editor --> change

note bottom of toolbar : Deviation, fine:\nnot a place in the page's HTML
note bottom of tables : F1, F15: knows neither the mouse\nbutton nor the front matter
@enduml
```

### Leaving a table with the mouse

```plantuml
@startuml
title F1: leaving a table with a click

start
:Mouse button goes down on a paragraph below;
:Cursor leaves the table;
if (Spec: drawing stays until the button is released?) then (as specified)
  :Mouse moves one pixel, same place in the text;
  :Button is released, table is drawn;
  :Nothing is selected;
else (as built)
  :Table is drawn at once, the text below moves;
  :Mouse moves one pixel, now over another line;
  :Lines in between are selected;
  :Next key replaces them;
endif
stop
@enduml
```

Main session check (2026-12-24): F18 reproduced in Chromium ("Invalid array length", nothing is posted to the host) for typing in an empty line and in a heading directly above a table; with an empty line between heading and table it does not happen. F19 to F21 hold on reading the code at the named lines and were not reproduced again.

Main session after the second re-review (2026-12-24): the rest of F22 is fixed (`siblings` and `newItem` keep an indented quote inside its item), with an example in `View.EnterWorks` seen failing first; 1193 tests pass, 1 known failure. This last fix was not re-reviewed. F27 reproduced in Chromium (`- kciuQitem`); not asked for yet.

## Third re-review (rest of F22, F27, test follow-ups)

2026-12-24, by a sub-agent that did not write the fixes. Reviewed: `siblings` and `moveBelonging` in `6b0a7a1`, `7f1f2ed`, `230de4b`, and the code that calls them.

**Verdict: F22 is fixed. F27 is fixed for the cursor, but still open for one kind of selection. The new tests can fail, but the sweep of the buttons checks less than its scenario says (F34).** Nothing found is high.

| Check | Result |
| --- | --- |
| `npm test` | passed: 1133 passed, 264 skipped (`@slow`), 0 known failures |
| `npm run test:all` | passed: 1399 passed, 1 known failure (the same as before), 81 s |
| `npm run lint`, type check of the tests | clean |

| No. | State | Checked with (Chromium, built editor) |
| --- | --- | --- |
| F22 | **fixed** | the input of the second re-review, 99 to 100, inside a quote, with empty lines and a paragraph behind the quote, from a further line of the item, Enter at the start of an item, Backspace, Tab and Shift+Tab next to a quote. Side effect: F31; rests with other causes: F32, F33 |
| F27 | **partly open** | cursor: two letters at every place of 10 more lists and blocks (nested on one line, tabs, tasks, in quotes, code in items): all right. Selection: see below. Mouse: click on a sign, dragging into and out of it: right. Checkbox: clicks work while the cursor is inside another sign and without the focus; while the cursor is inside its own sign it shows as `[ ]` |

### Still open and new

**F27, rest. Low: a selection from inside the sign to its start still gives reversed letters.** `src/editor/preview.js:128-130`, used at `:245` and `:264`

- Input: `- item`, cursor at the start of `item`, Arrow Left, Shift+Home (or Shift+Arrow Left), type `Quick`. Result in the editor and in the posted text: `uickQitem`. Right would be `Quick item`. The same for `10. ` and `- [ ] `.
- Cause: `inside` looks only at `range.head`. The head is at the start of the sign, the anchor inside it, so the sign stays hidden.
- When the other end is behind the sign (`- item`, selection from 1 to 3), the letters are in order, but the hidden rest of the sign stays: `- Quicktem`. Harmless.
- Idea: also show the sign when the anchor is inside it.

**F34. Medium (tests): the sweep of the buttons does not see a changed line in another block.** `test/support/sweep.ts:118-121`

- `changedElsewhere` compares only the pairs of lines that are the same in both texts. A line in another block that was changed has no pair, so it is never looked at. Only a lost letter or digit would still show.
- Shown by giving `damageOf` a made-up result of Enter behind `item`: `**bold**` became `bold`, `> quoted` became `quoted`, `# head` became `head`, `10. ten` became `99. ten`, `  fenced` lost its indent. All three lists of damage stay empty.
- So "every other block of the document stays what it was" (`File.OnlyEditChanged`) is not checked, and neither the comments nor `test-quality.md` say so.
- Idea: also require that the lines before and behind the block of the cursor are the same. Tried on the real sweep: 12 of 1,698 results differ, all from "Numbered list" in the list above `8. one`. That one goes on into the next list and turns `8.`, `9.`, `10.` into `2.`, `3.`, `4.`; Markdown reads both as one list then, so it needs a decision or a named exception.

Low:

- **F31. Side effect of the fix of F22: a number behind a quote that does not belong to the list is changed** (`commands.js:58`, `:118`): `9. x`, `10. y`, `···> q`, `11. z`; Enter behind `x` makes `12. z`, although the quote ends the list. The column of the new item is used for all lines below, not only for its own. The old code stopped at the quote.
- **F32. A quote indented with a tab ends the counting** (`commands.js:58`), not new, near F29: `8. a`, `9. x`, tab and `> q`, `10. y`; Enter behind `a` gives `10. x` and again `10. y`. A tab counts as one column.
- **F33. Enter on an empty inner item does not move what follows when the new number is longer** (`commands.js:225-227`), not new: `9. a`, `···- b`, `···- `, `···- z`, `10. c`; Enter in the empty item gives `10. `, and `···- z` falls out of it. With `···> q` in place of `- z`, the quote falls out and `10. c` keeps its number. `leaveList` does not call `moveBelonging`.
- **F35. The harness switches off more than needed** (tests, `test/browser/editorPage.ts:143-148`):
  - `broken` also turns off the comparison of the texts, for the rest of the page. Its comment speaks only of the error line. With the comparison left on, only the example "posting a typed change" fails, as it must; the other four parts and `breakTables` pass.
  - When nothing was posted since the last received text, the last text the page ever posted is accepted, too. A view that ignores a received text would pass this check. Needed only for the tests that send an old text on purpose.
- **F36. "Every kind of block" is not every kind** (tests, `test/support/mixedDocument.ts:1`, `test/features/File.feature:47`): a horizontal rule, indented code, an image, a link definition, a footnote and a comment are missing, although `preview.js` draws them. Typing at every place of a document with these found nothing; the buttons were not tried there. The document of the privacy example has no code, HTML or quote either.

**The exceptions in `sweep.ts`:** the one for `~~~~` is as narrow as it says. Skipping Backspace and Delete, and the block of the cursor, is written down.

### Not checked

- F27 and F31 to F33 in VS Code; input methods; macOS, Linux, touch.
- F31 and F32 against the old build: "old code" is from reading the diff.
- Whether each new example fails without its fix, apart from the comparison of the texts, which was seen red. `test-quality.md` says each was seen red once.

### Main session (2026-12-24)

- F27: the selection case is fixed too; its example was seen red first.
- F34: fixed. The sweep now also reports a changed line of another block; seen red on a Link button that removed `**` elsewhere. The numbers of numbered lists do not count for the Numbered list button: when the new item joins the list below into one list, its numbers follow.
- F31-F33, F35, F36: not verified by the main session (low); open.

