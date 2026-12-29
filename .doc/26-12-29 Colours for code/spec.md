# Specification: colours for code

Status: the part about colours is approved by the user (2026-12-29, round 7), with the results of the spec review (`spec-review.md`). Section 7, the pause of a question file, was added after that and approved in round 8. Its spec review (findings 14 to 23, where it is still called section 6) changed it again, and the user approved these changes too (round 9). Issue: `001 colours for code.md`, facts and measurements: `facts.md`, design options and critics: `roast.md`.

## 1. Context & Goal

A fenced code block in the formatted view shows its code in colours. Decided by the user on 2026-12-29:

- Shiki reads the code. It is a library with the kind of grammars that VS Code uses. A grammar is a file with the patterns of one language.
- All languages of its collection, except those without a permission to pass them on.
- If the language is missing or unknown, careful rules of our own guess it.
- The inside of `markdown` blocks gets colours too.
- Gherkin gets a grammar of our own, with a strong colour for each kind of step.
- The licence texts of all bundled libraries of the editor go into the package, also those of CodeMirror and Lezer.

Decided by Claude, told to the user:

- The colours are those of the terminal in the theme. A colour that is hard to read is moved towards the colour of the text.
- The colours stay while the cursor is in the block. Inline code stays plain.
- A guess gives colours only. "Run" still needs the language in the file.
- `text`, `plaintext`, `txt`, `plantuml`, `mermaid` and `csv` stay plain, without a guess.

Added by the user on 2026-12-29:

- Commit messages and pull request texts get colours too, because the user reads many of them. Texts in quotation marks and in brackets are coloured, not only code between backticks.
- The user likes both styles for the keywords of our own grammars, coloured words and a coloured background, and wants to choose. So there is a setting.

Not part of this: colours as in the text editor of VS Code, a setting for single colours, indented code blocks without fences, other colours in the formatted view (backlog), Gherkin keywords in other languages than English.

## 2. Affected Files

- `src/editor/codeColours.js` (new): the extension of the editor. It finds the visible blocks, asks for their parts and draws them.
- `src/editor/codeReader.js` (new): reads a text with a grammar, line by line, and remembers the state at the end of each line. Knows no editor.
- `src/editor/codeText.js` (new): the language of a code block, and its lines, each with its text and its place in the document, without the signs of a quote, the indent of a list and the spaces that belong to the fence. `src/editor/codeButtons.js` takes both from there. Its text for "Copy" and "Run" stays the same.
- `src/editor/codeRoles.js` (new): the table from the names of the grammars to our roles. Pure.
- `src/editor/codeLanguages.js` (new): which word means which grammar, which words stay plain, and the loading of the scripts.
- `src/editor/guessLanguage.js` (new): the careful rules. Pure.
- `src/editor/readableColours.js` (new): makes the colours of the theme readable.
- `src/editor/grammars/gherkin.js` (new), `src/editor/grammars/messages.js` (new; `git-commit` and `pull-request`), `src/editor/grammars/glsl.json` (new), each with its licence file (`gherkin.LICENSE.txt`, `messages.LICENSE.txt`, `glsl.LICENSE.txt`). `src/editor/grammars/package.json` (new) says that the folder holds ES modules.
- `src/editor/editor.js`, `src/editor/styles.css`: add them.
- `src/editor/diagrams.js`: shares its check for a dark theme (`isDark`) with the colours.
- `scripts/codeGrammars.ts` (new): writes one script for each grammar and the list of the languages. `scripts/licences.ts` (new) with `scripts/licences/` (new, the permissions that `tm-grammars` lacks): writes the licence file.
- `package.json`, `src/keywordStyle.ts` (new), `src/markdownEditor.ts`, `src/editor/editor.js`: the setting `graspmark.view.keywordStyle` and its way to the view, as for `graspmark.view.toolbar`.
- `scripts/editorBuild.ts`: calls them, checks the versions of the new packages, empties `dist/code/` before a build, and counts the new outputs and the new sources for "up to date".
- `package.json`, `package-lock.json`, `.vscodeignore`.
- Tests: `test/features/CodeBlock.feature`, `test/features/Package.feature`, `test/features/Privacy.feature` and their steps, `test/support/codeReader.test.ts`, `test/support/guessLanguage.test.ts`, `test/support/licences.test.ts`, `test/support/codeGrammars.check.ts` (loads every grammar) with `test/vitest.config.ts`, `test/browser/editorPage.ts`.
- `claude-plugin/skills/graspmark/SKILL.md`: Claude writes a commit message into a block with the language `git-commit`, and the text of a pull request into one with `pull-request`.
- `docs/user-guide.md`, `README.md`, `NOTES.md`, `.doc/rules-overview.md` (generated), `.doc/plans-issues.md` (closes "Colours for code in fenced code blocks" and "The package lacks the licence notices of the bundled libraries").
- For the pause of a question file (section 7):
  - `src/doneBox.ts` (the places of the labels), `src/editor/preview.js` (hides one).
  - `src/documentSync.ts`: says whether a change of the document came from a view. Only such a change can start a pause.
  - `src/openDocument.ts`, `src/sending.ts`, `src/fileSync.ts` (the save, after the running one), `src/saveState.ts`, `src/messages.ts`, `src/editor/sendBar.js` (the message).
  - `claude-plugin/skills/graspmark/SKILL.md`, and both scripts `question-file.sh` and `question-file.ps1`.
  - `test/features/Send.feature`, `test/features/QuestionFile.feature` and their steps, and in `test/support/`: `doneBox.test.ts`, `sending.test.ts`, `sendOrder.test.ts`, `openDocument.test.ts`, `saveState.test.ts`, `questionScripts.test.ts`.
  - `docs/user-guide.md`: the example of the done box, "When you change something after sending", the table of the bar and the limits. `.doc/plans-issues.md`: closes "Taking back an answer after "Send"".

