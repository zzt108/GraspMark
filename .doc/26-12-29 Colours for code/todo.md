# Tasks: colours for code, and the pause of a question file

Specification: `spec.md` (sections 1 to 5 the colours, section 7 the pause). Facts and measurements: `facts.md`.

Every task ends with a green `npm test`, `npm run lint` and `npm --prefix test run typecheck`. Its **Verification** line names what comes on top. "Fault" names what no test of today would catch. `npm run test:all` takes 3 to 4 minutes and runs where a task says so.

**Decision (user, 2026-12-29):** Shiki reads the code, with all languages of its collection. **Why:** the user puts expressive content above a small package, and small parsers lack languages such as Gherkin variants, `cmd` and Terraform. VS Code's own grammars were dropped, because Gherkin and Kotlin would need another extension.

**Decision (user, 2026-12-29):** languages without a permission to pass them on stay out. **Why:** nobody may pass on their files. `verse` stays out because it fails in the engine (Claude).

**Decision (user, 2026-12-29):** the pause of a question file goes into this PR too. **Why:** the user wants the label of the done box to show its state, and without the save and the new result of the script the label would not be true.

**Decision (Claude, 2026-12-29):** no setting for single colours, no colours in indented blocks, and Gherkin keywords in English only. **Why:** nobody asked for them, and each makes the feature bigger.

## Part A: the way into the page

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.
  - **Done:** `.version/pr-20`.

**Decision (Claude, 2026-12-29):** the untried way comes first. **Why:** all times are from Node, and no script built from `tm-grammars` was ever loaded in the page of VS Code. If it fails, the design changes before the rest is built.

- [x] **2. Trial of the untried way** (packages pinned as in section 2; throwaway code in `test/out/`): build the scripts of `csharp`, `cpp`, `markdown` and `json` from `tm-grammars`, load them in the built page in Chromium and in the test copy of VS Code, and run the engine there. Start VS Code only through the hidden desktop.
  - **Verification:** the names of the parts of one short block come back in both. The times for the first block and for one more line stand in `facts.md`. If the script does not load, or a block takes more than three times as long as in Node, stop and report.
  - **Done:** the scripts load in both, and the names of the parts are the same as in Node. First block in Node / Chromium / VS Code: `json` 9 / 7 / 9 ms, `csharp` 59 / 37 / 38 ms, `cpp` 659 / 394 / 316 ms, `markdown` 15 / 9 / 11 ms; one more line at most 1.2 / 0.3 / 0.5 ms. For task 7: the first line of the first C++ block takes longer than the limit of 100 ms (`facts.md`, "Trial in the page").
- [x] **3. The grammars of the package** (`scripts/codeGrammars.ts`, `src/editor/grammars/glsl.json` with its licence, `scripts/editorBuild.ts`, `package.json`, `package-lock.json`, `.vscodeignore`): one script for each grammar in `dist/code/`, the list of the languages, the ten left out, GLSL replaced by its scope name, nine markup languages without embedded grammars, and the two stops of the build (a grammar embeds one that is left out; a language needs more than 2.5 MB). `dist/code/` is emptied before a build.
  - **Rules:** `Package.OnlyNeededFiles`, `Package.EditorUpToDate` (`Package.feature`).
  - **Fault:** a missing, old or forbidden grammar in the package goes unnoticed.
  - **Verification:** the new examples of `Package.EditorUpToDate` are green, and red if `hashInputs` or `OUTPUTS` lacks the new files. The size of `dist/code/` and of the `.vsix` stands here.
  - **Done:** 278 scripts, 9.47 MB in `dist/code/`; the `.vsix` has 3.46 MB (before: 1.96 MB). The largest language is `twig` with 2.37 MB of grammars. "no grammar" is red when the stamp of the build does not know the grammars, and a new example shows that another version of `tm-grammars` stops the build. The two stops of the build are tested in `codeGrammars.check.ts`. The page gets the list with `import ... from 'graspmark:code-languages'` (task 8).
- [x] **4. Every grammar can be read** (`test/support/codeGrammars.check.ts`, `test/vitest.config.ts`): loads each grammar of `dist/code/` once with those that it needs, and reads three lines.
  - **Fault:** a language that fails after an update of the packages, and the nine markup languages without their embedded grammars.
  - **Verification:** green for all; red with `verse` put back for a trial. About 5 seconds.
  - **Done:** all 278 are green in 6 seconds. With `verse` put back it was red ("Cannot use multiple overlapping recursions").

