# DRY and SOLID analysis: colours for code, and the pause of a question file

Phase 6, 2026-12-29. Reviewed: the production code of the branch `feature/code-colours` at 722f0a9 against `main`, and the code that it calls or repeats. The reviewer did not write the code. Everything here was read. No build and no test ran, and no fault was tried.

Terms:

- **DRY** (Don't Repeat Yourself): each piece of knowledge has one place.
- **SOLID**: five design principles. Two matter here: **SRP** (Single Responsibility Principle, one reason to change for each part) and **OCP** (Open/Closed Principle, a new case needs no change in old code).
- **YAGNI** (You Aren't Gonna Need It): do not build for a need that nobody has yet.

## 1. Summary and verdict

**The structure is good. No finding of high or medium severity, eight of low severity.** The new files each have one task. The reader knows no editor, the roles and the guess are pure, and the reader gets `roleOf` from outside. Moving the code text into `codeText.js` removed a repetition that would have come with the colours.

Two findings are worth a small change in this PR (1 and 2), because nothing notices when only one side is changed. One comment is out of date (finding 3). For the others the recommendation is to do nothing now, or to wait for the milestone that touches the place anyway.

| # | Finding | Principle | Severity | Recommendation |
| --- | --- | --- | --- | --- |
| 1 | The left out languages stand in two lists | DRY | low | this PR |
| 2 | The build keeps by hand a list that esbuild knows | DRY, OCP | low | this PR |
| 3 | `sending.ts` holds the pause too | SRP | low | comment now, move later |
| 4 | Two files know how to read the head of a code block, and which words mean PlantUML | DRY | low | with Milestone 2b |
| 5 | The background of the code stands in the style sheet and in the script | DRY | low | one comment |
| 6 | The colours take `isDark` from the diagrams | SRP | low | with Milestone 2b |
| 7 | Two loops in `FileSync` bring in the text of the file | DRY | low | do nothing |
| 8 | Two settings listen for changes in the same way | DRY | low | do nothing until a third one |

## 2. Findings

### 1. Low: the left out languages stand in two lists

- **Places:** `scripts/codeGrammars.ts:33-47` (`LEFT_OUT`, which the build uses) and `src/editor/codeLanguages.js:17-29` (part of `PLAIN_WORDS`, which the page uses). The second one also repeats two other names, `kql` and `lit`, from the index of `tm-grammars`.
- **What goes wrong when only one side is changed:**
  - A language is added to `LEFT_OUT` only: the page does not know its word, so it guesses. The block can get the colours of another language, although the specification says that it stays plain.
  - A language is taken out of `LEFT_OUT` only, for example because its author has given permission: the package holds its grammar, but the block stays plain, because `PLAIN_WORDS` counts first (`codeLanguages.js:38`). No error says why.
- **Who notices:** hardly anybody. The comment in `codeLanguages.js:17` points to the script, but nothing in the script points back. The examples of `CodeBlock.Coloured` name only `kusto` and `kql`. `Package.feature` checks only what is in the package.
- **When it happens:** at an update of `tm-grammars`, which is when somebody looks at `LEFT_OUT`.
- **Proposed refactoring:** the build already writes the list of the languages into `graspmark:code-languages` (`scripts/editorBuild.ts:88-94`). Let it also write the names and other names of the left out ones, taken from the index with `LEFT_OUT`. `PLAIN_WORDS` keeps only the words that are plain by choice, such as `text` and `csv`.
- **Cost:** about 10 lines in three files. The examples that exist cover the result.
- **Benefit:** one list. New other names of a left out language come by themselves.

**After the follow-ups:** fixed. The build gives the page `leftOut` from `LEFT_OUT` and the index of `tm-grammars`. The words are the same as before, and two new examples watch them.

### 2. Low: the build keeps by hand a list that esbuild knows

- **Places:** `scripts/editorBuild.ts:130-136` names the six files that the editor takes from the folder of the host. The real source of this knowledge is the `import` lines, for example `src/editor/codeButtons.js:8`, `src/editor/links.js:6` and `src/editor/pageText.ts:2-4`.
- **State today:** the list is complete. It is older than this feature, but this feature brought the means to check it: the build now asks esbuild for its inputs (`metafile`, lines 100 to 112).
- **What goes wrong when only one side is changed:** the editor imports a seventh file from `src/`, and nobody adds it to the list. After a change of that file the build counts as up to date. `npm run webpack` and the fast tests then use the old editor. `npm run package` is not affected, because it always builds.
- **Who notices:** nobody. The examples of `Package.EditorUpToDate` name the files that are known today.
- **Proposed refactoring:** keep the list, because the check runs before a build and cannot ask esbuild. After the bundling, compare it with the inputs of the `metafile` that begin with `src/` and are not in `src/editor/`. If one is missing, stop and name it.
- **Cost:** about 6 lines, and the list becomes a constant. One test, or one trial by hand.
- **Benefit:** a forgotten file is found at the first build, not after a confusing test run.

**After the follow-ups:** in the backlog. "The build does not notice a host file that is missing in its list" names `hashInputs` and the six files correctly.

### 3. Low: `sending.ts` holds the pause too

- **Place:** `src/sending.ts:55-142`. The class `Pause` and its interface are more than half of the file. The first line still says: "Carries out "Send" and "Save" of a view."
- **Evidence for two tasks:** "Send" and "Save" are functions without a memory, for one view. `Pause` is a class with a state, for the whole document, and it gets its events from `OpenDocument`. They share only `trySave` (lines 14 to 20).
- **What goes wrong:** nothing breaks. A reader who looks for the pause does not find it from the head of the file.
- **Proposed refactoring:** `src/pause.ts` with `PausedDocument` and `Pause`.
- **Cost:** about 90 moved lines, `trySave` exported, the imports of `openDocument.ts` and of the tests, `NOTES.md` and `CLAUDE.md`.
- **Benefit:** small. The file has 142 lines and is easy to read.
- **Recommendation:** correct the first line now. Move the class when the pause grows.

**After the follow-ups:** fixed, as accepted: the first line of `src/sending.ts` now names the pause. The class stays in this file.

### 4. Low: two files know how to read the head of a code block, and which words mean PlantUML

- **Places, the reading:** `src/editor/diagrams.js:225-227` finds the word behind the fence and checks for a closing fence. `src/editor/codeText.js:3-9` now does the same with `isClosed` and `languageOf`.
- **Places, the words:** `src/editor/diagrams.js:12` (`plantuml`, `puml`) and `src/editor/codeLanguages.js:11-13` (the same two, as plain words).
- **What goes wrong when only one side is changed:** a new word for diagrams in `diagrams.js` alone gives a drawing, but when the user edits it, its source goes through the guess and can get colours. A new rule for the word, for example `{.plantuml}`, in `codeText.js` alone would count for the colours and for "Run", but not for the drawing.
- **State today:** both sides give the same answer.
- **Proposed refactoring:** `sourceOf` uses `isClosed` and `languageOf`. `diagrams.js` exports its words, and `PLAIN_WORDS` takes them from there.
- **Cost:** about 5 lines.
- **Benefit:** small now, larger with a second language for diagrams.
- **Recommendation:** with Milestone 2b (Mermaid). It changes these lines anyway, and the backlog already has a task there for the key of a block.

**After the follow-ups:** in the backlog, under Milestone 2b, with the right files and functions (`languageOf`, `isClosed`).

### 5. Low: the background of the code stands in the style sheet and in the script

- **Places:** `src/editor/styles.css:81` and `src/editor/readableColours.js:24` with `:106`. Both name `--vscode-textCodeBlock-background` and the same replacement, `rgba(127, 127, 127, 0.15)`.
- **What goes wrong when only one side is changed:** the script measures the contrast against a background that the user does not see. Then a colour can have less than 4.5 to 1. If only the replacement differs, this matters only where the theme gives no such colour. If the variable differs, it matters in every theme.
- **Proposed refactoring:** a comment at both places that names the other one. Reading the background from a drawn block is no better, because there may be no block in view.
- **Cost:** two lines.
- **Benefit:** the next change of the style finds the script.

**After the follow-ups:** fixed. `styles.css` and `readableColours.js` each have a comment that names the shared background.

### 6. Low: the colours take `isDark` from the diagrams

- **Places:** `src/editor/readableColours.js:6` imports `src/editor/diagrams.js:28`. Each file also has its own observer of the theme (`readableColours.js:135-137`, `diagrams.js:327-330`).
- **What is right:** one `isDark` instead of two. The observers differ on purpose. The diagrams need only dark or light, and the colours also need the change from one dark theme to another.
- **What is not ideal:** the question whether the theme is dark does not belong to the drawing of PlantUML. A reader of the colours has to open a file of 334 lines about diagrams.
- **Proposed refactoring:** `src/editor/theme.js` with `isDark`.
- **Cost:** one small file and two imports.
- **Benefit:** a clearer place. No fault is avoided.
- **Recommendation:** with Milestone 2b, if Mermaid needs the theme as a third user. Not now.

**After the follow-ups:** in the backlog, under Milestone 2b (`isDark` in `diagrams.js`).

### 7. Low: two loops in `FileSync` bring in the text of the file

- **Places:** `src/fileSync.ts:183-197` (`hasNewText`) and `src/fileSync.ts:203-225` (`joinFile`, new). Both call `bringIn` with the same wait and `loads: true`, up to `TRIES` times while an edit is dropped, and call `expectLoad(true)` for the answer `loads`. `fileChanged` (lines 143 to 165) has a third loop of this kind.
- **What goes wrong when only one side is changed:** if one loop forgets `expectLoad`, the document can stay behind the file until the next event. If `bringIn` gets a new answer, each loop has to decide what it means.
- **Why the loops differ:** when the file cannot be read, "Send" goes on at once and lets the save decide, but a pause tries up to five times. `hasNewText` also waits for the handler of a save, and only `joinFile` still reads after the last view is closed. These are decisions, not accidents.
- **Proposed refactoring:** a private function that repeats `bringIn` while the answer is `dropped` and handles `loads`. The two callers keep their own answer to a failure.
- **Cost:** about 15 changed lines in the most delicate file of the project, and a slow test run.
- **Benefit:** about 6 lines less.
- **Recommendation:** do nothing. The risk is larger than the gain. Think again if a third caller needs the same loop.

**After the follow-ups:** no action, by decision of the user (`todo.md`, Part F).

### 8. Low: two settings listen for changes in the same way

- **Places:** `src/keywordStyle.ts:10-13` and `src/toolbarSetting.ts:22-25` have the same function apart from its name. `src/markdownEditor.ts:127-130`, `:139-140` and `:169-170` repeat the way to the page for each of them.
- **What goes wrong when only one side is changed:** very little. The function has one condition. If the page does not get the setting at the start, the example of the rule is red.
- **Proposed refactoring:** one function `onSettingChanged(name, changed)`, and a list of the settings that go to the page.
- **Cost:** about 20 lines.
- **Benefit:** a third setting would need one entry instead of five places.
- **Recommendation:** do nothing. Two users do not pay for it (YAGNI). Do it with the third setting that goes to the page.

**After the follow-ups:** no action, by decision of the user (`todo.md`, Part F).

## 3. Looked at, and no finding

- **`question-file.sh` and `question-file.ps1`, and the third definition of the done box in `src/doneBox.ts`:** repeated on purpose, for two shells and the extension. The comment in `question-file.sh:10-12` says so. Within each script the pause is written once (`say_paused`, `Write-Paused`) and used by `watch` and `take`.
- **`codeButtons.js` and `codeColours.js` both walk through the visible blocks:** `codeButtons.js:166-180` looks for first lines and `codeColours.js:103-117` for whole blocks. A common function would need a parameter for each difference.
- **`Pause` and `SaveState` both remember that a pause is not saved** (`src/sending.ts:71`, `src/saveState.ts:24`): the second one is only ever set by the first one, through `tell`.
- **`UnsavedReason` got `pause`, and the bar a new phase:** the type is shared, so host and page cannot differ in the name. `SendBar` as a whole is in the backlog.
- **Roles in `codeRoles.js` and classes in `styles.css`:** two lists by nature. All roles have a class today.
- **Patterns inside our own grammars:** the sign of a point stands three times in `messages.js` (lines 8, 67 and 74), and the pattern for `And` and `But` twice in `gherkin.js` (lines 20 and 43). Each stands within one short file. A constant would be fine when somebody changes them.
- **`source === undefined` means "own grammar"** (`scripts/licences.ts:54-58`): not stated as such in the code, but the build stops with a clear name if it is ever wrong. In the installed `tm-grammars` only `ts-tags` and `tsx-tags` have no source, and both are left out.
- **SOLID in general:** no inheritance that breaks a promise, and no interface with parts that its users do not need. `sending.ts` and `openDocument.ts` still know no VS Code.

## 4. Not checked

- Nothing was run. What goes wrong in each finding is concluded from the code, not tried.
- The grammars and licence texts of others, and `package-lock.json`.
- The tests, except where they answer whether a change on one side is noticed. That was a search for the names, not a full reading.
- `SKILL.md` and the user guide, as documents.

## 5. Recommended follow-ups

1. In this PR: findings 1 and 2, the first line of `src/sending.ts` (finding 3), and the two comments of finding 5. Together about 20 lines. The fast tests do not cover the real build of the package, so make these changes before the slow run that comes before the PR is marked ready.
2. Into the backlog, at Milestone 2b: findings 4 and 6.
3. Nothing to do: findings 7 and 8.

## Re-review (2026-12-29)

**Verdict: passed. Findings 1, 3 and 5 are fixed, 2, 4 and 6 are in the backlog, 7 and 8 need no action.** No new finding in the code. The two new findings about documents (low) stand in `review.md`.

Read only: no test or build ran in this re-review.
