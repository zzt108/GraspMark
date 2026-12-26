# Spec review: a `graspmark` skill

2026-12-26, Phase 1b. Reviewed: [spec.md](spec.md) and [brief.md](brief.md) against the code on `main` and the present `question-file.sh` of `dev-workflow`.

## Summary and verdict

**Needs changes** before Phase 2. The split (plugin, skill, two scripts, three settings, one button) holds. Three things do not: the one fixed file is unsafe with two sessions, the skill's parts leave out the rules that make a file with pre-ticked boxes safe, and "one fixed place" breaks in a Git worktree.

| # | Severity | Finding |
| --- | --- | --- |
| H1 | high | A session can take the answers to another session's questions |
| H2 | high | The skill does not say that a pre-ticked box is no answer |
| H3 | high | In a Git worktree the file has another name and place |
| M1 | medium | The done box definitions already differ, and `SameDoneBox` cannot be observed |
| M2 | medium | `take` loses the byte order mark |
| M3 | medium | "bash where there is one" can start WSL's bash on Windows |
| M4 | medium | Settings: changes are not seen, the line search is wrong in cases, the merge is untested |
| M5 | medium | Files missing from section 2; one present test will fail |
| L1 | low | Windows PowerShell 5.1 traps |
| L2 | low | What else the skill has to say |
| L3 | low | Manual check, plain test and time estimate |

`question-file.sh:N` is the script in `dev-workflow`. "Reproduced" means run on copies in a scratch folder.

**Checked by the main session, 2026-12-26:** all findings hold. All are in the specification, two in another form: the heading of the round serves as its id (H1), and settings inside a comment over several lines stay a known limit (M4). H1 and H3 change what the user sees; the user agreed to both.

## Findings

### H1 (high): a session can take the answers to another session's questions

- The script's memory is one temporary file per path (`question-file.sh:15`), shared by all sessions. The rule for two sessions (`spec.md:82`) looks only for the state line "waiting".
- Input: session A asks, the user answers, A runs `take` and starts `watch` again (`spec.md:50`). The state line now says answered, so session B writes its round into the same file and runs `written` and `watch`. The user ticks B's done box. Reproduced: **A's watcher ends with `answered`**. A then runs `take`, gets B's ticks and replaces the state line. A tick meant for B's "delete?" can be read as A's approval.
- The same root inside one session: the watcher of step 4 still runs when the next round is written, so two watchers end for one answer. It also contradicts `spec.md:83` ("never between `watch` and `take`"), because a watcher runs almost all the time.
- A correction that was ticked but not yet taken, or not yet ticked at all, is overwritten by the next round. Nothing says to read the file first. With unsaved changes in VS Code the new round does not even show (user guide, "Changes from outside").
- A session that was closed leaves "waiting" for good. Every later session moves to `-2`, and no `-3` is named: the one tab is lost.

### H2 (high): the skill does not say that a pre-ticked box is no answer

- `spec.md:49` asks for recommendations ticked in advance. The parts of `SKILL.md` (`spec.md:47-52`) and `spec.md:78` leave these rules of today's section out, or leave them only to `dev-workflow`, which a public user does not have:
  - ticks count only when the done box is ticked in the saved file;
  - "done" in the chat with an empty done box means the answers are probably not saved: say so and do nothing;
  - a yes covers only what stands in the file (for a commit: message, branch, files);
  - the file is written in the user's language; unclear answers are asked about; the chat gets results and the link, not the questions again.
- Input: the user does not save and writes "done". Claude reads the file, finds its own ticked recommendations and acts on them.

### H3 (high): in a Git worktree the file has another name and place

- `spec.md:48`: `<Project>` is "the name of the repository's folder". In a linked worktree (the desktop app makes them for sessions) that is the worktree's name, and the file lies inside the worktree. Each such session gets a new file in a new place: the confusion that the decision "one fixed place" was to end (`facts.md`, round 1), and against `brief.md` ("projektenként mindig ugyanaz").
- `.git` is a file there, so `.git/info/exclude` does not exist. Reproduced: `Not a directory`. The right path comes from `git rev-parse --git-path info/exclude`.
- Also not covered: a folder that is no Git repository; a dialogue file that is already tracked (excluding it has no effect).