**Decision (user, 2026-12-29):** the licence texts of all bundled libraries of the editor go into the package, also those of CodeMirror and Lezer. **Why:** they were missing, and the grammars need the same.

- [x] **5. Licences** (`scripts/licences.ts`, `scripts/licences/` with 11 texts and their sources, `dist/editor.LICENSE.txt`): the packages that esbuild names, then each grammar with its text and the address of its source.
  - **Rules:** `Package.LicencesIncluded`, `Package.OnlyNeededFiles` (`Package.feature`); `test/support/licences.test.ts`.
  - **Fault:** a new library or grammar comes in without its licence.
  - **Verification:** the two error examples are green. Each of the 11 texts was compared with its source, and the source stands in the file. `npm run package` works, and `npm run test:all` shows the `@slow` examples green.
  - **Done:** `dist/editor.LICENSE.txt` has 0.53 MB with 20 libraries and 278 grammars; the `.vsix` has 3.55 MB. All 11 texts are the same as in their sources, compared with fresh copies. `npm run test:all`: 5636 tests green. Without `scripts/licences/toml.txt` the package build stops and names `toml`. Without the new files in `hashInputs` or `OUTPUTS` the new examples were red.
  - **Differs from the spec:** the YAML grammar has a licence file of its own beside it (MIT, FichteFoll), not the short permission of the README. `hurl` and `rel` name the MIT licence without its text and without a copyright line, so their files hold the standard text of SPDX and say so.
  - **Done with task 9:** `@shikijs/primitive` stands in the example "The licence file in the package names all parts".

## Part B: reading and drawing

- [x] **6. The lines of a code block** (`src/editor/codeText.js`; `codeButtons.js` takes them from there): the language and the lines with their places, without the signs of a quote, the indent of a list and the spaces of the fence.
  - **Rule:** `CodeBlock.Copied` stays green unchanged. New examples come with task 9.
  - **Verification:** `npm test`; no example of "Copy" or "Run" was changed.
  - **Done:** `npm test` is green, and no example was changed. The old and the new code gave the same text for 83,589 random blocks, and each line stood at its place in the document.

**Decision (Claude, 2026-12-29):** one engine object for each language, and a line counts as read only if its text and the state in front of it are the same. **Why:** the spec review showed that grammars in one object change each other, and that two quick changes left old colours for good.

**Decision (user, 2026-12-29):** the limit of 100 ms for a line stays, also for the first line of the first C++ block, which may stay plain. A second try goes into the backlog. **Why:** the user wants to talk about the second try first. Confirmed by the user on the same day, after it was seen that a short block loses the colours of its first two lines.

- [x] **7. The reader** (`src/editor/codeReader.js`): line by line, remembered states, at most 10 ms at a time with `setTimeout`, the limits of 5000 signs and 100 ms for a line, at most 200 blocks.
  - **Tests:** `test/support/codeReader.test.ts` with the cases of section 5.
  - **Fault:** old or wrong colours after a change that comes before the end of the first reading.
  - **Verification:** green; red with the old rule "stop at the first equal state".
  - **Done:** 20 tests are green. With the old rule both tests of a second change were red. Without the look at the state 8 were red, and with a half-read state 1. 3400 random changes in 17 languages gave the same parts as a whole reading.
- [x] **8. Languages, roles and loading** (`src/editor/codeLanguages.js`, `src/editor/codeRoles.js`): which word means which grammar, the words that stay plain, the script element with the number of the page, each script once, and one line in the console with the name of the grammar if it fails.
  - **Verification:** the examples come with task 9.
  - **Done:** operators stay plain, but operators that are words (`and`, `new`, `-eq`) are keywords. The words of the grammars that the package leaves out stay plain too.
