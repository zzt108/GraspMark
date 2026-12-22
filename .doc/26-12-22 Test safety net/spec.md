# Spec: Test safety net (Milestone 0a)

Status: approved by the user on 2026-12-22, with the changes from `spec-review.md` (F1 to F12).

## 1. Context & Goal

The original extension has no tests, and it damages documents: 21 of 25 samples come back changed. Milestone 0b will change almost everything around it (CKEditor 35 to 49, build, identity, logging). This feature first puts tests around the program as it is, so that every later change shows what it repaired and what it broke.

- One command, `npm test`, checks the 8 rules of section 5 and gives one result.
- Today's failures are recorded. They keep the run green as long as they stay exactly the same.
- The program itself does not change: no file under `src/` or `ckeditor5-build-markdown/` is touched.

Not in this feature: repairing any failure, the `.vsix` build, the CKEditor upgrade, `npm run lint` (broken today). These belong to Milestone 0b.

Design history: `roast.md`, idea A2.

## 2. Affected Files

The tests are a separate npm package in `test/`, next to the samples that are already there. The packages of the original build stay as they are, and the `test-review` template fits without moving anything. The price is a second `npm ci`.

| Path | Change |
| --- | --- |
| `.nvmrc` | New: Node 24, at least 24.5 (needed by `@vscode/test-electron`) |
| `package.json`, `package-lock.json` | `engines.node` `>=24.5 <25`, script `test` that runs the package in `test/`. No dependency changes |
| `.gitignore` | Add the downloaded VS Code (`.vscode-test/`) |
| `test/package.json`, `test/package-lock.json` | New: `vitest`, `@amiceli/vitest-cucumber`, `@cucumber/gherkin`, `@cucumber/messages`, `playwright`, `@vscode/test-electron`, exact versions |
| `test/vitest.config.ts` | New: project `meta` (no VS Code needed) and project `rules` (starts VS Code first). Test files run one after the other while recording |
| `test/catalog/`, `test/scripts/`, `test/features/Meta.feature`, `test/features/steps/Meta.steps.ts` | Copied from the `test-review` template; only `catalog/repoFiles.ts` is adapted |
| `test/features/RoundTrip.feature`, `File.feature`, `View.feature`, `Privacy.feature` | New: the rules |
| `test/features/steps/<Area>.steps.ts` | New: the steps, one file per feature |
| `test/browser/editorPage.ts` | New: loads the original editor into Chromium |
| `test/probe/index.ts`, `observations.ts`, `tsconfig.json` | New: the script that runs inside VS Code, and the shape of the file it writes |
| `test/probe/realWindow.ts`, `hostCode.ts`, `logCapture.ts`, `wait.ts` | New: the probe's actions in the real window and through the provider, the captured log lines, waiting with a limit |
| `test/support/runProbe.ts` | New: builds, starts VS Code once, waits for the observations |
| `test/support/knownFailures.ts`, `knownFailures.test.ts` | New: the comparison with today's failures, with plain unit tests |
| `test/support/knownFailureReporter.ts`, `records.ts`, `test/scripts/record-known-failures.mjs` | New: the end of a run (count, recording), reading and writing the records |
| `test/support/samples.ts`, `samples.test.ts` | New: the samples as bytes and as text; unit tests that every sample is an example and has a record |
| `test/support/editorTexts.check.ts` | New: the editor's texts against `editor-text.json` |
| `test/support/allScenarios.ts`, `editorTexts.ts`, `observed.ts`, `paths.ts` | New: small helpers of the steps and of `runProbe.ts` |
| `test/records/known-failures.json` | New: today's wrong result per rule and example |
| `test/records/editor-text.json` | New: what the editor gives back for each sample |
| `test/samples/roundtrip/` | 11 new samples; the 25 existing ones stay untouched |
| `.doc/rules-overview.md` | New, generated |
| `CLAUDE.md` | Test stack, commands and the empty workflow slots |
| `.doc/plans-issues.md` | Tick Milestone 0a when closing |

