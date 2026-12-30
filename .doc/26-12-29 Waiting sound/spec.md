# Specification: a sound when a question waits

## 1. Context & Goal

Until now Claude plays the sounds for a waiting question itself, because a rule in the user's own `CLAUDE.md` says so. It can forget them, and other users get no sound at all. See the [request and the facts](<001 A sound when a question waits.md>).

**The goal:** the sound for new questions comes from a program that runs without Claude. Claude, or another AI, only writes the question file. The Graspmark extension notices the new round on the disk and gives the sound.

The first version of this specification gave this job to the scripts of the `graspmark` skill. That did not reach the goal, because a script runs only when Claude starts it. The code of that version is on this branch and is changed by this one.

Decided by the user on 2026-12-30:

- The extension gives the sound for new questions, not the scripts. The question file does not have to be open. VS Code has to run with the project.
- It watches only question files: those whose name ends with `-dialogue.md`, `-dialogue-2.md`, `-dialogue-3.md` and so on.
- When VS Code starts and a round waits that had no sound yet, it gives the sound then.
- A changed heading of a waiting round gives a sound, also when the user changed it.
- Without the extension, the skill gives no sound for new questions.
- Claude still names the question file in the chat, with a link. The user opens it from there, and it stays open.
- The sounds of `finish` and `handoff` stay in the scripts. A hook of Claude Code for them is in the backlog.

Still valid from 2026-12-29 and 2026-12-30:

- A new round of questions gives the sound once. Reading the answers and a pause give none. If the user answers before the signal, it is left out.
- The sound also comes when Claude has finished the work after a "Send" and runs `finish`. It does not come for "answered, in progress" directly after "Send", nor when a new round of questions follows at once, because that round has its own sound.
- The sound of a handoff (the work goes on in a new session) has a command of its own.
- The setting `graspmark.questions.sound` has the values `once`, `twice` and `off`. The default is `once`.
- The user can replace each of the four sounds by a file of their own. Only `.wav` files, only from a drive of the computer.
- The end of the work gives the same sound as a question.
- There is always a delay after the wake-up sound: the 12 seconds begin at its end.
- `finish` writes the first line although a save by the user in the same moment can get lost: the risk is accepted.
- Sounds on Windows only. macOS and Linux go into the backlog.
- Rules and examples are written (Example Mapping).

Not part of this work: sounds on macOS and Linux, `.mp3` files, a volume setting, a reminder when the user does not answer, a sound for new questions while VS Code is closed, a hook of Claude Code.

Words used here:

- **Signal:** the sound that says "look here". **Wake-up sound:** the short one before it, for a Bluetooth speaker that sleeps.
- **First line:** the first line of the question file. It says whose turn it is.
- **Round:** the questions under one heading. The heading is the first line that begins with `# `. Spaces at its end do not count. Another heading means another round. For the extension the heading may also be the first line of the file, because another AI may write no line about whose turn it is. The scripts skip the first line, as before.

## 2. Affected Files

| File | Change |
| --- | --- |
| `src/questionBell.ts` | new: decides when a round gets its sound. Knows no VS Code |
| `src/questionSound.ts` | new: chooses the files and plays them. Knows no VS Code |
| `src/questionMemory.ts` | new: the memory of the bells on the disk. Knows no VS Code |
| `src/vsCodeQuestions.ts` | new: the question files, the settings and the memory, through VS Code |
| `src/extension.ts` | starts and stops the bell |
| `package.json` | the extension starts with VS Code (`onStartupFinished`); the setting `sound` gets the scope `resource` and a new text; the text of `askInFile` no longer says that all settings do nothing without the skill |
| `claude-plugin/skills/graspmark/scripts/question-file.sh`, `question-file.ps1` | `watch` gives no sound any more; the marker goes away from `written`, `watch` and `take` |
| `claude-plugin/skills/graspmark/SKILL.md` | who gives which sound |
| `docs/user-guide.md` | the same, and that VS Code has to run; the sound for new questions moves to "Question files and the Send button", because it needs no skill; which settings only the extension finds; where there is no sound |
| `NOTES.md` | the three new files |
| `test/probe/index.ts` | the comment on when the extension starts |
| `test/features/Sound.feature` and its steps | new: the rules of section 5 |
| `test/features/QuestionFile.feature` and its steps | without the sound for new questions |
| `test/support/questionScripts.ts`, `questionScripts.test.ts` | without the helpers and tests of the marker |
| `test/support/portableVsCode.ts` | the test copies of VS Code are silent |
| `test/window/realVsCode.ts`, `observations.ts` | what the slow examples need |
| `.doc/plans-issues.md`, `.doc/rules-overview.md`, `CLAUDE.md` | the finding F9 goes away with the marker, and the entry for macOS and Linux names the extension too; the overview; the new files in the layout |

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
- The extension reads the settings through VS Code, for the folder that holds the question file. A value of `sound` that does not exist counts as `once`.
- The command `settings` prints `sound` too, but not the four paths: Claude does not need them.

