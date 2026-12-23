# Spec review: Editor replacement (Milestone 1a)

Reviewed on 2026-12-23 by a sub-agent that had not seen the discussion.

## Summary and verdict

**Needs changes before Phase 2.** The design holds: the text is the file, the host writes only the smallest change, and `EditQueue`, `PageSync` and the messages can stay as they are. One gap has to be closed first: as specified, Ctrl+Z writes a wrong text into the file, and the planned check for it would pass anyway. The cause is known, and a small repair worked in a trial inside VS Code.

The other findings are gaps in the text commands, in the tests and in the list of files.

| No. | Severity | Finding |
| --- | --- | --- |
| F1 | high | Keys reach the editor and VS Code at the same time; Ctrl+Z damages the file, and the planned examples do not notice |
| F2 | medium | A click on a word with hidden signs selects text |
| F3 | medium | A drawing that fails loses the user's keystroke |
| F4 | medium | Enter: the quote row differs from the user's decision, and several places are missing |
| F5 | medium | Toolbar: several buttons have no stated result |
| F6 | medium | The packages' own defaults contradict the spec (paste, shortcuts, renumbering) |
| F7 | medium | Section 2 misses files that break |
| F8 | medium | Existing steps assume that the final newline is not in the editor; one comparison hides wrong indents |
| F9 | medium | Three planned checks cannot do what the spec says |
| F10 | medium | The code block example of `File.LineBreakKept` has no stated result |
| F11 | low | "undo → table" contradicts the drawing rule |
| F12 | low | Pictures inside the document text disappear, and nobody says so |
| F13 | low | Mixed line endings are not named as a limit |
| F14 | low | Elements without a drawing rule |
| F15 | low | Small corrections |

"Run" means tried by the reviewer, "read" means seen in code.

Checked by the main session on 2026-12-23: every finding of medium severity holds, none was dropped. F1 was confirmed in the sources of VS Code, CKEditor and CodeMirror and in the log of the trial (three refused changes); the trial itself was not repeated. The Chromium trials behind F2, F3, F4, F6, F8 and F11 were run again with the same results.

## High

### F1. Keys reach the editor and VS Code at the same time

Spec: section 3 "Toolbar and commands", section 4 "Two undo histories", `File.UndoRestores`.

- Read: VS Code listens for every key of the page on its window and passes it to its own shortcuts, whether or not the page has used it (`webview/browser/pre/index.html`, `handleInnerKeydown`, in the test copy 1.151.1). Its undo for custom editors changes the document.
- Read: CKEditor stops the keys it uses (`ckeditor5-utils`, `KeystrokeHandler.set`: `preventDefault` and `stopPropagation`). So today VS Code does not see them. The note in `roast.md` that two undo histories are "true today as well with CKEditor" is wrong for the keyboard.
- Read: CodeMirror stops a key only if its binding says `stopPropagation: true`. The default bindings do not.

Run in the test copy of VS Code, with a throwaway extension that posts whole texts and writes the smallest change, as the spec describes. `1` was typed into `alpha`, then after a pause `xyz` quickly:

| Bindings | Key | View | File after saving |
| --- | --- | --- | --- |
| default | Ctrl+Z | `1alpha` | `1xyalpha` (wrong) |
| default | Ctrl+Z again | `alpha` | `1xalpha` (wrong) |
| default | Ctrl+B | signs inserted | and VS Code's side bar closes |
| with `stopPropagation` | Ctrl+Z, Ctrl+Z, Ctrl+Y | `1alpha`, `alpha`, `1alpha` | the same as the view |
| with `stopPropagation` | Ctrl+B | signs inserted | side bar stays |

The wrong result came in all three runs. VS Code takes back one of its own steps and refuses the change from the page, because the document has changed in between. In Graspmark every such Ctrl+Z would probably also show the error message for a refused edit (read, not run).

**The planned check would pass.** With single letters (`x`, pause, `y`, Ctrl+Z), which are the examples of `File.UndoRestores` and of the first task, the file was right although the page's change was refused: one step of the editor is then one step of VS Code. Only several letters typed quickly show the error.

