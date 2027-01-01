# Guided tests: the design options and their critics

Facts: [facts.md](facts.md). The user picked C, D and E on 2026-12-31.

Not picked: A (no bridge, only new buttons: the user still opens the page by hand) and B (the bridge only watches the file: too little for comments later).

## The part that all options share

1. Claude writes `manual-check.md` in the feature folder: setup, then numbered steps, each with "do" and "you should see". The form is plain Markdown, so the file reads well without Graspmark. The last line is the done box.
2. Claude carries out the steps that it can, and marks them "checked by Claude" with what it saw. The user can repeat them.
3. Claude calls the tool `hand_over` with the path of the file. The page opens in the formatted view, beside the user's other tabs.
4. Each step for a person shows "OK", "Something else" and a comment field. A click writes the outcome into the file at once, so nothing is lost when a program stops.
5. "Something else" only marks the step. The user writes a comment and presses "Send" at any step. "Send" ticks the done box and saves the file, as today.
6. The waiting tool call ends with the text of the file. Claude's judgement goes into a field of its own. To go on, Claude hands the page over again.
7. Question files use the same tool. The script of today that watches the file stays as a reserve.
8. If the session ends before "Send", the answers stand in the file, and the next session reads them there.

## C. The bridge talks to the extension directly

1. The `graspmark` plugin for Claude Code brings a small Node.js program, the bridge. Claude Code starts one for each session, over `stdio`.
2. When a VS Code window starts, the extension listens on `127.0.0.1` with a random port. It writes a small file into a folder in the user's home folder: port, token, open folders, version, process id. It deletes the file when the window closes.
3. `hand_over(path)`: the bridge reads these files, drops those whose process is gone, and takes the window whose open folder contains the path. With several matches the longest folder wins, then the window used last.
4. It sends `open` with the token. The extension checks the token, the `Origin` header and the trust of the workspace, then opens the page.
5. The bridge keeps this connection open. On "Send" the extension answers through it. On a pause it sends `paused`.
6. While waiting, the bridge reports progress to Claude Code every minute, so that the call is not stopped after 30 minutes.
7. If the window closes, the connection breaks. The bridge looks for a window again. Meanwhile it checks the done box in the file every few seconds, so a "Send" is not lost.
8. No window: the tool answers "Open the project in VS Code first" at once, and Claude uses the script of today.
9. Bridge and extension compare versions with the first message. A mismatch names the one to update.
10. Test copies of VS Code write their files into a folder of their own, set by an environment variable, so a page never opens in the wrong copy.
11. Milestone 3 adds its comment tools as more messages on the same connection, also for unsaved text.

## D. A shared folder as a mailbox

1. The same Node.js bridge as in C, started by Claude Code over `stdio`, but no port and no token.
2. The mailbox is a folder in the user's home folder. Each VS Code window has a subfolder with a file `window.json`: open folders, version, process id, and a time that it renews every 10 seconds.
3. `hand_over(path)`: the bridge finds the window by its open folder, as in C, and ignores windows whose time is older than 30 seconds.
4. It writes a request file (`<id>.json`: `open`, path) under a temporary name and then renames it, so nobody reads half a file.
5. The extension watches its subfolder with `fs.watch`, and also looks every 2 seconds, because file events can get lost. It opens the page and writes an answer file (`opened`, or an error).
6. On "Send" it writes `sent`, on a pause `paused`. The bridge watches for them in the same way, then ends the call.
7. The reader deletes each message after reading. Messages older than a day are deleted at the start of VS Code.
8. No answer to `open` within 10 seconds: the tool says so, and Claude uses the script of today.
9. The messages hold only paths and states, never text of a document. Only the user's account can read the folder.
10. In a workspace that is not trusted, the extension writes no `window.json`.
11. Test copies use a folder of their own, set by an environment variable.
12. Milestone 3 would send comments and unsaved text as files through the same folder, or replace the mailbox by the connection of C.

## E. The extension itself is the MCP server

1. No separate program. The extension runs an MCP server over HTTP on `127.0.0.1` with a fixed port, set once in the settings.
2. The command "Connect Claude Code" shows the line `claude mcp add --transport http ...` with the address and a token, and runs it after the user agrees.
3. Several VS Code windows: the first one takes the port and becomes the main window. The others connect to it and tell it their open folders. If the main window closes, another one takes the port.
4. `hand_over(path)`: Claude Code calls the main window. It opens the page itself, or passes the request on to the window whose folder contains the path.
5. While waiting, the server sends progress every minute, because a silent call over HTTP fails after 5 minutes.
6. On "Send" the call ends with the text of the file. On a pause nothing is sent.
7. VS Code not running when the Claude session starts: Claude Code tries three times, then marks the server as failed. The user connects again by hand with `/mcp`, or Claude uses the script of today.
8. VS Code closed or reloaded during a call: the call fails. The answers stand in the file.
9. Requests without the token or with a browser `Origin` header are rejected. The server is off in a workspace that is not trusted.
10. Test copies of VS Code use another port, or no server.
11. Milestone 3 adds its tools to the same server, with direct access to unsaved text. Claude Desktop needs its own way in, because its planned `.mcpb` file starts a local program.

## What the critics found (2026-12-31)

One critic for each option. "Verified" means checked against the code, the plan or the documentation of Claude Code, by the critic or by the main session.

