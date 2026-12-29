# Spec review: colours for code

Reviewed on 2026-12-29: `spec.md` with `001 colours for code.md`, `facts.md`, `roast.md` and `brief.md`, against the code of the branch `feature/code-colours`. "Tried" means that I ran a script in the scratch folder, subfolders `review1b/` and `pkg2/` (files `rv_*.mjs`).

## Summary and verdict

**Needs changes before Phase 2.** The basic design holds: grammars as scripts, reading in the page, colours of the terminal. No finding asks for another library.

Three points in section 3 give wrong results if somebody builds them as they are written. All three were tried:

1. The grammars share one engine. So they change each other.
2. The rule for reading after a change forgets an older change.
3. The index of `tm-grammars` makes a `markdown` block load 71 grammars, about 3 MB.

Each has a small repair, and none makes the design bigger. One point needs an answer of the user: finding 4 (themes with pale text).

| No. | Severity | Finding |
| --- | --- | --- |
| 1 | HIGH | Grammars in one engine change each other, and remembered states then fail |
| 2 | HIGH | Two changes in a row leave old colours for good |
| 3 | HIGH | `markdown` and 21 other languages load 1 to 3 MB, TypeScript 894 KB |
| 4 | MEDIUM | In Solarized Light all colours of the terminal become the colour of the text |
| 5 | MEDIUM | The shared code text has no places, so nothing can be coloured with it |
| 6 | MEDIUM | Section 2 and 5 miss parts of the build and of the tests |
| 7 | MEDIUM | How a finished result reaches the view is not said, above all with a held mouse button |
| 8 | MEDIUM | The privacy rule gets no example for the new part |
| 9 | LOW | Words that are missing in the plain list |
| 10 | LOW | Front matter is not excluded |
| 11 | LOW | Licences: two errors in the lists, and the address of the source is missing |
| 12 | LOW | The one-time number can be read in a simpler way |
| 13 | LOW | Small contradictions, and the user does not know how seldom a guess comes |

## Findings

### 1. HIGH: grammars in one engine change each other

The spec says that a code block inside a `markdown` block stays plain (`spec.md:56`), and that `codeReader` keeps states (`spec.md:58`). It does not say how many engines there are. With one engine for the page, which is the usual way of Shiki, both are wrong.

Tried with `@shikijs/primitive` 4.8.2 (`pkg2/rv_md.mjs`), with a `markdown` block that holds a `json` block:

| Order | Inside of the `json` block |
| --- | --- |
| only `markdown` loaded | plain |
| `json` loaded first, then `markdown` | coloured |
| `markdown` used, then `json` loaded | coloured, and `getLanguage('markdown')` gives a new object |
| a state from the old object, used with the new one | throws "Not supported!" |

**What goes wrong:** a document has a `markdown` block at the top and a `json` block further down. The user scrolls down, so `json` is loaded. Then the user types in the `markdown` block. The remembered states belong to the old object, so the reading throws. The error is caught, and the block becomes plain and stays plain. The example "a `markdown` block with a `json` block" in section 5 passes, because no other block loads `json` there.

The same happens with every grammar that injects itself into another one: the engine then loads the target again (`reloadLanguage` in `@shikijs/primitive/dist/index.mjs`).

**Repair:** one engine object for each language, with only the grammars that it needs. Then nothing is replaced, and the order does not matter. The scripts are still loaded once. The package writes a warning to the console at every tenth object, so it needs the option `warnings: false`.

```diff
-A `markdown` block needs no other grammar: a code block inside it stays plain.
+Each language gets an engine object of its own, with only its own grammar and those that it needs. So a grammar that
+is loaded later never changes another one, and the remembered states stay valid. A `markdown` block needs no other
+grammar: a code block inside it stays plain, also if the grammar of its language is already loaded for another block.
```

```diff
-| a `markdown` block with a heading, a bold word and a `json` block | heading and bold word are bold, the `json` block in it is plain |
+| a `json` block, and below it a `markdown` block with a heading, a bold word and a `json` block | heading and bold word are bold, the `json` block in it is plain |
+| the same with the first `json` block at the end, and then the user types in the `markdown` block | the same colours |
```

### 2. HIGH: two changes in a row leave old colours for good

`spec.md:58`: after a change, the reading starts at the first changed line and stops when a later, unchanged line has the same state as before. That is right only if everything behind this line was read already. With slices of 10 ms it often was not.

Tried with C# and 200 lines (`pkg2/rv_stale.mjs`), built as the spec says:

1. The user types `/*` in line 50. The slice ends after line 59.
2. Before the next slice, the user types in line 5. The reading starts there and stops at line 6, because its state is the same as before.
3. The 140 lines from 60 on keep their old colours. Nothing reads them again.

The same happens without slices: the reading ends at the end of the visible part, so the states below are old. A later change above stops early, and the user then scrolls down.

The tests in section 5 make only one change each (`spec.md:186`), so they do not find it.