`test/samples/roundtrip-baseline.json` stays as the historical record of the original editor.

New samples: `bom`, `no-final-newline`, `table-pipe-in-code`, `table-br`, `code-in-list`, `list-start-3`, `alert-note`, `json-fence`, `js-fence`, `relative-image`, `long-document` (invented text, nothing private).

## 3. Architecture & Data Flow

### Two halves, one judge

- **Judge:** Vitest, running on Node, with the Gherkin steps. Only the steps decide what is right or wrong.
- **Browser half:** the steps drive Chromium with the `playwright` library. `editorPage.ts` loads the page as the extension builds it: the probe hands over the real HTML with its policy, and the script addresses lead to the files of the repository. A page whose policy blocks its own scripts, styles or fonts is an error. A stand-in for `acquireVsCodeApi()` offers `postMessage`, `getState` and `setState` and keeps the posted messages.
- **VS Code half:** before the `rules` project starts, `runProbe.ts` deletes the old observations and the old compiled probe, builds the extension, compiles the probe with the project's own TypeScript, and starts a downloaded VS Code 1.151.1 once with `@vscode/test-electron`. The probe performs actions, writes what it saw to a JSON file and judges nothing. While it runs, `runProbe.ts` takes the page's HTML from it, sends every sample through the browser half and gives the texts back.
- **Same input as in the product:** the browser half gives the page the text as the host does: without byte order mark, line ends as `\n`.
- **Compiling the probe:** `test/probe/tsconfig.json` has its own `rootDir` (repository root), `outDir`, `types` and `skipLibCheck`. The installed `@types/vscode` 1.63.1 does not know open tabs (`tabGroups`), so the probe declares the few members it uses.

```ts
// test/browser/editorPage.ts
openEditorPage(html: string): Promise<EditorPage>;
interface EditorPage {
  receive(text: string): Promise<void>;      // the host's documentChanged message
  editorText(): Promise<string>;
  type(keys: string): Promise<void>;         // real keyboard
  placeCursor(characters: number): Promise<void>;
  postedMessages(): Promise<PostedMessage[]>;
  logLines(): Promise<string[]>;             // full values of all arguments
}

// test/support/knownFailures.ts
expectOrKnownFailure(ruleId: string, example: string, actual: string, wanted: string): void;
```

### How the probe reaches the original code

- **Through the provider:** the probe imports the unchanged `MarkdownEditorProvider`, gives it a stand-in context that holds only `extensionUri`, and calls `resolveCustomTextEditor` with a real document and a stand-in panel. A `webviewChanged` message sent through the panel runs the real `updateTextDocument`, with the real Prettier step and `applyEdit`. The probe waits for `onDidChangeTextDocument` before it saves, and disposes every stand-in panel before the next action.
- **"Edit" in this half** means a `webviewChanged` message with a fixed text written in the probe. What a real keyboard does is checked in the browser half.
- **Through the real window:** for opening and closing, the probe uses `vscode.openWith` on the built extension. It knows that the page is ready from the host's own log line about the `initialized` message. That line comes before the text is sent to the page, so the probe then waits a fixed settle time before it looks or closes.
- **Log lines:** the probe wraps the `console` functions before the extension starts and formats all arguments, objects included.

### The round trip

1. VS Code half: the host opens the sample. The text it sends to the page must be the sample's text.
2. Browser half: that text goes in, the editor's text comes out. After a keystroke the page must post exactly what the editor holds.
3. VS Code half: the editor's text of this run goes in as `webviewChanged`, the document is saved, the bytes of the file come out.
4. The steps compare the bytes with the sample.

`editor-text.json` is not part of this way. A separate check compares it with the editor's texts of the run, so a changed editor is noticed, and the rules still say what became better or worse in the files.

The probe's file starts with a placeholder text that no sample contains, using the sample's byte order mark and line endings. It always has at least one line break of that kind; without one, VS Code would choose CRLF on Windows. If nothing is written, the placeholder stays and the check fails.

