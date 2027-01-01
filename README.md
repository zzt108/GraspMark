# Graspmark

**An enhanced communication system between Claude and you. Diagrams, sounds and text make your decisions easier and well informed.**

When you work with an AI, the decisions are yours. But in a long chat, the question is easy to miss, and what you need to know for the answer is far above it. Graspmark, an extension for VS Code, puts all of it on one page:

![A question in a long chat, and the same decision on a page with text, a diagram and boxes to tick](docs/images/chat-or-page.png)

| | How it helps you decide |
| --- | --- |
| **Diagrams** | You see how things work today and what would change, instead of imagining it. |
| **Sounds** | You hear when Claude needs a decision, and for which project. |
| **Text** | You read the situation, the options and the recommendation in one place, well formatted. |
| **Ticks and "Send"** | You answer with a few clicks, and Claude goes on by itself. |

## Answer Claude without the chat

![Claude asks, you hear it, you decide, you press Send, and Claude goes on](docs/images/decision-loop.png)

- **All questions stand in one file,** each with its explanation and with boxes to tick. You read them when you have time, and write a remark where a tick is not enough.
- **"Send" is one click.** Claude notices it and goes on by itself. You have 5 seconds to take it back.
- **You can change your mind.** If you change an answer after sending, Claude notices it, stops after the step that is running, and waits for your next "Send".
- **You need not watch the screen.** On Windows, a voice says the name of the project that has new questions, so you can do something else meanwhile. When Claude Code is connected to Graspmark, the page with the questions opens by itself.
- **You try things out step by step.** When Claude needs you to check a program, each step says what to do and what you should see, and has the buttons "OK" and "Something else".
- **One page shows where every work stands,** across all your projects: which works wait for you, which are Claude's turn, and which had no progress for more than 7 days. A text in the status bar says how many wait. See [the page Work](https://github.com/zzt108/GraspMark/blob/main/docs/user-guide.md#the-page-work).
- **You approve what you see.** Claude can show the exact text of a commit or a script next to the box that you tick.

One command, "Graspmark: Set up Claude Code", teaches Claude Code this way of asking.

## Read and edit Markdown as a page

- **Edit the formatted text directly,** with a toolbar and keys for headings, lists, tasks, tables, links and images.
- **Diagrams show as drawings.** Graspmark draws PlantUML while you work, and says what is wrong with a diagram that has a mistake.
- **Code is easy to read,** with colours for more than 200 languages. A button copies it, and two clicks run a PowerShell, Bash or cmd script.
- **Links work.** Ctrl+click opens a website, a file, a heading or a line in a file.
- **Your file stays yours.** Graspmark changes only what you edit, and does not rewrite the rest of the file.

## Work on the same file at the same time

![A line from you and a line from Claude stand on the page together](docs/images/same-file.png)

When Claude or another program changes the file that you have open, you see the new text at once. What you have typed stays, also when it is not saved yet. If both of you change the same line, you get both versions and choose. There are [a few exceptions](https://github.com/zzt108/GraspMark/blob/main/docs/user-guide.md#changes-from-outside).

## Private

Opening a document sends nothing to the network. Images from the web load only after your click.

## Good to know

- This is an early version. Comments in the text are planned.
- Graspmark is tested on Windows only.
- VS Code's plain-text editor stays the default. **Shift+Alt+V** switches to the formatted page and back.
- Graspmark makes no backups. Use Git or VS Code's Local History.

**Start here:** the [user guide](https://github.com/zzt108/GraspMark/blob/main/docs/user-guide.md) says how to install Graspmark and explains everything that it can do. Something does not work, or you have an idea? [Open an issue](https://github.com/zzt108/GraspMark/issues).

## Credit and licence

Graspmark started as a fork of [vscode-markdown-wysiwyg](https://github.com/adamerose/vscode-markdown-wysiwyg) by Adam Rose. It has been changed since December 2026 and is largely rewritten; the [developer notes](https://github.com/zzt108/GraspMark/blob/main/NOTES.md#changes-from-the-original) list the changes. Its author develops it, assisted by [Claude Code](https://claude.com/claude-code): the goals, the design decisions and the approval of every step are the author's.

Copyright 2022 Adam Rose. Copyright 2026 Tóth Zsolt Zsigmond. Licensed under the GNU General Public License, version 3 or later; see `LICENSE.txt`. The licence texts of the libraries that Graspmark uses are in the package.
