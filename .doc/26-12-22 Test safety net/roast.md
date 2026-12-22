# Design options for the test setup

Facts: `facts.md`. Five sketches; A, C and E go to one critic each.

Not sent to a critic:

- **B, everything inside VS Code:** tests running in the extension host cannot look into the editor's web page.
- **D, take the code apart first, then test:** changes the original code before any test protects it, against the order the user asked for.

## Idea A: editor in a browser, file handling in a real VS Code

- Rules are Gherkin feature files. The developer runs `npm test` and gets one result: passed, known failure, new failure, or unexpectedly fixed.
- **Editor tests:** Vitest with vitest-cucumber steps, running on Node. The steps drive Chromium through the `playwright` library. A small test page loads the committed `ckeditor5-build-markdown/build/ckeditor.js` and the unchanged `src/markdownEditorInitScript.js`, with a stand-in for `acquireVsCodeApi()` that records messages.
- A round-trip test sends the sample as a `documentChanged` message, makes the editor report its text, then formats it with the same Prettier version and options as the host does, and compares exact bytes with the sample.
- **File handling tests:** a few Mocha tests started by `@vscode/test-cli` run inside a downloaded, pinned VS Code with the built extension: opening, saving, line ends, no document text in the log. Their titles carry the rule ID; the feature file lists the rule.
- **Known failures:** `test/samples/roundtrip-baseline.json` stores today's output of each sample. Same wrong output: known failure, the run stays green. Different wrong output: red. Now correct: red, until the entry is removed.
- The original source is not changed. The Prettier step is repeated in the test, because `updateTextDocument` is private.

## Idea C: everything simulated in plain Node

- Rules are Gherkin feature files. `npm test` runs Vitest with vitest-cucumber only: no browser, no VS Code, no download.
- **Editor:** jsdom provides the web page. The test loads the committed `ckeditor.js` and the unchanged init script into it, with a stand-in for `acquireVsCodeApi()`.
- **Host:** `vi.mock('vscode')` replaces the `vscode` module with a hand-written fake: documents, `applyEdit`, events, webview panel. `MarkdownEditorProvider.resolveCustomTextEditor` runs against it unchanged.
- The two halves are connected by passing messages between the fake panel and the jsdom page, so a round trip runs the real host code including Prettier.
- Log checks spy on `console.log` in both halves.
- **Known failures:** as in idea A.
- The Milestone 0 check "a VS Code integration test runs" is met by one separate smoke test, or is dropped.

## Idea E: a robot operates the real VS Code from outside

- Rules are Gherkin feature files. `npm test` builds the extension and runs Vitest with vitest-cucumber.
- The steps start a downloaded, pinned VS Code with Playwright's Electron support (`_electron.launch`), with `--extensionDevelopmentPath`, a fresh user data folder and a temporary folder holding a copy of the sample.
- The steps open the file, find the editor's web page through the nested webview frames, type, press Ctrl+S, and read the file from disk.
- A round trip of a sample needs a real edit: type a character, delete it, save, compare exact bytes with the sample.
- VS Code is started once per run and reused for the 25 samples.
- Log checks read the console output of the extension host and of the webview.
- **Known failures:** as in idea A.
- No stand-ins and no copied logic: the test sees what the user sees.

# Critic round

## Idea C: dropped

- Fatal, not fixable: jsdom has no full `contenteditable`, selection and layout support, and CKEditor itself tests in real browsers. A difference from the baseline could come from jsdom instead of the editor. (Not run with this build; the doubt alone makes the results worthless as a safety net.)
- Serious: the hand-written `vscode` stand-in holds our guesses about line ends, ranges and events. The required VS Code test brings back the download that this idea wanted to avoid.

## Idea A: findings

- Fatal, fixed below: the host's write path (`updateTextDocument`) was covered only by a copy of its Prettier step.
- Serious, fixed below: `documentChanged` suppresses the change event, so the real listener was never tested; two test runners, no common result; known failures only for samples; logs of the two halves.
- Serious, accepted: the page must load the init script only after the editor is ready. The product relies on timing here (`src/markdownEditor.ts:177-187`).
- Minor: two downloads; Chromium version differs from the one in VS Code; no webview security policy in the test page; the stand-in needs `getState` and `setState`.

