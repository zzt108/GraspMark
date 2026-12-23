# Spec: Clean base (Milestone 0b)

Status: approved by the user on 2026-12-22, with the changes from `spec-review.md` (F1 to F10). Changed on 2026-12-23 by the accepted findings of the QA review, the test review and the DRY and SOLID analysis. Finished on 2026-12-23.

## 1. Context & Goal

Milestone 0a put tests around the original extension. This feature turns the original into Graspmark, protected by those tests: its own identity, an installable package, no document text in logs, no network requests, and repairs for the ways in which the host and the page lose text.

Decided with the user:

- The page inside the real VS Code is checked automatically with Playwright.
- Images from the web are blocked. Loading them after a click comes with Milestone 1.
- Ctrl+Shift+E stays the key that switches the views.
- If VS Code refuses an edit, the user sees an error message and the text stays in the view.
- Identity: `zzt108.graspmark`, version 0.1.0, licence `GPL-3.0-or-later`. When the project has a GitHub repository, the last number of the version becomes the number of the pull request.

Not in this feature: the CKEditor upgrade (0c), editing block by block, outside changes that are not saved, and the lost first keystroke when a saved text already matches (all Milestone 1). `ckeditor5-build-markdown` is neither rebuilt nor changed.

Facts and trials behind this spec: `facts.md`.

## 2. Affected Files

| Path | Change |
| --- | --- |
| `package.json`, `package-lock.json` | Identity, `priority: "option"`, new IDs, `engines.vscode` `^1.150.0` with matching `@types/vscode`, `@vscode/vsce` 4.1.1 as a pinned development dependency, scripts `package` and `lint`, `repository` removed until the project has its own |
| `.vscodeignore` | A list of allowed files with anchored paths |
| `.eslintrc.js` | `env` moved out of `rules` |
| `webpack.config.js` | No source map in the production build |
| `src/editQueue.ts` | New: carries out the edits of one document one after the other. No VS Code imports |
| `src/pageHtml.ts` | New: the page's HTML and its policy, moved out of `markdownEditor.ts` |
| `src/pageSync.ts` | New on 2026-12-23: which text and which number the page gets, and when. No VS Code imports |
| `src/messages.ts` | New on 2026-12-23: the types of the messages between page and host |
| `src/activeView.ts` | New on 2026-12-23: which formatted view is active, moved out of `extension.ts` and `markdownEditor.ts` |
| `src/markdownEditor.ts` | Connects the new files to VS Code; logs, scroll listener and unused code removed |
| `src/extension.ts` | New IDs, unused import removed |
| `src/util.ts`, `src/dispose.ts` | Deleted: nothing imports them (user, 2026-12-22) |
| `src/markdownEditorInitScript.js` | No text from the saved state, no edits before loading, edit numbers, no logs |
| `README.md`, `NOTES.md` | Rewritten for Graspmark, with credit to Adam Rose and the list of changes |
| `test/package.json`, `test/package-lock.json`, `test/tsconfig.json` | TypeScript and a `typecheck` script |
| `test/features/File.feature`, `View.feature`, `Privacy.feature` and their steps | Changed and new rules |
| `test/features/Package.feature`, `test/features/steps/Package.steps.ts` | New |
| `test/support/editQueue.test.ts`, `pageSync.test.ts` | New: unit tests without VS Code |
| `test/support/pagePolicy.check.ts` | New on 2026-12-23: what the page's policy blocks and allows |
| `test/support/closedView.check.ts` | New: a closed view gets nothing after a save |
| `test/support/builtPage.ts`, `builtPage.check.ts`, `test/vitest.config.ts` | New on 2026-12-23: the fast tests without VS Code |
| `test/support/buildPackage.ts` | New: builds the `.vsix` once per run and lists its files |
| `test/window/realVsCode.ts` | New: Playwright drives the installed package in the test copy of VS Code |
| `test/support/runProbe.ts`, `test/probe/*`, `test/browser/editorPage.ts` | New IDs, new observations, the page's policy source, attempted requests, edit numbers, a saved state set by the test, one production build |
| `test/features/steps/RoundTrip.steps.ts` | Posted messages carry a number |
| `test/catalog/`, `test/support/`, `test/features/steps/Meta.steps.ts` | Only what lint and the type check find |
| `test/records/known-failures.json` | Repaired entries removed |
| `.doc/rules-overview.md` | Generated |
| `CLAUDE.md`, `.doc/plans-issues.md` | Commands, counts and state table; milestone and issues when closing |

## 3. Architecture & Data Flow

### Identity

