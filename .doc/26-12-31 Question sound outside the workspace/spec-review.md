# Spec review: a sound for question files outside the opened folders

Reviewed on 2026-12-31 against `spec.md`, the issue file and the code of the branch `bug/question-bell-open-files`. Nothing is implemented yet.

## Summary and verdict

**Needs changes before Phase 2.** The four sources fit the request, and the APIs of VS Code can do what the design needs. Six points of medium severity are open:

- The first question of a project can stay silent when its folder appears together with the file (F1).
- A half-written `.claude.json` can switch the project list off (F2).
- `off` of the user can silence the window that has the project open (F3).
- Watching `.doc` stops Windows from renaming the project folder (F4).
- An answered file that is found later can ring when the user empties the box (F5).
- The planned slow tests cannot prove several rows of the table (F6).

**One simpler design solves F1 and F4 and makes F6 easier:** look into the outside folders every few seconds instead of watching them. See F4.

How the evidence was found: "VS Code" means the installed test copy 1.151.1. Its bundled code was read, not run. `resources/app/out/vs` is left out of the paths.

## Findings

### F1 (medium, fixed): A question file that comes together with its folder gives no sound

- **Where:** `spec.md:55` promises "the folder can come later, with its first question". `spec.md:39` relies on a watcher alone.
- **Input:** a listed project without `.doc`. A program creates `.doc` and writes `Shop-dialogue.md` into it within the next 5 seconds.
- **What happens:** VS Code checks a missing path only every 5007 ms (`platform/files/node/watcher/watcherMain.js`, `suspendedWatchRequestPollingInterval=5007`). When the path is there, it reports the folder itself as created (`onMonitoredPathAdded`), not the files in it. The pattern for question files does not match `.doc`. The new watcher then takes the files that are already there as known (`doWatchWithNodeJS`, the `readdir` into the set). So no event comes until the next change of the file. For a first question, that is the user's own answer.
- **The same gap, smaller:** a watcher starts a moment after `createFileSystemWatcher` returns. A file written between the look into the folder and that moment is missed.
- **Proposal:** say that Graspmark looks into a folder again when it appears. With the design of F4 the problem does not exist.

### F2 (medium, fixed): One failed read of `.claude.json` can drop all projects

- **Where:** `spec.md:52` ("missing, unreadable or has another form: source 4 gives nothing") together with `spec.md:37` (it is read again when it changes) and `spec.md:53` (the set of folders is compared).
- **Input:** Graspmark reads the file while Claude Code writes it. The file has about 318 KB on this computer. `JSON.parse` fails on a half-written file.
- **What happens:** read literally, the set becomes empty and all projects are dropped until the next change of the file. At the start of VS Code there is no older list, so all projects are missing until then.
- **Proposal:** a failed read keeps the last good list, and Graspmark reads again after a moment. Wait until the file stays the same, as the bell does (`src/questionBell.ts:85`). Also say what happens with a project that leaves the list. Recommended: it stays watched until the window closes.
- **Not known:** whether Claude Code replaces the file in one step.

### F3 (medium, fixed): Two windows with different values of `sound` disturb each other

- **Where:** `spec.md:45` and `spec.md:51`. For a file outside, the user's value counts. In the window that has the project open, the value of the project counts. Both windows share one memory.
- **Input 1:** the user has `off`, the project has `twice`. Window A has the project open, window B has another folder open. A new round is written.
  - B finds `off` and puts the round into the memory at once (`src/questionBell.ts:123` and `:129-132`).
  - A plays the wake-up sound, waits 12 seconds, gets `there` from the memory (`:168`) and leaves the signal out.
  - Today A rings, because B does not know the file. So this is a step back. With `once` in the project, the faster window decides.
- **Input 2:** the user has `twice`, the project has `off`. Window A stays silent, window B rings. The project has turned its sound off (`test/features/Sound.feature:177`), and the user hears it anyway.
- **Proposal:** for a file outside with `off`, the window does not write into the shared memory. The price: if the user turns the sound on later, an old round that still waits can ring once after the next start. Input 2 follows from the user's decision; name it in section 4 as known. This also needs another proof in the slow tests, see F6.

### F4 (medium, fixed): Watching `.doc` stops Windows from renaming the project folder

