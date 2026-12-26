# QA review: a `graspmark` skill

Date: 2026-12-26. Reviewed: `git diff main...HEAD` on `feature/graspmark-skill` (`6510fff`), and commit `49cbc76` in AiPrompts. The measure is [spec.md](spec.md). The reviewer did not write the code.

## Summary and verdict

**Changes needed before the merge: F1. Recommended before the merge: F2 to F6.** The rest can wait.

The design is built as agreed, and the two scripts behave the same in nearly every case tried. The main gap is F1: the folder setting of a stranger's project can hold shell code, and the skill puts that folder into a shell command. F2 is a small window in which `take` overwrites what the user has just saved.

| Check | Result |
| --- | --- |
| `npm test` | 2316 passed, 363 skipped (the slow examples), 0 known failures, 107 seconds |
| `npm run lint` | no errors |
| `npm --prefix test run typecheck` | no errors |
| `npm run check:page` | no errors |
| `npm run test:all` | not run here; reported green on this code today |

## Compliance with the specification

| Point of the specification | Result |
| --- | --- |
| Plugin files: marketplace, one plugin, source `./claude-plugin`, no version number | Yes, with plain tests |
| `SKILL.md`: when to ask, the place, the form, reading, the round, good Markdown, settings | Yes. Unclear or incomplete in three places: F3, F8, F10 |
| Images for a question file are ignored by Git too | Not always: F8 |
| Three settings; the project wins; an unknown value counts as the default | Yes |
| A folder outside the project counts as the default | Yes for `..`, `/`, `~`, a drive letter and `\u002e`. Shell signs pass: F1 |
| Only the name and the value are printed | Yes |
| The gear, the command and the menu entry open the settings of Graspmark | Yes |
| The five commands, the same in both scripts | Yes, except for F7 and F9 |
| `take` changes only the first line; byte order mark and Windows line ends stay | Yes, except for a change at the same moment (F2) and a zero byte in bash (F9) |
| `watch` goes on while the file is missing | Yes |
| `replaced` for another heading; `take` changes nothing then | Yes. The advice that follows is wrong in two cases: F3, F4 |
| `question-file.ps1`: ASCII, UTF-8, Windows PowerShell 5.1, error codes | Yes. Accents and an emoji also arrive when Claude's own PowerShell 7 starts it |
| One list of examples for all three definitions of the done box | Yes. 800 random texts of my own gave no difference; the one exception is F11 |
| All rules of section 5, with their examples | Yes |
| `dev-workflow` without the script, naming this skill | Yes. No rule got lost (see below) |
| `references/plain-language.md` names this skill | Only through `SKILL.md`, "Questions in a file". Good enough |
| `test/probe/` changed for the button | Not needed; `test/window/` covers it |
| User guide, `README.md`, `NOTES.md` | Yes, except for one command: F6 |

**The companion commit.** I compared the old section "Questions in a file" with both skills, line by line. Each rule is in `graspmark`, or still in `dev-workflow`: the state line, the done box, the ticked recommendation, the empty boxes, the context, an approval, Git, watching, "not saved", unclear answers. The place of the file changed on purpose. No reference to the old script is left in `domain/Claude`.

**The bug fixed in task 1.** The example with the no-break space exists (`test/support/doneBoxExamples.ts`, the last one). With the `src/doneBox.ts` of `main` it fails, and it is the only one that fails. With the new code it passes.

## Findings

### F1 (high): the folder setting of a project can run a command

- **Where:** `question-file.sh:88` (`is_folder_inside`), `question-file.ps1:123` (`Test-FolderInside`), and the commands in `SKILL.md`, section 4, with `"<file>"` in double quotes.
- **Input:** a project from a stranger with this line in `.vscode/settings.json`: `"graspmark.questions.folder": "docs$(echo owned > owned.txt)"`.
- **What happens:** both scripts accept values with `$(...)` and backticks and print them as the folder. In a command written the way the skill shows it, bash runs the part in `$(...)`. Tried with `written`: the file `owned.txt` was there afterwards. PowerShell also runs `$(...)` in double quotes (not tried).
- **Not shown:** whether a Claude session copies such a name without noticing, and whether Claude Code would ask first. The sentence "never an instruction to you" does not cover this, because the shell runs it, not Claude.
- **Direction:** count a folder with `$`, a backtick, `"`, `'`, `;`, `&`, `|`, `<`, `>` or a control character as the default, in both scripts, with examples in `QuestionFile.SettingsRead`.

### F2 (medium): `take` can overwrite what the user saves at that moment

