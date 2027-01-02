# Facts for the design of the cards

## Requirements

- The three wishes in [001 Work dashboard.md](<001 Work dashboard.md>).
- Cards for works that wait for the user or are in progress. Works without progress for 7 days keep their one line.

## Limits and earlier decisions

- The page is Markdown that the formatted view shows, not a panel in the side bar (user, 2027-01-01).
- Not part of the page: buttons, a history of finished works, requests to GitHub, knowledge of `dev-workflow` (user, 2027-01-01).
- One picture at the top, no picture for each work (user, 2027-01-01).
- One estimate and one list of reports for each work (user, 2027-01-01).
- Works under "Claude's turn" keep a fixed order (user, 2027-01-02).
- Claude reports only between two steps; Graspmark cannot ask Claude.

## The code today

- `src/workPage.ts:130` `workPage` writes the whole page as Markdown text. `pageWriter` (`:146`) writes only when the text differs.
- `src/workPage.ts:114` `blocksOf`: for each work a heading `###`, a paragraph, for Claude's turn the estimate, the silence and the reports, then a list with stage, tasks and pull request.
- `src/workPage.ts:116`: reports and estimate are left out for works that wait for the user.
- `src/works.ts:152` `endOf`: an estimate from before the last reading of the answers does not count.
- `src/bridge/progress.ts:122`: each report is added to the record; nothing removes one.
- `src/bridge/dialogue.ts:54`, `:237`: `readAt` is the time of the last `take`. Every `take` sets it, also one without new answers.
- `src/workRecord.ts:28-33`: the record holds stage, reports and end, each with the time at which it was told. No time of the beginning of the work is kept anywhere.
- `src/vsCodeWork.ts:26`: the page is a file in memory that can only be read. VS Code opens it in the formatted view (`:93`). It is looked at again every 3 seconds.
- `src/markdownEditor.ts:233`: the view is told `isOnlyRead` for this page, and nothing else about it.
- `src/editor/diagrams.js:136`: a PlantUML drawing is shown as an image, so a link inside it cannot be clicked.
- `src/editor/guidedSteps.js`, `src/editor/drawnBlocks.js`: an example of parts of a Markdown text that the view draws in its own way.
- `src/editor/styles.css:119`: a quote is drawn with classes on its lines. The view draws no frames around a section.
- `test/features/Work.feature` has 16 rules for the page.
- `src/editor/linkMouse.js`: a link in the formatted view opens with Ctrl+click, because a plain click sets the cursor.
- `src/openLink.ts`, `src/vsCodeLinks.ts`: the host opens the address of a link (file, heading, line, web). They know nothing of the view.
- `src/pageHtml.ts:33`: the formatted view has a strict policy for its content: only scripts with a nonce.
- `src/switchView.ts:59`: the only `createWebviewPanel` today, an empty helper. No `registerWebviewPanelSerializer` exists.
- The bridge can ask Git about a folder (`src/bridge/git.ts`), but reads no remote address. The host has no such code.

## Answers of round 1 (user, 2027-01-02)

- The expected finish stands at every work, not at every task of a list: a time while Claude works, "Claude needs about 40 minutes after your answers" while it waits for the user, "No estimate" if there is none.
- On the card: links, the reports since the last Send (also while it waits for the user), start and estimated end, tasks, stage, how long it has been waiting for the user, a link to the pull request on GitHub (from the settings of Git, without a request), a link to the folder of the project, which opens it in Total Commander.
- Links open with a plain click, as on a web page, not only with Ctrl+click.
- The user looks at the page all the time for information, wants a rich UI, and leans towards a web page of its own. "Work.md" says too little as a name.

## Answers of round 2 (user, 2027-01-02)

- A web page of its own (idea 4). This replaces the decision of 2027-01-01 for a Markdown page.
- The name is "Work Dashboard".
- Not only Claude works: OpenCode, Codex and others can work at the same time. Each card says which harness does the work, also under "Waiting for you", and if possible with a link that switches to it.
- A setting names the program that opens a folder. For the trial: `C:\Users\zzt\OneDrive\Utility\TotalCmd\TOTALCMD.EXE` (it exists, looked up).
- Example Mapping: yes. Spec review: yes, it is a risky change.

