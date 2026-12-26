# Manual check: the graspmark skill

What the tests cannot show: a whole round of questions with the real button and both scripts, and whether a new session follows the skill. Specification section 5.

Setup (2026-12-26): the test copy of VS Code 1.151.1 from `.vscode-test/` with its own user data and extensions, the package built from the branch, generated files. Done by Claude, as agreed with the user. The new sessions ran with Claude Code 2.1.358 and the model Sonnet, with the plugin loaded from the working tree.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Click the gear on the toolbar | VS Code's settings open with the three settings of Graspmark | OK |
| 2 | Set "Folder" to `questions`, then run `settings` with both scripts | Both report `questions` with the source `user` | OK |
| 3 | Bash script: write a round, watch, type a remark, press "Send" | The script says nothing during the countdown, then `answered`; `take` prints the remark | OK, 6.4 seconds after the click |
| 4 | The same with the PowerShell script and a second round | The same | OK, 5.4 seconds after the click |
| 5 | The script writes the state line | The view shows "ANSWERED" and still says "Sent" | OK |
| 6 | New session in a Git project without `.doc`: "clear up three decisions with me" | One question file in the main folder, in the right form, not seen by Git, and the script watches it | OK |
| 7 | New session in a worktree of that project, while the first file still waits | `Orchard-dialogue-2.md` in the main folder, and the chat names the file that still waits | OK |
| 8 | Install the plugin from GitHub | `plugin list` names it | Open: needs the merge (task 12) |

**Limits of this check:**

- The new sessions also read the user's own `CLAUDE.md`, so they had more than the skill alone.
- In step 7 the session had the permission to write everywhere. Whether Claude asks before it writes from a worktree into the main folder was not seen.
- The answer was not sent back to the sessions of steps 6 and 7. Steps 3 and 4 show that part.
