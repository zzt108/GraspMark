# Specification: opening links from the formatted view

Status: approved by the user on 2026-12-28, and again on the same day with all 16 changes of the spec review (`spec-review.md`). Issue: `001 open links.md`, facts: `facts.md`.

## 1. Context & Goal

A link in the formatted view can be opened with Ctrl+click (Cmd+click on a Mac). A plain click puts the cursor into the link, as today. Decided by the user on 2026-12-28:

- Ctrl+click opens. While the mouse rests on a link, a hint shows its address and how to open it.
- A Markdown file opens in the formatted view, in the same tab group, in a tab of its own.
- Links to headings work, in the same document and in another file. So does `#L20` for a line.
- A link may lead to a file outside of the workspace.
- The `graspmark` skill tells Claude about the links, so that it uses them.

Not part of this: opening a link with the keyboard, links in HTML, `[[wiki links]]`, footnotes, and links that show as source in a table because they use a label.

## 2. Affected Files

- `src/editor/links.js` (new): the address of a link node and its hint.
- `src/editor/linkMouse.js` (new): Ctrl+click.
- `src/editor/arrival.js` (new), `src/editor/styles.css`: the colour of the line to which a link has led.
- `src/editor/platform.js` (new): whether the page runs on a Mac, out of `shortcuts.js`.
- `src/headings.ts` (new): the line that a fragment names in a text. Pure, for the page and the host. Parses the whole text itself.
- `src/shownAddress.ts` (new): an address or the name of a heading in a form that is safe to show. Pure, for the page and the host.
- `scripts/editorBuild.ts`: the two files of the host that the editor uses are inputs of the build.
- `src/editor/preview.js`, `src/editor/tables.js`: give the drawn link its hint, and mark bare addresses as links. `definedLabels` also gives the addresses; if a label is defined twice, the first one counts.
- `src/editor/editor.js`: adds the links, and goes to a place when the host asks.
- `src/linkTarget.ts` (new): what an address means. Pure, knows no VS Code.
- `src/openLink.ts` (new): the steps that open a target: which tab, which group, which message. Knows no VS Code.
- `src/vsCodeLinks.ts` (new): carries these steps out in VS Code.
- `src/formattedViews.ts` (new): the open formatted views, and which of them `goTo` is for. Knows no VS Code.
- `src/messages.ts`, `src/markdownEditor.ts`: the messages `openLink`, `goTo` and `noHeading` (from the page: the document has no such heading).
- Tests: `test/features/Link.feature` with `test/features/steps/Link.steps.ts`, `test/support/linkTarget.test.ts`, `test/support/headings.test.ts`, `test/support/shownAddress.test.ts`, `test/support/openLink.test.ts`, `test/support/formattedViews.test.ts`, `test/browser/editorPage.ts`, `test/window/realVsCode.ts`, `test/window/observations.ts`.
- `claude-plugin/skills/graspmark/SKILL.md`, `docs/user-guide.md`, `README.md`, `NOTES.md`, `.doc/rules-overview.md` (generated), `.doc/plans-issues.md`.

## 3. Architecture & Data Flow

**The page finds the link.** The drawing puts the address and the hint on the element of the link; while the source of the link shows, on the whole source. Ctrl+click asks the element under the mouse, not the nearest place in the text. So what opens is always what the hint shows, and what is not drawn as a link does not open: source in tables that are not drawn, definitions, front matter, code. An address in the text of a link belongs to that link. With Ctrl held and the left button, the press does not reach the editor, as in `diagramMouse.js`, so it does not move the cursor. The link opens when the button is released on the same link. Alt or Shift held as well opens nothing, and the second click of a double click opens nothing. On a Mac only Cmd counts, and the hint says "Cmd+click to open": Ctrl+click is a right click there.

**The address** is what the Markdown means: without `<` and `>`, and with its escapes resolved. This holds for `[text](address)`, `[text][label]`, `<https://...>` and bare addresses. A bare `www.` address gets `http://`, a bare mail address `mailto:`. Links in the cells of a drawn table and pictures inside a link work too. On the box of a web image inside a link, Ctrl+click opens the link and does not load the image. The page decides nothing about files. It goes to a heading of its own document itself, and sends every other address to the host as `openLink`.

**The hint** is the `title` of the drawn link: the real address, and below it "Ctrl+click to open". So a link whose text names another address shows where it leads. A link without an address, such as `[a]()`, looks like a link, but has no hint and opens nothing.

**The host decides what the address means** (`linkTarget`, a pure function of the address, the folders and the platform):

