# Spec review: CKEditor upgrade (Milestone 0c)

Reviewed on 2026-12-23 by a new sub-agent (Sonnet) without the conversation. Its findings were then checked against the code. F1 was found independently in a second trial and reproduced there.

## 1. Summary and verdict

**Needed changes** before Phase 2; the user accepted F1 to F7 and the two improvements of the brief on 2026-12-23, and they are in `spec.md` and `brief.md`. The upgrade, the build and the page hold. The line-break fix as written in section 3 does not work: one typed letter undoes it. A tried replacement exists. No rule description changes; two rules get more examples.

## 2. Findings

### F1 (critical): the mark on a line wrap is lost with the next keystroke

- Evidence: CKEditor's `removeStaleSoftBreakAttributes` (`ckeditor5-enter/dist/index.js:347`) removes attributes that the text after the break does not have. Seen twice in Chromium: a wrap became a hard break after one letter typed in the same paragraph.
- Change, section 3 and the second diagram:

```diff
-In the editor: the model element `softBreak` may carry the attribute `wrap`.
+In the editor: a wrap is a model element of its own, `lineWrap`. It inherits the rules of `softBreak` and shows as `<br data-wrap>`.
```

- Tried with exported classes only: typing around it, Backspace, Delete, undo, splitting, bold, copy and paste, lists, quotes, text from the host.
- Added to section 4: when a paragraph becomes a code block, its wraps must become `softBreak`, because CKEditor's code for moving lines in and out knows only that element. Not tried yet.

### F2 (major): the page comparison is missing from section 2

- Evidence: `test/support/builtPage.check.ts:9` treats only `src="..."` as an address. The new `<link href>` would be compared letter by letter.
- Change: add the file to section 2; `href` is treated like `src`.

### F3 (major): the examples can miss F1

- Evidence: `test/features/steps/RoundTrip.steps.ts:48` compares the text from before the letter is typed.
- Change: in `File.LineBreakKept` the letter is typed into the block that holds the wrap and the hard break: once in a paragraph, once in a list item, once in a quote.

### F4 (major): some shortcut examples cannot work as written

- Evidence: `test/browser/editorPage.ts:123` places the cursor without selecting. Bold, italic and inline code then change nothing.
- Change: these examples select "ab" first. Ctrl+Shift+V gets a row: the page asks the host to paste as plain text (`plainPaste`).

### F5 (minor): gaps in the build

- Change, section 3:
  - The stamp is in `dist/`. A missing `editor.js` or `editor.css` also counts as out of date.
  - The hash also covers both build scripts and `node_modules/.package-lock.json` (what is really installed). Text files are hashed with LF line ends.
  - `npm run package` calls the build through `vscode:prepublish`. `npm run webpack-dev` does not build the editor; run `npm run webpack` once before.
  - The bundling step is a parameter, so the example "interrupted" can make it fail.
  - `npm test` and `npm run test:all` must not run at the same time, because the package build deletes `dist/`.

### F6 (minor): three more line-break cases

- Pasted plain text gets hard breaks; Shift+Enter in a table cell breaks the table; Shift+Enter in a heading splits it.
- The reviewer found the last two in the old editor too. The old editor wrote every break as a hard one, so the first is no change either.
- Change: list them in section 4 as accepted; they are not made worse here.

### F7 (minor): the README and licence notices

- Evidence: `README.md:19` says that checkboxes and the language of code blocks are lost. The bundle contains libraries under the MIT licence, whose text has to go with a copy that is given to others; in the trial's file no such notice was found for `micromark`.
- Change: the limits in the README are updated here. A file with the notices of other authors goes to the backlog, to be done before the `.vsix` is given to anyone, together with the licence question of Milestone 2.

## 3. Test reader of the brief

A new sub-agent (Haiku) understood every change and that nothing has to be decided. Proposed improvements:

- Say that the damage happens in the file when you edit it in the formatted view, and that the new button is in the toolbar.
- Explain the line about wrapped lines with an example.

## 4. Checked and found in order

References to the old build path, the type check of the scripts, the page policy, copying inside the editor, the ignored `dist` folder, the decisions and the notes of Milestone 0c. `eslint` accepts the module files.

Not checked: the Tab key inside tables in version 49.
