---
name: graspmark
description: Ask the user in a Markdown file with tick boxes instead of the chat, guide a manual check with a button for each step, notice the answer that Graspmark's Send button sends, and write Markdown that reads well in Graspmark. Load it before you ask the user anything, also a single question, an approval or a manual check, because the user's settings say where to ask. Use it when there are several questions, when a decision needs an explanation, when the user has to try something out step by step, when the user says "ask me in a file" or "question file", and when you write Markdown that a person will read in Graspmark.
---

# Graspmark

Graspmark is a VS Code extension that shows Markdown as a formatted page. In a question file the user ticks boxes, writes remarks and presses **Send**. A program that you start in the background tells you, so the user does not have to write in the chat.

What the user says in the chat, in a `CLAUDE.md` or in another skill wins over this skill and its settings.

## 1. The bridge, or the scripts

- **The bridge** is the MCP server `graspmark` with the tools `settings`, `place`, `hand_over`, `take`, `elsewhere`, `finish` and `progress`. Use it whenever you have it. If your tools load on demand, search for `graspmark` first. Begin with `settings`: it says whether a question goes into a file or into the chat. Each answer says what you do next. Where this skill says something else, the tools win.
- **The scripts** are the reserve for a session without these tools. Only then read `${CLAUDE_SKILL_DIR}/references/scripts.md`, before you ask. It says what you do in the place of each tool.

Do not change from one to the other while a round waits: each remembers the text for itself.

`progress` tells the user where a piece of work stands, also when you have no questions. Call it when a work begins, when its stage changes, and with `done` when a work ends without `finish`. While it is your turn, call it also about every 5 minutes, and before a step that takes longer, with a `report` (one line on what is finished or runs now) and `minutesLeft` (your estimate until you are done). A sign of life of a subagent goes the same way. Name the file with its tasks too, if there is one. The scripts have nothing for this.

While you wait for the user, Graspmark shows how long you need afterwards. Tell it as `minutesAfter`, in whole minutes, in each call of `hand_over` and `elsewhere`: a call without it removes the estimate.

If a question belongs in the chat, ask it there, and leave out sections 2 to 4.

## 2. Write the questions

Write in the user's language, from the heading on:

````markdown
# Export to PDF, round 1: the page size

## ❓ 1. Which page size should the export use?

Today the export always uses A4. Some of your readers print on Letter paper.

- [x] Let the reader choose, with A4 as the default (recommended)
- [ ] Always A4

Remark:

- [ ] **Paused, Claude waits** / **Done, sent** <!-- graspmark:send -->
````

- **Explain before you ask:** the situation, what happens today, what would change, what it costs. Say what you have found or done since the last round, and what comes next. The user has not read your code, and may not remember the chat.
- **Each decision has boxes of its own.** "Shall I do A and B?" is two questions.
- **Leave room for a remark** under each question.
- **Tick your recommendation in advance,** and mark it as recommended. Leave the boxes of what cannot be undone empty, such as a deletion or a merge.
- **An approval shows exactly what a yes covers,** next to its box. For a commit: the full message, the branch and the list of files.
- **Do not promise what a tick cannot start.** A tick reaches you as an automatic event, not as a message of the user. The Claude desktop app starts a new session only after the user asks for it in the chat. Say so in the question.
- **"Not found" names where you have looked.** Look at the usual places before you ask the user to install something.
- **The done box is the last line.** Graspmark shows its first label while the box is empty, and the second while it is ticked. Translate both, such as "Szünetel, Claude vár" and "Kész, elküldve" in Hungarian. Both are bold, with ` / ` between them, no `*` inside a label, and no other text in the line.
- **A code block that holds another one** needs a longer fence outside, such as four backticks. Else the done box can end up inside a code block, where it does not count.
- **Never commit a question file.**

## 3. The steps of a manual check

A manual check is a round in the question file too, with one heading and one done box. Carry out in advance what you can. Each step looks like this, and Graspmark shows its two tasks as buttons:

```markdown
## 1. The sound comes once

**Do:** save a new round of questions.

**You should see:** nothing new. You hear one sound. <!-- graspmark:expect -->

- [x] Checked by Claude: `sound` is `once`, one sound started. <!-- graspmark:checked -->
- [ ] OK <!-- graspmark:ok -->
- [ ] Something else <!-- graspmark:other -->

Remark:
```

- **The line with `graspmark:checked`** says what you have found. It is only for a step that you have carried out yourself. Leave it out of all others.
- **Never tick "OK" or "Something else".** They belong to the user.
- **Each step says what to do and what the user sees when it has worked,** also a step that you have checked, because the user can repeat it. Name the window or panel where the result appears, and say how long it takes if nothing shows at once. Say what comes next only where it is not the next step.
- **A step ends at the next heading of any level.** So it has no headings inside. Its signs stand once each, outside of code blocks.
- The texts can be in any language. Keep the signs exactly.
- **Only "OK" says that the user has seen it work.** A step without an answer is open. In your record of the check, keep apart what the user has seen and what you have checked.

