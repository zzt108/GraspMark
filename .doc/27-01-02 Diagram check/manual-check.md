# Manual check: the check of diagrams

Proves (`spec.md` §5): "Graspmark: Set up Claude Code" shows and installs the check, and a real Claude Code then gives the message to Claude.

## Setup

- Build: `npm run package` (`graspmark-0.3.30.vsix`), installed into the test copy of VS Code in portable mode.
- All test data is in `.vscode-test/diagram-check/` (not in Git): `check/` (for the user) and `trial/` (for Claude), each with its own settings of VS Code, `GRASPMARK_HOME` and `CLAUDE_CONFIG_DIR`; `project/` (an empty folder); `prepare.mts` (installs the package, opens the window).
- The settings of Claude Code there already have two entries of another kind, which must stay.
- The user's VS Code, `~/.claude` and `~/.graspmark` stay as they are.

## Steps

1. Open the window with `prepare.mts check open`, run "Graspmark: Set up Claude Code", press "Set up". Expected: the dialog has three steps, the third one names the page "Work", and a line after "Also:" names the check of diagrams; afterwards a message says that the check is in the settings.
2. Claude Code, with the settings of step 1, writes a Markdown file with an old colour. Expected: Claude gets the line and the message, and repairs the file.

## Outcome

- 2027-01-02, tried by Claude on a hidden desktop in `trial/`: step 1 works. The dialog has the three steps, the two other entries are unchanged, the connection is in the test folder. The installed hook, started by hand with the input of Claude Code, ends with 2 and names line 6 and the new form. The message after the installation was not seen, because the picture came too late.
- 2027-01-02, user: the first dialog text was unclear. Rewritten after a cold read by a fresh agent and two rounds of remarks; Step 1 with the new text: "ok".
- 2027-01-02, Claude: step 2 with a real Claude Code 2.1 and only the hook settings of `trial2/` (`try-claude.ps1`): Claude got the message for line 6 and repaired the file. `~/.claude/settings.json` has the same hash before and after.
- 2027-01-02, user: ran `try-claude.ps1` from the step, saw nothing that they could interpret (the step did not say where the output appears), and chose "it is enough that Claude saw it". The folder of the user's run holds the repaired `test.md`.