An undo that has nothing left to take back must be stopped too, otherwise VS Code undoes on its own. CodeMirror's Ctrl+Z binding has `preventDefault: true`, so with `stopPropagation` this case is covered (read).

Proposed change, section 4:

```diff
-- **Two undo histories, the largest unknown:** VS Code and the editor each keep one, and the trial did not run in VS Code. The first task checks in the real VS Code that one Ctrl+Z takes back one step. If it does not, stop and report before anything else is built. "Undo" in VS Code's menu works on the document; its result reaches the view only after a save, as every outside change until 1b.
+- **Two undo histories:** VS Code and the editor each keep one. VS Code also gets every key of the page, unless the page stops it. So every key that the editor uses is stopped (`stopPropagation`), also when there is nothing to undo; CKEditor does the same today. All other keys, such as Ctrl+S and Ctrl+Shift+E, still reach VS Code. The first task checks in the real VS Code, with several letters typed quickly, that after Ctrl+Z and Ctrl+Y the view and the saved file hold the same text and that no error message appears. If not, stop and report before anything else is built. "Undo" in VS Code's menu works on the document; its result reaches the view only after a save, as every outside change until 1b.
```

Proposed examples (the wording belongs to the user):

```diff
-"x" typed, Ctrl+Z in the real window, saved → original bytes (s); "x" typed, pause, "y" typed, one Ctrl+Z in the real window → only "y" is gone (s);
+"xyz" typed quickly, Ctrl+Z in the real window, saved → original bytes (s); "x" typed, pause, "yz" typed quickly, one Ctrl+Z in the real window, saved → only "yz" is gone, in the view and in the file (s); then Ctrl+Y, saved → "yz" is back (s);
```

And for `View.ShortcutsWork`: "Ctrl+B in the real window → bold, and VS Code's side bar stays as it was (s)".

## Medium

### F2. A click on a word with hidden signs selects text

Spec: section 3 "Drawing".

The signs appear when the mouse button goes down. The text moves to the right under the mouse, and the smallest movement before the button goes up selects letters. The next key then replaces them.

Run with the prototype, 20 clicks at different places, each with one pixel of movement: 20 of 20 selected text on a bold word and 20 of 20 on a heading. The same text without signs: 1 of 20.

```diff
 - Signs are visible while the cursor or the selection touches their element: [...]
+- While the mouse button is down, the drawing stays as it is; signs and table sources appear when it is released. Otherwise the text moves under the mouse, and a click selects letters.
```

Proposed example for `View.MarksAtCursor`: "click on a bold word, the mouse moves one pixel → nothing is selected". A click on a table cell needs its own path, because it puts the cursor into the source.

### F3. A drawing that fails loses the user's keystroke

Spec: section 4 "Privacy" only says that the error must not log its text.

Tables have to come from a state field (section 3, correct). CodeMirror does not catch an error in a state field. Run: with a field that throws, typing `!c` into `ab` gave `abc`. The `!` was gone, and the error went to the page's log. Errors in other drawing parts are caught, but CodeMirror logs the whole error object (read, `logException`).

```diff
-- **Privacy:** no document text in logs and no requests; the rules of `Privacy` check both. An error inside a drawing must not log its text.
+- **Privacy:** no document text in logs and no requests; the rules of `Privacy` check both.
+- **A drawing that fails:** its element shows as source and the edit goes through. One fixed line is logged, without the error object. This holds for the table field, for the drawings themselves and for CodeMirror's own error handler (`exceptionSink`).
```

### F4. Enter and Shift+Enter: one contradiction and missing places

Spec: table in section 3, `View.EnterWorks` ("one row for each cell of the table").

