# QA review: a sound when a question waits

Phase 4, on 2026-12-30. Reviewed: the changes of the branch `feature/waiting-sound` from `609ec18` (`main`) to `0d6b18c`, against `spec.md` and the decisions in `todo.md`.

## Summary and verdict

**The feature does what the specification says. One finding of medium severity should be repaired before the merge, the other five are small.**

- A new round gives its sound once, an early answer leaves the signal out, and a pause or a read answer gives none. `finish` and `handoff` work as specified, in both scripts.
- The medium finding: when a settings file cannot be read in the moment when `watch` looks for the setting `sound`, `watch` can end with an error. Then nobody waits for the answer of the user (F1).
- All checks that I ran are green:

| Check | Result |
| --- | --- |
| `npm run lint` | no problem |
| `npm --prefix test run typecheck` | no problem |
| `npm test` | 5761 passed, 672 skipped (the slow ones), 90 seconds |
| `npm run test:skill` | 529 passed, 84 seconds |
| `npm run test:all` | not run again. `todo.md` says 6969 passed on 2026-12-30 |

**Guided manual check:** it ran on 2026-12-30 on commit `f09a359`, with both scripts, and passed. The user heard all sounds of the five steps. With `question-file.sh` the speaker was asleep: the wake-up sound was lost, and the signal was heard. With `question-file.ps1` the speaker was awake. The scripts and the skill have not changed since that commit. I only read `manual-check.md`.

## Spec compliance checklist

| Point of the specification | Result |
| --- | --- |
| Five settings with their values, defaults, scope and order (`package.json`) | yes |
| `settings` prints `sound`, but not the four paths | yes |
| `written` leaves the marker, `take` deletes it, but not with `replaced` | yes |
| `watch`: no sound when it ends at its first look | yes |
| `watch`: `once`, `twice` with 12 looks after the end of the wake-up sound, `off` | yes. No test guards what `off` does with the marker (F4) |
| Only one of two watching scripts gives the signal | yes in PowerShell. In bash both can give it in a rare case (F2) |
| `finish`: the same writing as `take`, `replaced` with 3, `paused` with 4 after two looks, does not remember the text | yes |
| `handoff` with its own two sounds | yes |
| Only the user can name a file; only `.wav` on a drive | yes |
| The usual sound when a file cannot be played, then silence | yes |
| "The watching goes on, and no error is printed" | yes for a sound that cannot be played. Not when the settings cannot be read (F1) |
| The path goes to `powershell.exe` in an environment variable | yes |
| The player gets no output of the script | yes |
| Silence on another system than Windows | yes |
| Skill and user guide | yes, apart from one unclear sentence (F3) |
| Decision of 2026-12-30: no `finish` when a new round follows at once | yes in the skill. Missing in the specification (F5) |
| Decision of 2026-12-30: `C:/...` counts too | yes, also in the specification |

## Findings

### F1 (medium, fixed): `watch` can end with an error when a settings file cannot be read

Since this feature, `watch` reads the settings of VS Code after its first look. When another program holds one of these files at this moment, the error is not caught:

- **PowerShell:** `Get-SettingIn` reads the file without a `catch` (`question-file.ps1:203`), called from `watch` (`:331`) and `finish` (`:368`). The `trap` at the top ends the script with code 1.
- **bash:** `setting_in` fails (`question-file.sh:156`), and `set -e` ends the script when `play wakeSoundFile` runs in `watch` (`:313`).

Tried on a copy: a program kept the `settings.json` of the user open without sharing for some seconds, and `watch` started.

| Settings | bash | PowerShell |
| --- | --- | --- |
| `sound` only in the settings of the user | goes on without a sound; the marker stays | ends with code 1, "The process cannot access the file" |
| the project says `twice` | ends with code 1, "Device or resource busy" | ends with code 1 |
| `finish` | writes the first line, then code 1 and no sound | the same |

**What goes wrong:** the user answers, and no script notices it. `SKILL.md` says about any other output: "Anything else is not an answer. Do not act on it." So nothing tells Claude to start `watch` again. Before this feature `watch` did not read the settings, so an unreadable settings file could not stop it.

It is rare, because the file has to be held in the same moment. The specification wants for a sound that cannot be played: "The watching goes on, and no error is printed" (section 4).

**Proposal:** a settings file that cannot be read counts as one without the setting, at least in `watch`, `finish` and `handoff`. One test for each script with a held file.

Re-review, 2026-12-30: resolved. With a held settings file, `watch`, `finish` and `handoff` go on in both scripts and print no error, and `settings` still ends with code 1. Without the repair of `play` in bash, or without one of the two in PowerShell, the new examples are red. See F8 for `settings`.

