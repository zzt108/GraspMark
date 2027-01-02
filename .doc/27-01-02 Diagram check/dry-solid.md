# DRY and SOLID analysis: the check of diagrams

Phase 6, 2027-01-02. Scope: the production code in `git diff main` on `feature/diagram-check` (PR 30), with the uncommitted changes, and the code that it calls or duplicates. Only read: no build and no test ran for this analysis. The findings of `review.md` are not repeated.

DRY means "Don't Repeat Yourself". SOLID stands for five principles: Single Responsibility (SRP), Open/Closed (OCP), Liskov Substitution (LSP), Interface Segregation (ISP) and Dependency Inversion (DIP). YAGNI means "You Aren't Gonna Need It".

## Summary and verdict

**Good. Nothing here stops the merge.** There are seven findings, all low. The strategy, the registry and the two adapters are where the user wanted them, and none of them is only indirection.

- **Worth doing now:** F1 to F5. Each is small. F1 breaks a rule of the user, the others are knowledge in two or more places.
- **Later:** F6 when the dialog changes again, F7 together with Mermaid. Only one comment of F7 should change now.

| Principle | Result |
|---|---|
| DRY | F2, F3, F4, F5 |
| SRP | F6. `checkFile.ts` holds both sides of the thread, which is fine, see "Considered, no finding" |
| OCP | F7 |
| LSP, ISP | No problem. There is one checker, and its interface has one method |
| DIP | F1. Else good: `handOver.ts` gets the check as a function, and the checker gets the reader for included files |

## Findings

### F1 (low, fixed): A text of the neutral check names Claude Code

- **Location:** `src/bridge/diagrams/checkFile.ts:49`
- **Principle:** DIP, and the rule of the user: what belongs to one harness goes into an adapter, and the bridge stays the same for every harness.
- **Problem:** `UPDATED` says "A new session of Claude Code checks the diagrams again." `checkFile.ts` serves the hook and also `hand_over`. So another harness that calls `hand_over` after an update gets an answer about Claude Code. It is the only text in `src/bridge/` outside of `claudeCode/` that is sent and names the harness. The other places are comments.
- **Refactoring:** "A new session checks the diagrams again."
- **Cost:** one line. The test quotes only the first sentence, which stays (`test/support/checkFile.check.ts:85`).
- **Benefit:** the check is neutral, as the decision asks.
- **Recommendation:** do it now.

### F2 (low, fixed): The limits of the formatted view are written down a second time

- **Location:** the time limit in `src/editor/diagramFrame.js:10`, `src/bridge/diagrams/checkFile.ts:21` and, as a word, `src/diagramResult.ts:96`. The largest drawing in `src/editor/diagramWorker.js:64` and `src/bridge/diagrams/plantUml.ts:100`.
- **Principle:** DRY.
- **Problem:** the check has to accept what the view draws, and nothing else. That depends on two numbers, and each stands in both programs. Only a comment connects them ("The same options as in the formatted view", `plantUml.ts:97`). If somebody raises one in the view, `hand_over` refuses a diagram that the view draws. The message "did not finish in 10 seconds" is a third copy of the time.
- **Refactoring:** two constants in `src/diagramResult.ts`, which both sides import already: `LIMIT_MS` and `MAX_SVG_SIZE`. `TOO_LONG` makes its text from `LIMIT_MS`. The script in the frame can import nothing, so `diagramFrame.js` sends the size with the message `draw`.
- **Cost:** about 8 lines in 5 files. The message to the frame gets one more field.
- **Benefit:** the view and the check cannot drift apart in these two points.
- **Recommendation:** do it now.

### F3 (low, fixed): The preparation of a Markdown text is repeated in five files

- **Location:** `withPlainLineEnds(text.replace(/^\uFEFF/, ''))` in `src/bridge/diagrams/findDiagrams.ts:21`, `src/questionRound.ts:63`, `src/bridge/dialogue.ts:72`, `src/bridge/take.ts:29` and `src/taskList.ts:36`. The parser `parser.configure([GFM])` in `findDiagrams.ts:14`, `src/headings.ts:15` and `src/taskList.ts:10`.
- **Principle:** DRY.
- **Problem:** each place has to know that a byte order mark and the line ends of Windows must go first. A reader that forgets the mark misses a heading or a fence in the first line. This branch added one more copy of each. It also gave the step a name, `plainText`, but only inside `questionRound.ts`.
- **Refactoring:** move `plainText` to `src/headings.ts`, beside `withPlainLineEnds`, and export the parser there too. The five files import them.
- **Cost:** about 10 lines, no new file. `headings.ts` is also in the editor, so the editor is built again once.
- **Benefit:** one place for the rule, and new readers find it by its name.
- **Recommendation:** do it now.
- **Not the same:** `src/questionBell.ts:47` and `src/skillCopy.ts:47` change only `\r\n`, and not a single `\r`. `skillCopy.ts` uses the name `withPlainLineEnds` for it. Leave both: the checksums of the skill depend on it.