**Repair:** remember for each line its text and the state in front of it. A line counts as read only if both are still the same. After a change, go through the lines from the start and read only those that do not count. Tried with the same steps and 5000 lines (`pkg2/rv_valid.mjs`): no line with old colours. One more key read 1 line and took 0.2 ms. This also replaces the special cases for moved lines and for a new start.

```diff
-`codeReader` reads the text of a block line by line and keeps the state of the grammar at the end of each line. After a change it starts at the first changed line and stops when a later, unchanged line has the same state as before.
+`codeReader` reads the text of a block line by line. For each line it remembers the text, the state in front of it, the state behind it and the parts. A line counts as read only if its text and the state in front of it are still the same. After a change it goes through the lines from the first one and reads only those that do not count as read. So a second change before the end of the first reading loses nothing.
```

```diff
-`codeReader.test.ts`: reading after a change gives the same result as a full reading, for changes at the start, in the middle and at the end, and it stops at the first equal state;
+`codeReader.test.ts`: reading after a change gives the same result as a full reading, for changes at the start, in the middle and at the end, for added and removed lines, for a second change above while the first reading is not finished, and for a change above when only the visible part was read; a change that does not reach further reads one line only;
```

### 3. HIGH: the index makes some languages load up to 3 MB

`spec.md:46` takes the embedded grammars from the index of `tm-grammars`, and adds those that inject themselves. `spec.md:56` says that `markdown` needs no other grammar. Both cannot be true: in the index, `markdown` has a list of 57 embedded grammars. The trial used `@shikijs/langs`, which marks them as "lazy". The index has no such mark.

Calculated from the index (`review1b/emb.mjs`, `inj.mjs`, `lazy.mjs`):

| Language | As the index says | With the injected ones, as the spec says |
| --- | --- | --- |
| `markdown` | 71 grammars, 2989 KB | 89, 3033 KB |
| `ruby`, `fsharp` (they embed `markdown`) | 71, 2989 KB | 89, 3033 KB |
| `typescript`, `javascript` | 1, about 160 KB | 18, 894 KB |
| `html` | 3, 263 KB | 18, 894 KB |

22 languages need more than 1 MB. `markdown` is the seventh most frequent language in the files of the user (444 blocks), TypeScript the sixth. In Node, `org` took 374 ms and `typst` 477 ms for loading and three lines, on the thread on which the user types.

The injected grammars bring nothing here. TypeScript with five of the six gave the same result on 60 blocks (`pkg2/rv_ts.mjs`) and took longer. Every injected grammar is already in the `embedded` list of a language that needs it, for example the parts of Vue in `vue`.

**Repair:** leave out the rule for injected grammars. Give the markup languages an empty list. With an empty list for `markdown` alone, 16 languages stay above 1 MB. With one for the nine below, 9 stay, and the largest is `twig` with 2 MB.

```diff
-Grammars that inject themselves into others (`injectTo` in the index) go along with these.
+A grammar that injects itself into others (`injectTo` in the index) is loaded only for a language that names it as embedded. For `markdown`, `asciidoc`, `org`, `rst`, `wikitext`, `typst`, `latex`, `mdx` and `mdc` the build leaves out the embedded ones: they would be up to 3 MB, and a code block inside such a block stays plain. The build stops if another language needs more than 2.5 MB.
```

Phase 3 has to check that these nine still work without the embedded grammars. For `markdown` it was tried, for the others not.

### 4. MEDIUM: in Solarized Light the terminal colours disappear

`spec.md:87`: if the text itself has less than 4.5 to 1, the colour becomes that of the text. Calculated for Solarized Light, which comes with VS Code (`review1b/contrast.mjs`): on the background of a code block the text has 3.8 to 1, and magenta 3.8, green 2.7, yellow 2.7, blue 3.1, cyan 2.7, red 3.9. So all six become the colour of the text, and a C# block has only quiet comments. Red and magenta are changed although they are as readable as the text.

In this theme the feature does nothing, except for the steps of Gherkin. This breaks `CodeBlock.Coloured` ("the code has colours by role"). Neither the spec nor the brief says it. `facts.md` shows the numbers, but not this result.

**Proposal:** a colour need not be more readable than the text of the theme. This keeps red and magenta there. For the other four the user has to choose. I recommend (b):

- (a) Leave the rule as it is, and say it in section 4 and in the brief.
- (b) If the text has less than 4.5 to 1, the limit is 80 % of the contrast of the text, here 3.0. Then blue, magenta and red stay, and the other three move a little and keep a tone.

```diff
-If even the text has less, the colour becomes that of the text.
+If even the text has less, the limit is 80 % of the contrast of the text, so that the colours do not disappear in a pale theme such as Solarized Light.
```

```diff
-| the text itself has only 3.8 to 1 | the colour of the text |
+| the text itself has only 3.8 to 1, the colour 3.1 | the colour, unchanged |
+| the text itself has only 3.8 to 1, the colour 2.7 | a colour between the two with at least 3.0 to 1 |
```

