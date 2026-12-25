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

## Part 5: findings of the QA review

The user chose on 2026-12-25 to repair all eight now. Examples first, seen failing. The slow tests run once, after task 17.

- [x] **10. F1: a picture that is drawn again.** Every arrival of a picture makes the editor draw and measure its lines again. Rule `View.ImageDrawn`.
  - **Verification:** new example: click the picture, click a line below, wait for the picture, click another line, type. Bug class: this example.
- [x] **11. F2: the text keeps its place.** The old picture stays until the new one has arrived. Rule `View.ImageFollowsFile`, its first fast example.
  - **Verification:** new example: a line in the middle of six pictures does not move when an image file changes. Bug class: this example.
- [x] **12. F3: an address that ends with `/`** is not loaded, so VS Code logs no path for it.
  - **Verification:** rows in `imageAddress.test.ts`.
- [x] **13. F4: `&amp;` in an address** is read as `&`, as Markdown means it.
  - **Verification:** new example of `Privacy.WebImagesAfterClick`, with the address that is asked for.
- [x] **14. F5: no server learns where the request comes from.** Rule `Privacy.WebImagesAfterClick`.
  - **Verification:** new step; red without `no-referrer`.
- [x] **15. F6: a web image that could not be loaded** shows a box, and a click tries again. Rule `Privacy.WebImagesAfterClick`.
  - **Verification:** new example: box clicked twice, asked for twice.
- [x] **16. F8: a document outside a workspace.** Only its folder and the folders directly in it are watched.
  - **Verification:** `imageFiles.check.ts`: a file one folder deeper is not reported (slow).
- [x] **17. The switch works for every `.md` file.** Found by the user on 2026-12-25: Ctrl+Shift+E did nothing in `SKILL.md`, because VS Code gives it the language `skill`. The key, the buttons and the command look at the ending of the name too. Rule `View.SwitchCommands`.
  - **Verification:** new `@slow` example with `SKILL.md`, red before the repair. Bug class: this example.
- [x] **18. F7: texts.** Test times in `CLAUDE.md`, the comment in `test/probe/observations.ts`, `spec.md`, `README.md`, the rules overview.
  - **Verification:** `npm run test:all` on the finished code, lint, type checks.
- [x] **19. F9: pictures side by side are loaded once.** The repair of F1 asked for a new drawing at every arrival, which never ended for three equal pictures without a space between them. Now the size of a picture is remembered, and only its first arrival asks. Rule `View.ImageDrawn`.
  - **Verification:** new examples, red with the old `images.js`: pictures side by side are not loaded again. Also new: a wide picture keeps its shape, a drawing without a size of its own is as wide as the text. Bug class: the side-by-side examples.
- [x] **20. F10 to F12** go into the backlog (user, 2026-12-25); `README.md` says which folders are watched outside a workspace.
  - **Verification:** the entry in `.doc/plans-issues.md`.
- [x] **21. SVG drawings without a size of their own** (three findings of the structure review): the size is measured without the limit to the width of the text. Rule `View.ImageDrawn`.
  - **Verification:** two new examples, red before the repair: a window from narrow to wide, a click below a tall drawing. Bug class: these examples.
- [x] **22. The gaps that the test review found** (user, 2026-12-25: all of them now). One finding names a duplicated step; it stays, because a step text may occur only once in a scenario.
  - **Verification:** each new check turns red when the program is broken in the way the finding describes; `npm run test:all`.
- [x] **23. The other four findings of the structure review** go into the backlog (user, 2026-12-25).
  - **Verification:** the entries in `.doc/plans-issues.md`.
- [x] **24. The text keeps its place while a wide picture is measured.** Found in the re-review of task 21: without the limit the whole text got wider and shorter for a moment, and the view scrolled up. Rule `View.ImageFollowsFile`.
  - **Verification:** new examples at the end of a long text, red without the repair. Tried once: 5 pictures, 6 window sizes, in a paragraph, a list and a line of text (90 cases): no jump, no click in the wrong line, nothing loaded again. Bug class: these examples.
- [x] **25. A picture that arrives while the view is hidden** is not measured, so it is not stretched. Rule `View.ImageDrawn`.
  - **Verification:** new examples, red before the repair. Bug class: these examples.

## Found on the way

- **Clicks below a picture landed in the wrong line.** Asking the editor to measure again after loading was not enough: it saw no change of height. A loaded picture now counts as changed, so its lines are drawn and measured again. Check: the example of `View.ImageDrawn` that clicks below a picture. The test pictures arrive 150 ms late, otherwise it could pass by luck.
- `src/imageAddress.ts` needs the browser's `URL`, so `tsconfig.json` leaves it out and `tsconfig.page.json` checks it.
- The message with the text got its own type, `TextMessage`, because `imagesChanged` carries no text. `src/pageSync.ts`, `src/documentSync.ts` and `src/pageText.ts` use it.

Bug class: this is a feature. The missing type check of the page's script is closed by the check of task 2.
