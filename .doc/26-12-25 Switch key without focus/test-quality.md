# Test review (Phase 5): a key of its own for the switch

Written on 2026-12-25. Scope: the tests in `git diff main...HEAD` on `bug/switch-key-focus` and `.doc/rules-overview.md`. Done by reading only; no test, build or package command was run.

## Verdict

**Accepted, with follow-ups.** No `[BUG]`, no `[HIGH]`. One `[MED]`, five `[LOW]`. The new and changed tests would fail without the fix, and section 5 of `spec.md` is covered. T1 is the one worth fixing before the feature is closed: the new example does not check the condition that makes it able to catch this bug.

## Findings

### T1 `[MED]` "Outside the opened folder" and "no Markdown file selected in the Explorer" are never checked

`test/features/View.feature:44`, `test/features/steps/View.steps.ts:105`, `test/window/realVsCode.ts:134-139`, `:531`

The old clauses fail only when the Explorer has no `.md` file selected. Nothing records or asserts that. The `Given` compares the file name and the view; the name is a constant in the observing code (`realVsCode.ts:137`), and the work folder holds a `SKILL.md` too.

Where it misleads: VS Code gets `join(work, 'SKILL.md')` instead of `join(outside, 'SKILL.md')` (line 531). Every assertion of the `Given` still holds, VS Code selects the file in the Explorer, the old clauses become true, and the scenario is green with the bug back. The issue file measured exactly this: in the opened folder the key "switches in the tries, because the Explorer has the file selected". The same applies if something selects an `.md` file in the Explorer before `switchFromExplorer` runs; it works today because it is the first call in `use`, and nothing says it has to be.

Proposed fix: in each round, after the Explorer has the focus, record the names of its selected and focused rows (for example `.monaco-list-row.selected` and `.monaco-list-row.focused` inside `.explorer-folders-view`; I did not verify these class names) and assert in the `Then` that none ends in `.md`. Add one line at `realVsCode.ts:423` that this call has to come first.

### T2 `[LOW]` The wait for the Explorer uses the limit for a key event, and drops the reason

`test/window/realVsCode.ts:142-143`

`KEY_LIMIT_MS` (2 s) is documented as the time for the answer to one key event. Here it limits opening and focusing the Explorer, the first command of the run, right after VS Code starts. Any failure becomes `false`, so a slow machine gives only `expected [false, true]`. This is a red, never a false green. The flakiness is suspected, not observed.

Proposed fix: a constant of its own with a longer limit (for example 10 s).

### T3 `[LOW]` Two steps ignore the key they name, and the recorded keys are typed text

`test/features/steps/View.steps.ts:110-116`, `test/window/realVsCode.ts:147`

The `Then` does not take its `{string}`, and the `And` discards it (`_key`). Editing the feature to `Then "Ctrl+B" goes to the Explorer ...` stays green. The labels in `rounds[].keys` are two literals, not derived from `EXPLORER_KEYS` and `SWITCH_KEYS`, so the `When` compares the feature text with a second copy of it.

Proposed fix: compare the captured key with `round.keys[0]` in the `Then` and with `round.keys[1]` in the `And`; build the labels from the two arrays.

### T4 `[LOW]` The fast check types the view ID itself

`test/support/markdownFiles.test.ts:48`

`graspmark.formattedView` is written into the list of cases. If the `viewType` in `contributes.customEditors` (and in the code) is renamed and the "when" clause is not, the fast tests stay green; only the slow `SKILL.md` examples would fail (`a.md` still passes through `editorLangId == markdown`).

Proposed fix: build the lists from `contributes.customEditors[0].viewType`.

### T5 `[LOW]` The rule's wording does not say what the new example checks

`test/features/View.feature:22`

"The switch opens the other view of the same document." says nothing about the focus, which the new example and `README.md` promise. The wording is the user's; proposal: "The switch opens the other view of the same document, wherever the focus is." Then regenerate the overview.