New packages, versions pinned, used only by the build: `@shikijs/primitive` 4.8.2, `@shikijs/engine-javascript` 4.8.2, `@shikijs/vscode-textmate` 10.1.0, `tm-grammars` 1.34.5. All are MIT. The engine is plain JavaScript, so the safety rules of the page (CSP) stay as they are.

## 3. Architecture & Data Flow

**The files in the package.** The engine goes into `dist/editor.js` (about 130 KB more). Each grammar becomes a script of its own in `dist/code/`, together about 9.5 MB, or 1.5 MB in the packed `.vsix`. The grammars and their licence texts come from the same version of `tm-grammars`. The build also writes the list of the languages, their other names and the grammars they embed into `dist/editor.js`. A grammar that injects itself into others (`injectTo` in the index) is loaded only for a language that names it as embedded. For `markdown`, `asciidoc`, `org`, `rst`, `wikitext`, `typst`, `latex`, `mdx` and `mdc` the build leaves out the embedded grammars, because they would be up to 3 MB. A code block inside such a block stays plain. The build stops if another language needs more than 2.5 MB.

**Which languages.** All 288 of `tm-grammars` but these ten:

- No permission found: `dax`, `dream-maker`, `kusto`, `sparql`, `tcl`, `turtle`, `ts-tags`, `tsx-tags`.
- `v` is under GPL 2, which may not fit GPL 3.
- `verse` fails in the engine.

Three grammars are replaced: `glsl` by the one of `GeForceLegend/vscode-glsl` (MIT), also inside C++ and all others that embed it, and `gherkin` and `git-commit` by our own. `pull-request` is new. The new GLSL has the same scope name (`source.glsl`) as the old one, and the build replaces by this name. The build stops if a grammar embeds one that is left out.

**Loading.** The page loads a grammar when a visible block needs it, with the grammars it embeds, each once. It adds a `<script>` with the one-time number (nonce) of the page. It takes the number and the address of the folder from the first script element of the page, as `diagramFrame.js` does for the number. New script elements go to the end of the body. Until the grammar is there, the block is plain. If a script fails to load, the block stays plain, the console names the grammar that failed, never the word behind the fence, and the page does not try again.

**One engine object for each language,** with only its own grammar and those that it needs. In a shared object a grammar that is loaded later replaces others, and the remembered states then throw an error (tried). The scripts are still loaded once. The option `warnings: false` keeps the engine from writing a warning at every tenth object.

**Reading.** `codeReader` reads the text of a block line by line. For each line it remembers the text, the state of the grammar in front of it, the state behind it, and the parts. A line counts as read only if its text and the state in front of it are still the same. After a change it goes through the lines from the first one and reads only those that do not count as read. So a second change before the end of the first reading loses nothing (tried with 5000 lines). A change of the language starts anew. It reads from the start of the block to the end of its visible part, not further.

- It works for at most 10 ms at a time and then goes on with `setTimeout`, which also runs when another tab covers the view. Until then the old colours stay and move with the text. A result for a text that has changed since is thrown away.
- A line with more than 5000 signs, or one that takes longer than 100 ms, stays plain. The next line starts with the state from before it. A half-read state is never used. The limit of time works only between two parts of a line, not inside one pattern.
- The memory: the blocks of one document only, at most 200. The one that was not visible for the longest time goes first.

**Roles.** `codeRoles` goes from the most exact name of a part to the most general one and takes the first that it knows:

| Role | Terminal colour of the theme |
| --- | --- |
| keyword, deleted line | magenta, red |
| string, inserted line | green |
| number, property | cyan |
| function | blue |
| type, tag | yellow |
| comment | the quiet text colour (`--vscode-descriptionForeground`) |
| heading, bold, italic (in `markdown` blocks) | the text colour, bold or italic |
| code inside a text, link (in `markdown` blocks) | green, blue |
| sign of a list (in `markdown` blocks and messages) | the strong orange of `When` |
| other signs of Markdown, such as `**` | the quiet text colour |

Everything else has the colour of the text. Each part gets a class such as `cm-code-keyword`. Only the text of the code gets it, never the fences, the `>` of a quote or the indent of a list.

**Gherkin.** The own grammar knows more than the one of Shiki:

- `Feature`, `Rule`, `Background`, `Scenario`, `Scenario Outline`, `Examples` and their other English names: magenta and bold. The title behind them is bold.
- `Given` blue, `When` orange, `Then` green, all bold. These three are colours of our own, because the terminal colours of many themes are so pale that the steps look alike (user, 2026-12-29). Dark theme: `#4DA3FF`, `#FF9F1A`, `#3DDC6B`. Light theme: `#0B62C4`, `#A84B00`, `#117A32`. "Readable colours" below holds for them too. `And`, `But` and `*` take the colour of the step above. Without one, they are blue.
- Numbers and placeholders such as `<language>` are cyan, texts in quotation marks green, tags yellow, comments and the lines of a table quiet. The first row of a table is bold.
- A text between two `"""` is a string.

**Messages.** Two more grammars of our own share their inner patterns: `git-commit` (also `commit`, `gitcommit`) and `pull-request` (also `pr`). The grammar of Shiki for commit messages shows almost nothing of them, and the one for Markdown knows no quotation marks or brackets.

| Part | Colour |
| --- | --- |
| title: the first line with text of a commit message; in a pull request a heading, or a line that is all bold | the strong blue of `Given`, bold |
| label: the words in front of a colon at the start of a point (`Backlog:`), a whole line that ends with a colon, the type of a title (`fix(editor):`), bold words with a colon at the end (`**Bug class:**`) | the same blue, bold |
| sign of a list, tick box, arrow such as `->` | the strong orange of `When`, bold |
| code between backticks, text in quotation marks `"..."`, `'...'`, `„...”`, `“...”` | string |
| text in brackets `(...)`, `[...]`, `{...}`, `<...>`, with the brackets; code and quotation marks inside keep their own colour | keyword, not bold |
| file name, path, version, number with its unit (`2 MB`), `PR 19`, `#19`, `ABC-12`, the number of a commit (`7cbc58b`), option (`--slow`), name with dots (`File.TextKept`) | number |
| web address | function |
| `BREAKING CHANGE:` | deleted line, bold |
| in a commit message: a line that begins with `#`, a trailer such as `Reviewed-by: ...` | comment |

- A text in quotation marks or brackets can go on in the next line, because messages are often broken at 72 signs. If its end is missing, the colour ends with the paragraph or the point.
- A single `'` counts as a quotation mark only in front of a word and with an end in the same line, so that "don't" has no colour.
- A code block inside a pull request stays plain.
- Tried on the 201 commit messages of this repository: 17 ms for all of them.

A message in a `text` block or without a language stays plain, because nothing tells it from other texts. So Claude has to name the language, and the skill tells it to.

**Style of the keywords.** The setting `graspmark.view.keywordStyle` has two values and counts for all formatted views, at once and without a reload:

- `colour` (the default): the word has the colour.
- `background`: the colour is behind the word, and the word is dark in a dark theme and white in a light one. Their contrast is at least 4.5 to 1, too.

It counts for the words that begin a step in Gherkin, and for the labels in messages. All other parts, and all other languages, look the same with both values. An unknown value counts as the default. The page puts a class on the root of the view, so nothing is read again.

**The guess** runs when no language stands behind the fence, or a word that neither `tm-grammars` nor our own list knows. Our own list has the words that stay plain (section 1), `puml`, and the ten languages above with their other names (`kql`, `lit`). It counts first, because `tm-grammars` knows `mermaid` and `csv`. The rules look for signs that hardly any other language has, for example a line that begins with `Feature:` or `Scenario:` together with one that begins with `Given`. They know Bash, C#, diff, Gherkin, Java, JavaScript, JSON, PowerShell, Python, SQL, TypeScript, XML and YAML. If no rule fits, or the block is a drawing made of lines and arrows, it stays plain. Only the first 10,000 signs count.

**Readable colours.** `readableColours` takes the terminal colours of the theme, the colour of the text, and the background of a code block, laid over the background of the editor. A colour with a contrast of at least 4.5 to 1 stays exactly as it is. Another one is mixed with the colour of the text, just as much as needed to reach 4.5 to 1. If even the text has less, the limit is 80 % of the contrast of the text, so that the colours do not disappear in a pale theme such as Solarized Light. If the quiet text colour of the theme is the same as the colour of the text, as in Light Modern, Graspmark makes its own for the code: the colour of the text, mixed with the background down to the same limit (user, 2026-12-29). The rest of the view keeps the quiet colour of the theme. The result goes into CSS variables. An observer does it again when VS Code changes the theme: it watches the `style` of the root element, and `class` and `data-vscode-theme-id` of the body, so it also notices a change from one dark theme to another.