### F4 (low, fixed): The form of a question file's name is still in two more places

- **Location:** `src/works.ts:111` and `src/questionBell.ts:37`, beside `src/questionNumber.ts:8`
- **Principle:** DRY.
- **Problem:** `questionNumber.ts` was made so that one place knows the form `X-dialogue-2.md`. `spec.md` §2 speaks of two copies, but there were four. In `works.ts` both stand side by side: lines 372 and 374 read the same name, once with the old pattern and once with `questionName`. If the form changes, the page "Work" can show a number but a wrong project, or the sound stays silent.
- **Refactoring:** `projectOfFile` uses `questionName(basename(file))?.before`, and for any other name it cuts `.md` as today. `isQuestionFile` asks `questionName(name) !== undefined`.
- **Cost:** two lines. Both patterns accept the same names.
- **Benefit:** one reader for the name. `Project.fileOf` (`src/bridge/project.ts:33`) stays the one writer.
- **Recommendation:** do it now.

### F5 (low, fixed): Two readers for the settings of Claude Code

- **Location:** `src/setUpClaude.ts:69-70` and `src/claudeHook.ts:39-48`, `97-105`
- **Principle:** DRY, and SRP: `claudeHook.ts` calls itself "the adapter for the settings of Claude Code", but it is not the only one.
- **Problem:** the command reads the same `settings.json` twice, each time with rules of its own. Both know that an empty file counts as `{}` and that a byte order mark must go. This branch had to add both rules to `hasPlugin` too, and `isBlank` is exported only for that. The rest differs: only `readSettings` waits while another program has the file open, and only it notices bytes that are no UTF-8.
- **Refactoring:** `claudeHook.ts` exports one function that gives the settings as an object, or throws `UnusableSettings`. `hasHook` and `hasPlugin` use it. `hasPlugin` keeps its `catch`.
- **Cost:** about 10 lines move. One behaviour changes: with settings that are no UTF-8 or no JSON object, `hasPlugin` says "not known" in place of reading on. The dialog then shows its note about the plugin, which fits the warning that the user gets about the hook.
- **Benefit:** one answer to "can Graspmark read these settings?". `isBlank` needs no export.
- **Recommendation:** do it now.

### F6 (low, backlog): `setUpClaude` collects, words and acts in one function

- **Location:** `src/setUpClaude.ts:96-173`
- **Principle:** SRP.
- **Problem:** the function has 78 lines. It looks at five things, puts the text of the dialog together, chooses the buttons and carries out the steps. The text has become the largest part (lines 125 to 145 and 155 to 164). Two details show the strain:
  - Line 137 makes a sentence with `It${check.slice(2)}`. It works only as long as the text in line 133 begins with "it".
  - The buttons in line 163 depend on the number of paragraphs (`parts.length > 1`), not on the steps that are left. The paragraph about the page "Work" is no step, and it does no harm only because it never comes alone.
- **Refactoring:** a pure function `dialogOf(found)` in the same file. It takes what was found and gives `detail` and `buttons`. `setUpClaude` keeps the looking and the acting. No class is needed.
- **Cost:** about 40 lines move. The tests go through `setUpClaude`, so they can stay.
- **Benefit:** the wording can change without touching the steps.
- **Recommendation:** backlog. The text was approved today, and the function works. Do it with the next change of this dialog.

### F7 (low, fixed): A second checker needs more than "a line in the table"

- **Location:** the promise in `src/bridge/diagrams/checkers.ts:1`. Against it: `src/bridge/diagrams/checkFile.ts:51` and `:91`, `src/bridge/claudeCode/editHook.ts:36`, `src/bridgeCopy.ts:12`
- **Principle:** OCP.
- **Problem:** the comment says "Another language needs only a checker and a line in the table." That is not true today.
  - `checkFile.ts` is the part for all languages, but it says "PlantUML needs too much memory" and "PlantUML did not finish in 10 seconds" for any diagram.
  - The hook always writes "The check of the PlantUML diagrams".
  - The file of a second engine must also be in the list `BESIDE`, else it never gets into the home folder. The check then only says that the engine could not be loaded.
