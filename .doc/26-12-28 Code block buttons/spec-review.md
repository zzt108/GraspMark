# Spec review: the buttons "Copy" and "Run" on code blocks

Phase 1b, 2026-12-28. Reviewed: `spec.md`, with `001 code block buttons.md`, `facts.md`, `roast.md` and `brief.md`. Base: `main`, f976bb2.

## Summary and verdict

**Needs changes.** The decisions of the user hold: a new terminal for each run, two clicks, three shells. Two findings break the promise that only the seen text runs, and only after two clicks. Both concern `cmd`, and each has a small repair. The nine findings of medium severity are gaps that would come up in Phase 3 or stay unnoticed. All can be repaired in the text of the spec.

| No. | Severity | Finding |
| --- | --- | --- |
| 1 | [HIGH] | `chcp` in front of a `cmd` script can start a program from the project folder |
| 2 | [HIGH] | VS Code can run a `cmd` script again when it restores the terminal |
| 3 | [MED] | A profile that changes the folder makes the script run somewhere else |
| 4 | [MED] | `cmd` does not start a file whose path holds `&` |
| 5 | [MED] | A curly quote in the path breaks the line for PowerShell |
| 6 | [MED] | Some invisible signs pass the check |
| 7 | [MED] | A triple click runs the script |
| 8 | [MED] | The shell integration can report more than once, or late |
| 9 | [MED] | In a list or a quote, extra spaces of the fence stay in the text |
| 10 | [MED] | "Not trusted" does not cover a single file from outside the project |
| 11 | [MED] | The search for the programs is not exact, and contradicts `runPlace` |
| 12 | [LOW] | `cmd` in a network folder runs in `C:\Windows` |
| 13 | [LOW] | Errors of the clean-up can put a path into a log |
| 14 | [LOW] | `$PSScriptRoot`, `%~dp0` and `$0` mean the temporary folder |
| 15 | [LOW] | Two statements are not right: how Bash reads a file, and the message about the terminal |
| 16 | [LOW] | Small gaps and contradictions in the wording |

"Tried" means a trial on this computer with own files, outside of VS Code: `cmd`, PowerShell 7, Git Bash, Node, Chromium and the Markdown parser of the editor. "Read" means read in the program files of VS Code 1.151.1. "Concluded" means neither. VS Code was not started.

`W` is `out/vs/workbench/workbench.desktop.main.js`, `P` is `out/vs/platform/terminal/node/ptyHostMain.js` and `E` is `out/vs/workbench/api/node/extensionHostProcess.js`. The number is the place in the file. "Line" with a number means `spec.md`.

## High

### 1. `chcp` in front of a `cmd` script can start a program from the project folder

Line 54 puts `chcp 65001` in front of the script. `chcp` is no command of `cmd` itself but the program `chcp.com`, and `cmd` looks for programs in the current folder first. The current folder is the project, or the folder of a document from outside, such as the downloads.

**Input (tried):** the project folder holds a file `chcp.cmd`, and the script is `echo the script`. The planted file ran. The script did not run at all, because a `.cmd` file that starts another one without `call` does not come back. The user has seen only a harmless `echo`, and it was Graspmark's own line that started the other file.

With the full path of `chcp.com` the script ran and the planted file did not (tried). The trial needs an environment without `NoDefaultCurrentDirectoryInExePath`, which is the usual state of Windows. The session of Claude Code sets this variable, so a test started from it would not notice the fault.

```diff
-`cmd` gets `\r\n` and `chcp 65001` in front, so that accents are right.
+`cmd` gets `\r\n`, and in front the line `@"%SystemRoot%\System32\chcp.com" 65001 >nul`, so that accents are right. With the full path, because `cmd` looks for a bare name in the project folder first.
```

Proposed example for `CodeBlock.ScriptRuns`:

```diff
+| a `cmd` script in a project whose folder holds a `chcp.cmd` | the script runs, `chcp.cmd` does not |
```

The test has to remove `NoDefaultCurrentDirectoryInExePath` from the environment of the shell.

### 2. VS Code can run a `cmd` script again when it restores the terminal

Line 59 gives the script to `cmd` as an argument of the terminal. VS Code keeps terminals over a restart, and starts them again with the same arguments. Read:

- `terminal.integrated.enablePersistentSessions` is on, and `persistentSessionReviveProcess` is `onExit` (`W` 23360291).
- `onExit` applies when VS Code quits, also when its last window is closed on Windows (`W` 23465389).
- A terminal with a name of its own counts as used, also if nobody typed into it (`P` 397978).
- The stored state holds `shellLaunchConfig`, and the new process is made from it (`P` 384582 and 385111). An extension's `shellPath` and `shellArgs` are part of it (`W` 5892539).
- Terminals of extensions are not left out. Only `isTransient` leaves one out (`W` 22220807, 22145879, 23419051).

**Input:** the user runs a `cmd` script, leaves the terminal open as the spec suggests, and quits VS Code. At the next start VS Code opens the terminal again and starts the script file, without a click. Whether the file is still there depends on whether Graspmark could delete it during the shutdown. If it could not, the file stays for a week. The steps were read; the restart was not tried.

A second effect has the same cause. "Reload Window" keeps the process, but the view of the terminal in the old window is closed with the reason `Shutdown`. If the clean-up of line 62 runs then, it deletes a file that `cmd` still reads. Tried: `cmd` stops in the middle with "The batch file cannot be found." That the event arrives during a reload is concluded.

PowerShell and Bash are not affected by the first effect: the line is typed, and is no argument.

**Repair:** `isTransient: true` in the options of the terminal, for all three shells. The price: "Reload Window" ends a script that still runs.

```diff
-3. It opens a new terminal with this program, the name "Graspmark: powershell" (`bash`, `cmd`), and the folder.
+3. It opens a new terminal with this program, the name "Graspmark: powershell" (`bash`, `cmd`), the folder, and `isTransient`. Without `isTransient`, VS Code would open the terminal again after a restart and run a `cmd` script once more.
```

```diff
+- **"Reload Window" and quitting** close the terminals of Graspmark and end a script that still runs. VS Code does not bring them back.
```

Proposed example, (VS Code): "VS Code is closed and started again while a terminal of a run is open: the script has run once." If that is too costly for a slow test, it belongs in the guided manual check.

## Medium

### 3. A profile that changes the folder makes the script run somewhere else

The terminal starts in the folder of the run. Then the shell reads the profile of the user, and only then comes the line of Graspmark. A `Set-Location C:\Dev` in the PowerShell profile or a `cd` in `.bashrc` is not rare.

**Input (tried with Git Bash, outside VS Code):** a start file with `cd /c/Windows`, started in the project folder. The next command ran in `/c/Windows`. The hint has said "in C:\Git\GraspMark", and a script such as `Remove-Item * -Recurse` would clear the wrong folder. `cmd` is safe: `/d` leaves out its start commands.

```diff
-   - PowerShell: `& '<program>' -NoProfile -ExecutionPolicy Bypass -File '<file>'`
-   - Bash: `'<program>' '<file>'`
+   - PowerShell: `Set-Location -LiteralPath '<folder>'; & '<program>' -NoProfile -ExecutionPolicy Bypass -File '<file>'`
+   - Bash: `cd '<folder>' && '<program>' '<file>'`
+   The line names the folder again, because the profile of the user can have changed it.
```

If the folder is gone, PowerShell would go on after the error. `Set-Location ... -ErrorAction Stop` prevents that (concluded).

### 4. `cmd` does not start a file whose path holds `&`

Line 59 does not say how the arguments are written, and the obvious ways fail. `cmd` takes away quotes when the text between them holds a special sign.

**Input (tried):** a folder named `a&b (x) [y] 'q' ^c`.

| Arguments of the terminal | Result |
| --- | --- |
| `/d /k ""<cmd>" /d /c "<file>""` | `'...\a' is not recognized`, then `'b' is not recognized` |
| `/d /s /k ""<cmd>" /d /s /c ""<file>"""` | the same |
| `/d /s /k ""<cmd>" /d /s /c ^""<file>"^""` | the script ran |

In the first two cases `cmd` treats the part behind `&` as a command of its own. A `%` pair in the path, such as `%OS%`, fails in all three. `shellArgs` has to be one string: a list would be quoted again (`index.d.ts:12487`; the second half is concluded).

```diff
-   - `cmd` gets nothing typed. The terminal starts with `/d /k` and a second `cmd` that runs the file.
+   - `cmd` gets nothing typed. The terminal starts with this one string as its arguments: `/d /s /k ""<program>" /d /s /c ^""<file>"^""`. A path with a pair of `%` does not work: then the message "could not start" comes, and nothing starts.
```

