# Graspmark

Review Markdown together with Claude. Graspmark is a VS Code extension that shows a Markdown file as a formatted view you can edit, next to VS Code's own plain-text editor. Its goal is to make it easier for people and AI to communicate, and to reduce cognitive debt.

**This is an early version.** The formatted view works. The review features, comments and the work together with Claude, are planned and not built yet.

## What it does

- **You edit the Markdown itself and see it formatted.** Nothing is converted, so an edit changes only what you edit.
- Signs such as `**` show only where the cursor is. A toolbar and keys for headings, lists, tasks, quotes, code, links, images and tables. You can hide the toolbar.
- Tables show as tables, images as pictures, and PlantUML code blocks as diagrams.
- **Code blocks show their code in colours,** for more than 200 languages, and also for Gherkin, commit messages and the texts of pull requests.
- **Code blocks have a "Copy" button.** PowerShell, Bash and cmd blocks also have "Run": two clicks run the script in a new terminal.
- **Ctrl+click opens a link:** a website, a file, a heading or a line in a file.
- **A file that another program changes, such as Claude Code, is up to date at once,** and your typing is kept, also when it is not saved yet: both texts stand in the view, and saving keeps both. The few exceptions are in the [user guide](https://github.com/zzt108/GraspMark/blob/main/docs/user-guide.md#changes-from-outside).
- **A Send button for question files:** Claude asks in a Markdown file, you answer in the formatted view, and one click ticks the "done" box and saves. For 5 seconds you can take it back, and if you change something later, Claude notices it and waits.
- **A skill for Claude Code** that teaches Claude to ask this way in any project.
- **Private:** opening a document sends nothing to the network. Images from the web load only after a click.
- The plain-text editor stays the default. The formatted view opens when you ask for it.

## Install

There is no ready-made package yet. With VS Code 1.150 or newer and Node.js 24.5 or a newer 24.x:

```
git clone https://github.com/zzt108/GraspMark.git
cd GraspMark
npm ci
npm run package
code --install-extension graspmark-<version>.vsix
```

`npm run package` writes the `.vsix` file; use its real name in the last line. Graspmark is tested on Windows only.

The skill for Claude Code is a plugin of its own (Claude Code 2.1.275 or newer, in a terminal):

```
/plugin install graspmark --marketplace zzt108/GraspMark
```

The [user guide](https://github.com/zzt108/GraspMark/blob/main/docs/user-guide.md#the-skill-for-claude-code) has the way for older versions and for the desktop app, and the settings.

## Use

Open a `.md` file and switch with the button in the editor title bar or with **Shift+Alt+V**. The same key goes back to the plain text. Only the tab of this file is replaced, in the same tab group. The key works in the Explorer too, but not in the terminal, which gets the key itself.

| Command | Does |
| --- | --- |
| Open formatted view | Shows the active Markdown file in the formatted view |
| Open plain text | Returns to the plain-text editor |
| Graspmark: Open settings | Opens VS Code's settings with those of Graspmark |

Graspmark makes no backups. Use Git or VS Code's Local History.

The [user guide](https://github.com/zzt108/GraspMark/blob/main/docs/user-guide.md) has the rest: all keys, lists, tables, links, images, how to use the key from the terminal, how to get an older text back, and the limits.

## Development

- [Developer notes](https://github.com/zzt108/GraspMark/blob/main/NOTES.md): commands and architecture
- [Rules](https://github.com/zzt108/GraspMark/blob/main/.doc/rules-overview.md): what the extension promises, each checked by automatic tests
- [Backlog](https://github.com/zzt108/GraspMark/blob/main/.doc/plans-issues.md): milestones, ideas and known issues
- `.doc/` also holds the specification and the decisions of each feature

Graspmark is developed by its author, assisted by [Claude Code](https://claude.com/claude-code). The goals, the design decisions and the approval of every step are the author's.

## Credit and licence

Graspmark started as a fork of [vscode-markdown-wysiwyg](https://github.com/adamerose/vscode-markdown-wysiwyg) by Adam Rose and has been largely rewritten since.

Copyright 2022 Adam Rose. Copyright 2026 Tóth Zsolt Zsigmond. Licensed under the GNU General Public License, version 3 or later; see `LICENSE.txt`.

The formatted view uses [CodeMirror](https://codemirror.net/), under the MIT licence. [PlantUML](https://plantuml.com/) draws the diagrams, with the npm package `@plantuml/core`. The colours of code come from the engine of [Shiki](https://shiki.style/) and the grammars of `tm-grammars`. The licence texts of all of them are in the package.

## Changes from the original

Changed since December 2026:

- New name, publisher, version and command IDs.
- The formatted view is no longer the default editor for Markdown files.
- Edits reach the document one after the other, so typing fast directly after opening no longer loses text.
- An edit that VS Code refuses is reported with an error message.
- A reopened view never replaces newer text with older text.
- Changes from outside appear in the formatted view without a save, and typing no longer takes them out.
- Unsaved changes are joined with newer text of the file, and a save no longer overwrites that text, with the [exceptions in the user guide](https://github.com/zzt108/GraspMark/blob/main/docs/user-guide.md#changes-from-outside).
- CodeMirror instead of CKEditor. You edit the Markdown itself and see it formatted; nothing is converted, so nothing is lost. The document is no longer reformatted.
- No network requests, except for images from the web after a click. The web font is gone.
- Document text and paths are not written to logs.
- The package contains only the files the extension needs.
- More than 3,300 automatic tests, and counting.