- [x] **9. Colours in the view** (`src/editor/codeColours.js`, `editor.js`, `styles.css`): marks for the visible lines, results as an effect, nothing new while the mouse button is held, no front matter.
  - **Rules:** `CodeBlock.Coloured` (`CodeBlock.feature`, with the new words in its head), `Privacy.NoDocumentTextInLogs` (`Privacy.feature`). `test/browser/editorPage.ts` can refuse a script and expect the line in the console.
  - **Fault:** wrong or missing colours, changed bytes, document text in the console.
  - **Verification:** all examples are green, the one with (VS Code) in `npm run test:all`.
  - **Done:** seen red with 13 faults, among them: the held mouse button is ignored, front matter is read, all languages share one engine, a script is loaded twice, the text of an error goes to the console. In a `csharp` block with 5000 lines a typed letter takes 3 ms (without colours 2 ms), and after a jump to the end of the block the colours come within 0.2 seconds. New step phrases, because no old one reads the parts of a code: "the code has the roles", "the code still has the roles", "the code is plain", "the words ... in the code are bold", "... has the colour ...", and those about late, refused and asked grammars. An outline of our own checks that each role has the colour of the terminal that the specification names.

**Decision (user, 2026-12-29):** the colours are those of the terminal in the theme, made readable where a theme is too weak. **Why:** VS Code gives a page no colours for code, and fixed colours would not fit the theme.

**Decision (Claude, 2026-12-29, told to the user):** in a theme with pale text the limit is 80 % of the contrast of the text. **Why:** else all colours disappear in Solarized Light.

- [x] **10. Readable colours** (`src/editor/readableColours.js`): the contrast with the mixed background, the mix with the colour of the text, the observer for the theme.
  - **Rule:** `CodeBlock.ColoursReadable` (`CodeBlock.feature`).
  - **Fault:** a colour that nobody can read, or old colours after a change from one dark theme to another.
  - **Verification:** all examples are green.
  - **Done:** seen red with 8 faults, among them: no limit, no 80 %, the half-transparent background is not mixed, no observer. The mix goes in steps of 1 %. The orange of the list signs is the first of our own colours in the table of `readableColours.js`; tasks 11 and 12 add blue and green there. New step phrase, because no old one compares colours: "... has a colour between ... and ..., with a contrast of ... to ... with ...".

## Part C: our own grammars, the setting and the guess

**Decision (user, 2026-12-29):** Gherkin gets a grammar of our own, with clearly different colours for `Given`, `When` and `Then`. **Why:** the ready-made colours are bland, and in "Tomorrow Night Blue" `Given` and `Then` look almost white.

- [x] **11. Gherkin** (`src/editor/grammars/gherkin.js`).
  - **Rule:** `CodeBlock.GherkinColoured` (`CodeBlock.feature`).
  - **Fault:** steps that look alike; `And` without the colour of the step above.
  - **Verification:** all examples are green.
  - **Done:** the grammar goes through the build of the other grammars, which now also reads a script with `grammars`; it has a licence file beside it. New roles `section`, `given`, `when`, `then`, and our own strong blue and green. Seen red with 2 faults: `And` always like `Given`, and `Then` without its class. In the feature file, "¦" stands for "|".

**Decision (user, 2026-12-29):** commit messages and pull request texts get colours too, also texts in quotation marks and brackets. **Why:** the user reads many of them.

- [x] **12. Messages** (`src/editor/grammars/messages.js`; `claude-plugin/skills/graspmark/SKILL.md` names the two languages).
  - **Rule:** `CodeBlock.MessageColoured` (`CodeBlock.feature`).
  - **Fault:** a colour that runs on after a missing bracket; "don't" as a quotation.
  - **Verification:** all examples are green, and all commit messages of this repository are read in less than 100 ms in a trial.
  - **Done:** all 204 commit messages (1528 lines) took 39 ms in Node, the first time with the preparing of the patterns, then 6 ms. New roles `title`, `label`, `marker`, `breaking`. `pull-request` is the only own grammar that replaces none. `src/editor/grammars/package.json` says that the folder holds ES modules, else Node warns at each build. Seen red with 2 faults: a pair without its stop at the end of a paragraph, and every `'` as a quotation mark. `npm run test:skill` is green.

**Decision (user, 2026-12-29):** a setting chooses between coloured words and a coloured background, with `colour` as the default. **Why:** the user likes both.

- [x] **13. The setting `graspmark.view.keywordStyle`** (`package.json`, `src/keywordStyle.ts`, `src/markdownEditor.ts`, `src/messages.ts`, `editor.js`, `styles.css`), on the way of `graspmark.view.toolbar`.
  - **Rule:** `CodeBlock.KeywordStyle` (`CodeBlock.feature`).
  - **Fault:** a change that shows only after a reload; letters that cannot be read on their background.
  - **Verification:** all examples are green, the one with two views in `npm run test:all`.
  - **Done:** the host sends the value as it is written, and only "background" changes the view: one class on the element around the editor. The letters are black in a dark theme and white in a light one. `npm run test:all`: 6083 tests green. Without the look at a change of the setting, the two checks of the new slow example were red; with black letters changed to white, and with the setting read only at the first text, fast examples were red. The list of the settings screen in `View.SettingsButton` has the new entry. New step phrases: "the keyword style is", "... has the colour ... behind it", and those of the two views.

