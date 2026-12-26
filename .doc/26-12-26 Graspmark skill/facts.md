# Facts: a `graspmark` skill

Checked on 2026-12-26. The facts about Claude Code come from its documentation (code.claude.com/docs/en: `plugins/create-marketplace`, `plugins/marketplace-reference`, `plugins/install`, `plugins/host-marketplace`, `skills`, `setup`).

## Decided

- A separate skill, for any project; it lives in this repository, which is public. So it holds nothing personal and no path of one computer.
- `dev-workflow` then only names it.

- Answers of the user, round 1 (2026-12-26):
  - Way to Claude: a plugin, with a description of copying by hand beside it (B); first a critique of B and C.
  - On the user's own computer Claude copies the skill after every merge.
  - By default Claude asks in a file when there are several questions, or when a decision needs an explanation. A user's own rules can say "always".
  - Without a `.doc` folder the file lies in the main folder of the project.
  - The skill also teaches Markdown that reads well in Graspmark, not only question files.
  - The watching script gets a PowerShell version too.
  - The script gets automatic tests; the extension and the scripts get the same examples of a done box.
  - Remark: "It is confusing that the dialogue file can be in several places and refreshes by itself only within one feature branch. When it appears in a new place, it is not clear that the new file has to be opened again."
- Answers of the user, round 2 (2026-12-26): B with the fixes; the place of the question file can be set, by default one fixed place; diagrams can be set, PlantUML first, images for what is no UML diagram, no drawings made of text; PlantUML shown as source is fine for now, drawing it is a following feature; rules with examples for the scripts; the `vscode://` links go to the backlog.
- Answers of the user, round 3 (2026-12-26): "VS Code settings screen, settings button on the toolbar; easier to change than searching in the CLAUDE.md"; "the toolbar should be able to be hidden - screen estate economy"; the rules of the scripts are fine; a review of the specification, yes; a test reader, no.
- Answers of the user, round 4 (2026-12-26): a second session in one project gets a file of its own; from a worktree the file still lies in the main folder; the hidden toolbar and the place and kind of the Send button are one feature, right after the skill; the specification is approved.

## What exists

- `dev-workflow`, "Questions in a file": how to write a question file (state line, done box with the sign, ticked recommendation, context), how to watch it, how to take the answers.
- `scripts/question-file.sh`: `written`, `watch`, `take`. Needs bash. Tried by hand with 14 cases; it has no automatic test.
- The definition of the done box exists twice: in `src/doneBox.ts` and in that script. The backlog has a case where a change would have to go into both.
- Without Graspmark a question file works too: the user ticks the box and saves.

## How a skill reaches Claude

- A personal skill is a folder in `~/.claude/skills/`. A project skill is a folder in `.claude/skills/` of the project.
- A plugin holds skills; a "marketplace" is a repository with `.claude-plugin/marketplace.json`. The user adds it once and installs the plugin. The plugin can be a subfolder. Whether that works for a subfolder of the marketplace's own repository, beside another project, is not confirmed by the documentation: to be tried.
- Updates of a plugin from somebody else's marketplace are off by default; the user updates by a command or turns them on. A new version arrives only when the version number changes, or with every commit when there is none.
- A plugin's skill is called `graspmark:graspmark`, a personal one `graspmark`. With both installed, both are listed.
- `${CLAUDE_SKILL_DIR}` names the folder of the skill in both cases.
- Claude Code on Windows runs without Git Bash too, with PowerShell; then a bash script does not run.
- On the user's computer the command `claude` is not on the PATH; the desktop app is used.
- The `.vsix` holds only the files named in `.vscodeignore`.

## The two ways to be criticised

**B, plugin.** This repository gets `.claude-plugin/marketplace.json` in its root and a folder `claude-plugin/` with `.claude-plugin/plugin.json` (name `graspmark`, a version) and `skills/graspmark/` (`SKILL.md`, `scripts/question-file.sh`, `scripts/question-file.ps1`). A user adds the marketplace once (`/plugin marketplace add zzt108/GraspMark`), installs with `/plugin install graspmark@graspmark`, and updates with a command or turns automatic updates on. Claude loads the skill from its description. Who does not want a plugin copies `skills/graspmark/` to `~/.claude/skills/`. The extension and the skill have separate versions and arrive separately. The author has it as a copied personal skill.

**C, the extension installs it.** The `.vsix` also holds the skill folder (about 3 files, some KB). A new command "Graspmark: Install the Claude skill" asks first, then copies the folder to `~/.claude/skills/graspmark/`. When the extension starts and finds its own skill there in another version, it offers to update it; a file changed by the user is not overwritten without a question. The extension is not in the VS Code Marketplace today: a user installs the `.vsix` by hand. Host code: `src/extension.ts`; tests of host code need VS Code (slow tests, about 3 minutes).

## Tried: a plugin inside this repository (2026-12-26)

Claude Code 2.1.358, a throwaway clone of this repository with the two files of option B, and a settings folder of its own (`CLAUDE_CONFIG_DIR`). The marketplace was added from the local folder, not from GitHub.

- `plugin validate`, `marketplace add`, `plugin install` and, after a new version number, `plugin update` all worked beside the extension's project.
- With the source `"./claude-plugin"` only that folder was copied into the plugin cache: `plugin.json`, `SKILL.md` and the script.
- An update takes effect after a restart of Claude Code.
- `plugin validate` can be a check in the tests' place only where Claude Code is installed.
- Without a version number in `plugin.json` it works too: after a commit that changed the skill, `plugin update` brought it, with the commit as the version. `plugin validate` then only gives a warning.
- The formatted view shows diagrams (PlantUML, Mermaid), formulas, HTML and front matter as source (`docs/user-guide.md`, Limits). A question file with a PlantUML diagram therefore shows its source there.
