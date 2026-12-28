# Facts for the design options

## Requirements

- Starting specification: "A code block tagged `plantuml` or `puml` shows as a diagram in the formatted view. Clicking it opens the source beside the diagram."
- "The diagram updates about half a second after typing stops. While the source has an error, the last good diagram stays visible, dimmed, with the message under it."
- "A block without `@startuml` is wrapped for rendering only. The file is not altered." "Diagrams follow the light or dark theme."
- Checks: sequence, class, activity, component and state diagrams render without network; ten diagrams in one file do not block typing; a diagram with a script or an outside link cannot run or load it; tag and source stay unchanged after saving.
- Decided by the user on 2026-12-27: Mermaid is drawn too. `gitGraph`, Sankey, user journey and Kanban are created in Mermaid, everything else in PlantUML. Documents for users get an SVG generated from PlantUML.

## The formatted view today

- One CodeMirror 6 editor over the Markdown text. The text is the only master copy; drawings are decorations and widgets.
- Tables (`src/editor/tables.js`): drawn as a block widget. When the cursor is in the table and the editor has the focus, the source shows instead. Arrow keys go into it. Only tables at the top level of the document are drawn.
- Images (`src/editor/images.js`): a widget in the line. Its size is remembered after the first load, so that lines below do not move. A click puts the cursor at the image, and its Markdown shows.
- Fenced code blocks (`src/editor/preview.js`, `fencedCode`): lines with a background; the fence signs show only while the cursor is in the block.
- While the mouse button is down nothing is drawn again (`mouse.js`), so that text does not move under the mouse.
- A drawing that takes several lines must come from a `StateField`, for the whole document, not only for the visible part.
- Page policy (`src/pageHtml.ts`): `default-src 'none'`, scripts only with the nonce, `img-src data: https:`, no worker, no WebAssembly, no `connect-src`.
- The tabs are often half a screen wide, beside the chat.

## The trial (2026-12-27, Chromium, the page policy of Graspmark)

`@plantuml/core` 1.2026.10, 58 sources: 29 kinds and special cases, and the 29 diagrams of this repository.

- **Speed:** about 0.1 to 0.2 s to load, the first drawing about 0.1 s, then a median of 7 to 10 ms. 60 classes: 65 to 80 ms. 200 messages: 140 to 180 ms. Ten of our own diagrams at once: 40 to 80 ms together.
- **No worker:** the engine makes its SVG with the elements of a page (`document.createElementNS`, `getBBox`), so it fails in a Web Worker. The second engine of the package, in WebAssembly, needs `'unsafe-eval'`.
- **A frame** (`<iframe sandbox="allow-scripts">` with `srcdoc`) works under today's page policy without a change. It shares the thread of the page: a drawing of 140 ms also stops typing for 140 ms. It keeps the engine away from the page and from VS Code. Tried inside VS Code too, see below.
- **Layout:** without `viz-global.js` the engine uses Smetana, its own translation of Graphviz, and every kind was drawn. The pictures differ from those of Graphviz only in distances and sizes. Graphviz needs `'wasm-unsafe-eval'`.
- **Size:** engine, themes and icons 3.4 MB (1.06 MB compressed). With Graphviz 4.9 MB (1.67 MB). The emoji file adds 1.9 MB (0.6 MB compressed). Only the codes of PlantUML such as `<:sunny:>` need it, and without it they fail through the error callback. An emoji typed as a letter, such as ✅, works without the file (corrected on 2026-12-27 after the trial in VS Code).
- **Errors** come back as a picture, through the success callback: green text that names the line and "Syntax Error?", also for an empty source and for an include that is not found. There is no other sign of an error.
- **`!include` of a local file:** the engine asks a function of ours (`PLANTUML_FILE_LOADER`), which may answer later and decides what may be read. An address of the web and the standard library (`<C4/...>`) fail with a message.
- **Missing `@startuml`:** the engine adds it by itself. Of two diagrams in one block only the first is drawn.
- **Links** stay links in the SVG. A script in a text stays text. As an `<img>` nothing in the SVG can run or load.
- The engine writes names of files and libraries to the console.

