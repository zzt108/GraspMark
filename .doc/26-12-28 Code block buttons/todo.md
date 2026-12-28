# Tasks: the buttons "Copy" and "Run" on code blocks

Specification: `spec.md`. Approved by the user on 2026-12-28, with the changes after the spec review and the new wording of the four rules.

Each new example is seen red before the code that makes it green. The slow tests take 2 to 3 minutes for each run; they are planned in tasks 9 and 11. A decision stands in front of the first task that it caused. The examples are the tables of `spec.md` section 5.

**Decision (user, 2026-12-28):** colours for code are the next feature, with a PR of its own. **Why:** not recorded.

**Decision (user, 2026-12-28):** Graspmark puts the output neither into the document nor to Claude. **Why:** not recorded; it is in the backlog, near "Guided tests".

**Decision (user, 2026-12-28):** the ways A, B, D and E to run a script are left out (`roast.md`, "Dropped sketches"). **Why:** the choice itself is not recorded; `roast.md` names the weakness of each.

**Decision (Claude, 2026-12-28):** no button on a drawn diagram, none on an indented block without fences, and no key for the buttons. The user approved it with the spec. **Why:** not recorded; the keyboard is in the backlog.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.

## The parts without a view

**Decision (user, 2026-12-28):** PowerShell, Bash and `cmd` can run, by their usual short names. **Why:** not recorded.

**Decision (user, 2026-12-28):** a script with an invisible sign does not run. Emoji joined with U+200D and digits in a box keep "Run" away too. **Why:** only what the user sees may run.

- [x] **2. Which text may run** (`CodeBlock.RunOffered`; `src/script.ts`, new; `test/support/script.test.ts`, new): the shell of a language, and the line of the first sign that is not allowed. Pure, for the page and the host. `scripts/editorBuild.ts` counts it as a source (`Package.EditorUpToDate`).
  - **Fault that no existing test would catch:** `1` with U+FE0F behind it, U+FFF9, U+2800 or half of a sign gets through; `⚠️` or a tab is refused; the line is counted from the fence; `PowerShell` is not known; the tests run with an old editor after a change of this file.
  - **Verification:** each sign and each language of the table is a unit test, red without the code. The new row of `Package.EditorUpToDate` is red without the change of the build.
  - **Done:** as planned. A `\r` without `\n` counts as a control sign, `\r\n` as a line end.

**Decision (user, 2026-12-28):** PowerShell gets `-ExecutionPolicy Bypass` for this one start. **Why:** Windows PowerShell refuses script files by default. The setting of the computer does not change.

**Decision (user, 2026-12-28):** the line `chcp` in front of a `cmd` script has the full path of the program. **Why:** `cmd` looks for a bare name in the project folder first, so a file `chcp.cmd` there ran in place of the script (tried).

**Decision (user, 2026-12-28):** the line for PowerShell and Bash names the folder again, and every kind of apostrophe in a path is doubled for PowerShell. **Why:** the profile of the user can have changed the folder, and the name of a folder could run a command (both tried).

**Decision (Claude, 2026-12-28):** if the folder of a run has a pair of brackets in its path, the line for PowerShell ends with `-Command 'Set-Location ...; & <file>'` in place of `-File '<file>'`. **Why:** Windows PowerShell 5 does not start in such a folder but in its own one below `C:\Windows`, so the script ran there (tried). All other folders get the line of the specification. **Replaced** by the decision in front of task 13: a single `[` is enough.

**Decision (Claude, 2026-12-28):** a control sign in a path keeps the script from starting, with the message "Graspmark could not start the script." **Why:** in a line that goes into a terminal it is a key such as Enter. Windows allows no such name, other systems do.

- [x] **3. The script file and its start** (`CodeBlock.ScriptRuns`; `src/scriptStart.ts`, new; `test/support/scriptStart.test.ts`, new): the content for each shell, and the line or the arguments that start it. Pure.
  - **Fault that no existing test would catch:** `&`, `'`, `’`, a space or brackets in the path break the start or run a command; `\r\n` reaches Bash; accents are wrong in `cmd` or in Windows PowerShell; `chcp.cmd` of the project runs; the script runs in the folder that the profile chose; a path with a pair of `%` starts something for `cmd`.
  - **Trap:** Claude Code sets `NoDefaultCurrentDirectoryInExePath`. The tests take it out of the environment, else they do not notice the fault with `chcp`.
  - **Trap:** the shells must not write into the user's own history of commands. Bash gets a `HOME` of its own, PowerShell starts without its history.
  - **Verification:** the shells really start: `pwsh`, Windows PowerShell 5, Git Bash and `cmd`, each in a folder with all these signs. Red with a bare `chcp`, with only `'` doubled, and without the folder in the line. The shells start side by side, so that `npm test` hardly takes longer than before (65 seconds on 2026-12-28); its time stands here afterwards: 70 to 74 seconds in three runs, and 68 in one run without the four new test files.
  - **Done:** a real Git Bash also takes `\r\n`, so only the test of the content notices that fault. The scripts write a file with accents in its name: without it, a wrong code page in `cmd` did not show.