### The bell in the extension

`onStartupFinished` starts the extension in every window, shortly after VS Code is ready. Until now it starts only with the first formatted view.

**Which files.** A watcher of VS Code reports each question file of the opened folders that was created or changed, also one that Git ignores. The watcher begins first. Then the bell looks for the question files that already exist, without any excludes of VS Code. The same check of the path serves both: the name has to fit, and the file does not lie in `node_modules`.

**One bell for each file.** It knows the round it works on and the last round it has finished. While it works on a round, a report of the same round starts nothing new. If the round changes, the bell drops the old one and begins with the new one, once.

**What it does with a file.** After a report it waits until the text stays the same for one second, because a program can write a file in several steps. A file that is there but cannot be read is tried again each second. Line ends of Windows count as `\n`. Then:

1. No heading or no done box: nothing.
2. The round is already in the memory, or the bell has finished it: nothing. So a pause, a changed answer and a new first line give no sound.
3. The done box is ticked: the round goes into the memory, without a sound, but only at the start of VS Code or when the bell already works on this round. Else nothing: an AI that writes the file in several steps can leave the old tick until the end.
4. `off`: the round goes into the memory, without a sound. A later change of the setting does not ring for an old round.
5. `once`: it gives the signal. `twice`: it plays the wake-up sound to its end, waits 12 seconds, and gives the signal.

**To give the signal** means: read the file once more, put the round into the memory, and play. If the done box is ticked by then, only the memory changes. If the file has another round or is gone, the old round is dropped, and the new one starts at step 1. If the file cannot be read, the bell tries again each second. If it has no heading or no done box, the bell looks again after a second; if that is still so, the round is dropped and does not go into the memory.

**The memory** is a folder of the extension's own storage. It has one empty file for the last round of each question file. Its name is made of two hashes, one of the path in small letters and one of the heading, so no text of a document is stored. The file is created so that it fails if it exists. Therefore only one of several windows gives the signal. Files of older rounds of the same question file are deleted then, so a heading may come back later.

**Three parts.** `questionBell.ts` gets the reading, the memory, the clock and the player from outside, so the fast tests can check every order of events without VS Code and without waiting. `questionSound.ts` does the playing. Only `vsCodeQuestions.ts` knows VS Code.

### The commands of the scripts

| Command | What changes |
| --- | --- |
| `finish <file> <heading> <state line>` | new: writes the first line like `take`, then gives the sound of a question |
| `handoff <main folder>` | new: gives the sound of a handoff |

`written`, `watch` and `take` work as before this feature. They leave no marker and give no sound.

**`finish`** uses the same careful writing as `take`: it starts over when somebody saves the file meanwhile, and changes only the first line. It differs in three points:

- It prints no answers.
- It does not remember the text. A correction that Claude has not read yet is still noticed by `watch`.
- With another round in the file it says `replaced` (code 3). If the done box is empty or missing, it looks again after a second, and says `paused` (code 4) when that is still so. Then it changes nothing and gives no sound. Claude does the same as after these words of `watch`.