| Address | Meaning |
| --- | --- |
| `http:`, `https:`, `mailto:` | web: `vscode.env.openExternal` with the address as text, because VS Code changes `%26` and `%23` in a `Uri`. VS Code asks about unknown websites, but not about mail |
| a path without a scheme | a file, from the folder of the document |
| a path with `/` at the start | a file, from the folder of the workspace, as for images |
| `C:\...`, `file:///...` | a file of this computer |
| a server: `\\server`, `//server`, `file://server` | refused |
| any other scheme, such as `command:` or `vscode:` | refused |

The steps, in this order:

1. What stands behind the first `#` is the fragment. A web address keeps it.
2. The scheme is read without regard to large and small letters. `C:\` and `C:/` are a drive, not a scheme; where there are no drives (Mac, Linux), they are refused. `file:` goes through Node's `fileURLToPath`; if that fails, the link is refused.
3. In a path, `%20` and the like are resolved once, and never again: the result goes to `Uri.file`, not to `Uri.parse`.
4. Only then the path is checked. Refused are: two slashes at the start, in any mix of `/` and `\` (this includes `\\?\` and `\\.\`), a `:` anywhere but in the drive at the start, and a control sign. A control sign is refused in a web address too.
5. A path without a drive is joined to its folder, so it cannot leave the drive or the network folder of the document. Without a workspace, an address with `/` at the start is refused.

**The host opens the file** (`openLink.ts`). It asks the disk first whether the file is there.

- A `.md` file: if a formatted view shows it, that tab comes to the front, else a tab with its plain text, else it opens in the formatted view. The tab stays in its group. With another group, or without one, `vscode.openWith` would open a second formatted view of the file there, so the host names the group of the tab (tried, see `facts.md`). A new tab opens in the group of the view with the link. If tabs of the file are in several groups, that group comes first too, for formatted views and for plain text. Only the view that comes to the front gets `goTo`. On Windows, large and small letters in a path make no difference. A comparison and VS Code's own preview do not count as open.
- Any other file: opens in VS Code as VS Code shows it, never as a program. For this the host always names a column: without one, `vscode.open` could pass the file to Windows.
- A folder: is shown in the Explorer if it is in the workspace, else a message. If the setting `files.exclude` hides the folder, a message says so and the Explorer does not open. The host sees it by looking for one file in the folder, with and without the setting. So an empty hidden folder is not noticed: then the Explorer opens without selecting anything. The same happens if the link writes an accented letter in the name of a hidden folder in another case. A visible folder in which the setting hides every file counts as hidden.
- The new tab is a lasting one, so it does not replace another tab, and the next file does not replace it.

**The place in the file.** The host brings the tab to the front, then sends `goTo` with the fragment to the formatted view. For a view that was just opened, it waits for `initialized`. The page keeps `goTo` until its first text is there. If the heading does not exist, the page answers `noHeading`, and the host shows the message. The page sends `noHeading` also for a link to a heading of its own. The page puts the cursor at the start of the heading and scrolls it to the top. The line gets a coloured background for two seconds, in the colour that the theme has for found text, so that the eye finds it. A line in a drawn table, picture or diagram gets none. In plain text the host can select a line, and it looks for the heading in the text with the same function. There the cursor is in the line of the heading or in the line that `#L20` names, and that line shows near the top of the window, not exactly at the top: VS Code leaves room for the headings that it pins there (sticky scroll), and does not say how many lines these are. In a file that is not Markdown, VS Code decides how far it scrolls.

The name of a heading is made as on GitHub: the text that a reader sees, in small letters. Letters, digits, `_` and `-` stay, each space becomes `-`, and all other signs go. Images, HTML tags and addresses give no text. A second heading with the same name gets `-1`, the next one `-2`; if two names are still the same, the first heading counts. Headings in quotes and lists count, front matter does not. The fragment is compared without regard to large and small letters, to the two Unicode forms of an accent, and to the invisible signs in emoji (U+FE0F, U+200D).

`#L20` means line 20, unless a heading has this name; `#L20-L30` and `#L20C5` mean line 20 too. A line behind the end means the last one. `#` alone means the start of the document, and `b.md#` just the file. In a file that is not Markdown only the forms with a line count; any other fragment is ignored without a message.

**Messages** come from VS Code (`showWarningMessage`) and name the address:

- "There is no file at <address>."
- "The file has no heading #<name>." The file is open then.
- "The Explorer hides this folder: <address>."
- "This folder is not in the workspace: <address>."
- "Graspmark does not open this kind of link: <address>."

VS Code turns `[text](command:...)` in a message into a link that runs the command. So the messages and the hint show an address or the name of a heading only through one function, `shownAddress`: `[`, `]`, control signs and signs that change the direction of the text appear as `%5B` and so on, and of a text with more than 200 letters only the first and the last 100 show, with `…` between them. The end shows because of addresses such as `https://good.example%2F…@other.example/`, which lead to `other.example`.

## 4. Edge Cases & Risks