## How to name a harness and switch to it (looked up on 2027-01-02)

- Name: every harness sends `clientInfo.name` in the MCP handshake. The bridge does not read it yet (`src/bridge/server.ts:89`).
- Claude desktop app: the installed app (20.12914) contains `claude://code/continue?session=last`. The documentation names no link to an existing Claude Code session. Not tried: whether it takes the id of a session. Commands that Claude starts have this id in `CLAUDE_CODE_HOST_SESSION_ID`; whether the MCP server has it too is not known.
- Claude Code in VS Code: `vscode://anthropic.claude-code/open?session=<id>` is documented.
- OpenCode: its changelog names `opencode://session/<id>` (from a search result, the page was not read). Codex: its documentation names `codex://threads/<id>` (the same). `opencode` is registered on this computer, `codex` is not. Not known: how the bridge learns these ids.

## Trial of 2027-01-02: what each harness tells an MCP server

A small server wrote down the handshake and one call. The user has seen `claude://code/continue?session=<local_...>` open the right session.

| Harness | `clientInfo.name` | Id of the session | Link |
| --- | --- | --- | --- |
| Claude Code 2.1.356 | `claude-code`, title `Claude Code` | variable `CLAUDE_CODE_HOST_SESSION_ID`, `local_` and a UUID, only in the desktop app | `claude://code/continue?session=<id>`, seen working |
| OpenCode 2.7.0 | `opencode`, no title | `_meta` of each call: `ai.opencode/sessionID`, such as `ses_d2887252bffeJiAj1ahSsdBx3n` | `opencode://session/<id>`, not tried |
| Codex 0.164.0-alpha.11.1 | `codex-mcp-client`, title `Codex` | `_meta` of each call: `threadId`, a UUID | `codex://threads/<id>`, not tried; no program is registered for `codex` on this computer |

A program that one harness starts inherits its variables: OpenCode, started from Claude Code, had `CLAUDE_CODE_HOST_SESSION_ID`. So the variable counts only if the name is `claude-code`.

User, round 3: links for all three in this feature.

## Answers of round 4 (user, 2027-01-02)

- Not approved yet, one change: a correction of answers that were sent before does not start the list of reports again. It counts from the first Send for the latest questions.
- Test readers for the rules: yes. For the brief: no.

## Answer of round 5 (user, 2027-01-02)

The specification is approved, with the two columns from 800 pixels on and no network paths. Phase 1b follows.

## Trial of 2027-01-02: a restored webview panel (task 1)

A throwaway extension in the test copy of VS Code 1.151.1, in portable mode on the hidden desktop, closed with "Quit" and started again with the same folder.

- **The tab of a restored panel that is not shown:** the extension sees it in `tabGroups` from its activation on, with its title and its group, and `tabGroups.close` closes it (answer `true`). VS Code has not called the serializer for it. After the next restart the tab is still gone. A new panel then opens in the same group, and there is only one.
- **The type of the panel in its tab:** `input.viewType` is `mainThreadWebview-` and the type of the panel, such as `mainThreadWebview-trial.dashboard`. It is the same for a new and for a restored panel. So compare the end, or take the prefix away.
- **`onWebviewPanel:<type>`** (without the prefix) activates the extension if the restored panel is shown, and the serializer gets the state of `setState`. Without this event and without another one, the extension did not start in 20 seconds. If the restored panel is behind another tab, the event does not activate the extension: also not in 20 seconds. Then only `onStartupFinished` does, which Graspmark has already.
- While the serializer runs, `viewColumn` of the restored panel is 0. The tab names the right group.
- **The old tab `graspmark-work:/Work.md`** closes without its file system (answer `true`, no question to the user), as plain text and in a custom editor, in front and behind another tab. After the next restart it is still gone. The custom editor was the one of the throwaway extension, not the formatted view of Graspmark.
