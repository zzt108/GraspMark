# Backups and leftovers (Milestone 1c)

Input: `.doc/plans-issues.md`, Milestone 1c, and `.doc/project-starting-spec.md`, sections "File safety and privacy" and "1. Safe files".

- Backups: "A backup is saved before the extension first writes to a file each day. The last 20 per file are kept, and a command restores them." No check exists yet.
- Images from the web, blocked since Milestone 0b, load after a click. Needs a check.
- Images embedded in the text (`data:`) are drawn again. Since Milestone 1a every image shows as source.
- No test checks pasting as plain text (`plainPaste`).
- `src/messages.ts` holds the types of the messages, but the build does not check the page's script against them; only the editor does.
- That images from `*.vscode-cdn.net` are blocked was seen in Chromium, not inside VS Code. Check it together with loading images after a click.

## Decisions

- 2026-12-25, user: the cheapest backup. Everything that matters is in Git, the rest is short-lived chat with Claude Code. So Graspmark builds no backup of its own and relies on Git and on VS Code's Local History (`facts.md`). This replaces the backup rule of the starting specification.
- 2026-12-25, user: images from the computer are drawn too, without a click.
- 2026-12-25, user: one click loads all images from the web of the document, until the view is closed.
- 2026-12-25, user: Example Mapping yes. Most pictures will be PlantUML diagrams (Milestone 2), so images stay simple here. The long-term goals get a brainstorming of their own.
- 2026-12-25, user: the rules are approved. No spec review (Phase 1b) and no test reader.