**Drawing.** `codeColours` is a view plugin with marks (`Decoration.mark`) for the visible lines. A grammar that has arrived and a finished part of a reading reach the view as an effect in a transaction of their own. The plugin looks for blocks again after a change of the text, of the visible part and of the syntax tree. It leaves out the front matter, as the buttons do. While the mouse button is held it only moves the old colours with the text, and it draws what has come in the meantime when the button is released. It never changes the document and sends no message to the host.

**Licences.** The build asks esbuild which packages are in `dist/editor.js`, and writes the name, version and licence text of each into `dist/editor.LICENSE.txt`. Behind them come the texts of the grammars: from the `NOTICE` of `tm-grammars`, and from `scripts/licences/` for those that it lacks (abap, applescript, erb, hurl, logo, matlab, mipsasm, po, rel, toml, yaml). Each file there names its source. For each grammar the licence file also names the address of its source from the index, because MPL 2.0 and GPL 3 ask for it. The build stops and names the package or grammar if a text is missing. So a new library cannot come in without its licence.

## 4. Edge Cases & Risks

- **A failure in the colours** must not harm the text: each step is caught, the block stays plain, and the console text holds no document text (`Privacy.NoDocumentTextInLogs`).
- **Order of events:** a grammar can arrive after the block was changed, removed or got another language. The result counts only for the same text and language. When the editor closes, waiting work is stopped and the observer is removed.
- **C++ is slow:** 0.4 seconds for the first block, up to 65 ms for one line. The first line of the first C++ block takes 150 to 320 ms, because the engine prepares its patterns then. So it is stopped by the limit of 100 ms and stays plain (accepted by the user, 2026-12-29). Seen later in Chromium: in a short block the second line, `int main() ...`, stays plain too, in 6 of 6 runs. The work in parts of 10 ms cannot split a line, so typing in a C++ block can jerk.
- **A block with many thousand lines:** its end gets colours only after all lines above it were read.
- **The guess comes seldom.** In the trial 53 of 1075 blocks without a language got an answer. At least 240 of them were drawings. The others stay plain.
- **A wrong guess** shows wrong colours. On the user's blocks 38 of 1099 answers were wrong. The rules were written with the same blocks, so on other files it can be more.
- **Bold letters** can be wider than others if the font has no fixed width.
- **Old colours for a moment:** after a change, a part can keep its old colour until the reading is done.
- **Theme without terminal colours:** VS Code gives its own defaults. If a variable is empty, the part has the colour of the text.
- **Size:** the `.vsix` grows from about 2 to about 3.5 MB, the installed folder by about 10 MB.
- **`.vsix` with several hundred files:** `Package.OnlyNeededFiles` names the folder `dist/code/` instead of each file, and compares it with the list of the languages.
- **Nine markup languages without their embedded grammars:** tried for `markdown` only. The test that loads every grammar covers the others.
- **Not tried yet:** the build of the scripts from `tm-grammars` (tried was `@shikijs/langs`, which is made from it), and the loading in the page of VS Code. Both come first in Phase 3.

## 5. Verification Strategy — Rules & Examples

Example Mapping: yes (user, 2026-12-29). Examples with (VS Code) carry `@slow`.

New words for the head of `CodeBlock.feature`:

- **Role:** what a part of the code is, for example a keyword, a text in quotation marks, a number or a comment. Each role has a colour. Graspmark takes it from the colours that the VS Code theme has for the terminal.
- **Plain:** the whole code has the colour of the normal text.
- **Gherkin:** the language of the files that describe rules with examples, as this one does. Its steps begin with `Given`, `When`, `Then`, `And` or `But`.
- **Contrast:** how much two colours differ in brightness, from 1 to 1 (not at all) to 21 to 1 (black and white). 4.5 to 1 is the usual limit for texts that are easy to read.
- **Grammar** (head of `Package.feature`): a file with the patterns by which Graspmark reads the code of one language.

