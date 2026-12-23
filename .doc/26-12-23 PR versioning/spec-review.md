# Spec review: PR versioning

Reviewed on 2026-12-23 by a new sub-agent (Sonnet) without the conversation. Its findings were then checked against the code; F1, F3, F4 and F8 were also repeated as small experiments outside the repository.

## 1. Summary and verdict

**Needed changes** before Phase 2. The design holds and all changes are small. The two major findings: one of the two scripts would get no type check, although the spec promises it, and the subfolder case cannot be built with the interface in section 3. The brief agrees with the spec, and the diagram matches section 3.

The user accepted F1 to F8 on 2026-12-23 and they are in `spec.md`.

## 2. Findings

### F1 (major): `scripts/package.ts` gets no type check

- Evidence: `test/tsconfig.json` includes only the files under `test/`, the root `tsconfig.json` only `src/`. `packageVersion.ts` is checked because a test imports it, but nothing imports `package.ts`.
- Tried: with `../scripts/**/*.ts` in `include`, the type check finds a deliberate error in `package.ts`.

```diff
 section 2:
+| `test/tsconfig.json` | `include` also lists `../scripts/**/*.ts`, so both new scripts are type-checked |
```

### F2 (major): a folder named like a marker is taken for one

- Evidence: section 4 stops the packaging at a subfolder, but section 3 passes on only names. A folder named `pr-9` would count as pull request 9. "Such a name" is also unclear.

```diff
 section 3:
-- `readMarkerNames(folder: string): string[]` returns the names in the folder, or an empty list if the folder does not exist.
+- `readMarkerNames(folder: string): string[]` returns the names in the folder, a subfolder as `name/`, or an empty list if the folder does not exist.
 section 4:
-| Any other name: `pr7`, `pr-`, `pr-0`, `pr-07`, `PR-7`, `.gitkeep`, a subfolder with such a name | ...
+| Any other entry: `pr7`, `pr-`, `pr-0`, `pr-07`, `PR-7`, `.gitkeep`, any subfolder, also one named `pr-9` | ...
 section 5, Package.VersionFromPr, errors:
+| `pr-9` (a folder) | `pr-9/` |
```

### F3 (minor): every packaging prints a warning from Node

- Evidence: the root `package.json` has no `"type"`, so Node 24 warns that it has to load the script a second time (`MODULE_TYPELESS_PACKAGE_JSON`).
- Tried: the script runs, and the warning is gone with a `package.json` in `scripts/` that says `"type": "module"`. The file extension `.mts` would also work, but `lint` skips it.

```diff
 section 2:
+| `scripts/package.json` | New: `{ "type": "module" }`, so that Node loads the scripts without a warning |
```

### F4 (minor): a `vsce` that did not start can look like a success

- Evidence: starting `node_modules/.bin/vsce.cmd` without a shell fails on Windows with `EINVAL`. There is no exit code then, and passing on "nothing" ends the script with 0, which means success.
- Tried: exactly this happens. Starting `node_modules/@vscode/vsce/vsce` with Node itself works.

```diff
 section 3:
-asks for the package version, and starts the pinned `vsce` with it.
+asks for the package version, and starts the pinned `vsce` with it: Node itself runs `node_modules/@vscode/vsce/vsce` in the repository root, without a shell.
-It exits with the exit code of `vsce`.
+It exits with the exit code of `vsce`, and with 1 if `vsce` could not be started or was stopped.
```

### F5 (minor): `CLAUDE.md` needs two more changes

- Evidence: its Tests section lists what only the slow tests cover, and `scripts/package.ts` will belong there. Its Layout line does not know `scripts/`.

```diff
 section 2:
-| `CLAUDE.md` (gitignored, mirrored) | The PR versioning slot and the test counts |
+| `CLAUDE.md` (gitignored, mirrored) | The PR versioning slot, the test counts, `scripts/` in Layout and in the list of changes that only the slow tests cover |
```

### F6 (minor): the slow rule can pass without proving anything

- Evidence: without a marker the result is 0.1.0 even if the markers are ignored. A wrong folder path in the test has the same effect, because a missing folder counts as "no markers".
- From this feature's own pull request on there is always a marker, so the rule can demand one.

```diff
 section 5, Package.CarriesVersion:
-- Given the package built by `npm run package`, the versions in `extension/package.json` and `extension.vsixmanifest` are the one worked out from the repository's own `.version/`.
+- Given the package built by `npm run package`, the repository's `.version/` holds at least one marker, and the versions in `extension/package.json` and `extension.vsixmanifest` are the one worked out from it.
 section 2, `test/support/buildPackage.ts`:
+The old record is deleted before the build, like the other results.
```

### F7 (nit): a `package.json` version that is not three numbers

- Evidence: the spec does not say what `0.1.0-beta` becomes. `vsce` checks the version in `package.json`, but not the one it gets as an argument.

```diff
 section 4:
+| The version in `package.json` is not three numbers, e.g. `0.1.0-beta` | The packaging stops with an error that names the version |
 section 5, Package.VersionFromPr, errors:
+| `pr-7`, with 0.1.0-beta in `package.json` | `0.1.0-beta` |
```

### F8 (nit): "cannot be read" has no example

- Tried: a file named `.version` in place of the folder gives `ENOTDIR`, so the case is easy to test.

```diff
 section 5, Package.VersionFromPr, errors:
+| (`.version` is a file, not a folder) | `.version` |
```

## 3. Checked and in order

- `vsce` puts the version it gets into the package and into the default file name, and leaves the project's `package.json` alone.
- `buildPackage.ts` is the only code that calls the `package` script. The only hard-coded versions in the documents are in `README.md` and `NOTES.md`, both in section 2.
- After the change in `test/vitest.config.ts` the fast rule runs in `npm test` and the slow one does not, as with the Privacy rules.
- `.vscodeignore`, `.gitignore`, `.gitattributes` and `webpack.config.js` need no change.
- ESLint accepts the planned imports.

## 4. Not verified

- How VS Code treats installing the same version a second time. This is not new: today every package is 0.1.0.
- The type check in the repository itself; it was tried on a copy of its settings.
