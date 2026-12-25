# Images and leftovers (Milestone 1c)

## 1. Context & Goal

Since Milestone 1a every image shows as grey source. After this feature the formatted view draws images from the computer and images embedded in the text. Images from the web are drawn after one click, which counts for the whole document. Two leftovers are closed: a test for pasting as plain text, and a build that checks the page's script against the types of the messages.

**No backup is built.** Git and VS Code's Local History are enough (user, 2026-12-25). This replaces the rule "A backup is saved before the extension first writes to a file each day" of the starting specification. The README says how to get an older text back, and what Local History does not hold: the text before the first save, changes that only another program made, and files above 256 KB (`facts.md`, trial 1).

Not in this feature; these go on showing as source:

- images with a reference (`![a][ref]`), HTML (`<img>`), images in drawn tables, an image whose Markdown goes over several lines
- images with an `http:` address; only `https:` counts as web
- PlantUML diagrams (Milestone 2)

A copy of unsaved text while it is joined with the file on disk belongs to Milestone 1d.

## 2. Affected Files

Create:

- `src/imageAddress.ts`: tells what kind of address an image has and gives the address to load. Knows neither editor nor VS Code
- `src/editor/images.js`: draws an image, its box and its missing state
- `src/pageGlobals.d.ts`: declares `acquireVsCodeApi`
- `tsconfig.page.json`: the type check of the page's script
- `test/support/imageAddress.test.ts`, `test/support/imageFiles.check.ts` (the watcher), `test/support/picture.ts` (makes the test pictures)

Modify:

- `src/editor/preview.js`: `Image` draws through `images.js`
- `src/editor/editor.js`: takes the folders and the message `imagesChanged`
- `src/editor/styles.css`: image, box
- `src/messages.ts`, `src/markdownEditorInitScript.js`: `imagesChanged`, the folders
- `src/pageSync.ts`, `src/documentSync.ts`, `src/pageText.ts`: only the name of the type `TextMessage`
- `src/pageHtml.ts`: policy, folders of the document as `data-` attributes
- `src/markdownEditor.ts`: folders that the page may read, watcher for image files
- `scripts/editorBuild.ts`: `src/imageAddress.ts` counts as a source of the editor
- `tsconfig.json`: leaves out `src/imageAddress.ts`, which `tsconfig.page.json` checks
- `package.json`: script `check:page`, run by `webpack` and `vscode:prepublish`
- `test/features/View.feature`, `Privacy.feature`, `Package.feature` and their steps; `test/browser/editorPage.ts`, `test/window/realVsCode.ts`, `test/window/observations.ts`; `test/support/pagePolicy.check.ts` (the embedded image is shown again)
- `README.md`, `CLAUDE.md` (build notes), `.doc/plans-issues.md`, `.doc/rules-overview.md` (generated)

No new package.

## 3. Architecture & Data Flow

### Kinds of address

`imageAddress(address, folders)` gives one of these:

| Address in the text | Kind | Loads |
| --- | --- | --- |
| `data:image/...` | embedded | at once |
| `images/a.png`, `../a.png` | local, from the folder of the document | at once |
| `/images/a.png` | local, from the workspace folder, as in VS Code's own preview | at once |
| `https://...`, `//server/...` | web | after the click |
| anything else (`http:`, `file:`, `C:/...`, `javascript:`), or empty | none | never, shows as source |

An address that ends with `/` is a folder and is not loaded: VS Code would write its path to a log. `&amp;` and the like are read as Markdown means them.

A relative address is resolved with the browser's `URL`. It counts as local only if the result still has the origin of VS Code's file addresses, so text cannot turn a local address into one from the web.

### Drawing

- `images.js` is the only place that creates an `<img>`, always with `referrerpolicy="no-referrer"`.
- While the cursor touches the image, its source shows, as with a link. A click on a picture puts the cursor there.
- A picture is at most as wide as the text. When the first picture of an address has loaded, the editor draws and measures its lines again, once, and remembers the size. From then on every element for this address has that size before its picture arrives, so nothing below it moves. A drawing (SVG) without a size of its own stays as wide as the text. While the view is hidden, nothing is measured.
- A picture that cannot be loaded shows its source. One from the web shows its box again, with "Could not be loaded. Click to try again".
- Before the click, a web image shows a box: description, server name, and "Click to load all web images". The click sets one switch in the page. All web images are then drawn, also ones typed later. The switch is never saved: it is off again when the view is opened again.
- Nothing of this changes the text or the undo history.

### Policy of the page

`img-src` becomes `data: https:`. It has to allow the web from the start, because a page cannot loosen its policy later, and loading the page again would throw away the undo history. So until the click only our code keeps images from the web back, no longer the policy as well. In exchange one place creates images, and a rule counts the requests. `script-src`, `style-src`, `font-src` and `default-src` stay as they are.

The page may read the workspace folder of the document, or the document's own folder if it is outside a workspace. Today it may read only the extension's folders.

### A picture changes on disk