### Known failures

| Actual result | In the list? | Run |
| --- | --- | --- |
| as wanted | no | green |
| wrong | no | red: new failure |
| the same wrong result as recorded | yes | green, counted as known |
| another wrong result | yes | red: changed failure |
| as wanted | yes | red: repaired, remove the entry |

`npm run known-failures:record` works in this order: a run like any other collects the results without judging them, then both record files are written once, in one place. A harness error (time limit, exception, missing observation, placeholder still there) is never recorded: the command fails and leaves both files as they were. It is run on purpose only, and the difference is reviewed in `git diff` like code. A normal run never writes them. The end of the run prints the number of known failures.

For the log rule, the recorded result is the sorted set, without repeats, of the fixed beginnings of the log messages that contain the text (for example `updateWebview`). Both halves search the full values of all log arguments, not a shortened preview.

### SOLID considerations

- Acting (browser page, probe), judging (steps) and remembering (records) are separate, so each can be replaced alone.
- The rules and the VS Code half do not mention CKEditor. If Milestone 1 replaces it, only `editorPage.ts` and the records change.

## 4. Edge Cases & Risks

| Risk | Answer |
| --- | --- |
| The probe may not see the extension's log lines (not documented by VS Code) | A small trial right after the setup, before any rule is written. If it fails, stop and report |
| VS Code or the probe crashes or hangs | Old observations are deleted first, the start has a time limit, a missing file is red with the reason. The message shows the end of VS Code's output |
| No edit reaches the document any more | The wait for one edit is so short (2 s) that all edits together (about 100 s) stay within the time limit of the run (180 s), so the rules are still checked and named |
| A sample is added but not tested | A unit test: sample files, examples of the round trip rules and entries of `editor-text.json` have the same names |
| A check passes because nothing happened | Placeholder text, "nothing happened" recorded explicitly, one harmless log line must be present |
| Waiting for a fixed time makes tests flaky | Wait for events with a limit. Only two cases need real waiting: "nothing arrives within one second", and the settle time before an opened document is closed |
| The user's own VS Code is open | The test copy is a separate download with its own temporary user data folder |
| `ELECTRON_RUN_AS_NODE` is set when started from another Electron app | Removed from the environment of the test copy |
| The page's start code is inline HTML in `src/markdownEditor.ts:176-186` and could be repeated wrongly in the tests | Solved: the browser half loads the HTML that the extension builds |
| A clean checkout has no browser and no test packages | `CLAUDE.md` names the setup: `npm ci` in the root and in `test/`, then `npx playwright install chromium` |
| Newer type packages in `test/node_modules` may not compile with TypeScript 4.5.4 | The probe's `types` and `skipLibCheck` keep them out; tried in the first trial |
| Chromium differs from the one inside VS Code | Accepted; exact versions are pinned |
| The test package makes the `.vsix` bigger, because of `!**/dist/**/*` in `.vscodeignore` | Noted for Milestone 0b, where that line is repaired |
| A record is refreshed carelessly and hides a new failure | A separate command, reviewed in `git diff` |
| An entry stays in the list after its rule is gone | A unit test: every entry names an existing `@defect` rule, and every `@defect` rule has an entry |

Coverage is not measured: the tested code runs in Chromium and in VS Code, where Vitest's coverage does not see it.

## 5. Verification Strategy — Rules & Examples

The descriptions say what is wanted, not what happens today. Where the original code breaks a rule, the rule carries `@defect`, and today's wrong result is in the list of known failures: the same wrong result keeps the run green, any other result turns it red.

"Today" was first taken from the recorded baseline (B) or from reading the code (C). The tests have confirmed all of it; the exact results are in `test/records/known-failures.json`.

