# Spec review: hand over links, Struck at the start of a line, quoted tables

Reviewed on 2026-12-29 against `main` (`0780ad2`), Phase 1b.

## Summary and verdict

**Needs changes.**

- The designs for the hand and for the quote hold.
- The design for Struck does not remove the bug. It handles only the moment before the first letter, and only two keys. A deleted typo or a cut brings the code block back (F1).
- Struck with the cursor in front of a list sign can still change how other lines read (F2).

A simpler design for F1 replaces the two key commands: one transaction filter that watches every deletion.

## How it was checked

- Read the code and the tests that the spec names.
- Ran throwaway scripts in Node outside the repository: the parser of the editor, the real `commands.js` with the Struck branch of §3 added to a copy, the deletion commands of `@codemirror/commands` (cut and the arrow keys as a change of the state), and `damageOf` of `test/support/sweep.ts`.

## Findings

### F1 (high, fixed): Deleting brings the code block back

`~~~~` at the start of a line appears again as soon as the text between the signs goes away by any way that §3 does not name. Start text `^\n\nb`, then "Struck", then:

| What the user does | Result | Parser |
| --- | --- | --- |
| types `a`, then Backspace (a corrected typo) | `~~~~\n\nb` | `FencedCode` to the end |
| ArrowRight or ArrowLeft, then Backspace or Delete (no selection any more) | `~~~~\n\nb` | the same |
| Ctrl+X | `~~~~\n\nb` | the same |
| Ctrl+Backspace or Ctrl+Delete | `~~~~\n\nb` | the same |
| Shift+Backspace (on a Mac also Ctrl+H, Ctrl+D) | `~~~~\n\nb` | the same |

- Why: `standardKeymap` binds these keys itself (`node_modules/@codemirror/commands/dist/index.js:1702-1703`, `1764-1769`), and `writingKeymap` replaces only the plain Backspace (`src/editor/editor.js:43-49`). Cut and drag are no keys of the editor at all.
- The first row is the likely one. It needs no unusual key.

**Proposal.** A transaction filter in `commands.js` instead of the branch in `backspace` and the new Delete command. It acts on a deletion or a move by the user (not on undo, redo or a change from outside), outside code, HTML and front matter: if nothing would be left between `~~` and `~~` at the start of a line, the four signs go too. This keeps the decision of the user for Backspace and Delete, and covers cut, word deletion and drag.

The case "a typed letter is deleted again" is new for the user. Recommendation: the signs go, the same as for the placeholder. The other choice is that the selected space comes back.

### F2 (medium, fixed): With the cursor in front of the signs, Struck breaks the line and its neighbours

§3 counts column 0 as "start of a line" also when signs follow the cursor. `~~ ~~` then goes in front of them (trial):

| Before | After | Effect |
| --- | --- | --- |
| `^- c\n\n··d` | `~~ ~~- c\n\n··d` | the list is gone, and `d` turns from a part of the item into a paragraph of its own |
| `^# Title` | `~~ ~~# Title` | no heading |
| `^> quoted` | `~~ ~~> quoted` | the line leaves the quote |
| `^\| a \| b \|\n\| - \| - \|` | `~~ ~~\| a \| b \|\n\| - \| - \|` | the table is gone, all of it shows as source |

- The first row also fails the sweep: with a list followed by an indented paragraph, `damageOf` reports `"  d" ListItem>Paragraph → Paragraph`. `MIXED_DOCUMENT` has no such case, so §5 would stay green.
- The Home key leads to column 0, so this is easy to reach.
- `newLine` already solves this for quotes: it first moves the place behind the sign (`src/editor/commands.js:276-277`).

**Proposal.** In front of the signs, Struck writes behind them (`startOfText`, `commands.js:429-432`). In a line of a table that starts with `|`, it writes into the first cell.

### F3 (low, fixed): `startOfText` does not know all starts of a line

