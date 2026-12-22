# Spec review: Test safety net (Milestone 0a)

## 1. Summary and verdict

**Needs changes** before Phase 2. The design (A2) is sound. Eight major gaps remain: one example would not show the defect it describes, the order of the two halves is not specified, and several details would record harness errors as "known failures" of the program.

"Today" claims in section 5, traced through the code (nothing was run):

| Claim | Result |
| --- | --- |
| File.OpenCloseUnchanged: should pass | Holds for the three files listed (`setData` change event is suppressed). The check can pass too early, see F5 |
| File.EditReachesFile: 1 of 2 fails | The defect exists, but not for the example as written, see F1 |
| File.LineEndingsKept: should pass | Holds (`src/markdownEditor.ts:88`, `:207-208`) |
| View.OutsideChangeShown: fails | Holds (`onDidChangeTextDocument` only logs, `src/markdownEditor.ts:98-100`) |
| Privacy.NoDocumentTextInLogs: fails | Holds (`src/markdownEditor.ts:89, 99, 132, 194`), capture problem in F4 |
| Round trip can reproduce the baseline | Plausible (the outputs show Prettier formatting, for example `1.  a`), only with F2, F3 and F7 fixed. How the baseline was recorded is not written down |

## 2. Findings

### F1 (major): the File.EditReachesFile example does not trigger the defect

