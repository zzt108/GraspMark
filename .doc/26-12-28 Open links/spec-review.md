# Spec review: opening links from the formatted view

Phase 1b, 2026-12-28. Reviewed: `spec.md`, with `001 open links.md`, `facts.md` and `brief.md`. Base: `main`, 15fa4d2.

## Summary and verdict

**Needs changes.** The decisions of the user hold; none is unsafe or impossible. The spec is short and mostly clear. One finding is a safety hole: the text of a message can become a link that runs a command of VS Code. Nine findings of medium severity are gaps or contradictions that would come up in Phase 3. All can be repaired in the text of the spec.

Two changes make the design simpler:

- The drawn link carries its address. The hint and the click then use the same value, and no code has to look for the link at a place (finding 2).
- One function finds a heading in a plain text, for the page and for the host (finding 3).

| No. | Severity | Finding |
| --- | --- | --- |
| 1 | high | An address in a message becomes a link that can run a command |
| 2 | medium | A click beside a link opens it, and it is open which places count as a link |
| 3 | medium | The host cannot use the heading function of the page |
| 4 | medium | The names of headings are not exact enough |
| 5 | medium | The rules contradict each other about the cursor |
| 6 | medium | A message is missing, and `goTo` has no owner |
| 7 | medium | An empty address opens the folder |
| 8 | medium | The check of paths leaves spellings open |
| 9 | medium | Percent signs in web addresses get lost |
| 10 | medium | "Active tab group" is the wrong group, and an open tab can move |
| 11 | low | The keys are not exact: Mac, AltGr, double click |
| 12 | low | `#L20-L30`, a line behind the end, `#`, other files |
| 13 | low | Two definitions of one label: the first one counts |
| 14 | low | A box for a web image inside a link does two things |
| 15 | low | Two examples cannot be seen to pass |
| 16 | low | Section 2 and the text of the skill |

`W` below is `out/vs/workbench/workbench.desktop.main.js` and `E` is `out/vs/workbench/api/node/extensionHostProcess.js` of VS Code 1.151.1. The number is the place in the file.

## High

### 1. An address in a message becomes a link that can run a command

The messages of section 3 name the address. VS Code looks for links in the message of an extension and makes them clickable:

- `W` 5746485: a message of an extension is shown with `legacyExtensionLinkParsing`.
- `W` 5741616: this pattern then finds links: `\[([^\]]+)\]\(((?:https?:\/\/|command:|file:)[^\)\s]+)...\)`.
- `W` 24199106: a click opens them with `allowCommands:!0`.

**Input:** `[plan](<x[Repair](command:workbench.action.quit).md>)`. The parser reads it as one link with the address `x[Repair](command:workbench.action.quit).md`. The message says "There is no file at x**Repair**.md", and "Repair" runs the command. The pattern was run on this message and finds the link. `file://server/...` works in the same way and would reach a server. So the refused link comes back through the message. The name of a heading has the same problem.

The hint has a smaller one. `&#10;` in an address is a new line, so `<https://good.example&#10;Ctrl+click to open>` can write lines of its own into the hint. Signs that change the direction of the text can hide the end of an address. VS Code cuts a message after 1000 letters (`W` 6919829), a hint is not cut.

```diff
 **Messages** come from VS Code (`showWarningMessage`) and name the address:
 ...
+VS Code turns `[text](command:...)` in a message into a link that runs the command. So the messages and the hint show an address or the name of a heading only through one function, `shownAddress`: `[`, `]`, control signs and signs that change the direction of the text appear as `%5B` and so on, and after 200 letters comes `…`.
```