### F2 (low, fixed): in bash, two scripts that watch the same round can both give the signal

`question-file.sh:322-324` relies on `rm`: "Only one of several scripts that watch can delete it." This does not hold in Git's bash on Windows. Two `rm` that run at the same time can both report success.

Tried: two loops deleted the same file at a common start sign. Both succeeded in 15 of 300 tries. With two `rm` started one directly after the other it was 1 of 150.

**What goes wrong:** the user hears the signal twice, nearly at the same time. For that, two scripts have to reach their 12th look within a few milliseconds, so it is very rare. In PowerShell the file is opened for one program only (`question-file.ps1:104-112`), so by reading this cannot happen there. I did not try it.

**Proposal:** accept it and correct the comment, or take a step that only one program can win. Renaming the marker to a name with the process number is a candidate; try it in the same way first.

Re-review, 2026-12-30: resolved. Two programs took 200 markers at a common start: each marker went to exactly one of them. The new step has a side effect, see F7.

### F3 (low, fixed): after `paused` from `finish`, the skill can lead to two watching scripts

`SKILL.md:122` says: "Keep the script that watches running", and for `replaced` and `paused` of `finish`: "do the same as after these words of `watch`". One of these steps is "Start `watch` again" (`SKILL.md:100`).

But the script that watches notices the same pause itself. Tried with both scripts: the user empties the done box while `watch` runs, then `finish` starts. Both say `paused`, and `watch` ends. Claude gets two messages. If it follows the skill for each, it starts `watch` twice, and after the next Send it gets two messages `answered` and reads the answers twice.

**Proposal:** say that the script that watches ends with the same word, and that Claude starts only one new `watch`.

Re-review, 2026-12-30: resolved, read only.

### F4 (low, fixed): no test notices when `off` keeps the marker

The specification says that `off` deletes the marker (section 3, "`watch`", step 3). The reason stands in `spec-review.md`, F9: otherwise a later restart can give a late sound after the user has changed the setting.

I changed both scripts on a copy so that `off` does nothing (`question-file.sh:316`, and the case `'off'` in `question-file.ps1`). All 529 tests of `npm run test:skill` stayed green.

**Proposal:** one more example: `sound` is `off`, the scripts watch, the user sets `once`, the watching starts again, and the user hears nothing.

Re-review, 2026-12-30: resolved. The new example is the only red one when `off` keeps the marker.

### F5 (low, fixed): the specification does not have the decision about `finish` and a new round

`todo.md:74` (2026-12-30): if a new round of questions follows at once after the work, Claude does not run `finish`. The skill says so (`SKILL.md:120`). `spec.md:13` still says without an exception that the sound comes when Claude has finished the work after a "Send".

**Proposal:** add the exception to section 1 of `spec.md`.

Re-review, 2026-12-30: resolved, read only.

### F6 (low, fixed): the repaired click in the Explorer does not click again when the neighbour is already open

`openFromExplorer` (`test/window/realVsCode.ts:185-200`) clicks again when another file than the wanted one has opened. It notices this only by a change of the active tab: `while (now === before && now !== name ...)`.

If the click hits the neighbour, and the neighbour is already the active tab, the name does not change. The loop then waits for the whole `STEP_LIMIT_MS` (20 seconds) and ends with the error `"..." did not open`, without a second click. That is the fault that the repair of task 9 is meant to remove, in a smaller form. Found by reading, not tried.

**Proposal:** click again also when nothing has changed for a short time, such as two seconds.

Re-review, 2026-12-30: resolved, read only. VS Code was not started; `npm run test:all` on this change is task 16 in `todo.md`.

### F7 (low, fixed): in bash, the round stays silent when the marker cannot be deleted at the moment of the signal

New with the repair of F2. `take_marker` (`question-file.sh:258-260`) makes the folder first, and then gives the signal only when `rm` succeeds. If another program holds the marker at this moment, `rm` fails, but the folder stays. From then on `mkdir` fails too, so every later `watch` of this round is silent.

Tried on a copy: a program kept the marker open without the right to delete it, `watch` ran past its signal, the program ended, and `watch` started again.

| Script | First `watch` | `watch` again, marker free |
| --- | --- | --- |
| bash | no sound | no sound; marker and folder stay |
| PowerShell | no sound | signal |

**What goes wrong:** the user does not hear that a question waits. Before the repair, a later `watch` could still give the signal. It is very rare, because the marker is an empty file in the temporary folder. The next `written` clears it up.

**Proposal:** the folder alone decides, so the result of `rm` does not count: `{ rm -f -- "$1" 2>/dev/null || true; }`. Tried on the copy: the first `watch` gives the signal, the second one gives none, and `npm run test:skill` stays green.