With the default files `finish` and `handoff` last up to 20 seconds with `twice`, so the skill starts them in the background. `finish` writes the first line before the first sound.

### Finding the project

`finish` knows only the question file. It goes up from its folder to the first folder that has `.vscode/settings.json` or `.git`, and reads the project's settings there. It starts from the full path and ends where the parent is the same folder, also on a network share. If there is none, only the user's settings count. `handoff` gets the main folder.

### Playing

The extension and both scripts use the player of Windows (`System.Media.SoundPlayer`). `question-file.ps1` uses it in its own process. `question-file.sh` and the extension start PowerShell for each sound.

- The path of the sound goes to PowerShell in an environment variable, never as part of the command, so no path can become a command. PowerShell gets the user's file and the default file together, and plays the second one when the first fails. So nobody has to tell the extension about it.
- The extension starts PowerShell without a window (`windowsHide`).
- The extension names PowerShell by its full path in the folder of Windows, so that no program in a project can take its place.
- On another system than Windows nothing is played. All commands do the rest of their work.
- The extension plays nothing when VS Code works on another computer (remote), because the sound would come from there.

Tried on 2026-12-29: a path with `ő` arrives correctly from bash. A missing file fails when it is loaded, a file that is no sound only when it is played.

## 4. Edge Cases & Risks

- **VS Code is closed, or has another project open:** no sound. The round gets it when the project is opened, if it still waits.
- **VS Code shows only a linked worktree:** the question file lies in the main working tree, outside of the opened folder. No sound.
- **Restricted Mode:** VS Code does not start the extension in a folder that the user does not trust. No sound.
- **The skill without the extension:** no sound for new questions.
- **The window is closed or loaded again before the signal:** the round is not in the memory yet, so it gets its sound after the next start.
- **Two windows show the same question file:** one signal. With `twice` both can play the wake-up sound.
- **Two sessions ask at the same time:** each has its own file, so both give a sound.
- **The user changes the heading of a waiting round:** it counts as a new round and gives a sound.
- **The next round has the same heading:** no sound. The skill already forbids this, because the scripts could not tell the rounds apart either.
- **The user turns off the watching of files** for this folder (`files.watcherExclude`): sound only at the start.
- **The memory cannot be written:** the signal comes, but it can come again after the next start, and once in each window. Better twice than never.
- **The first start after the update:** each old question file that still waits gives one sound when its project is opened.
- **A folder is added to an open workspace:** a round that already waits there gets its sound after the next start.
- **A round is written and answered within one second,** and the user empties the done box later: one sound.
- **VS Code starts while an AI is in the middle of writing a round,** and the old tick is still there: this round stays silent.
- **The sound cannot be played** (no sound device, broken file): a file of the user is replaced by the default sound of the same place. If that fails too, there is silence, without a message.
- **A settings file cannot be read** when a script is about to play: its settings do not count, and the script goes on. The command `settings` still ends with an error then, so that Claude does not ask in the wrong folder.
- **A question in the chat** gives no sound.
- **A project from a stranger** can choose `once`, `twice` or `off`, but no file. It can contain a question file, which gives one sound when the folder is opened and trusted.
- **Claude forgets `finish` or `handoff`:** silence. The sound for new questions does not depend on this.
- **Privacy:** no text of the question file goes into a log, a message or the memory.
- **Both the old rule and the extension** would play the sounds twice. The rule goes away when the new version is installed. The extension and the skill are updated in the same step, else the old scripts and the extension would both ring.
- **The user saves in the moment when `finish` writes:** a save between its last look and its writing is lost, as with `take`. In a trial with `take`, 1 of 75 saves in this phase was lost in bash, none of 75 in PowerShell. Accepted by the user.
- **The tests must be silent.** The rules of the bell use a false player. The examples of `Sound.Chosen` run the real PowerShell command with a false `New-Object` in front of it, as the tests of the scripts do. Every test copy of VS Code starts with `sound` set to `off`.