Proposed wording for the end of the rule `CodeBlock.ColoursReadable`:

```diff
-Hard to read means a contrast below 4.5 to 1.
+Hard to read means a contrast below 4.5 to 1. In a theme whose text has less than that, it means below 80 % of the contrast of the text.
```

### 5. MEDIUM: the shared code text has no places

`spec.md:34` shares "the way to the code text" of `codeButtons.js`. But `textOf` (`src/editor/codeButtons.js:25`) gives one string. It has lost the `>` of a quote and the indent of a list, and a regular expression has taken away the spaces in front of a fence that stands further to the right. From this string nobody can say where a part stands in the document.

**What goes wrong:** the block `··~~~js\n··a\n··~~~` (as in `CodeBlock.Copied`). The parser gives the text `··a`, `textOf` gives `a`. A mark at the first letter of `textOf` lands on the space.

**Repair:** one function gives the lines, each with its place. `textOf` joins them. So the button and the colours cannot differ.

```diff
-- `src/editor/codeButtons.js`: `languageOf` and the way to the code text are shared with the colours.
+- `src/editor/codeText.js` (new): `languageOf`, and the lines of a code block, each with its text and its place in the document, without the signs of a quote, the indent of a list and the spaces that belong to the fence. `src/editor/codeButtons.js` takes both from there; its text for "Copy" and "Run" stays the same.
```

An example for section 5:

```diff
-| the same code in a quote, in a list | the same colours; the `>` and the indent have none |
+| the same code in a quote, in a list, behind a fence with two spaces in front of it | the same colours on the same letters; the `>` and the indent have none |
```

### 6. MEDIUM: section 2 and 5 miss parts of the build and of the tests

- **Rule `Package.EditorUpToDate`** (`test/features/Package.feature:83`) says when the editor file and the diagram files are built again. The language files and the licence file belong there too. The rule and its examples are not in the table of section 5.
- **`scripts/editorBuild.ts`**: section 2 names only the call and the versions. Also needed:
  - `OUTPUTS` (line 14) gets the licence file and the scripts in `dist/code/`. Otherwise a missing script goes unnoticed, and the block stays plain.
  - `hashInputs` (line 109) gets `scripts/codeGrammars.ts`, `scripts/licences.ts` and the files of `scripts/licences/`. Otherwise `npm test` runs with an old build after a change there.
  - The build empties `dist/code/` first. Otherwise a language that was left out later stays in the folder, and `.vscodeignore` packs it.
- **`Package.steps.ts`**: the stand-in for esbuild (line 54) and the list of sources (line 69) need the new files.
- **`test/vitest.config.ts`**: the test that "loads every grammar of the package once" (`spec.md:186`) has no file name. As `support/*.test.ts` it would run in the project `meta` (line 37), which does not build the editor first. On a fresh copy `dist/code/` is missing there. It has to be a `.check.ts` and stand in the list in line 51. All 288 took 5 seconds in Node.
- **The ten left out languages**: no test says that they are absent. This is the point with a legal meaning.
- **`test/browser/editorPage.ts`**: a line that begins with `Graspmark:` fails a test (line 488). The example "the grammar cannot be loaded" needs a way to refuse a script and to expect this line. The route of the page serves `dist/code/` already, and the policy of the page allows scripts with its number.

```diff
-- `scripts/editorBuild.ts`: calls them, checks the versions of the new packages.
+- `scripts/editorBuild.ts`: calls them, checks the versions of the new packages, empties `dist/code/` before a build, and counts the new outputs and the new sources for "up to date".
```

```diff
-- Tests: `test/features/CodeBlock.feature`, `test/features/Package.feature` and their steps, `test/support/codeReader.test.ts`, `test/support/guessLanguage.test.ts`, `test/support/licences.test.ts`, `test/browser/editorPage.ts`.
+- Tests: `test/features/CodeBlock.feature`, `test/features/Package.feature`, `test/features/Privacy.feature` and their steps, `test/support/codeReader.test.ts`, `test/support/guessLanguage.test.ts`, `test/support/licences.test.ts`, `test/support/codeGrammars.check.ts` (loads every grammar) with `test/vitest.config.ts`, `test/browser/editorPage.ts`.
```

```diff
+| `Package.EditorUpToDate` | Changed: also the language files and the licence file | none | `Package.feature` |
```

New examples for `Package.EditorUpToDate`: "no language file", "no licence file", "a file in `scripts/licences/` changed", each with "yes". New example for `Package.OnlyNeededFiles`: "none of the ten left out languages is in `dist/code/`".

Proposed wording for `Package.EditorUpToDate`:

```diff
-makes the editor file and the diagram files only if one of them is missing,
+makes the editor file, the diagram files, the language files and the licence file only if one of them is missing,
```

### 7. MEDIUM: how a finished result reaches the view

`spec.md:89` says that no new colours are drawn while the mouse button is held. Three things are missing:

- **After the release.** A grammar arrives or a slice ends while the button is held. If the plugin only skips the drawing, the block stays plain until the next key or scroll. `codeButtons.js:268` draws again when the button was held before. The colours need the same.
- **The start of a drawing.** The reading goes on outside of an update of the editor. Only a transaction with an effect of its own makes the view draw. An update must not start another one.
- **The parser.** In a long document the syntax tree grows after the first drawing. The plugin has to look again when the tree changes, as the buttons do.

"The next free moment" should also have a name. `setTimeout`, as in `diagrams.js`, also runs when another tab covers the view. `requestAnimationFrame` does not.

```diff
-It draws no new colours while the mouse button is held, as the buttons do.
+A grammar that has arrived and a finished part of a reading reach the view as an effect in a transaction. It looks for blocks again after a change of the text, of the visible part and of the syntax tree. While the mouse button is held it only moves the old colours with the text, and it draws what has come in the meantime when the button is released. The reading goes on with `setTimeout`.
```

An example for `CodeBlock.Coloured`:

```diff
+| the grammar arrives while the mouse button is held, then the button is released | plain until then, colours after it |
+| two blocks of the same language that is not loaded yet | both get colours, and the script is loaded once |
```

### 8. MEDIUM: the privacy rule gets no example

Section 4 promises that a failure writes no document text to the console. The rule `Privacy.NoDocumentTextInLogs` has a table for this (`test/features/Privacy.feature:38`, "A part of the view that fails"). Section 5 does not add the new part to it. The engine throws errors of its own, so this can go wrong. The document in the steps also has no code block yet.

One more trap: "the console says which language failed" must mean the name of the grammar. The word behind the fence is document text.

```diff
+| `Privacy.NoDocumentTextInLogs` | Changed: two new examples, "reading the code of a block" and "loading a language" | none | `Privacy.feature` |
```

```diff
-the console says which language failed,
+the console names the grammar that failed, never the word behind the fence,
```

### 9. LOW: words that are missing in the plain list

- `puml` is drawn like `plantuml` (`src/editor/diagrams.js:12`), but `tm-grammars` does not know it. So the source of a `puml` block would go to the guess.
- `kql` is another name of `kusto`, and `lit` one of `ts-tags`. Both would be guessed, although their languages were left out on purpose. The spec says that such a block stays plain.

```diff
-Our own list has the ten languages above, so that such a block stays plain.
+Our own list has the ten languages above with their other names (`kql`, `lit`) and `puml`, so that such a block stays plain. It counts before the list of `tm-grammars`, which knows `mermaid` and `csv`.
```

### 10. LOW: front matter is not excluded

The parser does not know front matter. In `---\na: |\n  x\n~~~js\nlet a\n~~~\n---` it finds a code block (tried, `review1b/text.mjs`). `preview.js` and `codeButtons.js:196` leave this part out. The colours would paint it. One sentence in "Drawing" is enough: "It leaves out the front matter, as the buttons do."

### 11. LOW: licences

What `facts.md` and the index allow me to say: nothing in the list speaks against GPL 3 or later, apart from the ten that are left out.

- MIT, ISC, BSD, Apache 2.0 and LGPL 3 fit. The ten without a standard name in the index are MIT, BSD or Apache 2.0 by their text in `NOTICE` (I read the beginning of each).
- The five under GPL 3 (`ada`, `gnuplot`, `nginx`, `org`, `racket`) fit. Whether they say "or later" is not in the index. If not, the package as a whole can be passed on only under version 3. This changes nothing for the user today.
- MPL 2.0 (4 grammars) and GPL 3 ask that a reader can find the source. The spec does not say how. The index has the address of the source for each grammar, so one more line for each is enough.
- `llvm` is in the `NOTICE` of 1.34.5, with its full text. So `scripts/licences/` needs 11 files, not 12, and `facts.md` has 20 grammars without a text, not 21.
- `nim` embeds GLSL too. `facts.md` does not name it. The repair with the new GLSL covers it, if the build replaces by the scope name `source.glsl`, which is the same in both.

```diff
-from `scripts/licences/` for those that it lacks (abap, applescript, erb, hurl, llvm, logo, matlab, mipsasm, po, rel, toml, yaml). Each file there names its source.
+from `scripts/licences/` for those that it lacks (abap, applescript, erb, hurl, logo, matlab, mipsasm, po, rel, toml, yaml). Each file there names its source. For each grammar the file also names the address of its source from the index, because MPL 2.0 and GPL 3 ask for it.
```

This is a reading of the texts, not legal advice.

### 12. LOW: the one-time number can be read in a simpler way

`spec.md:56` takes the number and the address while the script of the page first runs. `src/editor/diagramFrame.js:99` reads the number at any later time with `document.querySelector('script[nonce]').nonce`, and the same element has the address in `src`. One way for both is simpler. It works as long as the new script elements are added behind the first one, for example at the end of the body.