- **Where:** `spec.md:37` and `spec.md:39`: a watcher on `.doc` of every project of Claude Code, in every window.
- **Input:** VS Code runs with any folder open. The user renames or moves another project, for example `C:\Git\Shop`, that Claude Code knows.
- **What happens:** VS Code watches such a folder with `fs.watch` of Node. A trial in a temporary folder with Node on this computer: with a watcher on `project/.doc`, renaming `project` fails with `EPERM`. With a watcher on `project` only, renaming works. Deleting works in both cases. The user gets an error for a project that is not open in VS Code, and nothing points to Graspmark.
- **Proposal, also the simpler design:** no watchers outside the opened folders. A timer looks into the outside folders every few seconds, and reads a question file only when its time or size has changed.
  - One look into the root and `.doc` of all 22 projects of this computer took 5 to 7 ms.
  - No folder is held, and a folder that comes later needs no special case (F1).
  - `.claude.json` can be checked in the same look (F2).
  - The whole logic can stand in `questionPlaces.ts` and run in the fast tests with the false clock (F6).
  - The price: the sound comes up to a few seconds later, and each window looks for itself.
- **If the watchers stay:** name the locked folder in section 4 and in the user guide.

### F5 (medium, fixed): An answered file that is found later rings when the user empties the box

- **Where:** `spec.md:39`: "Every later find counts as a change."
- **Input:** VS Code runs. The user opens an answered question file of another project that Graspmark has never seen. Later they empty the done box to change an answer.
- **What happens:** the first report has `atStart` = false. The box is ticked, so nothing goes into the memory (`src/questionBell.ts:118-120`). The empty box then counts as a new round, and the sound comes while the user works in the file. For a file found at the start, the same steps give no sound (`test/features/Sound.feature:122`). The same holds for a project that joins the list while VS Code runs.
- **Proposal:** tell the two cases apart by how the file was found, not by when. A file found by looking (a tab, a list, a folder) counts as "at the start". Only a reported change of a file counts as a change. This also removes the question which tabs are "restored" and which ones the user has just opened: the event of VS Code does not tell.

### F6 (medium, fixed): The planned tests cannot prove several rows of the table

- **Where:** `spec.md:89`: tabs and outside folders are tested with `sound` `off` and a look into the memory.
- **What does not work:**
  - `spec.md:81`, "one sound" for a file found three times: the memory has one entry, whether the round was handled once or three times.
  - `spec.md:87`, `off` for the user: every slow example has `off`, so nothing shows that the user's value was taken and not the one of the window's project.
  - The rows "no sound" (`spec.md:80`, `:83`, `:84`): an empty memory also means "not looked yet". They need a second file that has to be found after the first.
- **Rows that are missing**, although section 1 or 4 promises them:
  - a project joins the list while VS Code runs, then its first question comes (the reason for source 4, `spec.md:13`);
  - `.doc` comes later, together with the question (F1);
  - `.claude.json` breaks while VS Code runs (F2);
  - one project stands in the list twice, with other letters: 25 entries are 22 folders on this computer;
  - the user's `folder` setting;
  - an answered file is found later (F5).
- **Proposal:** put the choice of files, the "found before" and the choice of the `sound` value into functions without VS Code, and test these rows fast with the false player. Keep only three rows slow: a tab outside, a restored tab, and a listed project. The home folder and the environment have to be arguments of `questionPlaces.ts`, so that no fast test reads the real `~/.claude.json`.

### F7 (low, fixed): A remembered file is forgotten too early

- **Where:** `spec.md:41`.
- **Input:** the user deletes a question file to free its place, as the skill suggests (`claude-plugin/skills/graspmark/SKILL.md:44`), and restarts VS Code. Then an AI writes a new round there. The project is not in the list of Claude Code.
- **What happens:** the path is forgotten and its folder is not looked at, so the round is silent. The same happens when VS Code starts in the moment in which a program replaces the file, or while a USB drive is not connected.
- **A second case:** a drive that answers with another error than "not found". The bell then tries again each second without an end (`src/questionBell.ts:85-100`, `src/vsCodeQuestions.ts:20`). For a remembered path this can last as long as VS Code runs.
- **Proposal:** forget a file only when its folder is gone too. Try a remembered file that cannot be read less often.

### F8 (low, fixed): The `folder` setting has no rule for wrong values and later changes

- **Where:** `spec.md:37`.
- **Input:** `graspmark.questions.folder` is `../other` or `C:\x`. The skill refuses such a value and takes the default (`claude-plugin/skills/graspmark/scripts/question-file.sh:167-177`). The specification does not say this for the extension, which could then look outside the project.
- **Also open:** what happens when the user changes the setting while VS Code runs.
- **Proposal:** the same rule as the skill, and the user's value is read at each look.

### F9 (low, fixed): The form of a path and of the remembered list is not fixed