- **Quote.** The user's decision names the exceptions from "Enter starts a new paragraph": lists, code blocks and tables. Quotes are not among them. The table says "new line in the quote". `> a` + Enter + `b` gives `> a`, `> b`, which is one paragraph, while a new paragraph would be `> a`, `>`, `> b`. Ask the user.
- **Code block inside a list or quote.** "One new line" without the indent or `> ` leaves the list and breaks the block. Example: a fence inside `- a`, indented by two spaces.
- **Heading underlined with `===`** (sample `setext`). Enter at the end of `Title` puts the new paragraph between the title and its line, and the title stops being a heading.
- **Numbered list.** Enter after `1. a` in `1. a`, `2. b`, `3. c`: do the following numbers change? CodeMirror's own command changes them (run). That is useful, but it changes lines the user did not touch, against the words of `File.OnlyEditChanged`. Ask the user.
- **Also not said:** a task list (does a new item get `[ ]`?), an empty nested item (one level out, or the end of the list?), a list with blank lines between its items, and Backspace at the start of an item.

```diff
-| Quote | new line in the quote; on an empty line the quote ends | line break inside the quote |
-| Code block, table, front matter, HTML | one new line | one new line |
+| Quote | (user decides: new paragraph in the quote, or new line); on an empty line the quote ends | line break inside the quote |
+| Heading underlined with `===` or `---` | blank line and new paragraph below the underline | the same |
+| Code block, table, front matter, HTML | one new line, with the indent and the `>` of the line above | the same |
```

`View.EnterWorks` then needs the texts themselves (before → after), at least one for each point above.

### F5. Toolbar: several buttons have no stated result

Spec: section 3 "Toolbar and commands", `View.ToolbarWorks` ("one row for each of the 14 controls"). A row can only be written if the result is known. Missing:

- **Heading:** today a menu with "Paragraph" and six levels. Is it still one?
- **Link:** nothing is said about it. With a selection, without one, and when pressed on an existing link?
- **Image:** "inserts `![](address)`", but not where the address comes from. Literal text, or empty brackets with the cursor inside?
- **Table:** the exact text and the place of the cursor.
- **A paragraph with line wraps** (sample `hard-wrap`). "Block buttons work on all lines of the selection": Ctrl+2 with the cursor in the second line of `a`, `b` gives `a`, `## b`. The backlog asks to check exactly this case ("A paragraph with a line wrap only half becomes a small heading"), and the spec does not mention it.
- **Block buttons inside a table, front matter or HTML.** A `- ` in front of a table row destroys the table. The spec covers only formatting buttons inside code.

Recommendation: heading stays a menu; link gives `[ab]()` with the cursor between the round brackets, and pressed on a link it leaves the text; image gives `![]()` in the same way; list, quote and code block buttons take the whole paragraph; a heading joins no lines but takes only the cursor's line, stated as such; in tables, front matter and HTML the block buttons do nothing.

### F6. The packages' own defaults contradict the spec

- "CodeMirror always pastes plain text" is not true by default. Run: the address `https://example.com/x` pasted over the selected word `docs` gives `[docs](https://example.com/x)` (`pasteURLAsLink` of `@codemirror/lang-markdown`).
- The same package binds Enter and Backspace with high priority (`addKeymap`), so it can win against the commands of section 3.
- `defaultKeymap` brings shortcuts nobody asked for. Run: Ctrl+/ turns `ab` into `<!-- ab -->`. Read: Ctrl+Shift+K deletes the line, Alt+Up moves it. Ctrl+U, which the spec removes, becomes "undo the selection".
- "Shortcuts as today" is more than `shortcuts.js` and the examples show. CKEditor itself also has Ctrl+K (link), Ctrl+Shift+X (struck text), Ctrl+Enter (tick a task) and Ctrl+Shift+Z (redo). CodeMirror binds Ctrl+Shift+Z only on Linux (all read).

```diff
-- Shortcuts as today, without Ctrl+U. Ctrl+Shift+V still asks the host to paste; CodeMirror always pastes plain text.
+- Shortcuts as today, without Ctrl+U: those in `shortcuts.js` and CKEditor's own Ctrl+B, Ctrl+I, Ctrl+K, Ctrl+Shift+X, Ctrl+Enter, Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z. From CodeMirror only the keys for moving, selecting and deleting (`standardKeymap`).
+- The extras of the Markdown package are off: its Enter and Backspace, turning a pasted address into a link, and completing HTML tags. So pasting always inserts plain text. Ctrl+Shift+V still asks the host to paste.
```

