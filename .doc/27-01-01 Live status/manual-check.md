# Manual check: live status on the page "Work"

Proves (`spec.md` §5): a real Claude session reports twice, the page shows the estimate and both reports, and after the silence and the estimate pass both lines appear.

## Setup

- Build: `npm run package` (`graspmark-0.3.29.vsix`), installed into the test copy of VS Code in portable mode.
- All test data is in `.vscode-test/live-status-check/` (not in Git): `portable/` (the test copy and its own `GRASPMARK_HOME`), `project/` (an empty Git project), `mcp.json` (the built bridge `dist/bridge.js`), `start-window.ps1`, `start-claude.ps1`.
- The user's VS Code and `~/.graspmark` stay as they are.

## Steps

1. Run `.vscode-test/live-status-check/start-window.ps1`. Expected: a second VS Code window with the folder `project`.
2. Run `.vscode-test/live-status-check/start-claude.ps1`. Expected: Claude calls `progress` twice.
3. In the test window, "Graspmark: Show work". Expected: under "Claude's turn" the work with the estimated end, both reports with their times, and the stage.
4. Wait 8 minutes. Expected: the open page shows "Overdue." and "No news for 8 minutes." by itself.

## Outcome

- 2027-01-02, first run: step 1 OK (user). Step 3 showed "No work of the opened folder is known.", because no report had arrived: `start-claude.ps1` passed the prompt after `--allowedTools`, which takes several values (a fault of the check, not of the product). Fixed with `--allowedTools=...`, and the wait between the two reports removed, because it needs a shell tool. Claude tried the fixed script once headless: two reports and the estimate were recorded.
- 2027-01-02, second run: **passed** (user). The real session reported twice; the page showed the estimated end, both reports with their times and the stage; "Overdue." and, from 7 minutes of silence, "No news for ... minutes." appeared on the open page. The first answer about the silence came after 4 minutes, before the line was due.
