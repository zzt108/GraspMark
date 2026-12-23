# Spec: PR versioning

Status: approved by the user on 2026-12-23, with the changes from `spec-review.md` (F1 to F8). Three examples added on 2026-12-23 by the QA review. Finished on 2026-12-23.

## 1. Context & Goal

`npm run package` takes the version from `package.json`, so every package is called 0.1.0 and nobody can tell two of them apart. From now on the last number of the version is the number of the pull request the package comes from: `0.1.<N>`.

The number comes from empty marker files, `.version/pr-<N>`. Phase 2 of each feature adds one, right after its draft pull request is opened. The highest number wins. Two features never edit the same line, so they cannot conflict over the version.

Not in this feature:

- counting the builds within one pull request: all of them carry the same version
- publishing to the Marketplace, Git tags and GitHub releases
- creating the marker file automatically; `dev-workflow` Phase 2 does it

## 2. Affected Files

| Path | Change |
| --- | --- |
| `scripts/packageVersion.ts` | New: reads the marker names and works out the version |
| `scripts/package.ts` | New: calls `vsce` with that version |
| `scripts/package.json` | New: `{ "type": "module" }`, so that Node loads the scripts without a warning |
| `package.json` | The `package` script runs `node scripts/package.ts`; `lint` also covers `scripts`. The `version` field stays 0.1.0 |
| `.version/pr-<N>` | New, empty: the marker of this feature's own pull request |
| `test/features/Package.feature`, `test/features/steps/Package.steps.ts` | Two new rules and their steps |
| `test/support/buildPackage.ts`, `test/support/paths.ts` | Also record the versions in the package, and whether the build changed `package.json`. The old record is deleted before the build, like the other results |
| `test/tsconfig.json` | `include` also lists `../scripts/**/*.ts`, so both new scripts are type-checked |
| `test/vitest.config.ts` | `Package.steps.ts` leaves `ONLY_SLOW_STEPS`, because it gets a fast rule |
| `README.md` | The version number is removed |
| `NOTES.md` | The install command becomes `graspmark-<version>.vsix`; one sentence on where the version comes from |
| `.doc/rules-overview.md` | Generated |
| `CLAUDE.md` (gitignored, mirrored) | The PR versioning slot, the test counts, `scripts/` in Layout and in the list of changes that only the slow tests cover |

`.vscodeignore` needs no change: it lists the allowed files, so neither `.version/` nor `scripts/` gets into the package.

## 3. Architecture & Data Flow

`scripts/packageVersion.ts` holds the decision and has no side effects apart from reading one folder:

- `readMarkerNames(folder: string): string[]` returns the names in the folder, a subfolder as `name/`, or an empty list if the folder does not exist.
- `packageVersion(baseVersion: string, markerNames: string[]): string` returns the version, or throws an error that names every wrong entry, or the base version if that is not three numbers.

`scripts/package.ts` connects it to the tools. It reads `version` from `package.json`, asks for the package version, and starts the pinned `vsce` with it: Node itself runs `node_modules/@vscode/vsce/vsce` in the repository root, without a shell. Its own arguments are passed on, so `npm run package -- --out <path>` works as before. It exits with the exit code of `vsce`, and with 1 if `vsce` could not be started or was stopped.

The call is `vsce package <version> --no-update-package-json --no-dependencies --allow-missing-repository <arguments>`. `--no-update-package-json` tells `vsce` to put the version into the package only, not into our `package.json`.

The first two numbers come from `package.json`, only the last one from the marker. A later step to 0.2 is therefore one edit in `package.json`.

The scripts are TypeScript, which Node 24 runs directly, as the test scripts already do. This way the tests import the same code that the build runs, with type checking.

Tried on 2026-12-23 with `vsce` 4.1.1: with 0.1.7 as argument, both `extension/package.json` and `extension.vsixmanifest` in the package say 0.1.7, and the project's `package.json` stays the same. With 0.1.0, the version `package.json` already has, the packaging works too.

**Responsibilities:** the version rule can be tested without building a package, because it is separate from the script that starts `vsce`.

## 4. Edge Cases & Risks

