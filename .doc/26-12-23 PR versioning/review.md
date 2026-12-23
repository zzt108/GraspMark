# QA review: PR versioning

Reviewed on 2026-12-23: `git diff main...HEAD` (commits 62436bc and 5a91c37) against `spec.md`.

## 1. Summary and verdict

**Approved with follow-ups.** The feature does what the spec says: the real package carries 0.1.1, the number of its pull request, and `package.json` stays the same. No finding can give a package a wrong version or hide a failure. One small point differs from the spec: a stopped `vsce` ends with exit code 1, but without a message (F1).

| Check | Result |
| --- | --- |
| `npm run lint` | exit code 0 |
| `npm --prefix test run typecheck` | exit code 0 |
| `npm test` | 197 passed, 115 skipped, 1 known failure, 7.6 s |
| `npm run package -- --out <path with a space>` | exit code 0, version 0.1.1, 8 files in the package |
| `npm run test:all` | Not run in this review. Phase 3 reported 423 passed and 32 known failures, the same number of known failures as before |
| Working tree | Only this file was new |

F1 to F3 are fixed, see section 6.

The error cases were tried on copies outside the repository. For the exit codes a small stand-in script took the place of `vsce`.

## 2. Spec compliance

Section 2, files:

- [x] All listed files are changed as described. `.version/pr-1` is empty.
- [x] The `version` in `package.json` stays 0.1.0.
- [x] `README.md` and `NOTES.md` no longer name 0.1.0.
- [x] `CLAUDE.md` has the versioning slot, the test counts and `scripts/` in both places. Its mirror is the same file. The count 197 was seen, the count 423 is reported.
- [x] `.vscodeignore` is unchanged, and neither `.version/` nor `scripts/` is in the package.

Section 3, design:

- [x] `readMarkerNames` and `packageVersion` work as described. An error names every wrong entry (tried with two).
- [x] Node starts the pinned `vsce` without a shell, in the repository root, with the agreed arguments. Further arguments are passed on as a list.
- [x] In `vsce` 4.1.1, `--no-update-package-json` skips the whole step that would call `npm version` (`out/package.js:236`). So there is no Git commit or tag either.
- [x] Packaging prints no Node warning about the module type.

Section 4, edge cases:

- [x] No folder, empty folder, `pr-9` with `pr-10`, wrong names, a folder named `pr-9`, `.version` as a file, `0.1.0-beta`: covered by the fast rule.
- [x] A wrong name (`pr7`, `pr-7.txt`) stops `npm run package` with exit code 1 before `vsce` starts. Tried on a copy.
- [x] `vsce` fails: its exit code is passed on (tried with 3).
- [x] `vsce` does not start: with the file missing, Node's error is shown and the exit code is 1.
- [x] `vsce` is stopped: the exit code is 1. The missing message (F1) is fixed.

Section 5, verification:

- [x] `Package.VersionFromPr` has all 11 examples of the spec, runs in `npm test`, and leaves nothing in the temporary folder.
- [x] The rule can fail. Three deliberate errors each turned it red: last instead of highest number, a folder taken for a file, every reading error treated as "no folder". For three others see F2.
- [x] `Package.CarriesVersion` demands a marker, reads the versions from the real package, and compares the bytes of `package.json`. The old record is deleted before the build. Its pass is reported; the record on disk says 0.1.1 twice and "unchanged".
- [x] `Package.CarriesVersion` works out the expected version with the same code as the build. This is not circular, because the fast rule tests that code with fixed values.
- [x] No manual check was planned. The reason in the spec: the user sees only the version number of the installed extension, and the slow tests read it from the real package.

## 3. Findings

### F1 (minor): a stopped `vsce` gives no message

- Evidence: `scripts/package.ts:33` returns `result.status ?? 1` and prints nothing. Spec section 4 says: "An error is shown and the exit code is 1".
- Confirmed: a stand-in for `vsce` that ends itself with `SIGTERM` gives exit code 1 and no output at all.
- Effect: small. The failure is not hidden, but its reason is missing.

