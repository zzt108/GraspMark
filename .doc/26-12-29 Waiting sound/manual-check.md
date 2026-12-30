# Manual check: the sounds can be heard

**What and why:** the tests use a false player, so they cannot show that a sound arrives at the ears of the user. Claude starts the scripts of the branch, the user only listens, on the Bluetooth speaker.

**Test data:** a generated project with a question file, in a temporary folder. The folder for the user settings (`APPDATA`) is a temporary one too. The settings and the question file of the user are not touched.

**Setup:** the speaker is on, but asleep. One script after the other: first `question-file.sh`, then `question-file.ps1`.

| Step | Setting | What Claude does | What the user should hear |
| --- | --- | --- | --- |
| 1 | `twice` | new questions, the speaker is asleep | the signal (`Ring01.wav`), about 12 seconds after the wake-up sound |
| 2 | `twice` | new questions, the answer comes after 7 seconds | the wake-up sound only (`chimes.wav`), no signal |
| 3 | `twice` | `finish` | the same as in step 1 |
| 4 | `twice` | `handoff` | another wake-up sound (`chord.wav`), then another signal (`Alarm01.wav`) |
| 5 | `once`, with a file of the user | new questions | one sound: `tada.wav`, copied to a path with a space and `é` |

## Outcome

Passed on 2026-12-30, on commit `f09a359`, with both scripts.

- **`question-file.sh`:** the user heard what the table says. The speaker was asleep before step 1: the wake-up sound was lost, and the signal was heard. That is what the wake-up sound is for.
- **`question-file.ps1`:** the user heard what the table says in all five steps. The speaker was awake.
- **The first run of steps 1 to 3 gave no result:** all five steps ran one after the other, and the user could not tell which sound belonged to which step. In the second run Claude wrote in the chat before each step what comes. Do it like this from the start.
- The log of the scripts agrees: the marker stayed only in step 2, and `finish` had written the first line.

# Second check: the extension gives the sound for new questions

**What and why:** no test can show that the sound comes from VS Code, without a script of the skill, and reaches the user.

**Setup:** the package `graspmark-0.2.22.vsix` in the test copy of VS Code, in portable mode, with a generated project in a temporary folder and `sound` set to `twice`. The question file was not open. A plain command wrote it. The user's own VS Code was not touched.

| Step | What Claude did | What the user should hear |
| --- | --- | --- |
| 1 | a new round, the speaker asleep | the signal about 13 seconds after the write |
| 2 | a new round, the done box ticked after 7 seconds | the wake-up sound only |
| 3 | a new round while VS Code was closed, then the start of VS Code | the signal after the start |

## Outcome of the second check

Passed on 2026-12-30, on commit `12a1d2a`. The user heard what the table says in all three steps.

- The memory of the extension held one round after steps 1, 2 and 3.
- **A mistake of the preparation:** the script installed the first `.vsix` in the folder, an old 0.1.10. It was noticed in the output of the installation, before step 1, and 0.2.22 took its place.