| Rule ID | New / Changed | Open questions | Feature file |
| --- | --- | --- | --- |
| `CodeBlock.Coloured` | New | none | `CodeBlock.feature` |
| `CodeBlock.LanguageGuessed` | New | none | `CodeBlock.feature` |
| `CodeBlock.GherkinColoured` | New | none | `CodeBlock.feature` |
| `CodeBlock.MessageColoured` | New | none | `CodeBlock.feature` |
| `CodeBlock.KeywordStyle` | New | none | `CodeBlock.feature` |
| `CodeBlock.ColoursReadable` | New | none | `CodeBlock.feature` |
| `Package.LicencesIncluded` | New | none | `Package.feature` |
| `Package.OnlyNeededFiles` | Changed: the list gets `dist/editor.LICENSE.txt` and the files of `dist/code/` | none | `Package.feature` |
| `Package.EditorUpToDate` | Changed: also the grammars and the licence file | none | `Package.feature` |
| `Privacy.NoDocumentTextInLogs` | Two new examples | none | `Privacy.feature` |

**Rule: CodeBlock.Coloured.** If Graspmark knows the word behind the first fence as a language, it shows the code in colours by role, also while the user writes in it. Only the view has the colours, and the file stays the same.

| Input | Expected |
| --- | --- |
| `csharp`, `typescript`, `json`, `bash`, `powershell`, `python`, `kotlin`, `yaml`, `cmd`, `glsl`, each with a short code | the named part has the role in the example, such as `return` keyword, `"a"` string, `12` number |
| `CSharp`, `cs`, `C#` | the same colours as `csharp` |
| `diff` with a line `+a` and a line `-b` | inserted, deleted |
| the same code in a quote, in a list, behind a fence with two spaces in front of it | the same colours on the same letters; the `>` and the indent have none |
| the cursor is in the block | the colours stay, the fences are plain |
| `csharp`: the user types `"` in front of a word | the words up to the next `"` in this line become a string |
| `csharp`: the user types `/*` in the first line, and `*/` stands in the last line | all lines between become a comment |
| the language is changed from `json` to `text` | plain |
| a `json` block, and below it a `markdown` block with a heading, a bold word and a `json` block | heading and bold word are bold, the inner `json` block is plain |
| the same with the first `json` block at the end, and then the user types in the `markdown` block | the same colours |
| `text`, `plaintext`, `txt`, `csv`, `mermaid`, `puml`, `kusto`, `kql` | plain |
| inline code; a code block in the front matter | plain |
| a line with 5001 signs between two others | this line is plain, the others have colours |
| two blocks of one language that is not loaded yet | both get colours, and the script is loaded once |
| the grammar arrives while the mouse button is held | plain until the button is released, then colours |
| the grammar cannot be loaded | plain, and the text can be edited |
| the document after all this | the same bytes |
| a `csharp` block in the installed package (VS Code) | `return` has the keyword colour |

**Rule: CodeBlock.LanguageGuessed.** If no word stands behind the first fence, or one that Graspmark does not know, it guesses the language from the code. It does so only if the code has signs that hardly any other language has. Else the code stays plain. It never guesses behind a word that asks for plain text, such as `text`. A guessed script does not get the button "Run", because its writer did not say that it is a script.

| Input | Expected |
| --- | --- |
| a short code of each language that the guess knows, without a word behind the fence | the colours of this language |
| Gherkin behind the unknown word `feature` | the colours of Gherkin |
| a sentence, a list of file names, a drawing of lines and arrows, one word | plain |
| a JSON text with a missing bracket | plain |
| `text` with a C# code | plain |
| PowerShell without a word behind the fence | colours, but no "Run" |

**Rule: CodeBlock.GherkinColoured.** In Gherkin, the steps with `Given`, `When` and `Then` have three clearly different colours. `And` and `But` have the colour of the step above them. So the reader sees where the preparation, the action and the check begin.

| Input | Expected |
| --- | --- |
| `Given`, `And`, `When`, `And`, `Then`, `But`, one below the other | blue, blue, orange, orange, green, green |
| a new `Scenario` that begins with `And` | blue, the colour of `Given` |
| `Scenario: The copy ends` | the keyword is magenta, keyword and title are bold |
| `<language>`, `5`, `"Copy"`, `@slow`, `# note` | placeholder, number, string, tag, comment |
| a table with two rows | the first row is bold, the `\|` are quiet |
| a sentence with the word "given" in the middle | this word is plain |

**Rule: CodeBlock.MessageColoured.** A code block with the language `git-commit` holds a commit message, the text that describes a change in Git. One with the language `pull-request` holds the text with which somebody proposes changes on GitHub. In both, the title, the labels, the signs of the lists, file names, numbers, and the texts in quotation marks or brackets have colours, so that the reader finds the parts of a long message quickly.