### 5. A curly quote in the path breaks the line for PowerShell

PowerShell takes `‘`, `’`, `‚` and `‛` for an apostrophe. Line 153 has examples only for `'`.

**Input (tried):** a folder `it’s a`. With only `'` doubled: "The string is missing the terminator". With `’` doubled as well, the script ran. The temporary folder is below the name of the user, so a user name can bring such a sign. The folder of the run is now in the line too (finding 3), and its name can come from somebody else: a project named `x’; calc; ‘` would run `calc`. So this is also a matter of safety.

```diff
+   In the line for PowerShell each of `'`, `‘`, `’`, `‚` and `‛` in a path is doubled, because PowerShell ends a text at any of them. In the line for Bash `'` becomes `'\''`.
```

Add `’` to the paths of `scriptStart.test.ts`.

### 6. Some invisible signs pass the check

Tried with the properties that lines 41 to 43 name, and drawn in Chromium with Consolas:

| Sign | Looks like | Caught |
| --- | --- | --- |
| U+FE0F behind `1`, `#` or `*` | nothing | no, if "emoji" is read as `\p{Emoji}`: digits, `#` and `*` have this property |
| U+FFF9 to U+FFFB | nothing, width 0 | no: they are not in `Default_Ignorable_Code_Point` |
| U+2800, an empty Braille sign | a space | no: it is neither a space nor invisible by its property |

**Input:** `rm *` followed by U+FE0F looks like `rm *`, and means another file name.