Re-review, 2026-12-30: resolved. In bash the result of `rm` no longer counts, and with `off` a held marker no longer ends `watch` in either script. The new examples of `QuestionFile.SoundForQuestions` are green. See F9 for `take`.

### F8 (low, fixed): no test notices when `settings` hides a settings file that cannot be read

The specification says that the command `settings` still ends with an error then, so that Claude does not ask in the wrong folder (section 4). The code does it. But I changed both scripts on a copy so that `settings` ignores a held file: it ended with code 0 and named the folder of the other settings file, or the default. All 580 tests of `npm run test:skill` stayed green.

**What goes wrong:** the repair of F1 stands directly beside this case (`-ForSound` in `question-file.ps1:204`, `sounds_of` in `question-file.sh:215`). A later change can make both the same, and nothing turns red.

**Proposal:** one more example under `QuestionFile.SettingsRead`: another program holds a settings file, and `settings` ends with an error in both scripts. The step that holds the file exists already.

Re-review, 2026-12-30: resolved. Two new examples hold the settings file of the user and of the project, and expect code 1, no output and an error from both scripts.

### F9 (low, rejected): `take` ends with an error when the marker cannot be deleted

Rejected by Claude: obsolete, the extension gives the question sound now, and the scripts have no marker any more.

`question-file.sh:345` (`rm -f` under `set -e`) and `question-file.ps1:355` (`[IO.File]::Delete`) delete the marker after `write_state` / `Write-State` has written the state line, and before the answers are printed. The repair of F7 covers `watch` only. The lines are older than this repair.

Tried on copies of both scripts: `written`, the user ticks the done box before the signal, another program holds the marker without the right to delete it, `take` runs. Both end with code 1 and print no answers. The first line of the file already says what the state line says.

**What goes wrong:** Claude gets an error in the place of the answers, while the file says that Claude works on them. A second `take` after the other program has ended should work, but nothing tells Claude to run it. As rare as F7.

**Proposal:** a marker that cannot be deleted does not stop `take`, in both scripts, with one example.

## Do the new tests turn red?

I put 13 faults into a copy of both scripts, one at a time, and ran the tests. The numbers count failed steps or tests.

| Fault | Named in | Result |
| --- | --- | --- |
| the signal without a look at the marker | task 5 | red (1) |
| `written` leaves no marker | task 5 | red (8) |
| `take` keeps the marker | task 5 | red (3) |
| `watch` deletes the marker when it says `replaced` | task 5 | red (1) |
| 8 looks in the place of 12 | task 5 | red (6) |
| the settings of the project are not searched | task 5 | red (2) |
| the player of bash gets the output of the script | task 5 | red (1) |
| no check of the path | task 4 | red (5) |
| no usual sound as the second try | task 4 | red (4) |
| the delay before the wake-up sound | task 4 | red (2) |
| `finish` remembers the text | task 6 | red (1) |
| `finish` looks only once | task 6 | red (2) |
| `off` keeps the marker | the specification | **green**, see F4 |

Only read, not tried:

- task 2: the false player without the check of the real one, and the sign to stop that stays;
- task 3: the rows of the settings in the feature file, in the skill and in the guide;
- task 4: a file named by the project is played;
- task 9: the slow test `View.SettingsButton`.

**Bugs fixed on the way:** all of them were in the tests, not in the product.

- **Task 9, two repairs in `test/window/realVsCode.ts`:** the task gives a reason for having no check of its own: the slow tests turn red if the faults come back. This holds for the settings screen. It holds only partly for the click in the Explorer, because that fault came in 3 of 14 windows, so one green run does not prove that it is gone. I find this acceptable for a test helper. See also F6.
- **Task 5, two examples that were red on a busy computer:** the test now holds the scripts after the first look. The task tells how it was checked: with a user who is 5 seconds late. It has no "Bug class" line.

## Checked and found fine

- **Quoting:** the paths and the settings never become a part of a command. Names with `#`, `%20`, spaces and `/` are found by the player of Windows PowerShell 5.1 and of PowerShell 7 (loaded only, not played).
- **Odd values:** a `sound` that is no text or has only spaces, and a number as a sound file, count as the default.
- **Order of events, by reading and with the examples:** an answer before the watching, during the wake-up sound and during the delay; a restart before and after the signal; a new round while the old one is still watched; a changed heading.
- **Left-overs:** one marker for each question file at most, in the temporary folder. `take`, the signal and `off` delete it. When bash ends during the signal, the player ends by itself after the sound.
- **An open input:** `powershell.exe` does not wait for it, so the wake-up sound cannot hold up `watch` in this way.
- **The end of the search for the project:** at the top of a drive and on a network share.
- **Skill, user guide, descriptions of the settings:** they agree with the code, apart from F3.

