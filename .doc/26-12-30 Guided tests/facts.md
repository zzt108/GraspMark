# Guided tests: facts for the design options

## What the user wants

- Backlog: Graspmark leads the user through a manual check, step by step, with "OK", "Something else" and a comment for each step. The outcome is written into the file, and Claude reads it.
- Answers of the user, 2026-12-30, round 1:
  - The user would run the checks if they were this easy. Remark, translated: "if possible Claude should do it, but several times a human check was justified".
  - The first version has a bridge, not only the file. The remark "MCP = bridge?" shows that the word was not explained well.
  - "Something else" does not send by itself. The user writes a comment and presses "Send", at any step.
  - The feature branch starts from commit `5de5e7d` (branch `bug/send-pause-gap`).
- Answers of the user, 2026-12-31, round 2:
  - The critics look at three sketches: C (direct connection), D (shared folder as a mailbox) and E (the extension itself is the MCP server). The user took the tick off B, although it was recommended.
  - Claude carries out in advance the steps that it can. They show as done ("checked by Claude"), and the user can repeat them. Buttons only on steps that need a person.
  - The bridge also carries question files. The watching script stays as a reserve.
- Answers of the user, 2026-12-31, round 3:
  - The bridge is option C, the direct connection.
  - The bridge also waits for "Send". The script is only a reserve. (The user did not take the recommendation that the script does the waiting.)
  - The proposed form of a step is accepted.
  - `spec.md` gets rules with examples.
  - Remark: can the "TTS task in the backlog" be a part of this? And which functions does the MCP server touch, "it could be very many"? On 2026-12-31 no entry about TTS or reading aloud was found in the backlog of this repository or of the others in `C:\Git`.
- Answers of the user, 2026-12-31, round 4:
  - The first version of the bridge has all four functions: opening a page, waiting for "Send", checking a question file, state line and sound.
  - Remark, translated: "There is a problem with the finished line now, it is very confusing. It sets the file to finished before the merge, although the merge is still a pending question."
  - The spoken signal is a part of this feature. Remark, translated: "The last sound for a new question (it can be the first or the second) could be the project's name and the number of the dialogue, with TTS. Configurable, default TTS." This replaces the decision in `26-12-31 Question sound outside the workspace/spec.md` that it is a feature of its own.
- Answers of the user, 2026-12-31, round 5:
  - The signal says the number of the question file. Remark, translated: "The number of the round should begin again with each PR. The file contains the PR number and the round number."
  - Accepted: the steps are a round in the question file, and hidden signs mark the buttons.
  - The specification is not approved yet, because of the remark. Two fresh AI readers check the rules and the brief.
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

## The planned bridge

From `.doc/project-starting-spec.md`, "The bridge" and "File safety and privacy". Nothing of it is built.

- One bridge for Claude Code and Claude Desktop, a local process over `stdio`, started by the Claude app. Milestone 3 adds tools such as `read_document` (with unsaved text), `reply` and `suggest_edit`.
- It finds the VS Code windows through small files in the home folder, each with a random port and a token, readable only by the user.
- The extension listens on `127.0.0.1` only. It rejects requests without the token or with a browser `Origin` header.
- Without a window, every tool answers "Open the document in VS Code first".
- Bridge and extension compare their version numbers.
- The bridge script is copied to a fixed folder, so that an update of the extension does not break the connection.
- The bridge is off in a workspace that VS Code does not trust.

## More about the code

- `package.json`: VS Code 1.150 or newer. The extension registers no URI handler and opens no server today.
- `src/vsCodeQuestions.ts`: a file watcher of VS Code for `*-dialogue*.md`, and a repeated look at files outside the open folders. Each window has its own watcher.
- `claude-plugin/` is a Claude Code plugin with the `graspmark` skill. It has no MCP server yet.
- The user's own `Code.exe` is marked "run as administrator" and does not start from a Claude session (`CLAUDE.md`).

## Waiting in the bridge

From <https://code.claude.com/docs/en/mcp.md>, read on 2026-12-31:

- An MCP task is a job that the server runs by itself. The tool call returns at once, and Claude Code follows the job by asking for its state. It has no time limit by default. A `stdio` server can offer tasks.
- Needed: Claude Code 2.1.304 in the terminal, 2.1.331 in VS Code and in the desktop app, protocol revision 2026-07-28, and a session that fetches feature flags.
- When the task ends, a line appears in the transcript, and the page says "Ask Claude for the result". So it is not clear whether Claude goes on by itself. This needs a trial.
- Without tasks, a call in the main conversation goes to the background after 2 minutes, and Claude gets the result when it ends. Calls from subagents do not go to the background.

