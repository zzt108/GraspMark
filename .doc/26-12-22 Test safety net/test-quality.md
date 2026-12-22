# Test quality: Test safety net (Milestone 0a)

Phase 5, 2026-12-22. Scope: `git diff main` including the uncommitted follow-ups of Phase 4 and `test/support/samples.test.ts`. The findings R1 to R5 are in `review.md` and are not repeated here.

"Seen" means shown in a trial in a copy of the repository. "Read" means concluded from the code only.

## 1. Summary and verdict

**The tests are sound where they look, but they do not look at the whole way of a document. Fix T1 and T2 before Milestone 0b starts.**

The two halves are each checked well: the editor in Chromium, and the host code that writes the file. Three connections between them are not checked with real content: the text the host sends to the page, the text the page posts after an edit, and the page inside the real VS Code. A program that strips all bold text on the way, or that shows an empty page nobody can type in, gives a fully green run today.

The tests also miss one defect that the original program has now: when one keystroke posts two texts, the second is lost (T3).

| Severity | Findings |
| --- | --- |
| Major | T1, T2 |
| Medium | T3, T4, T5 |
| Minor | T6, T7, T8, T9 |
| Nit | T10 |

What is good:

- The judge is strict. New, changed and repaired results are all red, and each case has a unit test.
- Most risks of a silent pass are guarded: placeholder text, control line in the logs, missing observations, harness errors, exact bytes with the byte order mark.
- A step without a definition stops its feature file with a clear message (seen).
- Three runs side by side, each with its own VS Code, gave no false alarm from the new limit of 2 s per edit (seen).

### Trials

All trials ran in copies outside the repository, which were deleted afterwards. That each break was in place was checked by comparing the copy with the repository, and for the host code also in the built extension.

| Trial | Break | Result |
| --- | --- | --- |
| 1 | Only in the HTML of the real page: editor read-only, text never shown, styles and images blocked by the policy | **Green**: 164 of 164, 35 known failures (T2) |
| 2 | Host removes every `**` from the text it sends; page removes every `**` from the text it posts; page ignores the content of every later text; cursor is not restored | **Green**: 164 of 164, 35 known failures (T1, T4) |
| 3 | Editor writes `-` instead of `*` as list marker; one scenario with an undefined step | Red: 12 steps of 6 samples, and `View.steps.ts` for the undefined step (T5, T6) |
| 4 | No break of the program: two texts posted directly after each other, as the editor does for one keystroke | The second text is lost, also in the real window (T3) |

## 2. Findings

### T1 (major): the text on its way between page and host is not checked with real content

- Where: `test/features/steps/RoundTrip.steps.ts:38-42`, `test/browser/editorPage.ts:80-83`, `test/support/samples.ts:35-38`.
- Page to host: the round trip reads the text with `editor.getData()`. It never looks at the message the page posts (`src/markdownEditorInitScript.js:74-78`). Posted messages are checked only for `alpha`.
- Host to page: the round trip builds the text itself in `pageTextOf`. What `updateWebview` sends (`src/markdownEditor.ts:83-91`) is checked only for the text `first`, and for line endings.
- Effect: damage in these two places turns no rule red. A repair made there would not be noticed either: the known failure would stay.
- Established: seen, trial 2.
- Fix:
  - Page to host: after the text is shown, make an edit and take it back (type a character, then Backspace). Require that the last posted text equals `editorText()`.
  - Host to page: let the probe open every sample with the stand-in page and record the first text sent. Require that it equals `pageTextOf(sample)`.

### T2 (major): in the real VS Code only the start of the page is checked

- Where: `test/features/View.feature:6-10`, `test/probe/realWindow.ts:27-61`, `test/browser/editorPage.ts:55-65`.
- `View.Opens` checks that the tab is open and that the page has posted `initialized`. Nothing checks that the page shows the document or accepts an edit.
- The browser half uses its own copy of the start code, without the content policy. `spec.md` section 4 accepts this copy because "`View.Opens` checks the real page". That reason holds only for a page that does not start at all.
- `File.OpenCloseUnchanged` has the same weakness: a page that shows nothing cannot damage a file, so the rule passes.
- Why it matters: Milestone 0b changes this HTML (content policy, resource folders, start of the new editor).
- Established: seen, trial 1.
- Fix: the stand-in panel in the probe already receives the real HTML in `webview.html`. Write it to the observations and load it in `editorPage.ts` instead of the copy, with the script addresses mapped to the files. The start code and the policy are then the real ones. The last step, the page inside VS Code itself, needs either a manual check in 0b or a trial with Playwright attached to VS Code.