| Case | Behaviour |
| --- | --- |
| No `.version/` folder, or an empty one | The version of `package.json`, unchanged |
| `pr-9` and `pr-10` | Compared as numbers: 10 wins |
| Any other entry: `pr7`, `pr-`, `pr-0`, `pr-07`, `PR-7`, `.gitkeep`, any subfolder, also one named `pr-9` | The packaging stops with an error that names the entry. No package is made |
| `.version/` cannot be read for another reason than not existing | The error is passed on, never treated as "no markers" |
| The version in `package.json` is not three numbers, e.g. `0.1.0-beta` | The packaging stops with an error that names the version |
| Path with spaces in `--out` | Arguments go to `vsce` as a list, without a shell |
| `vsce` fails | Its message is shown and the exit code is passed on |
| `vsce` does not start, or is stopped | An error is shown and the exit code is 1, never 0 |

Risks:

- Packages built from the same pull request have the same version. The number says which pull request a package comes from, not which build it is.
- A branch without its own marker yet carries the highest number it got from `main`. The marker therefore goes in with the first commit after the pull request is opened.
- GitHub numbers issues and pull requests together, so versions can skip numbers. They still only grow.
- The wrong-name check is strict on purpose: skipping a mistyped marker would give a package an old version without anybody noticing.

## 5. Verification Strategy — Rules & Examples

Example Mapping: yes. Feature file: `test/features/Package.feature`.

| Rule ID | New / Changed | Examples | Open questions |
| --- | --- | --- | --- |
| `Package.VersionFromPr` | New, fast | See below | None |
| `Package.CarriesVersion` | New, `@slow` | See below | None |
| `Package.OnlyNeededFiles` | Unchanged | The new files must not appear in the package | None |

### Rule: Package.VersionFromPr

The last number of the package version is the highest pull request number in `.version/`.

`package.json` says 0.1.0 unless an example says otherwise. The steps use a real temporary folder, so reading the folder is tested too.

| Entries in `.version/` | Version |
| --- | --- |
| (no folder) | 0.1.0 |
| (empty folder) | 0.1.0 |
| `pr-1` | 0.1.1 |
| `pr-9`, `pr-10` | 0.1.10 |

| Entries in `.version/` | The error names |
| --- | --- |
| `pr-7`, `pr7` | `pr7` |
| `pr7`, `pr-07` | `pr7` and `pr-07` |
| `PR-7` | `PR-7` |
| `xpr-7` | `xpr-7` |
| `pr-07` | `pr-07` |
| `pr-0` | `pr-0` |
| `pr-9` (a folder) | `pr-9/` |
| `pr-7`, with 0.1.0-beta in `package.json` | `0.1.0-beta` |
| (`.version` is a file, not a folder) | `.version` |

One more example keeps the first two numbers tied to `package.json`: 0.2.0 with `pr-40` gives 0.2.40.

### Rule: Package.CarriesVersion (`@slow`)

The built package carries that version, and building it does not change `package.json`.

- Given the package built by `npm run package`, the repository's `.version/` holds at least one marker, and the versions in `extension/package.json` and `extension.vsixmanifest` are the one worked out from it.
- The project's `package.json` has the same bytes before and after the build.

It uses the package that the slow tests build anyway, so there is no second build. It demands a marker, because without one the result would be 0.1.0 even if the markers were ignored. So it can pass only once this feature's own marker exists.

### Other checks

- `npm run lint` and `npm --prefix test run typecheck` pass, with the new scripts included.
- `npm test` passes, and the new fast rule runs in it.
- `npm run test:all` passes before the pull request is marked ready for review.
- By command: a wrongly named file makes `npm run package` end with an error and no `.vsix`.

### Manual check

None. The user sees only the version number of the installed extension, and the slow tests read it from the real package.

## 6. Diagrams

```plantuml
@startuml
start
:npm run package;
:Read the names in .version/;
if (No folder, or empty?) then (yes)
  :Take the version of package.json: 0.1.0;
elseif (A wrong entry?) then (yes)
  :Show an error with the name;
  stop
else (no)
  :Highest number becomes the last number: 0.1.7;
endif
:vsce builds the package with this version;
note right: package.json is not changed
:graspmark-<version>.vsix;
stop
@enduml
```
