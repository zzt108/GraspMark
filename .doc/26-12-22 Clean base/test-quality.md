# Test review: Clean base (Milestone 0b)

Reviewed on 2026-12-23 at commit 79ab95b: the tests in `git diff main...HEAD`, with the checklist of the `test-review` skill. Only items that fail are listed. `review.md` F1 already covers the host half of the edit numbers.

## 1. Summary and verdict

**Good, with two gaps to close (T1, T2).** Most trials with a broken page turned the right rule red. T1 is a mistake made in the split into fast and slow tests: one scenario judges results of an old VS Code run.

No slow run was made for this review; the last one (361 passed) was on the code of this commit, apart from two text lines that the test reporter prints.

| Trial, one at a time and undone | Fast tests |
| --- | --- |
| The page is never read-only | red: File.NothingWrittenBeforeLoading |
| The page stays read-only | red: File.EditReachesFile and others |
| A page that was loaded again ignores the number of its first text | red: File.EditReachesFile |
| The first text can be undone | red: File.OpenCloseUnchanged |
| The page ignores the edit number | red: File.EditReachesFile, File.RefusedEditReported |
| An old text sets the flag that swallows the next change | **green: T2** |
| Policy: styles from every address | **green: T3** |
| Policy: inline scripts allowed | **green: T4** |
| Policy: no `data:` images | **green: T4** |

## 2. Findings

### T1 [HIGH] A fast scenario judges the results of an old VS Code run

- Checklist 1 and 6. `File.OpenCloseUnchanged`, "Opening and closing leaves the file alone", needs VS Code but has no `@slow`. `npm test` reads `test/out/observations.json` from the last slow run.
- Seen: without that file `npm test` fails with 9 red tests (a fresh checkout). With it, the scenario stays green whatever the code does now.
- Cause: nothing stops a fast test from reading old results.
- **Proposed:** tag the scenario. In the `page` project, `readObservations` and `readWindowObservations` throw an error that names `@slow`, so that a forgotten tag is always red.

### T2 [HIGH] Nothing checks that an ignored old text leaves the next keystroke alone

- Checklist 1. The spec says that the page ignores an old text "before it touches `suppressNextDataChangeEvent`". With the order turned round all 151 fast tests stay green.
- What a user would lose: they save while typing, and the next letter does not reach the document.
- **Proposed:** a new example under `File.EditReachesFile`: `xy` was typed, the text of edit 1 arrives, `z` is typed; the page posts `alphaxyz` with this keystroke. Existing step phrases are enough.

### T3 [MED] The font part of `Privacy.NoNetworkRequests` cannot fail

- Checklist 1. The editor build contains `@import url(https://fonts.googleapis.com/…)`, but not at the beginning of its style sheet, and browsers ignore an import there. Seen in Chromium: no request for the font even without any policy, and no blocked request.
- So the font was never loaded, in the original neither. `facts.md` said so only from reading the code. `brief.md` and the README repeat it, and the exception for the font in `test/browser/editorPage.ts` is never used.
- The policy stays useful: the upgrade in Milestone 0c can change the order of the styles.
- **Proposed:** correct `facts.md`, `spec.md`, `brief.md` and the README; remove the exception. The policy for styles is then checked together with T4.

### T4 [LOW] Parts of the page's policy are not checked

- Scripts without the nonce, styles from other addresses, and `data:` images can change without a red test. The editor removes scripts from documents itself, so the policy is the second line of defence.
- **Proposed:** one fast check beside `builtPage.check.ts`: an inline script without the nonce does not run, a style sheet from another address is not requested, a `data:` image is shown.

### T5 [LOW] Some texts in the feature file are not compared with what was done

- Checklist 10. In the scenarios of the window run, `"alpha" was opened …` and `"xyz" was typed …` ignore their texts. Changing them in the feature file changes nothing, so the scenario could describe something that did not happen. The probe's scenarios do compare them.
- **Proposed:** the window run records the text it opened and typed; the steps compare.

### T6 [LOW] A comment and a cast from the old type version

- Checklist 9. `test/probe/realWindow.ts:13` says that `@types/vscode` 1.63.1 lacks the tabs; it is 1.150.0 now.
- **Proposed:** use the real types, delete the interface and the cast.

## 3. Vocabulary, silent-green risks, overview

- **Vocabulary:** `was not marked as changed` and `is not marked as changed` say the same with two phrases. They read different observations; accepted.
- **Silent green:** texts are quoted, line endings are named. Steps that only read an observation check first that it exists and belongs to the example, apart from T5.
- **Declarative steps:** no finding.
- **Overview:** `Meta.OverviewCurrent` is green; `.doc/rules-overview.md` matches the feature files.

## 4. Coverage

Not measured: the **Coverage** slot in `CLAUDE.md` says why. Read by hand instead, for the changed production files:

| Location | What the code does | Risk if it is wrong | Severity | Proposal |
| --- | --- | --- | --- | --- |
| `src/markdownEditorInitScript.js`, the order in `documentChanged` | ignores an old text without side effects | a letter is lost | [HIGH] | T2 |
| `src/pageHtml.ts`, policy for scripts, styles, `data:` | second line of defence | a gap stays unnoticed | [LOW] | T4 |
| `src/markdownEditor.ts`, `plainPaste` | pastes as plain text | pasting does nothing | [MED] | in the backlog already |
| `src/markdownEditor.ts`, `disposed` in `initialized` | sends nothing to a view that was closed while an edit was waiting | an error in the log, no lost text | [LOW] | accept: a matter of milliseconds |
| `src/markdownEditor.ts`, `localResourceRoots` | limits the files the page may read | too narrow: `View.Opens` is red; too wide: unnoticed | [LOW] | accept: two fixed folders |
| `src/pageHtml.ts`, the editor fails to start | logs one fixed line | none | [LOW] | accept: no logic |
| `src/extension.ts`, messages without an active document | tells the user | none | [LOW] | accept: not changed in this feature |

`src/editQueue.ts` has a unit test for every branch.

## 5. Recommended follow-ups

T1 and T2 now. T3, T4, T5 and T6 are small and can go with them. All but T5 can be checked with the fast tests; T1, T5 and T6 need one slow run (about 90 seconds) before the merge, which is due then anyway.

## 6. Re-review after the follow-ups (2026-12-23)

The user accepted T1 to T6; tasks 21 to 26 in `todo.md`. The fast tests are green with and without `test/out/`. The slow tests ran after the changes of `dry-solid.md`: 375 passed, 32 known failures as before.

| Finding | State | Checked by |
| --- | --- | --- |
| T1 | fixed | without the tag: 9 red tests, the message names `@slow` |
| T2 | fixed | the trial of section 1 turns only the new example red |
| T3 | fixed | the fast tests are green without the exception for the font |
| T4 | fixed | each of the three policy trials turns exactly one of the three checks red |
| T5 | fixed | each of the six texts, changed in the feature file, turns its example red |
| T6 | fixed | type check and the slow tests are green |

T5 also covers `View.PlainTextByDefault` and the example of the installed package in `View.Opens`, whose texts were ignored in the same way.

No new findings.