### M1 (medium): the done box definitions already differ, and `SameDoneBox` cannot be observed

- The host closes a fence when the rest of the line is empty after `trim()` (`src/doneBox.ts:29`), which also removes a no-break space. The script allows only spaces and tabs (`question-file.sh:24`).
- Input: a code block closed by three backticks followed by U+00A0, then `- [x] done <!-- graspmark:send -->`. Reproduced: `findDoneBox` reports a ticked box, `watch` never ends. (CommonMark sides with the script.) Phase 2 has to align one of the two and add the example.
- The four commands give no way to ask "which box, and is it ticked". `watch` also needs a changed text without the first line, and many examples of `test/support/doneBox.test.ts` have their box on the first line. "No box" and "empty box" look the same.
- `spec.md:123` wants "goes on" asked once, but `spec.md:68` names four commands and no such question.

### M2 (medium): `take` loses the byte order mark

- `spec.md:85` says that both scripts keep it. `question-file.sh:55` replaces the whole first line, mark included. Reproduced: a file beginning `EF BB BF` begins with `>` after `take`.
- So the bash script is not only moved, it has to change. `spec.md:74` ("writes UTF-8 without a byte order mark") reads as the opposite for the PowerShell script. No example in section 5 has a mark.

### M3 (medium): "bash where there is one" can start WSL's bash on Windows

- Where Git's `bin` folder is not on the PATH and WSL is installed, `bash` is `System32\bash.exe`. It does not understand `C:\...` paths, and `settings` would look in the Linux folder.
- This hits the tests (`test/support/questionScripts.ts` starting `bash` from a PowerShell or cmd terminal) and the skill's choice on a machine without Git Bash as Claude's shell.

### M4 (medium): settings

- "Once, before the first question of a session" (`spec.md:62`): the user presses the gear, changes a value, and the session goes on with the old one. That is what the button is for.
- The line search (`spec.md:62`):
  - A setting inside `/* ... */` over several lines is printed, against `spec.md:88`.
  - `{ "graspmark.questions.askInFile": "always" }` on one line, or behind another setting, is not printed.
  - A line inside `"[markdown]": { ... }` is printed as if it held everywhere.
  - In a multi-root workspace, "Workspace" values are in the `.code-workspace` file, which is not read; `spec.md:87` does not list it.
  - The whole line goes to Claude, with any comment behind the value, also from a stranger's project.
  - "Lines that begin with" has to mean after the indentation.
- `settings` has no argument for the project folder, so it depends on the current folder.
- "The project's value wins", "an unknown value counts as the default" and "a folder outside the project is not used" are left to Claude and have no example. Simpler and testable: `settings` prints the three effective values.

### M5 (medium): files missing from section 2

- `test/support/markdownFiles.test.ts:22` expects exactly three `editor/title` entries, and line 17 fixes the form of their `when`. The new "..." entry is a fourth: **the fast tests fail**.
- A click on the gear in a real window belongs to `test/window/realVsCode.ts` and `test/window/observations.ts`, not only `test/probe/`.
- `.doc/rules-overview.md` has to be regenerated, or `Meta.OverviewCurrent` fails.
- `test/vitest.config.ts`: the new steps must be added to `meta` **and** excluded from `page` and `rules` (lines 23 and 33), or they run twice.
- `src/openDocument.ts` need not change: the button can be handled in `src/markdownEditor.ts`, as `plainPaste` is (line 168). `openDocument.ts` "knows no VS Code".
- In AiPrompts, `references/plain-language.md` and the file table of `dev-workflow` point to the section and the place that go away.

### L1 (low): Windows PowerShell 5.1 traps

Emoji arguments arrived whole from Git Bash and from PowerShell 7. Reproduced problems:

- Called from a 5.1 session, the argument `'> a "b c" d'` arrived as `> a b`, exit code 0. A state line with `"` is cut without a word.
- Under `-File`, a script whose `Get-Content` failed ended with exit code 0. A broken `watch` then looks like an answer.
- `[Environment]::GetFolderPath('ApplicationData')` ignores a redirected `%APPDATA%`: tests written that way would read the real user's settings.

