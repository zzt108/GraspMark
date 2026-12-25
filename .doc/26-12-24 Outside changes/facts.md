# Facts: outside changes

## Requirements

- "With a file open in the formatted view, an outside edit appears within one second, and typing afterwards keeps both changes"
- "No outside change is ever overwritten without the user seeing both versions."
- "Any change made elsewhere is sent to the view straight away, without moving the cursor."
- "Claude Code can also edit files without the bridge, so the engine must treat outside edits as normal and never overwrite them."
- Also for two formatted views of one document (`plans-issues.md`).

## Limits

- Decided in 1a: the page holds the Markdown text itself (CodeMirror 6). An outside change is a text change.
- An edit changes only what the user edited; undo takes back only the user's own typing (`File.OnlyEditChanged`, `File.UndoRestores`).
- No document text in logs. No network requests. Aim: a key reaches the document in under 50 ms at 500 KB.
- The page knows only `\n`; the host converts line endings.
- The author must be able to explain every part.

## The code today

- The page posts its whole text with the number of its edit: `{ type: 'webviewChanged', text, edit }` (`src/messages.ts`). It does not say which document text the edit was based on.
- The host compares that text with the document of this moment and replaces what differs (`updateTextDocument` in `src/markdownEditor.ts`). Whatever changed outside and is not in the page's text is therefore taken out again.
- The host sends the document's text to a page only when the page has loaded, and when any document is saved: `onDidSaveTextDocument(() => sync.documentSaved())`. It does not listen to `onDidChangeTextDocument`.
- The page ignores a received text that lacks its own last edit: `if (message.edit < editCount) return` (`src/markdownEditorInitScript.js`).
- The page applies a received text as small changes, line by line (`smallestChanges`), outside its undo history (`receive` in `src/editor/editor.js`).
- `EditQueue` is one per document and shared by its views. Only the newest text waits, so a waiting text of one view is replaced by that of another view, and counts as written.
- A page in the background stays alive (`retainContextWhenHidden`).

## Seen in VS Code 1.151.1 (2026-12-24, Graspmark 0.1.3, throwaway script outside the repository, one run)

1. No unsaved changes, another program writes the file: VS Code changed the document 146 ms later, without a save event. After 2.5 s the view still showed the old text. One typed letter took the outside change out of the document.
2. Unsaved changes, another program writes the file: VS Code changed nothing, gave no document event and no message. Only the save was refused, with "The content of the file is newer" and the buttons Compare and Overwrite. The file on disk kept the outside change.
3. After 2, with the view active: the command `workbench.action.files.revert` took the text from disk, a merged text was then written into the document, and the save succeeded. The view stayed open.
4. Two views of one document: "L" typed in the first did not appear in the second. "R" typed in the second took "L" out of the document. The first view went on showing "L".

## From the CodeMirror documentation, not tried here

- `ChangeSet.map` moves one change over another that was made to the same text at the same time. It needs no new package.
- `@codemirror/collab` (MIT) builds on it: an authority numbers all changes, each editor sends its own and receives those of the others.

## Decided by the user (2026-12-24)

- Three ideas for joining two changes go to the critics: the page joins them, the host joins them, `@codemirror/collab`.
- Unsaved changes and the file changes on disk (changed by the user the same day; before: only a warning): the two are joined automatically if they do not touch the same part. If they do, the user is asked.

## Second trial (same setup, one run)

5. Two edits made at the same time for the same version of a document: the first was applied, the second was refused (`applyEdit` gave `false`). So a write that is out of date cannot overwrite anything.
6. After an edit came a second event without any change in it (`contentChanges` empty): only the unsaved mark had changed.
7. Another program changed the first and the last line of a file: VS Code reported one replacement of everything, not two small changes.
8. The command `workbench.files.action.compareWithSaved` works with the formatted view active: it opens the file and the unsaved text side by side.

## Third trial: joining unsaved changes with the file on disk (same setup, one run)

9. `workbench.action.files.revert` works on the active tab only. Called with the address of a document in a background tab, it left that document as it was; the later save was refused as in 2. By that it can throw away the unsaved changes of another file, if that one is active.
10. With the document's view active, also with two views of it: revert, then the joined text written into the document: 4 ms and 10 ms. The document was unsaved again, both views stayed open, and the save succeeded. At 420 KB: 22 ms and 17 ms.

## Fourth trial: the order of events (same VS Code, throwaway script, 500 writes)

11. Files with 5 and 24,000 lines (about 500 KB), LF and CRLF. All 300 successful writes: the change event with exactly the written text came first, the answer `true` of `applyEdit` after it. This also holds while another program wrote the file at that moment.
12. All 200 writes that crossed an earlier edit (another `applyEdit`, or typing in the plain-text editor) gave `false`, and nothing of their text was in the document. No outside edit was lost.

## Measured after the change (2026-12-24)

With the installed package in the test copy of VS Code 1.151.1, one run.

| What | 100 KB | 500 KB |
| --- | --- | --- |
| Key to changed document, median (worst of 40) | 5 ms (58 ms) | 11 ms (18 ms) |
| File written by another program to the text in the view, median (worst of 8) | 208 ms (223 ms) | 210 ms (211 ms) |

"The cursor can jump to the start after a save": an empty document, `b`, save, `c` gave `bc` in 20 of 20.
