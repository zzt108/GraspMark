# Specification: a sound when a question waits

## 1. Context & Goal

Today Claude plays the sounds for a waiting question itself, because a rule in the user's own `CLAUDE.md` says so. It can forget them, and other users get no sound at all. See the [request and the facts](<001 A sound when a question waits.md>).

The two scripts of the `graspmark` skill (`question-file.sh`, `question-file.ps1`) take this over. They run for every round of questions, also when VS Code is closed.

Decided by the user on 2026-12-29:

- The scripts give the sound, not the extension.
- A new round of questions gives the sound once. Reading the answers and a pause give none. If the user answers before the second sound, it is left out.
- The sound also comes when Claude has finished the work after a "Send" and writes its last first line. It does not come for "answered, in progress" directly after "Send". Decided on 2026-12-30: it does not come either when a new round of questions follows at once, because that round has its own sound.
- The sound of a handoff (the work goes on in a new session) comes into the scripts too, with a command of its own.
- The setting `graspmark.questions.sound` has the values `once`, `twice` and `off`. The default is `once`.
- The user can replace each of the four sounds by a file of their own. Only `.wav` files.
- Files only from a drive of the computer, not from a network address.
- The end of the work gives the same sound as a question.
- There is always a delay after the wake-up sound: the 12 seconds begin at its end.
- `finish` writes the first line although a save by the user in the same moment can get lost: the risk is accepted.
- Sounds on Windows only. macOS and Linux go into the backlog.
- Rules and examples are written (Example Mapping).

Not part of this work: sounds on macOS and Linux, `.mp3` files, a volume setting, a reminder when the user does not answer, noticing a handoff file without Claude.

Words used here:

- **Signal:** the sound that says "look here". **Wake-up sound:** the short one before it, for a Bluetooth speaker that sleeps.
- **First line:** the first line of the question file. It says whose turn it is.

## 2. Affected Files

| File | Change |
| --- | --- |
| `claude-plugin/skills/graspmark/scripts/question-file.sh` | the sound in `watch`, the commands `finish` and `handoff`, the new settings |
| `claude-plugin/skills/graspmark/scripts/question-file.ps1` | the same |
| `claude-plugin/skills/graspmark/SKILL.md` | the setting `sound`, when to use `finish` and `handoff`, what to do when `finish` says `paused` or `replaced`, no other sound in addition. "Do not write into the file until the next round" gets `finish` as its exception |
| `package.json` | five settings, and a new `order` for the two of the view |
| `docs/user-guide.md` | the settings, who can set them, what the sounds mean, sounds on Windows only |
| `test/features/QuestionFile.feature` and its steps | the rules of section 5 |
| `test/features/View.feature`, if needed `test/window/realVsCode.ts` | the list of the settings screen, which may have to scroll now |
| `test/support/questionScripts.ts` | a false player in every start of a script; a `watch` that can be stopped and started again |
| `test/support/questionScripts.test.ts`, `plugin.test.ts` | the new settings and commands |
| `.doc/plans-issues.md`, `.doc/rules-overview.md` | the finished entry, macOS and Linux as a new one, the generated overview |

Outside the repository, only after a separate yes when the feature is closed: `twice` in the user's settings of VS Code, and the two sound rules in the user-level `CLAUDE.md`. The rule for questions goes away. The one for a handoff names the script instead of the long command.

## 3. Architecture & Data Flow

### Settings

| Setting | Values | Default | Who can set it |
| --- | --- | --- | --- |
| `graspmark.questions.sound` | `once`, `twice`, `off` | `once` | user and project |
| `graspmark.questions.soundFile` | path | `Ring01.wav` | user only |
| `graspmark.questions.wakeSoundFile` | path | `chimes.wav` | user only |
| `graspmark.questions.handoffSoundFile` | path | `Alarm01.wav` | user only |
| `graspmark.questions.handoffWakeSoundFile` | path | `chord.wav` | user only |