| Today | New |
| --- | --- |
| `adamerose.markdown-wysiwyg` 0.7.7 | `zzt108.graspmark` 0.1.0, shown as "Graspmark" |
| view `markdownEditor.customEditor` | `graspmark.formattedView`, shown as "Graspmark formatted view" |
| command `markdownEditor.openCustomEditor` | `graspmark.openFormattedView`, "Open formatted view" |
| command `markdownEditor.openDefaultEditor` | `graspmark.openPlainText`, "Open plain text" |
| context key `markdownEditor.editorIsActive` | `graspmark.formattedViewActive` |

`LICENSE.txt` and Adam Rose's copyright notice stay as they are.

### Edits reach the document one after the other

Today the host starts a change of the document without waiting for the one before, and VS Code drops the later one. The new `EditQueue` belongs to a document, not to a view, because two views can show the same document.

```ts
// src/editQueue.ts
type ChangeDocument = (text: string) => Promise<boolean>; // false: refused

class EditQueue {
  constructor(change: ChangeDocument, onRefused: () => void);
  /** Resolves with false if the text, or the newer one that replaced it, was refused. */
  write(text: string): Promise<boolean>;
  /** Resolves when nothing runs and nothing waits. */
  whenEmpty(): Promise<void>;
}
```

- One change runs at a time. While it runs, only the newest text waits: every text is the whole document. Within one view a newer text contains the older one; between two views the newest wins, as today.
- An exception while changing the document, for example from Prettier, counts as refused.
- A text equal to the document changes nothing and counts as written.
- A refusal is reported only if no newer text waits. Otherwise the newer text is tried first.
- `onRefused` is called once, and again only after a change has succeeded, so typing on does not open one message after the other.

### The view never gets older text than it sent

After a save the host sends the document's text to the view. If the user has typed in the meantime, that text is too old. Waiting in the host is not enough, because an edit can still be on its way.

- The page counts its edits and sends the number with each one: `{ type: 'webviewChanged', text, edit }`.
- The host sends back the number of the last edit of this view that is in the document: `{ type: 'documentChanged', text, edit }`.
- The page ignores a text whose number is lower than its own count, before it touches `suppressNextDataChangeEvent`.
- After a refused edit the number stays lower, so no save can replace the user's text in the view. The next edit tries again with the whole text. The error message says that the last changes are not in the document, and that the user should copy the text and open the view again.
- A page can be loaded again while the view stays open ("Developer: Reload Webviews"). The host therefore answers `initialized` only when the queue is empty, sends the page nothing before that answer, also not after a save, and the page takes over the number that comes with its first text.

### Loading

- The page does not read or write the webview state any more. The document is the only source of the text.
- Until the first `documentChanged` message the editor is read-only (`enableReadOnlyMode`) and posts nothing.

### The page's policy

```text
default-src 'none'; script-src 'nonce-…'; style-src <webview source> 'unsafe-inline';
font-src <webview source>; img-src data:
```

- CKEditor puts its styles into the page while it runs, so `'unsafe-inline'` is needed for styles. Scripts stay limited to the nonce, which now comes from `crypto.randomBytes`.
- `<webview source>` is `'self' https://*.vscode-cdn.net` in VS Code 1.151.1. That is also a public domain, so it does not belong in `img-src`. The test's stand-in for the page's panel gives the same value.
- `localResourceRoots` allows only `src` and `ckeditor5-build-markdown/build`.
- The editor build names a font from Google, but browsers ignore that line because it is not at the beginning of the style sheet. The policy would block the font if a later build changed the order. The page uses VS Code's own font.

### Logs

All `console` calls of our code go, except one fixed line without document text or path when the page is ready, which the tests wait for. The start script logs only that the editor failed to start, without the error object. The error message for a refused edit names neither text nor path.

The scroll listener goes completely: the page never used its messages, it was never disposed, and it logged document text.

### Package

`npm run package` is the only build of a test run; the probe uses the same files in `dist/`. It makes the production build and calls `vsce package --no-dependencies --allow-missing-repository`, because webpack has already bundled what is needed. Allowed files: `package.json`, `README.md`, `LICENSE.txt`, `dist/extension.js` with the licence file webpack writes next to it, `src/markdownEditorInitScript.js`, `ckeditor5-build-markdown/build/ckeditor.js`.

### Tests

