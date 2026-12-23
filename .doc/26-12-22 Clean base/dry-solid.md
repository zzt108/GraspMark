# DRY and SOLID analysis: Clean base (Milestone 0b)

Written on 2026-12-23. Scope: the production code in `git diff main...HEAD` (`src/`, `package.json`, `webpack.config.js`) and the code it calls. No code was changed for this analysis.

DRY means Don't Repeat Yourself. SOLID stands for five principles: Single Responsibility (SRP), Open/Closed (OCP), Liskov Substitution (LSP), Interface Segregation (ISP), Dependency Inversion (DIP). Each finding is weighed against YAGNI, You Aren't Gonna Need It: an abstraction with one user is not a finding.

## 1. Summary and verdict

**Good. Nothing has to change before the merge.** The two new files, `editQueue.ts` and `pageHtml.ts`, each have one job and know nothing about VS Code. What is left is mostly inherited: one method with four jobs (S1), and small repetitions.

| Finding | Principle | Severity | Proposal |
| --- | --- | --- | --- |
| S1 One method has four jobs | SRP | medium | first task of Milestone 1 |
| S2 Two files import each other | DIP, DRY | low | together with S1 |
| S3 Page and host agree on messages only by spelling | DRY | low | together with S1 |
| S4 The line ending conversion is written twice | DRY | low | now |
| S5 The folders of the page's scripts are written twice | DRY | low | now |
| S6 Three values are written and never read | YAGNI | low | now |

## 2. Findings

### S1 [medium] `resolveCustomTextEditor` has four jobs

- Location: `src/markdownEditor.ts`, about 100 lines.
- Evidence: it prepares the webview, follows which view is active, keeps the state of the exchange with the page (`lastWritten`, `pageLoading`, `disposed`), and sorts the page's messages. The review findings F1 and F6 were both in the third job.
- Consequence: the exchange can only be tested inside VS Code. `EditQueue`, which was taken out, has unit tests that run in milliseconds.
- **Proposed:** a class `PageSync` without any import from `vscode`. It gets the queue, a function that reads the document's text and a function that sends a message. `markdownEditor.ts` only connects it to VS Code's events.
- Cost: about 60 lines move, one new file with unit tests. The rules do not change.
- Benefit: the edit numbers, a page that is loaded again and a closed view can be checked by fast tests.
- Why not now: Milestone 1 changes exactly this code, because outside changes have to reach the page. The class would be cut now and cut again then.

```plantuml
@startuml
title S1: today and proposed
package "Today" {
  [markdownEditor.ts\nwebview, active view,\nexchange, messages] as Old
  [EditQueue] as Q1
  Old --> Q1
  note bottom of Old : tested only inside VS Code
}
package "Proposed" {
  [markdownEditor.ts\nwebview, VS Code events] as New
  [PageSync\nexchange, messages] as Sync
  [EditQueue] as Q2
  New --> Sync
  Sync --> Q2
  note bottom of Sync : fast unit tests
}
@enduml
```

### S2 [low] `extension.ts` and `markdownEditor.ts` import each other

- Evidence: `extension.ts` needs the provider; `markdownEditor.ts` needs `extensionState` from `extension.ts` and changes it. The name `graspmark.formattedViewActive` is written three times in `markdownEditor.ts`, each time next to a change of that state or a check of it.
- Consequence: none today, the state is used only after both files are loaded. The two belong together, but nothing says so.
- **Proposed:** a small file `activeView.ts` that holds the state and sets VS Code's context value. Both files import it.
- Cost: about 25 lines. Benefit: no circle, one place for the name. It takes the second job out of S1, so do both together.

### S3 [low] Page and host agree on their messages only by spelling

- Evidence: the names `webviewChanged`, `documentChanged`, `initialized` and `plainPaste` and their fields are written as plain text in `markdownEditor.ts` and in the page's scripts. `onDidReceiveMessage((e) => …)` has the type `any`, so a wrong name compiles.
- Consequence: a spelling mistake is found by the tests, not by the compiler. `plainPaste` has no test (backlog).
- **Proposed:** a file `messages.ts` with only types, used by the host and, through comments, by the page script.
- Cost: about 15 lines. Benefit: small with four messages, larger when Milestone 1 adds more. Together with S1.

