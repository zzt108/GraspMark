# Guided manual check

**What it shows:** the page "Work" is easy to read, tells the truth about real projects, and a new Claude session tells its stage by itself. The automatic tests cannot show this.

**Package:** `graspmark-0.3.26.vsix`, built on 2027-01-01 from commit `88f679a` and the documents of task 16. Before it, `npm run test:skill` (546 tests) and `npm test` (8,816 tests) were green. Step 5 used a second package with the same name, built on the same day with the repair of task 18 (commit `c459dd1`). Before it, `npm test` was green, apart from one test of the generated overview, which was green after the overview was written anew.

## Setup

Everything is in the folder `C:\Git\GraspmarkCheck`, outside of the repository:

- a test copy of VS Code in portable mode, with its own settings, its own folder for the bridge (`GRASPMARK_HOME`) and its own folder for Claude Code (`CLAUDE_CONFIG_DIR`)
- an invented project `Shop`
- `start.ps1`: copies the records of the rounds from the real `.graspmark`, and starts the test copy
- `claude.ps1`: writes `Shop` anew, and starts a new Claude Code session with a small task. It gets the bridge of the test copy with `--mcp-config` and the skill with `--plugin-dir`. It does not read the settings of the user. The task does not mention the stage.

The stage of the work "Workflow panel" was written by Claude with the new tool `progress`, because the installed bridge does not have it yet.

## Checked by Claude in advance, on a hidden desktop (2027-01-01)

| Check | Result |
| --- | --- |
| Page with the real rounds, opened from the status bar | two works, both in the right list |
| Light Modern and Dark Modern | all texts can be read, seen in screenshots |
| A new Claude session, twice | called `progress` by itself both times: first with a stage and the task file, at the end with `done` |
| The page during the second session | 1, 3 and 5 of 6 tasks, then the work was gone |
| Edit > Undo and Edit > Redo on the page | the text stays the same, and no message comes |
| Setting `graspmark.work.statusBar` off, then on | the text goes away, and comes back |

**Seen on the way:** if a task has code in its name, its link shows the backticks as signs.

## Steps for the user

| Step | Expected | Outcome |
| --- | --- | --- |
| 2. Start, and open the page from the status bar | the picture, the lists, and this round under "Waiting for you" | OK (remark "passed") |
| 3. Read the page, and open the questions | only real works, each in the right list; the link opens the question file | OK |
| 4. A new Claude session | `Shop` appears, its tasks grow, and it goes away at the end | OK (remark "ok") |
| 5. A light theme and the user's dark theme | everything can be read | OK, in a second round with the repair of task 18 |

**Result (2027-01-01):** the user has accepted all four steps, steps 2 and 4 with a remark in place of the button.

**Found by the user:** in the question file of this check, the diagram had white text on light boxes in a dark theme. It was an older fault, see task 18 of `todo.md`.

## Clean up

Close the test copy of VS Code, and delete `C:\Git\GraspmarkCheck` after the user agrees.