## Not checked

- No real sound was played, and the sleeping speaker was not tried again.
- macOS and Linux: only that both scripts are silent there, with the test that pretends another system.
- The slow tests were not run again.
- How Claude Code itself stops a script that watches. The tests stop it with a sign of their own.
- A save by the user in the same moment when `finish` writes. The specification accepts this risk.

## Recommended follow-ups

1. **Before the merge:** F1, because it touches the main job of the script. F4 fits into the same step.
2. **Small text changes:** F3 (skill), F5 (specification), and the comment of F2.
3. **Later or never:** F6, and a stricter marker for F2.

## The design as built

The way of one round with the setting `twice`. It is the same as in the specification; the notes show where a finding applies.

```plantuml
@startuml
!include ../style.puml
actor User
participant Claude
participant Script
database "Question file" as File
database "Temporary folder" as Temp
database "Settings" as Settings

Claude -> Script : written
Script -> Temp : text and marker
Claude -> Script : watch (in the background)
Script -> File : first look
Script -> Settings : sound?
note right of Settings : F1: if this fails,\nwatch can end with an error
Script -> User : wake-up sound, to its end
loop 12 looks, one each second
  Script -> File : look
end
Script -> Temp : delete the marker
note right of Temp : F2: in bash two scripts\ncan both succeed
Script -> User : signal
User -> File : Send
Script -> Claude : answered
Claude -> Script : take
Script -> Temp : text; no marker
Script -> File : first line: in progress
Claude -> Claude : works
alt no new round follows at once
  Claude -> Script : finish (in the background)
  Script -> File : first line: finished
  Script -> User : wake-up sound, 12 seconds, signal
else a new round follows (F5: not in the specification)
  Claude -> Script : written
end
@enduml
```

The life of the marker, which decides whether a round still gets its signal:

```plantuml
@startuml
!include ../style.puml
state "No marker: no sound" as None
state "Marker: the signal is still due" as Due

[*] --> None
None --> Due : written
Due --> None : watch gives the signal
Due --> None : watch with "off" (F4: no test)
Due --> None : take, answered or paused
Due --> Due : watch is stopped, or ends\nwith answered or replaced;\ntake says replaced
@enduml
```

## Re-review

On 2026-12-30, after the follow-ups 11 to 15 of `todo.md`. Reviewed: the uncommitted changes on top of `0d6b18c`, and the code that calls them.

**All six findings are resolved. Two new findings of low severity: F7, a side effect of the repair of F2, and F8, a missing test.**

| Check | Result |
| --- | --- |
| `npm run lint` | no problem |
| `npm --prefix test run typecheck` | no problem |
| `npm test` | 5761 passed, 672 skipped (the slow ones), 87 seconds |
| `npm run test:skill` | 580 passed |
| `npm run test:all` | not run, task 16 |

Single faults in a copy of the scripts, each with all of `npm run test:skill`:

| Fault | Result |
| --- | --- |
| bash: `play` ends when the settings cannot be read | red (5) |
| bash: `sounds_of` without `set +e` | green, but the scripts behave the same: bash switches `set -e` off inside `$(...)` by itself |
| PowerShell: the search for `sound` without `-ForSound` | red (6) |
| PowerShell: the search for the file without `-ForSound` | red (6) |
| bash: `written` keeps the folder `-given` | red (1) |
| bash: `rm -f` alone decides about the signal | red (1) |
| both: `off` keeps the marker | red (1) |
| both: `settings` hides a held file | **green**, see F8 |

**Bug class:** F1 and F4 have their examples. For the race of F2, `todo.md` gives a reason for having no test, and it holds: the race needs a few milliseconds. F6 is a test helper, and the slow tests use it. F3 and F5 are texts.

**Checked and found fine:**

- An empty settings file, one with a single sign and one with a byte order mark: both scripts read them as before.
- Left-overs in bash: after the signal one empty folder `-given` stays for each question file, until the next `written`. `take` and `off` leave it, and it does no harm without a marker. A folder left by a script that was ended between its two steps is cleared by the next `written`.
- The scripts differ in how one of them wins the signal, but the user hears the same, apart from F7.

**Not checked:**

- The click in the Explorer in a real VS Code, and the slow tests.
- Real sounds, macOS and Linux.
- PowerShell 7: the tests and my trials used Windows PowerShell 5.1.
- A `written` in the same few milliseconds in which an older `watch` takes the marker.

