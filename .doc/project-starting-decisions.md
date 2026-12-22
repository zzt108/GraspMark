# Decisions

One entry for each important choice, newest last: what was decided and why.

| Date | Decision | Reason |
| --- | --- | --- |
| 2026-12-22 | Build on Adam Rose's extension | It is open source and already has a working formatted editor |
| 2026-12-22 | Standalone repository, not a GitHub fork | GitHub does not count commits made in a fork on the author's profile |
| 2026-12-22 | Repair file handling before adding features | The original can overwrite outside edits and damages valid Markdown |
| 2026-12-22 | PlantUML before comments | Claude already writes PlantUML into Markdown files, so it is useful at once |
| 2026-12-22 | Render PlantUML with `@plantuml/core` | It runs locally and needs neither Java nor a server |
| 2026-12-22 | Store comments in the Sidemark format | It is an open format, so other tools can read the comments |
| 2026-12-22 | Check every position Sidemark's library returns | It attached a comment on a deleted sentence to an unrelated heading |
| 2026-12-22 | Claude can suggest but never accept, resolve or delete | The person stays in control of the document |
| 2026-12-22 | One bridge for Claude Code and Claude Desktop | Both apps get the same tools and rules |
| 2026-12-22 | Yes and No never change the document | Agreeing in a conversation must not alter a file by accident |