- **Safety.** Somebody else may have written the document. Nothing opens without Ctrl+click. The host checks the address again and does not trust the page. No link runs a program or a command.
- **A server behind a link in the folder** (`\\server` behind a symbolic link): asking for the file sends a request to that server. The same limit as for included files, accepted by the user for those on 2026-12-28.
- **A document on a network drive** can open its neighbours, because their paths come from its own folder.
- **Untitled documents** have no folder: only web addresses, full paths and own headings work.
- **Names with `#` or `%`:** `#` begins the fragment, so it has to be written as `%23`. A `%` that begins no valid sign stays as it is.
- **The view is closed before `goTo` arrives:** the message is dropped.
- **"Send" counts down while a link opens another tab:** the countdown goes on, as today when the user changes the tab.
- **Unsaved text** stays in its tab. Opening a link saves nothing.
- **Logs:** neither the address nor the path goes into a log (`Privacy.NoDocumentTextInLogs`).
- **Without a mouse** a link cannot be opened. It goes into the backlog, to "Diagrams without a mouse or with a screen reader".

## 5. Verification Strategy — Rules & Examples

Example Mapping: yes (user, 2026-12-28). All rules are new, in `test/features/Link.feature`. Examples with (VS Code) carry `@slow`.

| Rule ID | Open questions |
| --- | --- |
| `Link.CtrlClickOpens` | none |
| `Link.HintShown` | none |
| `Link.FileOpened` | none |
| `Link.HeadingReached` | none |
| `Link.UnsafeRefused` | none |

**Rule: Link.CtrlClickOpens.** Ctrl+click on a link opens it and does not put the cursor into the link. The cursor stays where it was, unless the link leads to a place in the same document (`Link.HeadingReached`). A click without Ctrl opens nothing and puts the cursor into the link, so that the user can edit it.

| Input | Expected |
| --- | --- |
| Ctrl+click on `[a](b.md)` | asks for `b.md`, cursor stays |
| click on `[a](b.md)` | asks for nothing, the source shows |
| Ctrl+click on `[a](<b c.md>)`, `[a][x]` with `[x]: b.md`, `<https://a.example>`, `https://a.example`, `www.a.example` | asks for `b c.md`, `b.md`, `https://a.example` (twice), `http://www.a.example` |
| Ctrl+click on a link in a cell of a drawn table | asks for its address, the table stays drawn |
| Ctrl+click on a link whose source shows | asks for its address |
| Ctrl+click on text, on `[x]` without a definition, on a link in a code block | asks for nothing |
| press on a link, release beside it | asks for nothing |
| Ctrl+click to the right of a link at the end of its line | asks for nothing |
| Ctrl+click on `[https://a.example](b.md)` | asks for `b.md` |
| Ctrl+click on `[https://a.example]` without a definition | asks for `https://a.example`, the brackets are text |
| Ctrl+click on an address in front matter | asks for nothing |
| Ctrl+click on `[a]()` and `[a](<>)` | asks for nothing, no message |
| Ctrl+click on `[a][x]` with `[x]: one.md` and `[x]: two.md` | asks for `one.md` |
| Ctrl+click on the box of a web image in `[![p](https://a.example/p.png)](b.md)` | asks for `b.md`, the image is not loaded |
| Ctrl+Alt+click, and the second click of a double click with Ctrl | asks for nothing |

**Rule: Link.HintShown.** While the mouse rests on a link, a hint shows the address to which the link leads, also if the text of the link names another one.

| Input | Expected |
| --- | --- |
| `[a](b.md)` | "b.md" and "Ctrl+click to open" |
| `[https://good.example](https://other.example)` | "https://other.example" and "Ctrl+click to open" |
| `[x](<a&#10;b.md>)` | the address in one line: "a%0Ab.md" |

**Rule: Link.FileOpened.** A link to a file opens the file in VS Code, in a tab of its own in the same tab group. A Markdown file opens in the formatted view. If a tab shows the file already, that tab comes to the front. If there is no such file, a message says so, and no file is created.

| Input | Expected |
| --- | --- |
| `b.md`, not open (VS Code) | a new tab with the formatted view of `b.md`; the first tab is still open |
| `b.md`, open in the formatted view or as plain text (VS Code) | its tab is in front, no new tab |
| `b.md`, open in another tab group (VS Code) | its tab is in front there, and no second tab opens |
| `b.md`, open in the formatted view in both tab groups (VS Code) | the tab in the group of the link is in front |
| `B.md`, with `b.md` open as plain text (VS Code) | the tab of `b.md` is in front, no new tab |
| `notes.txt` (VS Code) | a new tab with its text |
| `sub`, a folder of the workspace (VS Code) | it is selected in the Explorer |
| `hidden`, a folder with a file, hidden by `files.exclude` (VS Code) | the message, the Explorer does not open |
| `gone.md` (VS Code) | the message, no new tab, no new file |
| `sub/b.md`, `../b.md`, `/b.md`, `b%20c.md`, `C:\x\b.md`, `file:///C:/x/b.md` | the right path (`linkTarget.test.ts`) |
| `https://a.example/x?q=a%26b` | VS Code gets exactly this text (`linkTarget.test.ts`) |