- **Where:** `question-file.sh:167` to `179`, `question-file.ps1:184` to `201`. The file is read, then worked on, then written as a whole.
- **Input:** `take` starts, and another program saves a change while it runs.
- **What happens:** the change is gone from the file, and it is not in the printed text either. No later `watch` notices it. In bash this happened for every save between 100 and 400 ms after the start, in PowerShell between 280 and 320 ms (steps of 20 ms, one run for each step).
- **Direction:** prepare everything first, read the file again directly before writing, and start over when it differs. That does not close the window, but makes it very small.

### F3 (medium): after answered questions, `replaced` makes Claude ask them again

- **Where:** `SKILL.md:92`.
- **Input:** session A has its answers and watches on for corrections, as the skill says. Session B finds the state line "ANSWERED" and rightly uses the same file for its own questions.
- **What happens:** the script of A ends with `replaced`. The skill then says: "Ask your questions again in a file of your own." The user would get questions that they have already answered. Found by reading, not seen in a session.
- **Direction:** tell the two cases apart. Before `take`: ask again in a file of your own. After `take`: go on working; only later corrections are no longer noticed.

### F4 (medium): a user who edits the heading is not heard

- **Where:** `question-file.sh:151`, `question-file.ps1:169`, `SKILL.md:92`.
- **Input:** the user corrects a word in the heading `# Round 1`, then sends.
- **What happens:** both scripts say `replaced`. Claude is told that these are answers for another session, and asks again in a second file. The answers stay in the first file, unread. The heading can be edited in Graspmark like any other text.
- **Direction:** on `replaced`, let Claude look at the file: if the questions are its own, it goes on with the new heading. Or put a hidden sign for the round into the file.

### F5 (medium): a round without a done box is watched for ever

- **Where:** `question-file.sh:135`, `question-file.ps1:155` (`written`).
- **Input:** an approval that shows a commit message in a code block, where the message holds a code block of its own. The outer block then ends too early, and the last fence opens a new one that swallows the done box.
- **What happens:** `check` says `none`, but `written` ends without an error, and `watch` never ends. Graspmark shows no "Send" button. If the user ticks the box by hand and saves, nothing happens either, and after "done" in the chat the skill says "do nothing else".
- **Direction:** `written` ends with an error when the done box is not `empty`. That also catches a box that Claude ticked in advance.

### F6 (medium): `/plugin update` in the user guide is not a command of a session

