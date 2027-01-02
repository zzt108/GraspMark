# The design options and the critics

Facts: [facts.md](facts.md).

## The sketches

| Sketch | Axis | Outcome |
| --- | --- | --- |
| 1. Only text, with lines between the works | the simplest version | not picked |
| 2. PlantUML draws the cards | reuse of the diagrams | not picked: a drawing is an image, so its links cannot be clicked |
| 3. The formatted view draws a frame around each work, only on this page | reuse of the editor, special case | to the critic |
| 4. A web page of its own in VS Code | a separate component | to the critic; the user leans towards it |
| 5. Cards in every Markdown file | a general feature | to the critic |

## The ideas as the critics get them

### Idea 3: frames in the formatted view

The host still writes the page as Markdown. The view learns that it shows the page "Work", and then draws a coloured frame around each section that begins with `###`, until the next heading: yellow for works that wait for the user, blue for Claude's turn. It does so with classes on the lines of CodeMirror: the first line gets the top of the frame, the last one the bottom, the others the sides. On this page a plain click on a link opens it, because the page cannot be edited. Searching, copying, the text size, the themes and the drawing at the top work as today. Everything stands below each other: no columns, and details cannot be folded. The link to the folder is an address that the host knows and answers by starting the file manager.

### Idea 4: a web page of its own

The command and the text in the status bar open a webview panel in place of the file in memory. The host sends the works as data (the `Works` object of `src/works.ts`) every time something has changed, and a small script without a library builds the page: the overview at the top, then a card for each work in a grid that has as many columns as fit. Each card has a coloured edge, a title, its state, a real progress bar, times, links, and the reports. Times such as "Waiting for 25 minutes" count on in the page itself. Foreign texts are only set as `textContent`, so nothing has to be escaped. Links are real links: the page sends the kind of the link and the identity of the work to the host, and the host looks up the address itself and opens it with the code of `src/openLink.ts`. Colours come from the variables of the VS Code theme. The overview at the top is built from boxes of HTML too, or is drawn by the existing PlantUML frame. A serializer brings the panel back after a restart. The page as Markdown, its file in memory and its rules for a page that can only be read go away. The collecting of the works (`src/works.ts`) stays. The place of the reader and a selected text stay, because only changed cards are written again. The folder link starts a program that the user names in a setting for the whole application; without it, the Explorer of Windows opens.

### Idea 5: cards in every Markdown file

The formatted view learns the alerts of GitHub (`> [!NOTE]`, `> [!WARNING]` and so on) and draws each as a coloured box with a title and an icon, in every document. While the cursor is in it, its source shows, as for other drawn blocks. The page "Work" writes each work as such an alert: yellow is `[!WARNING]`, blue is `[!NOTE]`. Question files and documents can use them too, and GitHub shows the same. Lists, links and bold text work inside, as in every quote. On the page "Work" a plain click opens a link.

## The critics (one round, three fresh subagents)

**Idea 5, dropped.** A click into a card would show its Markdown source, the page would still have one column, and the types of GitHub force titles such as "Warning" on a work that only waits. As a general feature for documents it is a feature of its own.

**Idea 3, possible, but it does not give what the user wants.** One column, no real progress bar, nothing folds. A click beside a link shows the Markdown source of that line (`src/editor/preview.js:104`); this can be repaired by taking the cursor away on this page. The view would have to be told which colour a section has, because reading it from the titles breaks when a title changes.

**Idea 4, no fatal flaw.** Serious findings, and the repairs in the design:

| Finding | Repair |
| --- | --- |
| It takes back the decision for a Markdown page | the user decides |
| Many rules of `Work.feature` read the text of the page | their meaning stays, the steps read the new page; the rules for a page that can only be read go away |
| Ctrl+F and the text size get lost | `enableFindWidget` of VS Code; the page uses the same setting of the text size |
| The logic for estimates and silence would stand twice | the host writes all texts, as today; the page only draws them. The data goes out only when it differs, so at most once a minute for the durations |
| A growing card moves the line of the reader, and a selection gets lost | two fixed columns in place of a grid ("Waiting for you", "Claude's turn"); a card shows its last 3 reports and unfolds the others; the page changes only the texts that differ and holds the place of the topmost visible card |
| A foreign PlantUML text still needs escaping | the overview is built from HTML boxes and SVG lines, not from PlantUML. Control and direction signs are taken out in the host |
| The folder program could start something else, or touch a server | the page sends only the key of the work; the host takes the path from its own last look, refuses network paths and folders that do not exist, and starts only an `.exe` with a full path, without a shell and with the folder as one argument. The setting has the scope `machine`, which Settings Sync leaves out |
| A tab of the old page breaks after the update | at the start, Graspmark closes tabs of the old address and opens the new page in their place |
| A work has no identity | the host gives each work a key: the record's file name, or the path of the question file. An unknown key opens nothing |

## The critic of the repairs (one fresh subagent)

Two serious gaps and one minor one, all with a known answer, which goes into `spec.md`; no further round.

- VS Code throws the content of a hidden page away. So the page tells the host when it is ready, and the host then always sends the data, also unchanged.
- For the same reason the page keeps its own state (`setState` of the webview): the unfolded cards and the place of the reader. A selected text gets lost when the tab is hidden.
- The key of a work must not change when the work gets a record. The key comes from the question file if there is one, and a change of the key loses only the unfolded state.
