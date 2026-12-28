# DRY and SOLID analysis: a reliable test of automatic saving

Analysed on 2026-12-28: `git diff main...HEAD` of the branch `bug/automatic-saving` and the code directly around it in `test/window/realVsCode.ts` and `.eslintrc.js`. No production code changes, so this is about test code only.

## Summary and verdict

**Approved.** There are two findings, both of low severity. Neither has to be repaired before the merge.

The change makes the structure better. `joinUnsaved` no longer has two jobs, to run a case and to set VS Code up for it. The setup now goes through `WindowPlan.settings`, as for the windows of groups, links and scripts.

DRY means "Don't Repeat Yourself". SOLID stands for five design principles: Single Responsibility (SRP), Open/Closed (OCP), Liskov Substitution (LSP), Interface Segregation (ISP) and Dependency Inversion (DIP). YAGNI means "You Aren't Gonna Need It".

## Findings

### D1 (low): `joinUnsaved` does not say that one case needs special settings

- **Principle:** DRY (one piece of knowledge in two places) and a hidden condition between two functions.
- **Where:** `test/window/realVsCode.ts:618`, `:677`, `:1898`, `:1949`.
- **Evidence:** `joinUnsaved` leaves out Ctrl+S when `savedBy` is `'automatic saving'` (`:677`). That works only in a window with `SAVES_BY_ITSELF`, which is chosen about 1270 lines later (`:1949`). Before the change the function set this up itself. Its comment (`:618`) names what it needs, "Needs no open tab and leaves none", but not this. The same test on the same text is written twice, at `:677` and in `isAutomatic` (`:1898`).
- **Cost in practice:** small. If someone moves the case into another window, nothing is saved. `isSaved` hides the timeout, and the example turns red with the look of the old bug. The type `SavedBy` already catches a wrong spelling in either place.
- **Proposal:** add one sentence to the comment at `:618`: the case "automatic saving" needs a window with `SAVES_BY_ITSELF`. If the lines are touched anyway, move `isAutomatic` next to `JOIN_CASES` and use it at `:677` too.
- **Cost and benefit:** one to three lines. The reader of `joinUnsaved` sees the condition where it matters.

Re-review 2026-12-29: fixed. The comment names the window the case needs (`test/window/realVsCode.ts:621-624`), and `isAutomatic` stands next to `JOIN_CASES` (`:615`) and is used in `joinUnsaved` (`:687`).

### D2 (low, older than this change): the reason for `settings` stands at the wrong place

- **Principle:** none of SOLID; knowledge that is not where the reader looks for it.
- **Where:** `test/window/realVsCode.ts:1881`, `:1884`.
- **Evidence:** the comment "Set before the start: VS Code can miss a change of its settings while it starts" stands above the whole `WindowPlan`. It is true only for its field `settings`, which has no comment. The new lint message sends the reader to that field (`.eslintrc.js:24`).
- **Cost in practice:** very small. The comment is three lines above the field, but it reads as a description of all fields, and `stepsAfterRestart` is not set before the start.
- **Proposal:** move the comment down to `settings`.
- **Cost and benefit:** one line moves. Do it together with D1 or not at all.

Re-review 2026-12-29: fixed. The comment now stands at the field `settings` (`test/window/realVsCode.ts:1892-1893`).

## Looked at, and not a finding

- **Three kinds of `...inHalves(...).map(...)` in `WINDOWS`** (`:1946`, `:1950`, `:1954`): they look alike, but settings, preparation and number of parts differ. A helper would need a parameter for each and save almost nothing.
- **A field `settings` in each entry of `JOIN_CASES`, with grouping by it:** more general than the filter, but only one case needs settings (YAGNI).
- **`BUTTONS_EVERYWHERE`, `LINK_SETTINGS`, `SCRIPT_SETTINGS`, `SAVES_BY_ITSELF`:** four constants with different keys. No value is repeated. Two stand next to their steps and two next to `WINDOWS`; this costs nothing worth a change.
- **The filter used twice, once negated** (`:1946`, `:1949`): both use `isAutomatic`, so a case cannot get lost or run twice.
- **The two lint exceptions in `hideToolbar`:** two different reasons, one write each. A helper for writing the settings file would only hide the calls from the rule.
- **The reason in the lint message and at `WindowPlan`:** the same fact twice, but the message must explain itself where it appears.
- **OCP, LSP, ISP and DIP:** nothing in this change touches them. `joinUnsaved` takes only the parts of `Window` that it uses, and now one fewer.

## Recommended follow-up

D1 and D2 together are about four lines, mostly comments. They fit with L2 and L3 of `review.md`, which touch the same places. Alone they are not worth another round.

## What was not checked

- No build, lint or test ran.
- The rest of `test/window/realVsCode.ts`, the other test files and `src/` were not analysed.
- L1 to L4 of `review.md` were known and are not repeated or judged here.