**Proposed:** replace line 33. The existing `catch` prints the message and sets exit code 1.

```ts
if (result.status === null) throw new Error(`vsce was stopped (${result.signal}).`);
return result.status;
```

### F2 (minor, missing tests): some promised behaviour can break without a red test

- `packageVersion` (`scripts/packageVersion.ts:25`). Each of these changes was tried alone on a copy, and `Package.VersionFromPr` stayed green:
  - the error names only the first wrong entry; the spec promises every one
  - `PR-7` is accepted; the spec lists it as wrong
  - a name with something before `pr-`, such as `xpr-7`, is accepted
- `scripts/package.ts:31-33`: no automatic test covers the exit codes. They were checked only by hand, in Phase 3 and in this review. Found by reading: only `buildPackage.ts` runs the script, and only for a package that succeeds.

**Proposed:** two more examples in the error table: `PR-7`, and `xpr-7` or a similar name. One example with two wrong entries that expects both names. For the exit codes, the user decides whether a test is worth it; the code is three lines long.

### F3 (nit): a marker with content is accepted

- Evidence: the message in `scripts/packageVersion.ts:28` says "Only empty files named pr-<number> belong in .version", but nothing checks that they are empty.
- Confirmed: `pr-5` with text in it gives 0.1.5.
- Effect: none on the version. Only the message promises more than the code checks.

**Proposed:** leave out "empty" in the message. A check of the content would add code without a benefit.

## 4. Recommended follow-ups

1. Repair F1, and F3 with it: one line each.
2. Add the examples of F2, then run `npm --prefix test run rules:overview`.
3. After a change in `scripts/`, run the slow tests again before the pull request is marked ready for review.
4. Commit the changed mirror of `CLAUDE.md` in AiPrompts, when the user asks.

## 5. Design as built

The flow matches the diagram of the spec, with two differences, marked in the notes.

```plantuml
@startuml
start
:npm run package;
:Read package.json and the names in .version/;
if (Version in package.json is three numbers,\nand every entry is a pr-<N> file?) then (no)
  :Show an error with the name or version;
  :Exit code 1;
  stop
else (yes)
endif
note right: Not in the spec's diagram:\nthe version of package.json is checked too,\nalso when there are no markers
if (Any markers?) then (yes)
  :Highest number becomes the last number;
else (no)
  :Take the version of package.json;
endif
:Node starts vsce with this version;
if (vsce was stopped?) then (yes)
  :Exit code 1;
  note right: F1: no message,\nthe spec asks for one
else (no)
  :Exit code of vsce;
endif
stop
@enduml
```

```plantuml
@startuml
[scripts/package.ts] as script
[scripts/packageVersion.ts] as rule
[vsce] as vsce
[Package.steps.ts] as steps
[buildPackage.ts] as build
folder ".version" as markers
file "graspmark.vsix" as vsix
file "package-versions.json" as record

script --> rule : asks for the version
rule --> markers : reads the names
script --> vsce : version, arguments
vsce --> vsix : writes
build --> script : npm run package (slow tests)
build --> vsix : reads both versions
build --> record : writes
steps --> rule : fast rule, expected version
steps --> record : slow rule reads
@enduml
```

## 6. Re-review of the fixes (2026-12-23)

Scope: the changes for F1 to F3. Done by the session that made them, not by a new reader.

- **F1: fixed**, in another way than proposed. On Windows a stopped `vsce` gives exit code 1 and no signal, so the proposed line would never have run. The script now prints a message whenever `vsce` does not succeed. Tried with stand-ins that stop themselves, end with 3 and end with 0.
- **F2: fixed.** Three new examples: `PR-7`, `xpr-7`, and two wrong entries that must both be named. Each turned red when the check it covers was loosened for a trial. The exit codes keep no automatic test (user, 2026-12-23).
- **F3: fixed.** The message no longer says "empty".

`npm run test:all`: 435 passed, 32 known failures, as before. `npm test`: 209 passed. Lint and type check are clean. No new findings.
