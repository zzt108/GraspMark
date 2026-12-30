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

### F9 (low, backlog): `take` ends with an error when the marker cannot be deleted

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
