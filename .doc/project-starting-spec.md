# Graspmark: project specification

Dec 22, 2026 · Zsolt Toth

## Summary

**Goal:** make it easier for people and AI to communicate, and reduce cognitive debt. Cognitive debt here means text and decisions a person has accepted from AI without really understanding them.

Graspmark builds on Adam Rose’s open-source Markdown Editor for VS Code and adds a review layer. You comment on a passage, Claude Code or Claude Desktop answers in the thread or suggests a rewrite, and nothing changes in the file until you accept it. PlantUML code blocks also show as diagrams.

Five decisions shape the design:

1. **The Markdown text is the only master copy.** Comments, suggestions and diagrams attach to it. The formatted view is a window onto it.
2. **File handling is repaired before any feature is added.** The current extension can overwrite outside edits and strips parts of valid Markdown.
3. **Comments work in the plain-text editor first.** VS Code has a built-in comment interface there, so the Claude loop can be proven before the harder formatted view.
4. **Comments use an existing open format.** Sidemark supplies the file format and the code for finding passages again, so this project does not invent its own.
5. **Everything runs locally.** Only the text Claude reads leaves the machine, through the user’s own Claude account.

The spec is written so each milestone can be handed to Claude Code as one job, with checks that decide whether it is finished.

## Starting point

