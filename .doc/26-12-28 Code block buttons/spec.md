# Specification: the buttons "Copy" and "Run" on code blocks

Status: approved by the user on 2026-12-28, with the changes after the spec review (`spec-review.md`) and the new wording of the rules. Issue: `001 code block buttons.md`, facts: `facts.md`, design options and critics: `roast.md`.

## 1. Context & Goal

A fenced code block in the formatted view gets the button "Copy". A block with a script also gets "Run". Decided by the user on 2026-12-28:

- The buttons always show, in a quiet colour, in the line of the opening fence.
- Each run gets a new terminal of VS Code, and the output shows there.
- "Run" needs two clicks.
- PowerShell, Bash (Git Bash on Windows) and `cmd` can run.
- A script runs in the main folder of the project. For a document outside of it: in the folder of the document.
- PowerShell gets `-ExecutionPolicy Bypass` for this one start.
- A document from outside of the project has "Run" too, also in the window of a trusted project.
- The terminals of Graspmark do not survive a restart or "Reload Window".

Not part of this: colours for code (the next feature), the output in the document or for Claude (backlog), a button on a drawn diagram, indented code blocks without fences, the keyboard (backlog).

## 2. Affected Files

- `src/editor/codeButtons.js` (new): the buttons, their names and the two clicks.
- `src/editor/editor.js`, `src/editor/styles.css`: add them. `copy` is there already.
- `src/script.ts` (new): which language means which shell, and why a text may not run. Pure, for the page and the host.
- `src/scriptStart.ts` (new): the content of the script file, and the line or the arguments that start it. Pure, knows no VS Code.
- `src/runScript.ts` (new): the steps of a run: check, find the program, write the file, open the terminal, start, clean up. Knows no VS Code.
- `src/vsCodeTerminal.ts` (new): the same steps through VS Code, and the search for Git Bash.
- `src/messages.ts`, `src/markdownEditor.ts`, `src/extension.ts`: the messages `run` and `runPlace`, and the clean-up at the start.
- `scripts/editorBuild.ts`: `src/script.ts` is an input of the editor.
- Tests: `test/features/CodeBlock.feature` with `test/features/steps/CodeBlock.steps.ts`, `test/support/script.test.ts`, `test/support/scriptStart.test.ts`, `test/support/runScript.test.ts`, `test/browser/editorPage.ts`, `test/window/realVsCode.ts`, `test/window/observations.ts`.
- `docs/user-guide.md`, `README.md`, `NOTES.md`, `claude-plugin/skills/graspmark/SKILL.md` (Claude learns that a block can be run, and in which folder), `.doc/rules-overview.md` (generated), `.doc/plans-issues.md`.

## 3. Architecture & Data Flow

**The buttons** stand at the right end of the line of the opening fence. While the cursor is elsewhere, that line is empty, so they cover no code. They also stand in blocks inside lists and quotes. The page takes the text from the parts that the parser calls `CodeText`: they hold neither the fences nor the signs of a quote nor the indent of a list. If the fence is indented by one to three spaces more than the text around it, also inside a list or a quote, as many are taken away from each line, as Markdown says. A press on a button moves neither the cursor nor the focus.

**"Copy"** uses the message `copy`, as the diagrams do. For two seconds the button says "Copied" or "Not copied".

**Which block gets "Run".** The first word behind the fence is the language, without regard to large and small letters: `powershell`, `pwsh`, `ps1`; `bash`, `sh`; `cmd`, `bat`. The host tells the page in `runPlace` which shells this system can have (`cmd` only on Windows) and the folder. It sends it after `initialized`, and again when the folders of the workspace change. It looks for the programs only at a run. Without this message there is no "Run". A block without a closing fence, or with nothing but spaces in it, gets none.

**A text that must not run.** What runs has to be what the user saw. So a text with one of these signs gets no "Run". In its place stands "Cannot run: invisible sign in line 3", counted from the first line of the code:

- a control sign other than tab and line break
- an invisible sign, by the Unicode property `Default_Ignorable_Code_Point` or `Cf`: zero-width signs, signs that change the direction of the text. U+FE0F directly behind a sign with the property `Extended_Pictographic` is allowed. Not `Emoji`: digits, `#` and `*` have that one too.
- half of a sign (a lone surrogate)
- a space or line sign of Unicode other than the normal space, and U+2800, which looks like one

