# Spec review: a sound when a question waits

Phase 1b, 2026-12-29. Reviewed: `spec.md`, the issue file, `brief.md`, and the code that the spec names, on `main` (609ec18).

## Summary and verdict

**Needs changes.** They are small, and the design holds: a marker from `written`, the sound in `watch`, and two new commands. None of the user's decisions in section 1 has to change.

- The rule for deleting the marker contradicts itself, and it can silence the questions of another session. The repair makes the design simpler (F1).
- A slow test that lists the settings breaks, and section 2 does not name it (F2).
- The planned test support cannot prove three of the examples as it is described (F3).
- `finish` can overwrite what the user saves in the same moment. The spec does not say so (F4).

## Findings

### F1 (medium, fixed): `watch` and `take` can delete the marker of another session's round

The marker belongs to the file, not to the round (section 3, "Commands"). `watch` deletes it when it ends "for any reason", also with `replaced`. `take` "also deletes the marker", without an exception for `replaced`.

The order that goes wrong is a documented one (`SKILL.md:105`: "you have already taken your answers"):

1. Session A has taken its answers and watches for corrections.
2. Session B writes its round into the same file and runs `written`. The marker is there.
3. The `watch` of A looks, says `replaced`, ends, and deletes the marker of B.
4. B starts `watch`. There is no marker, so there is no sound for new questions.

Step 3 comes at most one second after B has written the file. So it goes wrong when B writes the file and runs `written` in one command, or when A starts its `watch` or `take` between `written` and `watch` of B. An old `watch` of the same session that was not stopped does the same.

The text also contradicts itself: point 3 deletes the marker at every end, but the next sentence says "The marker goes away only with the signal". If point 3 is built with `trap ... EXIT`, the marker also goes away when the script is stopped: bash runs that trap on a TERM signal (tried). Then the example "the watching starts again before the signal" fails.

**Simpler and correct:** `watch` never deletes the marker when it ends. It is not necessary:

- `answered`: `take` follows and deletes it.
- `paused`: the remembered text had a ticked box, so a `take` came before and has deleted it already.
- `replaced`: the marker belongs to the other round. If the user has only changed the heading, the restarted `watch` still gives the signal, which is right.

`take` deletes it except with `replaced`.

### F2 (medium, fixed): Section 2 misses a slow test and texts that become wrong

- `test/features/View.feature:1374-1382` says "the settings screen shows these settings and no other" and lists five. Five new settings make it red. It is `@slow`, so `npm test` and `npm run test:skill` stay green, and it shows only before the PR is ready. Section 5 has to name the changed example of `View.SettingsButton`.
- The same test counts the names that the settings screen has drawn (`test/window/realVsCode.ts:1163-1175`). VS Code may draw only the visible part of a long list. With ten settings the test may have to scroll. I did not check this.
- `docs/user-guide.md:313`: "the first three below" and "You can set them for yourself or for one project" are wrong for the four paths.
- `docs/user-guide.md:325-330`: the limits need "sounds on Windows only".
- `SKILL.md:20`: "It prints three settings".
- `SKILL.md:95`: "Do not write into the file until the next round" forbids what `finish` does.
- `package.json:104,119`: `order` 4 and 5 belong to the two `view` settings. They have to move behind the new ones.

### F3 (medium, fixed): The test support as described cannot prove three examples

Section 4 says only that "the test support notes a sound instead of playing it".

- **"A file that is no sound" → `Ring01.wav`.** Section 3 says that such a file fails only when it is played. A test double that only notes the path never fails, so the example would show the broken file as played. In `question-file.sh` the choice of the default sound also needs a place where the double can answer "failed".
- **"The watching starts again".** `QuestionScript` ends a `watch` only in `close()`, with a file `stop` that stays (`questionScripts.ts:41,90,219`). A second `watch` of the same script would end at once with code 9.
- **"A delay after its end".** A list of played files cannot show the delay. The double has to note start and end of each sound, and the looks between them, in one list.

Two more points for silence:

- `run()` and `say()` start the scripts without a hook (`questionScripts.ts:52,198`), and existing tests start `watch` that way (`questionScripts.test.ts:150,175`). They stay silent only as long as the marker logic is right. A mistake there would play sounds on the user's computer. The double belongs into `start()`, for every run.
- The delay of `finish` and `handoff` has to use `sleep` and `Start-Sleep` of the scripts, not a delay inside the command for `powershell.exe`. Otherwise each example with `twice` takes 12 seconds.

**It can be done** (tried in bash): a function `powershell.exe` in the hook puts a false `New-Object Media.SoundPlayer` in front of the command. Its `PlaySync` calls the private check `ValidateSoundFile` of the real player and then notes the path. A missing file and a text file both led to `Ring01.wav`, `csengő ő.wav` to itself, without a sound. This works only if both scripts create the player with `New-Object`, and bash calls `powershell.exe` by its name.

### F4 (medium, fixed): `finish` can overwrite a save of the user, and the spec does not say so

`finish` takes over the writing of `take`: read, compare, write. A save between the last read and the write is lost (`question-file.sh:217-220`, `question-file.ps1:242-244`).

Tried with today's `take` and one save at a time, 10 ms apart: in bash 1 of 75 saves was lost, at 570 ms. In PowerShell none of 75 was lost, but the gap is there in the code.

For `take` this hardly matters, because the user has just pressed "Send". `finish` comes at any later time, when the user may be typing a correction. The lost save can be the text of the correction and also the emptied done box, so Claude would not notice the pause.

Section 5 promises "a save by the user while `finish` writes is kept". The hook saves between the two reads (`questionScripts.ts:57-80`), so the test proves only that part.

I know no simple way to close the gap in bash. The spec should name it as an accepted risk, and the test should promise only what it shows.

### F5 (low, fixed): `finish` says `paused` when the file is empty for a moment

A program can empty the file for a moment while it writes. `watch` therefore waits until the text stays like that for a second (`question-file.sh:14-16`). `finish` has no such rule. If it reads in this moment, it finds no done box, ends with code 4, and the user gets no first line and no sound.

`take` has the same weakness, but runs right after "Send". Looking again after a second costs little.

Section 3 also names only "an empty done box". A deleted line of the done box has to count too, as in `take` (`question-file.sh:207`).

### F6 (low, fixed): Two scripts that watch the same round both give the signal

Each `watch` sees the marker at its start, plays after its 12 looks, and then deletes the marker. This happens when an old `watch` lives on after a restart. The test support already knows such leftovers: "Git's `bash.exe` only starts the real one" (`questionScripts.ts:218-226`).

The script should look for the marker again directly before the signal, delete it, and then play. Then the later one stays silent.

### F7 (low, fixed): Going up to the project has no stated end

- For a project on a network share, `dirname //server` gives `//`, and `dirname //` gives `//` again (tried in Git Bash). A loop that ends only at `/` never ends, and `watch` would never look at the file. The end has to be "the parent is the same folder".
- A relative path such as `questions.md` gives `.` forever. The script has to start from the full path, as `memory_of` does (`question-file.sh:59`).

### F8 (low, fixed): The four paths in `SKILL.md`