**Decision (user, 2026-12-29):** careful rules of our own guess a missing language, not a library. **Why:** the library was right in 36 to 76 % of its answers, our rules in 96.5 % on the same files.

- [x] **14. The guess** (`src/editor/guessLanguage.js`).
  - **Rule:** `CodeBlock.LanguageGuessed` (`CodeBlock.feature`); `test/support/guessLanguage.test.ts` for the mixed-up pairs.
  - **Fault:** a drawing or a sentence gets colours; Java is taken for C#.
  - **Verification:** all examples are green. The private blocks of the user stay out of the repository.
  - **Done:** the rules of the trial, with new ones that the trial did not have, so the rates of `facts.md` do not count for them as they are: JavaScript and TypeScript are told apart, languages with the signs of JavaScript and Java without an import get no wrong answer, and a sentence that begins like a command is no Bash. On the Markdown files of this repository all 3 answers for blocks without a word were right (Bash), and no answer was wrong; a guess took at most 0.7 ms. Seen red with 3 faults: no look for a drawing (unit test and feature examples), no look for a sentence, and no Java word that keeps C# away. The user's private blocks were not used.

**Decision (user, 2026-12-29):** if the theme has the same colour for quiet and for normal text, Graspmark makes the comments in the code paler itself, but keeps them readable. **Why:** in Light Modern, the default light theme of VS Code, a comment looks like the rest of the code.

- [x] **14a. Quiet comments** (`src/editor/readableColours.js`, `src/editor/styles.css`): a colour of its own for the quiet parts of the code (comments, signs). Outside of code nothing changes.
  - **Rule:** `CodeBlock.ColoursReadable` (`CodeBlock.feature`), its text and the two new examples from `spec.md`.
  - **Fault:** in a light theme a comment has the colour of the text; or it gets so pale that nobody can read it.
  - **Verification:** all examples of the rule are green, the old ones unchanged.
  - **Done:** only `readableColours.js` changed: it compares the two colours as the eye sees them, and `--code-quiet` belongs to the code alone, so `styles.css` stays as it is. Seen red with 2 faults: no colour of its own, and a mix without the limit.

## Part D: the pause of a question file

**Decision (user, 2026-12-29):** the line of the done box holds two labels in the language of the user, "Paused, Claude waits" and "Done, go ahead" in English. **Why:** the user wants to see the state, and "Done, go ahead" is true before and after sending. Replaced after the manual check, see task 22: the second label is now "Done, sent".

**Decision (user, 2026-12-29):** both labels show only while the cursor or the selection touches them, not anywhere in the line. **Why:** the signs of a bold word work like this, and the sign of the done box has a rule of its own.

- [x] **15. The label** (`src/doneBox.ts`, `src/editor/preview.js`).
  - **Rule:** `Send.LabelShown` (`Send.feature`); `test/support/doneBox.test.ts`.
  - **Fault:** the wrong label, or a hidden text of the user.
  - **Verification:** all examples are green, and those of `Send.SignHidden` unchanged.
  - **Done:** `findDoneBox` also gives the places of the two labels, and the view hides one only where the parser sees it as bold text. Seen red with 3 faults: the wrong label, a pattern that allows more text behind the labels, and no look at the cursor. New step phrases, because no old one looks at a single line: "the line of the done box shows ...", "the first line shows ...", "the cursor is in ...".

**Decision (user, 2026-12-29):** Graspmark saves by itself when the box is emptied after sending. **Why:** automatic saving is off by default, so Claude would not notice the pause.

**Decision (user, 2026-12-29):** the pause is also saved when another program has just changed the file, joined as with Ctrl+S, and when the line of the box is deleted. **Why:** Claude changes the first line right after each "Send", so a pause at that moment would get lost.

