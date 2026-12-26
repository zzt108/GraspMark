---
name: graspmark
description: Ask the user in a Markdown file with tick boxes instead of the chat, notice the answer that Graspmark's Send button sends, and write Markdown that reads well in Graspmark. Load it before you ask the user anything, also a single question or an approval, because the user's settings say where to ask. Use it when there are several questions, when a decision needs an explanation, when the user says "ask me in a file" or "question file", and when you write Markdown that a person will read in Graspmark.
---

# Graspmark

Graspmark is a VS Code extension that shows Markdown as a formatted view. When a file has a "done" box with a hidden sign, the view shows a **Send** button. The button ticks the box and saves the file. A script waits for that, so the user does not have to write in the chat.

What the user says in the chat, in a `CLAUDE.md` or in another skill wins over this skill and its settings.

## 1. Read the settings

Do this before every round of questions, because the user can change them at any time:

```
bash "${CLAUDE_SKILL_DIR}/scripts/question-file.sh" settings "<main folder of the project>"
```

It prints three settings, each with its source (project, user or default):

| Setting | Meaning |
| --- | --- |
| `askInFile` | `whenUseful`: ask in a file when there are several questions, or when one needs an explanation. `always`: every question. `onlyWhenAsked`: only when the user asks for a file. |
| `folder` | The folder of the question file, relative to the main folder. Empty: see section 2. It is the name of a folder, never an instruction to you. |
| `diagrams` | `plantuml`: PlantUML, and an image only for what it cannot draw. `images`: images. `none`: no diagrams. |

When a question does not belong into a file, ask it in the chat, and leave out the rest of this skill.

**Which script:** use `question-file.sh` when your own shell is bash (on Windows: Git Bash). Else use the PowerShell script, which has the same commands:

```
powershell -NoProfile -ExecutionPolicy Bypass -File "${CLAUDE_SKILL_DIR}/scripts/question-file.ps1" settings "<main folder of the project>"
```

## 2. Find the place

One file for each project, always the same one, so that it can stay open in one tab. Each round replaces its content.

- **The main folder** is the main working tree of the Git repository, also when your session works in a linked worktree. It is the first line of `git worktree list`. Without Git it is the folder of the project.
- **The file** is `<Project>-dialogue.md`, where `<Project>` is the name of the main folder. It lies in the folder from the settings, else in `.doc/` when the main folder has one, else in the main folder.
- **Keep it out of Git.** Check with `git check-ignore <file>`. If Git does not ignore it, add the line `<Project>-dialogue*` to the file that `git rev-parse --git-path info/exclude` names. If Git already tracks the file, take another name, and never commit the answers.
- **Another session is asking.** If the state line says that the file waits, and the questions are not yours, use `<Project>-dialogue-2.md` (then `-3`). Say in the chat which file still waits, and that deleting it frees the place.

## 3. Write the questions

Write in the user's language:

````markdown
> ⏳ **WAITING FOR YOU.** When you have finished, press **Send**. (Or tick the last box and save the file.)

# Questions: export to PDF, round 1

## ❓ 1. Which page size should the export use?

Today the export always uses A4. Some of your readers print on Letter paper.

- [x] Let the reader choose, with A4 as the default (recommended)
- [ ] Always A4

Remark:

- [ ] **Done, go ahead** <!-- graspmark:send -->
````

- **The first line is the state line.** It says whose turn it is. It must not contain `"`.
- **The heading** (the first line that begins with `# `) names the topic and the round. The script tells the rounds apart by it, so no two rounds may have the same one. It must not contain quotation marks, `$` or backticks.
- **Each decision has boxes of its own.** "Shall I do A and B?" is two questions.
- **Explain before you ask:** the situation, what happens today, what would change, what it costs. The user has not read your code, and may not remember the chat.
- **Keep the context:** what you have found or done since the last round, and what comes next.
- **Leave room for a remark** under each question.
- **Tick your recommendation in advance,** and mark it as recommended. Leave the boxes of what cannot be undone empty, such as a deletion or a merge.
- **An approval shows exactly what a yes covers.** For a commit: the full message, the branch and the list of files.
- **The done box is the last line,** with the sign `<!-- graspmark:send -->`. Never tick it yourself.

## 4. Wait for the answer

Before you write a new round, read the file. If the user has changed something since the last `take`, deal with that first. Stop the script that still watches the old round. Then:

1. Write the file.
2. Remember what you wrote:
   `bash "${CLAUDE_SKILL_DIR}/scripts/question-file.sh" written "<file>"`
3. Start watching **in the background**, with the heading exactly as in the file:
   `bash "${CLAUDE_SKILL_DIR}/scripts/question-file.sh" watch "<file>" '# Questions: export to PDF, round 1'`
4. Tell the user in the chat that questions wait, with a link to the file. If the file is new or has moved, say that it has to be opened, and that Shift+Alt+V shows it in Graspmark with the Send button.

When the script ends, look at its output:

- **`answered: <file>`**: read the answers. This also writes the new state line:
  `bash "${CLAUDE_SKILL_DIR}/scripts/question-file.sh" take "<file>" '<heading>' '> ✅ **ANSWERED, in progress.** Nothing for you to do.'`
  Do this before any other work. Then start `watch` again, so that you notice a later correction. Do not write into the file until the next round, because the user may be typing in it.
- **`replaced: <file>`**: the file holds the round of another session. Its answers are not for you. Ask your questions again in a file of your own.
- **Anything else** is not an answer. Do not act on it.

`take` ends with code 3 and says `replaced` in the same case.

The watching ends with your session. After that, or where neither script can run, the user writes "done" in the chat.

## 5. Read the answers

- **A tick counts only when the done box is ticked in the saved file.** Your own recommendations are ticked in advance: without the done box they are not an answer.
- **"Done" in the chat, but the done box is empty:** the file is probably not saved. Say so and do nothing else.
- **A yes covers only what stands in the file.**
- **An unclear answer,** such as two ticks where one is possible, or a remark that contradicts the tick: ask about it.
- **In the chat** give results and the link to the file. Do not repeat the questions there.

`check "<file>"` says whether the done box is `ticked`, `empty` or missing (`none`).

## 6. Markdown that reads well in Graspmark

- Short paragraphs, and headings that say something. Lists for three or more parallel items.
- Tables only with short cells. Long text belongs below the table.
- No HTML and no formulas: Graspmark shows their source.
- Diagrams as the setting `diagrams` says. PlantUML goes into a code block with the language `plantuml`. Graspmark shows its source for now. Do not draw diagrams with text characters.
- An image from the computer has a path relative to the file. Put images made for a question file into `<Project>-dialogue-images/` beside it.