What the script remembers (`question-file.sh`): the text without its first line, at `written` and at `take`. "Answered" means a ticked box and a text that differs from the remembered one. The bridge needs the same memory, on the disk, so that it also works after a restart.

## Voices

Checked on the user's computer on 2026-12-31. The speech of Windows that PowerShell reaches (`System.Speech`) has three voices: Hazel (British), David and Zira (American). The Hungarian voice Szabolcs exists only in the newer speech of Windows, which `System.Speech` does not list. Both work without a network.

## Answers of round 7 (2026-12-31)

- The signal may come some seconds before the page.
- All findings of `spec-review.md` are repaired as proposed there, and Phase 2 follows.
- Principle of the user: every deterministic task is done by the bridge and the extension.
- Where the page opens while the user types: not answered, asked again in round 8 with sketches.

## Answers of round 8 (2026-12-31)

- While the user types, a new page opens beside the page of the user.
- The bridge writes the state line, counts the rounds, returns the answers and lists the steps.
- The user: the skill is the weak link, because the AI has to interpret it. The MCP server and the extension are deterministic. They tell the AI how they work, and the AI uses them that way.
- Question of the user: what happens later with two question files, and where does the dialogue go on? Proposal: `spec.md`, "The place of a dialogue".

## Answers of round 9 (2026-12-31)

- A dialogue belongs to a piece of work and stays in its file. No file is the main one.
- A finished file says clearly how the work ended: no stale, obsolete content.
- The specification is approved. Its new parts are reviewed before Phase 2.

## Answers of round 10 (2026-12-31)

- A question file that is already open on a covered tab opens a second time beside the page in which the user types.
- Claude may finish a round that was never sent, if the user has not touched the file. The closing page says why.
- All findings of the second review are repaired as proposed. The repaired specification is approved, and Phase 2 follows. No third review.

## Trial of the bridge (2026-12-31)

- **SDK:** `@modelcontextprotocol/sdk` 1.32.3 with zod 4.6.7. `npm install` reported no known vulnerabilities.
- **TypeScript 4.5.4** of the root cannot read the types of zod 4: syntax errors, also with `skipLibCheck`. TypeScript 5.9.3 of `test/` accepts them with `module` `node16`.
- **esbuild** 0.28.2 of the root bundles the trial server into one file of 1.3 MB, not minified. The server answers over stdio.
- **Window of an administrator:** from a process without these rights, `process.kill(pid, 0)` gives `EPERM` for each VS Code window of the user, and `ESRCH` for a process that does not exist. A file in the storage folder of Graspmark that belongs to the group Administrators can be read.
- **Terminal:** `claude` is not on the PATH. The VS Code extension of Claude Code 2.1.358 brings the program along.

**Waiting, from the log of the trial** (Claude Code 2.1.358, plain calls with progress every minute; the client declares no support for MCP tasks):

- **Desktop app, finished:** a call never went to the background, also not after 35 minutes. Claude is held until the call ends, so two calls cannot run at the same time. After 3, 5 and 35 minutes Claude went on by itself 3 to 6 seconds after the end. Nobody typed anything. Not tried: what happens if the user writes a message during the wait.
- **Terminal, finished:** each call went to the background after 2 minutes. Claude worked while two waits ran, and went on by itself 2 seconds after the end, also after 35 minutes. After the end of an old wait (`replaced`) it wrote nothing into the log, as told.
- **What follows:** in the desktop app a waiting tool holds Claude, so Claude could not notice a correction while it works. A command in the background, as the script is started today, does not hold it.

The problems of the user during this trial, their causes and the proposed repairs: [problems.md](problems.md).

**Newer TypeScript, tried without changing the project (2026-12-31):**

- 5.9.3 (already in `test/`): no type error in the root, the page and the tests, with the settings as they are.
- 6.0.3 and 7.1.2 (the newest): `test/` and the page pass. The root needs `moduleResolution` `bundler`, `module` `preserve` and `types` `node`; then one error is left, in TypeScript's own `lib.esnext.intl.d.ts`. Its cause was not looked for; the old `@types/node` 12 is a suspect. Only the type check was tried, not webpack.
- The newest `@typescript-eslint/parser` (8.79.0) allows TypeScript from 4.8.4 to below 6.1, and needs ESLint 8.57 or newer; the project has ESLint 7 and parser 4.33. So the lint does not support 7.1.2 yet.
- `ts-loader` 10.0.1 asks for TypeScript 7.1.2 or newer. The installed 7.0.5 accepts any version by its declaration.

## The test runner (2026-12-31)

- It takes a line of a rule's description that begins with "When", "Then", "And", "But" or "Given" for a step.
- `npm test -- -t <word>` also filters single steps, so a word that stands only in some steps gives false red results. Filter by the name of a rule or feature.