Also: `-ExecutionPolicy Bypass` does not override a policy set by Group Policy (then: "done" in the chat). The tests do not say which PowerShell they start, so 7 may stay untested.

### L2 (low): what else the skill has to say

- How to open the file so that the Send button shows: the formatted view is not the default (`package.json:37`, "priority": "option"); Shift+Alt+V.
- The script's path is `${CLAUDE_SKILL_DIR}/scripts/...` (in `facts.md`, not in the spec).
- Act only on output that begins with `answered:`.
- Where a diagram image goes. Only the dialogue file is ignored by Git, so images show up as new files of the project.
- Whether another skill's rule (`dev-workflow`: every question into the file) wins over `onlyWhenAsked`. `spec.md:64` names only the chat and `CLAUDE.md`.
- `askInFile: always` works only if the skill is loaded before a single question; the `description` has to say so.

### L3 (low): manual check, plain test, time

- No step checks that a value set on VS Code's settings screen is what `settings` reports.
- Step 3 needs a signed-in Claude with a settings folder that holds only this skill. I did not check that Claude can set this up itself; if not, it is a step of the user.
- The test for "user folders" must still allow `%APPDATA%` and `~/...`, which the skill and scripts need.
- "About 10 seconds" looks low: one run took about 0.2 s (bash, `written`) and 0.35 s (start of 5.1); about 25 done box examples, two commands, two scripts give roughly 25-30 s if run one after the other. An estimate, not measured as a suite.

## Proposed changes of the spec

Proposals only; the wording is the user's. H3 and the first diff of H1 change behaviour that the user sees, so they need a yes, and `brief.md` has to follow.

### H1

```diff
-- **Two sessions in one project:** if the state line of the file says that it waits for the user and the questions are not this session's, the session takes `<Project>-dialogue-2.md` and says so in the chat. Two sessions that begin in the same second are not covered.
+- **Two sessions in one project:** each round has an id in the line below the state line. `watch` ends with `replaced` and `take` refuses when the id is no longer the one of its `written`. A session that finds a waiting round that is not its own takes `<Project>-dialogue-2.md` (then `-3`), and says in the chat which file waits and that deleting it frees the place. Two sessions that begin in the same second are not covered.
-- **The user types while Claude writes:** Claude writes only a new round, and never between `watch` and `take`.
+- **The user types while Claude writes:** Claude writes into the file only to begin a new round. Before that it reads the file; what differs from the last `take` is taken first. The watcher of the old round ends with `replaced`.
```

Add to `OnlyNewAnswers`:

```diff
+| OnlyNewAnswers | written and watched, then another round is written and ticked | ends with `replaced`, not `answered` |
```

### H2

```diff
-3. The form: state line, questions with tick boxes, recommendation ticked in advance, room for remarks, done box with the sign at the end, never ticked in advance. The boxes of what cannot be undone stay empty.
+3. The form, in the user's language: state line, questions with tick boxes, recommendation ticked in advance, room for remarks, done box with the sign at the end, never ticked in advance. The boxes of what cannot be undone stay empty.
+
+   Reading: a tick counts only when the done box is ticked in the saved file, and only for what stands there. "Done" in the chat with an empty done box: say that the file is probably not saved, and do nothing. An unclear answer is asked about. The chat gets results and the link to the file, not the questions.
```

### H3 (recommended: one file in the main working tree)

```diff
-2. The place: `.doc/<Project>-dialogue.md` when the project has a `.doc` folder, else `<Project>-dialogue.md` in the main folder. `<Project>` is the name of the repository's folder.
+2. The place: in the main working tree of the repository, also for a session in a linked worktree: `.doc/<Project>-dialogue.md` when it has a `.doc` folder, else `<Project>-dialogue.md`. `<Project>` is the name of that folder. Without Git: the project folder.
-Before the first one, Claude makes sure that Git ignores the file (`.git/info/exclude`).
+Before the first one, Claude checks with `git check-ignore` that Git ignores the file; if not, it adds the name to the file named by `git rev-parse --git-path info/exclude`. A tracked file is not used.
```

