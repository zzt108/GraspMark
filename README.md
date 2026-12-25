# Graspmark

Review Markdown together with Claude. Graspmark is a VS Code extension that shows a Markdown file as a formatted view you can edit, next to VS Code's own plain-text editor. Its goal is to make it easier for people and AI to communicate, and to reduce cognitive debt.

This is an early version. The review features are not built yet.

## Use

A Markdown file opens in the plain-text editor as usual. This holds for every `.md` file, also for those to which VS Code gives a language of its own, such as `SKILL.md`. Switch with the button in the editor title bar or with Shift+Alt+V. The key works for the `.md` file in the active tab, also when the focus is outside the text, for example in the Explorer. The exception is the terminal, which gets the key itself. To switch from there too, add `graspmark.openFormattedView` and `graspmark.openPlainText` to the VS Code setting `terminal.integrated.commandsToSkipShell`.

| Command | Does |
| --- | --- |
| Open formatted view | Shows the active Markdown file in the formatted view |
| Open plain text | Returns to the plain-text editor |

## Images

- An image from the computer or embedded in the text shows as a picture. Click it, or move the cursor into it, to see and edit its Markdown.
- The file has to be in the workspace folder, or in the folder of the document or below it when the document is outside a workspace. An address that begins with `/` starts at the workspace folder, as in VS Code's own preview.
- When the file of a picture changes, the view shows the new one. For a document outside a workspace this works for pictures in its folder and in the folders directly in it; if they were there when the view was opened and are not links. For others, close the view and open it again.
- An image from the web (`https:`) shows as a box with the name of its server. Nothing is loaded until you click a box. One click loads all web images of the document, until you close the view. If one cannot be loaded, its box comes back, and a click tries again.

## Getting an older text back

Graspmark makes no backups. Use Git, or VS Code's Local History: right-click the file in the Explorer and choose "Open Timeline". VS Code adds an entry each time it saves the file, also from the formatted view.

Local History does not hold:

- the text before the first save in VS Code
- a change that only another program made
- files above 256 KB (setting `workbench.localHistory.maxFileSize`)

## Limits

- The text you edit is the text of the file: an edit changes only what you edit. The one exception is the numbers of a numbered list that gets, loses or moves an item.
- These images show as Markdown: with a reference (`![a][ref]`), HTML (`<img>`), in a table, with an `http:` address, with Markdown over several lines, and those from the computer that cannot be loaded.
- Opening a document sends nothing to the network.
- A table is edited as Markdown source and shows as a table again when the cursor leaves it. Tables inside lists and quotes always show as source.
- Pasting inserts plain text.
- Underline is not offered: Markdown has no sign for it.
- A file with both kinds of line ending gets one kind when it is saved, as in VS Code's plain-text editor.
- A change made outside the formatted view, also in a second formatted view of the same file, appears there at once, and typing keeps it. If you and the outside change touch the same line at the same moment, both versions stay: yours directly below the other one.
- If you have unsaved changes and another program writes the file, VS Code keeps your text and warns you when you save, as in its plain-text editor.

## Credit and licence

Graspmark started as a fork of [vscode-markdown-wysiwyg](https://github.com/adamerose/vscode-markdown-wysiwyg) by Adam Rose and has been largely rewritten since.

Copyright 2022 Adam Rose. Copyright 2026 Tóth Zsolt Zsigmond. Licensed under the GNU General Public License, version 3 or later; see `LICENSE.txt`.

The formatted view uses [CodeMirror](https://codemirror.net/), under the MIT licence.

## Changes from the original

Changed since December 2026:

- New name, publisher, version and command IDs.
- The formatted view is no longer the default editor for Markdown files.
- Edits reach the document one after the other, so typing fast directly after opening no longer loses text.
- An edit that VS Code refuses is reported with an error message.
- A reopened view never replaces newer text with older text.
- Changes from outside appear in the formatted view without a save, and typing no longer takes them out.
- CodeMirror instead of CKEditor. You edit the Markdown itself and see it formatted; nothing is converted, so nothing is lost. The document is no longer reformatted.
- No network requests, except for images from the web after a click. The web font is gone.
- Document text and paths are not written to logs.
- The package contains only the files the extension needs.
- Automatic tests.