- Evidence: `src/markdownEditorInitScript.js:36` compares `editor.getData() != text`; `:64` consumes the flag. The committed build trims trailing white space from the Markdown output (`ckeditor.js`: `.replace(/[\t\r\n\s]+$/,"")`).
- A normal file ends with a newline, and Prettier always writes one. After a save, `getData()` therefore differs from the text, the content is replaced, `change:data` fires and uses up the flag. The next keystroke arrives. The flag stays set only when the document text equals the editor's text exactly, for example `alpha` without a final newline.
- Result: with `plain` the example passes. The `@defect` rule then has no entry and the unit test of section 4 is red. (That the replacement of identical content fires `change:data` is from CKEditor's model behaviour, not run.)
- Also: "save" is not defined for the browser half. `TextDocument.save()` on an unchanged document may not fire the save event (not verified). Sending `documentChanged` with the same text is what the host does.
- Related, not run: in a just opened **empty** document `setData('')` changes nothing, so the flag stays set and the first keystroke is lost there too.

### F2 (major): the order of the two halves and the recording procedure are not specified

- Evidence: section 3. The probe runs before the `rules` project; `editor-text.json` is produced by the browser half; the probe reads it.
- On the first recording the file does not exist. For a new or changed entry the probe uses the old text, so `known-failures:record` records a VS Code result that belongs to stale input. One command run gives a consistent pair of files only if the browser half runs first.
- Vitest runs test files in parallel workers. Several steps files rewriting `known-failures.json` can overwrite each other's entries. The count "at the end of the run" also needs one place that collects it.
- A probe timeout, crash of one action or leftover placeholder can be recorded as a known failure and stays green from then on. The baseline comparison in section 5 covers only the 25 original samples, not the 11 new ones or the other rules.

### F3 (major): the browser half must send the text as the host sends it

- Evidence: `src/markdownEditor.ts:84-88` (`document.getText()`, which has no BOM, then line ends to `\n`); section 3 says only "the sample goes in".
- A raw read of `bom` puts U+FEFF into the editor. It can end up in `editor-text.json`, and the saved file then gets a wrong or double BOM. This is a harness error that looks like a program failure.

### F4 (major): the log capture can miss document text

- Evidence: `src/markdownEditorInitScript.js:25, 85` log objects, `src/markdownEditor.ts:187` (inline script) logs the editor instance.
- Playwright's `ConsoleMessage.text()` is a preview for object arguments: a `JSHandle@object` placeholder or an abbreviated form, depending on the browser. `logLines(): string[]` built from it can miss `secret-4711`, above all in a long text, and the recorded list is then incomplete. Milestone 0b could "repair" the rule without removing those logs.
- The probe has the same issue: it must format all arguments (`util.format`), not join them.
- The recorded list of message beginnings must be a sorted set without repeats. The number of `Changed Document` and similar lines is not stable.

### F5 (major): OpenCloseUnchanged and LineEndingsKept can pass before anything happened

- Evidence: section 3 "knows that the page is ready from the host's own log line about the `initialized` message" (`src/markdownEditor.ts:132`). That line is written **before** the text is sent to the page.
- Closing right then gives "same bytes, not marked as changed" even if the page would have written back a moment later. The probe needs a settle time after `documentChanged` was sent. This is a second case of real waiting, which section 4 does not list.
- LineEndingsKept "only LF" is true for an LF document where nothing was written. The expected result must also name the edited text.

### F6 (major): "both" rules have no defined VS Code half

- Evidence: the table in section 5 marks File.EditReachesFile and Privacy.NoDocumentTextInLogs as "both". The probe has finished before any browser step runs.
- So the probe cannot apply what the browser typed. The spec does not say what text the probe sends for "edit", or how "the document contains `x`" is observed. LineEndingsKept also does not say which edit is made.

### F7 (major): the placeholder needs a line break, or the line ends are wrong

- Evidence: `src/markdownEditor.ts:207` uses `document.eol`. A document without any line break takes the default of VS Code, which is CRLF on Windows.
- A one-line placeholder "with the sample's line endings" (for example for `no-final-newline` or a one-line sample) then produces CRLF output for an LF sample. The placeholder must contain a line break of the sample's kind, or the test profile must set `files.eol`.
- `applyEdit` is not awaited (`src/markdownEditor.ts:217`), so the probe must wait for `onDidChangeTextDocument` before `save()`. The roast history says so (`roast.md`, A2 item 2); `spec.md` does not.

### F8 (major): the probe does not compile as described

- `@types/vscode` installed is 1.63.1 and has no `tabGroups` (checked), which View.Opens needs to see the open tab. `roast.md` noted this; `spec.md` and section 2 do not. Root packages must not change, so the probe needs its own types or a narrow local declaration.
- `tsconfig.json` has `rootDir: "src"`. The probe imports `src/markdownEditor.ts`, so `test/probe/tsconfig.json` needs its own `rootDir` (repo root) and `outDir`; otherwise TS6059.
- TypeScript 4.5.4 also loads the `@types` packages it finds above the probe folder, including `test/node_modules/@types`. Newer type packages there can fail to parse. Set `types`/`typeRoots` and `skipLibCheck` (risk not tried).

### F9 (minor): `npm test` on a clean checkout has no browser

The `playwright` package needs `npx playwright install chromium` ([docs](https://playwright.dev/docs/browsers): browsers are installed with the CLI). The spec does not name this step. It also needs `npm ci` in the root and in `test/`.

### F10 (minor): Node range is too wide

`@vscode/test-electron` 4.0.0 declares `engines.node: ">=24.5"` (checked in the npm registry). "Node 24" in `.nvmrc` and `engines` allows 24.0 to 24.4.

### F11 (minor): stand-in panels are not disposed

`saveDocumentSubscription` ends only in `onDidDispose` (`src/markdownEditor.ts:118-129`). Stand-ins that stay alive react to every later save and add messages and log lines to other observations. The spec should also say that the probe passes a stand-in `context` with `extensionUri` (`src/markdownEditor.ts:148-156`).

### F12 (minor): brief.md differs from the spec

- "Only one test opens the complete program": File.OpenCloseUnchanged (three examples) also opens it with `vscode.openWith`.
- "What do we need from you? Nothing": the spec status says the rest waits for approval.

### Not verified

- Per-project `globalSetup` in Vitest (I expect it to work; the docs page read did not state it) and vitest-cucumber's Scenario Outline inside a `Rule` (page not reachable).
- That VS Code lets the probe wrap the extension's `console` (already the first task of Phase 3).
- Nothing was built or run. Paths with spaces and `@vscode/test-electron` start options were not checked.

## 3. Proposed spec changes

Section 3, "The VS Code half" and new text:

```diff
-- **VS Code half:** before the `rules` project starts, `runProbe.ts` deletes old observations, builds the extension, compiles the probe with the project's own TypeScript, and starts ...
+- **VS Code half:** before the `rules` project starts, `runProbe.ts` deletes old observations and the old compiled probe, builds the extension, compiles the probe with the project's own TypeScript (own `rootDir`, `outDir`, `types`, `skipLibCheck`), and starts ...
+- The probe needs no API newer than `@types/vscode` 1.63.1, except the open tabs, for which it declares the few members it uses.
+- The browser half gives the page the text as the host does: without BOM, line ends as `\n`.
+- The probe disposes every stand-in panel before the next action. It waits for `onDidChangeTextDocument` before it saves.
+- After `vscode.openWith` the probe waits for `initialized` and then a fixed settle time before it closes the tab.
+- "Edit" in the VS Code half means: `webviewChanged` with a fixed text given in the probe.
```

```diff
-The probe's file starts with a placeholder text that no sample contains, using the sample's byte order mark and line endings.
+The probe's file starts with a placeholder text that no sample contains, using the sample's byte order mark and line endings. It always has at least one line break of that kind.
```

Section 3, "Known failures":

```diff
-`npm run known-failures:record` rewrites both record files. It is run on purpose only, ...
+`npm run known-failures:record` first records `editor-text.json` with the browser half, then starts VS Code and records `known-failures.json`. Test files run one after the other while recording. A harness error (time limit, exception, missing observation) is never recorded: the command fails. It is run on purpose only, ...
```

```diff
-For the log rule, the recorded result is the list of log messages that contain the text, by their fixed beginning (for example `updateWebview`), not the lines themselves.
+For the log rule, the recorded result is the sorted set of fixed beginnings of the log messages that contain the text (for example `updateWebview`). Both halves search the full values of all log arguments, not the console's preview text.
```

Section 4:

```diff
+| The browser is not installed | `CLAUDE.md` names the setup: `npm ci` twice, `npx playwright install chromium` |
```

Section 2:

```diff
-| `.nvmrc` | New: Node 24 |
+| `.nvmrc` | New: Node 24.5 or newer 24 (`engines`: `>=24.5 <25`) |
```

Section 5, examples (wording for the user to decide; the rule description stays as approved):

```diff
-| right after a save that changed nothing in the view | type `x` | document contains `x` | fails: the first keystroke arrives only with the next one |
+| the view receives again exactly the text it shows (a document without final newline, after a save) | type `x` | document contains `x` | fails: the first keystroke arrives only with the next one |
+| an empty document just opened | type `x` | document contains `x` | fails (C, not run) |
```

If the second line is added, "1 of 2 examples fails" becomes "2 of 3".

```diff
-| Document | Expected after an edit |
+| Document | Expected after an edit that adds a line |
 | --- | --- |
-| LF | only LF |
-| CRLF | only CRLF; the page itself receives LF |
+| LF | the new line is in the file; only LF |
+| CRLF | the new line is in the file; only CRLF; the page itself receives LF |
```

`brief.md`:

```diff
-- The editor and the file handling are mostly tested separately. Only one test opens the complete program the way a user does, ...
+- The editor and the file handling are mostly tested separately. Only a few tests open the complete program the way a user does, ...
-Nothing, for information.
+Approval of the specification.
```

## 4. Check of the findings (main session, 2026-12-22)

- **F1 confirmed by a trial.** The committed editor build and the unchanged init script were loaded into headless Chrome with a stand-in for the VS Code API, and the text was inserted through the editor's model, not with a real keyboard. Messages posted after the first and the second keystroke:

  | Document, situation | After the 1st | After the 2nd |
  | --- | --- | --- |
  | `alpha` + newline, just opened | 1 | 2 |
  | `alpha` + newline, same text received again | 1 | 2 |
  | `alpha` without newline, same text received again | **0** | 1 |
  | empty, just opened | 1 | 2 |

- **The remark in F1 about an empty document is wrong:** nothing is lost there. The proposed example "an empty document just opened" is dropped.
- F8 (no `tabGroups` in the installed types) and F10 (`>=24.5`) confirmed by a check.
- F2, F3, F5, F6, F7, F9, F11 and F12 hold by reading the code and the spec. F4 rests on how Playwright shows object arguments; the proposed fix is right in any case.
