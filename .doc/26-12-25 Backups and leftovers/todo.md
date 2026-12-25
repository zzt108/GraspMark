# To do: Images and leftovers (Milestone 1c)

Work from `spec.md`. One task at a time. Rule IDs name the rules of `spec.md` section 5; their feature files are in `test/features/`.

Limits for every task:

- New rules and examples are written first and seen failing.
- Lint, type check and the fast tests (`npm test`) are green at the end of every task.
- Slow tests (`npm run test:all`, about 90 seconds) run in tasks 6, 7 and 9, nowhere else.
- No sample changes. No new package. No address or text of a document in a log.

## Part 1: the leftover of the build

- [x] **1. Marker file.** Add the empty file `.version/pr-<N>` with the number of the draft PR.
  - **Verification:** `npm test -- -t VersionFromPr` passes; the file name matches the PR.
- [x] **2. The check of the page's script.** `src/pageGlobals.d.ts`, `tsconfig.page.json`, script `check:page`, run first by `webpack` and `vscode:prepublish`. Rule `Package.PageScriptChecked` (`Package.feature`).
  - **Verification:** the script as it is passes; a copy that posts an unknown message fails.

## Part 2: images on the page (Chromium)

- [x] **3. Kinds of address.** `src/imageAddress.ts`; it counts as a source in `scripts/editorBuild.ts`.
  - **Verification:** `test/support/imageAddress.test.ts` with every row of the table in spec 3, `\`, `..` above the workspace, `HTTPS:` and `DATA:`. The example of `Package.EditorUpToDate` for a changed source also covers this file.
- [x] **4. Pictures.** `src/editor/images.js`, `preview.js`, `styles.css`: embedded and local pictures, source at the cursor, missing file, measuring after loading. `src/pageHtml.ts` gives the folders. Rule `View.ImageDrawn` (`View.feature`), its examples without `@slow`; `pagePolicy.check.ts` expects the embedded picture again.
  - **Verification:** the examples are green; the round trip of all samples stays green; without measuring after loading, an example is red.
- [x] **5. Images from the web.** The box, the one switch, `img-src data: https:`. Rules `Privacy.WebImagesAfterClick` and `Privacy.NoNetworkRequests` (`Privacy.feature`).
  - **Verification:** the examples are green, answered by the test and never by the real network; each of these turns one red: drawing without the switch, `//server` taken as local.

## Part 3: in VS Code

- [x] **6. Folders and changed files.** `src/markdownEditor.ts`: the folders that the page may read, the watcher with its 200 ms; `imagesChanged` in `src/messages.ts` and the page. The `@slow` examples of `View.ImageDrawn` and rule `View.ImageFollowsFile` (`View.feature`).
  - **Verification:** `npm run test:all` is green; without the new number at the address, `View.ImageFollowsFile` is red; no watcher is left after the view is closed.
- [x] **7. Pasting as plain text.** The `@slow` example of `View.ShortcutsWork`: text with formatting on the clipboard, Ctrl+Shift+V, save. The clipboard is put back as spec 4 says.
  - **Verification:** green in `npm run test:all`; red when the host ignores `plainPaste`. If it shows that pasting does not work today, report it before repairing it.

## Part 4: finish

- [x] **8. Documents.** `README.md` (images, how to get an older text back and what Local History does not hold), `CLAUDE.md` (build notes, sources of the editor), `npm --prefix test run rules:overview`.
  - **Verification:** the `Meta` scenarios are green; no sentence of the README contradicts `spec.md`.
- [x] **9. Look at it.** `npm run test:all` on the finished code. A screenshot of a document with every kind of image in the test copy of VS Code, before and after the click, shown to the user.
  - **Verification:** green, no known failure; the screenshot shows what `spec.md` section 3 describes. No guided manual check (spec 5).

## Found on the way

- **Clicks below a picture landed in the wrong line.** Asking the editor to measure again after loading was not enough: it saw no change of height. A loaded picture now counts as changed, so its lines are drawn and measured again. Check: the example of `View.ImageDrawn` that clicks below a picture. The test pictures arrive 150 ms late, otherwise it could pass by luck.
- `src/imageAddress.ts` needs the browser's `URL`, so `tsconfig.json` leaves it out and `tsconfig.page.json` checks it.
- The message with the text got its own type, `TextMessage`, because `imagesChanged` carries no text. `src/pageSync.ts`, `src/documentSync.ts` and `src/pageText.ts` use it.

Bug class: this is a feature. The missing type check of the page's script is closed by the check of task 2.