This change is risky in the sense of the workflow: the sound depends on the order of events and on several windows. So a spec review (Phase 1b) follows.

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Feature file |
| --- | --- | --- |
| `Sound.NewQuestions` | New, takes the place of `QuestionFile.SoundForQuestions` | `Sound.feature` |
| `Sound.Chosen` | New | `Sound.feature` |
| `QuestionFile.SoundForQuestions` | Deleted: the scripts do not do this any more | `QuestionFile.feature` |
| `QuestionFile.FinishedTold` | New | `QuestionFile.feature` |
| `QuestionFile.SoundChosen` | New: only for the sounds of the scripts | `QuestionFile.feature` |
| `QuestionFile.SettingsRead` | Changed: its text, the setting `sound`, "the four defaults" | `QuestionFile.feature` |
| `View.SettingsButton` | Changed: five more settings on the settings screen (`@slow`) | `View.feature` |

No open questions. The rules of `QuestionFile` run with both scripts. The rules of `Sound` run with the fast tests, except the examples marked as slow.

### Rule: Sound.NewQuestions
    Graspmark gives a sound once for each new round of questions that waits in a question file, so that the user does
    not have to look whether an AI waits for them. The AI only writes the file. If the user answers before the signal,
    the signal is left out.
```gherkin
Rule: Sound.NewQuestions
    When a new round of questions waits in a question file, Graspmark gives a sound once, so that the user does not have
    to look whether an AI waits for them. The AI only writes the file. If the user answers before the signal, the signal
    is left out.
```

With the setting `twice`, where nothing else is said:

| What happened | Expected |
| --- | --- |
| a new question file with an empty done box | wake-up sound, then signal |
| another round is written into the file | wake-up sound, then signal |
| the user answers after the wake-up sound | wake-up sound only |
| the user answers after the wake-up sound, then empties the done box | no signal |
| after the signal, the user changes an answer and saves | no second sound |
| after the signal, the user answers, then empties the done box | no second sound |
| after the signal, only the first line changes | no second sound |
| another round is written between the wake-up sound and the signal | no signal for the old round; wake-up sound, then signal for the new one |
| the file is deleted after the wake-up sound | no signal |
| the file is written in two steps, the done box comes last | wake-up sound, then signal, once |
| after an answered round, a program writes the new heading, and empties the done box 3 seconds later | wake-up sound, then signal, once |
| between the wake-up sound and the signal, the user changes an answer and saves, the done box stays empty | no second wake-up sound, one signal |
| between the wake-up sound and the signal, only the first line changes | no second wake-up sound, one signal |
| after the signal, the user changes the heading | wake-up sound, then signal |
| another program holds the file at the moment of the signal, and lets it go 3 seconds later | the signal comes then |
| the user deletes the line of the done box after the wake-up sound | no signal |
| the file has Windows line ends and a code block before the done box | wake-up sound, then signal |
| the heading is the first line of the file | wake-up sound, then signal |
| a file without a done box, or without a heading | no sound |
| VS Code starts, a round without a sound waits | wake-up sound, then signal |
| VS Code starts, the waiting round had its signal before | no sound |
| VS Code starts, the round is already answered | no sound |
| the window is loaded again before the signal | the signal still comes |
| two windows show the same file | one signal |
| `sound` is `off`, the user sets `once` later | no sound for the old round |
| the memory cannot be written, and the user changes an answer after the signal | wake-up sound, then signal, once |
| two windows show the same file, and have opened its folder with other letters (`Shop`, `shop`) | one signal |
| `sound` is `twice` for the user and `off` for the project | no sound |

| Name of the file | Sound |
| --- | --- |
| `Shop-dialogue.md` | yes |
| `Shop-dialogue-2.md` | yes |
| `Shop-dialogue-old.md` | no |
| `dialogue.md` | no |
| `notes.md`, with a done box | no |

Slow, in VS Code with the installed package. `sound` is `off`, and the example looks into the memory, so nothing can be heard:

| What happened | Expected |
| --- | --- |
| no file is open, and a program writes a question file that Git ignores | the round is in the memory |
| VS Code starts, and a question file already waits in a folder that `files.exclude` hides | the round is in the memory |