- Section 3 says that Claude does not need the four paths. Section 5 says that the skill explains all settings, and `plugin.test.ts:60-71` demands a row for each. Four rows that Claude cannot use cost tokens in every session. Better: the guide explains all, the skill only those that `settings` prints.
- `plugin.test.ts:82` forbids `C:\` and `C:/` in every file of the plugin, so neither the skill nor a comment in a script can show the example path of section 3.

### F9 (low, fixed): Small gaps in the texts

- **`off` and the marker:** the steps of `watch` cover `once` and `twice` only. If the marker stays with `off`, a later restart can give a late sound after the user has changed the setting.
- **What Claude does with the codes of `finish`:** `replaced` and `paused` need a sentence in the skill. With `paused` Claude has to stop as after `watch`.
- **The text of `QuestionFile.SettingsRead`** names "when", "in which folder" and "with which diagrams". With `sound` it is no longer complete. Section 5 adds only rows.

## Proposed spec changes

Section 3, "Commands" (F1, F5, F6, F9):

```diff
-| `take <file> <heading> <state line>` | also deletes the marker |
+| `take <file> <heading> <state line>` | also deletes the marker, except when it says `replaced`: then the marker belongs to the other round |
```

```diff
-1. `once`: it plays the signal and deletes the marker.
-2. `twice`: it plays the wake-up sound to its end, then looks once a second, and plays the signal after 12 looks. Then it deletes the marker. While the wake-up sound plays, it does not look; an answer in this time is noticed right after it.
-3. When it ends for any reason (`answered`, `paused`, `replaced`), it deletes the marker, and a signal that has not started is left out.
+1. `once`: it gives the signal.
+2. `twice`: it plays the wake-up sound to its end, then looks once a second, and gives the signal after 12 looks. While the wake-up sound plays, it does not look; an answer in this time is noticed right after it.
+3. `off`: it only deletes the marker.
+4. To give the signal means: look whether the marker is still there, delete it, and play. If it is gone, another `watch` has given the signal, and nothing is played.
+5. When it ends before the signal, the signal is left out. It does not delete the marker then: `take` does, and with `replaced` the marker belongs to the other round.

-The marker goes away only with the signal. So if the watching is stopped and started again within the 12 seconds, the round still gets its signal.
+So the marker goes away only with the signal or with `take`. If the watching is stopped and started again within the 12 seconds, the round still gets its signal.
```

```diff
-- With another round in the file it says `replaced` (code 3), with an empty done box `paused` (code 4). Then it changes nothing and gives no sound.
+- With another round in the file it says `replaced` (code 3). If the done box is empty or missing, it looks again after a second, and says `paused` (code 4) when that is still so. Then it changes nothing and gives no sound.
```

Section 3, "Finding the project" (F7):

```diff
-If there is none, only the user's settings count.
+They start from the full path and end where the parent is the same folder, also on a network share. If there is none, only the user's settings count.
```

Section 4 (F3, F4):

```diff
+- **The user saves in the moment when `finish` writes:** a save between its last look and its writing is lost, as with `take`. In a trial with `take` in bash, 1 of 75 saves in this phase was lost. Accepted.
-- **The tests must be silent.** The test support notes a sound instead of playing it, for every command that can play one.
+- **The tests must be silent.** The test support puts a false player into every start of a script. It refuses a missing file and a file that is no sound, as the real one does, and notes start and end of each sound in one list with the looks. Both scripts create the player with `New-Object`, and wait with `sleep` and `Start-Sleep`, so that the tests can replace them.
```

Section 5 (F1, F2, F4, F8, F9):

```diff
 | `QuestionFile.SettingsRead` | Changed: the setting `sound`, "the four defaults" | `QuestionFile.feature` |
+| `View.SettingsButton` | Changed: five more settings on the settings screen (`@slow`) | `View.feature` |
```

```diff
 | the answers were read, then another round is written | wake-up sound, then signal |