## Idea A, fixed (A2)

1. **One runner.** Only Vitest with vitest-cucumber judges results. Before the VS Code rules, a setup step starts the pinned VS Code once with `@vscode/test-electron`. A small probe script inside it performs the actions and writes what it observed into a JSON file. The Gherkin steps, running in Node, check that file. No Mocha, no `@vscode/test-cli`.
2. **Real host code.** The probe imports the unchanged `MarkdownEditorProvider`, compiled with the tests, and calls `resolveCustomTextEditor` with a real `TextDocument` and a stand-in webview panel. It fires a `webviewChanged` message through the stand-in, so the real `updateTextDocument`, Prettier, line-end handling and `applyEdit` run in the real VS Code. The probe waits for `onDidChangeTextDocument`, with a time limit, and records "nothing happened" explicitly.
3. **The round trip in two linked halves.** A recorded file holds, for each sample, the text the editor gives back. Browser half: sample in, editor text out, must equal the record. VS Code half: recorded editor text in, file text out, must equal the sample, or today's known wrong output from the baseline. No Prettier copy in the tests.
4. **Real listener.** Separate browser rules type with the real keyboard and check the message the page posts.
5. **Known failures.** One list for all rules, keyed by rule ID and example, with today's wrong result. Same wrong result: green and counted. Another wrong result, or suddenly correct: red.
6. **Logs.** The browser half captures the page console, the probe captures `console.*` in the extension host. Each log check first requires that a known harmless log line was captured, so an empty capture is red.
7. **Real webview.** One smoke rule opens a sample with `vscode.openWith` and checks that the formatted view's tab is open and that the host received the page's `initialized` message, seen through the captured host log.

## Idea E: findings

- Fatal, fixed below: "file equals sample" is also true when nothing happened.
- Serious, fixed below: one shared VS Code makes the samples influence each other (every save refreshes every open view, `src/markdownEditor.ts:93`); typing and deleting is not neutral; the log check can pass with nothing captured.
- Serious, open: Playwright's Electron support is experimental and does not document VS Code or its webviews. Slow, needs a visible window, sensitive to focus and timing.
- Minor: no unit tests; the typing steps depend on CKEditor.

## Idea E, fixed (E2)

1. Each sample gets its own temporary file. The previous tab is closed before the next one opens.
2. The robot goes to the end of the document, adds a paragraph with a unique marker, waits until the marker appears in the document, saves, and waits until it is in the file on disk. A missing marker is red.
3. Expected result: the sample's exact bytes plus the marker paragraph. The known wrong outputs are recorded again for this procedure, because the existing baseline has no marker.
4. Log checks first require a known harmless log line from each side.

# Check of the fixes

## A2: holds, no fatal flaw

Read from the source, nothing run yet.

- Serious, corrected afterwards and not checked again: a dead write path could pass, because the probe's document started as the sample. The probe's document now starts with a placeholder text that no sample contains.
- Minor, corrected: the old JSON file is deleted before each run, so a crashed probe cannot pass on old results.
- Minor, open: the host's line-end change on the way to the page (`src/markdownEditor.ts:83-91`) needs its own rule in the VS Code half.
- Minor, open: the smoke rule reads a debug line that also logs document text (`:132`). Milestone 0b removes the text but must keep a line without it.
- Minor, open: checking the open tab needs newer `@types/vscode` than the installed 1.63.1.

## E2: holds partly

- Serious, open: 10 of 25 samples end in a list, code block, table or quote, where the marker paragraph lands inside that block.
- Serious, open: Playwright's Electron support is experimental. VS Code's own smoke tests use Playwright, but with workarounds for the frames.
- Minor, open: `applyEdit` is not awaited, so an early Ctrl+S can fail; a failed sample leaves an unsaved tab behind.

## Recommendation

A2. The user decides.