- [x] **16. The save of a pause** (`src/openDocument.ts`, `src/sending.ts`, `src/fileSync.ts`): the host notices that an edit of the view emptied or removed the ticked box, waits for the edit and a running save, reads the file, and saves only if the box there is ticked.
  - **Rule:** `Send.PauseSaved` (`Send.feature`); `sending.test.ts`, `openDocument.test.ts`, and the new check in `sendOrder.test.ts`.
  - **Fault:** the file keeps the ticked box while the view says "paused" (findings 14, 16 and 17 of the spec review).
  - **Verification:** all are green. `sendOrder.test.ts` is red without the wait for the running save, and red with `saveDocument` instead of the plain save.
  - **Done:** the host sees the change in the document itself, so an edit that was replaced or came too late cannot mislead it. It reads the file only when no save writes any more, joins newer text, and looks again after every save, because one that takes longer than 2 seconds still writes the old tick. Seen red: without the look after a save (19 of 5000 random runs), without any wait (29), without the join (1 run and 2 tests), with `saveDocument` and without the join (2 runs and 3 tests). `saveDocument` alone, with the join before it, leaves the random orders green and turns only the test with the closed view red. The random orders now let the writing of a file wait on its own. New step phrases, because no old one counts saves or deletes a line: "VS Code has saved the file ... times since then", "the line of the done box is deleted".
**Decision (user, 2026-12-29):** the message about a pause that is not saved stands in place of "Changed after sending". **Why:** the bar has room for one message, and this one is more important.

- [x] **17. The message about a pause that is not saved** (`src/saveState.ts`, `src/messages.ts`, `src/editor/sendBar.js`).
  - **Rules:** `Send.PauseSaved`, `Send.BarShown` (`Send.feature`); `saveState.test.ts`. The example "The done box is emptied after a refused save" of `Send.UnsavedExplained` stays as it is.
  - **Fault:** the user believes that Claude waits, but the file says "go ahead".
  - **Verification:** all are green.
  - **Done:** the host has a new reason `pause`, and the bar says it also without a done box. `sendOrder.test.ts` now also wants the message when a save was refused. Seen red: a bar that ignores the reason (47 of 5000 random runs), a bar that needs a done box, and a message that stays when another program empties the box in the file. `npm run test:all` after this task: green, no known failure, 3.5 minutes.
**Decision (user, 2026-12-29):** `take` gives no answers when the box is empty again. **Why:** the user can take the answers back before Claude has read them.

- [x] **18. `paused` in both scripts** (`question-file.sh`, `question-file.ps1`): from `watch` with a second look after one second, and from `take` with code 4.
  - **Rules:** `QuestionFile.PauseNoticed`, `QuestionFile.OnlyNewAnswers` (`QuestionFile.feature`); `questionScripts.test.ts`.
  - **Fault:** Claude works with answers that the user has taken back; a file that is empty for a moment counts as a pause.
  - **Verification:** `npm run test:skill` is green (about 30 seconds). It is red without the look of `take` at the box, and red without the second look.
  - **Done:** `watch` says `paused` when it sees the same text twice, one second apart. Seen red in both scripts: without the look of `take` (6 tests), without the second look (1), without remembering the text, and with a pause for a box that was never ticked (20). For the second look the tests can now hold a watching script after each look. New step phrases: "a script looks once while the file is empty, and then the file comes back as it was", "the scripts have said ...", "the scripts say only ..., and the file is unchanged".
- [x] **19. The skill** (`claude-plugin/skills/graspmark/SKILL.md`): the two labels in the template, to be translated, and what Claude does at `paused`.
  - **Verification:** `written` accepts the template of the skill, and `check` says `empty` for it. The text names `paused` for `watch` and for `take`.
  - **Done:** tried with both scripts: `written` accepts the template, and `check` says `empty`. `plugin.test.ts` also looks for the two labels in it.

**Decision (Claude, 2026-12-29):** `openLinks` in `test/window/realVsCode.ts` waits until the window has settled before it presses Ctrl+1. **Why:** in the last slow run of this batch, one example of `Link.FileOpened` was red. A formatted view that has just moved to the other group sometimes takes the focus back, before the test clicks a link. A trial without the wait had the focus in the wrong group in 3 of 205 tries, the released 0.2.19 in 2 of 302, and with the wait it was 0 of 144. So the fault is in the preparation of the test and older than this feature.

## Part E: end

