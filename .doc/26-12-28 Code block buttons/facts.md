# Facts: buttons on code blocks

Read on 2026-12-28 in the code of Graspmark and in the program files of VS Code 1.151.1. What was tried in a running VS Code is in the last section.

## Graspmark today

- `fencedCode` in `src/editor/preview.js` gives the lines of a block a background and hides the fences while the cursor is elsewhere. The line of the opening fence stays as an empty line, so a button there covers no code.
- The view wraps long lines (`EditorView.lineWrapping`), so a block shows its whole text.
- Copying exists: the message `copy` with the answer `copied`, and `src/clipboard.ts`, which checks that the text has arrived. "Copy error and source" below a diagram uses it (`src/editor/diagrams.js`).
- The language of a block is the first word of `CodeInfo`, as in `sourceOf` in `diagrams.js`.
- `package.json` does not declare `untrustedWorkspaces`. By the documentation of VS Code, such an extension is off in a folder that the user does not trust. Not tried.
- The buttons of the view cannot be reached with the keyboard (backlog, "Diagrams without a mouse or with a screen reader").

## The terminal of VS Code

- `Terminal.sendText(text, false)` puts a text into the terminal without the final Enter. But `sendText` of the terminal replaces every line break with `\r`, which is Enter, and the call of an extension does not use bracketed paste (a mode in which a shell takes several lines as one text). **So all lines but the last run at once.**
- `shellIntegration.executeCommand` goes the same way, and presses Enter at the end.
- Lines that are typed one by one can go into a program that a line before has started and that waits for input.
- A task (`ProcessExecution`) starts a program with the script as its argument. Nothing is typed, and `onDidEndTaskProcess` gives the exit code. Each run is a new shell: folder and variables of the last run are gone.
- `Terminal` has no function that reads what the terminal shows. `TerminalShellExecution.read()` gives the output, but only with shell integration.

## This computer

- `pwsh` 7 and Git Bash are installed. `C:\Windows\System32\bash.exe` is there too: it starts WSL, not Git Bash. So the name `bash` alone is not safe on Windows.
- Languages of the code blocks in the Markdown files of this repository and of AiPrompts that name a shell: `bash` 20, `powershell` 6, `cmd` 3.

## Decided by the user on 2026-12-28 (question file, round 1)

- The buttons "Copy" and "Run" always show, in a quiet colour, in the first line of the block.
- Of five sketches only C goes on: each run gets a new shell, and the output shows in the terminal of VS Code.
- "Run" needs two clicks: after the first one the button says "Run now?", and after 3 seconds it goes back.
- Languages: PowerShell, Bash (Git Bash on Windows) and cmd, with their usual short names.
- The script runs in the main folder of the project. For a file outside of it: in the folder of the file.
- Graspmark does not write the output into the file (backlog, near "Guided tests").
- Example Mapping: yes.
- New wish: colours for code in the fenced blocks.

## Tried in VS Code 1.151.1 (2026-12-28)

A trial extension ran in the test copy of VS Code on the hidden desktop. Each script had several lines, an `if` with an empty line in it, and accented letters.

| Way | Result |
| --- | --- |
| `sendText` with two lines and `false` | the first line ran without a question, the second one waited |
| a task (`ProcessExecution`) | the script ran, but **VS Code saved the user's unsaved document before it** (`task.saveBeforeRun` is `always` by default) |
| a new terminal, then one line that starts a script file: `pwsh`, Windows PowerShell 5, Git Bash | everything ran in the right folder, accents were right, the terminal stayed open |
| the same with `cmd` | ran too, but `cmd` has no shell integration, so the end and the exit code are not known |

- The shell integration was there after 0.4 to 1.5 seconds.
- Git Bash gave the exit code 3 of the last command. PowerShell gave 0 for a script whose last line was `cmd /c exit 3`.
- The script file had a BOM for PowerShell, `chcp 65001` was in the text for `cmd`.

## Can Claude read the terminal of VS Code?

From the documentation of Claude Code (code.claude.com, read by a subagent on 2026-12-28):

- **The Claude Code extension in VS Code:** yes. The user can write `@terminal:` and the title of the terminal, or Claude looks by itself with a tool that gives the last commands, their exit codes and the end of the output (extension 2.1.339 or later).
- **The command line of Claude Code, connected with `/ide`, and the Code tab of the desktop app:** not documented.

## Second trial: the repaired way (2026-12-28)

The line in the new terminal starts the file as a program of its own (`roast.md`, "The fixes"). The folder of the file had an apostrophe and a space in its name.

| Shell | The script ended with | Result |
| --- | --- | --- |
| `pwsh`, Windows PowerShell 5 | `exit 3` | ran, the terminal stayed open, VS Code reports the exit code 1 |
| Git Bash | `set -e` and a command that fails | stopped at that command, the terminal stayed open, exit code 1 |
| `cmd`, started with `/d /k` | `exit 3` | ran, the terminal stayed open |

**A folder that the user does not trust:** with the package of Graspmark 0.2.17 installed, the extension is not there. In the same folder without the check of trust, it is there.

## Colours for code

- The Markdown parser of the editor (`@codemirror/lang-markdown`) can hand the text of a block to the parser of its language (`codeLanguages`). `@lezer/highlight` is there already. The view has no colours for code today.
- Parsers for JavaScript, TypeScript, HTML and CSS come with `lang-markdown`. C#, Kotlin, PowerShell, Bash, XML, Python, diff and others are in `@codemirror/legacy-modes` (MIT). `cmd` was not found there by name, not checked further.
- Risk, read in the code: the commands and drawings ask the syntax tree which block the cursor is in. With a parser inside a block, the tree has more levels there, so all of them have to be tested again.

## The text of a block, as the parser gives it (tried 2026-12-28)

The parts named `CodeText`, joined, are the text without the fences, the signs of a quote and the indent of a list item, also in a list inside a quote and with empty lines. Only the spaces of a fence that is indented by itself (one to three, outside of a list) stay in the text. An empty block has no `CodeText`, a block without a closing fence has one `CodeMark`.

## The extra spaces of a fence (tried 2026-12-28, Phase 2)

How many spaces a fence has more than the text around it: the column of the opening fence, minus the column where the first `CodeText` begins that is not empty. Up to so many spaces go from the start of each line of the code. Tried with the parser in nine cases, all right: without an indent, with two spaces, below `- a` and `1. a`, in a quote, in a list in a quote, directly behind `-`, with an empty first line, and with code that is indented less than its fence. Tabs were not tried.