Mermaid, for Milestone 2b: 13.0.0 with only the four agreed kinds is 0.7 MB (0.26 MB compressed), with all kinds 2.6 MB (0.93 MB). 5 to 20 ms for each. Errors come as an exception with the line. Works under today's page policy, and its SVG works as an image. The one-file version of 12.4.1 is 3.1 MB and puts HTML into some SVGs.

## Licence

- `@plantuml/core` is MIT, but holds Smetana, which its source files put under EPL 1.0. `viz-global.js` holds Graphviz (EPL; version 2.0 since 2026-03-07).
- FSF licence list: EPL 1.0, and EPL 2.0 without a designated secondary licence, are incompatible with the GPL. The text of Graphviz names none.
- Graspmark is GPL 3 or later, with code of Adam Rose, so the author alone cannot add an exception. Nobody has received a `.vsix` so far: the GitHub repository has no release.
- So leaving Graphviz out does not settle the question.

## Use in this repository

- 29 PlantUML blocks in 16 documents under `.doc/`, all with `@startuml`, none with `!include`. At most 3 in one document.

## Decided on 2026-12-27 (user, round 1)

- Three parts: 2a PlantUML in the formatted view, 2b Mermaid, 2c SVG for documents for users. This folder is 2a.
- Of the five sketches for editing (A only the source, B source above the drawing, C source beside the drawing, D source in another tab, E a button on the drawing) A and C go to the critics.
- `!include` of local files works.
- Comments on diagrams move to Milestone 5.
- Rules with examples: yes.

## The trial inside VS Code (2026-12-27, 1.151.1, test copy, the page policy of Graspmark)

- The sandboxed frame works in a webview without a change of the policy.
- **The frame cannot load a file by its address:** a `<script src>` with the address of a webview resource fails there. What works: the host reads the engine and sends it as text, the page passes it on to the frame, and the frame puts it into a `<script>` with the nonce.
- Loading took 0.6 s and the first drawing 0.6 s, later drawings 26 to 86 ms (one run, right after the start of VS Code).
- The emoji file can be added later in the same way, in 59 ms.
- Code in the frame cannot reach the page, and it has no `acquireVsCodeApi`.

## Decided on 2026-12-27 (user, round 2)

- Editing: A, only the source. C (the source beside the drawing) goes to the backlog.
- The built-in layout (Smetana), without Graphviz. The licence has to be settled before a release.
- Faulty source: the source and the error message below it, no dimmed old drawing.
- The user can have the source checked by PlantUML, and can copy the error message together with the source to the clipboard, to paste it into an AI chat.
- `!include` reads from the same folders as images: that of the document and that of the workspace.
- The emoji file goes in. The question claimed wrongly that ✅ needs it; round 3 corrects this.

## Decided on 2026-12-27 (user, round 3)

- `spec.md` is approved, and the spec review starts.
- The emoji file goes in, although only codes such as `<:sunny:>` need it. Reason: for now, what a diagram can express matters more than the size of the package.
- Readers check the wording of the rules.

## Second trial inside VS Code (2026-12-27, 1.151.1, test copy)

- The frame does not share the thread of the page. During a source that did not end, the longest pause of the page was 6 ms in 10 seconds. In Playwright's Chromium the two share a thread.
- Removing the frame stops the drawing. A new frame had loaded the engine and drawn after 0.9 s.
- With `maxSvgSize: 32768` a drawing of 90 x 19971 pixels is made and shown. The default of 8192 refuses it.
- The engine asks `PLANTUML_STDLIB_LOADER` for `emoji.js` and for the icon libraries.

## The style file (2026-12-27)

- `.doc/style.puml` follows the styling guide of the user. Tried with the engine in the light and the dark theme, with component, class, state, sequence and activity diagrams.
- Differences from the guide: styles for every kind of element, not only rectangles; no white background, so that a drawing follows the theme; darker text for `inProgress` (`#8a4500`) and `bugError` (`#9f2d0a`), because the colours of the guide have a contrast of only 2.47 and 3.09, below the 4.5 that the guide asks for.

## Decided on 2026-12-27 (user, round 4)

- All findings of `spec-review.md` go into `spec.md`, and the spec is final with that.
- This project gets a `style.puml`, made from the styling guide of the user.
- The icon libraries of PlantUML (C4, cloud services and others) are a step of their own, right after 2a and before Mermaid. They are not in the npm package; their size and licences are not checked yet.