### Rule: Sound.Chosen

```gherkin
Rule: Sound.Chosen
    The settings say whether new questions give one sound, two sounds or none, and which files are played. If a file
    cannot be used, the usual sound is played, so that no question is missed.
```

| `sound` | Played |
| --- | --- |
| `once` | `Ring01.wav` |
| `twice` | `chimes.wav`, 12 seconds after its end, `Ring01.wav` |
| `off` | none |
| a wrong value | `Ring01.wav` |

| `soundFile`, with `once` | Played |
| --- | --- |
| an existing file `csengő ő.wav` | that file |
| a file that does not exist | `Ring01.wav` |
| a file that is no sound | `Ring01.wav` |
| `ring.mp3` | `Ring01.wav` |
| `sounds/ring.wav` (not absolute) | `Ring01.wav` |
| `//server/ring.wav` | `Ring01.wav` |

One more example sets `soundFile` and `wakeSoundFile`, and checks that each is played in its own place. One checks that nothing is played on another system than Windows, and one the same for a remote window. A project cannot set the files: VS Code sees to that through the scope `application`, and a test checks the scope in `package.json`. The same test checks that `sound` has the scope `resource`, so that it counts for each folder of a workspace. No example shows this in VS Code, because it could be heard.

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
    The settings say whether finished work and a new session give one sound, two sounds or none, and which files are played. Only the user can
    name a file, so that a project from a stranger cannot choose what the computer opens. If a file cannot be used, the
    usual sound is played, so that no question is missed. If a settings file cannot be read, its settings do not count,
    and the scripts go on.
```

| `sound` | Finished work | A handoff |
| --- | --- | --- |
| `once` | `Ring01.wav` | `Alarm01.wav` |
| `twice` | `chimes.wav`, a delay after its end, `Ring01.wav` | `chord.wav`, a delay after its end, `Alarm01.wav` |
| `off` | none | none |
| not set, or a wrong value | `Ring01.wav` | `Alarm01.wav` |

| `soundFile`, with `once` | Played for finished work |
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

`finish` still writes the first line and gives the sound.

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
- `questionScripts.test.ts`: `watch` starts no player, with any value of `sound`.
- `plugin.test.ts`: the guide explains all settings, the skill those that `settings` prints. The skill shows no path such as `C:\...`, because a test forbids it there.
- Commands: `npm test` for the bell, `npm run test:skill` for the scripts. The slow tests run before the PR is ready for review.

### Guided manual check

It proves what no test can show: that the sound comes from VS Code, without Claude, and can be heard on the user's Bluetooth speaker. Test data: a generated project in a temporary folder with settings of its own, opened in the test copy of VS Code. The question file is not open. Before each step, the chat says what to expect.

1. `twice`, speaker asleep: a plain command writes the question file, no script of the skill runs. The signal can be heard.
2. `twice`, the answer before the signal: no signal.
3. VS Code is closed, a new round is written, VS Code starts: the signal comes after the start.

The sounds of `finish` and `handoff` were heard in the first manual check, and their playing does not change.

## 6. Diagrams

From new questions to the end of the work, with the setting `twice`:

```plantuml
@startuml
!include ../style.puml
actor User
participant "Claude or another AI" as AI
database "Question file" as File
participant "Graspmark extension" as Ext

AI -> File : new questions
File -> Ext : the file has changed
Ext -> Ext : wait until it stays the same for a second
Ext -> Ext : new round, empty done box
Ext -> User : wake-up sound, to its end
Ext -> Ext : wait 12 seconds
Ext -> File : look again
alt not answered
  Ext -> Ext : remember the round
  Ext -> User : signal
end
User -> File : Send
note right of File : the script "watch" tells Claude,\nwithout a sound
AI -> AI : works
AI -> File : first line: done (script "finish")
AI -> User : wake-up sound, 12 seconds, signal (script "finish")
@enduml
```

How a sound is chosen:

```plantuml
@startuml
!include ../style.puml
start
if (Windows, and not a remote window?) then (no)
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