- The default files lie in `%SystemRoot%\Media`. In `package.json` the default of the four paths is an empty text, and the description names the file.
- `once` plays the signal. `twice` plays the wake-up sound to its end, waits about 12 seconds, and plays the signal.
- The four paths have the scope `application`, so VS Code offers them only in the user settings. The scripts do not read them from the project either.
- A path counts only when it is an absolute path on a drive (`C:\...` or `C:/...`) and ends with `.wav`, in any letter case.
- The command `settings` prints `sound` too, but not the four paths: Claude does not need them.

### Commands

| Command | What changes |
| --- | --- |
| `written <file>` | also leaves a marker "this round has not been signalled" beside the remembered text in the temporary folder |
| `watch <file> <heading>` | gives the sound when the marker is there |
| `take <file> <heading> <state line>` | also deletes the marker, except when it says `replaced`: then the marker belongs to the other round |
| `finish <file> <heading> <state line>` | new: writes the first line like `take`, then gives the sound of a question |
| `handoff <main folder>` | new: gives the sound of a handoff |

**`watch`** looks at the file first. If it ends at this look, there is no sound. Else, with the marker:

1. `once`: it gives the signal.
2. `twice`: it plays the wake-up sound to its end, then looks once a second, and gives the signal after 12 looks. While the wake-up sound plays, it does not look; an answer in this time is noticed right after it.
3. `off`: it only deletes the marker.
4. To give the signal means: take the marker, delete it, and play. Only one of several scripts can take it. If it is gone, another `watch` has given the signal, and nothing is played.
5. When it ends before the signal, the signal is left out. It does not delete the marker then: `take` does, and with `replaced` the marker belongs to the other round.

So the marker goes away only with the signal, with `off` or with `take`. If the watching is stopped and started again within the 12 seconds, the round still gets its signal.

**`finish`** uses the same careful writing as `take`: it starts over when somebody saves the file meanwhile, and changes only the first line. It differs in three points:

- It prints no answers.
- It does not remember the text. A correction that Claude has not read yet is still noticed by `watch`.
- With another round in the file it says `replaced` (code 3). If the done box is empty or missing, it looks again after a second, and says `paused` (code 4) when that is still so. Then it changes nothing and gives no sound. Claude does the same as after these words of `watch`.

With the default files `finish` and `handoff` last up to 20 seconds with `twice`, so the skill starts them in the background. `finish` writes the first line before the first sound.

### Finding the project

`watch` and `finish` know only the question file. They go up from its folder to the first folder that has `.vscode/settings.json` or `.git`, and read the project's settings there. They start from the full path and end where the parent is the same folder, also on a network share. If there is none, only the user's settings count. `handoff` gets the main folder.

### Playing

Both scripts use the player of Windows (`System.Media.SoundPlayer`). `question-file.ps1` uses it in its own process. `question-file.sh` starts `powershell.exe` for each sound, for the signal of `watch` in the background.

- The path goes to `powershell.exe` in an environment variable, never as part of the command, so no path can become a command.
- The started program gets no output of the script. Otherwise the harness would wait for the end of the sound before it notices `answered`.
- On another system than Windows nothing is played. All commands do the rest of their work.

Tried on 2026-12-29: a path with `ő` arrives correctly from bash. A missing file fails when it is loaded, a file that is no sound only when it is played.

## 4. Edge Cases & Risks

- **The sound cannot be played** (no sound device, broken file): a file of the user is replaced by the default sound of the same place. If that fails too, there is silence. The watching goes on, and no error is printed.
- **A settings file cannot be read** when a sound is due, for example because another program holds it: its settings do not count, and the scripts go on. The command `settings` still ends with an error then, so that Claude does not ask in the wrong folder.
- **The marker cannot be deleted,** because another program holds it: the watching goes on, and no round gets two signals. In bash the signal comes in time. In PowerShell it comes only when the watching starts again. With `off` there is none.
- **Two sessions ask at the same time:** each has its own file and its own marker, so both give a sound.
- **The user answers during the signal:** `watch` ends at once. The signal may play to its end or stop, both are fine.
- **A long file as wake-up sound:** the signal waits for its end, and `watch` notices an answer only after it. The description of the setting asks for a short one.
- **A question in the chat** gives no sound: no script runs.
- **A computer without the sounds of Windows** (`C:\Windows\Media` is empty): silence.
- **A project from a stranger** can choose `once`, `twice` or `off`, but no file.
- **Claude forgets `finish` or `handoff`:** silence, as today. The sound for new questions does not depend on this, because no answer can arrive without `watch`.
- **Both the old rule and the scripts** would play the sounds twice. The installed skill changes only after the merge, and the rule goes away at the same time.
- **The user saves in the moment when `finish` writes:** a save between its last look and its writing is lost, as with `take`. In a trial with `take`, 1 of 75 saves in this phase was lost in bash, none of 75 in PowerShell. Accepted by the user.
- **The tests must be silent.** The test support puts a false player into every start of a script. It refuses a missing file and a file that is no sound, as the real one does, and notes start and end of each sound in one list with the looks. Both scripts create the player with `New-Object`, and wait with `sleep` and `Start-Sleep`, so that the tests can replace them.