| Input | Expected |
| --- | --- |
| a title, an empty line, `- Backlog: remove "Save" from src/a.ts, see PR 19` | the title and `Backlog:` are blue and bold, `-` is orange, `"Save"` is a string, `src/a.ts` and `PR 19` have the colour of a number |
| an empty line in front of the title | the title is still blue |
| the title `fix(editor): keep the text` | `fix(editor):` is a label |
| a line `Repairs from the reviews:` | a label |
| `(see "Save" and [a])` | the brackets and their text have the colour of a bracket, `"Save"` is a string |
| `"Joined, press Undo to` and `go back"` in the next line of the same point | both parts are a string |
| `(` without an end, then an empty line and more text | the colour ends in front of the empty line |
| `the user's text, don't ask` | plain |
| `git-commit`: a line `# On branch main`, a line `Reviewed-by: A` | quiet |
| `pull-request`: `## What changed`, `**Bug class:** none`, `- [x] done` | title, label, orange box |
| `commit`, `gitcommit`, `pr` | the same colours as their long names |
| the same message in a `text` block | plain |

**Rule: CodeBlock.KeywordStyle.** The setting `graspmark.view.keywordStyle` says how the most important words of Gherkin and of messages stand out: the word itself has the colour, or the background behind it. These words are the first word of a step, such as `Given`, and the labels of a message, such as `Backlog:`. A change of the setting shows at once in all open formatted views.

| Input | Expected |
| --- | --- |
| no setting | `Given` and `Backlog:` have the colour in the letters |
| `background` | `Given` and `Backlog:` have the colour behind them, and the letters have a contrast of at least 4.5 to 1 with it |
| `background` in a light theme | the same, with white letters |
| `background`, `return` in C# | the same as without the setting |
| an unknown value | as without the setting |
| two views are open, the setting changes (VS Code) | both show the new style, without a reload |

**Rule: CodeBlock.ColoursReadable.** Each colour of the code has a contrast of at least 4.5 to 1 with the background of the code block, so that it is easy to read. If a colour has less, Graspmark moves it towards the colour of the normal text, only as far as needed. If the normal text of the theme has less than 4.5 to 1 itself, 80 % of the contrast of that text is enough. If the theme has the same colour for quiet text and for normal text, Graspmark makes the comments paler, but never below this limit.

| Input | Expected |
| --- | --- |
| white text on `#002451`, magenta `#EBBBFF` | `#EBBBFF`, unchanged |
| a dark blue on a dark background | a lighter blue with a contrast of at least 4.5 to 1 |
| a light yellow on a white background | a darker yellow with at least 4.5 to 1 |
| the text itself has only 3.8 to 1, the colour 3.1 | the colour, unchanged |
| the text itself has only 3.8 to 1, the colour 2.7 | a colour between the two with at least 3.0 to 1 |
| a code background that is half transparent | the contrast counts against the mixed colour |
| quiet text and normal text are both `#3B3B3B`, the background is `#F8F8F8` | a comment is paler than the text, with at least 4.5 to 1 |
| quiet text `#9D9D9D`, normal text `#CCCCCC`, background `#1E1E1E` | a comment is `#9D9D9D`, unchanged |
| the theme changes from one dark theme to another | the new colours, without a reload |

**Rule: Package.LicencesIncluded.** The package holds the full licence text of each library and of each grammar in it. If one is missing, `npm run package` builds no package, and the error names the library or the grammar. So nobody gets a part of Graspmark without the terms of its author.

| Input | Expected |
| --- | --- |
| the built package (VS Code) | the licence file names CodeMirror, Lezer, Shiki and every grammar in the package, each with its text |
| a library without a licence file | an error with its name |
| a grammar without a licence text | an error with its name |

**New examples for rules that exist:**

- `Package.OnlyNeededFiles`: none of the ten left out languages is in `dist/code/`.
- `Package.EditorUpToDate`: "no grammar", "no licence file", "a file in `scripts/licences/` changed", each with "yes". In its text, "the editor file and the diagram files" becomes "the editor file, the diagram files, the grammars and the licence file".
- `Privacy.NoDocumentTextInLogs`: "reading the code of a block" and "loading a grammar" fail.