**Decision (user, 2026-12-28):** each run gets a new terminal of VS Code, and the output shows there. **Why:** not recorded; `roast.md` has the other ways.

**Decision (user, 2026-12-28):** a script runs in the main folder of the project. For a document outside of it: in the folder of the document. **Why:** not recorded.

**Decision (user, 2026-12-28):** a document from outside of the project has "Run" too. **Why:** the folder of such a document was chosen for it before, and "Copy" leads to the same script.

**Decision (Claude, 2026-12-28):** it is no task of VS Code. The user approved it with the spec. **Why:** VS Code saves all unsaved documents before a task (tried).

**Decision (Claude, 2026-12-28):** if the Git that VS Code uses has no Bash, the usual folders of Git are searched too. **Why:** a small Git without Bash can stand next to a whole one.

- [x] **4. The steps of a run** (`CodeBlock.ScriptRuns`; `src/runScript.ts`, new; `test/support/runScript.test.ts`, new; `test/features/CodeBlock.feature` and `test/features/steps/CodeBlock.steps.ts`, new): check, folder, program, file, terminal, start, clean up. Knows no VS Code. It checks the language, the text and the trust again.
  - **Fault that no existing test would catch:** the host runs `json`, a text with an invisible sign, or in a workspace that is not trusted; `System32\bash.exe`, `usr\bin\bash.exe` or a program from a relative entry of `PATH` starts; the alias of the Microsoft Store is not seen; the line goes out twice, or after the terminal has closed; `cmd` runs in `C:\Windows` for a network folder; an error of the clean-up holds the path and reaches a log; the clean-up deletes a folder of another window.
  - **Verification:** the examples of `CodeBlock.ScriptRuns` without (VS Code) and the list "Tests without a rule" of `spec.md` are tests with a stand-in for VS Code, red without the code.
  - **Done:** the stand-ins are in `test/support/runWindow.ts`. The example with the profile starts a real Git Bash with a home folder of its own.

## The page

**Decision (user, 2026-12-28):** the buttons always show, in a quiet colour, in the line of the opening fence. **Why:** not recorded. That line is empty while the cursor is elsewhere, so they cover no code (`facts.md`).

- [x] **5. "Copy"** (`CodeBlock.Copied`; `src/editor/codeButtons.js`, new; `editor.js`, `styles.css`; the words of the buttons in `test/features/steps/View.steps.ts`). The text comes from the parts `CodeText`.
  - **How the extra spaces are measured** (tried with the parser, `facts.md`): the column of the opening fence, minus the column where the first `CodeText` begins that is not empty. Up to so many spaces go from the start of each line.
  - **Fault that no existing test would catch:** `>` or the indent of a list is in the text; two extra spaces of the fence stay, so that a closing `EOF` is not found; a line of three backticks ends the text too early; the button moves the cursor; a drawn diagram gets a button; "Not copied" does not show.
  - **Verification:** every row of the table is an example, red before the code. The round trip and the other tests of the view stay green. Light, dark and both high-contrast themes are looked at in a picture.
  - **Done:** `View.steps.ts` did not change. `shownText()` in `test/browser/editorPage.ts` leaves the buttons out instead, so all tests of the view read the document only. If a block has no closing fence, the line end at the end of the file is not copied. The buttons say what they say through a list in the state of the editor, which moves with the text. A very long block is never cut: the parser reads a block in one step.
- [x] **6. Where "Run" stands** (`CodeBlock.RunOffered`; `codeButtons.js`, the message `runPlace` in `src/messages.ts`, `test/browser/editorPage.ts`).
  - **Fault that no existing test would catch:** `cmd` gets a button on a system without it; a block without a closing fence can run; the refusal takes "Copy" away; the hint does not name the folder; "Run" shows before the host has sent `runPlace`.
  - **Verification:** every row of the table is an example, red before the code.
  - **Done:** `runPlace` holds `shells` (each shell that this system can have, with its name for the user) and `folder`. It may come before the first text, so the page keeps it outside of the state of the editor, which each new document replaces.

**Decision (user, 2026-12-28):** "Run" needs two clicks within three seconds. **Why:** a click by mistake runs nothing.

