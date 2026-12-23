# Todo: Clean base (Milestone 0b)

Spec: `spec.md`. Branch: `milestone-0b`. No GitHub remote, so no draft PR.

For every task:

- `ckeditor5-build-markdown/` and `test/samples/` do not change.
- "`npm test` is green" includes: the round trip results stay exactly as recorded, and a repaired entry leaves `test/records/known-failures.json` in the same task (with `@defect`, if it was the rule's last entry).
- After a feature file change: `npm --prefix test run rules:overview`.
- Every new example is seen red once: without the repair, or with the repair taken out for a trial.
- Commits only with the user's approval.

## Batch A: tools, identity, package, real window

- [x] **1. Lint and type check.** Move `env` out of `rules` in `.eslintrc.js`; `lint` covers `src` with the page's script, and `test`, without generated files. Repair the 9 known errors without changing behaviour. Add TypeScript, `test/tsconfig.json` and the script `typecheck` to `test/`; repair what it finds. Downloads packages (needs the user's OK).
  **Verification:** `npm run lint` and `npm --prefix test run typecheck` end with exit code 0; an error put in for a trial turns each red; `npm test` is green with unchanged records.
- [x] **2. Identity.** `package.json` and `package-lock.json`: name, publisher, version, licence, names, view, commands, context key, `priority: "option"`, `engines.vscode` with matching `@types/vscode`, `repository` removed. The same IDs in `src/extension.ts`, `src/markdownEditor.ts` and `test/probe/realWindow.ts`; unused import in `extension.ts` removed. If the new types do not compile: `skipLibCheck`, then a newer TypeScript and `ts-loader` (spec section 4). Downloads packages (needs the user's OK).
  Rule: `View.Opens` (`View.feature`), existing example.
  **Verification:** no `markdownEditor.` ID and no `adamerose` is left in `package.json`, `src/` and `test/`; `npm run webpack`, `npm run test-compile` and `npm test` are green.
- [x] **3. README and notes.** Rewrite `README.md` and `NOTES.md` for Graspmark: credit to Adam Rose, list of changes, images from the web are not shown. Before the package, because it contains the README.
  **Verification:** both credit Adam Rose; the commands in `NOTES.md` are those of the spec; `LICENSE.txt` is unchanged in `git status`.
- [x] **4. Package.** `@vscode/vsce` 4.1.1 pinned, script `package`, `.vscodeignore` as a list of allowed files, no source map in the production build. `test/support/buildPackage.ts` builds the `.vsix` once per run and lists its files; `runProbe.ts` no longer builds itself. The package is ready before the probe is compiled and VS Code starts. `vsce` runs `vscode:prepublish` by itself: take care that only one build happens. Downloads packages (needs the user's OK).
  Rule: `Package.OnlyNeededFiles` (`Package.feature`, new).
  **Verification:** the example is green; an additional allowed file turns it red in a trial; one test run makes exactly one webpack build.
- [x] **5. The real window.** First a trial: does the `.vsix` install into the empty extension folder of the test copy? If not, start VS Code with the unpacked package (fallback of the spec) and report it. Then `test/window/realVsCode.ts`: runs beside the probe with its own user data folder and time limit, and writes observations.
  Done: the `.vsix` installs into the test copy. Side by side the results varied (one run of three: the window closed), so the window half runs after the probe; 3 runs green.
  Rules: `View.Opens`, `View.SwitchCommands`, `View.PlainTextByDefault` (`View.feature`).
  **Verification:** all new examples are green, twice in a row; `priority: "default"` turns `View.PlainTextByDefault` red in a trial; no VS Code process of the test is left running. **If the results vary, run the two halves one after the other; if they still vary, stop and report.**

## Batch B: no lost text

- [x] **6. Edit queue.** `src/editQueue.ts` without VS Code imports, and `test/support/editQueue.test.ts`: order, only the newest text waits, refusal with and without a waiting text, exception, one message until a change succeeds, `whenEmpty`.
  **Verification:** the unit tests are green in `npm test -- --project meta`; every line of the list has at least one test.
- [x] **7. The host uses the queue.** One queue per document in a `WeakMap`; an equal text counts as written; an exception from Prettier counts as refused; error message without text and path. The function that changes a document and the one that shows an error are optional parameters of the provider, so the probe can refuse an edit.
  Rules: `File.EditReachesFile` ("two texts posted together" leaves the known failures), `File.RefusedEditReported` (message counts, probe half), `File.OpenCloseUnchanged` (equal text), all in `File.feature`.
  **Verification:** the examples are green; without the queue the first rule is red.
- [x] **8. Edit numbers.** The page counts its edits and ignores a text with a lower number before it touches `suppressNextDataChangeEvent`; the first text sets the count. The host keeps the last written number per view and answers `initialized` only when the queue is empty, and never after the view is closed. Harness: numbers in `editorPage.ts`, in the stand-in page of `hostCode.ts` and in `RoundTrip.steps.ts`; the probe now has to wait for the first text, because it no longer arrives at once.
  Rules: `File.EditReachesFile` (text of edit 1 after edit 2; page loaded again with number 5), `File.RefusedEditReported` (text stays in the view, browser half).
  **Verification:** the examples are green; the only known failure left in `File.EditReachesFile` is `alpha` without final newline.
- [x] **9. Loading.** The page neither reads nor writes the webview state; until the first text it is read-only and posts nothing. The harness can set a saved state.
  Rules: `File.NewerTextKept`, `File.NothingWrittenBeforeLoading`, `File.OpenCloseUnchanged` (undo directly after opening), all in `File.feature`.
  **Verification:** the examples are green; with the old page script the first two rules are red.
- [x] **10. Fast typing in the real window.** `xyz` without a pause directly after opening, saved after a second; `xyz` and Ctrl+S at once, then a second save.
  Rule: `File.EditReachesFile` (`File.feature`), window half.
  **Verification:** green in 3 runs in a row; red without the queue of task 7.

## Batch C: privacy

- [x] **11. The page's policy.** `src/pageHtml.ts` with the HTML, the policy of the spec and a nonce from `crypto.randomBytes`; `localResourceRoots` in `markdownEditor.ts`. Harness: the stand-in panel gives a policy source, requests that leave the page are recorded, one exception for exactly the address of the Google font.
  Rule: `Privacy.NoNetworkRequests` (`Privacy.feature`, new).
  **Verification:** both examples are green; without the `img-src` limit the image example is red; the window half still shows the toolbar with its styles.
- [x] **12. No document text or path in logs.** Remove all `console` calls except the fixed line when the page is ready; the start script logs only that the editor failed to start. Remove the scroll listener, its messages and the unused code in `markdownEditor.ts`. Delete `src/util.ts` and `src/dispose.ts`, which nothing imports. `realWindow.ts` waits for the fixed line. The probe gets the action "scroll" with a long document in a plain-text editor beside the view, `secret-4711` also in the file name, and saves once after a view was closed.
  Rules: `Privacy.NoDocumentTextInLogs` (`Privacy.feature`, `@defect` goes), `View.Opens` (page ready).
  **Verification:** the rule is green and has no known failures; after closing, a save sends nothing to the view; `console` appears in `src/` only for the two fixed lines.

## Batch D: proof and documents

- [x] **13. Sabotage check.** One at a time, undone afterwards: start changes without waiting; ignore the edit number; read the saved state again; remove the `img-src` limit; add a log line with the text. Then two normal runs in a row.
  **Verification:** each sabotage turns at least one rule red (note which); both normal runs give the same result; `git status` shows no leftover change.
  Done: without waiting: File.EditReachesFile, File.RefusedEditReported. Number ignored: File.EditReachesFile, File.RefusedEditReported. Saved state read again: File.NewerTextKept. No `img-src` limit: Privacy.NoNetworkRequests. Log line: Privacy.NoDocumentTextInLogs. Two normal runs: 341 passed, 32 known failures.
- [x] **14. Documents.** Overview regenerated. `CLAUDE.md`: commands (`package`, `lint`, `typecheck`), test counts and filters measured again, the table of the original code updated or deleted, manual check slot: none for this feature. The backlog is ticked when closing the feature.
  **Verification:** the commands in `CLAUDE.md` work as written; `npm test`, `npm run lint` and the type check are green.

## Batch E: follow-ups of the QA review

Findings F1 to F6 of the QA review, accepted by the user on 2026-12-23.

- [x] **15. The numbers the host sends (F1, F6).** The probe records the number with each text. The host's save listener sends nothing until `initialized` is answered. `spec.md` section 3 says so.
  Rule: `File.EditReachesFile` (`File.feature`): the text after a save carries the number of the last written edit, also after a refused one; a page that is loaded again during a change gets one text, the new one.
  **Verification:** the examples are green; each of the four trials of F1, and the save listener without the wait, turns a rule red.
- [x] **16. No image from any address (F2).** `img-src data:` in `src/pageHtml.ts` and in `spec.md`; the stand-in panel gives the source that VS Code gives.
  Rule: `Privacy.NoNetworkRequests` (`Privacy.feature`), an image from `main.vscode-cdn.net`.
  **Verification:** the example is red with the old policy and green with the new one; the window half still shows the toolbar with its styles.
- [x] **17. README (F3).** "Limits" names what an edit can remove and the first letter after a save; the sentence on fast typing covers only typing directly after opening.
  **Verification:** each named loss is in `test/records/known-failures.json` or the backlog.
- [x] **18. The hanging window run (F4).** Find the cause, then repair it. Cause: Ctrl+Shift+E closes the view that has the focus, the answer to the key event is sometimes lost, and Playwright's `keyboard.press` has no time limit. Each key event now waits at most 2 seconds. A second race was found on the way: the view can close while the test asks whether it is visible; now it asks again.
  **Verification:** a loop that only switches the views hangs with the old way and completes 100 rounds with the new one; normal runs are green; no VS Code process of the test is left running.
- [x] **19. Spec as built (F5).** The two VS Code runs follow each other: section 3, the second diagram; `closedView.check.ts` in section 2.
  **Verification:** PlantUML finds no error; lint, type check and `npm test` are green; the counts in `CLAUDE.md` are measured again.

- [x] **20. Fast and slow tests apart (user, 2026-12-23).** `npm test` without VS Code, `npm run test:all` with everything; `@slow` marks what needs VS Code.
  **Verification:** `npm test` starts no VS Code and takes seconds; a defect in the page turns it red; `npm run test:all` runs every example.

## Batch F: follow-ups of the test review

Findings T1 to T6 of the test review, accepted by the user on 2026-12-23.

- [x] **21. No old results in the fast tests (T1).** `@slow` on "Opening and closing leaves the file alone"; reading the results of a VS Code run throws in the fast tests.
  Rule: `File.OpenCloseUnchanged` (`File.feature`).
  **Verification:** `npm test` is green without `test/out/`; with the tag removed it is red and the message names `@slow`.
- [x] **22. The letter after an ignored old text (T2).** One new example, with the step phrases that exist.
  Rule: `File.EditReachesFile` (`File.feature`).
  **Verification:** red when the page sets its flag before it compares the edit numbers.
- [x] **23. The font that is never requested (T3).** Correct `facts.md`, `spec.md`, `brief.md`, `README.md`; remove the exception in `test/browser/editorPage.ts`.
  **Verification:** the fast tests are green without the exception.
- [x] **24. The page's policy (T4).** `test/support/pagePolicy.check.ts`: no script without the nonce, no style sheet from another address, `data:` images are shown.
  **Verification:** each of the three policy trials of the test review turns it red.
- [x] **25. Texts of the window run (T5).** The window run records which file and text it opened and what it typed; the steps compare.
  Rules: `File.EditReachesFile` (`File.feature`), `View.Opens`, `View.PlainTextByDefault` (`View.feature`).
  **Verification:** a changed text in the feature file turns the example red.
- [x] **26. The real types for the tabs (T6).** `test/probe/realWindow.ts` without its own interface and cast.
  **Verification:** type check green; the slow tests before the merge.

## Batch G: follow-ups of the DRY and SOLID analysis

Findings S1 to S6 of the DRY and SOLID analysis, accepted by the user on 2026-12-23. No change in behaviour, except one error message that should never appear.

- [x] **27. One job per file (S1, S2, S3).** `src/pageSync.ts` without VS Code imports, `src/activeView.ts`, `src/messages.ts`; `test/support/pageSync.test.ts`.
  Rules: none new; `File.EditReachesFile`, `View.SwitchCommands`.
  **Verification:** each mistake in the exchange (F1, F6 of the QA review, and a closed view) turns a unit test red; the slow tests are green.
- [x] **28. Small repetitions (S4, S5, S6).** One function for line endings, the scripts of the page named once, three unused values deleted.
  **Verification:** the slow tests are green.

No manual check: the user chose the automatic check in the real VS Code (spec section 5).