- **Refactoring:** now, only the comment names these places. With Mermaid, `DiagramChecker` gets a `name`, and the three texts use it.
- **Cost:** now one comment. Later about 6 lines.
- **Benefit:** the one who adds Mermaid finds the places. Nobody builds for a second language before it is there.
- **Recommendation:** the comment now, the rest with Mermaid (backlog, milestone 2b).

### F8 (low, backlog): With settings that are no UTF-8, the start of VS Code can now update the skill beside the plugin

- **Location:** `src/setUpClaude.ts:69` and `updateSkill` (`if (!isAgreed || (await hasPlugin(computer))) return;`), found in the re-review of the fix of F5.
- **Input:** the user has agreed before, has the plugin on, and `settings.json` holds a byte that is no UTF-8 inside a text value.
- **What goes wrong:** before, `hasPlugin` read such a file and said "yes", so nothing happened. Now it says "not known", which `updateSkill` treats as "no". An older skill in `~/.claude/skills` is then updated without a question, and a changed one brings a question, so Claude can see the skill twice. F5 names only the change in the dialog. Found by reading, not tried. Very rare.
- **Possible repair:** `updateSkill` returns also when `hasPlugin` says "not known", or accept it.

## Design patterns

**Suggested:** none that is new. For F1 to F6 a constant, a shared function or a better text is enough. F7 extends the strategy that is there by one field. F5 puts a reader back into the adapter that is there.

**In the code, and right:**

| Pattern | Who takes which role | Why it earns its place |
|---|---|---|
| Strategy | `DiagramChecker`, with `plantUml` as the first one | Decision of the user, because Mermaid follows |
| Registry | `CHECKERS` | A plain table, without code of its own |
| Adapter | `editHook.ts` and `claudeHook.ts` for Claude Code, `browserStandIn.ts` for the browser | The details of an outside system stay in one place, apart from F1 and F5 |

**Considered and left out:**

- **State** for the run in `checkDiagrams`: the list `open` already says all. Four small functions are easier to read than classes.
- **Builder** for the dialog (F6): one pure function does the same.
- **Template Method** for the three files that Graspmark keeps in the home folder (bridge, skill, settings): they share only the writing, and `replaceWhole` has that already. Their rules for "may I replace it?" differ.
- **Facade** for the engine in the view and in the bridge: one runs in a closed frame and gets its files by messages, the other reads the disk. Only the two numbers of F2 are common.

## Considered, no finding

- **The rule for a diagram block** is in `src/editor/diagrams.js:226-233` and `src/bridge/diagrams/findDiagrams.ts:22-27`. It is the same rule in 4 lines, but one works on the document of CodeMirror and the other on a text. A shared function would need a parameter for the reading and one for the languages. Leave it.
- **The words `plantuml` and `puml`** are in the view and in the table of checkers. The two lists answer different questions: what is drawn, and what can be checked. They can differ when Mermaid comes.
- **`insertInto` in `claudeHook.ts:58`** looks like `modify` of `jsonc-parser`. But with formatting, `modify` formats the whole line in which it inserts, and without it, it writes the entry in one line. The decision is that every other character stays.
- **Settings are read by `JSON.parse` and by `parseTree`:** the first one is strict and decides, the second one only finds the place.
- **`checkFile.ts` on both sides of the thread:** the two sides share the form of their messages and change together. Two files would only spread that.
- **The number behind the project** is put together in `src/workPage.ts:112` and `src/workPicture.ts:82`. The picture has to cut and escape the name before the number, so a shared function saves nothing.
- **`hostFiles` in `scripts/editorBuild.ts:100`** repeats two settings of webpack for the list of licences. A wrong setting could name another file of the same library, but hardly another library. Leave it.
- **`limits` as a parameter of `checkDiagrams`** has only tests as its second user. It saves them 10 seconds of waiting for each case.

## Not checked

- Whether the proposals compile and keep the tests green: nothing was built or run.
- The tests themselves, `SKILL.md` and the documents.
- The host code and the editor outside of the files named above, apart from searches for copies.