| Option | Finding | Severity | Answer |
| --- | --- | --- | --- |
| All | "Send" ends the call, so a pause after it reaches nobody. The script of today notices it | serious, verified | Fix S |
| All | "Send" can report success although the save failed (`src/sending.ts`, `trySave`) | serious, verified | Fix S |
| All | A long text can exceed the limit for the result of a tool | minor, suspected | Fix S |
| C | The bridge in the plugin contradicts the plan (fixed folder, "Connect" command), and the user's install routine would not deliver it | serious, verified | Fix C1 |
| C | A file outside the open folders finds no window; question files there work today | serious, verified | Fix C2 |
| C | Cost: server, small files, token, versions, connecting again, looking at the file | serious | Smaller with fix S: no lasting connection |
| C | "Used last" is not in the small file; folders change; a crash leaves the file behind | minor | Fix C2 |
| C | A box ticked in another editor is not noticed | minor, suspected | Fix S |
| D | The window closes or reloads after `opened`: the call hangs for ever | fatal, verified in the sketch | Fix S |
| D | No sign of life to Claude Code, so the call fails after 30 minutes | serious | Fix S |
| D | Comments and unsaved text would lie on the disk as files, or the transport is built twice | serious, verified | Open |
| D | A protocol made by hand: renaming, watching, cleaning up | serious | Smaller with fix S, partly open |
| D | Files outside the open folders; permanent writing every 10 seconds; a crashed window looks alive for 30 seconds | minor | Fix D1 |
| E | The connection lives and dies with VS Code. Without it there is no tool that could say so | serious, verified | Open |
| E | Another program can take the fixed port while VS Code is closed, and get the token | serious, suspected | Open |
| E | Several windows need a second protocol between them | serious | Open |
| E | Claude Desktop needs a second way in | serious, verified | Open |
| E | Scope of the setup, port taken, several test copies | minor | Open |

## The fixes

**S. The file is the only truth about "Send" (all options).**

- The connection between bridge and extension only opens the page. It carries no `sent` and no `paused`.
- The bridge waits by reading the file on the disk about once a second, with the rules of the script of today: the round is known by its heading, and the results are `answered`, `paused` and `replaced`. A failed save leaves the box empty on the disk, so the bridge goes on waiting. Where the tick was made does not matter, and a window that reloads or closes breaks nothing.
- There are two tools. `hand_over(path)` opens the page and waits. `wait(path, heading)` only waits. After `answered` Claude calls `wait` again, and it ends with `paused` or `replaced`, or with `answered` when the user has emptied the box and sent again. This is what the script of today does with a second `watch`. A new session can use `wait` as well.
- `hand_over` refuses a file without an empty done box.
- While waiting, the bridge reports progress every minute.
- The result holds the state, the path and the heading, not the text. Claude reads the file itself.

**C1. Delivery.** The bridge is one bundled script inside the extension's package. The extension copies it to a fixed folder in the user's home folder at each start, if its version is newer. The command "Connect Claude Code" shows `claude mcp add --scope user graspmark -- node <fixed path>` and runs it after the user agrees, once for all projects. So one installation of the extension updates both. A session that already runs keeps its old bridge until it ends; the number of the protocol is checked with each `open`.

**C2. Finding the window.** The small file holds only port, token and process id. The bridge asks each window with a short request: open folders, trusted or not, time of the last focus. A window that does not answer within a second is ignored, and its file is deleted if the process is gone. The longest matching folder wins, then the last focus. For a file outside all folders the window with the last focus is taken. The page is opened with one more short request; no connection stays open. If opening fails, the tool says so and waits all the same, so the user can open the file by hand.

**D1. The mailbox only opens pages.** No renewed time stamp. The bridge writes a request `open` into the subfolder of each window; each trusted window answers with its folders and the time of its last focus. The bridge picks one as in C2 and writes `go`. No answer within 5 seconds: as in C2. Bridge delivery as in C1. The bridge deletes its files when the call ends, and files older than a day at its start.

E gets fix S, but no fix for its own findings.

## What the check of the fixes found (2026-12-31)

One new critic for S, C1 and C2, and one for S and D1.

| Fix | Finding | Severity | State |
| --- | --- | --- | --- |
| S | The fatal finding of D is gone: waiting reads only the disk | | holds |
| S | `wait` does not know the text that was read last, so after `answered` it returns `answered` again at once. A new session has the same problem | fatal, verified | Fails. See below |
| S | `wait` after `answered` holds Claude for 2 minutes, until the call goes to the background. The script of today never blocks | serious, verified | See below |
| S | The script skips line 1 when it looks for the heading, so `manual-check.md` needs a state line as in a question file | serious, verified | The page of a guided test gets a state line |
| S | After a failed save the page still says that it was sent (`src/sending.ts`) | serious for one critic, minor for the other | Goes into the spec. The save state already shows the failed save |
| C1 | Test copies use the real home folder and would overwrite the user's bridge | serious, verified | The environment variable of C.10 also moves the folder of the bridge |
| C1 | A new build with the same version is not copied; `node` can be missing | minor | Goes into the spec |
| C2 | One call cannot report a failed opening and go on waiting | serious, verified | See below |
| C2 | Windows that are not trusted are not left out | minor | Leave them out |
| D1 | Folders of dead windows stay, and each call can wait 5 seconds for them | minor, suspected | Open |

**The proposed way out, not seen by a critic:** the bridge gets one tool, which only opens the page and answers at once: opened, or why not. The script of today does the waiting, as now, with its memory of the text. So fix S needs no new code for waiting, a failed opening is reported at once, and there is only one way of waiting to test. The price: the script is no longer a reserve but the main way, and Claude Desktop, which has no scripts, needs a waiting tool later (Milestone 3 or after it). This differs from the user's answer in round 2, so the user decides.