**Decision (Claude, 2026-12-28):** a new `runPlace` takes a waiting question away. **Why:** the user has agreed to a run in the folder that the hint named before.

- [x] **7. The two clicks** (`CodeBlock.RunAsksBack`; `codeButtons.js`, the message `run`).
  - **Fault that no existing test would catch:** a double or a triple click runs the script; the text or the language changes between the clicks and the new one runs; two blocks wait at the same time; a change above the block takes the question away, or the wrong block runs.
  - **Verification:** every row of the table is an example, red before the code. "Nothing runs" looks for the message `run` among all that the page has sent.
  - **Done:** `run` holds `language` (the first word behind the fence, as written) and `text`. The second click compares the block with the one of the question again. If the text or the language changes and then changes back, the question stays away.

## The host

**Decision (user, 2026-12-28):** the terminals of Graspmark do not survive a restart or "Reload Window" (`isTransient`), although a script that still runs ends then. **Why:** without it, VS Code ran a `cmd` script again after a restart, without a click (tried).

- [x] **8. The run in VS Code** (`src/vsCodeTerminal.ts`, new; `src/markdownEditor.ts`, `src/extension.ts`): the terminal, the shell integration, the search for Git Bash through the Git extension, `runPlace` after `initialized` and when the folders of the workspace change, and the clean-up at the start.
  - **Fault that no existing test would catch:** see task 9, which tests this part.
  - **Verification:** `npm test`, lint and both type checks are green, and `npm run webpack` builds.
  - **Done:** what `runPlace` holds is worked out in `src/runScript.ts`, so that fast tests cover it. Tried in VS Code: the hint of "Run" follows when a folder is added to the workspace, and "Save As" closes the formatted view, so a view never changes its document. An untrusted workspace needs no code here: VS Code turns the extension off there, and `runScript` checks it too.

**Decision (Claude, 2026-12-28):** the terminals of every test copy of VS Code get a home folder of their own (`HOME` and `USERPROFILE`, through the setting `terminal.integrated.env.windows`), and the copy has its own folder for temporary files. **Why:** PowerShell and Git Bash find the profile and the history of the user through these two. The test stops with an error if a line of it still gets into the user's history.

**Decision (Claude, 2026-12-28):** two copies of VS Code instead of one: one for the scripts, one for the restart and the folder `a [b]`. **Why:** they run side by side, and only the second one needs the restart and a computer without PowerShell 7.

**Decision (user, 2026-12-28):** the line that VS Code itself writes into `ptyhost.log` for a `cmd` run, with the path of the temporary script file, stays. **Why:** it holds nothing of the document, and a way around it could bring new faults.

- [x] **9. The examples in VS Code** (`CodeBlock.ScriptRuns`, `Privacy.NoDocumentTextInLogs`; `test/window/realVsCode.ts`, `test/window/observations.ts`; `@slow`). They get a copy of VS Code of their own, on the hidden desktop. The example "closed and started again" needs a second start, about 25 seconds, side by side with the others.
  - **Fault that no existing test would catch:** the terminal closes at `exit 3`; the script runs a second time after a restart; the unsaved text is saved; a line of an `if` with an empty line in it is lost; the text or the path of a script gets into a log.
  - **Trap:** the test copy inherits `NoDefaultCurrentDirectoryInExePath` too, see task 3.
  - **Trap:** its PowerShell reads the profile of the user and writes into the user's history. Find a way that leaves the history alone, and compare the size of the files before and after. If there is none, stop and ask the user.
  - **Verification:** seen red once each: without `isTransient`, with a bare `chcp`, and with the script typed instead of started as a file. Say the expected time before each run.
  - **Done:** seen red: without `isTransient`, with a bare `chcp`, with the script typed, with the document saved first, with the text and the path in the log, with script files left behind, with `-File` in `a [b]`, without the Git extension, and with the focus left in the document. Without `isTransient` the example sees that the terminal comes back. The script itself runs a second time only if its file is still there, and Graspmark deletes it when VS Code closes. That was seen red too, with both faults together. A shell integration that never reports turns nothing red here: the run is only 3 seconds slower, and `test/support/runScript.test.ts` covers it.
  - **Repaired later:** before the test types the next line, it waits until the terminal shows its prompt again. Git Bash mixes up the order of keys that come between the end of a command and its next prompt, also without Graspmark, and that turned the example with `exit 3` red by chance.
  - **Accepted, see the decision above:** VS Code writes a warning of its own into its log `ptyhost.log` for each `cmd` run, with the arguments of the terminal and so with the path of the temporary script file. It holds neither the text of the script nor the path of the document. The test leaves out exactly this line.