- **Browser half and probe** stay as in 0a. The provider takes the function that changes a document and the one that shows an error as optional parameters, so the probe can refuse an edit and see the message.
- **Window half**, new: installs the `.vsix` into the empty extension folder of the test copy, opens a file, switches the view with the button, types with real key presses and saves. It runs after the probe, because side by side the results varied, with its own user data folder, and writes observations. The steps judge them, as for the probe.
- **Fast and slow** (user, 2026-12-23): `npm test` runs only what needs no VS Code. `npm run test:all` runs everything. Rules and scenarios that need VS Code carry the tag `@slow`. The fast tests build the page from `src/pageHtml.ts`; a check in the slow run makes sure that it equals the page of the host.
- **Order:** the package is finished before the probe is compiled and before either copy of VS Code starts.
- **`npm run lint`** covers `src` with the page's script, and `test`. It and the type check of the tests are separate commands.

### SOLID considerations

- `pageSync.ts` knows no VS Code either: `markdownEditor.ts` gives it functions to read the document and to send a message. Milestone 1 adds changes from outside here.
- `editQueue.ts` knows neither VS Code nor Prettier and can be tested alone. Milestone 1 replaces what a change does (blocks instead of the whole text), not the order.
- `pageHtml.ts` is the only place that knows the policy.

## 4. Edge Cases & Risks

| Risk | Answer |
| --- | --- |
| Ctrl+S while an edit waits | The file gets the text the document has at that moment; the waiting edit follows and the document stays marked as changed. Nothing disappears from the view |
| Two views of one document | They share one queue; the newest text wins, as today, so an unsaved edit of the other view can be lost. Repairing this and showing each other's unsaved edits is Milestone 1 |
| The document is closed while an edit waits | The edit is still written. VS Code may then show the document as changed again. Not tested. Queues are kept in a `WeakMap`, so they end with the document |
| After a refused edit the view ignores the document's texts until an edit succeeds | Accepted: it protects the user's text. The message says what to do |
| A document with web images looks incomplete | Agreed. The file does not change; noted in the README |
| Images with relative paths | From reading the code they do not load today either. Not changed here |
| `@types/vscode` 1.150.0 does not compile with TypeScript 4.5.4 | `skipLibCheck`; if that is not enough, raise TypeScript and `ts-loader` in the same task |
| Installing the `.vsix` into the test copy does not work | Not tried yet. Fallback: start VS Code with the unpacked package |
| The window half depends on VS Code's own page structure | VS Code is pinned to 1.151.1. Buttons are found by their names, not by position |
| The window half and the probe slow each other down | Each has its own time limit; they run one after the other, because results varied side by side |
| The harness treats blocked styles as an error | Intended: without them the page is broken. No exception is needed |
| A stricter policy breaks something not seen in the trial | The page showed toolbar, icons and text with this policy in the test copy; the window half repeats this |

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Feature file | Half |
| --- | --- | --- | --- |
| File.EditReachesFile | Changed | `File.feature` | all three |
| File.RefusedEditReported | New | `File.feature` | probe, browser |
| File.NewerTextKept | New | `File.feature` | browser |
| File.NothingWrittenBeforeLoading | New | `File.feature` | browser |
| File.OpenCloseUnchanged | Changed | `File.feature` | probe, browser |
| Privacy.NoDocumentTextInLogs | Changed | `Privacy.feature` | probe, browser |
| Privacy.NoNetworkRequests | New | `Privacy.feature` | browser |
| View.Opens | Changed | `View.feature` | probe, window |
| View.SwitchCommands | New | `View.feature` | window |
| View.PlainTextByDefault | New | `View.feature` | window |
| Package.OnlyNeededFiles | New | `Package.feature` | package |

No open questions.

### Rule: File.EditReachesFile

Every edit made in the formatted view reaches the document. The rule keeps `@defect` for the one known failure left to Milestone 1 (`alpha` without final newline, after a save).

| New example | Expected | Today |
| --- | --- | --- |
| `xyz` typed without a pause directly after opening `alpha`, then saved after a second | the file holds `alphaxyz` | fails |
| `xyz` typed, then Ctrl+S at once (window half) | the view still shows every letter; after a second save the file holds them all | not measured |
| the page posts two texts directly after each other (exists) | the document holds the last text | fails |
| the view has sent edit 2 and receives the text of edit 1 | the view keeps its text | fails |
| the view has sent edit 2 and receives the text of edit 1, then `z` is typed | the `z` reaches the document with this keystroke | not checked |
| the page is loaded again and its first text comes with number 5; `x` is typed, then a text with number 5 arrives | the view keeps the `x` | fails |
| edits accepted; accepted, accepted; accepted, refused; then a save | the host sends the text of edit 1; 2; 1 with this number | no number |
| the page is loaded again while its edit 1 is on the way, and another document is saved meanwhile | the view gets only the text of edit 1, with number 1 | no number |

### Rule: File.RefusedEditReported

