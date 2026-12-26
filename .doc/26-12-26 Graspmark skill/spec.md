# Specification: a `graspmark` skill

Status: approved by the user on 2026-12-26, with the findings of the [review](spec-review.md). Input: [the wish](<001 graspmark skill.md>), [facts](facts.md), [critique](roast.md).

## 1. Context & Goal

Claude asks questions in a Markdown file, and Graspmark's Send button sends the answer back. How to do that is known only to the author's private `dev-workflow` skill. Goal: a skill of its own in this public repository, for any project, that teaches Claude to ask in a file, to notice the answer, and to write Markdown that reads well in Graspmark.

Decided by the user on 2026-12-26:

- It comes as a Claude Code plugin from this repository; copying the folder by hand is described beside it. On the author's computer Claude copies it after every merge.
- By default Claude asks in a file when there are several questions, or when a decision needs an explanation.
- One fixed place for the file in each project, so that it stays open in one tab. Another place can be set.
- Diagrams are PlantUML first; an image is for what PlantUML cannot draw; no drawings made of text. This can be set. Until Graspmark draws PlantUML (Milestone 2), its source is shown, which is accepted.
- The settings are on VS Code's settings screen, and a button on the toolbar opens it: "easier to change than looking in the CLAUDE.md".
- The script exists for bash and for PowerShell, both with automatic tests.

Not in this feature: a command in VS Code that installs the skill, drawing PlantUML. Hiding the toolbar and another place for the Send bar (the user: "screen estate economy") are a feature of their own, right after this one (user, 2026-12-26).

## 2. Affected Files

New:

- `.claude-plugin/marketplace.json`: makes the repository a marketplace named `graspmark` with one plugin, source `./claude-plugin`.
- `claude-plugin/.claude-plugin/plugin.json`: name, description, author. No version number.
- `claude-plugin/skills/graspmark/SKILL.md`: the skill.
- `claude-plugin/skills/graspmark/scripts/question-file.sh` (moved from `dev-workflow`) and `question-file.ps1`.
- `test/features/QuestionFile.feature`, `test/features/steps/QuestionFile.steps.ts`, `test/support/questionScripts.ts` (starts either script), `test/support/plugin.test.ts`.

Changed:

- `test/support/doneBox.test.ts`: its examples move to a file that the scripts' tests use too.
- `test/vitest.config.ts`: the new steps need neither VS Code nor a browser, so they run in the project `meta` and are left out of `page` and `rules`.
- `docs/user-guide.md`, `README.md`: what the skill is, how to install it, its settings.
- `CLAUDE.md` (not in Git): the place of the question file; copying the skill after a merge.
- In the AiPrompts repository, a commit of its own: `dev-workflow` without the script, naming this skill, also in its table of files and in `references/plain-language.md`.

- `package.json`: three settings, the command "Graspmark: Open settings", its entry in the "..." menu of the formatted view's tab.
- `src/extension.ts`, `src/markdownEditor.ts`, `src/messages.ts`: the command, and the message of the button.
- `src/doneBox.ts`: only spaces and tabs may follow a closing fence, as in the script.
- `src/editor/toolbar.js`, `src/editor/editor.js`: the button.
- `test/features/View.feature` and its steps, `test/probe/`, `test/window/`: the button.
- `test/support/markdownFiles.test.ts`: the new entry of the tab's menu.
- `.doc/rules-overview.md`: generated again.

## 3. Architecture & Data Flow

**`SKILL.md`** has a description that says when to use it, and these parts:

1. When to ask in a file, and when in the chat. The description of the skill says it too, so that Claude loads the skill before the first question.
2. The place: in the main working tree of the repository, also for a session in a linked worktree: `.doc/<Project>-dialogue.md` when it has a `.doc` folder, else `<Project>-dialogue.md`. `<Project>` is the name of that folder. Without Git: the folder of the project. Always the same file; each round replaces the content. When the file is new, or its place has changed, the chat says that it has to be opened, and how the Send button shows (Shift+Alt+V in VS Code). Before the first round Claude checks with `git check-ignore` that Git ignores the file; if not, it adds the name to the file that `git rev-parse --git-path info/exclude` names. A file that Git already tracks is not used.
3. The form, in the user's language: the state line; a heading that names the topic and the round; questions with tick boxes, the recommendation ticked in advance, room for remarks; the done box with the sign at the end, never ticked in advance. The boxes of what cannot be undone stay empty.
4. Reading: a tick counts only when the done box is ticked in the saved file, and only for what stands there. "Done" in the chat with an empty done box: say that the file is probably not saved, and do nothing. An unclear answer is asked about. The chat gets results and the link to the file, not the questions.
5. The round: read the file first, and take what the user has corrected since; stop the watcher of the old round; write; `written`; `watch` in the background; `take`; `watch` again. Claude goes on only when the output begins with `answered`. The scripts lie in `${CLAUDE_SKILL_DIR}/scripts/`. Which one: the bash one when Claude's own shell is bash (on Windows: Git Bash), else the PowerShell one. Where neither can run, the user writes "done" in the chat.
6. Markdown that reads well: short paragraphs, headings that say something, tables only with short cells, no HTML and no formulas, images from the computer with a path relative to the file, diagrams as set. Images made for a question file lie beside it in `<Project>-dialogue-images/`, which Git ignores too.
7. Settings: what they are called, and how Claude reads them.