```diff
-It takes the number and the address of the folder from its own script element while that script first runs, because later `document.currentScript` is empty.
+It takes the number and the address of the folder from the first script element of the page, as `diagramFrame.js` does for the number. New script elements go to the end of the body.
```

### 13. LOW: small contradictions, and what the user does not know

- The table in section 5 says "none" for the open questions of `CodeBlock.GherkinColoured`. The status line says that the colours are still open.
- **The guess comes seldom.** In the trial, 53 of 1075 blocks without a language got an answer (`facts.md:118`), so about 1 in 20. The brief says "megpróbálja kitalálni", and tells only how often an answer is wrong. The user will see that most blocks without a language stay plain, and can take it for a fault. Section 4 and the brief should name the number.

```diff
-- **A wrong guess** shows wrong colours.
+- **The guess comes seldom.** In the trial 53 of 1075 blocks without a language got an answer. At least 240 of them were drawings. The others stay plain.
+- **A wrong guess** shows wrong colours.
```

## What holds

- **The loading** fits the policy of the page (`src/pageHtml.ts:33`): a script with the number may run, and the folder `dist` is already open to the page (`src/markdownEditor.ts`, `localResourceRoots`).
- **The secret scan of `vsce`** finds nothing in the 399 language files of `@shikijs/langs` and in `NOTICE`. A false alarm there would have stopped `npm run package`.
- **None of the ten left out languages** is embedded in another one by the index. So the stop in the build does not hit at the start.
- **The three step colours** have at least 4.5 to 1 in the themes that I calculated: Tomorrow Night Blue, Dark Modern, Solarized Light, and white with dark text.
- **Existing tests with code blocks:** I found none that would lose its place because a word is now cut into parts.

## Not checked

- The scripts built from `tm-grammars` and their loading in the page of VS Code (known, first in Phase 3). I read the policy, but loaded no script in a page.
- The engine in Chromium. All times are from Node.
- The eight markup languages other than `markdown` without their embedded grammars (finding 3).
- Whether the marks disturb the input of accents or of Chinese and Japanese signs, and the colour of selected letters in a theme with high contrast. Both belong into the manual check.
- The guessing rules beyond the numbers in `facts.md`, and the trial grammar of Gherkin beyond reading it.
- The full licence texts, and whether the original projects have `NOTICE` files of their own (Apache 2.0).
- `npm test`, `npm run package` and VS Code were not run.

## Notes of the main session (2026-12-29)

- Findings 1, 2 and 3 were repeated with the scripts of the review: all three hold.
- The places in the code of findings 4 to 8 were checked: they hold. No finding is rejected.
- All proposed changes stand in `spec.md`, for finding 4 with proposal (b). They wait for the approval of the user.

# Spec review of section 6: pause of a question file

Reviewed on 2026-12-29: section 6 "Pause of a question file" of `spec.md`, before any code. "Tried" means: run in a scratch folder, with the real scripts, with a changed copy of `question-file.sh`, or with the real host code and the stand-in for VS Code from `test/support/`. All else is read.

## Summary and verdict

**Needs changes.** The idea works: the script can tell a pause from the other cases with what it remembers today, and the two labels are easy to find. But as written, a pause gets lost without a message in three cases that are normal right after "Send" (findings 14, 15 and 16). In each of them the view says "Paused, Claude waits" while Claude works on. All three have a small fix. They do not change the idea.

| No. | Severity | Finding | The user sees a difference |
| --- | --- | --- | --- |
| 14 | HIGH | The box is emptied while the save of "Send" still runs: nothing is saved afterwards | when it saves |
| 15 | HIGH | The box is emptied before Claude reads the answers: `take` accepts them, and `watch` never says `paused` | no |
| 16 | HIGH | Claude's own `take` counts as "newer text of another program": the pause is not saved, and no bar says so | when it saves, rule wording |
| 17 | MEDIUM | A deleted line causes no save, and the view cannot know what the file holds | when it saves, rule wording |
| 18 | MEDIUM | The message about a refused save has no place in the states of the bar | bar, rule wording |
| 19 | MEDIUM | A file that is empty for a moment counts as a pause | no |
| 20 | MEDIUM | The label contradicts `Send.SignHidden`, and its form is not exact | label |
| 21 | MEDIUM | Section 2 lacks most files of section 6 | no |
| 22 | LOW | After a deletion, Ctrl+Z brings the box back ticked | text of the skill |
| 23 | LOW | Small gaps: plain text view, other unsaved changes, older rules | rule wording |

## Findings

### 14. HIGH: the box is emptied while the save of "Send" runs

The spec saves "if the file holds the ticked box and the user empties it". While the save of "Send" runs, the file does not hold the ticked box yet. A moment later it does.

- Input: "Send", the 5 seconds pass, VS Code starts to save, the user types a letter.
- Today `src/editor/sendBar.js:172` empties the box in the document. The rule `Send.ChangeAfterSending` has this case (`test/features/Send.feature:556`), but looks only at the document.
- Tried: when the box was emptied, the file had the empty box, so the condition of the spec is false. After the save the document has the empty box and the file has the ticked one. No later change empties the box again, so nothing is ever saved. `watch` says `answered`.

