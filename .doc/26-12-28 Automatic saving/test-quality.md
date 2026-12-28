# Test review: a reliable test of automatic saving

Reviewed on 2026-12-28: the tests that `git diff main...HEAD` touches and the rule they serve, `File.SaveKeepsNewerText`.

## Verdict

**The change to the tests is good.** The branch removes no assertion and changes no rule, step or expected value. The example "automatic saving" still fails if nothing saves the file, or if one of the two texts is lost. There is one finding of medium severity, which was there before this branch, and two of low severity.

## Findings

### T1 [MED]: "no message was shown" cannot fail for "Save" at closing the tab

This fault was there before the branch.

- `test/features/File.feature:560` is the row `"Save" at closing the tab`. It ends with the step "And no message was shown in the window" (`:552`).
- `test/window/realVsCode.ts:664` records only `after: { file }` for this case. It never reads the messages of VS Code.
- `test/features/steps/File.steps.ts:482` puts `[]` in place of the missing messages, so `:538` compares `[]` with `[]`.

**Fault that goes unnoticed:** Graspmark or VS Code shows an error message while the tab closes, and the file still holds both texts. The row stays green.

**Proposal:** also read `.notifications-toasts .notification-list-item` at `realVsCode.ts:664`, as `crossedState` does at `:515`, and remove the `[]` fallback at `File.steps.ts:482`.

Re-review 2026-12-29: fixed. The messages are read after "Save" at closing the tab (`test/window/realVsCode.ts:674`) and the `[]` fallback is gone (`test/features/steps/File.steps.ts:483`); the row was red in the trial run with a message in the window.

### T2 [LOW]: no test shows that an automatic save itself brings in the newer text

This was also so with the delay of 1 second.

`review.md` describes this under "Would the example still find a real fault?" and does not count it as a finding. I count it as a small gap, because the rule names automatic saving.

- The other program writes right after the typing. Graspmark reads the changed file after 200 ms (`src/fileSync.ts:12`) and joins it long before the save after 3 seconds. So the example shows that the text is joined first and then saved by itself.
- It does not show that the hook before a save (`src/markdownEditor.ts:222-224`) works for an automatic save.

**Fault that would go unnoticed:** the hook runs only for `e.reason === TextDocumentSaveReason.Manual`. Then a program that writes just before an automatic save is not protected. No test in `test/` sets another reason or another automatic save (searched for `autoSave` and `SaveReason`). This was read, not tried with a changed Graspmark.

**Proposal:** accept it. The hook has no filter for the reason today, and a test that writes just before the save would depend on timing, which is what this branch removes.

Re-review 2026-12-29: accepted by the user, the finding stays as it is (`todo.md:34`).

### T3 [LOW]: nothing notices if the lint rule stops matching

`review.md` L1 is about spellings that the rule misses. This is another point: the rule itself can stop working without a sign.

- The rule matches the name `settingsFile` (`.eslintrc.js:23`). After a rename of that variable, or a broken selector, `npm run lint` stays green.
- The two `eslint-disable-next-line` comments in `hideToolbar` (`test/window/realVsCode.ts:1156` and `:1174`) would then be unused, but `package.json:160` does not report unused comments.

**Proposal:** add `--report-unused-disable-directives` to the script `lint`. Then the two exceptions also prove that the rule still matches. Tried without a change of files: the whole repository is green with this option today, and an unused comment in `test/window/` is an error (ESLint 7.32.0). It does not help if both exceptions are removed.

Re-review 2026-12-29: fixed. `package.json:160` reports unused exceptions; with the rule switched off on the command line, both exceptions (`test/window/realVsCode.ts:1166`, `:1184`) are lint errors.

## The known points of `review.md`

- **L1, L2, L3:** I agree, and none is worse than stated. For L3: the save comes about 3.3 seconds after the write and the file is read after 5.5 seconds, so about 2 seconds are left.
- **L4:** about the backlog, not about tests. Not checked.

## Test quality checklist

Only items that fail are listed.

| Test or step | Item | Result |
| --- | --- | --- |
| Row `"Save" at closing the tab`, step "no message was shown" | 1, Can it fail? | No, see T1 |
| Row "automatic saving" | 6, wall clock without a seam | It depends on a delay of 3 seconds and waits of 4 and 1.5 seconds. Accepted in `spec.md` section 4 |

- **Silent green, other ways:** none found for "automatic saving". Without the settings of its window nobody saves, and the file differs from the expected text. Without the observation, `File.steps.ts:479` fails. `:480` checks that the typed letter was in the view before the save.
- **Vocabulary and declarative steps:** no step is new or changed.
- **Redundant tests:** none. No test is proposed for deletion. Only the row "automatic saving" runs automatic saving in real VS Code.
- **Rules overview:** matches. The branch changes no feature file, and the `meta` tests are green. `.doc/rules-overview.md:42` still lists `File.SaveKeepsNewerText` as covered.

## Coverage

Not measured, as the **Coverage** slot of the project says. The branch changes no production file (`src/` is not in the diff), so there is no changed code without a test.

## Wording

The branch changes no rule and no scenario. The main session adds the result of the BDD Simple English review here, if it runs one.

Note of the main session: no review of the wording ran, because no text of a rule or scenario changed.

## Test results

| Command | Result |
| --- | --- |
| `npm test` | green: 4455 passed, 660 skipped, no known failures, 73 seconds |
| `npm run lint` | green |
| `npm --prefix test run typecheck` | green |
| `npx eslint --report-unused-disable-directives` over `src test scripts` | green |

## What was not checked

- No slow test ran and VS Code was not started. The green slow run of the QA review was not repeated.
- No fault was put into Graspmark or into the tests, so T1 and T2 come from reading the code.
- The measurements in `facts.md` were not checked again.
- The rest of the test suite, outside `File.SaveKeepsNewerText` and the changed code.

## Notes of the main session (2026-12-28)

- **T1:** holds. The code was read again: only `{ file }` is recorded at `:664`, and the step fills in `[]`.