### T3 (medium): an existing lost edit is not recorded

- Where: `test/features/File.feature:19-38`; program: `src/markdownEditor.ts:193-224`.
- The rule says "Every edit made in the formatted view reaches the document". The examples hold one plain keystroke, and the probe always waits for one edit before the next.
- Typing the last `*` of `**b**` makes the editor post two texts in the same step of the page: first `\*\*b\*\*`, then `**b**`. The host does not wait for its own first change, and the second one is lost.
- The document then holds `\*\*b\*\*` until the next edit. With 1 ms between the texts both arrive.
- Established: seen, in parts. The two posts of one keystroke were seen in Chromium. The loss was seen with the stand-in page, and in the real window in 3 of 3 files with two texts posted directly after each other. The whole way with a real keyboard in VS Code was not run. Why the second change is lost was not examined.
- Fix: add an example "two texts posted directly after each other" to `File.EditReachesFile`, recorded as a known failure, and an entry under Issues in `.doc/plans-issues.md`. The user decides about both.

### T4 (medium): the page's handling of a later text is not checked

- Where: `test/features/steps/File.steps.ts:91-97`, `test/features/steps/Privacy.steps.ts:22`; program: `src/markdownEditorInitScript.js:35-60`.
- Every later text in the tests has the same content as the one shown. So nothing notices when the page ignores a changed text.
- The cursor position after a save is not checked either. `type` always clicks and goes to the end of the document when the editor has no focus (`editorPage.ts:84-88`).
- `View.OutsideChangeShown` says the change "appears in the formatted view", but checks only that the host sends a message.
- Established: seen, trial 2.
- Fix: one example where the page receives a different second text and must show it. One example that types in the middle of a document, receives the saved text and types again: both characters must stand next to each other.

### T5 (medium): after any change of the editor's output, the round trip no longer judges the file

- Where: `test/features/steps/RoundTrip.steps.ts:39-42`, `test/support/runProbe.ts:92-99`.
- VS Code gets the recorded text from `editor-text.json`, not the text of this run. If the editor writes anything else, the step stops before the file is compared.
- In trial 3 only the list marker changed. Prettier turns both markers into `-`, so the files should come out the same (read, not run). Still 6 samples were red.
- The CKEditor upgrade will change many samples at once. The run then says "not the recorded text", not "repaired" or "broken". Only a new recording and its `git diff` can tell. The goal in `spec.md` section 1, that every later change shows what it repaired and broke, is then met by the diff, not by the run.
- Established: seen, trial 3.
- Fix: collect the editor's texts before VS Code starts in every run, as recording already does, and give VS Code these. `editor-text.json` can stay as a separate check. The cost is one more pass of 36 samples through Chromium.

### T6 (minor): a failed sample is followed by a second, wrong message

- Where: `test/features/steps/RoundTrip.steps.ts:21-30`. `File.steps.ts:21-29` and `View.steps.ts:10-12` keep their values in the same way.
- Every step is its own test, so `Then` runs although `When` has failed. `writtenBack` still holds the previous sample. In trial 3 the file of `bom` was compared with the record of `code-in-list` and reported as "Changed failure".
- The failure titles do not name the sample: all samples of a rule have the same title.
- The run is red anyway, so nothing is hidden. But the message leads to the wrong place.
- Established: seen, trial 3.
- Fix: clear the values in `AfterEachScenario` and let `Then` fail with "no result" when they are missing. Put the rule and the example into the messages of `judge`.

### T7 (minor): some words of the feature files are not used

- `File.steps.ts:107`: "the page posts the text "alphax"" ignores the text. The posted text is fixed in `test/probe/index.ts:29-34`. The same holds for "with the added line" (`:120-126`) and for the starting content of `alpha` and `two-lines`.
- `File.steps.ts:83-84`: any word other than `with` counts as `without`. `:95`: a value of `saves` that is not a number means no save. A typing mistake changes the example silently.
- Established: read.
- Fix: write the starting and the posted text into the observation and compare them in the step. Throw on unknown words.

