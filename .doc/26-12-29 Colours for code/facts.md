# Facts: colours for code

Collected on 2026-12-29 for Phase 1. "Tried" means that a script ran it, "read" means from the code or the package only.

## What is asked

"A fenced code block shows its code in colours (syntax highlighting), for example Gherkin, JSON or TypeScript." The user puts expressive content above a small package.

## Limits

- The text of the document never changes. No document text goes into a log.
- A failure of the colours must not break typing, drawing or the buttons of a block.
- The formatted view is a webview: a closed web page inside VS Code. It talks to the extension (the host) by messages only.
- Only the visible part is drawn (`src/editor/preview.js`, `draw`). At loading, the parser gets at most 100 ms for the whole document (`PARSE_LIMIT_MS`).

## The parser

- `markdown({ codeLanguages })` in `src/editor/editor.js` hands the text of a block to the parser of its language. `@lezer/highlight` 1.2.5 is installed.
- The language is the first word behind the fence, up to a space. `codeLanguages` can be a function, so our own list of names and other spellings is possible.
- **`tree.iterate` does not enter a nested parser (tried, 5 documents).** The drawings in `preview.js`, `codeButtons.js`, `diagrams.js`, `tables.js` and `links.js` use it, so they see the same tree as today.
- **`resolveInner` does enter it (tried).** `commands.js` (`blockAt`, `around`) and `codeButtons.js` (`blockAt`) use it and go up by name. For TypeScript they still find the right block. For a `markdown` block they find the list or the table inside the block: 82 wrong results in a sample of 60 characters.
- **`resolve` in place of `resolveInner` removes this (tried).** No difference to today in 5 documents with nested parsers, and none in a mixed document with HTML, lists, a table and inline marks.
- A block in a quote inside a list is coloured correctly, without the `>` signs (tried). An empty block and a block without a closing fence work (tried).
- Time (tried, Node, TypeScript): a document of 216,000 characters, almost all of it code, takes about 140 ms instead of 10 ms. After a change the parser reuses the unchanged parts.

## Languages