| Rule ID | New / Changed | Feature file | Half | Today |
| --- | --- | --- | --- | --- |
| RoundTrip.MeaningKept | New | `RoundTrip.feature` | both | 25 of 31 samples fail (17 of the 21 original ones, B) |
| RoundTrip.StyleKept | New | `RoundTrip.feature` | both | 5 of 5 samples fail (4 of them original ones, B) |
| File.OpenCloseUnchanged | New | `File.feature` | VS Code | passes (C) |
| File.EditReachesFile | New | `File.feature` | both | 1 of 3 examples fails (tried, see `spec-review.md`) |
| File.LineEndingsKept | New | `File.feature` | VS Code | passes (C) |
| View.Opens | New | `View.feature` | VS Code | passes (C) |
| View.OutsideChangeShown | New | `View.feature` | VS Code | fails (C) |
| Privacy.NoDocumentTextInLogs | New | `Privacy.feature` | both | fails (C) |

### Rule: RoundTrip.MeaningKept

Everything the user did not touch keeps its content and meaning when the formatted view writes a document back. Checked by exact bytes.

| Sample | Today |
| --- | --- |
| `plain`, `escapes`, `hard-break`, `python-fence` | unchanged |
| `html-comment` | comment removed |
| `details-html`, `inline-html` | HTML tags removed |
| `task-list` | checkboxes removed |
| `table-align` | column alignment removed |
| `image`, `link-title` | title removed |
| `ref-link` | title removed, reference turned into a direct link |
| `front-matter` | `[a, b]` becomes `\[a, b\]` |
| `footnote` | footnote turned into a link |
| `math` | `$a_1$` becomes `$a\_1$` |
| `wikilink` | `[[Other note]]` becomes `\[\[Other note\]\]` |
| `loose-list` | list turned into paragraphs |
| `hard-wrap` | line wraps turned into forced line breaks |
| `mermaid-fence`, `plantuml-fence`, `plantuml-info-string` | language label removed |
| `bom`, `relative-image` | unchanged |
| `alert-note` | `[!NOTE]` becomes `\[!NOTE\]`, line wrap turned into a forced line break |
| `code-in-list` | code block moved out of the list, behind the last item |
| `js-fence`, `json-fence` | language label removed |
| `list-start-3` | the list starts at 1 |
| `table-br` | the row is torn out of the table |
| `table-pipe-in-code` | the code is split into two cells |
| `long-document` | many of the changes above together |

The last eight lines are the samples added by this feature. The eleventh new one, `no-final-newline`, turned out to be a style change and belongs to the next rule.

### Rule: RoundTrip.StyleKept

Everything the user did not touch keeps its way of writing when the formatted view writes a document back.

| Sample | Today |
| --- | --- |
| `star-bullets` | `* one` becomes `- one` |
| `setext` | underlined heading becomes `# Title` |
| `underscore-em` | `__strong__` becomes `**strong**` |
| `nested-list` | indentation changes |
| `no-final-newline` | a final newline is added |

### Rule: File.OpenCloseUnchanged

Opening a document in the formatted view and closing it without editing leaves the file byte for byte the same.

| File | Expected |
| --- | --- |
| `plain`, LF | same bytes, not marked as changed |
| `plain`, CRLF (converted in a temporary copy) | same bytes, not marked as changed |
| `html-comment`, which a write-back would damage | same bytes, not marked as changed |

Checked only after the text was sent to the page and the settle time has passed.

### Rule: File.EditReachesFile

Every edit made in the formatted view reaches the document.

| Situation | Edit | Expected | Today |
| --- | --- | --- | --- |
| `alpha` with final newline, just opened | type `x` | `x` arrives with this keystroke | passes |
| `alpha` with final newline; after a save the view receives the same text again | type `x` | `x` arrives with this keystroke | passes |
| `alpha` without final newline; after a save the view receives the same text again | type `x` | `x` arrives with this keystroke | fails: it arrives only with the next keystroke |
| `x` was typed after `al` of `alpha`, and the saved text has arrived | type `y` | `alxypha`: typing goes on at the cursor | passes |
| the page posts two texts directly after each other, as for the last `*` of `**b**` | none | the document holds the last text | fails: the second text is lost |

