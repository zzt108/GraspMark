# Facts: backups and leftovers

## Requirements

- "A backup is saved before the extension first writes to a file each day. The last 20 per file are kept, and a command restores them."
- Backups are in "VS Code's private extension storage", because that "keeps the workspace clean".
- "Links and images from the web load only after a click."
- "There is no telemetry, no network request by the extension, and no document text in logs."
- Milestone 1d needs backups too: joining unsaved changes with the file on disk throws the unsaved text away for a moment.

## Limits

- No document text and no path in logs (`Privacy.NoDocumentTextInLogs`). Aim: a key reaches the document in under 50 ms at 500 KB.
- Opening a document sends no request (`Privacy.NoNetworkRequests`).
- The author must be able to explain every part.

## The code today

- One place writes to a document: `updateTextDocument` in `src/markdownEditor.ts`. It changes the open document, not the file. VS Code writes the file when the user saves, or by itself with automatic saving.
- Writes of one document run one after the other (`src/editQueue.ts`). `DocumentSync` compares the change event with the text being written, and an exception counts as a refused edit.
- `document.getText()` has one kind of line ending. A file with mixed line endings gets one kind when VS Code saves it.
- Claude Code and other programs write the file directly. The extension only sees the changed document afterwards, and only while it is open.
- Every image shows as grey source (`Image: quiet` in `src/editor/preview.js`).
- The page's policy allows `img-src data:` only (`src/pageHtml.ts`). VS Code's source for files includes `https://*.vscode-cdn.net`, a public domain. The page may read only the folders `src` and `dist` of the extension.
- Ctrl+Shift+V posts `plainPaste`; the host runs `editor.action.clipboardPasteAction`.
- `src/markdownEditorInitScript.js` has `@ts-check` and types in comments, but webpack does not include it and `tsconfig.json` has no `allowJs`: only an editor shows its type errors.

## VS Code's own Local History (code of 1.151.1 read)

- It adds an entry only when VS Code saves a file, with the text after the save.
- So the text before the very first save is not in it, and neither is a text that only another program wrote.
- Defaults: 50 entries for each file, files up to 256 KB, saves within 10 seconds are merged into one entry. The user can switch it off.
- It is shown in the Timeline view and has commands to compare and restore.

## Trial in VS Code 1.151.1 (2026-12-25, throwaway script, a patched copy of the extension)

The copy allowed images from `https://*.vscode-resource.vscode-cdn.net` and let the page read the workspace folder.

1. Local History works from the formatted view: two edits, each saved, more than 10 seconds apart, gave two copies, with the text after each save. The original text was not among them. A change that another program wrote made no copy. A file of about 300 KB got no copy.
2. Shown: an image in the workspace, also with a space and an accent in its name, and an embedded one (`data:`). Not shown: a missing file, and a file outside the allowed folders.
3. An image from `https://main.vscode-cdn.net` was blocked by the page's policy inside VS Code, although images from the computer were allowed. So the narrower address keeps the public domain out.
4. An image file that changes on disk keeps its old picture under the same address. With another query behind the address (`?v=2`) the new picture shows.

## Type check of the page's script (2026-12-25)

`tsc --checkJs` on `src/markdownEditorInitScript.js` with the TypeScript of the repository (4.5.4): one error, `acquireVsCodeApi` is not declared. The messages fit their types.