### Second round, after the follow-ups 17 and 18

On 2026-12-30. Reviewed: the uncommitted changes on top of `abb3e0b`.

**F7 and F8 are resolved. One new finding of low severity: F9.**

| Check | Result |
| --- | --- |
| `npm run lint` | no problem |
| `npm --prefix test run typecheck` | no problem |
| `npm run test:skill` | 610 passed |
| `npm run test:all` | not run again. `todo.md`, task 16, says 7050 passed |

- **The two scripts still differ with a held marker** (by reading, and as the table in F7 shows): bash gives the signal in the first `watch`. PowerShell gives it only when `watch` starts again for the same round, and with `twice` the first `watch` plays the wake-up sound alone. The line in `spec.md` section 4 ("the round still gets one signal in all") holds in PowerShell only with such a restart. The new example accepts this.
- **A marker that stays behind next to `-given`** (bash): a later `watch` gives no sound, `take` deletes the marker, and the next `written` removes the folder.
- **`off` with a held marker:** the marker stays without `-given`, so a later `watch` after a change of the setting can give a late signal. It needs both rare events.

**Not checked:** the new examples against the old scripts (the main session did that), real sounds, PowerShell 7, the slow tests.

## Second review: summary and verdict

On 2026-12-30, by a fresh reviewer, on commit `ad04a66`. The design has changed since the first review: the Graspmark extension gives the sound for new questions, and the scripts keep only `finish` and `handoff`. Reviewed: `7cb2b02..HEAD` line by line, and the whole feature against `spec.md` and the decisions in `todo.md`.

**Verdict: the code does what the specification and the decisions say. Five findings, all of low severity.** Two are missing tests for code that is correct today (F21, F22), two are small faults with rare input (F23, F24), and one is about texts (F25).

| Check | Result |
| --- | --- |
| `npm run lint` | no problem |
| `npm --prefix test run typecheck` | no problem |
| `npm test` | 5935 passed, 678 skipped (the slow ones), 0 known failures, 85 seconds |
| `npm run test:skill` | 517 passed, 70 seconds |
| `npm run test:all` | not run by this review. `todo.md`, task 25, says 7137 passed, 0 known failures. A run before it had 7 red clipboard examples |

**Guided manual check:** it ran twice, see `manual-check.md`. The second check is the one for this design, on commit `12a1d2a`, with the package `0.2.22` in the test copy of VS Code. All three steps passed: the signal for a new round with a sleeping speaker, no signal after an answer during the delay, and the signal after the start of VS Code. No source file has changed since that commit. The file does not say whether Git ignored the question file in step 3, see F21.

## Second review: spec compliance checklist

| Point of `spec.md` | Result |
| --- | --- |
| The extension starts with VS Code, and no file has to be open | yes |
| Only names that end with `-dialogue.md` or `-dialogue-<number>.md`, not in `node_modules` | yes, apart from capital letters at the start (F23) |
| The watcher begins first, then the search without any excludes | yes |
| The text stays the same for one second; a held file is tried again each second | yes |
| Steps 1 to 5 for a round, and "to give the signal" | yes |
| A changed heading rings; the same heading does not | yes |
| `off` puts the round into the memory | yes |
| The memory: one empty file for each question file, two hashes, made so that only one window succeeds | yes |
| Older rounds are deleted, so a heading may come back | yes |
| The memory cannot be written: the signal comes anyway | yes |
| `once`, `twice`, `off`, a wrong value; the folder of the question file counts | yes |
| The own file only as an absolute `.wav` path on a drive, else the usual sound | yes, apart from F24 |
| PowerShell with its full path, without a window; the path of the sound in a variable | yes |
| Silence on other systems and in a remote window | yes |
| Restricted Mode: the extension does not start | yes, by reading: `package.json` declares no support for untrusted folders |
| `written`, `watch` and `take` leave no marker and give no sound | yes, in both scripts |
| `finish` and `handoff` as before | yes |
| The decisions of part F in `todo.md` | yes. The limit of 60 seconds is not in `spec.md` (F25) |
| Nothing is left of the first design | yes: no marker, no `-given`, no sound in the background, no rule `QuestionFile.SoundForQuestions`, in scripts, texts and tests |
| The tests are silent | yes: every test copy of VS Code gets `off`, and the fast tests use a false player |

## Findings of the second review

### F21 (low, fixed): no test notices when some steps of the bell are missing

`src/questionBell.ts`. Each row is one fault in the source, tried with `Sound.steps.ts` and `questionBell.test.ts`. All stayed green (172 passed).