**The two clicks.** After the first click the button says "Run now?", or with more than one line "Run 48 lines?". A second click within three seconds runs the script. After three seconds, or when the text or the language of the block changes, the button says "Run" again. Only a click with the count 1 (`detail`) counts, so a double or a triple click is one click. If the mouse moves by 3 pixels or more between the clicks, Windows gives both the count 1. So a click on the question also does not count in the first half second; the question stays. What counts is when the clicks happen, not when a busy page gets them. Only one button waits at a time. The hint of the button says "Runs with PowerShell in C:\Git\GraspMark".

**The host** (`runScript`) gets the language and the text. It does not trust the page: it checks the language and the text again with the same functions, and it asks VS Code whether the workspace is trusted. Then:

1. It finds the program and always uses its full path. If there is none, a message says so, and nothing else happens.
   - PowerShell: `pwsh` from `PATH`, else Windows PowerShell from the folder of Windows. An alias of the Microsoft Store counts, only `lstat` sees it.
   - Bash on Windows: `bin\bash.exe` in the main folder of the Git that the Git extension of VS Code uses. If that extension is off or fails, or its Git has no Bash, in the usual folders of Git. Never `usr\bin\bash.exe`, which does not find the programs of Git, and never `System32\bash.exe`, which is WSL. Elsewhere `bash` from `PATH`.
   - `cmd`: from `%ComSpec%`.
   - Entries of `PATH` that are not a full path with its drive do not count.
2. It writes the text into a new file in a new folder `graspmark-run-...` in the folder for temporary files (`mkdtemp`). PowerShell gets a BOM and `\r\n`. `cmd` gets `\r\n`, and in front the line `@"%SystemRoot%\System32\chcp.com" 65001 >nul`, so that accents are right. With the full path, because `cmd` looks for a bare name in the project folder first (tried). Bash gets `\n`.
3. It opens a new terminal with this program, the name "Graspmark: powershell" (`bash`, `cmd`), the folder, and `isTransient`. Without `isTransient`, VS Code opens the terminal again after a restart and runs a `cmd` script once more, without a click (tried). The terminal shows at once. It takes the focus when the script is started, because a script can ask something.
4. It starts the file as a program of its own. So an `exit` ends only the script, and the terminal stays open:
   - PowerShell: `Set-Location -LiteralPath '<folder>' -ErrorAction Stop; & '<program>' -NoProfile -ExecutionPolicy Bypass -File '<file>'`. If the folder has a `[` in its path, the end is `-Command 'Set-Location -LiteralPath ''<folder>'' -ErrorAction Stop; & ''<file>'''` instead: Windows PowerShell 5 does not start in such a folder. With a pair of brackets the script ran in its own folder below `C:\Windows`, with a single `[` a relative path led to `C:\` (both tried).
   - Bash: `cd '<folder>' && '<program>' '<file>'`
   - `cmd` gets nothing typed. The terminal starts with this one string as its arguments: `/d /s /k ""<program>" /d /s /c ^""<file>"^""`. It also works with `&` in the path (tried). With a pair of `%` in the path it does not: then nothing starts, and a message says so.

   The line names the folder again, because the profile of the user can have changed it. In the line for PowerShell each of `'`, `‘`, `’`, `‚` and `‛` in a path is doubled, because PowerShell ends a text at any of them. In the line for Bash `'` becomes `'\''`. Else the name of a folder could run a command.

   The line for PowerShell and Bash goes through the shell integration of VS Code, so VS Code knows the end and the exit code. If the shell integration is not there after three seconds, the line is typed. The line goes out once: what comes first counts, and later events of the shell integration change nothing. If the terminal closes before that, nothing is sent.
5. When the terminal closes, it deletes the folder. An error there is caught and not logged: the clean-up at a later start tries again. At its start Graspmark deletes folders of this kind that are older than a week: a younger one can belong to another window.

The folder of the run is the workspace folder that holds the document, also when several are open. Else it is the folder of the document, for an untitled document the first workspace folder, else the folder of the user.

**No task.** A task of VS Code would do most of this, but VS Code saves all unsaved documents before it (tried).

**Messages** (`showWarningMessage`), without the text of the script:

- "Graspmark did not find PowerShell." ("Git Bash", "Bash", "cmd")
- "Graspmark could not start the script." The file could not be written, its path has a pair of `%` for `cmd`, or a path has a control sign, which would be a key such as Enter in a terminal. If the terminal does not start, VS Code says so itself.
- "cmd cannot run in a network folder." It would run in `C:\Windows` (tried). Nothing starts.

## 4. Edge Cases & Risks

- **Safety.** Somebody else may have written the document. Nothing runs without two clicks: not at opening, not with "Send", not by a message from a diagram (`Diagram.NothingRuns`). In a workspace that is not trusted, VS Code turns Graspmark off (tried). The trust belongs to the window: a file from another folder, opened in the window of a trusted project, has "Run" too. There, a bad script is as dangerous as in a terminal.
- **Letters that look the same** as others, such as a Cyrillic "а", are not found.
- **One very long line** says "Run now?", although its end can be out of sight.
- **Changed after the click:** what runs is the text that the page shows at the second click. If it changes between the clicks, the button goes back.
- **"Reload Window" and quitting** close the terminals of Graspmark and end a script that still runs. VS Code does not bring them back.
- **`$PSScriptRoot`, `%~dp0` and `$0`** mean the temporary folder, not the project. For the user guide.
- **The history of the shell** gets the line with the temporary file.
- **Folder of the temporary files with `'`, `’`, a space, `&` or brackets:** examples for `scriptStart`, and for `cmd` a real run.
- **Emoji joined out of several ones** (U+200D) and digits in a box (`1️⃣`) keep "Run" away.
- **`cmd`:** `for` needs `%%i`, as in every `.cmd` file. For the user guide.
- **Between runs** nothing is kept: neither `cd` nor variables.
- **The script does not see** functions and short names from the user's PowerShell profile. It sees the environment.
- **A profile that asks something** when a shell starts, without shell integration: the line can go into that question.
- **A script that still runs** when the terminal is closed ends, as always in VS Code.
- **A backtick directly in front of a `[`** in the folder: PowerShell itself starts no program there, so the script gives no output (tried). No script runs in a wrong folder.
- **A `cmd` script that runs for more than a week:** if another window of VS Code starts then, it can delete the script file. `cmd` reads its file line by line, so the script would end with an error (not tried).
- **Logs:** Graspmark writes neither the text nor a path into a log (`Privacy.NoDocumentTextInLogs`). VS Code itself writes the path of the temporary script file into its log `ptyhost.log` for each `cmd` run. It holds neither the text of the script nor the path of the document. Accepted by the user on 2026-12-28.
- **macOS, Linux, a remote folder:** meant to work, not tested, as the rest of Graspmark.