- Bundled already, because `lang-markdown` needs them: JavaScript, TypeScript, JSX, TSX, HTML, CSS.
- `@codemirror/legacy-modes` 6.5.5, MIT, not installed: 103 files, 869 KB unminified in total. There by file name: `clike` (C, C++, C#, Java, Kotlin, Dart and others), `python`, `shell`, `powershell`, `gherkin`, `sql`, `yaml`, `xml`, `go`, `rust`, `ruby`, `toml`, `properties`, `diff`, `dockerfile`, `groovy`, `lua`, `swift`. Not there: `cmd`/`bat`, Terraform.
- `@codemirror/lang-json` 6.0.2, MIT, not installed, small. `legacy-modes` also reads JSON, in its `javascript` file.
- The marks behind the fences in the Markdown files of the user's projects (`C:\Git`, counted, also generated files): csharp 1046, plantuml 1041, bash 897, diff 764, python 644, typescript 639, markdown 444, json 326, go 311, kotlin 192, sh 191, sql 187, text 183, java 141, dart 139, yaml 132, xml 126, javascript 111, js 103, ts 93, powershell 88, shell 80, gherkin 75, mermaid 61, c++ 26, cmd 21, gradle 19, glsl 19.
- Size today: `dist/editor.js` 579 KB, `dist/diagramEngine.js` 3.6 MB, the `.vsix` 1.96 MB. How much the languages add was not measured, because the package is not downloaded.

## The colours

- VS Code gives a webview its theme as CSS variables, but only the colours of the window. The colours that a theme gives to code are not among them.
- What there is as a variable: the 16 colours of the terminal (`--vscode-terminal-ansi*`), and those of the symbol icons and of the debugger. The 6 themes looked at from `theme-defaults` set no terminal colours of their own, so they get those of VS Code. The 4 others set all 16.
- The host can read the file of the active theme: `vscode.extensions.all` lists the themes with their paths. A theme can include another file, can be in an older XML format (`.tmTheme`), and the user can change single colours in the settings (`editor.tokenColorCustomizations`). There is no official function for this.
- The user's theme is "Tomorrow Night Blue" (background `#002451`).
- Contrast against the background of the editor (calculated; text should have 4.5 to 1):

| Theme | Colours of the theme | Fixed colours |
| --- | --- | --- |
| Tomorrow Night Blue | 4.2 to 13.2 | 4.6 to 10.8 |
| Dark 2026 | 6.0 to 12.1 | 5.6 to 13.2 |
| Dark Modern | 4.9 to 11.7 | 4.9 to 11.7 |
| Dark High Contrast | 7.1 to 14.9 | 6.3 to 14.9 |
| Light 2026 | 4.5 to 12.8 | 4.6 to 7.8 |
| Light High Contrast | 6.4 to 9.0 | 4.6 to 7.8 |
| Solarized Light | 2.5 to 4.3 | 4.3 to 7.3 |
| Solarized Dark | 2.8 to 4.8 | 4.5 to 10.6 |
| Monokai | 3.9 to 10.4 | 4.5 to 10.5 |

The fixed colours are those of "Dark+" and "Light+", one set for each. The background of a code block differs a little from that of the editor; this was not calculated.

## Other ways to read the code

- VS Code reads code with TextMate grammars. The grammar files lie in the extensions, so the host could read them with `vscode-textmate` and `vscode-oniguruma` (a WebAssembly file). VS Code itself brings no Gherkin grammar; an extension such as Cucumber does.
- Shiki 4.8.2 (MIT) packs the same grammars and many themes. The languages are 9.6 MB unpacked.
- VS Code's own preview turns Markdown into HTML with colours by highlight.js. It gives HTML, not places in the text.

## Decided by the user on 2026-12-29 (question file, round 1)

- Of the five sketches C (colours of the terminal), D (VS Code's own grammars) and E (Shiki) go on. A (fixed colours) and B (colours read from the theme file, with small parsers) are out.
- All languages that the package has, not a chosen list.
- When the language is unknown or missing, Graspmark guesses it.
- The inside of a `markdown` block gets colours too.
- Rules with examples: yes.

## Measured after round 1 (2026-12-29)

The code comes from 5432 different blocks in the Markdown files of the user's projects.

**Small parsers (`legacy-modes`).** All 103 files are 504 KB minified, 168 KB zipped; a chosen list of 18 files is 122 KB, 42 KB zipped. 12 languages were tried on the user's blocks: no error, slowest block 3 ms.

**Terminal colours.** In "Tomorrow Night Blue" they are the colours that the theme gives to code: magenta `#EBBBFF` = keyword, green `#D1F1A9` = string, blue `#BBDAFF` = function, yellow `#FFEEAD` = type. "Bright black" is not usable for comments there (1.2 to 1). Contrast against the background of the editor:

| Theme | Magenta | Green | Yellow | Blue | Cyan | Red |
| --- | --- | --- | --- | --- | --- | --- |
| Tomorrow Night Blue | 9.5 | 12.3 | 13.2 | 10.6 | 13.2 | 7.7 |
| Dark 2026 | 4.1 | 7.5 | 13.8 | 3.8 | 6.6 | 3.6 |
| Dark Modern | 3.6 | 6.7 | 12.2 | 3.4 | 5.9 | 3.2 |
| Dark High Contrast | 4.5 | 9.7 | 12.3 | 2.2 | 10.6 | 3.6 |
| Light 2026, Light Modern | 5.4 | 5.4 | 3.1 | 7.7 | 3.4 | 5.1 |
| Light High Contrast | 5.4 | 6.6 | 3.1 | 7.7 | 3.4 | 5.1 |
| Solarized Light | 4.2 | 3.0 | 3.0 | 3.4 | 2.9 | 4.3 |
| Solarized Dark | 3.3 | 4.7 | 4.7 | 4.1 | 4.8 | 3.2 |
| Monokai | 3.6 | 6.1 | 6.7 | 3.8 | 5.7 | 2.7 |

**VS Code's own grammars.** VS Code 1.151.1 brings 90 grammars for 73 languages, 5.5 MB. Kotlin, Gherkin and Terraform are not among them; `bat` is. The libraries that read them (`vscode-textmate` 9.4.1, `vscode-oniguruma` 2.0.1, both MIT) are packed inside VS Code and could not be loaded from outside, so their speed was not measured.

**Shiki.** Read from the package lists, not downloaded: 399 files for languages, 9.5 MB together; C# 110 KB, TypeScript 191 KB, Python 77 KB, JSON 3 KB. Gherkin, `bat`, Terraform, Kotlin, Dart and COBOL are there, PlantUML is not. It has an engine in plain JavaScript (`@shikijs/engine-javascript`, 36 KB), and one in WebAssembly. From its documentation, not tried: it can give colours as CSS variables.

**Guessing the language** with about 15 simple rules, tried on 4357 blocks whose language is known: 1088 right, 93 wrong, the rest no answer. So 92 % of the answers are right. Most errors are between relatives: Java as C# (20), PowerShell as Bash (16). Of the 1075 blocks without a language, 80 got an answer; at least 240 of the 1075 are drawings with lines and arrows. The rules did not know Java, Kotlin, Go, Dart or Markdown. Two known ways with a library, neither downloaded nor tried: highlight.js (`highlightAuto`, BSD-3-Clause), and the model of VS Code (`@vscode/vscode-languagedetection`, MIT, 1.8 MB).

**The rules of the page** (`src/pageHtml.ts:33`): a script runs only with the one-time number (`nonce`) of the page. There is no permission for WebAssembly or for loading files by script (`connect-src`). A page can add a script later only if the new element carries that number.

## Decided by the user on 2026-12-29 (question file, round 2)

- Option E: Shiki, with the colours of the terminal, made readable where a theme is too weak.
- A ready-made library guesses the language. The question had said that its accuracy was not measured; see below.
- The licence texts of all bundled libraries of the editor go into the package in this PR.

## Tried with Shiki 4.8.2 (2026-12-29, scratch folder, on the user's code blocks)

- **Size.** 288 languages and 110 other spellings: 9.5 MB, 1.5 MB when each file is zipped. The engine without the part that writes HTML (`@shikijs/primitive`, `@shikijs/engine-javascript`): 133 KB minified, 43 KB zipped. Largest language: Emacs Lisp 804 KB; C++ 535 KB.
- **Speed.** After a first block of 1 to 106 ms, most languages need 0.3 to 5 ms for 1000 signs. The slowest block was 40 ms (TypeScript). C++ is the exception: 374 ms for the first block, then about 175 ms for 1000 signs, up to 80 ms for one block, 65 ms for one line.
- **After a change** only the changed line and 0 to 47 lines behind it had to be read (186 blocks, on average 1 to 4 lines, at most 0.7 ms). The state at the end of a line can be compared (`equals`), and the result was the same as after a full reading in all of them.
- **Names of the parts.** `getLanguage(name).tokenizeLine(line, state)` gives the scopes of each part, such as `keyword.control` or `entity.name.function`. So no theme is needed: a small table turns scopes into our roles.
- **287 of 288 languages** can be read by the engine in plain JavaScript. `verse` fails.
- A language file imports the languages that it embeds. `markdown` does not import them; it only names them.

## Guessing: the library against rules of our own (tried)

| | Right among the answers | Blocks without a language that get an answer |
| --- | --- | --- |
| highlight.js 11.13, all settings tried | 36 to 76 % | 212 of 215 down to 17 of 215 |
| 16 rules of our own | 96.5 % (1061 of 1099) | 53 of 1075 |

highlight.js was tried on 845 to 854 blocks with a known language, with three lists of languages and several limits for its own measure of certainty. With 76 % it was the strictest limit, and 703 of 845 blocks got no answer. Examples: a small C# class is "pgsql", many PlantUML blocks are "dart". Our rules were written while looking at the same blocks, so on other files they can do worse. Plain text and diagrams: 7 of 744 got a wrong answer.

## Licences of the languages in Shiki

Shiki itself is MIT. Each grammar keeps the licence of its author; the package `tm-grammars` (1.34.5) holds the texts in its file `NOTICE`.

- 252 of 288 are under MIT, ISC, BSD, Apache 2.0 or MPL 2.0; 5 under GPL 3, 1 under LGPL 3, 9 with a text of their own that is not named by a standard name. All of these texts are there.
- `v` is under GPL 2. Whether "or later" holds was not checked; Graspmark is under GPL 3.
- **20 have no licence text there** (corrected after the spec review: `llvm` has one). Their original projects on GitHub were looked up on 2026-12-29:
  - Permission found, 11: abap, applescript, erb, logo, mipsasm, po, toml and yaml (a short permission in the README: copy, use, modify, sell and distribute), matlab (BSD-2-Clause), hurl (MIT, named in `package.json`), rel (MIT, named in the README).
  - No permission found in the README, a licence file or `package.json` of the main folder, 7: dax, dream-maker, glsl, kusto, sparql, tcl, turtle.
  - Origin not found in the index, 2: ts-tags, tsx-tags.
- C++ embeds GLSL (`cpp`, `cpp-macro`), so do `es-tag-glsl` and Elm. Without GLSL these need an empty language in its place. Not tried.
- The user's files have 69 different YAML blocks and 19 GLSL blocks.

## Decided by the user on 2026-12-29 (question file, round 3)

- Careful rules of our own guess the language, not highlight.js.
- Languages without a permission stay out. For GLSL another source with a permission was to be found.
- Remark: the colours that exist for Gherkin are bland. Can we make a highlighter of our own?

## GLSL and Gherkin (tried on 2026-12-29)

- **GLSL** is the language for programs that run on the graphics card. All 19 blocks come from three files of the documentation of Flutter (`C:\Git\Flutter`), none from the user's own texts.
- **A source with a permission:** `GeForceLegend/vscode-glsl` (MIT, commit `16e4547`, 26 KB). It uses parts of `euler0/sublime-glsl` (Unlicense, which allows everything). It reads all 19 blocks. C++ with it in place of the old GLSL gave the same result on the 10 C++ blocks.
- **Gherkin in Shiki** gives all keywords one colour, the title the colour of a string, and no colour to numbers. In a table it colours the lines and leaves the words.
- **An own grammar for Gherkin** of about 25 lines runs in the engine of Shiki. All 73 blocks: 14 ms, and each line that begins with a keyword got its colour. `And` and `But` take the colour of the step above. English keywords only.
- **The grammars** can come straight from `tm-grammars` 1.34.5 (MIT): the same 288 languages, with their embedded languages and other names in its index, and the licence texts of the same version. Read in the index, not built.

## Decided by the user on 2026-12-29 (question file, round 4)

- The specification is approved, and the spec review runs.
- The own grammar for Gherkin comes in this PR, but the colours of `Given`, `When` and `Then` have to differ more. In "Tomorrow Night Blue" `Given` and `Then` look almost white.
- Readers without knowledge of the project try the wording of the new rules, not the brief.

## After the approval (2026-12-29)

- **The user asked for more:** commit messages and pull request texts need colours too, because the user reads many of them.
- Claude writes them into blocks with `text` or without a language today, so they would stay plain. The grammar `git-commit` of Shiki marks only the comment lines and titles that are too long.
- An own grammar of about 15 lines runs in the engine (tried on two messages of this repository). The text of a pull request needs only the language `markdown`.
- **Spec review:** `spec-review.md`. The three serious findings were repeated by the main session with the scripts of the review, and all three hold.
- **Round 5 (2026-12-29):** the user likes variant B (coloured words) and C (coloured background) and asks for a setting. In messages, texts in quotation marks and all kinds of brackets shall have colours too, "any other similar idea?". The next session starts with Phase 2.
- **Second trial of the messages:** one set of patterns for commits and pull requests, also over the end of a line. All 201 commit messages of this repository took 17 ms. In them stand 188 quotation marks, 49 names such as `File.TextKept`, 19 `(` and 2 `[`.
- **Round 6 (2026-12-29):** the colours of the messages are agreed, and `colour` is the default of the setting. The user also wants a label of the done box that shows its state (backlog, "Taking back an answer after "Send"").
- **Round 7 (2026-12-29):** the part about colours is approved. The label of the done box goes into the same PR (user). Claude added the save and the new result of the script, because without them the label would not be true: automatic saving is off by default in VS Code, and is not set for this user.
- **Round 8 (2026-12-29):** the pause is approved: labels "Szünetel, Claude vár" and "Kész, mehet", in the language of the user (the user asked for this check), and Graspmark saves by itself.
- **Round 9 (2026-12-29):** the spec review of the pause is accepted. A pause is also saved when Claude has just written into the file, and when the line of the box is deleted. The message about a pause that is not saved stands in place of "Changed after sending". Both labels show only while the cursor touches them.

## Trial in the page (Phase 3, task 2, 2026-12-29)

Scripts built from `tm-grammars` 1.34.5 load in the built page in Chromium and in the test copy of VS Code 1.151.1, with the one-time number of the page and without a change of its rules. The names of the parts of one line per language are the same in Node, in Chromium and in VS Code. Each script puts its grammar as JSON text into a global object. GLSL is the one of `GeForceLegend/vscode-glsl`, and `markdown` has no embedded grammars.

One own block per language, not the private files of the user. Milliseconds, the middle of 5 runs in Node (24.22), 5 in Chromium and 6 in VS Code. Each run in Node and Chromium was a new process; in VS Code 3 views in each of 2 processes. "First" is the first reading of the block with a new engine object, "more" is one more line after it.

| Block | Node: first / more | Chromium: first / more | VS Code: first / more (range of first) |
| --- | --- | --- | --- |
| `json`, 5 lines | 9.4 / 0.1 | 7.0 / 0.1 | 9.3 / 0.1 (6 to 14) |
| `csharp`, 20 lines | 58.5 / 0.1 | 37.3 / 0.1 | 37.5 / 0.1 (25 to 72) |
| `cpp`, 27 lines | 659 / 1.2 | 394 / 0.3 | 316 / 0.4 (240 to 676) |
| `markdown`, 12 lines | 15.0 / 1.0 | 9.2 / 0.1 | 10.8 / 0.2 (8 to 17) |

- Making the engine object takes 0.4 to 4 ms. Loading a script takes 2 to 10 ms in Chromium and 7 to 12 ms in VS Code; the very first ones in a new VS Code took 135 and 327 ms.
- **The first line of the first C++ block takes 150 to 320 ms**, because the engine prepares its patterns then. With the limit of 100 ms for a line (spec, section 3, "Reading") this line is stopped, and it would stay plain: `#include <iostream>` in the trial. A second reading of the same block with the same engine object has no line over 50 ms. Tried in Node and Chromium.
- In VS Code the first script element of the page belongs to VS Code itself. It has no number and no address. `document.querySelector('script[nonce]')`, as in `diagramFrame.js`, finds `editor.js`.
