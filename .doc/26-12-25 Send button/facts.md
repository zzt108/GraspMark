# Facts for the design of the Send button

## Wanted

- One button in the formatted view: press, 5 seconds of countdown with Undo, then the done box is ticked and the file is saved (user, 2026-12-25).
- It must be easy to see whether a file still waits for answers or was answered (user).
- Forgetting to save must not go unnoticed (user: it happened).

## The question file today (`dev-workflow` skill, "Questions in a file")

- First line: a state line, `> ⏳ **RÁD VÁR.** …` or `> ✅ **MEGVÁLASZOLVA…**`. Last line: `- [ ] **Kész, mehet** (…)`, the done box, never ticked in advance.
- The recommended options are ticked in advance, except a merge and a permanent deletion. A file has 2 to 8 questions, so 5 to 25 task boxes.
- The wording is in the user's language and differs from project to project. Claude can write any agreed sign into the file.
- While its session runs, Claude watches the saved file for a line `- [x] **Kész`. It then acts at once, also commits, pushes and merges that the file approves. After a restart the user writes "kesz" in the chat.

## Code

- The page (webview, CodeMirror 6) holds the text. After every change it posts the whole text: `webviewChanged` with `text`, `edit`, `outside` (`src/messages.ts`). The host puts it into the VS Code document, one after the other (`src/documentSync.ts`, `src/editQueue.ts`), and answers `written` with the number of the edit.
- The host refuses a text that does not know the newest outside change; the page then joins the two and posts again (`src/pageText.ts:changedOutside`). So "the last change of the page is in the document" is known only after `written` for it.
- Nothing in Graspmark saves today. Ctrl+S is VS Code's own. `document.save()` returns `false` when it fails, for example when the file on disk is newer.
- The page has a toolbar above the text (`src/editor/toolbar.js`, a CodeMirror panel). A panel can also stand below the text.
- Task boxes are drawn in place of the item's sign; a click changes one letter (`src/editor/preview.js:toggleTask`).
- A hidden page keeps running (`retainContextWhenHidden`). Browsers slow down the timers of hidden pages.
- HTML comments in Markdown are shown as grey source in the formatted view; other viewers hide them.
- Two formatted views and a plain-text editor can show the same document.
- `files.autoSave` can be on: then every change is saved after a moment, or when the focus leaves.
- Other Markdown files (README, notes with task lists) are open in the same view and must not change by accident.

## Limits

- No document text in logs. No network. No MCP server or other bridge to Claude yet (idea B in the long-term goals).
- Plain Markdown: the file must also work without Graspmark, with a tick and Ctrl+S.

## Decided by the user (2026-12-25, first round)

- A change of the text by the user during the countdown stops it.
- Switching to another tab or program does not stop it; it goes on and sends.
- After sending, "Sent" stands in place of the button and the text stays editable. A change after sending shows a warning that Claude may not have seen it, and Send can be pressed again.
- English labels, like the rest of the view: "Send", "Undo", "Sent".
