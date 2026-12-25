# Long-term goals: the two ideas for the critics

Facts: `001 long-term goals.md`. Today's product: a VS Code extension with a formatted, editable view of a Markdown file (CodeMirror 6 in a webview). It has no comments, no bridge and no diagrams yet.

Dropped: C (own chat window: permissions, sessions and tool display built again), E (inside the chat: the same narrow place that the user is not content with). A is part of B.

## B. Claude hands over a page and waits

1. The user talks to Claude Code, in the command line or the Code tab of the desktop app. Graspmark runs in VS Code on a second screen.
2. Claude has a long answer with decisions, a plan or a spec. It calls the tool `review` of a local MCP server ("bridge") with Markdown text or the path of a file. An instruction in the user's settings tells Claude when to do so.
3. The bridge finds the running VS Code window (small file in the home folder with port and token, `127.0.0.1` only). The extension opens the page in the formatted view. Text without a file is saved in a folder of the extension's own.
4. The user reads, with PlantUML drawn, selects passages and writes comments beside them, answers questions with buttons (options that Claude marked in the text), may edit the text itself.
5. "Send" returns one result to the waiting tool call: comments with their quotes, answers, and what was edited. Claude goes on, answers in the threads, and can hand over the next version of the page.
6. While it waits, the bridge sends a sign of life, because Claude Code stops a silent call after 30 minutes. After 2 minutes the call goes to the background, and Claude gets the result when it is there.
7. VS Code not running: the tool says so, and Claude answers in the chat as today. Session closed before "Send": the comments stay in the page, and the user tells Claude to fetch them with a second tool.
8. Comments are stored beside the document in the Sidemark format, held back until "Send".

## D. Guided checks as the first use of B

1. At the end of a feature Claude writes `manual-check.md`: what is tested, the setup, numbered steps with "do", "you should see" and room for the outcome.
2. It hands the page over with B's tool. Graspmark recognises the steps by a plain Markdown form (a task list item with fixed words), so the file also reads well without Graspmark.
3. Each step shows two buttons, "OK" and "Something else", and a comment field, which also takes a pasted screenshot. The picture is saved beside the file. A command block has a "Copy" button.
4. The outcome is written into the file at once: `- [x]`, or the user's words below the step. So nothing is lost when Claude or VS Code stops.
5. "Something else" can send at once, so that Claude looks at the logs while the user is still at this step; the page stays open, and Claude can change the steps that follow. "OK" on the last step sends everything.
6. The user operates the tested program on one screen and has the steps on the other.
7. Built after B's bridge and page, with one more kind of block. Works with the existing `dev-workflow` skill, which writes `manual-check.md` today as a table and in the chat.

## What the critics found (2026-12-25)

"Fixed" means fixed in the idea; no critic has checked the fixes.

| Idea | Finding | Severity | Answer |
| --- | --- | --- | --- |
| B | Needs diagrams, bridge, comment storage and comments in the formatted view; none exists. Not the cheapest | serious | Fixed by starting with F below; the rest is built only if F proves useful |
| B | The desktop app can already open its panes in windows of their own, edit files and comment on lines of a diff (<https://code.claude.com/docs/en/desktop.md>) | serious | Open. Compare in the trial of F |
| B | After 2 minutes the call goes to the background; Claude goes on and may change the page under review | serious | Partly fixed: Claude is told to stop after handing over. A rule, not a guarantee |
| B | Session closed: the user has to ask for the comments | serious | Accepted: a second tool fetches them |
| B | Claude may forget to hand over, or do it too often | serious | Open |
| B | Pages without a file do not fit the place where comments are stored | serious | Fixed: a page is always a file in the workspace |
| B | Several VS Code windows; results above 25,000 tokens | minor | Open |
| D | Depends on everything in B; today's way costs nothing | fatal as a first step | Fixed: comes after B, or as F without buttons |
| D | Claude carried out the last two manual checks, not the user | serious | Open: does the user want to do them, if they were easier? |
| D | "Something else" ends the waiting call, so later clicks reach nobody | serious | Fixed: each send ends one call, and Claude hands the page over again |
| D | Claude and the user write into the same file | serious | Needs Milestone 1d, or saving before each send |
| D | A click ticks a step before Claude has looked at the logs | serious | Fixed: the user's outcome and Claude's judgement are two fields |
| D | Changes the `dev-workflow` skill, which all projects use | serious | Accepted, a change in AiPrompts |
| D | Testing Graspmark with Graspmark can open the page in the wrong window | serious | Open |

## F. The same loop with files only (the cheap start, not seen by a critic)

Claude writes its questions, plan or steps into a Markdown file. The user has it open in the formatted view on the second screen, ticks, writes below the questions, saves, and says "done" in the chat. Claude reads the file and changes it; the view follows at once (Milestone 1b). No bridge and no buttons. Works with version 0.1.4.