The question has to be asked after the running save, and the file itself has to answer it.

```diff
-**The save.** If the file holds the ticked box and the user empties it, by a click or by a change of the text, Graspmark saves the file at once, as "Save" does. Only the change that empties the box causes a save, not each letter after it.
+**The save.** If the user empties the ticked box in the formatted view or deletes its line, by a click or by a change of the text, the host waits until this change is in the document and no save runs any more. Then it reads the file. If the box in the file is ticked and the one in the document is not, it saves the document. Only the change that empties the box causes this, not each letter after it.
```

New example for `Send.PauseSaved`:

```diff
+| "Send" is pressed, and a letter is typed while the save runs | in the end the file holds the empty box |
```

### 15. HIGH: the box is emptied before Claude reads the answers

Between `answered` and `take` Claude needs some seconds. This is when a user notices a mistake. `watch` has ended, and `take` does not look at the done box (`question-file.sh:170`, `question-file.ps1:197`).

- Tried with both scripts: `written`, box ticked, `watch` says `answered`, box emptied, `take`. `take` ends with 0, prints the answers and writes "ANSWERED" into the first line. The next `watch` goes on for ever, because the text of the last `take` had no ticked box. So `paused` never comes.
- Only the sentence "A tick counts only when the done box is ticked in the saved file" of `SKILL.md` can stop Claude then.

Proposal: `take` looks at the box too. Tried in the copy of the bash script: `take` says `paused`, the file stays the same, `watch` waits, and after the next tick it says `answered`.

```diff
 **The script.** `watch` gets a third result, `paused: <file>`: [...]
+`take` looks at the done box too. If it is empty or its line is gone, `take` says `paused: <file>`, remembers the text, does not change the file, prints no answers and ends with code 4. So a pause between `answered` and `take` counts as well.
```

```diff
-**The skill.** `SKILL.md` gets the two labels in its template, and says what `paused` means: [...]
+**The skill.** `SKILL.md` gets the two labels in its template, and says what `paused` means, from `watch` and from `take`: [...]
```

New example for `QuestionFile.PauseNoticed`. The rule text says "after Claude has read the answers", so it needs a small change too:

```diff
-If the user empties or deletes the done box after Claude has read the answers, the script tells Claude so.
+If the user empties or deletes the done box after sending, the script tells Claude so, also when Claude has not read the answers yet.
+| sent, then the box is emptied before the answers are read | reading says `paused`, prints no answers, and the file is unchanged |
```

### 16. HIGH: Claude's own `take` counts as newer text of another program

After each "Send" Claude runs `take`, which writes the first line. For Graspmark this is a change by another program. The spec wants no save then, "and the bar says so as today".

- "As Save does" means `saveDocument` in `src/sending.ts:46`: if `hasNewText()` is true, it does not save.
- Tried: `take` writes, the box is emptied 0, 100 or 400 ms later, then "Save". VS Code loaded the file after half a second in this trial. In all three runs the file kept the ticked box and the document had the empty one. After 1000 ms it worked.
- The bar does not say so today. "The file has changed. Not sent." needs a ticked box that was not saved (`src/editor/sendBar.js:203`). With an empty box there is no bar: `test/features/Send.feature:600`. Only the "Merge" message appears.

"Send" must not save text that the user has not read. A pause sends nothing, so this reason does not hold here. A plain save, as with Ctrl+S, joins the new text first (`File.SaveKeepsNewerText`). Tried with the same input: the file has "ANSWERED" and the empty box. If the other program has written new questions, their box is empty, so finding 14 already gives "no save".

```diff
-- If the file has newer text of another program, nothing is saved, and the bar says so as today.
+- It is a plain save, as with Ctrl+S. If the file has newer text, for example the first line that Claude has just changed, Graspmark joins it with the document before the save. If the box in the file is empty, for example because new questions stand there, there is nothing to pause, and nothing is saved.
+- If Graspmark cannot join the text by itself, nothing is saved, and the bar offers "Merge" as today.
```

```diff
-| sent, then new questions from another program, then emptied | no save |
+| sent, then new questions with an empty box from another program, and the user empties the box before the view shows them | no save |
+| sent, then Claude changes the first line, and the user empties the box at the same moment | the file holds the new first line and the empty box |
```

### 17. MEDIUM: a deleted line, and who decides

- **The line is deleted.** The backlog entry and the script part say "empties or deletes". The save part says only "empties". If the user selects the line and presses Delete, `changedByUser` sees no box any more (`src/editor/sendBar.js:172`), and the file keeps the ticked box. Then `paused` for a deleted line comes only after Ctrl+S.
- **The view does not know the file.** It knows `saved`, which is true only while the document has no unsaved change (`src/openDocument.ts:43`, `src/saveState.ts:63`). Input: sent, another editor changes a word without saving, then the box is emptied. The file holds the ticked box, but `saved` is false. A message "save" that the view posts behind the edit has a second problem: if the edit is out of date, because `take` has just written, the host saves without it, and the emptied box comes later.