- [x] **20. Documents:** `docs/user-guide.md` (colours, setting, done box, bar, limits), `README.md`, `NOTES.md`, `npm --prefix test run rules:overview`, `.doc/plans-issues.md` (closes three entries, see section 2). `CLAUDE.md` names the new files. The example of the done box in the guide has two labels.
  - **Verification:** no text says that code has one colour, or that an emptied box has to be saved by hand in the formatted view.
  - **Done:** the guide has a section "Code blocks: colours".
- [x] **21. Whole run:** `npm run test:all`, `npm run test:skill`, lint, type check.
  - **Verification:** all green, no known failure is new. The time of the slow run stands here, next to one from before the change.
  - **Done:** all green, no known failure: `test:all` 6394 tests in 203 s, `test:skill` 262 tests. After the first batch, with the grammars in the package but no colours yet, the slow run took 169 s. No time from before the whole feature was written down.
- [x] **22. Guided manual check** (`manual-check.md`, with the user, about 5 minutes, in the test copy of VS Code): the colours as in section 5, also accented letters, selected code and a theme with high contrast; then the pause with a generated question file.
  - **Verification:** each step has its result in `manual-check.md`.
  - **Done:** all six steps did what was expected.

**Decision (user, 2026-12-29):** the second label of the done box is "Done, sent", in Hungarian "Kész, elküldve". **Why:** the user's remark after the manual check: the label shall say that the answers are ready and sent. The label is only text in the file, so no code changes: `SKILL.md`, the guide and `spec.md` have the new words.

- [x] **23. Clean up:** delete `trial/` and the throwaway files in `test/out/`.
  - **Verification:** `git status` shows neither, and no document points to them.

## Part F: follow-ups of the QA review

**Decision (user, 2026-12-29):** the missing tests that the review found (finding 1) and the slow pattern for Python (finding 2) go into the backlog, not into this PR. **Why:** not recorded.

**Decision (user, 2026-12-29):** the label "Done, sent" stays as it is for a box that was ticked by hand and is not saved yet (finding 5). **Why:** the bar says at the same time that the answers are not saved.

- [x] **24. The specification names all changed source files** (finding 3): `src/documentSync.ts` and `src/editor/diagrams.js` in section 2.
  - **Verification:** each changed file in `src/` stands in section 2.
- [x] **25. The times of the tests** (finding 4): `NOTES.md`, `test/support/knownFailureReporter.ts`.
  - **Verification:** the texts agree with a new measurement, and lint and type check are clean.
  - **Done:** `npm test` 85 s, `npm run test:skill` 47 s. `npm run test:all` took 203 s in task 21 and 236 s in the review.

**Decision (user, 2026-12-29):** the build gives the page the words of the left out languages (finding 1 of the DRY and SOLID analysis). The check of the list of host files, and the two points about the diagrams, go into the backlog (findings 2, 4 and 6). Findings 7 and 8 stay as they are. **Why:** the double list came with this feature; the others are older, or belong to the work on Mermaid, or cost more than they bring.

- [x] **26. One list of the left out languages** (`scripts/codeGrammars.ts`, `scripts/editorBuild.ts`, `src/editor/codeLanguages.js`).
  - **Rule:** `CodeBlock.Coloured` (`CodeBlock.feature`), the examples with `kusto` and `kql`; `CodeBlock.LanguageGuessed`, two new examples with `kql` and `lit`.
  - **Fault:** the page does not get the words, so the code is guessed.
  - **Verification:** `npm test` is green, and red without the words. The words are the same as before.
  - **Done:** without the words the old examples stayed green, because the guess finds no language in their code. The two new ones hold a JSON text that it knows, and were red then.
- [x] **27. Three comments** (findings 3 and 5): the head of `src/sending.ts`, and the background of the code in `styles.css` and `readableColours.js`.
  - **Verification:** read.

**Decision (user, 2026-12-29):** if the clipboard tests are red because the screen is locked, they count as inconclusive and block nothing, also not the PR. **Why:** Windows refuses the clipboard then, which says nothing about the product.

- [x] **28. The slow tests once more, with an unlocked screen:** in the review, 7 steps of three clipboard examples were red, because Windows refuses the clipboard while the screen is locked.
  - **Verification:** `npm run test:all` is green, apart from clipboard tests with a locked screen.
  - **Done:** all 6394 tests green in 194 s, no known failure, with an unlocked screen. After it only the two examples of task 26 were added, which the fast tests cover.