The fork supplies a working toolbar, theme matching and a CKEditor setup, but its file handling has to be rewritten. The base is [adamerose/vscode-markdown-wysiwyg](https://github.com/adamerose/vscode-markdown-wysiwyg), version 0.7.7, last commit 3 September 2023. It has about 450 lines of its own code around CKEditor 35.4.0. A newer build, 0.7.10, is published, but its source is not in the public repository.

Findings from reading the code and running its editor in Chrome on 22 December 2026:

| Finding | Effect | Where |
| --- | --- | --- |
| Outside changes are logged but never sent to the formatted view | The next keystroke writes the old text over Claude’s edit | `src/markdownEditor.ts`, change listener |
| Every edit replaces the whole file, after a full Prettier pass | Untouched paragraphs change, so git diffs become noise | `updateTextDocument` |
| The first edit after some saves is ignored | That keystroke reaches the file only with the next one | `suppressNextDataChangeEvent` |
| Saving any file refreshes every open formatted view | Unneeded reloads | save listener |
| Full document text is written to the console | Private text ends up in logs | several `console.log` calls |
| It is the default editor for every `.md` file | People meet the risky view without choosing it | `package.json`, `priority` |

Of 25 small Markdown samples opened and written back, 4 came back unchanged. Some changes were only style, such as `*` bullets becoming `-`. These lost or damaged content:

- **Removed:** HTML comments, inline HTML tags, task-list checkboxes, table alignment, link and image titles.
- **Broken:** YAML front matter lists, footnotes, reference links, inline math, `[[wiki links]]`.
- **Changed meaning:** a list with blank lines between items became plain paragraphs, and ordinary line wraps became forced line breaks.
- **Lost label:** `plantuml` and `mermaid` code blocks lost their language tag, so no renderer could recognise them afterwards.

## Scope

Version 1 covers the full loop of comment, answer, suggest and accept, plus PlantUML.

| Feature | Release | Note |
| --- | --- | --- |
| Safe editing in the formatted view | Version 1 | Needed before anything else is usable |
| Comment threads with Claude | Version 1 | Both editor views |
| Claude Desktop connection | Version 1 | Same tools as Claude Code, installed with one file |
| Suggested rewrites with Accept and Dismiss | Version 1 | Word-level difference shown |
| “I don’t get this”, Yes and No buttons | Version 1 | One-click replies that never change the document |
| PlantUML diagrams | Version 1 | Rendered locally, no Java |
| Private notes and highlights | Version 1 | Never offered to Claude |
| Hold comments until ready | Version 1 | Same purpose as Tandem’s Solo mode |
| Comments pushed to Claude automatically | Later | Depends on preview features in Claude Code |
| Colours showing who wrote what | Later | Needs reliable edit tracking first |
| Mermaid diagrams | Later | Can reuse the PlantUML block design |
| Separate chat panel | Out | Claude Code and Claude Desktop already have one |
| Real-time editing by several people | Out | A different product |
| Local AI models, `.docx` files | Out |  |

## Features and behaviour

### Comments

- Select text and press the comment button or its shortcut. An empty comment cannot be posted.
- The passage is highlighted. The thread appears beside it in the formatted view, and as a VS Code comment in the plain-text editor.
- Each thread shows its author, time, replies and one status: open, answered or resolved.
- Only the user can resolve, reopen or delete a thread.
- A side list shows all threads in the file, filtered by author and status. Clicking one scrolls to its passage.

### Quick buttons

These keep understanding as easy as accepting, which is the point of the product.

**I don’t get this**

- It appears on any selected passage and under every message from Claude. One click posts the question, and the user can add what is unclear.
- Claude explains in the same thread, in simpler words and with an example. It does not suggest a rewrite unless asked.
- Pressing it again on an explanation asks for a different approach, not the same words again.

**Yes and No**

- They appear only when Claude asks a question it has marked as yes-or-no. One click posts the answer as a normal reply. Typing an answer stays possible.
- Yes never changes the document. Suggestions keep their own Accept and Dismiss buttons, so agreeing in a conversation cannot alter a file by accident.

In version 1 Claude checks comments on request, so a click does not bring an instant answer. The thread shows “Waiting for Claude”, and the status bar counts the waiting threads.

### Suggested rewrites

- A suggestion holds the original passage, the replacement and a one-line reason.
- Removed and added words are marked. The file does not change while a suggestion is pending.
- **Accept** applies the replacement as one step that Undo reverses. **Dismiss** closes it and keeps it in the thread’s history.
- If the original passage has changed since, the suggestion is marked out of date and Accept is disabled. The user can ask Claude for a new one.
- There is no “accept all” in version 1.

### Private notes and highlights

- A note looks different from a comment and carries the label “Only you”.
- A note can be turned into a comment. The reverse is not offered once Claude could have read it.

### Holding comments

- A status-bar switch has two positions: **Share** and **Hold**.
- On Hold, new comments and replies are saved but not visible to Claude. The bar shows how many are waiting.
- Switching to Share releases them together.

### PlantUML

- A code block tagged `plantuml` or `puml` shows as a diagram in the formatted view. Clicking it opens the source beside the diagram.
- The diagram updates about half a second after typing stops. While the source has an error, the last good diagram stays visible, dimmed, with the message under it.
- A block without `@startuml` is wrapped for rendering only. The file is not altered.
- Diagrams follow the light or dark theme.
- Comments attach to lines of the diagram’s source, or to the whole block. Claude can suggest changes to the source, and the user sees both diagrams before accepting.
- Including local files or web addresses with `!include` is not supported in version 1. The block shows a plain message saying so.

## Architecture

A review engine inside the extension owns all comments and edits, and both editor views talk to it.

```plantuml
@startuml
title The review engine owns comments and accepted edits

rectangle "VS Code extension" {
  rectangle "Formatted view\nCKEditor, PlantUML diagrams" as formatted
  rectangle "Plain-text editor\nbuilt-in comment threads" as plain
  rectangle "**Review engine**\nfinds passages again, keeps threads and suggestions,\nchecks versions, applies accepted edits" as engine
}
file "Markdown file\nthe only master copy" as md
file "Review data\nSidemark files" as review
rectangle "MCP bridge\nlocal, token protected" as bridge
rectangle "Claude Code or Desktop\nstarted by the user" as claude

formatted <--> engine
plain <--> engine
engine <--> md
engine <--> review
engine <--> bridge
bridge <--> claude
claude <..> md : Claude Code can also\nedit files directly
@enduml
```

Claude Code can also edit files without the bridge, so the engine must treat outside edits as normal and never overwrite them.

| Part | Responsibility | Technology |
| --- | --- | --- |
| Review engine | Anchors, threads, suggestions, version checks | TypeScript and Sidemark’s library, no VS Code imports, so it can be tested alone |
| Host adapter | Files, commands, status bar, plain-text comments | VS Code extension API |
| Formatted view | Editing, highlights, thread cards, diagrams | CKEditor 5 in a webview |
| Diagram renderer | PlantUML source to SVG | [`@plantuml/core`](https://www.npmjs.com/package/@plantuml/core) |
| MCP bridge | Gives Claude Code and Claude Desktop their tools | Node.js, stdio, official MCP SDK |

### Editing block by block

This replaces the current whole-file rewrite.

1. The host parses the Markdown into top-level blocks with exact start and end positions, using a parser that keeps source positions, such as `remark`.
2. It sends the formatted view a document version and the list of blocks.
3. When the user edits, the view returns only the changed blocks and the version they were based on.
4. The host checks the version, then replaces only those characters. All other bytes stay as they were.
5. If the version is out of date, the host rebases the edit when the blocks do not overlap. Otherwise it keeps both texts and asks the user.
6. Any change made elsewhere is sent to the view straight away, without moving the cursor.

Blocks the formatted view cannot reproduce exactly are shown as raw source cards. This covers front matter, HTML, footnotes, link definitions and maths. The user can edit them as text, and they are never converted.

Prettier runs only from an explicit “Format document” command.

### PlantUML rendering

- Bundle `@plantuml/core` 1.2026.10 with the extension. It needs neither Java nor a server. The two required files add about 4.7 MB before compression.
- Tested in Chrome under a strict page policy: sequence and activity diagrams rendered without extra rights. Class diagrams needed `'wasm-unsafe-eval'` in the script policy, because their layout engine is WebAssembly.
- Load it on the first PlantUML block, not at start-up. Render only visible blocks and cache results by source text and theme.
- Syntax errors come back as an error picture through the success route, not as an exception. The renderer must detect this, or it will treat errors as good diagrams.
- Show the SVG as an image, not as inline page markup, so nothing inside a diagram can run.
- Run it in a background worker if the webview allows it, with a 10-second limit per diagram.
- Add `plantuml` and `puml` to the editor’s code languages. Otherwise the tag is lost on save.

## Comment storage and anchoring

Comments live beside the document in the open Sidemark format, also called [MRSF 1.0](https://github.com/wictorwilen/MRSF/blob/main/MRSF-v1.0.md). Sidemark’s own library reads and writes the files and finds passages again. This project adds the safety rules around it.

Using the format means the same comments also open in Sidemark’s VS Code extension, its command-line tool and the [Obsidian plugin](https://github.com/coddingtonbear/obsidian-sidemark).

### Where data is stored

| Data | Location | Reason |
| --- | --- | --- |
| Threads and suggestions | `.reviews/<path of document>.review.yaml` in the workspace | Standard Sidemark location when a review folder is set |
| Held comments | VS Code’s private extension storage | Must not reach Claude before release |
| Private notes and highlights | VS Code’s private extension storage | Claude Code can read any file in the workspace |
| Backups | VS Code’s private extension storage | Keeps the workspace clean |

- On the first comment in a workspace, the extension creates `.mrsf.yaml` with the line `sidecar_root: .reviews`. This is how Sidemark tools find the folder.
- If the workspace already has a `.mrsf.yaml`, or review files next to its documents, the extension keeps that layout.
- `.reviews/` is added to `.gitignore` by default. A setting turns that off for people who want comments in git.
- Releasing a held comment moves it from private storage into the review file.

### Record format

This example holds a comment, Claude’s reply and a suggestion. It passes Sidemark’s strict validation.

```yaml
mrsf_version: "1.0"
document: docs/plan.md
comments:
  - id: 1d3c72b0-5b0e-4c3a-9a51-0f6f3a0f2c11
    author: Zsolt
    timestamp: "2026-12-22T14:47:00Z"
    text: "Is this still true?"
    resolved: false
    line: 7
    end_line: 7
    start_column: 0
    end_column: 18
    selected_text: "We ship on Friday."
    x_prefix: "## Risks\n\n"
    x_suffix: "\n\nCosts may rise."
  - id: 7e0b1c94-2f7d-4a55-8f0e-6f3b1f7f9d02
    author: Claude (claude-desktop)
    timestamp: "2026-12-22T14:48:10Z"
    text: "The plan further down says Monday, so this looks out of date."
    resolved: false
    reply_to: 1d3c72b0-5b0e-4c3a-9a51-0f6f3a0f2c11
  - id: 90c2f5aa-61c1-4f0e-b9a7-3f6f6a1f4e03
    author: Claude (claude-desktop)
    timestamp: "2026-12-22T14:48:30Z"
    text: "Matches the date used later in the plan."
    type: suggestion
    resolved: false
    line: 7
    end_line: 7
    start_column: 0
    end_column: 18
    selected_text: "We ship on Friday."
    x_suggestion:
      replacement: "We ship on Monday."
```

| This spec says | Stored as |
| --- | --- |
| Thread | A comment without `reply_to`, plus every reply under it |
| Open or resolved | `resolved` on the first comment |
| Answered | Not stored. True when the last message is from Claude |
| Suggestion | `type: suggestion` with `x_suggestion.replacement` |
| Accepted or dismissed | `x_suggestion.result`: `accepted` or `declined` |
| Text around the passage | `x_prefix` and `x_suffix`, up to 20 characters each |
| Yes-or-no question | `x_graspmark_ask: yes_no` on Claude’s message |

The Sidemark standard has no field for replacement text yet. The three `x_` fields follow the Obsidian plugin, so suggestions work there too. Other Sidemark tools keep the fields but do not show an Accept button.

Fields this extension does not know must be kept unchanged when a file is saved.

### Finding the passage again

Use `@mrsf/cli`, pinned to 0.8.0, and its browser-safe part inside the review engine. Never use its answer without the checks below. In a test on 22 December 2026, a comment on a deleted sentence was attached to an unrelated heading and still reported as “anchored”.

1. While the file is open, shift every anchor using VS Code’s exact change events.
2. After an outside change, ask the library for the new position and compare the text found there with `selected_text`.
3. **Same text, and at least one side of the surrounding text still matches:** attach the comment.
4. **Same text, but both sides differ:** attach it and mark the thread “check position”. This catches a repeated sentence whose original copy was deleted.
5. **Similar text, reported as a fuzzy match with a score of 0.6 or higher:** attach it and mark the thread “passage changed”.
6. **Position reported only as a line fallback, or a lower score:** do not trust it. Search the whole file for one exact match. If there is one, attach the comment there and mark it “check position”.
7. **Otherwise:** move the thread to a **Detached** list with its original quote. The user can attach it again by selecting text.

`selected_text` keeps the user’s original words. When the passage has changed, the current words go in `anchored_text`, as the standard asks. A comment must never sit on a doubtful match without a visible mark.

## Claude connection

Claude Code and Claude Desktop use the same small local MCP server, called the bridge. Claude can comment and suggest, but it has no tool to accept, resolve or delete.

| Tool | Input | Result |
| --- | --- | --- |
| `list_documents` | none | Markdown files open in every VS Code window, each with an id and a count of waiting threads |
| `list_threads` | document (optional), status | Threads waiting for an answer, with quote and nearby text |
| `read_document` | document | Current text including unsaved changes, plus a version number |
| `reply` | thread, text, yes-or-no question (optional) | Adds a reply, which marks the thread as answered |
| `add_comment` | document, version, quote, text, yes-or-no question (optional) | Starts a thread on a passage |
| `suggest_edit` | document, version, quote, replacement, reason, thread (optional) | Adds a pending suggestion |

Rules for every tool:

- A quote that matches nothing or more than one place returns an error saying which, so Claude can send a longer quote.
- An outdated version returns an error with the new version number.
- Held comments and private notes are never returned, and their existence is not mentioned.
- The three reading tools are marked as read-only, so Claude apps can tell them from the writing tools.
- The author is recorded as `Claude (claude-code)` or `Claude (claude-desktop)`, from the name the app gives when it connects.
- The server’s instructions tell Claude to use `suggest_edit` rather than its own file editing for documents under review.

Sidemark’s own MCP server, `@mrsf/mcp`, is not used in the product. It lets the AI resolve and delete comments, and it reads the saved file unless it is given the unsaved text.

### The bridge

1. The Claude app starts the bridge as a local process over stdio.
2. The bridge finds running VS Code windows through small files in the user’s home folder. Each holds a random port and token and is readable only by the user.
3. The extension listens on `127.0.0.1` only. It rejects requests without the token, or with a browser `Origin` header.
4. If no window is found, every tool answers “Open the document in VS Code first” and does not fail silently.
5. Bridge and extension compare version numbers when they connect. A mismatch gives a message that says which one to update.

### Differences between the two apps

|  | Claude Code | Claude Desktop |
| --- | --- | --- |
| Installation | `claude mcp add` command | An `.mcpb` file, installed by double-clicking |
| Which project | The folder it was started in | Any open VS Code window, found with `list_documents` |
| Reading the document | Through the bridge or directly from disk | Through the bridge |
| Changing files itself | Possible, so outside edits must be safe | Not through this connection |
| Best for | Work that also touches code | Writing and discussing a document |

### Connecting Claude Code

A “Connect Claude Code” command shows the exact `claude mcp add` line and runs it only after the user agrees. The bridge script is copied to a fixed folder, so extension updates do not break the connection.

### Connecting Claude Desktop

The bridge is packed as a [desktop extension](https://claude.com/docs/connectors/building/mcpb), a single `.mcpb` file. Claude Desktop on Windows and macOS includes Node.js, so the user installs nothing else.

1. The build runs `mcpb pack` and places the file inside the VS Code extension.
2. A “Connect Claude Desktop” command opens that file. Claude Desktop shows its own install screen, and the user confirms there.
3. The user asks Claude Desktop, for example, “Check my comments in the open document”.
4. Replies and suggestions appear in VS Code within one second.

This manifest passes Anthropic’s `mcpb validate` check:

```json
{
  "manifest_version": "0.3",
  "name": "graspmark",
  "display_name": "Graspmark",
  "version": "1.0.0",
  "description": "Answer comments and suggest edits in Markdown files open in VS Code",
  "author": { "name": "Zsolt Toth" },
  "license": "GPL-3.0-only",
  "server": {
    "type": "node",
    "entry_point": "server/index.js",
    "mcp_config": {
      "command": "node",
      "args": ["${__dirname}/server/index.js"]
    }
  },
  "compatibility": {
    "platforms": ["darwin", "win32"],
    "runtimes": { "node": ">=20" }
  }
}
```

For development, the same bridge can be added by hand under `mcpServers` in `claude_desktop_config.json`, followed by a full restart of Claude Desktop. The extension must never edit that file itself.

### How Claude learns about new comments

Version 1 is on request in both apps: the user tells Claude to check the comments. In Claude Code, a supplied `/graspmark` command does the same. This uses only stable features.

Automatic delivery comes later and only for Claude Code, because both routes are still changing as of 22 December 2026:

- [Channels](https://code.claude.com/docs/en/channels-reference) are a research preview. A home-made channel needs the `--dangerously-load-development-channels` flag at each start.
- [MCP events](https://claude.com/changelog/mcp-event-subscriptions-in-claude-code) are an opt-in beta needing Claude Code 2.1.345 or later.

## File safety and privacy

These rules apply to every milestone, and a failure of any of them blocks a release.

- Opening and closing a file without editing leaves it byte-for-byte identical, including line endings and the final newline.
- An edit to one block changes only that block.
- No outside change is ever overwritten without the user seeing both versions.
- A backup is saved before the extension first writes to a file each day. The last 20 per file are kept, and a command restores them.
- Review data is written to a temporary file and then renamed, so a crash cannot leave half a file.
- A review file that cannot be read is set aside and reported, never replaced with an empty one.
- Renaming or moving a document inside VS Code moves its comments too.
- There is no telemetry, no network request by the extension, and no document text in logs.
- Comment text is displayed as plain text or cleaned Markdown, never as live HTML.
- Links and images from the web load only after a click.
- In a workspace that VS Code has not been told to trust, the bridge stays off.

**Limit to state in the README:** private notes are kept out of the workspace and out of every tool, but Claude Code runs as the same computer user. If it is given permission to read outside the workspace, the extension cannot stop it.

## Milestones

Build in this order. Each milestone ends with checks that must pass before the next one starts.

### 0. Clean base

Create a standalone repository that keeps the original history and licence. Then rename the extension and modernise the build. Update CKEditor to the current release while there is little custom code to migrate. Change the extension’s identifiers so it can sit beside the original, and make it an optional editor for `.md` files, not the default.

- [ ] One command builds an installable `.vsix` file
- [ ] Unit tests and a VS Code integration test run on Windows, macOS and Linux
- [ ] The 25-sample Markdown test set is in the repository and reports its current failures
- [ ] Document text no longer appears in any log

### 1. Safe files

Build block-by-block editing, raw source cards and backups.

- [ ] All 25 samples, plus at least 20 real documents, open and close unchanged
- [ ] Editing one paragraph changes only that paragraph in `git diff`
- [ ] With a file open in the formatted view, an outside edit appears within one second, and typing afterwards keeps both changes
- [ ] The first keystroke after a save reaches the file
- [ ] The same tests pass with Windows line endings

**Decision point:** if CKEditor cannot meet these checks, replace it with another formatted editor now. No later part depends on it yet.

### 2. PlantUML

This comes early because Claude already puts PlantUML blocks in the Markdown files it writes. It needs only milestone 1.

- [ ] Sequence, class, activity, component and state diagrams render with the network switched off
- [ ] The `plantuml` tag and the source stay unchanged after saving
- [ ] A syntax error shows its message and keeps the last good diagram
- [ ] Ten diagrams in one file do not block typing
- [ ] A diagram containing a script or an outside link cannot run or load it

### 3. Comments and Claude in the plain-text editor

Build the review engine on Sidemark’s format and library, then the bridge, the tools and the Share/Hold switch. Use VS Code’s own comment threads and difference view. Claude Code is the first app to connect, because it is easiest to test.

- [ ] A comment gets a reply from Claude Code in the same thread
- [ ] A suggestion can be accepted, undone and dismissed
- [ ] Accept is refused when the passage has changed
- [ ] Every review file passes `mrsf validate --strict`, and opens in Sidemark’s own VS Code extension with the same threads
- [ ] Unknown fields in a review file survive a save
- [ ] A comment on a deleted sentence goes to Detached, and never to the text that took its place
- [ ] When one of two identical sentences is deleted, its comment is marked “check position”
- [ ] Anchors stay correct through a scripted run of 200 random edits, or are marked or detached
- [ ] Held comments never appear in any tool result or review file
- [ ] Threads survive a VS Code restart
- [ ] “I don’t get this” works on a passage and on Claude’s message, and the answer explains without suggesting a rewrite
- [ ] Yes and No appear only on marked questions, and neither changes the document

### 4. Claude Desktop

Pack the finished bridge as an `.mcpb` file and add the “Connect Claude Desktop” command.

- [ ] Installs on a clean Windows and a clean macOS computer without Node.js
- [ ] Claude Desktop lists open documents from two VS Code windows and changes the right one
- [ ] It reads unsaved text correctly
- [ ] A reply and a suggestion appear in VS Code within one second
- [ ] With VS Code closed, Claude Desktop shows the “open the document” message
- [ ] Claude Code and Claude Desktop can answer different threads in one document without losing either answer

**Decision point:** use this version for a week. If it covers the need, milestone 5 is optional.

### 5. Comments in the formatted view

Add highlights, thread cards, suggestion display, private notes and the thread list.

- [ ] Both views always show the same threads and statuses
- [ ] Highlights never enter the saved Markdown, and private notes never appear in any tool result
- [ ] Comments work in headings, lists, tables, code blocks and across two paragraphs
- [ ] Everything works by keyboard, in light, dark and high-contrast themes
- [ ] A 10,000-word document with 100 threads stays responsive while typing

### 6. Later improvements

Automatic delivery of comments, authorship colours, Mermaid, PlantUML’s extra icon libraries, and diagram export.

## Licence and naming

The fork stays under GPLv3. Personal use carries no duty to publish. Anyone who receives a copy must also be able to get its source under the same licence. This is a working summary, not legal advice.

| Component | Licence | What it means here |
| --- | --- | --- |
| Original extension | GPLv3 | Keep Adam Rose’s copyright notice and mark the changes |
| CKEditor 5 core | [GPL 2 or later](https://ckeditor.com/docs/ckeditor5/latest/support/license-and-legal.html) | Use the `GPL` licence key. A small “Powered by CKEditor” logo appears |
| CKEditor comments and track changes | Commercial | Do not use them. Build highlights on the free core |
| `@plantuml/core` | MIT | Include its licence text |
| Sidemark format and library | MIT | Include its licence text and credit Wictor Wilén |
| Tandem | [Business Source License 1.1](https://tandem.ink/pricing/) from version 1.0 | Do not copy its code, name, texts, colours or artwork |

Tandem’s general ideas, such as comment threads and accepting a suggestion, can be built independently. Do not give Claude Code access to Tandem’s source during this project.

The product name is **Graspmark**. Use `graspmark` for the repository, the extension identifier, the Claude Desktop file and the MCP server. A web search on 22 December 2026 found no product with this name. A company called Grasp uses “GraspMark” in its code as the name of its logo, so check trademarks before a Marketplace release.

### Going public

The project starts for personal use and is built so it can be published later and shown in a CV.

- Use a standalone repository, not GitHub’s Fork button. [GitHub does not count commits made in a fork](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/managing-contribution-settings-on-your-profile/why-are-my-contributions-not-showing-up-on-my-profile) on the author’s contribution graph.
- State in the README that it is based on Adam Rose’s extension, and list what was rewritten.
- Keep a short record of each main design decision and its reason, in the repository.
- Say openly that it was built with Claude Code. The author should be able to explain every part.
- Before a Marketplace release, publish the matching source and re-check all licence texts.

## Risks and open questions

The largest risk is the formatted view, which is why comments are proven in the plain-text editor first.

| Risk | Response |
| --- | --- |
| CKEditor cannot reproduce enough Markdown | Raw source cards, then the decision point after milestone 1 |
| Selections in the formatted view do not map cleanly to source text | Attach to the whole block when the exact words cannot be matched |
| Claude edits files directly instead of suggesting | Outside edits are handled safely, and git shows them |
| Sidemark’s library attaches a comment to the wrong text | Check every answer, detach doubtful ones, and report the case to the Sidemark project |
| The Sidemark format is still a draft and may change | Pin the library version and keep all reading and writing in one module |
| Claude Code’s preview features change | Version 1 does not use them |
| PlantUML slows large documents | Render visible diagrams only, with a cache and time limit |

Decided: personal use first, with a public release possible later. PlantUML comes before comments, because it is already in everyday use.

Open questions, with the answer this spec assumes until changed:

- [ ] Should comments be shared through git? Assumed: no, with a setting to allow it.
- [ ] Do any diagrams use `!include` with local files? Assumed: no, since Claude writes each diagram inside its Markdown file.
