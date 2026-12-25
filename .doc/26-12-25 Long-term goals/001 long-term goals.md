# Long-term goals

A brainstorming, not a feature. Its result changes the milestones in `.doc/plans-issues.md`.

- 2026-12-25, user: the long-term goal is to support guided tests, and a supercharged version of the Claude Code chat window, with comments, MCP and so on. Documents are in Git or short-lived chat with Claude Code. Most pictures will be PlantUML diagrams.
- 2026-12-25, user: works more in the Claude desktop app than in VS Code, but is not content with its one-dimensional way to answer. Its side panel has functions like Graspmark's, but is too small and confusing; Graspmark can go to a second screen. Asks whether the Claude Code command line plus Graspmark is possible.

## Facts

- The plan so far (`project-starting-spec.md`): comments beside a document, Claude answers through a local MCP server (the bridge) when the user tells it to check. "Separate chat panel: out."
- Claude Code's documentation, read by a subagent on 2026-12-25: a tool call may wait for a person. Without a set limit it may take about 28 hours; a local server that sends no sign of life for 30 minutes is stopped. In the main conversation a call goes to the background after 2 minutes. <https://code.claude.com/docs/en/mcp.md>
- Pushing messages to Claude by itself (channels, MCP events) is still preview or beta.
- MCP Apps, a server's own window inside the chat: Claude and Claude Desktop show them; for the Code tab of the desktop app, the command line and the VS Code extension it is not documented. <https://modelcontextprotocol.io/docs/extensions/apps>

## Sketches

- **A. Comments on documents (where the user starts a round).** The plan so far. The user comments, then tells Claude in the chat to check the comments.
- **B. Claude hands over a page and waits (who starts a round).** A tool opens Claude's text in Graspmark: a plan, questions, a spec. The user comments on passages, answers questions, presses Send, and everything goes back as the tool's result. The chat stays where it is.
- **C. Our own chat window (who runs Claude).** Graspmark starts Claude itself and shows the whole conversation. Permissions, sessions and the display of tools have to be built again.
- **D. Guided checks only (how wide).** A page of steps with "OK", "Something else" and a comment for each step. The result is written into the file, and Claude reads it.
- **E. Inside the chat (where it is shown).** The page of B appears in the chat window of the Claude app as an MCP App, without VS Code.