## 5. Verification Strategy — Rules & Examples

Example Mapping: yes (user, 2026-12-28). All rules are new, in `test/features/CodeBlock.feature`. Examples with (VS Code) carry `@slow`.

Words for the head of the feature file:

- **Code block:** the lines between two lines of three or more backticks. These two lines are its fences. The word behind the first fence is its language.
- **Script:** the text of a code block whose language is PowerShell, Bash or cmd. These are programs that carry out typed commands.
- **Terminal:** the part of the VS Code window in which such a program runs and shows its output.
- **Project:** the folder that is open in VS Code.
- **Invisible sign:** a character that does not show, or that looks like a normal space and is not one.

| Rule ID | Open questions |
| --- | --- |
| `CodeBlock.Copied` | none |
| `CodeBlock.RunOffered` | none |
| `CodeBlock.RunAsksBack` | none |
| `CodeBlock.ScriptRuns` | none |

**Rule: CodeBlock.Copied.** Each code block that is not empty has the button "Copy". It puts the code on the clipboard, without the fences. In a quote or a list, it also leaves out the `>` or the indent at the start of each line. For two seconds the button then says "Copied", or "Not copied" if the clipboard did not take the text.

| Input | Expected |
| --- | --- |
| a block with `a`, an empty line and two spaces before `b` | the clipboard holds exactly this, without a line end behind `b` |
| the same in a quote, in a list, in a list in a quote | the same text |
| the fence and the code indented by two spaces, also below `- a` with two spaces more than needed | the text without these two spaces |
| a block that begins with four backticks and holds a line of three | the line of three is in the text |
| a block without a language, a block without a closing fence | has "Copy" |
| an empty block, an indented block without fences | has no button |
| a drawn PlantUML diagram | no button; after a click into it, "Copy" is there |
| a click on "Copy" | the button says "Copied", after two seconds "Copy"; the cursor stays |
| the clipboard takes no text | "Not copied" |

**Rule: CodeBlock.RunOffered.** A code block has the button "Run" only if its language is PowerShell, Bash or cmd. If the script holds an invisible sign, a message with the number of its line stands in place of "Run". The first line of the script has the number 1. The reason: such a script can do something else than the user sees.