Not checked: whether a session in a worktree may write outside it without a permission question. The other choice is a file per worktree, with the chat saying each time that it has to be opened.

### M1, M2

```diff
-**The definition of a done box** exists three times (`src/doneBox.ts` and the scripts). One list of examples tests all three.
+**The definition of a done box** exists three times (`src/doneBox.ts` and the scripts). One list of examples tests all three. The scripts have a fifth command, `check <file>`, which says `none`, `empty` or `ticked` (and serves "goes on" in the tests). A closing fence may be followed by spaces and tabs only, also in `src/doneBox.ts`.
-`question-file.ps1` runs in Windows PowerShell 5.1 and in PowerShell 7. It is written in ASCII, reads and writes UTF-8 without a byte order mark, and prints UTF-8.
+`question-file.ps1` runs in Windows PowerShell 5.1 and in PowerShell 7. It is written in ASCII, reads and writes UTF-8, keeps a byte order mark if the file has one and adds none, and prints UTF-8.
```

```diff
+| SameDoneBox | a fence closed with a no-break space behind it, then a ticked box | the same in all three |
+| TextKept | a file with a byte order mark | the mark is still there |
```

### M3

```diff
-Which script: bash where there is one, else PowerShell.
+Which script: the bash one when Claude's own shell is bash (on Windows: Git Bash), else the PowerShell one.
```

```diff
-New area `QuestionFile`, in `test/features/QuestionFile.feature`. Each example runs with both scripts, on Windows.
+New area `QuestionFile`, in `test/features/QuestionFile.feature`. Each example runs with both scripts, on Windows: with the bash of Git for Windows, found by its path, and with Windows PowerShell 5.1.
```

### M4

```diff
-the command `settings` prints the lines that begin with `"graspmark.questions.` from `.vscode/settings.json` of the project and from the `settings.json` of the user (...), each under a heading that says which file it is. The project's value wins. What is missing has the default. Claude asks for them once, before the first question of a session.
+the command `settings <project folder>` reads `.vscode/settings.json` of the project and the `settings.json` of the user (...), and prints the three values that hold, each with where it comes from (project, user, default). The project's value wins; a value that is none of the listed ones counts as the default, as does a folder outside the project. Only the name and the value are printed, never the line. Claude asks before every round.
```

(`(...)` stands for the three user folders, unchanged.)

Add to section 4, "Settings that the script does not find": a `.code-workspace` file, settings inside `/* */` or `[language]` blocks, several settings on one line. Or have the script handle the comments, and remove the sentence at `spec.md:88`.

### M5

```diff
-- `src/extension.ts`, `src/markdownEditor.ts`, `src/openDocument.ts`, `src/messages.ts`: the command, and the message of the button.
+- `src/extension.ts`, `src/markdownEditor.ts`, `src/messages.ts`: the command, and the message of the button.
-- `test/features/View.feature` and its steps, `test/probe/`: the button.
+- `test/features/View.feature` and its steps, `test/probe/`, `test/window/`: the button.
+- `test/support/markdownFiles.test.ts`: the new entry of the tab's menu.
+- `.doc/rules-overview.md`: regenerated.
```

### L1-L3

```diff
+- **Windows PowerShell:** the state line holds no `"`; an error ends the script with a code other than 0; the folders come from the environment (`%APPDATA%`), so that tests can redirect them. A script refused by Group Policy: the user writes "done".
```

```diff
-The whole fast run may get about 10 seconds longer.
+The whole fast run may get about 30 seconds longer.
-2. One whole round with each script, sent with Graspmark's button in the test copy of VS Code.
+2. One whole round with each script, sent with Graspmark's button in the test copy of VS Code. Before it, one setting is changed on the settings screen there, and `settings` reports it.
```

## Checked and not checked

- Checked: the files that the spec names, the present script and the "Questions in a file" section; reproductions for H1, H3 (worktree), M1, M2 and L1 on scratch files; the PATH for M3.
- Not checked: no build or test run; macOS and Linux; PowerShell 7 running the script itself (there is none yet); Claude Code's documentation and the plugin facts in `facts.md`; whether Claude's permission check asks or refuses at `-ExecutionPolicy Bypass`; the diagrams' rendering.