### T6 `[LOW]` Four new step phrases without a reason in a done note

`test/features/View.feature:44-47`, `todo.md` task 1

`feature-files.md` asks for a reason for each new step phrase. `todo.md` has none.

Proposed fix: one line under task 1 (no existing step can say "outside the folder" or "two keys, twice").

## Suspected, not proven

- Second round: `explorerHasFocus` is sampled once, and the formatted view may take the focus asynchronously after its content is visible. If it did so after that sample, `Shift+Alt+V` would be pressed in the text. A wrong clause for the plain-text direction is still caught by the fast check (`markdownFiles.test.ts:53`, exact text), so no change is proposed.

## Checked, with no finding

- **Would fail without the fix (by reading).** Old package: the two `Shift+Alt+V` rows and the `SKILL.md` example get no switch; in the new example `Ctrl+Shift+E` switches the view, so `explorerHasFocus` and `viewBefore` are wrong. New key with the old clauses: the first round of the new example does not switch. Old clauses in the fast check: `TO_FORMATTED` does not match, and the exact text for the plain-text key differs.
- **Every `Then` reads an observation.** `explorerHasFocus`, `viewBefore` and `viewAfter` come from the window.
- **Failures are not hidden.** An error or the run limit goes into `harnessError`, which turns every window step red (`test/support/observed.ts:29`); old result files are removed before a run. A round that does not switch ends the loop, and the `When` then sees one round instead of two.
- **Time limits.** `viewAfterWaiting` returns what it sees, so a timeout cannot produce the wanted view.
- **Regex cases.** Both whole-ID negatives (`graspmark.formattedViewer`, `my.graspmark.formattedView`) are there; the anchored pattern leaves no room for `resourceLangId` or `resourceExtname`.

## Section 5 of `spec.md`

| Item | Covered by |
| --- | --- |
| `SKILL.md` outside the folder, focus in the Explorer, twice | "The focus is in the Explorer" (see T1) |
| `Ctrl+Shift+E` in a Markdown file: Explorer focused, view stays | the same example, from both views |
| The examples of before get the new key | outline rows and the `SKILL.md` example |
| Fast: clauses read, pattern tried, no `resource...` | `the keys of the switch` |
| Bug class | the new example and the clause check |

"Another file type is active" (section 4) and "in a `.ts` file nothing switches" (tried by script) have no example of their own; the fast check covers the clause.

## `.doc/rules-overview.md`

Matches the feature files. Parsed with the Gherkin parser and compared: 36 rules, 36 rows, every scenario and case count equal. `View.SwitchCommands` is 3 scenarios and 6 cases (4 rows and 2 scenarios).

## Coverage

Not measured in this project (`CLAUDE.md`, Coverage slot); the diff changes no program code.

## Not checked

- No test was run. The author's slow run (2055 passed) and the reported red run are not verified. `test/out/window-observations.json` (12:58) holds the values the new example expects; I did not verify which code produced it.
- The key on a Mac, and Alt+Shift with the Windows keyboard language.

## Re-review of the follow-ups

2026-12-25. `npm test`: 1716 passed, 339 skipped; lint and type check clean. The slow examples were not run here.

| Finding | Result |
| --- | --- |
| T1 Explorer selection | **Fixed.** `chosenInExplorer` is recorded and asserted, and the order is noted on `switchFromExplorer`. The assertion would also pass if the selector matched nothing; the author reports that it showed `SKILL.md` for a file inside the folder, so it does match |
| T2 limit | **Fixed** (`EXPLORER_LIMIT_MS`) |
| T3 keys | **Fixed.** Both steps compare the named key; the labels come from the pressed arrays |
| T4 view ID | **Fixed** |
| T5 rule wording | **Fixed.** The overview shows the new wording, 5 scenarios and 8 cases |
| T6 new step phrases | **Fixed** (`todo.md`) |

New examples: see "Re-review of the follow-ups" in `review.md`.