| Input | Expected |
| --- | --- |
| the languages `powershell`, `pwsh`, `ps1`, `bash`, `sh`, `cmd`, `bat`, `PowerShell` | "Run" |
| `json`, `console`, `text`, `shellscript`, no language | no "Run", but "Copy" |
| `cmd` on a system without it | no "Run" |
| a block without a closing fence, or with nothing but empty lines | no "Run" |
| a zero-width space, a sign that changes the direction, a non-breaking space, an escape sign, U+2800, a `1` with U+FE0F behind it, each in line 3 | "Cannot run: invisible sign in line 3", and "Copy" stays |
| a tab, accented letters, `⚠️` | "Run" |
| the mouse rests on "Run" | the hint names the shell and the folder |

**Rule: CodeBlock.RunAsksBack.** The first click on "Run" runs nothing. The button then asks "Run now?", or "Run 48 lines?" if the script has more than one line. Only a second click runs the script, and only from half a second to three seconds after the first one. So a click or a double click by mistake runs nothing.

| Input | Expected |
| --- | --- |
| one click | "Run now?", nothing runs |
| a second click after one second | runs once, the button says "Run" |
| a second click after more than three seconds | "Run now?", nothing runs |
| a double click, a triple click | "Run now?", nothing runs |
| a second click after less than half a second, also if Windows counts it as a click of its own | "Run now?", nothing runs |
| a double click on "Run now?" | runs once |
| a script with 48 lines | "Run 48 lines?" |
| the text or the language of the block changes between the clicks | "Run", nothing runs |
| the text above the block changes between the clicks | the second click runs the script |
| a click on "Run" of one block, then of another | the first one says "Run" again, nothing runs |

**Rule: CodeBlock.ScriptRuns.** Graspmark opens a new terminal for each run, in the project folder, and runs the whole script there. If the document is not in the project, the script runs in the folder of the document. The terminal stays open, so that the user can read the output. What runs is the text in the formatted view, also if it is not saved, and Graspmark does not save the document for it.

| Input | Expected |
| --- | --- |
| a script with several lines, an empty line in an `if`, and accents: PowerShell, Bash, `cmd` (VS Code) | the script wrote its file into the main folder, with the right letters; a terminal "Graspmark: powershell" is open |
| a script that ends with `exit 3` (VS Code) | the terminal is still open |
| a `cmd` script in a project whose folder holds a `chcp.cmd` (VS Code) | the script runs, `chcp.cmd` does not |
| a profile that goes to another folder (Bash) | the script runs in the project folder |
| VS Code is closed and started again while the terminal of a `cmd` run is open (VS Code) | the script has run once |
| a document with unsaved text (VS Code) | the text is still unsaved |
| a document in the folder `.doc` of the project | the main folder of the project |
| a document outside of the project | the folder of the document |
| the program is missing | the message, no terminal, no file |
| `cmd` in a network folder | the message, no terminal, no file |
| `run` with the language `json`, or with an invisible sign in the text | the host runs nothing |
| the workspace is not trusted | the host runs nothing |
| the terminal closes | the script file is gone |

**Tests without a rule:** `scriptStart.test.ts`: content and start for each shell, with `'`, `’`, a space, `&` and brackets in the path. The shells really start there. The test takes `NoDefaultCurrentDirectoryInExePath` out of the environment: Claude Code sets it, and it would hide the fault with `chcp`. `runScript.test.ts`: the search for the programs, never `System32\bash.exe` or `usr\bin\bash.exe`, no relative entry of `PATH`; the line is typed after three seconds without shell integration; it goes out once when the event comes twice, or after the line was typed; nothing goes out when the terminal closes first; an error of the clean-up is caught; the clean-up leaves folders younger than a week.

**Bug class:** not a bug.

**Guided manual check:** yes, with the user, about 5 minutes, in the test copy of VS Code: copy a block and paste it, run a script of several lines, run one that asks for an answer, click "Run" once and wait. It answers whether the buttons are quiet but easy to find, and whether the question "Run now?" is noticed.

## 6. Diagrams

```plantuml
@startuml
!include ../style.puml
actor User
participant "Formatted view" as Page
participant "Host" as Host
participant "Terminal\nof VS Code" as Terminal
Host -> Page : runPlace (shells, folder)
User -> Page : click on "Run"
Page -> User : "Run now?"
alt second click, 0.5 to 3 seconds after the first
  User -> Page : click
  Page -> Host : run (language, text)
  Host -> Host : checks the language, the text\nand the trust of the workspace
  Host -> Host : finds the program,\nwrites the script file
  alt something is missing
    Host -> User : message
  else
    Host -> Terminal : opens a new one in the folder
    Host -> Terminal : starts the file
    Terminal -> User : output
    User -> Terminal : closes it, when done
    Host -> Host : deletes the script file
  end
else no click, or the block changes
  Page -> User : "Run"
end
@enduml
```