So the host has to decide, after the edit is in the document. The change in finding 14 says this. The rule needs the deletion:

```diff
-**Rule: Send.PauseSaved.** If the user empties the done box after sending, or changes the text so that Graspmark empties it, Graspmark saves the file at once.
+**Rule: Send.PauseSaved.** If the user empties the done box in the formatted view after sending, deletes its line, or changes the text so that Graspmark empties the box, Graspmark saves the file at once.
+| sent, then the line of the done box is deleted | the file has no done box |
```

### 18. MEDIUM: the message about a refused save has no place

- `SaveState` forgets a refusal as soon as the box is empty (`src/saveState.ts:64`). Tried: after a refused save with an empty box, the view gets no reason. So the host needs a new reason, for example `pauseUnsaved`, in `UnsavedReason` of `src/messages.ts`.
- Without a done box the bar shows nothing (`src/editor/sendBar.js:278`). After a deleted line the message must appear all the same.
- After a typed letter the bar already says "Changed after sending" with "Send". The bar has one button. The spec does not say which text wins, and when the new one goes away.
- The rule `Send.BarShown` (`test/features/Send.feature:74`) lists when the bar appears. A pause is not in the list.
- The rule `Send.UnsavedExplained` has "The done box is emptied after a refused save", with no bar. This stays right, because there the file never had the ticked box. A test should keep both cases apart.

```diff
-- If the save fails or is refused, the bar says "Not saved, so Claude does not know that you paused." and has the button "Save".
+- If the save fails or is refused, the bar says "Not saved, so Claude does not know that you paused." and has the button "Save". It says so also if the line of the box is gone, and instead of "Changed after sending". Graspmark does not try again by itself. The message goes away when a save works, when the user ticks the box again, or when the box in the file is no longer ticked. After a save that worked, the bar is as today: "Changed after sending" with "Send" after a changed text, and no bar after a click on the box.
```

Proposal for the wording of `Send.BarShown`, for the user to decide:

```diff
-The bar below the text appears only during the sending, if the user has to do something so that the answers are sent, for example save them, or if the file has newer text that Graspmark cannot join by itself.
+The bar below the text appears only during the sending, if the user has to do something so that the answers are sent, for example save them, if a pause could not be saved, or if the file has newer text that Graspmark cannot join by itself.
```

### 19. MEDIUM: a file that is empty for a moment counts as a pause

A program can empty a file first and write it a moment later. `QuestionFile.OnlyNewAnswers` has an example for this, and `take` writes in this way itself. Today this does no harm, because `watch` waits only for a ticked box. With `paused`, "its line is gone" is also true for an empty or half-written file.

- Tried in the copy of the script as the spec says: answers read, the file is empty for 1.5 seconds and then as before. `watch` says `paused`. The next `watch` says `answered`, although nothing has changed. Claude stops and starts for nothing.
- With a second look one second later, `watch` goes on, and the real pauses still come. Also tried.

```diff
-now the box is empty or its line is gone. The script then remembers the new text,
+now the box is empty or its line is gone, and one second later the file is still the same. The second look is needed because a program can empty the file for a moment while it writes. The script then remembers the new text, before it says `paused`,
```

```diff
+| answers read, then the file is empty for a moment and comes back as it was | the script goes on waiting |
+| after `paused`, an answer is ticked and saved, but not the done box | the script goes on waiting |
```

### 20. MEDIUM: the label contradicts a rule, and its form is not exact

- "While the cursor is in the line, the whole line is shown, as for other hidden signs." The other signs inside a line do not work like this. They show while the cursor touches them (`View.feature:206`), and `Send.SignHidden` (`Send.feature:206`) says: "The sign of the done box is shown only while the cursor is in it." If the whole line is shown, this rule breaks.
- The form is not exact. What about `**A**/**B**`, `__A__ / __B__`, three labels, or text of the user before the sign? "A line with one label looks as today" does not answer this. Without an exact form, the view could hide words that the user has typed.

```diff
-- The formatted view shows the first one while the box is empty, and the second one while it is ticked. It hides the other one and the ` / `. While the cursor is in the line, the whole line is shown, as for other hidden signs.
+- The formatted view shows the first one while the box is empty, and the second one while it is ticked. It hides the other one and the ` / `. While the cursor or the selection touches the labels, both are shown, as for the signs of a bold word. The sign of the done box keeps its own rule (`Send.SignHidden`).
+- Two labels count only in this form: between the box and the sign stand exactly `**first** / **second**` and spaces, and no label holds a `*`. Any other text there is shown in full, so nothing that the user types is hidden.
```

```diff
-| the cursor is in this line | both labels |
+| the cursor is in one of the labels | both labels, but not the sign |
+| `**Paused** / **Go** my remark` | all of it |
```