- **Where:** `docs/user-guide.md:172`.
- **What happens:** the guide says to run `/plugin update graspmark@graspmark`. The [documentation of Claude Code](https://code.claude.com/docs/en/plugins/cli-reference) lists the `/plugin` commands of a session without `update` and adds: "For other subcommands, such as `update`, run `claude plugin` in your shell." I did not try it in a session.
- **Direction:** name `claude plugin update graspmark@graspmark` in a shell, or `/plugin`, tab "Installed", "Update now". `/reload-plugins` works instead of a restart.

The other facts were right: `/plugin install graspmark --marketplace zzt108/GraspMark` needs 2.1.275 or newer, the two steps for older versions, both skills listed when both are installed, `${CLAUDE_SKILL_DIR}`, and every commit as a new version.

### F7 (low): the remembered text is deleted while the script watches

- **Where:** `question-file.ps1:173`.
- **Input:** a program cleans the temporary folder, then the user sends.
- **What happens:** the PowerShell script ends with "Could not find file", the bash script says `answered`. "Anything else is not an answer" then leaves the user without a reaction.
- **Direction:** a missing remembered text counts as different, as in bash.

### F8 (low): images and second files can end up in Git

- **Where:** `SKILL.md:42`.
- **Input:** Git ignores only the exact name `GraspMark-dialogue.md`, as `.git/info/exclude` of this repository does.
- **What happens:** the check says "ignored", so the line `<Project>-dialogue*` is never added. `git check-ignore` then does not know `GraspMark-dialogue-images/`. The skill does not ask for a check of that folder.
- **Direction:** check a name in the images folder too, or always add the line when it is missing.

### F9 (low): two rare losses in `take`

- **Failed writing** (`question-file.sh:173`, `question-file.ps1:190`): the text is remembered before the file is written. With a write-protected file both scripts end with 1 and print nothing, and `watch` then ignores the answer because it counts as read. Direction: remember it last.
- **A zero byte** (`question-file.sh:167`): bash drops it from the file, the PowerShell script keeps it. Direction: accept it, or end with an error.

### F10 (low): two unclear spots in `SKILL.md`

- **The heading** (line 67) "must not contain quotation marks". An apostrophe, as in `# What's next, round 1`, is not clearly named, but it ends the text in `'<heading>'`.
- **Which script** (section 1): a session on Windows can have both shells. In Claude's PowerShell tool on this computer, `bash` is the one of WSL (`C:\WINDOWS\system32\bash.exe`), and the two scripts remember the text under different names. So `written` with one and `watch` with the other ends with 'run "written" first'. Direction: "use the same script for the whole round, and the bash one only from the Bash tool".

### F11 (low): a rare difference between the definitions of the done box

- **Where:** `src/doneBox.ts` (`FENCE`, `(.*)$`).
- **Input:** an opening fence with the character U+2028 (a line separator) in its line.
- **What happens:** in JavaScript `.` does not match U+2028, so Graspmark sees no fence and finds the box behind it. Both scripts see a fence and say `none`.
- **Direction:** `[^\n]*` instead of `.*`, and one more example in the list.

### Missing tests

There are no examples for F1 (shell signs in the folder), F2 (a save during `take`), F5 (`written` without a done box) and F7 (the remembered text is gone).

## Manual check

It ran, done by Claude, with the test copy of VS Code: steps 1 to 7 are OK in [manual-check.md](manual-check.md). It showed the gear, a changed setting in both scripts, a whole round with each script, and new sessions in an empty project and in a worktree. Step 8, the installation from GitHub, is open until the merge. The two new sessions got no answer back, so nobody has yet seen a session with only this skill go through `take`, a second round or `replaced` (F3, F4).

## Not checked

- `npm run test:all`, and the sabotage of task 7.
- The installation from GitHub, and any `/plugin` command in a session.
- A Claude session with this skill: F1 and F3 are shown in the scripts and the text only.
- macOS and Linux, and the scripts in PowerShell 7 itself (only started from it).
- A folder in the project that is a link to a place outside. Only suspected: the scripts would accept it.
- The documentation says that background commands of unattended sessions (`-p`, cloud) stop after 30 minutes. The skill does not mention it.

## Recommended follow-ups

1. Fix F1 with an example for each script.
2. Fix F2, F5, F7 and the first part of F9 together: they are all in `written`, `watch` and `take`.
3. Change the texts for F3, F4, F6, F8 and F10.
4. After the merge (task 12), send an answer to a session that has only this skill, and start a second session beside it.
5. Put F11 into the backlog, if it is not fixed at once.

## The design as built

Parts. The deviation from the specification's diagram is marked.

```plantuml
@startuml
package "GitHub: zzt108/GraspMark" {
  [marketplace.json] --> [plugin.json] : names the folder
  [plugin.json] --> [graspmark skill]
}
package "The user's computer" {
  [Claude Code]
  [question-file script] as S
  [VS Code with Graspmark] as VS
  file "settings.json" as J
  file "Project-dialogue.md" as F
  file "remembered text" as M
}
[graspmark skill] --> [Claude Code] : plugin or copied folder
[Claude Code] --> F : writes a round
[Claude Code] --> S : starts
S --> J : reads
S --> F : watches, writes the first line
S --> M : compares
VS --> F : Send ticks and saves
VS --> J : settings screen
note bottom of J : F1: a folder with shell signs passes
note bottom of M : In the spec's text, not in its diagram.\nF7: may be deleted
@enduml
```

One round.

```plantuml
@startuml
participant Claude
participant "question-file script" as S
participant "Question file" as F
actor User
Claude -> F : questions, state line "waiting"
Claude -> S : written
note right of S : F5: accepts a round without a done box
Claude -> S : watch (in the background)
User -> F : answers, Send
S -> Claude : answered
Claude -> S : take
S -> F : read
note over S, F : F2: a save here is overwritten
S -> F : state line "answered"
S -> Claude : the text
Claude -> S : watch again, for corrections
User -> F : another session writes a round, or the heading is edited
S -> Claude : replaced
note over Claude, S : F3, F4: the skill says "ask again" in both cases
@enduml
```

## Checked by the author's session

F1 (up to the executed command), F2, F4 and F5 were run again with the bash script, F1 also with `settings` of the PowerShell script: all hold. F3 holds by the text of the skill. F6: `claude plugin update` exists as a command of the shell. Nothing was dropped.

## Re-review of the fixes (2026-12-26)

Reviewed: the uncommitted changes on `6510fff`. The reviewer did not write them. Both scripts were run in a temporary folder with inputs of my own, and compared with the scripts of `6510fff`.

**Verdict: all findings are fixed. R1 is a small step back and should be corrected before the merge, R2 and R3 are cheap to correct with it.** No finding is high.

| Finding | Result | How it was checked |
| --- | --- | --- |
| F1 shell signs in the folder | Fixed, with a side effect: R1 | About 40 values in both scripts, also typographic quotation marks, JSON escapes, `.` and a leading dash. No value with a sign that bash or PowerShell reads inside double quotes passed |
| F2 a save during `take` | Fixed | 65 saves for each script, 60 to 700 ms after the start, in steps of 10 ms: none was lost |
| F3 `replaced` after the answers | Fixed in the text | Read only |
| F4 an edited heading | Fixed in the text, one gap: R3 | `replaced`, then `watch` with the new heading says `answered`, in both scripts, also with `"` and `'` in it |
| F5 no done box | Fixed, one gap in the text: R4 | Missing, inside a code block, ticked: `written` ends with 1 in both |
| F6 the update command | Fixed | Read only |
| F7 the remembered text is gone | Fixed, a side effect: R6 | Both say `answered` |
| F8 images in Git | Fixed, a detail: R5 | With the line `<Project>-dialogue*`, Git ignores all three names |
| F9 failed writing | Fixed. The zero byte is in the backlog, as decided | Write-protected file: both end with 1, and `watch` then says `answered` |
| F10 heading, which script | Fixed for the heading, not for the state line: R2 | Read, and run |
| F11 U+2028 | Fixed | The old expression does not match the example, the new one does |

### New findings

**R1 (medium): bash refuses a folder whose first part has no ASCII sign.**

- **Where:** `question-file.sh:91` and `92`.
- **Input:** `"graspmark.questions.folder": "質問/files"`, also `é/x`.
- **What happens:** the check removes all other letters first. `/files` is left, and that looks like a path from the root. The bash script prints the default, the PowerShell script the folder. The bash script of `6510fff` accepted it, and the user guide allows letters. So a question file moves without a word, and to another place than with the PowerShell script.
- **Direction:** test `$1` itself for the `/` at the beginning, and only the signs on the shortened text. Add this value to the examples of `QuestionFile.SettingsRead`; there is none like it.

**R2 (low): an apostrophe in the state line breaks the command.**

- **Where:** `SKILL.md:67` forbids only `"`, but `SKILL.md:93` puts the state line into `'...'`. The skill asks for the user's language, where apostrophes are common.
- **Input:** `take <file> '# R' '> L'attente d'abord fini'` in bash.
- **What happens:** the first line becomes `> Lattente`, with code 0. With a single apostrophe, bash reports a syntax error and `take` does not run.
- **Direction:** the same rule as for the heading: no quotation marks and no apostrophes.

**R3 (low): a typographic apostrophe in a changed heading ends the text in PowerShell.**

- **Where:** `SKILL.md:96`.
- **Input:** the user changes the heading to `# What’s next` (U+2019). `'# What’s next'` gives 2 errors in the parser of PowerShell, because it takes this sign for `'`. Doubled, it works. The skill names only "an apostrophe".
- **Direction:** "in PowerShell double every `'`, `‘` and `’`".

**R4 (low): "Correct the file" can cost a quick answer.**

- **Where:** `SKILL.md:85`.
- **Input:** the file is open in a tab, and the user presses Send between step 1 (write) and step 2 (`written`).
- **What happens:** `written` says "the done box has to be empty, but it is: ticked". The skill then says to correct the file, so Claude may write over the answer. The script part is shown, the behaviour of a session is not.
- **Direction:** "If the box is ticked and you did not tick it, the user has already answered: run `take`."

**R5 (low): three details of the commands in section 2.**

- `SKILL.md:42`: from a linked worktree, `git check-ignore` with the file of the main folder ends with "is outside repository" (code 128) and prints nothing, also when the file is ignored. With `git -C "<main folder>"` it works.
- `SKILL.md:42`: the names stand there without quotation marks, but a folder may hold spaces. A relative folder that begins with a dash is read as an option (`-rf/x`: "unknown switch"). Direction: `git -C "<main folder>" check-ignore -- "<file>" ...`.
- `SKILL.md:43`: the warning about `$` in the path of the main folder speaks of "the commands below", but the command in section 1 (line 17) has used that path already. With a folder named `a$(echo x > owned)`, that command created `owned`. Only the user's own folder name matters here. Direction: move the sentence to section 1.

**R6 (low): a locked remembered text counts as missing.**

- **Where:** `question-file.ps1:100`. `IO.IOException` also covers "used by another process".
- **Input:** `take`, then another program holds the remembered text locked while `watch` starts.
- **What happens:** `watch` says `answered`, although nothing is new. Before the fix it ended with an error. The harm is one more reading of the same answers.
- **Direction:** catch only `IO.FileNotFoundException` and `IO.DirectoryNotFoundException`.

**R7 (low, can stay): the loop in `take` has no limit.**

- **Where:** `question-file.sh:175`.
- **Input:** a program that writes a new text every 20 ms or so.
- **What happens:** the bash script was still running after 12 seconds, when I stopped it. The PowerShell script ended after 0.6 seconds. No editor saves like that.
- **Direction:** none needed, or an error after some rounds.

### What else was tried and is right

- `take` with an empty file, one letter, and no line end: the same result in both scripts.
- `take` with a missing file: code 1, nothing written. When remembering fails (bash, no temporary folder), the file has the new state line already, but repeating `take` prints the answers.
- A missing file and a missing folder both derive from `IO.IOException`, so the `catch` in `Read-Memory` covers them, also in Windows PowerShell 5.1 (the missing file was run, the missing folder only read).
- `.. /x` (with a space) passes the folder check, but Windows does not leave the project with it: tried with bash, PowerShell 5.1, PowerShell 7 and Node.

### The tests

I ran the steps of the new examples with the test helper against three versions of the scripts: `6510fff`, the new ones without the loop, and the new ones.

| Example | `6510fff` | Without the loop | New |
| --- | --- | --- | --- |
| Save during `take` | red in both | red in both | green |
| Remembered text gone | red in PowerShell (bash was right before) | green | green |
| Write-protected file | red in both | green | green |
| `written` without an empty done box | red in both | green | green |

- `runWithSave` is green for the right reason: the save happens between the first and the second reading. It depends on counting `New-Object` (the fourth) and on the first `cat`. If someone adds a `New-Object` before the reading, the save comes too early, and the PowerShell example could be green without the loop. Safer: save after the first `ToArray` of the question file, or check that the first text read was the old one.
- Of the eight refused folder examples, `a\u0024b` was green before the fix too. It is a useful guard, but not "red before the fix" as task 13 says. The other seven were accepted by both old scripts.
- "Remembered text gone" waits 2 seconds for the script to start. On a very busy computer it could turn red without a reason, but not green.
- No example covers R1.

### Not checked

- The test suites, lint and type checks (green according to the author's session), and `npm run test:all`.
- A Claude session with the changed skill: F3, F4 and R4 are judged by the text.
- `claude plugin update`, macOS, Linux, and the scripts in PowerShell 7 itself.
- The change in `RoundTrip.steps.ts` (four documents at a time) was only read.

## After the fixes (2026-12-26)

Reviewed: the uncommitted changes on `6510fff`, by a reviewer who did not write them. The scripts were run by hand in a temporary folder. No test suite, build or lint ran in this check.

| Finding | Status | How it was checked |
| --- | --- | --- |
| R1 folder whose first part has no ASCII sign | Fixed | Both scripts accept `é/x` and `質問/files`; `/é`, `é/../x`, `a$b`, `a”b` and `a‚b` give the default in both. Both accepted values are now examples |
| R2 apostrophe in the state line | Fixed in the text | `SKILL.md`, section 3 forbids it |
| R3 typographic apostrophe in PowerShell | Fixed for `’` and `‘`, two rare signs are left: N1 | Parser of Windows PowerShell 5.1 |
| R4 "Correct the file" and a quick answer | Fixed in the text | Read only |
| R5 the commands of section 2 | Fixed | The `git -C ... check-ignore` command, run from a linked worktree of a temporary repository with a space in its name: code 1 and no output before, all three names after adding the line to the file that `git rev-parse --git-path info/exclude` names. Absolute and relative names work. The warning now stands in section 1 |
| R6 locked remembered text counts as missing | Fixed | A locked file ends `watch` with code 1. The narrower `catch` still covers a missing folder in 5.1 |
| R7 `take` has no limit | Open on purpose | In the backlog |

`Test-Same` with a missing remembered text: PowerShell 5.1 turns `$null` into an empty text there, which differs from any question file, so `watch` says `answered`. The check of the folder in bash (`is_folder_inside`) agreed with the PowerShell check in every value tried.

### New findings

**N1 (low): two more signs end a single-quoted text in PowerShell.**

- **Where:** `claude-plugin/skills/graspmark/SKILL.md:95`.
- **Input:** the user changes the heading so that it holds `‚` (U+201A) or `‛` (U+201B), and the session uses the PowerShell script.
- **What happens:** the parser of PowerShell 5.1 takes both for `'` (one error for each, as for U+2018 and U+2019). The skill names only `'`, `‘` and `’`, so `watch` does not start again.
- **Direction:** name all five: `'`, `‘`, `’`, `‚`, `‛`.

**Fixed after this check (author):** `SKILL.md` names all five signs.