| Fault | What the user would notice |
| --- | --- |
| Line 164: a ticked done box at the last look is ignored | The user answers in the last second before the signal, and it still comes. The report of the watcher needs one second, so only this line helps |
| Line 162: another round at the last look is dropped, but not started | A new round in the last second before the signal depends on the report of the watcher alone |
| Line 93: a file that is held at the first look is given up | No sound for a round if a program holds the file for a moment after writing |
| Line 155: no second look when the done box is missing at the moment of the signal | A program empties the file for a moment, and the user hears both sounds again |
| Line 120: a round that is answered at the start does not go into the memory | The user empties the done box to pause, and it rings |
| The loop in `questionMemory.ts:43-45`: older rounds are not deleted | A heading that comes back stays silent |
| Line 47: spaces behind the heading count | A space at the end of the heading rings again |

The code is correct: in a probe with a false clock all of these cases, apart from the last row, gave the result that the specification asks for. The last row I only read.

One more gap, by reading: no slow example starts VS Code while a question file waits that Git ignores. The waiting file of the example is only hidden by `files.exclude`. The skill keeps its question files out of Git, so this is the usual case. In the bundle of VS Code 1.151.1, `findFiles` with `null` as the second argument switches the ignore files off, so it works today.

### F22 (low, fixed): no test guards the promises about privacy and safety

Three faults that also stayed green:

- **`src/questionMemory.ts:10`:** the name of the memory file holds the path and the heading as text instead of two hashes. `spec.md` says "no text of a document is stored".
- **`src/questionSound.ts:49`:** PowerShell is started by its name only. `spec.md` says that it is named by its full path, "so that no program in a project can take its place".
- **`src/questionSound.ts:64`:** the limit of 60 seconds is missing (decision in `todo.md`).

The first two need one short check each: the names in the folder of the memory match `^[0-9a-f]{32}-[0-9a-f]{32}$`, and the program that `playSound` gives to `run` is the full path.

### F23 (low, fixed): a question file with capital letters rings while VS Code runs, but not at its start

- **Input:** `Shop-Dialogue.md` with a new round, written while VS Code is closed.
- **Expected:** the sound at the start. `spec.md` says that the same check of the path serves the watcher and the search. `isQuestionFile` (`src/questionBell.ts:36`) accepts any letter case.
- **Actual:** no sound. The search (`src/vsCodeQuestions.ts:58`) uses the pattern `**/*-dialogue*.md`, and VS Code gives it to its search program with `--case-sensitive`. The watcher (line 54) ignores the letter case on Windows, so the same file rings while VS Code runs.
- **Proof:** the search program of VS Code 1.151.1, with the arguments that VS Code builds, listed `Shop-dialogue-2.md` but not `Shop-Dialogue.md`. The two rules of VS Code I read in its bundle. I did not start VS Code.
- **Idea:** a pattern without letters that matter, such as `**/*-[dD][iI][aA][lL][oO][gG][uU][eE]*.md`, or the decision that only small letters count, without the `i` in `isQuestionFile`.

### F24 (low, fixed): when PowerShell cannot even be started, the bell gets stuck with this round

**Re-review, 2026-12-30: resolved after the second repair.** The first repair freed the bell only, the second one also plays the usual sound. See "Re-review of the second review".

- **Where:** `src/questionSound.ts:63-67`. The comment in line 20 says that `run` never fails. Some errors of `spawn` are thrown at once and do not arrive at `on('error')`, so the promise fails.
- **Input:** a sound file whose path holds the sign `\u0000`, for example `"C:\\a\u0000.wav"`. The check of the path accepts it.
- **Expected:** the usual sound.
- **Actual:** silence. With `twice`, the error of the wake-up sound ends `ring` before `job` is cleared (`src/questionBell.ts:138`). Every later report of the same round then counts as "already worked on", so this window never gives the signal. `report` in `vsCodeQuestions.ts` hides the error.
- **Proof:** `run` with such a variable and a program that does not exist fails with `ERR_INVALID_ARG_VALUE`. A bell whose player fails was asked twice for the same round: one try to play, nothing in the memory.
- **How rare:** very. I know no other input of a user that leads here. If Windows itself forbids PowerShell, there is no sound in any case.
- **Idea:** `spawn` inside a `try` that resolves, so that `run` keeps its promise.

### F25 (low, fixed): some texts do not have the last state

- **The limit of 60 seconds** is only in `todo.md`. `spec.md` (section 3, "Playing") does not have it, and `docs/user-guide.md` and the settings `soundFile` and `wakeSoundFile` do not tell the user that a longer file is cut off. The scripts have no such limit, so the same file is played to its end for finished work, but not for a question.
- **`spec.md:105`** says "Three parts" and does not name `questionMemory.ts`. Section 2 lists it.
- **`spec.md:55`** says that `NOTES.md` gets "the three new files". There are four.
- **The rule text of `Sound.NewQuestions`** in section 5 begins with "When a new round". The feature file says it in other words, because the test library reads "When" as a step (`todo.md`, task 20).

