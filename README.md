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

- Images from the web are not shown: opening a document sends nothing to the network. The file does not change.
- Once you edit a file in the formatted view, it writes the whole file again. Some content is lost or changed: HTML comments and other HTML, footnotes (they become plain links), underlined text, the language of some code blocks, and parts of tables and front matter. The style of the Markdown can change too. Keep a copy, for example in Git.
- After a save, the first letter you type reaches the file only together with the next one.
- Two formatted views of the same file do not show each other's unsaved changes, and one can replace what you typed in the other.

## Credit and licence

Graspmark is based on [vscode-markdown-wysiwyg](https://github.com/adamerose/vscode-markdown-wysiwyg) by Adam Rose. Copyright 2022 Adam Rose. Licensed under the GNU General Public License, version 3 or later; see `LICENSE.txt`.

The formatted view uses [CKEditor 5](https://github.com/ckeditor/ckeditor5), copyright CKSource Holding sp. z o.o., under the GNU General Public License, version 2 or later. Its "Powered by CKEditor" logo is part of that free use.

## Changes from the original

Changed since December 2026:

- New name, publisher, version and command IDs.
- The formatted view is no longer the default editor for Markdown files.
- Edits reach the document one after the other, so typing fast directly after opening no longer loses text.
- An edit that VS Code refuses is reported with an error message.
- A reopened view never replaces newer text with older text.
- CKEditor 49 instead of 35. Task lists, the start number of a list, the language of common code blocks and line breaks are kept. The quote shortcut works.
- No network requests: web images are blocked, and the web font is gone.
- Document text and paths are not written to logs.
- The package contains only the files the extension needs.
- Automatic tests.
