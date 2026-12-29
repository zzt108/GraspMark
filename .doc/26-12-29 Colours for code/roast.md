# Design options: colours for code

Five sketches were shown to the user on 2026-12-29. A (fixed colours) and B (small parsers with colours read from the theme file) were dropped by the user. C, D and E go to one critic each. The facts are in [facts.md](facts.md).

Common to all: colours are only drawn, the text never changes. They stay while the cursor is in the block. Inline code stays plain. The lookups in the syntax tree change from `resolveInner` to `resolve`, so a nested parser cannot mislead them. If the language is missing or unknown, a small set of careful rules guesses it, and gives no answer when it is not sure.

## C. Small parsers, colours of the terminal

- `markdown()` in the page gets a function `codeLanguages`. It turns the word behind the fence into a parser: the bundled ones (JavaScript, TypeScript, HTML, CSS), `lang-json`, and all 103 files of `legacy-modes`. Everything is in `dist/editor.js` (579 KB, then about 1.1 MB).
- The parser of the editor calls them. Typing re-reads only the changed part. No message to the host.
- A highlighter gives each part a class for its role: keyword, string, number, function, type, property, comment, inserted, deleted. It works only inside code blocks, so headings and links of the Markdown get no colour from it.
- `styles.css` ties each class to a terminal colour of the theme: keyword magenta, string green, type yellow, function blue, property cyan, deleted red. A comment uses `--vscode-descriptionForeground`, as the other quiet parts of the view do.
- A change of the theme changes the CSS variables at once, without code.
- A block without a language: the rules guess once per parsing of the block, from its text.
- Edge cases: a theme with dark terminal colours gives weak contrast (blue in Dark High Contrast 2.2 to 1). `cmd`, PlantUML and Terraform have no parser and stay plain, unless we write one.

## D. VS Code's own grammars, in the host

- The host lists the grammars of all installed extensions (`vscode.extensions.all`, `contributes.grammars`), and loads one when a block needs it, with `vscode-textmate` and `vscode-oniguruma` (a WebAssembly file in the package).
- It reads the file of the active theme with its included files and gives it to `vscode-textmate`, which returns the exact colour of each part, as the text editor shows it before any language server helps.
- The page sends the text of each visible block with a number. The host answers with places and colours. The page draws them if the text of the block is still the same, and moves old colours along while the user types.
- When the theme changes, the host reads it again and all visible blocks are asked for again.
- Languages are those that are installed: `bat` is there, but Kotlin, Gherkin and Terraform only with another extension. If the theme file cannot be read, the block stays plain.
- The guess of the language runs in the host.

## E. Shiki, with the colours of the terminal

- Shiki packs the same kind of grammars as VS Code, for about 240 languages, among them Gherkin, Kotlin, `bat` and Terraform. They run in the page with the engine in plain JavaScript, so there is no WebAssembly and no message to the host.
- All grammars would be 9.5 MB, so they are files of their own in the package. The page loads a grammar when a block needs it, and the block is plain until then.
- Shiki is not a parser of the editor. A plugin asks it for the parts of each visible block, keeps the result by language and text, and draws them. After a change of a letter the whole block is read again.
- The colours: Shiki gives CSS variables instead of colours, and `styles.css` ties them to the terminal colours, as in C.
- A block without a language: the same rules as in C.

## Critics, round 1 (2026-12-29)

### C: no fatal flaw

- **Serious, holds:** the terminal colours are too weak in most themes (down to 2.2 to 1). **Fix C1:** the page reads the colours of the theme at loading and after a change of the theme. A colour with less than 4.5 to 1 against the background of a code block is moved towards the colour of the text, just as far as needed, at most to the text colour itself. A colour that is readable stays as it is, so nothing changes in "Tomorrow Night Blue". In Solarized Light even the plain text has only 3.8 to 1, and more is not possible there.
- **Serious, holds:** a highlighter for the whole document would also colour HTML outside of code blocks. **Fix C2:** a plugin of our own goes through the visible `FencedCode` nodes and calls `highlightTree` only for the range of each block, then draws the parts.
- **Serious, holds:** Markdown was missing in the list. **Fix C3:** the parser of `lang-markdown` is one of the languages, and there are roles for headings, bold, italic, links and list signs. A block inside a `markdown` block stays plain.
- **Serious, accepted by the choice of the user:** the colours are not those of the text editor, except in themes that use the same ones. PlantUML, Mermaid, `cmd` and Terraform stay plain. The table from names to parsers is written by hand.
- **Minor, fixed:** numbers get cyan like properties, an inserted line green, a deleted line red.
- **Minor, stays:** the file of the editor doubles; more than 100,000 characters above the visible part can be coloured wrongly in one very long block.

### D: dropped

- **Fatal, holds:** Gherkin, Kotlin and Terraform stay plain without another extension. A repair would need a second set of parsers beside the first, so all of C as well.
- **Serious, hold:** no official way to the file of the theme, a new protocol between page and host, and colours that come late while the user types. Most of its tests would need VS Code.

### E: no fatal flaw

- **Serious, holds:** after each letter the whole block is read again. **Fix E1:** the plugin keeps the state of the grammar at the end of each line. After a change it reads only from the first changed line until the state is the same as before. While a run takes longer than 10 ms, it stops and goes on in the next free moment; the old colours stay until then.
- **Serious, holds:** the ready-made theme with CSS variables knows too few roles. **Fix E2:** a theme written by us with a rule for each role. Its colours are placeholders, which the plugin turns into the classes of C.
- **Serious, holds:** weak contrast. **Fix:** as C1.
- **Serious, holds:** the page may not load files freely. **Fix E3:** the build writes each grammar with its parts as a script of its own. The page adds a script element with its one-time number (`nonce`), as it may today.
- **Serious, stays:** many files (up to 9.5 MB unpacked), and a block is plain until its grammar is there. Languages inside a `markdown` block are found and loaded by us.

## Critics, round 2: do the fixes hold? (2026-12-29)

- **C1 holds.** The page must notice every change of the theme, also from dark to dark: today's observer in `src/editor/diagrams.js:330` looks only at `class`. The background of a code block can be translucent, so it is first laid over that of the editor.
- **C2 and C3 hold with one change:** only the text of the code (`CodeText`) is coloured, not the whole range of the block. Otherwise the fences and the `>` of a quote would get colours too.
- **To check for C:** a double click may select a word differently inside a block, because a language can bring its own rule for words.
- **E1 holds with conditions:** a limit for very long lines, no use of a half-read state, and a new start after a change above. **E2 and E3 hold.** Languages inside a `markdown` block need loading on demand.

## Tried after the review: option C on real code

15 languages, up to 60 blocks each from the user's files, with the highlighter limited to the block: all get colours, nothing outside of the block is touched. Functions get their colour too, which the critic had doubted. By letters, 23 % (Gherkin, mostly plain sentences) to 94 % (JSON) of the code is coloured.

## The choice

The user chose E (Shiki) on 2026-12-29. It was then tried on the user's code blocks: `facts.md`, "Tried with Shiki 4.8.2" and "GLSL and Gherkin". The fixes E1 and E3 hold there as far as they were tried: the reading from the first changed line gave the same result as a full reading in all 186 blocks. E2 is not needed: the engine gives the names of the parts without a theme. The loading of scripts in the page was not tried.