### F7. Section 2 misses files that break

| File | Why |
| --- | --- |
| `test/window/realVsCode.ts` | finds the view by `.ck-content` (lines 52, 97, 123, 172) and `.ck-toolbar` (176); without a change every slow window example fails. The new examples in the real window also need it and `test/window/observations.ts` |
| `test/support/pagePolicy.check.ts` | expects a picture inside the text to be shown; section 3 shows pictures as source, so `npm test` turns red |
| `test/support/samples.test.ts` | reads `editor-text.json`, which is deleted |
| `test/support/runProbe.ts`, `samples.ts`, `paths.ts` | the old round trip: placeholder document, recorded texts |
| `test/support/knownFailureReporter.ts` | speaks of two record files |
| `test/features/steps/Privacy.steps.ts` | adds a newline to the editor's text (line 21) |
| `NOTES.md` | describes CKEditor, `lineBreaks.js` and `markdownWriter.js` |

The sentence in `facts.md` that only `editorPage.ts` and the records depend on CKEditor is the likely source of the gap.

```diff
-- `test/browser/editorPage.ts`, `test/probe/`, `test/support/editorTexts.ts` and its check, `test/support/records.ts`, as far as they know CKEditor or the old round trip
+- `NOTES.md`
+- `test/browser/editorPage.ts`, `test/probe/`, `test/window/`, and in `test/support/`: `editorTexts.ts` and its check, `records.ts`, `runProbe.ts`, `samples.ts`, `samples.test.ts`, `paths.ts`, `knownFailureReporter.ts`, `pagePolicy.check.ts`, as far as they know CKEditor or the old round trip
-- `test/features/File.feature`, `Package.feature`, `RoundTrip.feature`, `View.feature` and their steps
+- `test/features/File.feature`, `Package.feature`, `RoundTrip.feature`, `View.feature` and their steps; `Privacy.steps.ts`
```

### F8. Existing steps assume an editor without the final newline

Spec: section 5, "All other rules stay green without a change." True for the rules, not for the steps.

- CKEditor drops the final newline, CodeMirror keeps it. `File.steps.ts:115`, `:133`, `:164` and `View.steps.ts:108` compare with the text without it. The examples of `File.EditReachesFile` expect the posted text `alphax` with and without a final newline; now they differ.
- "At the end of the text" is Ctrl+End (`File.steps.ts:171`). Run: in `ab\n` that is the empty last line, so `x` gives `ab\nx` and not `abx`. The examples of `File.LineBreakKept` and `View.ShortcutsWork` would test another place.
- `View.steps.ts:24` treats any number of spaces as one. That was right for two editors with different habits. For our own indent code it hides errors: after Tab, `* one\n * two` (not nested) would pass as `* one\n    * two`.

```diff
-All other rules stay green without a change.
+The wording of all other rules stays. Their steps change where they relied on CKEditor: the editor's text now includes the final newline, "at the end of the text" means the end of the last line with text, and `View.ShortcutsWork` compares spaces exactly.
```

### F9. Three planned checks cannot do what the spec says

1. **Sabotage "replacing the whole document instead of the smallest change".** On the host the document has the same text afterwards, so no planned example turns red. It needs an example that sees the change itself: the probe already listens to `onDidChangeTextDocument` in `editThroughHost` and can record the changed range. Proposed for `File.OnlyEditChanged`: "a letter added in the middle of a document → VS Code reports a change of one letter, LF and CRLF (s)". On the page the sabotage works through `File.UndoRestores` ("a text received after a save").
2. **`RoundTrip.BytesKept`, files under `.doc/` "with LF and with CRLF".** The page only ever gets `\n`; the host converts. In the page the CRLF half would test the test's own conversion. Either run these files through the host (s), or drop CRLF here and leave it to the samples.
3. **`RoundTrip.BytesKept`, samples.** Today the probe writes the text into a document that holds a placeholder (`samples.ts:50`). The example "one letter typed at the end" is only true if the document holds the sample itself before the edit. Say so in the example.

### F10. The code block example of `File.LineBreakKept` has no stated result

