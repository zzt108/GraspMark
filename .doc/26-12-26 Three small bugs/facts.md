# Facts (2026-12-26)

## The `vscode://` links

- VS Code 1.151.1 registers itself for the links at its start on Windows, unless it is in portable mode (read in its `mainImpl.js`: `!i.isPortable` in front of `setAsDefaultProtocolClient`).
- Portable mode is on when the variable `VSCODE_PORTABLE` names a folder that exists.
- The user data are then in `<folder>/user-data`, and `--user-data-dir` has no effect. Tried: the logs were in that folder, not in the one of the argument. `--extensions-dir` still counts (read, not tried).
- Not proven by a trial: that portable mode writes no entry. The time of the entry did not change at a portable start, but not at a normal start either, where the entry had the same value already.
- A program inside the Claude app has a registry copy of its own. The real entry named the user's own VS Code on 2026-12-26.
- A test copy started by a `vscode://` link on 2026-12-25 was still running on 2026-12-26, so the bug did happen.

## The buttons in inline code

Commands run in Node. `^` is the cursor, `[..]` in the first column names the selection.

| Place | Bold | Link | Image |
| --- | --- | --- | --- |
| cursor inside the code | nothing | signs in the code | signs in the code |
| only the text of the code selected | nothing | signs in the code | signs in the code |
| selection ends inside the code | signs in the code | signs in the code | signs in the code |
| cursor directly behind the code | nothing | correct | correct |
| all of the code selected, with its signs | nothing | correct | correct |
| code that is the text of a link | nothing | removes the link, correct | signs in the code |

## "Cancel" at the save question

- `src/extension.ts` closes the tab with the command `workbench.action.closeActiveEditor` and opens the other view without looking at the result. Both directions do it.
- `vscode.window.tabGroups.close(tab)` gives `false` when the tab was not closed (read in VS Code's `$closeTab`, not tried).
- No test presses "Cancel".