**Settings** are ordinary VS Code settings, for the user or for one project:

| Setting | Default | Other values |
| --- | --- | --- |
| `graspmark.questions.askInFile` | `whenUseful`: several questions, or one that needs an explanation | `always`, `onlyWhenAsked` |
| `graspmark.questions.folder` | empty: the fixed place above | a folder, relative to the project |
| `graspmark.questions.diagrams` | `plantuml`, with an image for what it cannot draw | `images`, `none` |

The extension itself does nothing with them; it only declares them, so that VS Code shows them with a description. Claude does not run in VS Code, so the script reads them from VS Code's files. `settings <project folder>` looks into `.vscode/settings.json` of the project and into the `settings.json` of the user (Windows `%APPDATA%\Code\User`, macOS `~/Library/Application Support/Code/User`, Linux `~/.config/Code/User`), and prints the three values that hold, each with where it comes from: project, user or default. The project's value wins. A value that is none of the listed ones counts as the default, and so does a folder outside the project, or one that holds other signs than letters, digits, spaces, `.`, `_`, `-` and `/`: the settings of a project can come from a stranger, and Claude writes the folder into a command, where a shell would run what stands in `$(...)`. Only the name and the value are printed, never the line. Claude asks before every round, so a change counts from the next round on.

It searches lines instead of reading the whole format: VS Code's settings screen writes each value on a line of its own.

What the user says in the chat, in a `CLAUDE.md` or in another skill wins over the settings; it also serves those who do not use VS Code.

**The button** (a gear, the last one on the toolbar) posts `openSettings`; the host runs `graspmark.openSettings`, which opens VS Code's settings screen with only Graspmark's settings. The command and the menu entry do the same.

**The scripts** have the same five commands and the same results. Besides `settings`:

- `check <file>` says whether the done box is `none`, `empty` or `ticked`.
- `written <file>` remembers the text without its first line. It ends with an error when the file has no heading or no empty done box, because nobody could answer that round.
- `watch <file>` ends when the last done box is ticked and the text without its first line differs from the remembered one. It looks once a second. When the heading is another one, it ends with `replaced` instead.
- `take <file> <state line>` replaces the first line, remembers the text and prints it, in this order, so that an answer counts as read only when writing worked. When somebody saves the file meanwhile, it starts over with the new text. Only a save in the last moment before writing can still get lost. When the heading is not that of the last `written` of this session, it changes nothing and says `replaced`; for that, `watch` and `take` get the heading as an argument.

`question-file.ps1` runs in Windows PowerShell 5.1 and in PowerShell 7. It is written in ASCII, reads and writes UTF-8, keeps a byte order mark if the file has one and adds none, and prints UTF-8. An error ends it with a code other than 0. The skill starts it with `-NoProfile -ExecutionPolicy Bypass -File`, because Windows may refuse scripts otherwise; this holds for that one start only.

**The definition of a done box** exists three times (`src/doneBox.ts` and the scripts). One list of examples tests all three, through `check`.

**`dev-workflow`** keeps what belongs to its phases: that every question goes into the file, what an approval has to show, that a yes counts only for what stands there. For the rest it names `graspmark`. Without that skill it asks in the chat.

## 4. Edge Cases & Risks

- **Two sessions in one project:** a session that finds a waiting round that is not its own takes `<Project>-dialogue-2.md` (then `-3`), and says in the chat which file waits, and that deleting it frees the place. The heading keeps the answers apart: no session takes those to another one's questions. A session whose file has another heading looks whether the questions are its own (the user can change the heading) and whether it already has its answers. Two sessions that begin in the same second, or use the same heading, are not covered.
- **The user types while Claude writes:** Claude writes into the file only to begin a new round, after reading it. With unsaved changes in VS Code the new round does not show there; the user guide describes that case.
- **A session in a worktree** may have to ask the user before it writes into the main working tree. To try in the manual check.
- **The file is missing or half written for a moment:** `watch` goes on.
- **The file has a byte order mark or Windows line ends:** both scripts keep them, also in the replaced first line.
- **The session ends:** the watching ends with it. The skill says so; the user writes "done".
- **Settings that the script does not find:** VS Code Insiders and other editions, profiles, a user's VS Code on another computer (WSL, SSH), a `.code-workspace` file, values inside a `[language]` block or several on one line. The defaults hold then; the user guide names `CLAUDE.md` for these cases.
- **A setting that is commented out** with `//` does not count. One inside `/* */` over several lines does; accepted.
- **Windows PowerShell:** the state line and the heading hold no `"`. The folders come from the environment, so that tests can redirect them. Where Windows refuses the script by a rule of the company, the user writes "done".
- **Plugin and copied folder together:** both are listed. The user guide says to use one.
- **Desktop app:** no documented way to add a marketplace there; the guide says to use a terminal or to copy the folder.
- **Every commit on `main` counts as a new version of the plugin.** Harmless: the content is the same.
- **Public repository:** no personal data and no path of one computer in the skill; a test looks for drive letters and user folders.
- **Privacy:** the scripts print the text only to Claude, and send nothing. The remembered text lies in the temporary folder of the user, as today.