## Second review: do the new tests turn red?

One fault at a time in the source, then the tests of the rules `Sound.*` and `questionBell.test.ts`. Every file was restored, and `git status` was clean afterwards.

| Fault | Result |
| --- | --- |
| Task 20, F10: a ticked box always goes into the memory | red (1) |
| Task 20, F11: a report starts the round again | red (2) |
| Task 20, F12: a held file drops the round at the signal | red (2) |
| Task 20, F15: no memory of its own | red (1) |
| No second in which the text stays the same | red (1) |
| `off` does not go into the memory | red (1) |
| Every window gives the signal | red (2) |
| A memory that cannot be written silences the round | red (1) |
| A file in the place of the memory folder counts as "there" | red (1) |
| The letters of the path count in the memory | red (1) |
| A delay of 5 seconds | red (2) |
| Task 19: no usual sound after a broken file | red (2) |
| A remote window plays | red (1) |
| Ten faults of F21 and F22 | **green** |
| A byte order mark is kept | green. No harm: the heading is found in a later line. It matters only when the heading is the first line |
| `stop` does nothing | green. The program of the window ends then anyway |

Only read, not tried: the path inside the command (task 19), the slow examples and the scopes (task 21), and the old scripts against "`watch` starts no player" (task 22).

**Bug class** of the fault found in task 20 (`EEXIST`): the example "The memory cannot be written" turns red without the repair.

## Second review: checked and found fine

Orders of events, tried with the real `questionBell.ts` and `questionMemory.ts`, a false clock and a false player:

| What happened | Heard |
| --- | --- |
| The round A, then B, then A again | three signals, one file in the memory |
| A tick 0.4 seconds before the signal | wake-up sound only |
| Another round 0.4 seconds before the signal | both sounds for the new round, no signal for the old one |
| The file is empty for half a second at the signal | one signal, one second later |
| The file is held for 5 seconds at the first look | both sounds afterwards |
| A new heading with the old tick during the delay, emptied 3 seconds later | nothing more for the old round, both sounds for the new one |
| Ticked and emptied during a long wake-up sound | wake-up sound only |

Not findings, but good to know:

- **Two windows with different settings for the same file** (for example one opened through a `.code-workspace` file): the faster one decides. With `off` in one window, the other stays silent. With `once` in one, the other leaves out the wake-up sound. This follows from "one signal" and "`off` goes into the memory".
- **A heading that the user types while VS Code saves by itself** can ring more than once, once for each state that stays for a second. The decision says that a changed heading rings.
- **A file that stays unreadable** is read once a second until the window closes, as `spec.md` says.
- **PowerShell 7:** Windows PowerShell also finds `New-Object` when it inherits the module folders of PowerShell 7.

## Second review: recommended follow-ups

1. F21 and F22: about seven rows and two short checks in the existing tests. The steps for them exist already in `Sound.steps.ts`.
2. F24: one `try` around `spawn`, together with F22.
3. F23: decide whether capital letters count, then change one line.
4. F25: `spec.md`, and one sentence about 60 seconds in the user guide.

If follow-up 2 or 3 changes `src/`, the slow tests have to run once more before the PR is marked ready.

## Second review: the design as built

One round with `twice`. It is the same as in the specification; the notes show where a finding applies.

```plantuml
@startuml
!include ../style.puml
actor User
participant "Claude or another AI" as AI
database "Question file" as File
participant "Bell of the extension" as Bell
database "Memory" as Memory
participant PowerShell

AI -> File : new round
File -> Bell : watcher, or search at the start
note right of Bell : F23: the search at the start\nmisses capital letters
loop until the text stays the same for a second
  Bell -> File : read
end
Bell -> Memory : is the round there?
Bell -> PowerShell : wake-up sound, to its end
note right of PowerShell : F24: an error here\nstops this round
Bell -> Bell : wait 12 seconds
Bell -> File : read once more
note right of File : F21: no test for a tick or\na new round in the last second
alt still waiting
  Bell -> Memory : add the round
  Bell -> PowerShell : signal, if no other window\nhas added it
else answered
  Bell -> Memory : add the round
end
User -> File : Send
note right of File : the script "watch" tells Claude,\nwithout a sound
@enduml
```

The states of a round in one window:

```plantuml
@startuml
!include ../style.puml
state "Unknown" as Unknown
state "In work: sounds are due" as Work
state "Finished: silent, also after a pause" as Done

[*] --> Unknown
Unknown --> Work : waits, "once" or "twice"
Unknown --> Done : in the memory, or "off",\nor ticked at the start (F21: no test)
Unknown --> Unknown : ticked, but not at the start
Work --> Done : signal given,\nor another window was faster
Work --> Done : ticked before the signal
Work --> Unknown : another round, file gone,\nor no done box twice
Done --> Unknown : another round has finished
@enduml
```

## Second review: not checked

- Real sounds, and the extension in a real VS Code: no VS Code was started. For this the review relies on `manual-check.md` and on the slow tests of the author.
- The slow tests (`npm run test:all`) and their two examples for the bell.
- macOS, Linux, WSL and SSH.
- A question file that VS Code reaches over two paths, for example through a link to a folder. By reading, each path has a bell and a memory file of its own, so both would ring.
- The time that the search at the start takes in a very large project.

## Re-review of the second review

On 2026-12-30, after the follow-ups 27 to 30 of `todo.md`. Reviewed: the uncommitted changes on top of `b8d6aa8`, and the code that calls them.

**F21, F22, F23 and F25 are resolved. F24 was only half resolved by its first repair; the second repair resolves it (see below). No new findings.**

**F24, second repair:** `OWN_FILE` now refuses a zero sign and line ends, so the path counts as empty and the usual sound plays. The new example row of `Sound.Chosen` covers the zero sign; `npm test -- -t Sound.Chosen`: 57 passed, 0 known failures. The author reports `npm run test:all` with 7166 passed, 0 known failures, and the new row red before the repair. The next paragraphs describe the state after the first repair.

| Check | Result |
| --- | --- |
| `npm run lint` | no problem |
| `npm --prefix test run typecheck` | no problem |
| `npm test` | 5960 passed, 678 skipped (the slow ones), 0 known failures, 85 seconds |
| `npm run test:all` | not run by this review. The author reports 7162 passed, 0 known failures, on these changes |

**F24, what is left:**

- **Input:** as in the finding, a sound file whose path holds the sign `\u0000`, with `twice`.
- **Expected:** the usual sound, as the finding and the rule `Sound.Chosen` say ("If a file cannot be used, the usual sound is played").
- **Actual:** silence, for every round. `run` now ends without an error, but the program was never started, so the part of the command that takes the usual sound never runs. The round then goes into the memory as if the signal had been given.
- **Proof:** a probe with the real `playSound` and `QuestionBell`. With this path no program could be started, neither for the wake-up sound nor for the signal, and the round was in the memory. With a normal path both could be started.
- **Idea:** `OWN_FILE` in `src/questionSound.ts` does not accept this sign. Then the path counts as empty, and the usual sound is played. One more row in the examples of `Sound.Chosen` shows it. The `try` stays useful.
- **How rare:** very, as the finding says. `backlog` or `rejected` is also a reasonable choice.

Single faults in the source, each with `Sound.steps.ts` and `questionBell.test.ts` (197 passed without a fault). Every file was restored, and the diff was the same afterwards.

| Fault | Result |
| --- | --- |
| The seven faults of F21, one at a time | red (1 each) |
| F22: the name of the memory file holds text | red (1) |
| F22: PowerShell by its name only | red (1) |
| F22: `spawn` without a time limit | red (1) |
| F22: the usual limit is 0 (none) instead of 60 seconds | **green** |
| F24: the error of `spawn` is thrown on | red (1) |

The green one is no finding: the test gives its own short limit, so it shows that a limit works, but not that VS Code gets 60 seconds.

**F23:** tried with the search program of VS Code 1.151.1 and the arguments that I read in its bundle, without VS Code. The new pattern lists `Old-Dialogue.md` in a folder that Git ignores, `Shop-Dialogue.md` and `SHOP-DIALOGUE-2.MD`, but not `Dialogue.md`. The old pattern lists only the names in small letters. With the ignore files switched on, the file in the ignored folder is missing. So the slow example also guards the gap about Git at the end of F21.

**F25:** all four texts are right. The rule text in `spec.md` is the same as in the feature file.

**Bug class:** F23 has its slow example, which the author saw red with the old pattern. F24 has a test for the part that is repaired.

**A mistake of this review:** one test command had no project filter. It also matched the project `rules-rest`, whose setup builds the package and starts the test copies of VS Code. This was not allowed here. It ran once on the unchanged sources, and its 392 tests passed. No process of the test copies was left, and only build output that Git ignores was written.

**Not checked:** real sounds, the slow example with the old pattern, the watcher with the new pattern beyond the slow tests, macOS and Linux.