```diff
 | `run.exe` (VS Code) | no program starts |
+| `x[y](command:z).md` | the message holds no link: `x%5By%5D(command:z).md` |
+| `[x](<a&#10;b.md>)` | the hint shows the address in one line: `a%0Ab.md` |
```

## Medium

### 2. A click beside a link opens it, and it is open which places count as a link

`links.js` "finds the link at a place". CodeMirror gives a place also for the empty area to the right of a line. Tried in Chromium: for the text `[a](b.md)`, a point 600 pixels to the right gives place 9, the end of the link. So Ctrl+click anywhere behind a link at the end of a line would open it.

The spec also does not say what counts in these cases. The tree has a link or an address in each of them, but the view draws none:

- a table in a quote or a list (`preview.js:318`), a definition `[x]: b.md` (`preview.js:348`), front matter (`preview.js:377`), the description of an image: `![https://x.example](i.png)`.
- an address in the text of a link: `[https://good.example](https://other.example)`. The first `URL` child of the link is the one in its **text**, and `getChild('URL')` returns the first (`preview.js:176`, `tables.js:94`). So `[https://a.example]` without a definition counts as a link today. The code for the address must take the `URL` behind the closing bracket, as `image` does.

**Proposal, also simpler:** the drawing puts the address on the element, next to the hint. Ctrl+click asks only the element under the mouse. Then what opens is what the hint shows, always, and one rule answers all cases: where there is no hint, nothing opens. While the source of a link shows, the whole source carries both.

```diff
-- `src/editor/links.js` (new): finds the link at a place, its address and its hint; handles Ctrl+click.
+- `src/editor/links.js` (new): the address of a link node and its hint; handles Ctrl+click.
```

```diff
-**The page finds the link.** With Ctrl held and the left button, the press does not move the cursor.
+**The page finds the link.** The drawing puts the address and the hint on the element of the link; while the source of the link shows, on the whole source. Ctrl+click asks the element under the mouse, not the nearest place in the text. So what opens is always what the hint shows, and what is not drawn as a link does not open: source in tables that are not drawn, definitions, front matter, code. An address in the text of a link belongs to that link. With Ctrl held and the left button, the press does not reach the editor, as in `diagramMouse.js`, so it does not move the cursor.
```

```diff
 | press on a link, release beside it | asks for nothing |
+| Ctrl+click to the right of a link at the end of its line | asks for nothing |
+| Ctrl+click on `[https://a.example](b.md)` | asks for `b.md` |
+| Ctrl+click on `[https://a.example]` without a definition | asks for `https://a.example`, the brackets are text |
+| Ctrl+click on an address in front matter | asks for nothing |
```

The "button is down" state is safe in this way: `mouse.js` sets it in a handler on the text, which a press stopped in the capture phase never reaches. A listener of the kind in `diagramMouse.js:49` is needed. `EditorView.domEventHandlers` would not see the release in a drawn table, because `tables.js:171` keeps everything but the press from the editor.

### 3. The host cannot use the heading function of the page

Section 3 says that the host "looks for the heading in the text with the same function". Section 2 puts it into `src/editor/headings.js`. That does not work as written:

- The host is TypeScript without `allowJs`. The page can use files of the host, not the other way round.
- In the page the function would read the syntax tree of the editor. The host has no editor.
- The tree of the editor can be incomplete. Measured: after loading, a text of 1.5 MB is not parsed after the 100 ms of `PARSE_LIMIT_MS` (`preview.js:10`). The page would then say that a heading at the end does not exist.
- `meant` reads `&amp;` with a `textarea` (`preview.js:290`), which the host does not have.

**Proposal:** `src/headings.ts`, a pure function from the text and the fragment to a line. It parses the whole text itself with `@lezer/markdown`, which is installed already. This runs only at a click; 1.5 MB took about 210 ms. The TypeScript of the host (4.5.4) accepts the package. The host's bundle grows by less than 180 KB.

```diff
-- `src/editor/headings.js` (new): the names of the headings, and the place that a fragment names.
+- `src/headings.ts` (new): the line that a fragment names in a text. Pure, for the page and the host. Parses the whole text itself.
+- `scripts/editorBuild.ts`: the files of the host that the editor uses (`src/headings.ts`, `shownAddress`) are inputs of the build.
```

`hashInputs` in `scripts/editorBuild.ts:111` lists these files by name. Without the change, the tests would run with an old editor.

### 4. The names of headings are not exact enough

GitHub removes everything that is not a letter, a mark, a digit, `_` or `-`, and turns each space into `-`. Its rule was applied from memory; no website was asked. Gaps in the spec:

- **`## ⚠️ Fontos`:** many emoji are two signs, and the second one (U+FE0F) is a mark. So the name is an invisible sign and `-fontos`, and `#-fontos` does not match. Claude writes such headings often. `❓` in the example has no second sign, so the example would not show it.
- **`Árvíz` in the other Unicode form** (letter and accent apart) looks the same and does not match.
- **`#Two`:** the name is in small letters, the fragment is not. The same holds for `#L20` and a heading "L20", whose name is `l20`: the sentence "unless a heading has this name" would never apply.
- **Front matter:** the parser reads `---`, `title: x`, `---` as a heading `title: x`. Tried. It must not count.
- **`_`** counts as punctuation for a reader of the spec, but GitHub keeps it: `## snake_case` is `#snake_case`.
- **Which text:** of `## [Two](b.md)` only "Two" counts; an image, an HTML tag and a comment give nothing.
- **Three headings `X`, `X`, `X-1`:** the name `x-1` exists twice. The first one should win.

```diff
-The name of a heading is made as on GitHub: the text without its signs, in small letters, without punctuation, with `-` for each space. A second heading with the same name gets `-1`, the next one `-2`. `#L20` means line 20, unless a heading has this name.
+The name of a heading is made as on GitHub: the text that a reader sees, in small letters. Letters, digits, `_` and `-` stay, each space becomes `-`, and all other signs go. Images, HTML tags and addresses give no text. A second heading with the same name gets `-1`, the next one `-2`; if two names are still the same, the first heading counts. Headings in quotes and lists count, front matter does not. The fragment is compared without regard to large and small letters, to the two Unicode forms of an accent, and to the invisible signs in emoji (U+FE0F, U+200D). `#L20` means line 20, unless a heading has this name.
```

```diff
 | `#árvíz`, `#%C3%A1rv%C3%ADz` with `# Árvíz` | found |
+| the same with the heading in the other Unicode form | found |
+| `#-fontos` with `## ⚠️ Fontos` | found |
+| `#Two` with `## Two` | found |
+| `#snake_case` with `## snake_case` | found |
+| `#title-x` with front matter `title: x` | not found |
+| `#two` with "Two" and a line of `---` below it, and with `> ## Two` | found |
+| `#L20` with a heading `## L20` | the heading |
```

### 5. The rules contradict each other about the cursor

`Link.CtrlClickOpens` says "the cursor stays where it was". Section 3 says that the page "puts the cursor at the start of the heading". For a link to a heading of the same document both hold at once, and one test must fail.

```diff
-**Rule: Link.CtrlClickOpens.** Ctrl+click on a link opens it, and the cursor stays where it was.
+**Rule: Link.CtrlClickOpens.** Ctrl+click on a link opens it and does not put the cursor into the link. The cursor stays where it was, unless the link leads to a place in the same document (`Link.HeadingReached`).
```

### 6. A message is missing, and `goTo` has no owner

- **No way back for "no such heading".** The page looks for the heading, but the message comes from VS Code. The page can send only `openLink`. The same holds for a heading of its own document. The diagram does not show this case either.
- **Who waits for the first text?** `PageSync` knows when it was sent (`src/pageSync.ts:34`), and `OpenDocument` holds the pages. Neither is in section 2. When `vscode.openWith` ends, the page of the new tab may not have asked for its text yet.

**Proposal, simpler than a queue in the host:** the host keeps the place for the document until the page says `initialized`, then sends `goTo`. The page keeps `goTo` until its text is there, because it knows that itself (`src/editor/pageText.ts:73`). `PageSync` stays as it is.

VS Code shows one formatted view per document (finding 10), so "which of two views" does not come up when a link opens a file.

```diff
-- `src/messages.ts`, `src/markdownEditor.ts`: the messages `openLink` and `goTo`.
+- `src/messages.ts`, `src/markdownEditor.ts`: the messages `openLink`, `goTo` and `noHeading` (from the page: the document has no such heading).
```

```diff
-**The place in the file.** The host sends `goTo` with the fragment to the formatted view, after its first text if it was just opened.
+**The place in the file.** The host brings the tab to the front, then sends `goTo` with the fragment to the formatted view. For a view that was just opened, it waits for `initialized`. The page keeps `goTo` until its first text is there. If the heading does not exist, the page answers `noHeading`, and the host shows the message. The page sends `noHeading` also for a link to a heading of its own.
```

```diff
-**Tests without a rule:** the message `goTo` goes to a page only after its first text, and not to a closed one.
+**Tests without a rule:** a `goTo` that arrives before the first text is carried out after it, and none goes to a closed page.
```

```diff
-| `b.md#two`, not open and open (VS Code) | "Two" is at the top of the window |
+| `b.md#two`: not open, open behind another tab, open as plain text (VS Code) | "Two" is at the top of the window |
```

A `goTo` to a hidden view works in the editor: tried in Chromium with the page hidden, the heading was at the top after it was shown. This was not tried in VS Code.

### 7. An empty address opens the folder

The toolbar's button for links writes `[ab]()` (`test/features/View.feature:966`), and the view draws it as a link. An empty address is "a path without a scheme", so it means the folder of the document, and the Explorer opens. `[a](<>)` does the same.

```diff
 **The hint** is the `title` of the drawn link: the real address, and below it "Ctrl+click to open". So a link whose text names another address shows where it leads.
+A link without an address, such as `[a]()`, looks like a link, but has no hint and opens nothing.
```

```diff
 | press on a link, release beside it | asks for nothing |
+| Ctrl+click on `[a]()` and `[a](<>)` | asks for nothing, no message |
```

### 8. The check of paths leaves spellings open

The table gives meanings, but not the order of the steps. The order decides whether a spelling gets through. Tried with Node's Windows paths, without asking for any server:

| Address | What goes wrong |
| --- | --- |
| `/\server/a.md` with `path.resolve` | becomes `\\server\a.md`. With `path.join` on the folder it stays inside it. |
| `file:////server/a.md` | names no host, so a check of the host lets it through; the path is `//server/a.md` |
| `file:///%5C%5Cserver/a.md` | a server only after decoding |
| `%255C%255Cserver/a.md` | safe if decoded once, a server if `Uri.parse` decodes it again |
| `C:b.md` | not `C:\`, and `path.resolve` takes it as relative |
| `b.md:hidden`, `sub/b.md::$DATA` | a second stream of a file; the second one has no scheme in front |
| `/b.md` without a workspace | not in the spec; a plain `resolve` gives `C:\b.md` |

Node's `fileURLToPath` refuses the `file:` addresses with a hidden server (second and third row), and turns `file://server/a.md` into `\\server\a.md`, which the check of the path then refuses.

```diff
-`%20` and the like are resolved before the check, so that no spelling hides a server. What stands behind `#` is the fragment.
+The steps, in this order:
+
+1. What stands behind the first `#` is the fragment.
+2. The scheme is read without regard to large and small letters. `C:\` and `C:/` are a drive, not a scheme. `file:` goes through Node's `fileURLToPath`; if that fails, the link is refused.
+3. In a path, `%20` and the like are resolved once, and never again: the result goes to `Uri.file`, not to `Uri.parse`.
+4. Only then the path is checked. Refused are: two slashes at the start, in any mix of `/` and `\` (this includes `\\?\` and `\\.\`), a `:` anywhere but in the drive at the start, and a control sign.
+5. A path without a drive is joined to its folder, so it cannot leave the drive or the network folder of the document. Without a workspace, an address with `/` at the start is refused.
```

```diff
 | `\\server\a.md`, `//server/a.md`, `file://server/a.md`, `%5C%5Cserver/a.md`, `/\server/a.md` | refused, and the disk is not asked |
+| `\\?\C:\a.md`, `file:////server/a.md`, `file:///%5C%5Cserver/a.md`, `C:b.md`, `sub/b.md::$DATA`, `/b.md` without a workspace | refused, and the disk is not asked |
+| `%255C%255Cserver/a.md` | a file with the name `%5C%5Cserver` in the folder of the document |
+| `COMMAND:x` | refused |
```

These examples are addresses for `linkTarget`, not Markdown: in Markdown `\\server` means `\server`.

The host's checks are enough if the page is not trusted. It should also check that the address is a string. Names of devices (`NUL`, `CON`, `COM1`) in a folder are "not found" on this computer, so they need no rule.

### 9. Percent signs in web addresses get lost

With a `Uri`, VS Code resolves the percent signs and writes the address again as `encodeURI(uri.toString(true))` (`W` 8949559). `toString(true)` encodes only `#` and `?` again. These two steps, run in Node, give:

| Link | What the browser gets |
| --- | --- |
| `https://a.example/x?q=a%26b&c=1` | `...?q=a&b&c=1`: another question |
| `https://a.example/x%23y` | `.../x%2523y`: another page |

So the browser opens another address than the hint shows. VS Code keeps the address as it is when it gets a string (`E` 1304343, `W` 5931085: it compares the string with the `Uri` and passes the string on). `vscode.env.openExternal` passes a string through (`E` 2211499), but its type asks for a `Uri`, so the code needs a cast and a comment. It still asks about unknown websites.

```diff
-| `http:`, `https:`, `mailto:` | web: `vscode.env.openExternal`; VS Code asks about unknown websites |
+| `http:`, `https:`, `mailto:` | web: `vscode.env.openExternal` with the address as text, because VS Code changes `%26` and `%23` in a `Uri`. VS Code asks about unknown websites, but not about mail |
```

```diff
+| `https://a.example/x?q=a%26b` | VS Code gets exactly this text |
```

This row fits into the first table of `Link.CtrlClickOpens` or into the test of `openLink.ts`. That the browser gets it unchanged can only be seen in the manual check.

### 10. "Active tab group" is the wrong group, and an open tab can move

- The rule says "the same tab group". Section 3 says "The active tab group comes first". The group of the clicked view does not have to be the active one, because the press is kept from the editor. The host knows the view that sent `openLink`, so its column is the right one.
- For a formatted view that is open in another group, VS Code moves the tab into the group that `vscode.openWith` names (`W` 8213923, `singlePerResource`: `moveExistingEditorForResource`). "That tab comes to the front" needs the column of the group where the tab is.
- `switchView.ts:35` compares files with `uri.toString()`. On Windows `[a](B.md)` and the open tab `b.md` are the same file, but the texts differ. For plain text, the host would open the formatted view instead of showing the tab.
- A comparison (diff) and VS Code's own preview are not "a tab with its plain text".

```diff
-- A `.md` file: if a formatted view shows it, that tab comes to the front, else a tab with its plain text, else it opens in the formatted view. The active tab group comes first.
+- A `.md` file: if a formatted view shows it, that tab comes to the front, else a tab with its plain text, else it opens in the formatted view. The tab stays in its group: VS Code would move it into the group that `vscode.openWith` names, so the host names the group of the tab. A new tab opens in the group of the view with the link. If plain-text tabs are in several groups, that group comes first too. On Windows, large and small letters in a path make no difference. A comparison and VS Code's own preview do not count as open.
```

```diff
 | `b.md`, open in the formatted view or as plain text (VS Code) | its tab is in front, no new tab |
+| `b.md`, open in another tab group (VS Code) | its tab is in front there, and has not moved |
+| `B.md`, with `b.md` open as plain text (VS Code) | the tab of `b.md` is in front, no new tab |
```

## Low

### 11. The keys are not exact

- On a Mac, Ctrl+click is a right click. Only Cmd may open there, and the hint has to say "Cmd+click to open".
- On a Hungarian keyboard AltGr arrives as Ctrl+Alt. AltGr+click should not open.
- A double click with Ctrl sends two releases, so a website would open twice.

```diff
-The link opens when the button is released on the same link.
+The link opens when the button is released on the same link. Alt or Shift held as well opens nothing, and the second click of a double click opens nothing. On a Mac only Cmd counts, and the hint says "Cmd+click to open": Ctrl+click is a right click there.
```

### 12. `#L20-L30`, a line behind the end, `#`, other files

Links to code often have the form of GitHub, `openLink.ts#L20-L30`. The spec would say that the file has no heading `#L20-L30`. Not covered either: `#L999` in a short file, `#` alone, and a fragment on a file that is not Markdown.

```diff
-`#L20` means line 20, unless a heading has this name.
+`#L20` means line 20, unless a heading has this name; `#L20-L30` and `#L20C5` mean line 20 too. A line behind the end means the last one. `#` alone means the start of the document, and `b.md#` just the file. In a file that is not Markdown only the forms with a line count; any other fragment is ignored without a message.
```

```diff
 | `#L20` | line 20 is at the top of the window |
+| `notes.txt#L20-L30` (VS Code) | the cursor is in line 20 |
+| `#` | the start of the document |
```

### 13. Two definitions of one label: the first one counts

`definedLabels` is a `Set` (`preview.js:95`). When it becomes a map that also holds the addresses, the last definition would win. In Markdown the first one counts. Then the link opens another file here than on GitHub.

```diff
-`definedLabels` also gives the addresses.
+`definedLabels` also gives the addresses; if a label is defined twice, the first one counts.
```

```diff
+| Ctrl+click on `[a][x]` with `[x]: one.md` and `[x]: two.md` | asks for `one.md` |
```

### 14. A box for a web image inside a link does two things

In `[![p](https://a.example/p.png)](b.md)` the view shows a box that loads all web images on a click (`images.js:186`). Only the press is stopped there, so Ctrl+click would open `b.md` and also load the images, which contacts other servers.

```diff
-Links in the cells of a drawn table and pictures inside a link work too.
+Links in the cells of a drawn table and pictures inside a link work too. On the box of a web image inside a link, Ctrl+click opens the link and does not load the image.
```

### 15. Two examples cannot be seen to pass

- **"Two" is at the top of the window.** A heading near the end cannot get there. Tried in Chromium with a window of 400 pixels and a last heading: it stands at 361.
- **"no program starts"** for `run.exe` says nothing that a test can see.

```diff
-| `#two` with `# One` … `## Two` | "Two" is at the top of the window |
+| `#two` with `# One` … `## Two` and more than a window of text below | "Two" is at the top of the window |
+| `#two` with "Two" as the last line | "Two" is in the window |
```

```diff
-| `run.exe` (VS Code) | no program starts |
+| `run.cmd`, which would write a file (VS Code) | a tab shows its text, and the file is not written |
```

From reading, this holds for every program file: with a column or options, `vscode.open` goes straight to the editors and never to Windows (`W` 7206678). So the host always has to pass them. This answers the last point of `facts.md` for `.exe`. A folder and a missing file never get that far, because the host asks the disk first.

### 16. Section 2 and the text of the skill

- `test/catalog/` needs no change: `repoFiles.ts` finds every `.feature` file by itself. `test/vitest.config.ts`, `.vscodeignore` and the `tsconfig` files need none either: new steps run in `page-rest` and `rules-rest`, and the new host files are in the bundle.
- Add `src/editor/styles.css` if the mouse sign changes over a link while Ctrl is held. The spec does not say whether it does.
- Add `test/support/headings.test.ts` and a test for `shownAddress`.
- Marking bare addresses changes no existing test that was found: the files of the round trip compare the text and not the drawing, and `View.feature:269` has no address in it.
- **The skill** should say: write paths with `/`, relative to the file. In Markdown `\.` means `.`, so `C:\Users\me\.claude\a.md` leads to `C:\Users\me.claude\a.md`. `plugin.test.ts:82` refuses a path with a drive in the skill, so its examples must be relative.

```diff
-- Tests: `test/features/Link.feature` with `test/features/steps/Link.steps.ts` and its place in the catalog (`test/catalog/`), `test/support/linkTarget.test.ts`, `test/browser/editorPage.ts`, ...
+- Tests: `test/features/Link.feature` with `test/features/steps/Link.steps.ts`, `test/support/linkTarget.test.ts`, `test/support/headings.test.ts`, `test/browser/editorPage.ts`, ...
```

## What was read and tried

- Read: the four files of the feature; `preview.js`, `tables.js`, `mouse.js`, `tableMouse.js`, `diagramMouse.js`, `drawnBlocks.js`, `images.js`, `editor.js`, `pageText.ts`, `imageAddress.ts`; `markdownEditor.ts`, `openDocument.ts`, `pageSync.ts`, `includeFiles.ts`, `vsCodeDisk.ts`, `documentImages.ts`, `switchView.ts`, `activeView.ts`, `messages.ts`; the build and test configuration, the catalog code, `plugin.test.ts`.
- Read in the program files of VS Code: `vscode.open`, `vscode.openWith`, `openExternal`, the check of websites, the messages, the Explorer command, the custom editors.
- Tried in Node: about 55 link forms and 24 headings with the installed parser, about 35 spellings of paths and `file:` addresses, the time of the parser, the two patterns of findings 1 and 9.
- Tried in Chromium with the installed CodeMirror: the place beside a link, a heading at the end, a jump in a hidden page.
- One fast test (`npm test -- markdownFiles`): no known failures. It checks the diagrams in the Markdown files.

## Not checked

- Nothing was tried in a running VS Code: the clickable message, the moving tab, the Explorer and `goTo` are from reading its code.
- Whether the browser or the mail program gets the address unchanged from VS Code on Windows.
- GitHub's own names for headings (from memory, no website was opened).
- A Mac, touch, a remote window (SSH, WSL), and documents that are not files, such as those of a comparison.
- Whether a folder that `files.exclude` hides gives any sign to the user when the Explorer should show it.
- Whether drawings above a heading move it after the jump, when they are drawn later.
- The slow tests and the tests of the skill were not run.