## Texts and closing

- [x] **10. The texts:** `docs/user-guide.md` (also `%%i` in `cmd`, `$PSScriptRoot`, `%~dp0` and `$0`, terminals that end at "Reload Window", nothing is kept between runs), `README.md`, `NOTES.md`, section 6 of `claude-plugin/skills/graspmark/SKILL.md` (a block can be run, in which languages and in which folder), `.doc/rules-overview.md` (generated), and in `.doc/plans-issues.md` the keyboard at "Diagrams without a mouse or with a screen reader".
  - **No new test:** `plugin.test.ts` already checks the skill, and the overview has its own check.
  - **Verification:** `npm test` and `npm run test:skill` are green.
- [x] **11. All tests:** `npm run test:all` (2 to 3 minutes), lint, both type checks.
  - **Verification:** green, no new known failure. The time of the run stands here, next to the time before this feature.
  - **Done:** 5284 tests green, no known failure, lint and both type checks clean, on 2026-12-28. The run took 2 minutes 56 seconds. Earlier runs on this branch took up to 3 minutes 30 seconds. The time before this feature was 2 to 3 minutes (`CLAUDE.md`).
- [x] **12. Guided manual check** (manual, with the user, about 5 minutes; `manual-check.md`), in the test copy of VS Code: copy a block and paste it, run a script of several lines, run one that asks for an answer, click "Run" once and wait.
  - **It answers:** are the buttons quiet but easy to find, and is the question "Run now?" noticed?
  - **Verification:** `manual-check.md` has the result of each step, from the user.
  - **Done:** all seven steps as expected (user, 2026-12-28).

## Follow-ups of the QA review

**Decision (user, 2026-12-28):** a click on the question of "Run" does not count in the first half second; the question stays. **Why:** a double click during which the mouse moves by 3 pixels or more ran the script, because Windows gives both clicks the count 1 (F1).

- [x] **13. The fast second click** (`CodeBlock.RunAsksBack`; F1). `src/editor/codeButtons.js`. In the examples with a click on the question, a second passes before it now; their expected values are the same. `test/window/realVsCode.ts` waits 0.6 seconds between its two clicks.
  - **Fault that no existing test would catch:** two fast clicks with the count 1 run the script.
  - **Verification:** the new example was red before the change and is green now.

**Decision (user, 2026-12-28):** the line for PowerShell ends with `-Command` as soon as the folder has a `[`. **Why:** with a single `[`, Windows PowerShell 5 ran the script without a current folder, and a relative path led to `C:\` (F2, tried).

- [x] **14. A folder with a single `[`** (F2). `src/scriptStart.ts`.
  - **Fault that no existing test would catch:** the script runs in the wrong folder.
  - **Verification:** `scriptStart.test.ts` starts Windows PowerShell 5 for a project `my [draft project`; red before the change, green now.

**Decision (user, 2026-12-28):** F4, F5 and F6 are repaired now, F3 goes into the backlog. **Why:** F3 is rare, and its repair costs more than the case is worth.

- [x] **15. The small ones:** the test for an error of the clean-up can turn red (F4, seen red with `void system.remove(own)`); the user guide names joined emoji and digits in a box (F5); `spec.md` section 2 no longer names `View.steps.ts` (F5); `CLAUDE.md`, not in Git, names `src/script.ts` as shared (F5); `spec.md` section 4 has the `cmd` script that runs for more than a week (F6).
**Decision (Claude, 2026-12-28):** the half second is measured between the moments of the clicks (`event.timeStamp`), not between the moments in which the page handles them. **Why:** when the page was busy, a fast second click still ran the script (F8, found in the re-review).

- [x] **16. A busy page** (`CodeBlock.RunAsksBack`; F8). `src/editor/codeButtons.js`, `test/browser/editorPage.ts`. Also F9, the diagram of the specification, and F7 as a known limit in its section 4.
  - **Fault that no existing test would catch:** the page gets the second of two fast clicks late and runs the script.
  - **Verification:** the new example was red before the change and is green now.
**Decision (user, 2026-12-28):** Claude repeats steps 2 and 3 of the manual check, not the user. **Why:** not recorded (the remark was "DIY").

- [x] **17. Check of the follow-ups:** `npm run test:all`, a short review by a fresh subagent, and steps 2 and 3 of the manual check once more. The last full run: 5318 passed, no known failures.

**Not tried, and not planned:** the search for `pwsh` from the Microsoft Store itself (only with a stand-in), macOS, Linux, a remote window.

**Bug class:** this is not a fix.