- **Where:** `spec.md:36`, `spec.md:53`.
- **Input:** `.claude.json` has all paths with `/`. The memory makes its hash from the path as it is, only in small letters (`src/questionMemory.ts:17`). `C:/Shop/a-dialogue.md` and `c:\shop\a-dialogue.md` get two hashes, so one round could ring twice.
- **Also open:** the name of the folder of the list. It must not be `questions`: the memory deletes files there by the beginning of their name (`src/questionMemory.ts:43-45`). And an empty file, left by a crash while writing, must not block its entry forever.
- **Proposal:** one function brings every path into the form of `Uri.file(path).fsPath`, and compares in small letters. The list gets a folder of its own, and an unusable entry is written again.
- **Known limit, name it:** a file that is reached through a junction or a `subst` drive counts as another file.

### F10 (low, fixed): The end of the new parts is not described

- **Where:** section 3. Today the disposal stops one watcher and the bells (`src/vsCodeQuestions.ts:66-70`).
- **Input:** the window closes while `.claude.json` or a folder is being read. The answer comes after the disposal and could start a new watcher or timer that nobody stops.
- **Proposal:** one sentence: the disposal also ends the tab listener, the timer or watchers, and nothing starts after it.

### F11 (low, fixed): "A file cannot make Graspmark contact a server" holds only for some paths

- **Where:** `spec.md:54`.
- **Input:** `Z:\Shop`, where `Z:` is a network drive, or a folder that is a link to a share. The path does not show it.
- **Also open:** a tab with a file on `\\server\...` rings through source 2. The text does not say whether it goes into the remembered list.
- **Proposal:** limit the sentence to paths that begin with two slashes or backslashes, also `\\?\` and `\\.\`. Such a file on a tab rings, but is not remembered.

### F12 (low, fixed): Source 4 finds the main working tree only when it is in the list itself

- **Where:** `spec.md:57`.
- **Input:** Claude Code was started only in a linked worktree, or in a subfolder of a repository. The list then holds that folder. The skill puts the question file into the main working tree (`claude-plugin/skills/graspmark/SKILL.md:41`), and Graspmark does not look there.
- **On this computer:** all three listed worktrees have their main folder in the list, so nothing goes wrong. One listed project is a subfolder of a repository.
- **Proposal:** correct the sentence: "found when the main folder is in the list too, else by sources 1 to 3". No code for it now.

### F13 (low, fixed): `CLAUDE_CONFIG_DIR` is seen only when VS Code has it

- **Where:** `spec.md:37`.
- **Input:** the user sets the variable in the profile of a shell. VS Code, started from the Start menu, does not get it and reads the file in the home folder, which can be missing or old.
- **Proposal:** name it in section 4 and in the user guide. No code.

### F14 (low, fixed): Section 2 misses two places

- `test/support/questionPlaces.test.ts`, or a fast part of `Sound.steps.ts`, for the parts named in `spec.md:89`.
- `claude-plugin/skills/graspmark/SKILL.md:146` says that the sound comes "when VS Code has the project open". After this change that is too narrow. The user has decided that the skill does not change, and the old sentence does no harm: the AI still names the file in the chat. Say in the specification that it stays on purpose, or ask the user about this one sentence.

## Proposed spec changes

The rule text of section 5 needs no change. These changes assume that the design of F4 (looking instead of watching) is accepted.

```diff
@@ 3. Architecture & Data Flow
-3. **Remembered files:** every question file that had a bell before. One small file per question file in the extension's global storage, with the full path as content. All windows share it.
-4. **Projects of Claude Code:** the folders in `.claude.json` with `hasTrustDialogAccepted`. The file lies in `CLAUDE_CONFIG_DIR` when that is set, else in the home folder. Graspmark looks at the root of each project, at `.doc/`, and at the user's `graspmark.questions.folder`, without subfolders. It reads the list at its start and again when the file changes.
+3. **Remembered files:** every question file that had a bell before. One small file per question file in a folder of its own in the extension's global storage, with the full path as content. All windows share it. An entry that cannot be used is written again.
+4. **Projects of Claude Code:** the folders in `.claude.json` with `hasTrustDialogAccepted`. The file lies in `CLAUDE_CONFIG_DIR` when VS Code has that variable, else in the home folder. Graspmark looks at the root of each project, at `.doc/`, and at the user's `graspmark.questions.folder`, without subfolders. A value of `folder` that the skill refuses does not count. The list is read at the start and again when the file changes. If a read fails, the last good list holds, and Graspmark reads again. A project that leaves the list stays until the window closes.
 