This change is risky in the sense of the workflow: `finish` writes into a file that the user may save at the same moment, and the sound depends on the order of events. So a spec review (Phase 1b) follows.

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Feature file |
| --- | --- | --- |
| `QuestionFile.SoundForQuestions` | New | `QuestionFile.feature` |
| `QuestionFile.FinishedTold` | New | `QuestionFile.feature` |
| `QuestionFile.SoundChosen` | New | `QuestionFile.feature` |
| `QuestionFile.SettingsRead` | Changed: its text, the setting `sound`, "the four defaults" | `QuestionFile.feature` |
| `View.SettingsButton` | Changed: five more settings on the settings screen (`@slow`) | `View.feature` |

No open questions. Every example runs with both scripts. "Signal" and "wake-up sound" are explained at the top of the feature file.

### Rule: QuestionFile.SoundForQuestions

```gherkin
Rule: QuestionFile.SoundForQuestions
    The user hears a sound once for each new round of questions, so that they do not have to look whether Claude waits
    for them. There is no sound if no new question waits. If the user answers before the signal, the signal is left out.
```

With the setting `twice`:

| What happened | Expected |
| --- | --- |
| new questions, the user does nothing | wake-up sound, then signal |
| new questions, the user answers after the wake-up sound | wake-up sound only |
| new questions, answered before the watching starts | no sound |
| new questions, the watching starts again after the signal | no second sound |
| new questions, the watching starts again before the signal | the signal still comes |
| the answers were read, the watching starts again | no sound |
| the user pauses, the watching starts again | no sound |
| the answers were read, then another round is written | wake-up sound, then signal |
| the old round is still watched while another round is written | that watching ends with `replaced`, and the new round still gets its sound |
| two scripts watch the same round | one signal |
| the round before had its signal, and the watching was stopped | wake-up sound, then signal for the new round too |
| `sound` is `off`, the user sets `once` later, and the watching starts again | no sound |
| another program holds the marker during the first watching, `sound` is `once` | one signal in all, after the watching has started again |
| the same, `sound` is `off` | no sound, and watching still ends with `answered` |

### Rule: QuestionFile.FinishedTold

```gherkin
Rule: QuestionFile.FinishedTold
    After the work for an answer is finished, Claude writes this into the first line of the question file, and the user
    hears the same sound as for a question. If the user has paused or the file holds another round, the file stays as it
    is and there is no sound.
```

| The question file | Expected |
| --- | --- |
| the answers were read | the new first line, everything else unchanged, sound |
| the user has changed an answer since then | the same, and watching still ends with `answered` |
| the user has emptied the done box | the script says `paused`, file unchanged, no sound |
| another round is in the file | the script says `replaced`, file unchanged, no sound |

### Rule: QuestionFile.SoundChosen

```gherkin
Rule: QuestionFile.SoundChosen
    The settings say whether the user hears one sound, two sounds or none, and which files are played. Only the user can
    name a file, so that a project from a stranger cannot choose what the computer opens. If a file cannot be used, the
    usual sound is played, so that no question is missed. If a settings file cannot be read, its settings do not count,
    and the scripts go on.
```

