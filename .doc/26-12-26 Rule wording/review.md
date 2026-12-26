# QA review: exact and simple wording of the rules

Date: 2026-12-26. Reviewed: `git diff origin/main...HEAD` at commit `e5a3eb6`, against [spec.md](spec.md).

## Summary and verdict

**Approved with corrections.** No program code and no test behaviour changed. The new texts are much clearer than the old ones, and most of them say what the tests check. Four descriptions are wrong or incomplete in one case each and should be corrected before the PR is marked ready (findings 1 to 4). Four smaller points can be corrected in the same step.

| Severity | Number |
|---|---|
| High | 0 |
| Medium | 4 |
| Low | 4 |

Every correction is a text. No finding needs a change of the program or of a test.

## Spec compliance

| Point of the specification | Result | How it was checked |
|---|---|---|
| Rule IDs stay | Met | Script: IDs of all 8 feature files compared in both versions, same IDs in the same order (48 rules) |
| Tags stay | Met | Script: same tags at the same places |
| Values in tables stay | Met | Script: all table rows are the same (523 rows) |
| Quoted texts stay | Met | Script: document texts between `"""` and quoted values in the steps are the same |
| Number of scenarios stays | Met | Script: 249 scenarios and outlines, 1086 steps, same order and kind |
| No program code changed | Met | The diff has no file in `src/`, `scripts/` or `claude-plugin/`, and not `package.json` |
| Steps files: only phrases changed | Met | The diff of the 4 steps files was read in full. No check, argument or time limit changed, and each phrase still means what its code does |
| A changed phrase changed everywhere | Met | The fast tests bind every step; the type check is green |
| Rules say exactly what the tests check | Partly | Findings 1 to 7 |
| Special words are explained at the head of the file | Met | All 8 heads read |
| `.doc/rules-overview.md` is up to date | Met | Generated again; Git shows no change |
| Backlog entries are accurate | Partly | Finding 8 |
| Fast tests, lint, type check are green | Met | See "Tests" |
| Slow tests run before the PR is marked ready | Stated in `todo.md` | Not run in this review |

## Findings

### 1. Medium: `Send.UnreadNotSent` is not right for unsaved answers

`test/features/Send.feature:188`

- **Present text:** "... the sending is aborted and nothing is sent, so that the user can read the new questions first. The bar then says "The file has changed. Not sent.", unless the user has unsaved answers: these stay in the editor, and the new questions stay in the file."
- **What really happens:**
  - Unsaved answers, and another program writes the file: the sending is not aborted. VS Code does not tell the view about the new file, so the countdown runs to its end, the done box is ticked in the document, and VS Code refuses to save. The bar says "Not saved yet". The scenario "New questions during the countdown over unsaved answers" checks this bar, but the rule does not name it.
  - Unsaved answers, and another editor changes the document: the bar does say "The file has changed. Not sent.". The scenario "New questions while the sending is on its way" checks this with a typed "a". So "unless the user has unsaved answers" is too wide.
  - The rule speaks only of a program that writes into the file. Two of its four scenarios are about another editor.
- **Proposed text:** "If new questions arrive from another program or another editor while the user is sending, nothing is sent, so that the user can read the new questions first. The countdown stops, and the bar says "The file has changed. Not sent.". One case is different: if the user has unsaved answers and another program writes the file, VS Code refuses to save. The new questions then stay in the file, the answers stay in the editor, and the bar says "Not saved yet". A click on "Undo" or "Save" at the moment of the change sends nothing either."
- **Note:** no test checks that the answers stay in the editor. The slow test checks the file and the bar.

### 2. Medium: `View.ToolbarWorks` is wrong for headings

`test/features/View.feature:891`

- **Present text:** "A second click directly after the first one takes the signs away again, except for the buttons that insert an image, a table or a line."
- **What really happens:** a second click on "Heading 2" writes the same `##` again, so nothing changes (`heading` in `src/editor/commands.js:707`). The comment in line 893 says so, but it contradicts the description, and the overview shows only the description. The examples for the second click hold no heading.
- **Proposed text:** "A second click directly after the first one takes the signs away again, except for headings and for the buttons that insert an image, a table or a line."