-For a file outside the opened folders, a watcher on its folder reports changes. A file found at the start, and a restored tab, count as "at the start". Every later find counts as a change.
+Outside the opened folders Graspmark looks every few seconds: which question files are there, and whether their time or size has changed. It does not watch these folders, because a watcher on `.doc` stops Windows from renaming the project. The first find of a file counts as "at the start", whenever it happens. Only a changed file counts as a change.
 
-A remembered file that does not exist any more is forgotten at the start.
+A remembered file is forgotten at the start when its folder does not exist any more.
+
+Every path gets the same form before it is compared or remembered: that of `Uri.file(path).fsPath`, compared in small letters.
+
+When the window closes, the looking and the listening to tabs end, and nothing starts any more.
@@
-**The setting `sound`:** for a file in an opened folder as today. For a file outside, the user's value only, because VS Code would give the value of the window's own project.
+**The setting `sound`:** for a file in an opened folder as today. For a file outside, the user's value only, because VS Code would give the value of the window's own project. If that value is `off`, the window does not write the round into the shared memory, so that it cannot silence a window that has the project open.
```

One point of F5 needs care: with "the first find counts as at the start", a program that is still writing a new file with an old tick would silence that round. The first look has to come to a file that stays the same for a second, as the bell already does. For a brand-new file the old tick does not exist.

```diff
@@ 4. Edge Cases & Risks
-- **`.claude.json` is missing, unreadable or has another form:** source 4 gives nothing, silently. The others work.
+- **`.claude.json` is missing or has another form:** source 4 gives nothing, silently. The others work.
+- **`.claude.json` cannot be read for a moment:** the last good list holds.
+- **The project has `off`, the user does not:** a second window without this project still rings.
-- **A path on a network share**, in either list: ignored, so a file cannot make Graspmark contact a server.
+- **A path that begins with two slashes or backslashes**, in either list: ignored. A question file there rings while it is on a tab, and is not remembered. A network drive with a letter cannot be told from another drive.
-- **A linked worktree:** the question file lies in the main working tree, so source 4 finds it.
+- **A linked worktree, or a subfolder of a repository:** the question file lies in the main working tree. Source 4 finds it when Claude Code has that folder in its list too, else sources 1 to 3.
+- **`CLAUDE_CONFIG_DIR` is set only in a shell:** VS Code does not see it, so source 4 reads the file in the home folder.
+- **A file reached through a junction or a `subst` drive** counts as another file and can ring once more.
```

```diff
@@ 5. Verification Strategy, new rows of the table
+| a project joins the list while VS Code runs, then its first question comes | sound |
+| `.doc` comes later, together with the first question | sound |
+| `.claude.json` breaks while VS Code runs, then a listed project gets a question | sound |
+| a project stands in the list twice, with other letters | one sound |
+| in the user's `folder` of a listed project | sound |
+| an answered file is found later, then the user empties the done box | no sound |
+| the user has `off`, the project `twice`, and a second window is open | the window with the project gives the signal |
```

## Checked and fine

- **The cause in the issue file** is right: the watcher and the search take a pattern as text, and VS Code then reports only files of the opened folders (`src/vsCodeQuestions.ts:57-61`; `index.d.ts` of `@types/vscode`, `createFileSystemWatcher`).
- **Watching outside the opened folders** works with `RelativePattern`, without subfolders when the pattern has no `**` and no `/`. `src/vsCodeDisk.ts:78` already uses it. `files.watcherExclude` does not count there.
- **A single file** such as `.claude.json` can be watched, also when a program replaces it (`watcherMain.js`, the branch for a file in `doWatchWithNodeJS`).
- **Tabs:** `window.tabGroups` gives the address of plain, compared and custom tabs. VS Code has a case of its own for a custom editor that is not loaded yet (`_editorInputToDto`). A file that is shown only in VS Code's own Markdown preview has no address there; sources 1, 3 and 4 still hold.
- **One bell for each file** in a window holds also with four sources, because the key is the path in small letters (`src/vsCodeQuestions.ts:49-51`).
- **Test copies:** the probe and the window tests both start through `portableVsCode.ts`, so one `CLAUDE_CONFIG_DIR` there covers both. The global storage is already their own.
- **Callers:** `watchQuestionFiles` has one caller (`src/extension.ts:15`), and its signature can stay.

## Not checked

- No test, no build and no VS Code was run. The behaviour of VS Code comes from its type file and its bundled code, that of `fs.watch` from the small trial with Node.
- Only 1.151.1 was read. `package.json` allows 1.150.0 and newer.
- How Claude Code writes `.claude.json`, and which value `hasTrustDialogAccepted` has for a project whose parent folder is trusted. All 25 entries on this computer have it set.
- Remote windows (WSL, SSH), macOS and Linux.
