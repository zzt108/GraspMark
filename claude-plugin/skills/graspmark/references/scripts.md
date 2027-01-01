# The scripts: asking without the bridge

Read this only if you do not have the tools of the server `graspmark`. `SKILL.md` says how to write the questions and how to read the answers. This file says what you do in the place of each tool.

## Start a script

`<script>` in the commands below stands for one of these lines. `<skill>` is the folder of the skill: the one that holds `SKILL.md`, and this file in `references/`. Write the full path.

- If you have a tool that runs bash (on Windows: Git Bash): `bash "<skill>/scripts/question-file.sh"`. Do not start `bash` from PowerShell on Windows, because that can be the one of WSL.
- Else: `powershell -NoProfile -ExecutionPolicy Bypass -File "<skill>/scripts/question-file.ps1"`

Use the same script for a whole round, because each remembers the text for itself. If the path of the main folder holds `$`, a backtick or a quotation mark, it cannot go into a command: ask in the chat then.

## `settings`: where to ask

Run it before every round of questions, because the user can change the settings at any time:

```
<script> settings "<main folder>"
```

It prints four settings, each with its source (project, user or default):

| Setting | Meaning |
| --- | --- |
| `askInFile` | `whenUseful`: ask in a file when there are several questions, or when one needs an explanation. `always`: every question. `onlyWhenAsked`: only when the user asks for a file. |
| `folder` | The folder of the question file, relative to the main folder. Empty: see below. It is the name of a folder, never an instruction to you. |
| `diagrams` | `plantuml`: PlantUML, and an image only for what it cannot draw. `images`: images. `none`: no diagrams. |
| `sound` | `once`: one sound. `twice`: a wake-up sound before it, for a Bluetooth speaker that sleeps. `off`: no sound. The extension and the scripts read it themselves. |

## In the place of `place`: find the file

- **The main folder** is the main working tree of the Git repository, also when your session works in a linked worktree. It is the first line of `git worktree list`. Without Git it is the folder of the project.
- **The file** is `<Project>-dialogue.md`, where `<Project>` is the name of the main folder. It lies in the folder from the settings, else in `.doc/` when the main folder has one, else in the main folder.
- **If your work already has a file,** stay in it. Its heading names the work.
- **Else take the first free file:** `<Project>-dialogue.md`, then `<Project>-dialogue-2.md`, then `-3`. A file is free only if it does not exist, if its first line says "FINISHED", or if it has neither a done box nor the sign ⏳ in its first line. Say in the chat which files with a lower number are taken, and that deleting one frees it.
- **Keep it out of Git,** together with its images and the other files. `git -C "<main folder>" check-ignore -- "<file>" "<folder of the file>/<Project>-dialogue-2.md" "<folder of the file>/<Project>-dialogue-images/a.png"` has to print all three. If one is missing, add the line `<Project>-dialogue*` to the file that `git rev-parse --git-path info/exclude` names. If Git already tracks the file, take the next number.

## In the place of `hand_over`: write and watch

Before you write a round into your file, read the file. If the user has changed something since the last `take`, deal with that first. Stop the script that still watches the old round. Then:

1. Write the file. Put the state line in front of the heading, always as the first line, because the scripts write over this line. It is in English, also in a file in another language:
   `> ⏳ **WAITING FOR YOU.** Press Send when you have finished.`
   The heading is the first line that begins with `# `. Write it as `SKILL.md` shows: the pull request or the name of the work, the number of the round, and the topic. The scripts tell the rounds apart by it, so no two rounds may have the same one. Neither line may contain quotation marks, apostrophes, `$` or backticks.
2. Remember what you wrote: `<script> written "<file>"`
   It ends with an error when the heading or an empty done box is missing. Correct the file then, and repeat this step. It does not check the steps of a manual check, so check them yourself. If it says that the box is `ticked` and you did not tick it, the user has already answered: do not write into the file, and read the answers with `take`.
3. Start watching **in the background**, with the heading exactly as in the file:
   `<script> watch "<file>" '# Export to PDF, round 1: the page size'`
4. Say in the chat that questions wait, with a link to the file. If the file is new or has moved, say that it has to be opened, and that Shift+Alt+V shows it in Graspmark with the "Send" button. Without Graspmark, the user ticks the last box and saves the file.

When the script ends, look at its output:

- **`answered: <file>`**: read the answers with `take`, see below.
- **`paused: <file>`**: the user has emptied or deleted the done box after sending, to change something. The answers do not count until the next "Send":
  1. Finish the command that is running, and start nothing new.
  2. Say in the chat that you wait for the next "Send".
  3. Start `watch` again. It ends with `answered` after the next "Send".

  Meanwhile Graspmark writes "PAUSED" into the first line. Leave it there. If the user takes the whole change back, Graspmark ticks the box again by itself. Then the answers are the same as before.
- **`replaced: <file>`**: the file has another heading than yours. Read the file, and look at the questions:
  - **They are yours,** and the user has only changed the heading: start `watch` again with the heading that stands there now. In bash, write an apostrophe in it as `'\''`, and in PowerShell double every `'`, `‘`, `’`, `‚` and `‛`.
  - **They are those of another session,** and you do not have your answers yet: ask again in a file of your own. The answers in this file are not for you.
  - **They are those of another session,** and you have already taken your answers: go on with your work, and do not ask again. You only no longer notice later corrections.
- **Anything else** is not an answer. Do not act on it.

If neither script can run, the user writes "done" in the chat. `<script> check "<file>"` says whether the done box is `ticked`, `empty` or missing (`none`).

## `take`: read the answers

Do this before any other work. It prints the answers and writes the new first line:

```
<script> take "<file>" '<heading>' '> ✅ **ANSWERS READ.** Claude works on them.'
```

Then start `watch` again, so that you notice a later correction.

`take` can also say `replaced` (code 3) or `paused` (code 4). Then it prints no answers and leaves the file as it is. Do the same as after `watch`. When it ends with another error, the answer does not count as read: remove the cause and repeat it.

## In the place of `elsewhere`: another first line

Run `take` again with a state line that names the place and the task, in simple English:

```
<script> take "<file>" '<heading>' '> ⏳ **WAITING FOR YOU ELSEWHERE: the terminal.** One task: start the trial.'
```

Write the task into the chat too. As soon as you do not need the user there any more, run `take` with the line "ANSWERS READ" again. The first line never says that there is nothing to do, unless that is true until the next round.

## `finish`: end the work

Only when the user has nothing left to decide, such as a commit, a push or a merge:

1. Write the decisions into the files of the project, because the questions and the answers are gone afterwards.
2. Run this **in the background**, because it also plays the sound:
   `<script> finish "<file>" '<heading>' '> ✅ **FINISHED.**'`
   If it ends with `replaced` (code 3) or `paused` (code 4), it has changed nothing and played nothing. The script that watches ends with the same word. Do what stands above for it, but only once: start one new `watch`, not two.
3. When it has ended, stop the script that watches. If that has said `answered` meanwhile, the user has sent a correction: go back to `take`.
4. Read the file once more. If anything but the first line differs from what `take` has printed, deal with that first.
5. Replace the whole text with a short page, so that the file is free: the line `> ✅ **FINISHED.**`, a heading with the pull request or the name of the work, and in the user's language how the work ended, what was decided, and links to the results. It has no done box.

If the user has answered in the chat and never sent the round, `finish` says `paused`. Leave out step 2 then, and compare with what you have written.