## 5. Verification Strategy — Rules & Examples

New area `QuestionFile`, in `test/features/QuestionFile.feature`. Each example runs with both scripts, on Windows: with the bash of Git for Windows, found by its path, and with Windows PowerShell 5.1. "F" is a state line, `question`, an empty line and the done box.

| Rule | Description |
| --- | --- |
| `QuestionFile.SameDoneBox` | The scripts and Graspmark agree on which box is the done box and whether it is ticked. |
| `QuestionFile.OnlyNewAnswers` | Watching ends only when the user has sent something new, or when the file holds the round of another session. |
| `QuestionFile.SettingsRead` | Claude gets the settings that the user or the project has set on VS Code's settings screen. |
| `View.SettingsButton` | The gear on the toolbar opens VS Code's settings with those of Graspmark. |
| `QuestionFile.TextKept` | Reading the answers changes only the first line of the file. |

| Rule | Input | Expected |
| --- | --- | --- |
| SameDoneBox | the examples of `doneBox.test.ts` | the same as `src/doneBox.ts` |
| SameDoneBox | a block whose closing fence has a no-break space behind it, then a ticked box | no box, in all three |
| OnlyNewAnswers | F written, box ticked | ends |
| OnlyNewAnswers | F written, an answer changed, box empty | goes on |
| OnlyNewAnswers | F written, only the state line changed | goes on |
| OnlyNewAnswers | F with a ticked box taken, nothing changed | goes on |
| OnlyNewAnswers | taken, then an answer corrected and the box ticked | ends |
| OnlyNewAnswers | corrected and ticked between `take` and `watch` | ends |
| OnlyNewAnswers | written and watched, then another round is written and ticked | ends with `replaced`, not `answered` |
| OnlyNewAnswers | the file is missing for 2 seconds, then comes back ticked | ends |
| TextKept | F with `é`, an emoji and Windows line ends | only the first line differs, byte by byte; the printed text is the old one |
| SettingsRead | set by the user only; by the project only; by both | the value and where it comes from; the project wins |
| SettingsRead | an unknown value; a folder outside the project | the default |
| SettingsRead | no settings file; a file without them; one that is commented out | the defaults |
| SettingsButton | a click on the gear (in VS Code, slow) | the settings screen is open and shows only Graspmark's settings |
| TextKept | a file with a byte order mark | the mark is still there |
| TextKept | no line end at the end of the file | none is added |

Open questions: none.

**Plain tests** (`plugin.test.ts`): the JSON files are valid; the source of the plugin and the skill exist; the name in `SKILL.md` is the name of its folder; no version number; no drive letters and no name of a user's folder in the plugin (`%APPDATA%` and `~` are fine); every script the skill names exists.

The whole fast run may get up to 30 seconds longer, less when the examples run side by side.

**Manual check:** yes, by Claude, after the merge for the first point, because it needs `main` on GitHub:

1. Install the plugin from GitHub with a settings folder of its own, never the user's.
2. One whole round with each script, sent with Graspmark's button in the test copy of VS Code. Before it, one setting is changed on the settings screen there, and `settings` reports it.
3. A new session in an empty project without `.doc`, with only this skill: asked to clear up three decisions, does it write a correct question file in the right place? If this needs a sign-in, the user does this step. The same once from a worktree.

## 6. Diagrams

```plantuml
@startuml
package "GitHub: zzt108/GraspMark" {
  [marketplace.json] --> [plugin.json] : names the folder
  [plugin.json] --> [graspmark skill]
  [Extension]
}
package "The user's computer" {
  [Claude Code]
  [VS Code with Graspmark] as VS
  file "settings.json" as J
  file "Project-dialogue.md" as F
}
[graspmark skill] --> [Claude Code] : plugin, or folder copied by hand
[Extension] --> VS : .vsix
[Claude Code] --> F : asks, watches, reads
VS --> F : Send ticks and saves
VS --> J : settings screen
[Claude Code] --> J : reads
@enduml
```

```plantuml
@startuml
participant Claude
participant "question-file script" as S
participant "Question file" as F
actor User
Claude -> F : questions, state line "waiting"
Claude -> S : written
Claude -> S : watch (in the background)
User -> F : answers, Send
S -> Claude : answered
Claude -> S : take
S -> F : state line "answered"
S -> Claude : the text
Claude -> S : watch again, for corrections
@enduml
```
