# Tasks: a reliable test of automatic saving

Specification: `spec.md`. The tests that change are slow ones, so `npm test` does not run them.

**Decision (user, 2026-12-28):** no Example Mapping. **Why:** the rule `File.SaveKeepsNewerText` already says what is expected, and the behaviour does not change.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.
  - **Done:** `.version/pr-19`.

**Decision (Claude, 2026-12-28):** automatic saving waits 3 seconds instead of 1 in the test. The user approved it with the changed spec. **Why:** the spec review found tries in which the save came before the other program wrote (`facts.md`, second measurement).

- [x] **2. A window of its own for the automatic case** (`test/window/realVsCode.ts`): settings before the start, delay 3000; `joinUnsaved` no longer writes the settings file and no longer waits for it.
  - **Verification:** the type check is green. The other 5 cases still run in two windows. The slow run in task 4 shows the example green.
  - **Done:** as planned.

**Decision (user, 2026-12-28):** a lint rule keeps the fault from coming back. **Why:** the same mistake is easy to make in a later test, and only shows weeks later in a random red run.

- [x] **3. Lint rule** (`.eslintrc.js`, only for `test/window/`): refuses `writeFileSync` of `settingsFile` or `window.settingsFile`, with two exceptions in `hideToolbar`.
  - **Bug class:** settings of VS Code that are changed while it starts.
  - **Verification:** with the old lines of `joinUnsaved` put back for a trial, `npm run lint` reports both. Without them it is green.
  - **Done:** the trial put back one write of `settingsFile` and one of `window.settingsFile`; both were reported. Without them lint is green.
- [x] **4. Whole run:** `npm test`, lint, type check, then `npm run test:all` (2 to 3 minutes).
  - **Verification:** all green. The time of the slow run is written down here next to the time of a run before the change.
  - **Done:** all green, no known failures. The slow run took 172 seconds before the change and 178 after it, one run each.
- [x] **5. Backlog:** the entry of the bug goes, and the order of the next work moves up. The throwaway files of the measurement in `test/out/` are deleted.
  - **Verification:** `.doc/plans-issues.md` does not name the bug any more, and no link points to the removed entry.
  - **Done:** as planned.

## After the reviews

**Decision (user, 2026-12-29):** L2, L3 and L4 of the QA review, T1 and T3 of the test review, and D1 and D2 of the DRY and SOLID analysis are repaired. **Why:** each costs a few lines. L2 lets a red run name its cause, and T1 was a check that could not fail.

**Decision (user, 2026-12-29):** L1 (spellings that the lint rule misses) and T2 (no test for newer text at the very moment of an automatic save) stay as they are and do not go into the backlog. **Why:** no test uses such a spelling today, and a test for T2 would depend on milliseconds.

- [x] **6. The observation names its cause** (L2, T1; `test/window/realVsCode.ts`, `test/window/observations.ts`, `test/features/steps/File.steps.ts`): the file is read directly before the other program writes, and the messages are read after "Save" at closing the tab.
  - **Verification:** with a wait of 4.5 seconds before the write, and with a message put into the window, both examples are red for the right reason.
  - **Done:** both were red in one slow run with these two faults, and nothing else of the rule. The faults are out again.
- [x] **7. The lint rule cannot stop unnoticed** (T3; `package.json`): `--report-unused-disable-directives`.
  - **Verification:** with another name in the rule, `npm run lint` reports both exceptions of `hideToolbar` as unused.
  - **Done:** as planned.
- [x] **8. Comments and backlog** (L3, L4, D1, D2): the upper limit of the delay, the window that the automatic case needs, the comment at `settings`. The backlog entry about the narrow window goes.
  - **Verification:** `npm test`, lint, type check and `npm run test:all` are green.
  - **Done:** all green, no known failures.
