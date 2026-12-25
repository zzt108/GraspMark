# Ctrl+Shift+E does not always switch the view

User, 2026-12-25, with version 0.1.5: "I see 0.1.5 installed in vs code but BUG: skill.md is still not handled." With a click into the text first, the key switches.

## What was measured

In VS Code 1.151.1 with the package 0.1.5, in a profile of its own:

| File | Focus in the text | Focus in the Explorer, the tab or a panel |
| --- | --- | --- |
| in the opened folder | switches | switches in the tries, because the Explorer has the file selected |
| outside the opened folder | switches | can fail: VS Code shows its Explorer instead |

- The name does not matter: `a.md` outside the folder fails like `SKILL.md`.
- The log of VS Code for the key: "matched workbench.view.explorer". Graspmark's condition was false.
- Milestone 1c repaired another cause: `SKILL.md` has the language "Skill", not "Markdown".
- The existing test did not see it. It clicks into the text before the key and uses only files in the opened folder.

## Decisions

- 2026-12-25, user: the switch gets another key, and Ctrl+Shift+E stays with VS Code's Explorer. Asked for a proposal, for example Ctrl+Shift+V, the key of VS Code's preview.
- 2026-12-25: `Shift+Alt+V` ("view") is proposed. Ctrl+Shift+V already pastes as plain text in the formatted view, so it could switch in one direction only. Keys with Ctrl+Alt write signs on a Hungarian keyboard.
- 2026-12-25, user: no review of the plan (Phase 1b); the QA review stays.
- 2026-12-25, user: `Shift+Alt+V` is approved. No Phase 5 and no Phase 6. The QA review (Phase 4) starts later, in a fresh session.
- 2026-12-25, user: Phase 5 and Phase 6 run after all, in subagents, side by side with Phase 4.
- 2026-12-25, user, after the reviews: the key leaves notebooks alone; the command takes the file of the active tab, so program code changes after all; the README names the terminal as an exception; the test is made stronger; the rule gets a new wording; the "Cancel" behaviour goes to the backlog.