**Rule: Link.HeadingReached.** A link with a `#` and the name of a heading leads to that heading, in the same document or in another file. `#L20` leads to line 20. In the formatted view, that line is coloured for two seconds, so that the eye finds it. If there is no such heading, a message says so, and the file is still opened.

| Input | Expected |
| --- | --- |
| `#two` with `# One` … `## Two` and more than a window of text below | "Two" is at the top of the window |
| `#two`, in the formatted view | the line "Two" is coloured, and after two seconds it no longer is; the text is unchanged |
| two jumps, the second directly after the first | only the line of the second is coloured |
| `#two` with "Two" as the last line | "Two" is in the window |
| `#mi-a-gond` with `## ❓ Mi a gond?` | not found; `#-mi-a-gond` finds it |
| `#a-b-c` with ``## A **b** `c` `` | found |
| `#x-1` with two headings `# X` | the second one |
| `#árvíz`, `#%C3%A1rv%C3%ADz` with `# Árvíz` | found |
| the same with the heading in the other Unicode form | found |
| `#-fontos` with `## ⚠️ Fontos` | found |
| `#Two` with `## Two` | found |
| `#snake_case` with `## snake_case` | found |
| `#title-x` with front matter `title: x` | not found |
| `#two` with "Two" and a line of `---` below it, and with `> ## Two` | found |
| `#L20` with a heading `## L20` | the heading |
| `#L20` | line 20 is at the top of the window |
| `notes.txt#L20-L30` (VS Code) | the cursor is in line 20 |
| `#` | the start of the document |
| `b.md#two`: not open, open behind another tab (VS Code) | "Two" is at the top of the window |
| `b.md#two`, open as plain text (VS Code) | the cursor is in the line of "Two", and that line shows near the top of the window |
| `#gone` | the message, nothing scrolls, no line is coloured |

**Rule: Link.UnsafeRefused.** Graspmark opens only websites, mail addresses and files. A link to a network server or to a command of VS Code opens nothing, and a message says so. So a document from somebody else cannot start anything.

| Input | Expected |
| --- | --- |
| `command:workbench.action.quit`, `vscode://a.b/c`, `javascript:1`, `data:text/html,x` | refused |
| `\\server\a.md`, `//server/a.md`, `file://server/a.md`, `%5C%5Cserver/a.md`, `/\server/a.md` | refused, and the disk is not asked |
| `\\?\C:\a.md`, `file:////server/a.md`, `file:///%5C%5Cserver/a.md`, `C:b.md`, `sub/b.md::$DATA`, `/b.md` without a workspace | refused, and the disk is not asked |
| `%255C%255Cserver/a.md` | a file with the name `%5C%5Cserver` in the folder of the document |
| `COMMAND:x` | refused |
| `x[y](command:z).md` | the message holds no link: `x%5By%5D(command:z).md` |
| `run.cmd`, which would write a file (VS Code) | a tab shows its text, and the file is not written |

These examples are addresses for `linkTarget`, not Markdown: in Markdown `\\server` means `\server`.

**Tests without a rule:** a `goTo` that arrives before the first text is carried out after it, and none goes to a closed page. The skill names the link forms (`plugin.test.ts` checks its files as today).

**Bug class:** the link forms are one table of examples for text and for table cells, so a form that works in one place and not in the other turns red.

**Guided manual check:** yes, with the user, about 5 minutes: read the hint, open a link from a question file, go to a heading in another file, open a website whose address has a `%26` and compare it in the browser, click a link without Ctrl. It answers whether the hint is noticed and whether the jump is easy to follow.

## 6. Diagrams

```plantuml
@startuml
actor User
participant "Formatted view" as Page
participant "Host" as Host
participant "VS Code" as Code
participant "Formatted view\nof the other file" as Other
User -> Page : Ctrl+click on a link
alt heading of this document
  Page -> Page : go to the heading
  Page -> Host : noHeading, if there is none
else any other address
  Page -> Host : openLink (address)
  Host -> Host : what does it mean?
  alt website or mail
    Host -> Code : open outside
    Code -> User : asks about an unknown website
  else file
    Host -> Code : is it there?
    Host -> Code : open it, or bring its tab to the front
    Code -> Other : opens
    Host -> Other : goTo (heading)
    Other -> Other : waits for the first text,\nthen goes there
    Other -> Host : noHeading, if there is none
  else refused, or no such file
    Host -> User : message
  end
end
@enduml
```
