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