### 3. Medium: `Privacy.WebImagesAfterClick` names only images that the user adds

`test/features/Privacy.feature:60`

- **Present text:** "One click loads the images of all boxes in the document, also of those that the user adds later, until the user closes the view."
- **What really happens:** after the click, every image from the web loads, also one that Claude or another program adds. `src/editor/images.js` keeps one permission for the whole view (`webAllowed`) and does not ask who added the image. A reader can wrongly conclude that a new click is needed for the images of others. The test checks only an image that the user types.
- **Proposed text:** "One click loads the images of all boxes in the document, and also every image from the web that is added later, by the user or by another program, until the user closes the view."
- **Note:** found by reading the code, not tried in the view.

### 4. Medium: `File.LineEndingsKept` has no condition for mixed line endings

`test/features/File.feature:512`

- **Present text:** "If the user edits a document in the formatted view, all its lines still end in the same way as before, with LF or with CRLF, and new lines get the same ending."
- **What really happens:** this is not so for a file that mixes LF and CRLF. VS Code gives such a file one kind of line ending when it opens it (comment in `src/markdownEditor.ts:101`). `RoundTrip.BytesKept` has the right condition, so the two rules disagree. The tests check only files with one kind.
- **Proposed text:** "If all lines of a document end in the same way, with LF or with CRLF, they still do so after an edit in the formatted view, and new lines get the same ending."

### 5. Low: `File.RefusedEditReported` leaves out a fact that its test checks

`test/features/File.feature:232`

- **Present text:** "... the user sees an error message that says what to do."
- **What the test checks:** the number of messages, and that no message names the text or the path of the document. The rule does not say the second fact. What the message advises is right in the code (`REFUSED_MESSAGE` in `src/markdownEditor.ts`), but no test checks it.
- **Proposed text:** add the sentence "The message names neither the text nor the path of the document."

### 6. Low: two examples of `View.EnterWorks` do not fit its text

`test/features/View.feature:794`

- **Present text:** "If a new item comes into a numbered list, the items below it get new numbers."
- **What the test checks:** in a list whose items all have the same number, the number stays (example in line 831: `1.·a\n1.·c` becomes `1.·a\n1.·b\n1.·c`). Also, Enter on an empty line of a quote ends the quote (line 828). No text says this, and line 793 ("On an empty line both keys add one line") says something else.
- **Proposed text:** line 794: "If a new item comes into a numbered list, the items below it get new numbers, but not if all items have the same number." New comment line: "Enter on an empty line of a quote ends the quote."

### 7. Low: `View.ShortcutsWork` points to tables that the overview does not have

`test/features/View.feature:1063`, `.doc/rules-overview.md:92`

- **Present text:** "each shortcut in the tables below makes the change that stands beside it."
- **What is wrong:** the overview shows only the description, so there "the tables below" do not exist.
- **Proposed text:** "each shortcut in the example tables of this rule in `View.feature` makes the change that stands beside it."

### 8. Low: the backlog entry about `npm run webpack` is too wide

`.doc/plans-issues.md:422`

- **Present text:** "`npm run webpack` does not notice that `package.json` names another version of an editor library, as long as `npm ci` has not run and no source has changed".
- **What really happens:** `package-lock.json` is in the list of inputs. If it changed together with `package.json`, which is the normal case, the build notices it and stops with the error that names `npm ci`. Only a change of `package.json` alone is not noticed. Tried with `scripts/editorBuild.ts` on a small copy in a temporary folder.
- **Proposed text:** "... does not notice that `package.json` names another version of an editor library, if `package-lock.json` has not changed too, `npm ci` has not run and no source has changed: ..."

## Tests