The browser half checks that the page posts the text with `x`. The VS Code half checks that a posted text with `x` ends up in the document.

### Rule: File.LineEndingsKept

An edit in the formatted view keeps the line endings of the document.

| Document | Expected after an edit that adds a line |
| --- | --- |
| LF | the new line is in the file; only LF |
| CRLF | the new line is in the file; only CRLF; the page itself receives LF |

### Rule: View.Opens

A Markdown file can be opened in the formatted view in a real VS Code.

| File | Expected |
| --- | --- |
| `plain` | the formatted view's tab is open and its page has reported ready |

### Rule: View.OutsideChangeShown

A change made to the document outside the formatted view appears in the formatted view.

| Change | Expected | Today |
| --- | --- | --- |
| a line is added to the open document, without saving | the page receives the new text within one second | fails: it is sent only after a save |
| the page receives a changed text, longer or shorter | the page shows it | passes |

### Rule: Privacy.NoDocumentTextInLogs

The text of a document never appears in a log.

| Action, with the document containing `secret-4711` | Expected | Today |
| --- | --- | --- |
| open | no log line contains `secret-4711` | fails |
| edit | no log line contains `secret-4711` | fails |
| save | no log line contains `secret-4711` | fails |

Each example first requires that a known harmless log line was captured, so an empty capture is red.

### Left for later

- Typing after an outside change keeps both texts; an edit changes only its own block; backups: Milestone 1.
- The reopened view that overwrites newer text (backlog, Issues): needs a VS Code restart; Milestone 0b or 1, still open.
- Saving another file refreshes this view: Milestone 1.
- The page inside the real VS Code shows the text and accepts an edit; scrolling writes no document text to a log; undo right after opening; the commands that switch the views: Milestone 0b.

### Checks of the safety net itself

- Plain unit tests cover the five lines of the known-failure table.
- After the first recording, the results of the 25 original samples must equal `roundtrip-baseline.json`. A difference means that the harness, not the editor, behaves differently: stop and report.
- **Sabotage check**, once at the end of Phase 3, each change undone afterwards: skip `applyEdit`; force LF line endings, both in the text and, with `TextEdit.setEndOfLine` in the same `WorkspaceEdit`, as the document's end of line (LF in the text alone changes nothing: VS Code converts it back to the document's line ending); drop the editor's text message. Each must turn at least one rule red.
- Two runs in a row give the same result.

### Manual check

Manual check: none. The program does not change, so there is nothing new to see in it. The sabotage check shows what matters here: that the tests notice a broken program.

## 6. Diagrams

### One test run

```plantuml
@startuml
start
:npm test;
:Build the extension and the probe;
:Start the pinned VS Code once;
:Probe acts and writes down what it saw;
:Steps drive the editor in Chromium;
:Steps compare both halves with the rules;
if (As wanted?) then (yes)
  if (In the list of known failures?) then (no)
    :Green;
  else (yes)
    :Red: repaired, remove the entry;
  endif
else (no)
  if (Same as the recorded failure?) then (yes)
    :Green, counted as known;
  else (no)
    :Red: new or changed failure;
  endif
endif
stop
@enduml
```

### Round trip of one sample

```plantuml
@startuml
participant "Steps\n(Vitest)" as Steps
participant "Editor page\n(Chromium)" as Page
participant "Probe\n(in VS Code)" as Probe
participant "Original host code" as Host

== Before the rules ==
Probe -> Host : open the sample
Host --> Probe : page HTML, text for the page
Probe -> Page : HTML, through runProbe.ts
Page --> Probe : editor's text of each sample
Probe -> Host : webviewChanged
Host -> Host : Prettier, line endings, applyEdit
Probe -> Probe : save, read the bytes
Probe --> Steps : observations (JSON)

== In the rule ==
Steps -> Page : sample
Page --> Steps : editor's text
Page --> Steps : posted text
Steps -> Steps : host's text, editor's text\nand posted text must fit together
Steps -> Steps : bytes from the probe\nagainst the sample
@enduml
```
