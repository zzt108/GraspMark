# Plans and issues

Backlog of milestones, ideas and issues.

## Milestones

Built in this order, each as one feature. Goals and first ideas for the checks are in the starting specification (linked). When a milestone is done, tick it and link its feature folder.

The notes under a milestone are input for its Phase 1. Those marked (R) come from the review of the starting state on 2026-12-22.

### [x] Milestone 0a: [Test safety net](project-starting-spec.md#0-clean-base)

- Decided 2026-12-22: Milestone 0 is split. 0a puts BDD tests around the original code and records its failures, without changing how it behaves. 0b makes the changes, protected by those tests.
- Decided 2026-12-22: tests run on Windows only. This replaces the starting specification's "Windows, macOS and Linux" check.
- Decided 2026-12-22: Node 24 LTS. Vitest 5 does not support Node 23. Pin it with `.nvmrc` and `engines`.
- (R) Order of the CKEditor upgrade (35 to 49): build the test harness and record the failures of the old editor first, then upgrade and record a second baseline. The Markdown converter changed between the versions, so other samples fail afterwards. Consider a short block-editing spike before the full migration, because Milestone 1 may still replace CKEditor.
- (R) Add samples for: CRLF, BOM, no final newline, `|` inside code in a table cell, `<br>` in a table cell, a code block inside a list, a list starting at 3, `> [!NOTE]`, `json` and `js` code blocks, a relative image, one long realistic document. Leave the existing 25 as they are.

### [ ] Milestone 0b: [Clean base](project-starting-spec.md#0-clean-base)

- Everything of the starting specification's section 0 that changes the program: rename, `.vsix` build, CKEditor upgrade, no document text in logs, optional editor for `.md` files.
- (R) `ckeditor5-build-markdown`: the committed build is 35.4.0, the lock file pins 35.1.0. Make the build reproducible or stop committing its output.
- (R) `.vscodeignore`: `!**/dist/**/*` pulls about 1,975 `node_modules` files into the package when the sub-package is installed. Use anchored paths, drop the source maps, check the packaged file list.
- (R) Document text is logged in three places: the extension host, `markdownEditorInitScript.js` and the editor build. The host also logs document paths.
- (R) The scroll listener in `markdownEditor.ts` is never disposed, so closed editors leave listeners behind.
- (R) The webview policy sets only `script-src`, and there are no `localResourceRoots`. Start from `default-src 'none'`. The nonce uses `Math.random`.
- (R) Identity: extension ID, publisher, command and view IDs, starting version, README, minimum VS Code version. The licence is "version 3 or later" in `LICENSE.txt` but `GPL-3.0-only` in the starting specification's manifest: choose one.
- (R) Open: is the stale text bug (see Issues) fixed here or in Milestone 1?
- From Milestone 0a: `.vscodeignore` also lets `test/node_modules` into the `.vsix`.
- From Milestone 0a: when the document text leaves the logs, keep a log line without it for `View.Opens`; the test knows the page is ready from the host's log line about `initialized`.
- From Milestone 0a (review R3): nothing checks the types of the test code. Add TypeScript, a `tsconfig.json` and a `typecheck` script to `test/`, together with the repair of `npm run lint`.
- From Milestone 0a (test review T2): the tests load the real page only in Chromium. Decide in Phase 1 how to check that the page inside VS Code shows the text and accepts an edit: a manual check, or Playwright attached to VS Code.
- From Milestone 0a (test review): add examples for scrolling without document text in the logs, for undo right after opening (before the editor upgrade), and a rule for the commands that switch the views and for the active view.
- From Milestone 0a (test review), not checked by any test: pasting as plain text, the clean-up after closing a view, and that a posted text equal to the document changes nothing.

### [ ] Milestone 1: [Safe files](project-starting-spec.md#1-safe-files)