+| the old round is still watched while another round is written | that watching ends with `replaced`, and the new round still gets its sound |
```

```diff
-a save by the user while `finish` writes is kept;
+a save by the user between the two looks of `finish` is kept;
-- `plugin.test.ts`: the skill and the guide explain all settings.
+- `plugin.test.ts`: the guide explains all settings, the skill those that `settings` prints.
```

Text of the rule `QuestionFile.SettingsRead` (a proposal, the user decides):

```diff
-The settings of VS Code say when Claude asks in a file, in which folder and with which diagrams: the value
+The settings of VS Code say when Claude asks in a file, in which folder, with which diagrams and with how many sounds: the value
```

Section 2 (F2):

```diff
-| `claude-plugin/skills/graspmark/SKILL.md` | the settings, when to use `finish` and `handoff`, no other sound in addition |
-| `package.json` | five settings |
-| `docs/user-guide.md` | the settings, and what the sounds mean |
+| `claude-plugin/skills/graspmark/SKILL.md` | the setting `sound`, when to use `finish` and `handoff`, what to do when `finish` says `paused` or `replaced`, no other sound in addition; "Do not write into the file until the next round" gets `finish` as its exception |
+| `package.json` | five settings, and a new `order` for the two of the view |
+| `docs/user-guide.md` | the settings, who can set them, what the sounds mean, sounds on Windows only |
+| `test/features/View.feature`, perhaps `test/window/realVsCode.ts` | the list of the settings screen |
```

## Checked and fine

- **The output pipe:** with `>/dev/null 2>&1` a program in the background does not keep the output of bash open. With only `>/dev/null`, or without both, it stays open until the program ends (about 6 seconds in the trial). So the planned test can find the mistake.
- **Paths:** `ő`, an emoji, spaces, an apostrophe and `$(...)` arrive unchanged in `powershell.exe` through the environment variable, also with `LC_ALL=C`.
- **An open input:** `powershell.exe -Command` in bash ends normally when the input of the script stays open.
- **`finish` while `watch` runs:** a reader can see an empty or a shortened file while the script writes. In the trial that looked for it (a file of 2 KB, bash), it never saw a heading cut in the middle, which would give a false `replaced`. An empty file counts only when it stays so for a second.
- **`finish` and a correction that was not read:** `watch` ignores the first line, and `finish` does not touch the remembered text, so the correction is still noticed.
- **The lengths:** `chimes` 1.2 s, `chord` 0.6 s, `Ring01` 5.7 s, `Alarm01` 5.6 s. "Up to 20 seconds" is right.
- **Decisions of the user:** none contradicts the design.

## Not checked

- No sound was played, so I did not check whether it can be heard, how the player behaves without a sound device, or whether `Play()` ends when `question-file.ps1` ends.
- No test suite was run.
- How Claude Code stops a script in the background, and whether a part of it lives on (F6 rests on the comment in the test support).
- PowerShell 7, macOS, Linux and WSL.
- Whether the settings screen draws all ten settings at once (F2).
- A real network share: only `dirname` was tried (F7).
- The loss of a save (F4) was tried with `take`, because `finish` does not exist yet, and with a script as the writer, not with VS Code.

# Second review: the sound comes from the extension (2026-12-30)

Phase 1b again. Reviewed: the rewritten `spec.md` (not committed), the issue file, `brief.md`, the decisions in `todo.md`, and the code on `feature/waiting-sound` (7cb2b02). The new part has no code yet. So I built the steps of section 3 as a small model with a false clock, outside the repository, and ran orders of events through it. "Model" below means this.

## Second summary and verdict

**Needs changes.** The design holds, and none of the user's decisions has to change. VS Code can do what the spec needs: see "Checked and fine".

- One order of events silences a new round for good: the AI writes it in several steps, and the done box is emptied last (F10).
- The spec does not say what happens to a report while the bell already runs for this file (F11), nor when the file cannot be read at the signal (F12).
- No planned test runs the PowerShell command that plays the sound (F13).
- Some texts that become wrong are missing in section 2 (F14).

**A simpler design:** I found none that keeps all decisions. But one thing makes this one simpler: one bell for each file, which knows the round it works on. This one state repairs F10, F11 and F15 together.

## Second review: Findings

### F10 (high, fixed): A round that is written in several steps can stay silent for good

Section 3, step 3: "The done box is ticked: the round goes into the memory, without a sound." Step 2 then keeps it silent.

The order that goes wrong:

1. The user has answered round 1, so the done box is ticked.
2. The AI changes the file with several edits. The first one writes the heading of round 2. The done box is still the ticked one of round 1.
3. More than one second passes until the next edit. This is normal for an AI that calls a tool for each edit.
4. The bell sees a new heading and a ticked box. Round 2 goes into the memory.
5. The last edit empties the done box. Round 2 is in the memory already, so there is no sound, also not after the next start.

The model gives "nothing" for this order. The example "the file is written in two steps, the done box comes last" does not find it: there the box is missing at first, not ticked.

The scripts did not have this fault: `written` refuses a box that is not empty (`question-file.sh:276`, `question-file.ps1:293`).

**Repair:** a ticked box puts the round into the memory only in two cases: at the start of VS Code, and when the bell already works on this round. In all other cases it does nothing. The price: if a round is written and answered within the first second, a later pause gives one sound.

### F11 (medium, fixed): The spec does not say what a report does while the bell already runs

During the wake-up sound and the 12 seconds, the round is not in the memory yet. Each report in this time starts at step 1 again, and nothing stops it. In the model, with `twice`:

| Order | Heard | Expected |
| --- | --- | --- |
| new round; 5 seconds after the wake-up sound the user saves another answer, the box stays empty | wake-up sound twice, one signal | wake-up sound, signal |
| round 1; 5 seconds after its wake-up sound comes round 2 | three wake-up sounds, one signal | one wake-up sound for each round |

In the second row, round 2 starts twice: once through the report, and once because the old round finds it when it looks again.

The first row is common: with `files.autoSave` each answer is a save. Also `finish`, `take` or any program that changes the first line does it.

The same holds at the start: the search and the watcher can both name the same file. The watcher also has to begin before the search, else a round that is written between the two is missed.

Section 5 has no example with a save between the wake-up sound and the signal while the box stays empty.

### F12 (medium, fixed): What happens when the file cannot be read, or has no done box, at the signal

"If the file has another round or is gone, the old round is dropped." Three cases are missing:

- **The file is there, but another program holds it.** No text changes, so no new report comes. If the round is dropped, it stays silent until the next start. The same happens when the reading fails after the second of quiet. The repository has met such programs twice (`review.md` F7 and F8).
- **The file is empty for a moment,** because a program is writing it. Then it has neither another round nor a ticked box. By the text of the spec, the signal comes.
- **The user has deleted the line of the done box.** This means "wait" (`docs/user-guide.md`, "Question files and the Send button"). By the text of the spec, the signal comes.

`watch` and `finish` look again after a second in such cases (F5).

### F13 (medium, fixed): No test runs the command that plays the sound

- The rules of `Sound` use a false player, and the slow examples run with `off`. So nobody starts the PowerShell command of the extension, apart from the manual check, and that one uses only the default files.
- These examples of `Sound.Chosen` depend on this command: `csengő ő.wav`, a file that does not exist, and a file that is no sound. If the false player itself says "failed", they prove only the choice of the next file. A mistake in the variable, the quotation marks or the exit code stays green. This is F3 once more, for the extension.
- The spec does not say how the extension learns that a sound could not be played. The bash script does not need to know: it gives both paths to one PowerShell, which takes the second one when the first fails (`play` in `question-file.sh`). The extension should do the same.
- Node shows a console window for a program unless `windowsHide` is set; its default is `false` (Node documentation, `child_process`). The spec does not name it.

**It can be done:** `questionScripts.ts` already puts a false `New-Object` in front of the real command. A fast test can do the same with the command of `questionSound.ts`.

### F14 (medium, fixed): Section 2 misses texts that become wrong

- `package.json:77`: "The settings `graspmark.questions` are for the graspmark skill of Claude Code. Without it they do nothing." Now `sound`, `soundFile` and `wakeSoundFile` work without the skill. This text tells a user without the skill that the switch for the sound does nothing. Section 2 names only the text of `sound`.
- `docs/user-guide.md:313-315`: the sounds and settings stand below "The skill for Claude Code", and the settings "count from the next round of questions on". The sound now belongs to the extension and works for any program that writes a question file.
- `docs/user-guide.md:336-337`: "Claude does not find the settings of ... a VS Code profile, of a `.code-workspace` file" and "The scripts ... play sounds only there". The extension does find these settings. So with `off` in such a place, new questions are silent and `finish` still rings. The guide has to say so. Its limits also need: no sound in Restricted Mode, with VS Code on another computer or in WSL, and for a file outside of the opened folders.
- `NOTES.md:30-41`: the list of the source files. The three new files are missing in it, and section 2 does not name `NOTES.md`.
- `test/probe/index.ts:179`: "Before the first action, which is what activates the extension." This is no longer true. The probe starts to listen to the console there, so it can miss what the extension writes at its start.
- `.doc/plans-issues.md:147-153`: the entry for macOS and Linux names only the scripts.

### F15 (low, fixed): Without a working memory, every save gives the signal again

Section 4: "it can come again after the next start". In fact the folder is the only memory, so step 2 never finds the round. In the model, with `once`, three saves of one waiting round give three signals. With `files.autoSave` the computer rings while the user answers. The bell should also remember the round itself, as long as the window is open.

### F16 (low, fixed): The same file can have two names in the memory

The name is made of a hash of the path. `vscode.d.ts` (`createFileSystemWatcher`) says that a reported path has the letter case with which the folder was opened. If one window has opened `C:\Git\Shop` and another one `C:\git\shop`, the hashes differ, and both give the signal. The same happens once when the folder is opened with other letters later. The PowerShell script makes the letters small first (`question-file.ps1:95`), and so does `src/vsCodeDisk.ts` when it compares paths.

### F17 (low, fixed): In a workspace with several folders, the project's `sound` does not count

Section 3: "for the folder that holds the question file". `sound` has no `scope` in `package.json`, so it is `window`. By the documentation of VS Code, such a setting can stand in the user, workspace or remote settings. Only `resource` can stand in all levels, also in the settings of one folder. So with a `.code-workspace` of two projects, `off` in the `.vscode/settings.json` of one of them has no effect on new questions, while `finish` obeys it.

### F18 (low, fixed): The search at the start and the watcher do not see the same files

- **`files.exclude`:** when `findFiles` gets a pattern such as `**/node_modules/**`, this setting still applies. A user who hides `.doc` in the Explorer gets no sound at the start, but one from the watcher. `vscode.d.ts` says that only `null` turns off all excludes.
- **Git:** VS Code 1.151.1 has the setting `search.experimental.useIgnoreFilesInFindFiles` (default `false`). When it is on, `findFiles` leaves out what Git ignores, unless it gets `null`. A question file is always ignored by Git.
- **`node_modules`:** the default of `files.watcherExclude` in 1.151.1 does not name this folder. So a question file in a package gives a sound during `npm install`, but none at the start.

**Repair:** `findFiles` gets `null`, and one check of the path, for `node_modules` and for the name, serves both the search and the watcher.

### F19 (low, fixed): "Heading" and line ends are not exact

Note of the main session: decided by the user on 2026-12-30, the extension does not skip the first line. The rest is in `spec.md` as proposed.

- Section 1 says "the first line that begins with `# `" and "as in the scripts". The scripts skip the first line of the file (`body` in `question-file.sh`, `Get-Body` in `question-file.ps1`). A file that begins with `# Questions` has a heading by the first text and none by the second. Another AI can easily write such a file.
- The scripts also ignore spaces at the end of the heading.
- `findDoneBox` expects `\n` as line end (`src/doneBox.ts`). I gave it a file with `\r\n` and a code block before the done box: it found no box. The bell has to change the line ends first, else such a file is silent. No example has Windows line ends.

### F20 (low, fixed): Small gaps in the examples, the diagrams and section 4

- **A changed heading** of a waiting round gives a sound (decision of the user), but no example says so.
- **The setting of the project:** no example shows that `off` in the project silences new questions.
- **The first diagram** leaves out the second of quiet. **The second one** leaves out that a remote window is silent.
- **After the update,** each old question file that still waits gives one sound when its project is opened for the first time. This follows from the decision, but it can surprise, so section 4 should say it.
- **A folder that is added** to an open workspace: the search runs only at the start, so a round that waits there stays silent until the next start.

## Second review: Proposed spec changes

Section 1, words (F19):

```diff
-- **Round:** the questions under one heading. The heading is the first line that begins with `# `. Another heading means another round, as in the scripts.
+- **Round:** the questions under one heading. The heading is the first line that begins with `# `, but never the first line of the file, because that one says whose turn it is. Spaces at its end do not count. Another heading means another round, as in the scripts.
```

Section 2 (F13, F14, F17):

```diff
-| `package.json` | the extension starts with VS Code (`onStartupFinished`); the text of the setting `sound` |
+| `package.json` | the extension starts with VS Code (`onStartupFinished`); the setting `sound` gets the scope `resource` and a new text; the text of `askInFile` no longer says that all settings do nothing without the skill |
-| `docs/user-guide.md` | the same, and that VS Code has to run |
+| `docs/user-guide.md` | the same, and that VS Code has to run; the sound for new questions moves to "Question files and the Send button", because it needs no skill; which settings only the extension finds; where there is no sound |
+| `NOTES.md` | the three new files |
+| `test/probe/index.ts` | the comment on when the extension starts |
```

```diff
-| `.doc/plans-issues.md`, `.doc/rules-overview.md`, `CLAUDE.md` | the finding F9 goes away with the marker; the overview; the new files in the layout |
+| `.doc/plans-issues.md`, `.doc/rules-overview.md`, `CLAUDE.md` | the finding F9 goes away with the marker, and the entry for macOS and Linux names the extension too; the overview; the new files in the layout |
```

Section 3, "The bell in the extension" (F10, F11, F12, F15, F16, F18, F19):

```diff
-**Which files.** A watcher of VS Code reports each question file of the opened folders that was created or changed, also one that Git ignores. At the start, the bell looks for the question files that already exist, but not in `node_modules`.
+**Which files.** A watcher of VS Code reports each question file of the opened folders that was created or changed, also one that Git ignores. The watcher begins first. Then the bell looks for the question files that already exist, without any excludes of VS Code. The same check of the path serves both: the name has to fit, and the file does not lie in `node_modules`.
+
+**One bell for each file.** It knows the round it works on and the last round it has finished. While it works on a round, a report of the same round starts nothing new. If the round changes, the bell drops the old one and begins with the new one, once.
```

```diff
-**What it does with a file.** After a report it waits until the text stays the same for one second, because a program can write a file in several steps. Then:
+**What it does with a file.** After a report it waits until the text stays the same for one second, because a program can write a file in several steps. A file that is there but cannot be read is tried again each second. Line ends of Windows count as `\n`. Then:
```

```diff
-3. The done box is ticked: the round goes into the memory, without a sound.
+3. The done box is ticked: the round goes into the memory, without a sound, but only at the start of VS Code or when the bell already works on this round. Else nothing: an AI that writes the file in several steps can leave the old tick until the end.
```

```diff
-**To give the signal** means: read the file once more, put the round into the memory, and play. If the done box is ticked by then, only the memory changes. If the file has another round or is gone, the old round is dropped, and the new one starts at step 1.
+**To give the signal** means: read the file once more, put the round into the memory, and play. If the done box is ticked by then, only the memory changes. If the file has another round or is gone, the old round is dropped, and the new one starts at step 1. If the file cannot be read, or has no heading or no done box, the bell looks again after a second. If the heading or the box is still missing then, the round is dropped and does not go into the memory.
```

```diff
-Its name is made of two hashes, one of the path and one of the heading, so no text of a document is stored.
+Its name is made of two hashes, one of the path in small letters and one of the heading, so no text of a document is stored.
```

Section 3, "Playing" (F13):

```diff
-- The path of the sound goes to PowerShell in an environment variable, never as part of the command, so no path can become a command.
+- The path of the sound goes to PowerShell in an environment variable, never as part of the command, so no path can become a command. PowerShell gets the user's file and the default file together, and plays the second one when the first fails. So nobody has to tell the extension about it.
+- The extension starts PowerShell without a window (`windowsHide`).
```

Section 4 (F13, F15, F20):

```diff
-- **The memory cannot be written:** the signal comes, but it can come again after the next start. Better twice than never.
+- **The memory cannot be written:** the signal comes, but it can come again after the next start, and once in each window. Better twice than never.
+- **The first start after the update:** each old question file that still waits gives one sound when its project is opened.
+- **A folder is added to an open workspace:** a round that already waits there gets its sound after the next start.
-- **The tests must be silent.** The rules of the bell use a false player. The scripts get one too, as before. Every test copy of VS Code starts with `sound` set to `off`.
+- **The tests must be silent.** The rules of the bell use a false player. The rules of `Sound.Chosen` run the real PowerShell command with a false `New-Object` in front of it, as the tests of the scripts do. Every test copy of VS Code starts with `sound` set to `off`.
```

Section 5, examples of `Sound.NewQuestions` (F10, F11, F12, F19, F20):

```diff
 | the file is written in two steps, the done box comes last | wake-up sound, then signal, once |
+| after an answered round, a program writes the new heading, and empties the done box 3 seconds later | wake-up sound, then signal, once |
+| between the wake-up sound and the signal, the user changes an answer and saves, the done box stays empty | no second wake-up sound, one signal |
+| between the wake-up sound and the signal, only the first line changes | no second wake-up sound, one signal |
+| after the signal, the user changes the heading | wake-up sound, then signal |
+| another program holds the file at the moment of the signal, and lets it go 3 seconds later | the signal comes then |
+| the user deletes the line of the done box after the wake-up sound | no signal |
+| the file has Windows line ends and a code block before the done box | wake-up sound, then signal |
-| the memory cannot be written | wake-up sound, then signal |
+| the memory cannot be written, and the user changes an answer after the signal | wake-up sound, then signal, once |
+| two windows show the same file, and have opened its folder with other letters (`Shop`, `shop`) | one signal |
+| `sound` is `twice` for the user and `off` for the project | no sound |
+| VS Code starts, and `files.exclude` hides the folder of a file that waits | wake-up sound, then signal |
```

The last row needs VS Code, so it belongs to the slow examples and looks into the memory there.

Section 6, first diagram (F20):

```diff
 File -> Ext : the file has changed
+Ext -> Ext : wait until it stays the same for a second
 Ext -> Ext : new round, empty done box
```

Section 6, second diagram (F20):

```diff
-if (Windows?) then (no)
+if (Windows, and not a remote window?) then (no)
```

## Second review: Checked and fine

- **`onStartupFinished`:** the documentation says that it comes some time after VS Code starts, and does not slow the start down.
- **The watcher:** it knows nothing of `.gitignore`. For a pattern without a folder, `vscode.d.ts` promises events across all opened folders. Only `files.watcherExclude` limits it, as section 4 says.
- **Restricted Mode:** the documentation says that an extension without a statement on trust is off there until the user trusts the folder. `package.json` has no such statement.
- **Scope `application`:** the documentation says that such a setting can only stand in the user settings. So the project cannot name a file.
- **`globalStorageUri`:** in the code of 1.151.1 it is the folder of the default profile, so windows with different profiles share the memory. `vscode.d.ts` says that the folder may not exist yet, so the extension has to make it.
- **One signal for several windows:** a file that is created only if it does not exist decides this safely. VS Code's own `workspace.fs` has no such option in `vscode.d.ts`, so it has to be Node's `fs`. I found no realistic order in which the deletion of older files gives a second signal.
- **Orders that work in the model:** a new file, and a file that is missing or empty for a moment and comes back with a report (with one more wake-up sound).
- **The window is closed before the signal:** the round is not in the memory, so the next start gives the sound.
- **The tests stay silent:** no file in Git and no file of the window tests has a name that ends with `-dialogue.md`. `portableVsCode.ts` is the only place that writes the first settings of a test copy. The test of the toolbar breaks this file for a moment, but its values stay.
- **The settings screen:** its ten settings do not change, so `View.SettingsButton` needs no further change.
- **`Sound.feature` in the test runs:** its steps file runs in `page-rest` and `rules-rest` without a change of `vitest.config.ts`.
- **The scripts without the marker:** nothing else uses it. `finish` and `handoff` do not touch it.
- **Section 1** agrees with the decisions of 2026-12-30 in `todo.md`.

## Second review: Not checked

- VS Code was not started. What I say about 1.151.1 comes from reading its code, `vscode.d.ts` and the public documentation.
- F17 was not tried in a workspace with two folders.
- Whether the watcher reports every change on a network drive, in a very large folder, or behind a link to another folder. `vscode.d.ts` says that links are not followed.
- Whether the extension starts at once when the user trusts a folder.
- Remote windows: only the text of the spec was read.
- Whether PowerShell and the sound live on when the window closes during the signal.
- No sound was played, and no test suite was run.
- The model follows my reading of section 3. Where the text is silent, as in F11, the later code could do better than the model.
