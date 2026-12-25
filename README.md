# Graspmark

Review Markdown together with Claude. Graspmark is a VS Code extension that shows a Markdown file as a formatted view you can edit, next to VS Code's own plain-text editor. Its goal is to make it easier for people and AI to communicate, and to reduce cognitive debt.

This is an early version. The review features are not built yet.

## Use

A Markdown file opens in the plain-text editor as usual. Switch with the button in the editor title bar or with Ctrl+Shift+E (Cmd+Shift+E on a Mac).

| Command | Does |
| --- | --- |
| Open formatted view | Shows the active Markdown file in the formatted view |
| Open plain text | Returns to the plain-text editor |

## Limits

- The text you edit is the text of the file: an edit changes only what you edit. The one exception is the numbers of a numbered list that gets, loses or moves an item.
- Images are not shown yet, neither from the web nor embedded in the text; their Markdown shows instead. Opening a document sends nothing to the network.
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
- No network requests: images are not loaded, and the web font is gone.
- Document text and paths are not written to logs.
- The package contains only the files the extension needs.
- Automatic tests.