| `sound` | A question | A handoff |
| --- | --- | --- |
| `once` | `Ring01.wav` | `Alarm01.wav` |
| `twice` | `chimes.wav`, a delay after its end, `Ring01.wav` | `chord.wav`, a delay after its end, `Alarm01.wav` |
| `off` | none | none |
| not set, or a wrong value | `Ring01.wav` | `Alarm01.wav` |

| `soundFile`, with `once` | Played for a question |
| --- | --- |
| an existing file `csengő ő.wav`, set by the user | that file |
| the same, set by the project | `Ring01.wav` |
| a file that does not exist | `Ring01.wav` |
| a file that is no sound | `Ring01.wav` |
| `ring.mp3` | `Ring01.wav` |
| `sounds/ring.wav` (not absolute) | `Ring01.wav` |
| `//server/ring.wav` | `Ring01.wav` |

While another program holds a settings file:

| `sound` of the user | `sound` of the project | The held file | Expected |
| --- | --- | --- | --- |
| `twice` | not set | of the user | `Ring01.wav` |
| `off` | `twice` | of the user | wake-up sound, then signal |
| `twice` | `off` | of the project | wake-up sound, then signal |

After each of them, watching still ends with `answered`. `finish` still writes the first line and gives a sound.

One more example sets all four paths and checks that each file is played in its own place.

### Rule: QuestionFile.SettingsRead (changed)

```gherkin
Rule: QuestionFile.SettingsRead
    The settings of VS Code say when Claude asks in a file, in which folder, with which diagrams and with how many
    sounds: the value of the project holds, else the value of the user, else the default. A wrong value in the project
    counts as the default, so that a project from a stranger cannot name a folder outside the project or hide a command
    in the name.
```

Two new rows: `sound`, user `twice`, project `off` → `(project): off`; user `twice`, project `loud` → `(default): once`.

While another program holds the settings file of the user or of the project, the scripts end with an error and print no setting.

### Other checks

- `questionScripts.test.ts`: the errors of `finish` and `handoff` (missing heading, first line or folder); a save by the user between the two looks of `finish` is kept; a file that is empty for a moment is no pause for `finish`; the settings of the project are found from a question file in `.doc/`.
- `questionScripts.test.ts`: `question-file.sh` ends at once when the answer comes while a sound still plays. This guards the output that must not stay open.
- `plugin.test.ts`: the guide explains all settings, the skill those that `settings` prints. The skill shows no path such as `C:\...`, because a test forbids it there.
- Commands: `npm run test:skill` and `npm test`. The slow tests run before the PR is ready for review.

### Guided manual check

It proves what no test can show: that the sounds can be heard, also on the user's Bluetooth speaker. Test data: a generated question file in a temporary folder with settings of its own. Claude starts the scripts of the branch, the user listens. Each script once.

1. `twice`, speaker asleep: the signal can be heard.
2. `twice`, the answer before the signal: no signal.
3. `once`, with a file of the user.
4. `finish` and `handoff`: they sound different.

## 6. Diagrams

From new questions to the end of the work, with the setting `twice`:

```plantuml
@startuml
!include ../style.puml
actor User
participant Claude
participant Script
database "Question file" as File

Claude -> File : new questions
Claude -> Script : written
Script -> Script : leave the marker
Claude -> Script : watch (in the background)
Script -> User : wake-up sound, to its end
loop once a second
  Script -> File : look
end
alt no answer for 12 seconds
  Script -> Script : delete the marker
  Script -> User : signal
end
User -> File : Send
Script -> Claude : answered
Claude -> Script : take
Script -> File : first line: in progress
note right of Script : no sound
Claude -> Claude : works
Claude -> Script : finish (in the background)
Script -> File : first line: done
Script -> User : wake-up sound, 12 seconds, signal
@enduml
```

How a sound is chosen:

```plantuml
@startuml
!include ../style.puml
start
if (Windows?) then (no)
  :Silence;
  stop
endif
if (Setting "sound") then (off)
  :Silence;
  stop
else (once or twice)
endif
if (The user has named a usable .wav file?) then (yes)
  :Play it;
  if (Played?) then (yes)
    stop
  else (no)
  endif
else (no)
endif
:Play the default sound;
stop
@enduml
```