### S4 [low] The line ending conversion is written twice

- Evidence: `replace(/(?:\r\n|\r|\n)/g, …)` in `updateWebview` and in `updateTextDocument`; the second compares `document.eol == 2` instead of `vscode.EndOfLine.CRLF`.
- Consequence: a change in one place breaks `File.LineEndingsKept`.
- **Proposed:** one function `withLineEndings(text, lineEnding)` and the named constant.
- Cost: about 5 lines. Benefit: the rule is in one place and the `2` explains itself.

### S5 [low] The folders of the page's scripts are written twice

- Evidence: `localResourceRoots` lists `src` and `ckeditor5-build-markdown/build`; `getHtmlForWebview` writes both again as parts of the two script addresses. A comment holds them together ("the folders of its two scripts").
- Consequence: moving a script and forgetting one place gives an empty page. `View.Opens` would be red.
- **Proposed:** two constants with the paths of the scripts; the folders are taken from them. `.vscodeignore` has to name the files as well and cannot share the constants; `Package` tests watch over it.
- Cost: about 8 lines. Benefit: small.

### S6 [low] Three values are written and never read

- Evidence: `editor.savedData` and `editor.dirty` in `markdownEditorInitScript.js`, `editor.timeLastModified` in `pageHtml.ts`. No code in `src/` or in our part of the editor build reads them. The comment beside `savedData` promises a check that does not exist.
- **Proposed:** delete them with their comments.
- Cost: about 5 lines less. Benefit: nobody looks for the check.

## 3. Looked at and left alone

- **The number of edits is counted in the page and remembered in the host.** Not a repetition: the difference between the two is the information.
- **The view's ID is in `package.json`, `markdownEditor.ts` and the tests.** `package.json` cannot share a constant, and the tests should not take their expected value from the code.
- **The fixed log line is in the host and in the tests.** The same reason.
- **`applyEdit` and `showError` can be replaced through the constructor.** This is DIP used well: the tests can refuse an edit.
- **The two commands in `extension.ts` both close the editor and open the other view.** Two short uses that read well; a helper would save three lines.
- **OCP, LSP and ISP:** nothing found. There are no class hierarchies, and the only interfaces are small.
- **`suppressNextDataChangeEvent`** stays set when the received text equals the shown one, and then swallows the next letter. That is a defect, not a structure question; it is in the backlog under Milestone 1.

## 4. Recommended follow-ups

- Now: S4, S5, S6. Together under 20 lines, no change in behaviour, and the slow tests are due before the merge anyway.
- Milestone 1, as its first task: S1 with S2 and S3. Goes into `.doc/plans-issues.md` when this feature is closed.

## 5. Re-review after the follow-ups (2026-12-23)

The user decided to do S1 at once instead of in Milestone 1, and with it S2 and S3. That is the better order: the argument against it was weak, because Milestone 1 would have started with the same cut, and now the fast tests are there before its changes. Tasks 27 and 28 in `todo.md`.

| Finding | State | Result |
| --- | --- | --- |
| S1 | fixed | `src/pageSync.ts`, 46 lines, without VS Code imports; `resolveCustomTextEditor` has 46 lines instead of 102 |
| S2 | fixed | `src/activeView.ts`; no circle any more, the context name is written once |
| S3 | fixed | `src/messages.ts`; the compiler checks the host. The page's script is checked only by the editor, not by the build |
| S4, S5, S6 | fixed | as proposed |

- Seven mistakes put into `pageSync.ts` one at a time each turned a unit test red. One of them, sending a text to a closed view, was accepted as not covered in `test-quality.md` section 4; now it is.
- Slow tests: 375 passed, 32 known failures as before. Lint and type check are green.
- One visible difference: the message for a missing active document, which should never appear, now reads "No active formatted view." instead of the name of a variable.
- No new findings.
