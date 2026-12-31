# Guided tests: facts for the design options

## What the user wants

- Backlog: Graspmark leads the user through a manual check, step by step, with "OK", "Something else" and a comment for each step. The outcome is written into the file, and Claude reads it.
- Answers of the user, 2026-12-30, round 1:
  - The user would run the checks if they were this easy. Remark, translated: "if possible Claude should do it, but several times a human check was justified".
  - The first version has a bridge, not only the file. The remark "MCP = bridge?" shows that the word was not explained well.
  - "Something else" does not send by itself. The user writes a comment and presses "Send", at any step.
  - The feature branch starts from commit `5de5e7d` (branch `bug/send-pause-gap`).
- Long-term goal of the user: a supercharged chat window with comments and MCP (Milestone 3 of `project-starting-spec.md` plans a bridge with six tools for comments).

## How it works today

- Claude writes `manual-check.md` as a table (step, action, expected) and an outcome in prose. The steps are repeated in a question file or in the chat, and the user answers in words.
- A file with a done box (`<!-- graspmark:send -->`, `src/doneBox.ts`) has a "Send" button in the formatted view. After a countdown of 5 seconds the host ticks the box and saves (`src/sending.ts`, `sendDocument`).
- Emptying the box again is a pause (`Pause` in `src/sending.ts`).
- `claude-plugin/skills/graspmark/scripts/question-file.sh` and `.ps1` watch the file in the background of the Claude Code session: `written`, `watch`, `take`, `finish`. They need no VS Code.
- The user has to open a new question file by hand, once. After that it stays open in its tab, and its text follows the file.
- The extension joins unsaved text with newer text of the file (Milestone 1d, `src/fileSync.ts`), so Claude and the user can write the same file.
- The extension starts with VS Code (`onStartupFinished` in `package.json`) and watches question files in the open folders (`src/vsCodeQuestions.ts`). It opens no port and makes no network request.
- One VS Code window has one extension host. Several windows can be open.
- The page and the host exchange typed messages (`src/messages.ts`). Buttons on blocks exist for code blocks (`src/editor/codeButtons.js`).

## Limits

- No document text in logs. No network request by the extension (starting specification, "File safety and privacy"). The planned bridge listens on `127.0.0.1` only, with a random port and a token, and stays off in untrusted workspaces.
- Testing Graspmark with Graspmark: a test copy of VS Code can run beside the user's own one, and a page must not open in the wrong one.
- The file must read well without Graspmark.

## Claude Code and MCP

From <https://code.claude.com/docs/en/mcp.md>, read on 2026-12-30:

- MCP is the protocol through which Claude gets tools from another program, the MCP server. A `stdio` server is a small program that Claude Code starts for each session. An `http` server runs on its own at a fixed address.
- A tool call in the main conversation that takes more than 2 minutes goes to the background. Claude gets the result when the call ends.
- A call without a response or a sign of progress fails after 30 minutes on `stdio` and after 5 minutes on `http`. The total limit is about 28 hours.
- If an `http` server cannot be reached at the start of a session, Claude Code tries again up to three times and then marks it as failed.
- A server that pushes messages to Claude by itself (channels) is a research preview and needs a special start flag.