```diff
-- an invisible sign, by the Unicode property `Default_Ignorable_Code_Point`: zero-width signs, signs that change the direction of the text. U+FE0F directly behind an emoji is allowed.
-- a space or line sign of Unicode other than the normal space
+- an invisible sign, by the Unicode property `Default_Ignorable_Code_Point` or `Cf`: zero-width signs, signs that change the direction of the text. U+FE0F directly behind a sign with the property `Extended_Pictographic` is allowed. Not `Emoji`: digits, `#` and `*` have that one too.
+- half of a sign (a lone surrogate)
+- a space or line sign of Unicode other than the normal space, and U+2800, which looks like one
```

Two examples for the table of `CodeBlock.RunOffered`: `1` with U+FE0F behind it, and U+2800. Both: "Cannot run".

### 7. A triple click runs the script

Line 45: "The second click of a double click does not count." Chromium counts on: a triple click gives `detail` 1, 2 and 3 (tried). The third one is not "the second click of a double click", so it would run the script, well within a second. An impatient user clicks like this.

```diff
-The second click of a double click does not count.
+Only a click with the count 1 (`detail`) counts, so a double or a triple click is one click.
```

```diff
-| a double click | "Run now?", nothing runs |
+| a double click, a triple click | "Run now?", nothing runs |
+| a double click on "Run now?" | runs once |
```

### 8. The shell integration can report more than once, or late

Line 61 does not say that the script starts only once. Two ways to start it twice:

- `onDidChangeTerminalShellIntegration` fires again when the shell reports another folder (`E` 1536612 and 1531934, read). A script with `cd` or a slow profile can cause that.
- The shell integration comes after four seconds, when the line has already been typed. On this computer it came after 0.4 to 1.5 seconds (`facts.md`, line 49), but a slow profile takes longer.

The spec also does not say what happens when the terminal closes during the wait. Then the wait has to end, and nothing may be sent.

A third point: the terminal takes the focus before the line is there. What the user types in that time stands in front of the line. With shell integration VS Code clears the prompt first (`W` 22225787, read); without it, the line is damaged.

```diff
-If the shell integration is not there after three seconds, the line is typed.
+If the shell integration is not there after three seconds, the line is typed. The line goes out once: what comes first counts, and later events of the shell integration change nothing. If the terminal closes before that, nothing is sent. The terminal takes the focus only when the line is out.
```

Add to `runScript.test.ts`: the event comes twice; the event comes after the line was typed; the terminal closes after one second.

### 9. In a list or a quote, extra spaces of the fence stay in the text

Line 35 takes the spaces of an indented fence away only outside of lists and quotes. Markdown does it everywhere. Tried with the parser:

| Source | Text of the first line |
| --- | --- |
| `1. a`, then a fence indented by 6 | `   cat <<EOF` |
| `- a`, then a fence indented by 4 | `  cat <<EOF` |
| `>`, then a fence with 2 extra spaces | `  cat <<EOF` |

Four spaces below `1. ` leave one space, and people and Claude often write it like this. Then a closing `EOF` in Bash is not found. A PowerShell here-string fails with "White space is not allowed before the string terminator" (tried).

```diff
-If the fence of a block outside of lists and quotes is indented by one to three spaces, as many are taken away from each line, as Markdown says.
+If the fence is indented by one to three spaces more than the text around it (also inside a list or a quote), as many are taken away from each line, as Markdown says.
```

```diff
-| the fence and the code indented by two spaces | the text without these two spaces |
+| the fence and the code indented by two spaces, also below `- a` with two spaces more than needed | the text without these two spaces |
```

### 10. "Not trusted" does not cover a single file from outside the project

Line 75 says that VS Code turns Graspmark off in a workspace that is not trusted. The trust belongs to the window, not to the file. If the user opens a file from the downloads in the window of a trusted project, VS Code asks once. After "Open" it remembers this for the workspace, and does not ask again (`W` 4989203 and 4982807, read). `workspace.isTrusted` stays true. So a file from a stranger gets "Run", and by line 64 the script runs in the folder of that file. The brief promises more than that: "Olyan mappában sincs, amelyet a VS Code-ban nem jelöltél megbízhatónak."

The user has decided that such documents can run, so only the text has to change. The hint names the folder, which helps.

```diff
-In a workspace that is not trusted, VS Code turns Graspmark off (tried). In a trusted one, a bad script is as dangerous as in a terminal.
+In a workspace that is not trusted, VS Code turns Graspmark off (tried). The trust belongs to the window: a file from another folder, opened in the window of a trusted project, has "Run" too. There, a bad script is as dangerous as in a terminal.
```

For the brief, a sentence after "megbízhatónak": "Ha viszont egy megbízható projekt ablakában nyitsz meg egy máshonnan kapott fájlt, abban ott a gomb."

### 11. The search for the programs is not exact, and contradicts `runPlace`

- **Git Bash.** "Beside the `git`" is not enough. Git has two `bash.exe`. `Git\usr\bin\bash.exe`, started without the variables of Git, finds neither `ls` nor `grep` nor `git`; `Git\bin\bash.exe` finds all three (tried). `git.exe` itself can be in `cmd`, `bin` or `mingw64\bin`.
- **`pwsh` from the Microsoft Store** is an alias in `WindowsApps`. For such aliases `fs.existsSync` says false and `fs.stat` fails with `EACCES`; `fs.lstat` works (tried with `winget.exe` and `wt.exe`). With the usual check, Graspmark would silently take Windows PowerShell 5.
- **Paths without a drive.** `path.isAbsolute('\\tools')` is true (tried), although the drive is open.
- **The Git extension** can be turned off. Then its `getAPI` throws (concluded), and the usual folders have to be tried.
- **Two answers to a missing program.** Line 37 says that `runPlace` names the shells "there are on this system", so a missing one has no button. Line 49 and the example in line 148 show a message after the click.

```diff
-   - PowerShell: `pwsh` from `PATH`, else Windows PowerShell from the folder of Windows.
-   - Bash on Windows: beside the `git` that the Git extension of VS Code uses, else in the usual folders of Git.
+   - PowerShell: `pwsh` from `PATH`, else Windows PowerShell from the folder of Windows. The alias of the Microsoft Store counts; only `lstat` sees it.
+   - Bash on Windows: `bin\bash.exe` in the main folder of the Git that the Git extension of VS Code uses, also if that extension is off or fails: then in the usual folders of Git. Never `usr\bin\bash.exe`, which does not find the programs of Git.
```

```diff
-The host tells the page in `runPlace` which shells there are on this system (`cmd` only on Windows) and the folder.
+The host tells the page in `runPlace` which shells this system can have (`cmd` only on Windows) and the folder. It looks for the programs only at a run. It sends `runPlace` after `initialized`, and again when the folders of the workspace change.
```

## Low

### 12. `cmd` in a network folder runs in `C:\Windows`

Tried with a folder that begins with `\\`: "UNC paths are not supported. Defaulting to Windows directory." The script then runs in `C:\Windows`, although the hint names the project. Proposal for section 4: for such a folder `cmd` gets the message "Graspmark could not start the script.", and nothing starts.

### 13. Errors of the clean-up can put a path into a log

Deleting can fail, for example while a program still holds the file. The error of Node holds the whole path, and an error that nobody catches goes into the log of VS Code (concluded). That would break `Privacy.NoDocumentTextInLogs`.

```diff
-5. When the terminal closes, it deletes the folder.
+5. When the terminal closes, it deletes the folder. An error there is caught and not logged; the clean-up at a later start tries again.
```

The spec should also name `mkdtemp` for the folder: its name cannot be guessed, and on macOS and Linux only the user can read it.

### 14. `$PSScriptRoot`, `%~dp0` and `$0` mean the temporary folder

Tried with `$PSScriptRoot`. `cd /d %~dp0` in front of a script, which is common in `.cmd` files, leaves the project folder. For section 4 and the user guide, beside "`for` needs `%%i`".

### 15. Two statements are not right

- **Line 85:** "Bash and PowerShell have read the file by then." Bash reads the file bit by bit: a script that was changed during its `sleep` went on with the new text (tried). Deleting the file did no harm: a script of more than 8 KB still ran to its end (tried). The sentence can go, because the script ends with the terminal anyway.
- **Line 71:** "The file or the terminal could not be made." `createTerminal` returns at once, and the process starts later (`E` 1282370). If it fails, VS Code shows a message of its own (concluded). Graspmark can notice only the file.

```diff
-- "Graspmark could not start the script." The file or the terminal could not be made.
+- "Graspmark could not start the script." The file could not be written. If the terminal does not start, VS Code says so itself.
```

### 16. Small gaps and contradictions in the wording

- **Rule `CodeBlock.Copied`** says "Each fenced code block has the button", its example says that an empty block has none. Proposal: "Each fenced code block that is not empty".
- **"Invisible sign in line 3":** the third line of the block or of the document? The view shows no line numbers. Proposal: the line of the block, counted from the first line of code.
- **Changed between the clicks:** only "the text of the block" is named. If the language changes from `bash` to `cmd`, the same text means something else. Proposal: "the text or the language".
- **The history of the shell:** each run leaves the line with the temporary file in the history of PowerShell or Bash, so the arrow up key brings it back (concluded). For section 4.
- **Section 2:** the buttons add the words "Copy" and "Run" to the page. Steps that compare the visible text of a code block can turn red. `View.steps.ts` is not listed.

## Simplicity

The spec holds nothing beyond the request. One simpler way was looked at: start PowerShell and Bash like `cmd`, with the script as an argument. Then nothing is typed, and the wait, the late event and finding 3 are gone. But VS Code adds its shell integration only to a few known arguments (`P` 300151), so Claude Code would no longer see the exit code. The way of the spec is better.

## Checked and found right

- The parts of `CodeText` leave out the fences, the signs of a quote and the indent of a list. A block is never cut off, also in a text of 1 MB (tried with the parser).
- `& ( ) [ ] ^ %` in the path do no harm in the line for PowerShell (tried).
- VS Code does not restart a terminal of an extension by itself when environment variables change (`W` 22250844, read).
- `git.path` can be set only for the computer, not by a project (`extensions/git/package.json`).
- The way of `copy` and the diagram agree with section 3, and `brief.md` agrees with `spec.md` apart from finding 10.

## Not checked

- Nothing was tried in a running VS Code. This concerns findings 2, 8, 10 and 13 most of all.
- Windows PowerShell 5, macOS, Linux, a remote window, a `pwsh` from the Microsoft Store itself.
- Where the button stands in a narrow window, with a long line behind the fence, or in the comparison view of Git.
- Whether the `Emoji` trap of finding 6 would happen: it depends on how the check is written.

## Checked by the main session, 2026-12-28

No finding was rejected.

- **Tried again in the test copy of VS Code 1.151.1:**
  - Finding 2: after quitting and starting again, the `cmd` script had run twice. With `isTransient` it had run once. The second effect did not show: "Reload Window" reported no closed terminal in the old window. With `isTransient` it did, and the terminal ended.
  - Finding 4: the string of the review ran a script in the folder `a&b (x) [y] 'q' ^c`.
  - Finding 8: the event of the shell integration came three times in one terminal, with one `cd`.
- **Tried again outside of VS Code:** findings 1, 3 (Git Bash), 5 (with a folder name that ran a command), 6, 9 and 11. `Set-Location -ErrorAction Stop` ends the line in PowerShell 7 and in Windows PowerShell 5.
- **Read:** findings 7 and 10. The low findings were read, not tried again.
- **Different from the proposal:** a network folder gets a message of its own (finding 12).
