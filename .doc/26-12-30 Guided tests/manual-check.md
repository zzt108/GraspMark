# Guided manual check

**What it shows:** the bridge, the spoken signal and the buttons of the steps work together for a person, in a real VS Code and with a real Claude Code session. The automatic tests cannot show this.

**Package:** `graspmark-0.2.25.vsix`, built from commit `9667dbb` on 2027-01-01. Before it, `npm run test:all` was green: 9,196 tests.

## Setup

Everything is in the folder `C:\Git\GraspmarkCheck`, outside of the repository:

- a test copy of VS Code in portable mode, with its own settings, its own folder for the bridge (`GRASPMARK_HOME`) and its own folder for Claude Code (`CLAUDE_CONFIG_DIR`)
- an empty project `Shop`
- `script.md` with the texts of the two rounds, and `start.ps1`, which starts VS Code and Claude Code

Claude Code gets the bridge with `--mcp-config` and the new skill with `--plugin-dir`. It does not read the settings of the user.

## Checked by Claude in advance, on a hidden desktop (2027-01-01)

| Check | Result |
| --- | --- |
| The bridge opens a page in the test copy | `opened`, and the page shows the two buttons |
| The same in a window in Restricted Mode | `no window`, and no page opened |
| A Claude Code session with the bridge | it has the six tools and the new skill, and no `CLAUDE.md` of the user |
| The texts of the two rounds | `hand_over` accepts both |

## Steps for the user

| Step | Expected | Outcome |
| --- | --- | --- |
| Round 1, 1. The page opens, and the sound comes | The page opens by itself, and a voice says "Shop" | OK |
| Round 1, 2. Light theme | The buttons are easy to read | OK |
| Round 1, 3. "Repeat" | The two buttons appear, and "OK" gets its tick | OK |
| Round 1, 4. Ctrl+Z on the done box | The tick goes away, and nothing is sent | OK |
| Round 1, 5. "Set up Claude Code" | The dialog says what it will do, and the terminal says that `graspmark` was added | OK. The entry and the skill are in the folder of the test copy, and `hasEntry` reads this form of the entry |
| Round 1, 6. Remark and "Send" | "Something else", as the step asked, with the remark |
| Round 2, 1. The remark has arrived | The page shows the remark | OK |
| Round 2, 2. Pause after "Send" | The first line says "PAUSED", and Claude waits. After the second "Send" a voice says "Shop finished" | OK |

**Result (2027-01-01):** the user has answered all eight steps, and each one went as expected. Claude Code got "paused" and the second "Send". Afterwards the settings of Claude Code of the user had no entry `graspmark`, and there was no folder `~/.graspmark`.

**Not part of the check:** the update of an installed skill by a newer Graspmark, and the plugin. The automatic tests cover them.

## Clean up

Close the test copy of VS Code, and delete `C:\Git\GraspmarkCheck` after the user agrees.