"Only spaces and the signs of a quote, a list or a heading" reads like `startOfText`. That function knows quote signs, then one list sign, then a heading (`commands.js:7`, `429-432`). It does not know a quote or a second list behind a list sign.

- Input `- > ^`: `startOfText` gives 2, the cursor is at 4, so the button writes `- > ~~~~`. With `\n  > b\n  > c` below, the parser gives a `FencedCode` that takes these lines.
- Input `- - ^`: the same.

**Proposal.** Say in §3 that signs may come in any order and number, and test the text in front of the cursor for that.

### F4 (medium, fixed): The placeholder also matches the signs of real formattings

The definition is "one space that has the same formatting sign directly on both sides".

- `~~a~~[·]~~b~~` has `~~` on both sides of the space. By §3, "Struck" removes the signs and the space: `~~ab~~`. The space between the two words is lost. Today the button does nothing here (`commands.js:466` drops a part of spaces only).
- §4 accepts this case because "the result is the same as what the button would have written". The button never writes it.
- `*` is also the end of `**`. After "Struck", "Bold" the text is `~~**[·]**~~`. "Italic" now finds "its own sign" and takes one `*` away on each side (`~~*[·]*~~`) instead of adding one.
- Not said: what "Struck" does on `~~**[·]**~~`, where its sign is not directly beside the space. "Puts its signs around the space" would give a second pair of `~~`.

**Proposal.** The signs around a placeholder are not the closing sign of a formatting before the space or the opening sign of one behind it. `**` counts as Bold, never as Italic. A button takes its sign away wherever it stands in the run around the space.

### F5 (low, fixed): The test helpers for `Link.HandShown` are not all there

- "The window loses the focus": `loseFocus` blurs the content element (`test/browser/editorPage.ts:1067-1071`). A `blur` event of an element does not reach a `blur` listener of the window, so this helper does not test the listener. A new helper is needed.
- "Ctrl went down outside the page": `holdKey` (`editorPage.ts:1001`) sends `keydown` to the page, which is the other case. A move of the mouse with Ctrl and without a `keydown` needs a helper of its own.
- §2 names only "reads the pointer".
- The rule names Cmd on a Mac, but no example does. The page for a Mac exists (`Link.feature`, "On a Mac Cmd+click opens the link").

### F6 (low, fixed): `View.QuoteLinesMarked` says more, and less, than the design does

- "Each line of a quote has the bar" is false for a line without `>`, which Markdown still counts to the quote. Input `> | a |\n> | - |\n| 1 |`: the parser puts the third line into the table of the quote and gives it no `QuoteMark`. The same for `> a\nb`.
- "Only the line with the cursor shows its `>`": each line of a selection shows it too, and without the focus none does (`preview.js:105-107`, `116-119`).
- The last example checks the font, which the rule text does not mention.
- The decision "the font also applies to a table in a list" has no example.

## Proposed spec changes

The wording is the user's decision.

For F1, F2 and F3, §3 "Struck":

```diff
-- If only spaces and the signs of a quote, a list or a heading stand between the start of the line and the cursor, Struck inserts `~~ ~~` and selects the space. Everywhere else it writes `~~~~` as today.
+- If the cursor is at the start of a line, Struck inserts `~~ ~~` and selects the space. "Start of a line" means: in front of the text of the line, behind or in front of its signs (spaces and the signs of quotes, lists and headings, in any order). The `~~ ~~` always goes behind the signs. In a line of a table that starts with `|`, it goes into the first cell. Everywhere else Struck writes `~~~~` as today.
@@
-- Backspace and Delete on the placeholder of Struck take the signs and the space away, but only at the start of a line. Elsewhere they delete the selection as today.
+- **No empty signs at the start of a line.** If a deletion of the user would leave nothing between `~~` and `~~` at the start of a line, the four signs go too. One transaction filter does this for every way of deleting: keys, cut, drag. It leaves code, HTML, front matter, undo, redo and changes from outside alone.
```

§2:

```diff
-| `src/editor/commands.js` | `format`, `backspace`, a new command for Delete |
-| `src/editor/editor.js` | the key Delete |
+| `src/editor/commands.js` | `format`, a transaction filter for deletions |
+| `src/editor/editor.js` | the filter as an extension |
```

For F4, §3 "Struck", and §4:

```diff
-- **The placeholder** is a selection of exactly one space that has the same formatting sign directly on both sides. One small function finds it.
+- **The placeholder** is a selection of exactly one space with the same formatting signs on both sides, in mirrored order. These signs belong to no formatting beside the space, and `**` counts as Bold, never as Italic. One small function finds it. A formatting button takes its sign away if it is one of them, else it puts its sign around the space.
@@
-- **A selected space that the user has between two signs already** is treated as a placeholder. Accepted: the result is the same as what the button would have written.
+- **A space between two formattings**, as in `~~a~~ ~~b~~`, is no placeholder.
```

§5, rows of `View.StruckAtLineStart`:

```diff
 | `^\n\nb` | Struck, Delete | `\n\nb` |
+| `^\n\nb` | Struck, `a` typed, Backspace | `\n\nb` |
+| `^\n\nb` | Struck, Ctrl+X | `\n\nb` |
+| `^\n\nb` | Struck, ArrowRight, Backspace | `\n\nb` |
+| `^- c\n\n··d` | Struck, `a` typed | `- ~~a~~c\n\n··d` |
+| `-·>·^` | Struck, `a` typed | `-·>·~~a~~` |
+| `~~a~~[·]~~b~~` | Struck | unchanged |
```

For F5, §2 and §5:

```diff
-| `test/browser/editorPage.ts` | reads the pointer, if no helper does it yet |
+| `test/browser/editorPage.ts` | reads the pointer; takes the focus from the window; moves the mouse with a key that the page never saw go down |
```

```diff
 | the text of `[a](b.md)` | Ctrl went down outside the page, then the mouse moves | hand |
+| the same, on a Mac | Cmd | hand |
+| the same, on a Mac | Ctrl | text |
```

For F6, §5 `View.QuoteLinesMarked`:

```diff
-> Each line of a quote has the bar of the quote at its left and hides its `>`, also if the line belongs to a table, HTML or a comment. Only the line with the cursor shows its `>`.
+> Each line that starts with the `>` of a quote has the bar of the quote at its left and hides the `>`, also if the line belongs to a table, HTML or a comment. The `>` shows only in the line with the cursor or the selection. A table that shows as Markdown, in a quote or in a list, has a font with letters of equal width.
```

```diff
 | a table | outside | the font of a table outside a quote whose Markdown shows |
+| no quote, a table in a list | outside | the same font |
```

## Checked and fine

- The other examples of §5 for Struck agree with the parser (`~~a~~word`, `>·~~a~~` and `-·~~a~~` are struck text).
- The sweep passes on `MIXED_DOCUMENT` with the Struck branch of §3, with no exception for `~~~~`.
- One Ctrl+Z is one step: the button is its own history entry, and typing does not join it.
- The `QuoteMark` nodes can sit deep: under `LinkTitle`, `Image` or `HTMLTag`. §3 needs a walk over the whole element, not only its children. The walk of `draw` does not enter these elements, so no mark is drawn twice there.
- `View.MarksAtCursor`, `View.ToolbarWorks` and `View.TableDrawn` do not contradict the new rules.
- Hand: no key binding of the editor stops the `keydown` of Ctrl, Shift or Alt on its way to the window. The data attribute survives a new state, so `destroy` should remove it with the listeners.
- `brief.md` does not contradict `spec.md`.

## Not checked

- Nothing was tried in the view or in VS Code, and no test or build ran. So: the pointer on screen, IME input, drag and drop of the selected space, how Chromium selects the space, and the look of the font in a quote or a list.
- The `quiet` change was not written or run.
- The PlantUML diagrams were read, not rendered.
