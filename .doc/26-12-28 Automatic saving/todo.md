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
