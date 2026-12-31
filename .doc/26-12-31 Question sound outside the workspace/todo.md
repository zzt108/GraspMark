# Tasks: a sound for question files outside the opened folders

**Decision (user, 2026-12-31):** Graspmark rings for question files on a tab, seen before, and in the projects of Claude Code; the extension keeps the list, the skill does not change. **Why:** the user works on several projects and opens only the question files.

**Decision (user, 2026-12-31):** the spoken project name is a second feature, and independence from Claude Code is in the backlog. **Why:** the silent bell should be repaired first; in the long run Graspmark has to work with other tools.

**Decision (user, 2026-12-31):** outside the opened folders Graspmark looks every 3 seconds and watches nothing. **Why:** a watcher on `.doc` stops Windows from renaming the project folder.

- [x] **1. Projects and paths.** New `src/questionPlaces.ts`: the trusted projects of `.claude.json` (home folder and environment as arguments), the form of a path, no network paths, the last good list after a failed read. Tests in `test/support/questionPlaces.test.ts`. Fault caught: a half-written file empties the list, or one folder counts twice.
  **Verification:** `npm test` green; each new test fails without its code.
- [x] **2. Remembered files.** Same module: add, list, forget when the folder is gone, write an unusable entry again. Fault caught: a deleted file is forgotten although its folder is there.
  **Verification:** `npm test` green.
- [x] **3. The look.** Same module: find the question files in the root, `.doc/` and the user's `folder`; report the first find as "at the start" and a changed time or size as a change. `Rule: Sound.WatchedFiles` in `test/features/Sound.feature`, steps in `Sound.steps.ts`, the fast rows of the spec. Fault caught: an answered file found later rings; a `.doc` that comes later stays silent.
  **Verification:** `npm test` green.

**Decision (user, 2026-12-31):** for a file outside the opened folders only the user's `sound` counts, and `off` is not written into the shared memory. **Why:** VS Code would give the value of another project, and another window must not be silenced.

- [x] **4. The sound value.** `src/questionBell.ts`: a silent round can stay out of the memory. Fast rows for `off` outside and for two windows. Fault caught: a window with `off` silences the window that has the project open.
  **Verification:** `npm test` green.
- [x] **5. Through VS Code.** `src/vsCodeQuestions.ts`: tabs, remembered files, projects, the look every 3 seconds, disposal. Text of the setting `sound` in `package.json`.
  **Verification:** `npm run lint` and `npm run webpack` without errors.
- [x] **6. Slow tests (bug class).** Three `@slow` rows: a tab outside, a restored tab, a listed project. Every test copy gets a `CLAUDE_CONFIG_DIR` of its own (`test/support/portableVsCode.ts`). Fault caught: a question file outside the opened folders gives no bell, which is this bug.
  **Verification:** `npm run test:all` green on the hidden desktop (3 to 4 minutes).
  Technical repair of the test (2026-12-31): the slow examples look at the remembered files, not at the memory of rounds, because with `sound` `off` a round of a file outside stays out of that memory.
- [x] **7. Documents.** `docs/user-guide.md`, `NOTES.md`, `.doc/rules-overview.md`, the layout in `CLAUDE.md` of the main folder.
  **Verification:** `npm test` green, `npm --prefix test run typecheck` without errors.

**Decision (user, 2026-12-31):** the QA findings F1, F2, F3, F4, F6, F7, F8 and F9 are repaired now, F5 goes to the backlog; no test review and no DRY/SOLID analysis. **Why:** the QA review has shown the weak tests already.

- [x] **9. Tests that check the real logic (review.md F1, F7, F8).** `soundChoice` and `addressOfTab` in `questionPlaces.ts`, used by the extension and the test helper; the slow window opens the formatted view. Fault caught: another project's `sound` value counts, or the tab of the formatted view is missed.
  **Verification:** `npm test` and `npm run test:all` green.
- [x] **10. Small repairs (review.md F3, F4, F6, F9).** A drive that is not connected keeps its files; no look where no sound can come; two known limits in the spec.
  **Verification:** `npm test` green.
- [x] **11. Version marker (review.md F2).** `.version/pr-<N>` with the number of the pull request, after it is opened. No test: the build reads the marker.
  **Verification:** `npm run package` writes a higher version.

- [x] **8. Guided manual check** in the test copy of VS Code, with a test `.claude.json`: (1) a round in a question file of another folder, on a tab; (2) a first round in a listed project, the file not open. Both give the signal.
  **Verification:** the user hears both signals; recorded in `manual-check.md`.