If an edit cannot be written into the document, the user sees an error message and the text stays in the view.

| Situation | Expected |
| --- | --- |
| one edit is refused | one error message, without document text; a text with the number before the refused edit does not replace the text in the view |
| an edit is refused while a newer one waits, and the newer one is accepted | no error message |
| three edits in a row are refused | one error message |
| refused, then accepted, then refused | two error messages |

### Rule: File.NewerTextKept

A formatted view that is opened again never replaces newer text with an older one.

| Situation | Expected |
| --- | --- |
| the view remembers `old`, the document holds `new` | the view shows `new`; nothing is posted |

### Rule: File.NothingWrittenBeforeLoading

The formatted view does not change the document before the document's text has arrived.

| Situation | Expected |
| --- | --- |
| `x` is typed into the still empty view | nothing is posted |
| then the text `alpha` arrives and `x` is typed | `alphax` is posted |

### Rule: File.OpenCloseUnchanged

Opening a document in the formatted view and closing it without editing leaves the file byte for byte the same.

| New example | Expected |
| --- | --- |
| undo directly after opening | the view still shows the text; nothing is posted |
| the page posts a text equal to the document | the document is not marked as changed |

### Rule: Privacy.NoDocumentTextInLogs

Neither the text nor the path of a document appears in a log. `@defect` goes.

| Action, with `secret-4711` in the text and in the file name | Expected |
| --- | --- |
| open, edit, save | no log line contains `secret-4711` |
| scroll a plain-text editor of the same long document beside the view | no log line contains `secret-4711` |

### Rule: Privacy.NoNetworkRequests

Opening a document sends no request to the network.

| Document | Expected |
| --- | --- |
| plain text | no request leaves the page |
| with an image from the web | no request leaves the page; the document does not change |
| with an image from `main.vscode-cdn.net` | the same |

### Rule: View.Opens

A Markdown file can be opened in the formatted view in a real VS Code.

| New example | Expected |
| --- | --- |
| `alpha`, opened with the installed package | the view shows `alpha` and the toolbar with its styles; `x` typed at the end and saved is in the file |

### Rule: View.SwitchCommands

The switch opens the other view of the same document.

| Active view | Switch with | Expected |
| --- | --- | --- |
| plain text | button | formatted view |
| formatted view | button | plain text |
| plain text | Ctrl+Shift+E | formatted view |
| formatted view | Ctrl+Shift+E | plain text |

### Rule: View.PlainTextByDefault

A Markdown file opens in the plain-text editor unless the user chooses the formatted view.

| Action | Expected |
| --- | --- |
| `a.md` is opened from the Explorer | plain-text editor |

### Rule: Package.OnlyNeededFiles

The package contains exactly the files the extension needs.

| Package | Expected |
| --- | --- |
| built by `npm run package` | exactly the allowed files of section 3, with the folder and names `vsce` gives them, and the two files `vsce` adds; no tests, source maps or `node_modules` |

### Other checks

- Unit tests of `EditQueue`: order, only the newest text waits, refusal, exception, one message.
- Unit tests of `PageSync`: the first text, a save before it, the numbers after a written and a refused edit, a page loaded again, a closed view.
- `npm run lint` and the type check of the tests are green.
- The round trip results of all samples stay exactly as recorded.
- After closing a view, a save sends nothing to it any more.
- Sabotage check at the end of Phase 3, each change undone afterwards: start changes without waiting; ignore the edit number; read the saved state again; remove `img-src` limits; add a log line with the text. Each must turn at least one rule red.

### Manual check

Manual check: none. The user chose the automatic check in the real VS Code instead. It installs the package, shows the text, types, saves and switches the views.

### Left for later

- Pasting as plain text is still not checked by any test (backlog).

## 6. Diagrams

### An edit on its way to the document

```plantuml
@startuml
participant "Page" as Page
participant "Host" as Host
participant "Edit queue\n(one per document)" as Queue
participant "Document" as Doc

Page -> Host : text, edit 1
Host -> Queue : write
Queue -> Doc : change
Page -> Host : text, edit 2
Host -> Queue : write
note right of Queue : edit 2 waits
Doc --> Queue : done
Queue --> Host : edit 1 is in the document
Queue -> Doc : change

== The user saves ==
Host -> Page : text, edit 1
note left of Page : ignored:\nthe page is at edit 2
Doc --> Queue : done
Queue --> Host : edit 2 is in the document
@enduml
```

### One test run

```plantuml
@startuml
start
:Build the package;
:Probe inside VS Code\nand browser half;
:Playwright drives VS Code\nwith the installed package;
:Steps compare what was seen with the rules;
stop
@enduml
```