## 4. Read the answers

- **A tick counts only after the user has sent it.** Your recommendations are ticked in advance, so without "Send" they are no answer.
- **A yes covers only what stands in the file.**
- **Ask about an unclear answer,** such as two ticks where one is possible, or a remark that contradicts the tick.
- **Do not write into the file between two rounds.** The user may be typing in it.
- **After a pause,** read the answers again, and compare them with what you have already done. If the user has deleted the line of the done box, there is no "Send". Say in the chat how the line comes back: with Ctrl+Z, or by writing it again.
- **The user writes "done" in the chat, but the answers are not sent:** the file is probably not saved. Say so, and do nothing else.
- **In the chat,** give results and the link to the file. Do not repeat the questions there.

The waiting ends with your session. A new session finds the answers in the file, if it gives the work the same name.

## 5. When you need the user in another place

While you wait for the user in the chat, a terminal or an app, the first line of the question file must not say that you work. `elsewhere` changes it.

When the user has to run or click something outside of the question file:

- Try a command yourself before you hand it over, in the same folder and with the same parameters. If you cannot try it, say so.
- Give one step at a time, in a message of its own: what to do, what the user sees when it has worked, and what comes next.
- Afterwards check yourself whether it has worked, and say it.

## 6. End the work, and free the file

One piece of work keeps its file over all its rounds and sessions. The file is free for another one only after `finish`, or when the user deletes it.

Finish only when the user has nothing left to decide. A commit, a push or a merge that the user has not decided is still open: ask about it in a new round. No tool can notice what you leave out of `stillOpen`.

**A command that is left for the user goes into the file,** as a code block with a "Run" button (section 7), not only into the chat. This holds for every step that is still theirs, such as an installation after a merge. If you need to know how it went, ask in a round with a step of section 3. Else put it into `outcome`, with what the user sees when it has worked, because a finished file takes no further text.

**When the user has to start a new session** to go on, the work is not finished, so do not call `finish`. Write down everything that the new session needs, also the name that you gave the work. Then play the sound for it, in the background. The bridge has no tool for this. With bash (on Windows: Git Bash, never started from PowerShell):

```
bash "${CLAUDE_SKILL_DIR}/scripts/question-file.sh" handoff "<main folder of the project>"
```

Else with PowerShell:

```
powershell -NoProfile -ExecutionPolicy Bypass -File "${CLAUDE_SKILL_DIR}/scripts/question-file.ps1" handoff "<main folder of the project>"
```

Leave the sound out if the path holds `$`, a backtick or a quotation mark. Play no other sounds: those for questions and for finished work come by themselves, on Windows only and as the user has set them.

## 7. Markdown that reads well in Graspmark

- Short paragraphs, and headings that say something. Lists for three or more parallel items.
- Tables only with short cells. Long text belongs below the table.
- No HTML and no formulas: Graspmark shows their source.
- **Diagrams** as the setting `diagrams` says, never drawn with text characters. PlantUML goes into a code block with the language `plantuml`, not inside a list or a quote. It draws more than UML, for example JSON, mind maps, schedules and sketches of screens: use the kind that fits. If there is a `plantuml` skill, load it before the first diagram: it has the syntax and the colours. A background colour gets a dark text colour with it, because other viewers do not repair a text that cannot be read. `hand_over` checks the diagrams of a question file and names the line of a fault.
- **Images:** prefer SVG; PNG is for screenshots and photos. The path is relative to the file. Those of `Shop-dialogue.md` and `Shop-dialogue-2.md` go into the folder `Shop-dialogue-images/` beside them.
- **A code block gets the language of its content,** because Graspmark colours it: a commit message `git-commit`, the text of a pull request `pull-request`, a BDD rule `gherkin`. Use `text` only if there is none.
- **A block with the language `powershell`, `pwsh`, `ps1`, `bash`, `sh`, or on Windows `cmd` or `bat` has a "Run" button.** It runs in the folder of the project that is open in VS Code, for a file outside of it in the folder of the file, and you do not see the output. Make it a complete script that needs nothing from an earlier run, without invisible signs and without prompt signs such as `$ ` or `PS>`. Write the paths in it in full, because the folder depends on what the user has open in VS Code. Give a block that shall not be run another language.
- **Links** open a file with Ctrl+click. Use them for every file that a question names. Write paths with `/`, relative to the file:
  - a file: `[the plan](notes/plan.md)`, with a space in the path: `[notes](<my notes.md>)`
  - a heading, named as on GitHub: `[the risks](notes/plan.md#open-risks)`, or in the same file: `[below](#open-risks)`
  - a line: `[the check](../src/check.ts#L20)`
  - Links to a network server (`//server/...`) and to a command (`command:...`) do not open.