### T8 (minor): the known failure "no message" is coarse

- Where: `test/records/known-failures.json`, entries of `File.EditReachesFile` and `View.OutsideChangeShown`.
- "no message" stays the same whatever the reason is. `spec.md` says today's lost keystroke arrives with the next one, and today's outside change arrives after a save. Neither is checked. If it became worse, the run would stay green.
- Established: read.
- Fix: for the keystroke, record what arrives after a second keystroke too, for example `no message, then alphaxy`. For the outside change, do the same after a save.

### T9 (minor): two rules say more than their steps check

- `RoundTrip.MeaningKept` says "content and meaning", the step compares exact bytes. `spec.md` says so openly, the feature file and the overview do not. A sample whose meaning is repaired but whose style changes stays a failure of this rule.
  - Proposed wording, for the user to decide: add "Checked by exact bytes." to the description.
- `Privacy.NoDocumentTextInLogs` says "never appears in a log". The step looks for one whole word in the `console` lines after open, edit and save. A shortened text, and actions such as scrolling or pasting, are not covered.
  - Proposal: add scrolling as an action in Milestone 0b, when the logs are cleaned (see section 4).
- Established: read.

### T10 (nit): the line ending rule does not compare the whole file

- `File.steps.ts:127-132` checks that the added line is there and that only one kind of line ending occurs. A last line without any line ending would pass "every line of the file ends with". The exact file is known: compare it.
- Established: read.

## 3. Vocabulary and overview check

- **Overview:** `.doc/rules-overview.md` matches the feature files. Regenerated in a copy, the result was the same. The `meta` project is green there with 75 tests.
- **Template:** `Meta.feature`, `Meta.steps.ts`, `test/catalog/` and `rules-overview.mjs` are true copies. Only the folder name in `repoFiles.ts` was adapted, as planned.
- **Steps:** declarative, short, and shared between the two round trip rules. The two outlines there are the same on purpose: each belongs to its own rule.
- **Step code:** thin. The logic sits in the probe, the page and the judge.
- **Cells:** no example depends on spaces at the edge or on null. Exceptions: the words in T7.
- **Rule IDs and tags:** correct. Every `@defect` rule has an entry, checked by a unit test.
- **Samples:** the new unit tests for R2 are clear and do what they say.

## 4. Coverage

Not measured, as the project's slot says: the tested code runs in Chromium and in VS Code, where Vitest's coverage does not see it. This section comes from reading the program. "Runs" does not mean "is checked".

### What the rules reach

| Code | Rules |
| --- | --- |
| `markdownEditor.ts`: `register`, `resolveCustomTextEditor` | `View.Opens`, `File.OpenCloseUnchanged` |
| `markdownEditor.ts`: `updateWebview` | `View.OutsideChangeShown`, `File.LineEndingsKept`, `Privacy.NoDocumentTextInLogs`; content see T1 |
| `markdownEditor.ts`: `updateTextDocument`, both line endings | both `RoundTrip` rules, `File.LineEndingsKept`, `File.EditReachesFile` |
| `markdownEditorInitScript.js`: first text, editor change, messages | both `RoundTrip` rules, `File.EditReachesFile`, `Privacy.NoDocumentTextInLogs` |

### What is not checked

