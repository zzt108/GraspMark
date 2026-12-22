# Todo: Test safety net (Milestone 0a)

Spec: `spec.md`. Branch: `milestone-0a`. No GitHub remote, so no draft PR.

For every task: no file under `src/` or `ckeditor5-build-markdown/` changes. Commits only with the user's approval.

## Batch A: setup and the open risk

- [x] **1. Node 24.** Install Node 24 LTS, 24.5 or newer (needs the user's OK: system-wide installation). Add `.nvmrc` and `engines.node`.
  **Verification:** `node -v` shows 24.5 or newer; `npm ci` and `npm run webpack` in the root end with exit code 0.
- [x] **2. Test package and rule catalog.** Create `test/package.json` with exact versions, `vitest.config.ts` with the projects `meta` and `rules`, and copy the `test-review` template (`catalog/`, `scripts/`, `Meta.feature`, `Meta.steps.ts`). Adapt `repoFiles.ts`. Root script `test`. Downloads packages and Chromium (needs the user's OK).
  Rules: `Meta.*`.
  **Verification:** `npm test` in the root runs all `Meta` scenarios green, the passed count is not 0, and `.doc/rules-overview.md` is generated. Project `meta` alone does not start VS Code.
- [x] **3. Trial: does the probe see the extension's log lines?** Write `runProbe.ts` and a minimal probe: build, compile, start VS Code 1.151.1 once (download, about the size of an installer, needs the user's OK), open `plain` in the formatted view, write the captured log lines as JSON. Add `.vscode-test/` to `.gitignore`.
  **Verification:** the JSON holds the host's `onDidReceiveMessage` line with `initialized`. It also works while the user's own VS Code is open. **If the line is missing: stop and report, the spec has to change.**

## Batch B: the rules

- [x] **4. Known failures.** `knownFailures.ts` with `expectOrKnownFailure`, and plain unit tests for the five lines of the table in spec section 3. The end of a run prints the number of known failures.
  **Verification:** the unit tests are green; one test per table line.
- [x] **5. Opening and closing.** Probe actions and steps with the real window.
  Rules: `View.Opens` (`View.feature`), `File.OpenCloseUnchanged` (`File.feature`).
  **Verification:** 1 + 3 examples green. A trial with a changed byte in the temporary file turns the second rule red.
- [x] **6. Original host code in the probe.** Stand-in panel and context, `webviewChanged`, wait for the document change, save, read the bytes, dispose the panel.
  Rules: `File.LineEndingsKept` (`File.feature`), `View.OutsideChangeShown` (`View.feature`, `@defect`).
  **Verification:** 2 examples green; the outside change is counted as a known failure with the result "no message".
- [x] **7. Editor page.** `editorPage.ts` with real keyboard, posted messages and full log values.
  Rule: `File.EditReachesFile` (`File.feature`, `@defect`), both halves.
  **Verification:** 3 examples in the browser half: 2 as wanted, 1 known failure. The VS Code half is green.
- [x] **8. Round trip and recording.** `known-failures:record` in the order of spec section 3, the two record files, the steps for the 25 original samples, and the unit test that links entries and `@defect` rules.
  Rules: `RoundTrip.MeaningKept`, `RoundTrip.StyleKept` (`RoundTrip.feature`, `@defect`).
  **Verification:** all 25 results equal `roundtrip-baseline.json` (4 unchanged, 21 known failures). **If one differs: stop and report.** An error forced during recording leaves both record files unchanged.
- [x] **9. Eleven new samples.** Add the files named in spec section 2 and record today's results. The user looks through the list of results; a pure style change moves to `RoundTrip.StyleKept`.
  Rules: `RoundTrip.MeaningKept`, `RoundTrip.StyleKept`.
  **Verification:** the 25 old files are unchanged in `git status`; every new sample has a result; `git diff` of the records shows only new entries.
- [x] **10. No document text in logs.** Search the full values of all log arguments in both halves, with the harmless control line.
  Rule: `Privacy.NoDocumentTextInLogs` (`Privacy.feature`, `@defect`).
  **Verification:** open, edit and save are known failures. The recorded message beginnings match the `console` calls named in `facts.md`. An empty capture is red.

## Batch C: proof and documents

- [x] **11. Sabotage check.** One at a time, undone afterwards: skip `applyEdit`; force LF (in the text and as the document's end of line, `TextEdit.setEndOfLine`); drop the editor's text message. Then two normal runs in a row.
  **Verification:** each sabotage turns at least one rule red (note which); both normal runs give the same result; `git status` shows no change under `src/`.
  Done: skipped `applyEdit` (10 s limit shortened for this trial) turned `File.EditReachesFile`, `File.LineEndingsKept`, `Privacy.NoDocumentTextInLogs`, `RoundTrip.MeaningKept` and `RoundTrip.StyleKept` red; forced LF turned `File.LineEndingsKept` red (LF in the text alone turned nothing red); the dropped message turned `File.EditReachesFile` red. Both normal runs: 237 passed, 35 known failures.
- [x] **12. Documents.** Regenerate `.doc/rules-overview.md`. Fill in `CLAUDE.md`: test stack, setup and test commands, the slots Example Mapping tests, Coverage and Test Review with measured filters, the table of the original code. Add to Milestone 0b in `.doc/plans-issues.md`: `test/node_modules` in the package because of `.vscodeignore`, and keep a log line without document text for `View.Opens`.
  **Verification:** the commands in `CLAUDE.md` work as written; `npm test` is green.

## Batch D: follow-ups of the review (`review.md`)

- [x] **13. R1: a broken write-back names its rules.** Limit of one edit in `test/probe/hostCode.ts` from 10 s to 2 s, limit of the VS Code run in `test/support/runProbe.ts` from 120 s to 180 s.
  **Verification:** with `applyEdit` skipped in a copy of the repository and the committed limits, the run ends in time and the round trip and file rules are red by name.
  Done: VS Code needed 100 s; `File.EditReachesFile`, `File.LineEndingsKept`, `Privacy.NoDocumentTextInLogs`, `RoundTrip.MeaningKept` and `RoundTrip.StyleKept` were red.
- [x] **14. R5: the reason when VS Code fails.** `runProbe.ts` keeps VS Code's output and shows its end in the error message.
  **Verification:** in a copy with a missing probe file the message holds the reason, not only the exit code.
- [x] **15. R2: no forgotten sample.** `test/support/samples.test.ts`: sample files, round trip examples and entries of `editor-text.json` have the same names.
  **Verification:** green today; red in a copy with an additional sample file.
- [x] **16. R4: documents.** `spec.md` sections 2, 4 and 5 describe the result; R3 goes to Milestone 0b in `.doc/plans-issues.md`; test counts in `CLAUDE.md`.
  **Verification:** the tables agree with `test/records/known-failures.json`; `npm test` is green.

## Batch E: follow-ups of the test review (`test-quality.md`)

- [x] **17. T1, T2, T5: the whole way of a document.** The browser half loads the page's real HTML from the probe; the probe works with the editor's texts of the same run; the texts sent and posted are checked for every sample; `editor-text.json` has its own check.
  Rules: `RoundTrip.MeaningKept`, `RoundTrip.StyleKept`.
  **Verification:** in copies, a read-only page, a policy without styles, and `**` removed on the way to or from the page each turn the run red.
- [x] **18. T3, T4: more edits.** Two texts posted together (known failure), typing on at the cursor after a save, a longer and a shorter later text. Backlog entry for the lost edit.
  Rules: `File.EditReachesFile`, `View.OutsideChangeShown`.
  **Verification:** in copies, a page that ignores later texts and a cursor that is not restored each turn a rule red.
- [x] **19. T6, T7, T8, T10: clear and strict steps.** Failures name the rule and the example, no result is left to the next sample, texts in the feature files are compared with the observations, "no message" says what arrives later, the line ending rule compares the whole file.
  New step phrases: the old ones could not express the whole file or several paragraphs.
  **Verification:** the record diff shows only the two finer results and the new example.
- [x] **20. T9 and documents.** "Checked by exact bytes." in `RoundTrip.MeaningKept`; `spec.md`, overview, backlog, `CLAUDE.md`.
  **Verification:** `npm test` is green twice in a row with the same result.
