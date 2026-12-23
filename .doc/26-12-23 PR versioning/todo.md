# Todo: PR versioning

Works from `spec.md`. Branch: `feature/pr-versioning`. One task at a time: code, tests, tick.

After each change of a feature file: `npm --prefix test run rules:overview`, else `npm test` fails.

## Phase 2

- [ ] **T0. Draft pull request.** Commit the feature folder, push the branch, open the draft pull request.
  - **Verification:** `gh pr view` shows a draft against `main` in `zzt108/GraspMark`; its number is known.

## Phase 3

- [ ] **T1. Marker of this pull request.** Add the empty file `.version/pr-<N>` with the number from T0.
  - **Verification:** `git status` shows exactly this file, and it is empty.

- [ ] **T2. The version rule.** Test first, rule `Package.VersionFromPr` in `test/features/Package.feature`, with every example of spec section 5 and steps that use a real temporary folder. Then `scripts/packageVersion.ts` and `scripts/package.json`. `Package.steps.ts` leaves `ONLY_SLOW_STEPS` in `test/vitest.config.ts`.
  - **Verification:** the new examples fail before the code exists and pass after it; `npm test` runs them, and does not run `Package.OnlyNeededFiles`.

- [ ] **T3. The package script.** `scripts/package.ts`; `package` and `lint` in `package.json`; `include` in `test/tsconfig.json`.
  - **Verification:** `npm run package` writes `graspmark-0.1.<N>.vsix` without the Node module warning and leaves `package.json` unchanged; `npm run package -- --out <path with a space>` works; with a file `.version/pr7` it ends with an error that names `pr7`, a non-zero exit code and no `.vsix` (remove the file afterwards); a `vsce` that cannot start gives exit code 1; `npm run lint` and `npm --prefix test run typecheck` pass, and both find a deliberate error in `scripts/package.ts`.

- [ ] **T4. The version in the built package.** Rule `Package.CarriesVersion` (`@slow`), its steps, and the new record in `test/support/buildPackage.ts` and `paths.ts`.
  - **Verification:** `npm --prefix test run typecheck` and `npm test` pass. The rule itself is seen to pass in T6.

- [ ] **T5. Documents.** Version number out of `README.md`; install command and one sentence on the version in `NOTES.md`; `CLAUDE.md` (PR versioning slot, test counts, `scripts/` in Layout and in the list for the slow tests).
  - **Verification:** no `0.1.0` is left in `README.md` and `NOTES.md`; `npm test` passes, including `Meta.OverviewCurrent`; the mirror of `CLAUDE.md` is the same as the file.

- [ ] **T6. All tests.** `npm run test:all`, about 90 seconds. Say so before starting it.
  - **Verification:** everything passes, including `Package.CarriesVersion` and `Package.OnlyNeededFiles`; the number of known failures has not changed.

Manual check: none, see spec section 5.
