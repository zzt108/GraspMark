# Design options: running a script from a code block

## The idea that goes to the critic: C, a new terminal for each run

1. A closed fenced code block with the language `powershell`, `pwsh`, `ps1`, `bash`, `sh`, `cmd` or `bat` has the button "Run" beside "Copy", in the line of the opening fence.
2. The first click turns the button into "Run now?". The second click within 3 seconds runs the script. After 3 seconds, or when the text of the block changes, it is "Run" again. A double click counts as one click.
3. The hint of the button names the shell and the folder.
4. The page sends the language and the text of the block to the host, without the signs of a quote and the indent of a list. The host checks the language again, and refuses a text with control signs or signs that change the direction of the text.
5. The host writes the text into a new file in the temporary folder of the computer: with a BOM for PowerShell, with `chcp 65001` in front for `cmd`.
6. The host opens a new terminal of VS Code with the program of that language, named "Graspmark: powershell" and so on, in the main folder of the project. For a document outside of the project: in the folder of the document. An untitled document: the main folder of the project, or the user's folder.
7. When the shell is ready (shell integration, or 3 seconds without it), the host sends one line that starts the file: `. 'file'`, `source 'file'` or `call "file"`.
8. The terminal stays open, and the user can go on typing in it. Each run opens another one. The user closes them.
9. PowerShell means `pwsh`, or Windows PowerShell if that is missing. Bash on Windows means Git Bash, found through the Git extension of VS Code or its usual folder, never `System32\bash.exe`. If the program is missing, a message says so.
10. The file is deleted when its terminal closes, and leftovers at the next start of Graspmark.
11. Nothing runs without the two clicks. In a folder that the user does not trust, VS Code turns Graspmark off.

## What the critic found (2026-12-28), and the answer

No fatal flaw.

| Flaw | Severity | Answer |
| --- | --- | --- |
| `exit` or `set -e` ends the terminal, and its output is gone | serious | fix 1 |
| Line endings: Windows ones break Bash, others can break `cmd` | serious | fix 2 |
| Windows PowerShell refuses script files by default | serious | fix 1 |
| Invisible signs pass the check | serious | fix 3 |
| A long script can run although its end was never in sight | serious | fix 4 |
| "Off in a folder that is not trusted" is not tried | serious | tried, see `facts.md`; the host also asks VS Code before each run |
| After 3 seconds without shell integration the line can go to a question of the user's profile | serious | fix 5; stays possible for a PowerShell or Bash without shell integration |
| `for %i` has to be `for %%i` in a file for `cmd` | serious | stays, goes into the user guide |
| Letters of other alphabets that look the same | serious | stays |
| An apostrophe in the path of the file | minor | fix 2 |
| The clean-up can hit a file that another window still uses | minor | fix 6 |
| Two clicks exist only in the page, the host cannot check them | minor | stays: only our own script runs in the page (`Diagram.NothingRuns`) |
| More than one project folder in the window | minor | the folder that holds the document |
| Signs of quotes and lists are new logic | minor | goes into the examples of the specification |
| Not reachable with the keyboard | minor | backlog |

## The fixes

1. The line in the new terminal starts the file as a program of its own, so an `exit` ends only the script: `& 'pwsh' -NoProfile -ExecutionPolicy Bypass -File 'file'`, `bash 'file'`. `Bypass` holds for this one start, and a rule of the company still wins.
2. The file gets `\n` for Bash and `\r\n` for `cmd` and PowerShell. An apostrophe in the path is written as the shell wants it.
3. No "Run" for a text with a control sign (other than tab and line break), an invisible sign (`Default_Ignorable_Code_Point`), or a space other than the normal one. U+FE0F directly behind an emoji is allowed.
4. The second step names the size: "Run now?" for one line, "Run 48 lines?" for more.
5. `cmd` gets nothing typed: it starts with `/d /k` and a command that starts the file with a second `cmd`.
6. A file goes when its terminal closes. At its start Graspmark deletes only leftovers that are older than a week.

## The check of the fixes (second critic, 2026-12-28)

Fixes 1, 2 and 6 hold. Taken over:

- Every program is started by its full path, also the inner one: a bare `cmd` or `bash` could start a file of that name in the project, or WSL.
- Fix 3 refuses every line or paragraph sign and every space of Unicode but the normal space, the tab and the line break.

Known limits that stay:

- An emoji that is joined out of several ones (U+200D) keeps "Run" away.
- One very long line says "Run now?", although its end can be out of sight.
- `cd` and variables of a script are gone when it ends. The script does not see functions and short names from the user's profile, but it sees the environment of the terminal.
- A folder for temporary files with `&` or brackets in its name is to be tested with `cmd`.

Both trials are in `facts.md`.

## Dropped sketches

- **A, typed without Enter:** left out by the user. VS Code turns every line break into Enter (tried), so it works for one line only.
- **B, typed and run in one terminal:** left out by the user. A command that asks something gets the next line as its answer.
- **D, output below the block:** left out by the user. The most work, and programs that ask something do not work in it.
- **E, copy and open the terminal:** left out by the user. Hardly more than "Copy".
- **C as a task of VS Code:** VS Code saves the user's unsaved documents before a task (tried).