**Tests without a rule:** `codeReader.test.ts`: reading after a change gives the same result as a full reading, for changes at the start, in the middle and at the end, for added and removed lines, for a second change above while the first reading is not finished, and for a change above when only the visible part was read; a change that does not reach further reads one line only; a line over the limit of time leaves the state as it was. `guessLanguage.test.ts`: the pairs of languages that were mixed up in the trial (Java and C#, YAML and plain lists). `codeGrammars.check.ts` loads every grammar of the package once and reads three lines with it (about 5 seconds), so a language that fails is noticed at the next update.

**Not automated:** the share of right guesses on the user's files. They are private and stay out of the repository.

**Bug class:** not a bug.

**Guided manual check:** yes, with the user, about 5 minutes, in the test copy of VS Code: a generated document with ten languages, a commit message, one long block and blocks without a language. The user scrolls, writes into a block and changes the theme twice, once to one with high contrast. The user also types accented letters and selects code. It answers whether the colours are pleasant and readable, and whether they follow the writing without a visible delay.

## 6. Diagrams

```plantuml
@startuml
!include ../style.puml
actor User
participant "Formatted view" as View
participant "Colours" as Colours
participant "Language files\ndist/code/" as Files
User -> View : opens or changes a code block
View -> Colours : visible blocks
alt the language is known
  Colours -> Colours : takes the word behind the fence
else missing or unknown
  Colours -> Colours : guesses with careful rules
end
alt no language found
  Colours -> View : plain
else
  opt first block of this language
    View -> User : plain for a moment
    Colours -> Files : loads the script
    Files -> Colours : grammar
  end
  Colours -> Colours : reads from the first changed line,\nat most 10 ms at a time
  Colours -> View : roles of the parts
  View -> User : colours of the theme
end
@enduml
```

```plantuml
@startuml
!include ../style.puml
rectangle "Terminal colours\nof the theme" as Theme
rectangle "Contrast with the\nbackground of the code" as Contrast
rectangle "Colour stays\nas it is" as Same
rectangle "Colour moves towards\nthe colour of the text" as Moved
rectangle "Code in the view" as Code
Theme --> Contrast
Contrast --> Same : 4.5 to 1 or more
Contrast --> Moved : less
Same --> Code
Moved --> Code
@enduml
```

## 7. Pause of a question file (added on 2026-12-29)

**Goal.** After "Send" the user sometimes wants to change an answer. The user empties the done box, and Claude shall stop until the next "Send". The label of the box says which of the two holds. The user wants this in the same PR as the colours.

**Today.** The label is always the same text. If the user types after sending, Graspmark empties the box, but does not save. The file on the disk keeps the ticked box until the user saves. The script `watch` reports only a ticked box, so Claude does not notice a pause at all.

```plantuml
@startuml
hide empty description
state "Box empty\nlabel: paused" as empty
state "Box ticked and saved\nlabel: sent" as sent
[*] --> empty : Claude writes the questions
empty --> sent : Send\n""watch"" says ""answered"", Claude works
sent --> empty : the user empties the box or types\nGraspmark saves, ""watch"" says ""paused"", Claude stops
@enduml
```

**The label.** The line of the done box can hold two labels, both in bold, with ` / ` between them:

`- [ ] **Paused, Claude waits** / **Done, sent** <!-- graspmark:send -->`

- The formatted view shows the first one while the box is empty, and the second one while it is ticked. It hides the other one and the ` / `. While the cursor or the selection touches the labels, both are shown, as for the signs of a bold word. The sign of the done box keeps its own rule (`Send.SignHidden`).
- Two labels count only in this form: between the box and the sign stand exactly `**first** / **second**` and spaces, and no label holds a `*`. Any other text there is shown in full, so nothing that the user types is hidden.
- The words stand in the file, so Claude writes them in the language of the user: "Paused, Claude waits" and "Done, sent" for a user who writes English, "Szünetel, Claude vár" and "Kész, elküldve" for one who writes Hungarian. `SKILL.md` has the English ones in its template and says that both have to be translated. Graspmark's own texts, such as the button "Send" and the bar, stay English. The file does not change when the box is ticked, apart from the tick. In any other editor both labels are readable.
- A line with one label looks as today. So old question files keep working, and the sign stays the same.
- `src/doneBox.ts` finds the places of the two labels, `src/editor/preview.js` hides one.

**The save.** If the user empties the ticked box in the formatted view or deletes its line, by a click or by a change of the text, the host waits until this change is in the document and no save runs any more. Then it reads the file. If the box in the file is ticked and the one in the document is not, it saves the document. Only the change that empties the box causes this, not each letter after it. The host decides, because the view does not know what the file holds.

- It is a plain save, as with Ctrl+S. If the file has newer text, for example the first line that Claude has just changed, Graspmark joins it with the document before the save. If the box in the file is empty, for example because new questions stand there or because a ticked box was never saved, there is nothing to pause, and nothing is saved.
- If Graspmark cannot join the text by itself, nothing is saved, and the bar offers "Merge" as today.
- If the save fails or is refused, the bar says "Not saved, so Claude does not know that you paused." and has the button "Save". It says so also if the line of the box is gone, and instead of "Changed after sending". Graspmark does not try again by itself. The message goes away when a save works, when the user ticks the box again, or when the box in the file is no longer ticked. After a save that worked, the bar is as today: "Changed after sending" with "Send" after a changed text, and no bar after a click on the box.

**The script.** `watch` gets a third result, `paused: <file>`: the text of the last `take` had a ticked done box, and now the box is empty or its line is gone, and one second later the file is still the same. The second look is needed because a program can empty the file for a moment while it writes. The script then remembers the new text, before it says `paused`, so that the next `watch` waits for the next "Send", also if the user ticks the box again without another change. Both scripts do this (`question-file.sh`, `question-file.ps1`).

`take` looks at the done box too. If it is empty or its line is gone, `take` says `paused: <file>`, remembers the text, does not change the file, prints no answers and ends with code 4. So a pause between `answered` and `take` counts as well.

**The skill.** `SKILL.md` gets the two labels in its template, and says what `paused` means, from `watch` and from `take`: finish the running command, start nothing new, say in the chat that you wait, and start `watch` again. If the line of the box is gone, say how it comes back: Ctrl+Z, or write the line again. After Ctrl+Z the box can be ticked. The user empties it to go on changing, or presses "Save" to send. Do not write into the file.

**Limits.**

- Claude notices a pause only between two steps, or when the message of the script arrives. What it did before that stays done.
- If the user deletes the line of the box, the button "Send" goes with it.
- In the plain text view the user empties the box and saves by hand.
- The save also takes other unsaved changes of the document, and VS Code formats the file if the user has set this.
- The first line of the file says "answered, in progress" also during a pause, because Claude does not write into the file while the user may be typing.
- Without the new skill nobody notices the pause, but the box and the label are still right.

**Rules (Example Mapping).**

| Rule ID | New / Changed | Open questions | Feature file |
| --- | --- | --- | --- |
| `Send.LabelShown` | New | none | `Send.feature` |
| `Send.PauseSaved` | New | none | `Send.feature` |
| `Send.BarShown` | Changed: also for a pause that could not be saved | none | `Send.feature` |
| `QuestionFile.PauseNoticed` | New | none | `QuestionFile.feature` |
| `QuestionFile.OnlyNewAnswers` | Changed: a pause also ends the waiting | none | `QuestionFile.feature` |

**Rule: Send.LabelShown.** If the line of the done box has two labels, the view shows the first one while the box is empty, and the second one while it is ticked. So the user sees whether the answers count as finished.

| Input | Expected |
| --- | --- |
| `**Paused** / **Go**`, the box is empty | "Paused" |
| the same, the box is ticked | "Go" |
| the cursor is in one of the labels | both labels, but not the sign |
| `**Paused** / **Go** my remark` | all of it |
| `**Go**` | "Go", empty and ticked |
| `**A** / **B**` in a task without the sign of the done box | both |
| the document after all this | the same bytes apart from the tick |

**Rule: Send.PauseSaved.** If the user empties the done box in the formatted view after sending, deletes its line, or changes the text so that Graspmark empties the box, Graspmark saves the file at once. So Claude can notice that the user is not finished. If the file cannot be saved, the bar says so.

| Input | Expected |
| --- | --- |
| sent, then a click on the done box | the file holds the empty box |
| sent, then two letters are typed | one save, with the empty box |
| ticked by hand, not saved, then emptied | no save |
| sent, then emptied, and VS Code refuses the save | the bar says that Claude does not know about the pause, with the button "Save" |
| "Send" is pressed, and a letter is typed while the save runs | in the end the file holds the empty box |
| sent, then the line of the done box is deleted | the file has no done box |
| the same, and VS Code refuses the save | the same message in the bar |
| sent, then new questions with an empty box from another program, and the user empties the box before the view shows them | no save |
| sent, then Claude changes the first line, and the user empties the box at the same moment | the file holds the new first line and the empty box |

**Rule: Send.BarShown** (changed). Its first sentence becomes: "The bar below the text appears only during the sending, if the user has to do something so that the answers are sent, for example save them, if a pause could not be saved, or if the file has newer text that Graspmark cannot join by itself."

**Rule: QuestionFile.PauseNoticed.** If the user empties or deletes the done box after sending, the script tells Claude so, also when Claude has not read the answers yet. Claude then stops and waits for the next "Send", so that it does not work with answers that the user is changing.

| Input | Expected |
| --- | --- |
| answers read, then the box is emptied | `paused` |
| answers read, then the line of the box is deleted | `paused` |
| sent, then the box is emptied before the answers are read | reading says `paused`, prints no answers, and the file is unchanged |
| after `paused`, the box is ticked again without another change | `answered` |
| after `paused`, an answer is ticked and saved, but not the done box | the script goes on waiting |
| answers read, then the file is empty for a moment and comes back as it was | the script goes on waiting |
| new questions were written, the box was never ticked | the script goes on waiting |
| answers read, then another round stands in the file | `replaced` |

**Rule: QuestionFile.OnlyNewAnswers** (changed). Its first sentence becomes: "The script waits until the done box is ticked and something below the first line is new since Claude last wrote or read the file, or until the user pauses (`QuestionFile.PauseNoticed`)."

**Test without a rule:** `sendOrder.test.ts` plays the sending in random orders. New check: when all is quiet and no save was refused, a box that the user has emptied is not ticked in the file.

**Guided manual check:** the pause goes into the check of section 5, with a generated question file: send, empty the box, look at the label and at the file.