- Decision point at the end: keep CKEditor or replace it.
- (R) "Raw source card if not reproduced exactly" would make most blocks raw: 21 of the 25 samples fail exact reproduction today. Separate exact, style-only change and loss of meaning; only the last needs a raw card.
- (R) Specify how blocks keep their identity through split, merge, paste and undo, and pass link definitions to the blocks that use them.
- (R) Backups are built here but have no check.
- (R) The first keystroke is lost after any save where the text already matches, and every formatted view refreshes when any file is saved.

### [ ] Milestone 2: [PlantUML](project-starting-spec.md#2-plantuml)

- Needs only Milestone 1.
- Open question: do any diagrams use `!include` with local files? Assumed: no.
- (R) Licence: `@plantuml/core` is MIT, but its layout file `viz-global.js` contains Graphviz (EPL 1.0) and Expat. The EPL may conflict with GPLv3. Fine for personal use; settle it before giving the `.vsix` to anyone.
- (R) No check covers comments on a diagram with the two-diagram preview.

### [ ] Milestone 3: [Comments and Claude in the plain-text editor](project-starting-spec.md#3-comments-and-claude-in-the-plain-text-editor)

- Open question: should comments be shared through git? Assumed: no, with a setting to allow it.
- (R) Too big for one feature. Proposed split: 3a review engine, storage and plain-text comments without Claude; 3b bridge, tools, suggestions, Share/Hold and quick buttons.
- (R) "Claude can never accept, resolve or delete" holds only for the bridge tools. Claude Code can edit the review files directly. Describe it as a rule of the tools and consider flagging outside status changes.
- (R) `@mrsf/cli` 0.8.0 attaches a comment on a deleted sentence to another line with score 0.8, above the 0.6 limit. Decide from the text found at the position, not from the score or the reason message.
- (R) The Sidemark format says tools must not give meaning to `x_` fields of other tools, but the starting specification reuses some of them.
- (R) No check covers: comments moving on rename, unreadable review files set aside, the bridge being off in untrusted workspaces.

### [ ] Milestone 4: [Claude Desktop](project-starting-spec.md#4-claude-desktop)

- Decision point at the end: is Milestone 5 needed?
- (R) One check needs a clean macOS computer. Decide whether it stays.

### [ ] Milestone 5: [Comments in the formatted view](project-starting-spec.md#5-comments-in-the-formatted-view)

- Optional, see Milestone 4.
- (R) The scope table puts private notes and comments in the formatted view into Version 1, but this milestone is optional. Decide whether Version 1 ends with Milestone 4 or 5.

### [ ] Milestone 6: [Later improvements](project-starting-spec.md#6-later-improvements)

## Ideas

### Test runs on macOS and Linux

Parked on 2026-12-22: Windows only for now. Take it up when the project has a remote with CI, or before a public release.

## Issues

### A reopened formatted view can overwrite newer text with old text (2026-12-22)

Found in the review of the starting state. When VS Code restores the formatted view, `markdownEditorInitScript.js` loads the text saved in the webview state without suppressing the change event, so the view sends the old text to the host as if the user had typed it, and the host replaces the whole document. Changes made since then can be lost. The webview half was reproduced in a browser harness; the host half is from reading the code, not yet seen in VS Code.

Fix idea: never restore document text from the webview state. Add a check that restarts VS Code with a file changed in the meantime. At the latest in Milestone 1.

### Remote images load as soon as a document is opened (2026-12-22)

From reading the code, not run. The webview policy allows it, but the starting specification wants remote content only after a click. No milestone has a check for it; the policy change in Milestone 0 is the first step.

### An edit is lost when one keystroke changes the text twice (2026-12-22)

Found in the test review of Milestone 0a. Typing the last `*` of `**b**` makes the editor post two texts directly after each other: first `\*\*b\*\*`, then `**b**`. The host starts the second change without waiting for its first one, and the second is lost. The document keeps `\*\*b\*\*` until the next edit. The two posts were seen in Chromium and the loss in VS Code, not yet together with a real keyboard. Known failure in `File.EditReachesFile` ("two texts posted together").

Fix idea: carry out the changes of a document one after the other. At the latest in Milestone 1.