| Check | Result |
|---|---|
| `npm test` | Green: 26 files, 2410 passed, 363 skipped (the `@slow` ones), 0 known failures |
| `npm run lint` | Green |
| `npm --prefix test run typecheck` | Green |
| `npm --prefix test run rules:overview` | Green, the overview did not change |
| `npm run test:all` | Not run here. `todo.md` says that it was green |

The tests ran on commit `08574df` with the backlog change that is now commit `e5a3eb6`. That commit changes only `.doc/plans-issues.md`.

## Recommended follow-ups

1. Correct findings 1 to 8. After a change in a feature file, make the overview again and run the fast tests.
2. Optional, not part of this feature: a check in the slow test of finding 1 that the answers are still in the editor, and an example for finding 3 with an image that another program adds after the click.

## What was not checked

- The slow tests did not run in this review. The `@slow` rules were compared with their steps and with the code that collects the observations.
- Findings 1 to 4 come from the code, the comments and the existing tests. They were not tried in a real VS Code.
- The backlog entry "A table in a quote shows broken Markdown with `>` signs" (commit `e5a3eb6`) does not belong to this feature and was not reviewed.
- Whether the user finds each text easy to understand. Only the user can say that.

All 8 feature files were covered in full.

## Manual check

None planned, because the program does not change (specification, section 5). No bug was fixed, so there is no bug class to look for.

## Diagram

None: the design does not change.

## Re-review after follow-ups

Date: 2026-12-26. Reviewed: the uncommitted diff against `HEAD`.

**Verdict: approved, with three small text corrections left (all Low).** No finding of medium severity is open. Only descriptions, comments, the generated overview, one backlog entry and `todo.md` changed. No description line begins with a Gherkin keyword. A script found the full description of every rule of the four changed feature files in `.doc/rules-overview.md`.

| Finding | State |
|---|---|
| 1 `Send.UnreadNotSent` | Fixed |
| 2 `View.ToolbarWorks` | Fixed |
| 3 `Privacy.WebImagesAfterClick` | Fixed |
| 4 `File.LineEndingsKept` | Partly open, see below |
| 5 `File.RefusedEditReported` | Fixed |
| 6 `View.EnterWorks` | Partly open, see N1 and N2 |
| 7 `View.ShortcutsWork` | Fixed |
| 8 Backlog, `npm run webpack` | Fixed |

### Finding 4, still partly open (Low): `test/features/File.feature:512`

The condition says "all lines of a document". The head of the file (line 2) defines "document" as the text open in VS Code, and VS Code gives a mixed file one kind of line ending when it opens it. So the condition is true for every document, and it does not exclude mixed files. The next sentence about Git is then not right for a mixed file. `RoundTrip.BytesKept` says "file". Proposed: "If all lines of a file end in the same way, with LF or with CRLF, they still do so after an edit in the formatted view and a save, and new lines get the same ending."

### N1 (Low): `test/features/View.feature:793`

"Enter on an empty line of a quote ends the quote" is true only for an empty line at the end of the quote. If the next line belongs to the quote too, Enter adds a line and the quote goes on (`newLine` in `src/editor/commands.js`, the variable `ends`). Proposed: "But Enter on an empty last line of a quote ends the quote."

### N2 (Low): `test/features/View.feature:794`

"but not if all items have the same number" is not true for a list with one item. `sameNumbers` in `src/editor/commands.js` needs more than one item. The example `^1.·two` gives `1.·` and `2.·btwo`. Proposed: "but not if the list has two or more items and all have the same number."

### Not checked

- The test results are taken from the main session: fast tests, lint and type check green on this diff (2410 passed, 363 skipped, 0 known failures). No test ran in this re-review.
- The slow tests did not run. The new texts were compared with the scenarios, steps and code, not tried in a real VS Code.
- Texts that the diff does not change.

### After the re-review

The main session checked finding 4, N1 and N2 in the code and corrected all three texts as proposed. No finding is open. The two optional test ideas are in `.doc/plans-issues.md`.