The browser keeps a picture under its address (`facts.md`, trial 4). The host watches image files in the folder that the page may read (`png, jpg, jpeg, gif, webp, svg, bmp, avif, ico`). Changes within 200 ms are put together into one message `imagesChanged`, without a path. The page adds a new number to the addresses of local pictures. The old picture stays until the new one has arrived, so the text keeps its place. For a document outside a workspace only its folder and the folders directly in it are watched: it can be the home folder. The watcher ends with the view.

### The page's script

`npm run check:page` runs `tsc -p tsconfig.page.json` over `src/markdownEditorInitScript.js`. `npm run webpack` and `npm run package` run it first and stop at an error.

## 4. Edge Cases & Risks

- **Privacy:** a mistake in our code could load a web image without a click. Covered by the rule, which also asks for reference and HTML images and for images in tables, links and lists.
- **SVG:** as an `<img>` it runs no scripts and loads nothing itself.
- **An untitled document** has no folder: local images show as source.
- **Spaces and accents** in names work as `<my image.png>` or `%20`.
- **Large workspace:** the watcher reports image files only. Every change loads all local pictures of the view again.
- **Missing picture that appears later:** the watcher draws it.
- **Errors while drawing** go through `attempt` in `preview.js`; no address in a log.
- **An image in a link** (`[![a](b.png)](c)`): the picture shows, the link is not opened.
- **Keyboard:** the box can only be clicked. Accepted.
- **The clipboard in the test for pasting:** it is really used for a moment. Text, HTML, RTF and picture are put back; copied files are not.
- **Listeners:** watcher and timer end with the view.

## 5. Verification Strategy — Rules & Examples

Example Mapping, approved by the user on 2026-12-25. "s" means `@slow`, it needs VS Code.

| Rule ID | State | Examples (input → expected) | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `View.ImageDrawn`: An image from the computer or embedded in the text shows as a picture, and as its Markdown while the cursor is in it. | New | `![a](data:...)` → picture; `![a](images/a.png)` → picture (s); `../a.png`, `/images/a.png`, a name with a space and an accent → picture (s); a list, a quote → picture; a web address in the description → picture; three equal ones side by side → loaded once each; wider than the text → same shape; SVG without a size → as wide as the text, also after the window got wider; click below a picture, also when it is drawn again → that line; it arrives while the view is hidden → its own size; cursor in it → Markdown; file missing → Markdown (s); file outside the workspace → Markdown (s); `![a][ref]`, `<img>`, `http:`, `file:` → Markdown; opened and closed → text unchanged | none | View |
| `View.ImageFollowsFile`: A picture whose file changes shows the new content within one second. | New | another program writes the file → new picture (s); a missing file is created → picture (s); six pictures, a file changes → the line stays in its place, also at the end of a long text; new picture of another size → its own size; embedded picture → stays | none | View |
| `Privacy.WebImagesAfterClick`: Images from the web load only after a click. One click loads all of the document, until the view is closed. | New | two web images, opened → 0 requests, two boxes with the names of the servers; one box clicked → both requested; a web image typed after the click → requested; a web image typed without a click → 0 requests; closed and opened again, with everything the page kept → 0 requests; `&amp;` in the address → `&`; could not be loaded → box, a click asks again; no request names the page; another program changes the address → the box names the new server; an image file changes → not asked again; web image in a link, a list, a quote, a table, as a reference, as `<img>`, `//server/a.png` → 0 requests | none | Privacy |
| `Privacy.NoNetworkRequests`: wording unchanged. | Changed examples | the two examples with web images stay; new: an embedded image → 0 requests | none | Privacy |
| `View.SwitchCommands`: wording unchanged. | New example | `SKILL.md`, which VS Code calls "Skill", Ctrl+Shift+E twice → formatted view, plain text (s) | none | View |
| `View.ShortcutsWork`: wording unchanged. | New example | text with formatting on the clipboard, Ctrl+Shift+V → only its text in the file (s) | none | View |
| `Package.PageScriptChecked`: The build stops when the page's script does not fit the messages. | New | a copy of the script that posts an unknown message → the check fails; the script as it is → passes; every build starts with the check, and the check is `tsc` | none | Package |

Unit tests: `imageAddress.ts`, every row of the table in section 3, also `\`, `..` above the workspace, and mixed upper and lower case (`HTTPS:`, `DATA:`). Buttons and keys of the switch: all look at the ending `.md` too.

Checks beside the rules: the watcher (each kind of file, a deleted one, a folder too deep), the folders that the page may read (s), and the page's policy for images.

Sabotage checks, each must turn a rule red: web images drawn without the switch; `//server` taken as local; no number added after a change; no measuring after loading.

Manual check: none. Claude looks at one screenshot of a document with every kind of image in the test copy of VS Code during Phase 3 and shows it to the user.

## 6. Diagrams

```plantuml
@startuml
title How an image in the text is shown

start
if (Is the cursor in the image?) then (yes)
  :Show the Markdown;
  stop
else (no)
endif
switch (Which address?)
case (embedded or\non the computer)
  :Load the picture;
case (https)
  if (Clicked since the view was opened?) then (yes)
    :Load the picture;
  else (no)
    :Show a box with the name of the server;
    stop
  endif
case (anything else)
  :Show the Markdown;
  stop
endswitch
if (Loaded?) then (yes)
  :Show the picture;
else (no)
  :Show the Markdown;
endif
stop
@enduml
```