| Location | What the code does | Risk if it is wrong | Severity | Proposal |
| --- | --- | --- | --- | --- |
| `markdownEditor.ts:147-190` | builds the page and its policy | empty or dead page | major | T2 |
| `markdownEditorInitScript.js:74-78`, `markdownEditor.ts:83-91` | carry the text in both directions | text damaged on the way | major | T1 |
| `markdownEditorInitScript.js:104-107` | restores the text from the saved state; never runs in the tests | old text overwrites newer text | major | Accept for now: known issue in `.doc/plans-issues.md`, left for later in `spec.md` |
| `markdownEditor.ts:213-217`, two edits at once | replaces the document without waiting | an edit is lost | medium | T3 |
| `markdownEditorInitScript.js:35-49` | shows a later text, keeps the cursor | change not shown, cursor jumps after a save | medium | T4 |
| `markdownEditorInitScript.js:48-58` | puts the cursor at the end when its old place is gone; never runs | error or lost cursor after a shorter text arrives | medium | With T4: a shorter second text |
| `markdownEditorInitScript.js:27-32` | first text without an undo step | undo right after opening empties the document | medium | New example under a File rule, before the editor upgrade |
| `extension.ts:21-55` | the two commands that switch between the views; never run | the buttons and keys do nothing | medium | New rule in Milestone 0b, which renames these commands |
| `markdownEditor.ts:35-59` | tells VS Code which view is active; runs, but is not checked | wrong button and key are active | medium | With the rule for the commands |
| `markdownEditor.ts:14` | keeps the page alive while its tab is hidden | the page reloads and restores old text (see above) | medium | Milestone 1, with the restored view |
| `markdownEditor.ts:140-141` | pastes as plain text; never runs | Ctrl+Shift+V does nothing | minor | Backlog |
| `markdownEditor.ts:102-113` | reacts to scrolling in a text editor and logs the event; never runs | unknown log content; the listener is never removed (backlog) | minor | Milestone 0b, with T9 |
| `markdownEditor.ts:116-128` | cleans up after closing; runs, but its effect is not checked | listeners stay behind | minor | Milestone 0b, with the known scroll listener |
| `markdownEditor.ts:213`, text is equal | makes no change; never runs | a document is marked as changed without a change | minor | Post a text that gives the same file |
| `markdownEditor.ts:69-72`, `markdownEditorInitScript.js:96-98` | scroll message that the page ignores | none today | nit | Accept: no effect |

Changed program files on this branch: none, so there is no loss of coverage to report.

## 5. Recommended follow-ups

| Finding | Proposal |
| --- | --- |
| T1 | Fix now: small, and it closes the largest gap |
| T2 | Fix now with the real HTML in the browser half; decide about the last step inside VS Code in Phase 1 of 0b |
| T3 | Fix now: one example, one known failure, one backlog entry. Needs the user's decision |
| T5, T6 | Fix now or as the first task of 0b, in any case before the CKEditor upgrade |
| T4 | Before the CKEditor upgrade, because the upgrade touches exactly this code |
| T7, T8 | Together with T3, same files |
| T9 | Wording: the user decides. Scrolling: backlog, Milestone 0b |
| T10 | With T7, or accept: the round trip rules compare whole files |
| Undo, commands, active view | Backlog, Milestone 0b |
| Restored view, hidden tab | Accept for now: planned for Milestone 0b or 1 |

## 6. Re-review after the follow-ups (2026-12-22)

Scope: `todo.md` tasks 17 to 20. No file of the program changed. This part was written by the session that made the fixes, not by the independent reader.

| Finding | Status |
| --- | --- |
| T1 | Fixed |
| T2 | Fixed for the page's HTML, policy and start code in Chromium. Open: the page inside VS Code itself, backlog 0b |
| T3 | Recorded: known failure and entry under Issues. The defect itself stays |
| T4 | Fixed |
| T5 | Fixed |
| T6, T7, T8, T10 | Fixed |
| T9 | Wording added to `RoundTrip.MeaningKept`. Scrolling: backlog 0b |
| Undo, commands, active view | Backlog 0b |

| Trial in a copy | Red |
| --- | --- |
| Page read-only | `File.EditReachesFile`, both `RoundTrip` rules |
| Styles blocked by the policy | The run stops: "The policy of the page blocks its own parts" |
| Host removes `**` from the text for the page | `RoundTrip.MeaningKept` |
| Page removes `**` from the posted text | Both `RoundTrip` rules |
| Page ignores later texts | `File.EditReachesFile`, `View.OutsideChangeShown` |
| Cursor not restored | `File.EditReachesFile` |
| `applyEdit` skipped | Five rules, as before |

The first read-only trial stayed green because its break did not work in this editor version; the table shows the repeated one.

`npm test`: 251 of 251 passed, 36 known failures. In the records only three lines changed: two finer results and the new example. All round trip results and `editor-text.json` are as before.