### 21. MEDIUM: section 2 lacks most files of section 6

Section 2 names `SKILL.md` and the guide, but only for the colours. It names no file of the pause.

```diff
+- For the pause of a question file: `src/doneBox.ts` (the places of the labels), `src/editor/preview.js` (hides one), `src/openDocument.ts`, `src/sending.ts`, `src/fileSync.ts` (the save, after the running one), `src/saveState.ts`, `src/messages.ts`, `src/editor/sendBar.js` (the message).
+- `claude-plugin/skills/graspmark/SKILL.md` and both scripts `question-file.sh` and `question-file.ps1`.
+- Tests of the pause: `test/features/Send.feature`, `test/features/QuestionFile.feature` and their steps, `test/support/` with `doneBox.test.ts`, `sending.test.ts`, `sendOrder.test.ts`, `openDocument.test.ts`, `saveState.test.ts`, `questionScripts.test.ts`.
+- `docs/user-guide.md`: the example of the done box, "When you change something after sending", the table of the bar and the limits. `.doc/plans-issues.md`: closes "Taking back an answer after "Send"".
```

`sendOrder.test.ts` plays sending in random orders and counts the saves. It is the best place for findings 14, 16 and 17. Its new check: when all is quiet and no save was refused, a box that the user has emptied is not ticked in the file. After a change of the scripts `npm run test:skill` has to run, because `npm test` leaves these tests out.

### 22. LOW: after a deletion, Ctrl+Z brings the box back ticked

If the whole line is deleted at once, the deletion is one undo step, and the deleted line had the tick. So Ctrl+Z brings back a ticked box. The label then says "Done, go ahead", the bar says "Ticked, but not saved", and with "Save" Claude goes on. Read, not tried.

```diff
-If the line of the box is gone, say how it comes back (Ctrl+Z, or write the line again), and do not write into the file.
+If the line of the box is gone, say how it comes back: Ctrl+Z, or write the line again. After Ctrl+Z the box can be ticked. The user empties it to go on changing, or presses "Save" to send. Do not write into the file.
```

### 23. LOW: small gaps

- **Plain text view.** After a change there Graspmark does not empty the box (user guide). An emptied box there is saved only by the user. Say that the save holds for the formatted view.
- **The save takes everything.** It also saves changes that another editor has made and not saved, and it runs "format on save". So a space typed as the first letter at the end of a line can go away if VS Code trims spaces.
- **"So the user sees whether Claude waits or may go on"** is more than the label can say. It shows only the box. After a refused save Claude does not wait.
- **`QuestionFile.OnlyNewAnswers`** says that the script "waits until the done box is ticked". With `paused` this is no longer all.

```diff
 **Limits.**
+- In the plain text view the user empties the box and saves by hand.
+- The save also takes other unsaved changes of the document, and VS Code formats the file if the user has set this.
```

```diff
-So the user sees whether Claude waits or may go on.
+So the user sees whether the answers count as finished.
```

## What holds

- `paused` can be told from the other cases with the text that the scripts remember today. Tried in bash: emptied and deleted give `paused`, a second `watch` goes on, and the same text ticked again gives `answered`, because the script has remembered the text with the empty box.
- PowerShell can do the same: it has the same parts for the box, the body and the memory (read).
- The label needs no change of `findDoneBox`: the sign stays the same, and the scripts do not look at the label.
- A screen reader gets only the label that is shown, because the other one is not in the page. The tick itself is a real checkbox (read).
- "Send" pressed again soon is safe: the countdown takes 5 seconds, and "Send" waits for the handler of a running save.
- With two views of one document there is one host, so one place decides and saves once. This holds only with finding 17.
- Automatic saving does not conflict. The file only gets more saves than the one of the rule.
- An older skill ignores the pause, as the limits say. An older Graspmark shows both labels and saves the empty box only with Ctrl+S.
- Nothing goes beyond the request. The message in the bar is needed, or the view would say "Paused" without a reason to trust it.

## Not checked

- Real VS Code: how long a save takes, and how often a user hits the moments of findings 14 and 16.
- The PowerShell script with `paused`. Only its behaviour of today was tried.
- How CodeMirror draws a hidden label that itself holds the hidden signs of bold text.
- A view that is closed right after the box was emptied. The unsaved change stays in VS Code, which asks at closing (read). With "Don't save" the file keeps the ticked box.
- `take` reads the file, compares it and then writes. A save by the user in the short time between the last reading and the writing would be lost. This is so today. With more saves right after "Send" it can happen a little more often.

## Notes of the main session on section 6 (2026-12-29)

- The places in the code of findings 14 to 20 were checked: they hold. Finding 15 was repeated with today's bash script: `take` gives the answers although the box is empty, and `watch` goes on. No finding is rejected.
- Section 6 is now section 7 in `spec.md`, because the number was there twice.
- All proposed changes stand in `spec.md`, with a wording for `QuestionFile.OnlyNewAnswers` added. The user approved them on 2026-12-29 (round 9).