Spec: section 5, "the front matter of the code block example follows the new editor". The example has no front matter; the sentence cannot be carried out.

The existing example (`a\nb··\nc`, first 5 characters selected, code block, Tab, Shift+Tab) changes in three ways: the two spaces after `b` now stay, five characters no longer reach `c`, and Tab may insert spaces or a tab. Recommendation, if block buttons take the whole paragraph (F5):

```diff
-Shift+Enter as today; the front matter of the code block example follows the new editor
+Shift+Enter as today; code block example: `a\nb··\nc` → "```\na\nb··\nc\n```", Tab → a tab before each selected line, Shift+Tab → without it; the two spaces stay
```

## Low

### F11. "undo → table" contradicts the drawing rule

`View.TableDrawn`: "undo → table with the old value". Undo puts the cursor back to the place of the change, inside the table, so the source shows. Run with the prototype: one table after leaving it, none directly after undo.

```diff
-undo → table with the old value;
+undo → source with the old value, cursor in the table; left → table with the old value;
```

### F12. Pictures inside the document text disappear from the view

Today a picture written into the text itself (`data:` address) is shown, and `pagePolicy.check.ts` checks it. Section 3 shows all images as source. That may be fine, but it is missing under "Lost against today", in the decisions and in `brief.md`. Ask the user, then add it to all three places and remove or change the check.

### F13. Mixed line endings

VS Code gives a document one kind of line ending when it opens it, so in a file with both kinds the first save changes all lines of the other kind, whatever this feature does (from knowledge of VS Code, not run). The goal says "in every document". None of the 395 Markdown files in `.doc/` and AiPrompts is mixed.

```diff
+- **Mixed line endings:** VS Code itself makes them all the same when it saves, in the plain-text editor too. Not our change; named in the README.
```

### F14. Elements without a drawing rule

Not said: the line under an underlined heading, backslashes (`\*`), addresses in `<...>`, codes such as `&amp;`. Recommendation: show them as they are; hide only the heading's underline.

Also, "no table shows as source first" holds only if the whole document was parsed within the 100 ms. Afterwards CodeMirror parses only up to 100,000 characters beyond the visible part (read), so in a long document on a slow computer tables further down appear while scrolling. Say so in section 4.

### F15. Small corrections

- `package.json` has no keywords; `ckeditor` stands under `tags`.
- `Package.EditorUpToDate` needs the row "`src/textChange.ts` changed → yes", because this input is new and outside `src/editor/`.
- The comments that name CKEditor in `src/pageHtml.ts` and `src/markdownEditor.ts` should go with this change.

## Checked, no finding

- **Way of a text between page and host** (read): edit numbers, a text from before the last edit, a save while a text is on its way, a refused edit and a page that is loaded again all work with the unchanged `EditQueue`, `PageSync` and messages. Condition: the new init script keeps the comparison `message.edit < editCount` and takes over the number of the first text. One sentence about that in section 3 would help.
- **Byte order mark, empty file, no final newline, lone `\r`** (read): VS Code keeps the mark out of the text, and the host turns every kind of line end into `\n` before the page sees it.
- **Policy** (read, and run in the earlier trial): CodeMirror needs inline styles only, which are allowed.
- **Packages:** every CodeMirror package that the spec's design needs is in the list; no hidden dependency found.
- **Rules that are deleted or merged:** their protection is kept, apart from F9.
- **Sample count:** 39 samples, 33 + 6 examples today; it fits.
- **`brief.md`** agrees with the spec, apart from F12.
- **Scope:** nothing beyond the request found, and no simpler design that does the same job.

## Not checked

- The project's own tests were not run.
- F1 was tried with a small throwaway extension, not with Graspmark, and only on Windows. That CKEditor stops its keys was read, not tried in VS Code.
- "Undo" from VS Code's menu, two views of one document, and an outside change while typing.
- Input methods (composition) while a text arrives.
- Speed of the host's comparison at 500 KB.
- Settings that change the text on save (`files.trimTrailingWhitespace`, `files.insertFinalNewline`) together with automatic saving: they could take away a space just typed. Worth one manual check.
- Licences of the packages.
