# DRY and SOLID analysis: Images and leftovers (Milestone 1c)

Reviewed on 2026-12-25: `138b385..38fa6d3` on `milestone-1c`. By reading only: nothing was built, tested or run.

DRY means Don't Repeat Yourself. SOLID stands for five principles; the ones used here are the Single Responsibility Principle (SRP) and the Open/Closed Principle (OCP). They were weighed against YAGNI (You Aren't Gonna Need It): an abstraction with one user is not a finding.

## Summary and verdict

**The structure is good. Nothing in it has to change before closing.** Three small findings, S1 to S3, all low.

**The fix of F9 (`38fa6d3`) holds: no sequence was found that draws or loads without end, and none that loads a web image before the click.** But the way it remembers the size of a picture has weak spots, C1 to C5. C1 did not appear when it was measured (see there). C1, C2 and C3 sit in the same function and can be repaired together in a few lines.

| Finding | Severity | State of the proof |
| --- | --- | --- |
| C1: a picture with a size can be blown up to the width of the text | low (was medium) | the missing tolerance is in the code; the effect did not appear when measured |
| C2: an SVG without a size, first seen in a narrow view, stays 300 pixels wide | low | from the code and the standard, not run |
| C3: a click below a tall SVG without a size can reach the wrong line | low | calculated, not run |
| C4: pictures directly side by side lose their place when an image file changes | low | from the code of CodeMirror, not run |
| C5: other content under the same address keeps the old size | low | from the code, not run |
| S1: page-only code lies in the host's folder and needs hand-kept lists | low | proven |
| S2: `markdownEditor.ts` also holds the watching of image files | low | proven |
| S3: the question "is this Markdown?" is written six times | low | proven, no action proposed |

> **State after this review:** C1 to C3 are repaired (task 21 in `todo.md`). C2 and C3 were seen in Chromium before the repair: the drawing stayed 300 pixels wide, and a click below a tall drawing reached the wrong line. C4, C5, S1 and S2 are open, in the backlog. S3 needs nothing.

## Structure findings

### S1 (low, DRY): page-only code lies in the host's folder and needs hand-kept lists

- **Where:** `scripts/editorBuild.ts:60-64`, `tsconfig.json:17`, `test/features/steps/Package.steps.ts:69-72` and `:91-94`, `test/features/Package.feature:81-84`, and two places in `CLAUDE.md`.
- **Evidence:** the build finds everything in `src/editor/` by itself, but files in `src/` have to be named. This milestone added `src/imageAddress.ts` to each of these lists by hand. Only the page imports it (`src/editor/images.js:7`). It needs the browser's `URL`, so the host's `tsconfig.json` has to leave it out. `src/pageText.ts` and `src/outsideChange.ts` (older) are also used only by the page. Only `src/textChange.ts` is really shared (`src/markdownEditor.ts:8`).
- **What can go wrong:** a new page file in `src/` that is missing in the list. `npm run webpack` and the fast tests then use an old editor and say nothing. `npm run package` always builds, so it is not affected.
- **Refactoring:** move `imageAddress.ts` to `src/editor/`. `pageText.ts` and `outsideChange.ts` can follow.
- **Cost:** a move, new import paths in code and tests, the path in `tsconfig.json` and `tsconfig.page.json`. No new logic.
- **Benefit:** the list shrinks to `textChange.ts`, and the folder tells where the code runs. Good moment: when Milestone 2 adds the next page file.

### S2 (low, SRP): `markdownEditor.ts` also holds the watching of image files

- **Where:** `src/markdownEditor.ts:22-78`: endings, folders, patterns, watcher and timer.
- **Evidence:** the file now changes for two unrelated reasons: how a view is connected to its document, and which image files are watched. The second part uses nothing of the class. The open entries of F11 will change only this part.
- **Refactoring:** move the block as it is to `src/imageFiles.ts`, with `foldersOf` and `watchImages` as exports. This follows `activeView.ts` and `pageHtml.ts`.
- **Cost:** about 55 moved lines and one import. **Benefit:** two files that can each be explained alone. Do it when F11 is taken up; not needed before.

### S3 (low, DRY): the question "is this Markdown?" is written six times

- **Where:** `package.json:57`, `:62`, `:67`, `:76`, `:82` and `src/extension.ts:6`.
- **Evidence:** the same condition stands in five "when" clauses, and once more in code. The switch for `SKILL.md` had to change all six.
- **Why no refactoring:** `package.json` has no variables. A context key set by the extension would remove the copies, but adds state that has to be kept right for each editor. The comment at `src/extension.ts:5` names the other place. That is enough.

### Looked at, not a finding

- `imageAddress.ts` is a pure function and knows neither the editor nor VS Code. `images.js` alone creates pictures. `TextMessage` keeps the message about images away from code that handles only text. These are good cuts.
- `Images` holds state and decides what is drawn. It has one user and is short; splitting it would be YAGNI.
- The timers in `src/pageSync.ts` and `watchImages` look alike but differ on purpose: the first sends at once and then waits, the second waits and then sends.
- A new kind of element needs one line in the table `elements` of `preview.js`. This fits the OCP.
- `view.dispatch({ effects: redraw.of(null) })` stands four times in `images.js` (`:30`, `:40`, `:45`, `:50`). A helper would save nothing worth a name.
- `check:page` in two scripts of `package.json`: the two builds differ in their options.

## The fix of F9: commit 38fa6d3

### Answers to the questions

| Question | Answer |
| --- | --- |
| Can it still draw or load without end? | No sequence found. `arrived` asks for a drawing once for each address (`images.js:38`), `notLoaded` too (`:43`). New chances come only from a click on a box or from a changed file, and each gives one more round. |
| Can an element that is not connected break it? | No. It is ignored (`:38`). Where another element has taken its place, `toDOM` has set its address, so that one arrives itself. If the picture was scrolled away, it is measured when it is drawn again. |
| Can a click below reach the wrong line? | In rare cases: C3 and C5. |
| Does a window that changes its width break clicks? | No. CodeMirror measures the lines again when the width changes. The size on screen can be wrong: C2. |
| Can a picture have a wrong size or shape? | The shape stays right: `height: auto` (`styles.css:129`) follows the loaded picture. The width can be wrong: C1, C2, C5. |
| Can a web image load before the click? | No. `widget` returns the box before a `Picture` exists (`:58-59`), and only `Picture.fill` sets an address. An element is reused only for the same address (`:109`). |

### C1 (low, was medium): a picture with a size of its own can be blown up to the width of the text

> **Measured by the main session afterwards, in Chromium: it did not happen.** SVG files with whole and with fractional sizes (also `206pt` x `100pt`), ten places in the line each, at CSS zoom 1, 1.2 and 1.44; also behind text at device scale 1 to 1.5. `offsetWidth` was never larger than `naturalWidth`. The window zoom of VS Code itself was not tried. A tolerance stays a cheap precaution.

- **Where:** `src/editor/images.js:83`: `fills: picture.offsetWidth > width`.
- **Evidence:** `naturalWidth` and `offsetWidth` are both whole numbers, but they are rounded in different ways. `offsetWidth` also depends on where the element starts and on the zoom. The comparison has no tolerance, so one pixel is enough to set `fills`. `reserve` then writes `width: 100%` (`:130`). The size is kept for the address until its file changes or the view is closed.
- **Inputs that may go wrong:**
  - an SVG with a fractional size, for example `width="206pt"`, which is 274.67 pixels. Graphviz writes such sizes. If the browser gives 274 as natural width and 275 as `offsetWidth`, a small diagram fills the text.
  - a picture 101 pixels wide behind some text, with the window zoom of VS Code at 120 %. It is 121.2 device pixels wide. Snapped to 122, it is 101.67, rounded 102.
- **Unproven:** how Chromium rounds in these cases. **Check:** show an SVG with `width="206pt" height="100pt"` in the page and read its width.
- **Repair:** a tolerance of 2 pixels, see below.

### C2 (low): an SVG without a size, first seen in a narrow view, stays 300 pixels wide

- **Where:** `src/editor/images.js:83` with `:127-130`.
- **Evidence:** a browser gives an SVG without a size a natural size that fits into 300 x 150 pixels. A wide one gets 300. If the text is only 250 pixels wide at the first arrival, `offsetWidth` is 250, so `fills` is false.
- **Input:** `![a](wide.svg)` with only `viewBox="0 0 100 20"`; open the view in a column with less than 300 pixels for the text; make it wider. **Expected:** as wide as the text (`spec.md`, section 3). **Result by the code:** 300 pixels, until the view is opened again.
- **Repair:** measure without the limit of `max-width`, see below.

### C3 (low): a click below a tall SVG without a size can reach the wrong line

- **Where:** `src/editor/images.js:82-83` and `:128-130`.
- **Evidence:** the reserved height comes from the rounded natural size. For a tall drawing that size is tiny, so the rounding counts. Example: `viewBox="0 0 400 1600"` has a natural size of 37.5 x 150. `naturalWidth` is a whole number, 37 or 38. In a text of 800 pixels, 3243 or 3158 pixels are reserved, but the picture is 3200 high. The lines below move by about 42 pixels when it arrives, which is about two lines.
- **When:** only when the picture is drawn again and the browser no longer holds it, as in F1. The first arrival is measured correctly. At a later arrival `arrived` returns early (`:38`), so nothing measures the lines.
- **Repair:** keep the size on the screen instead of the natural size for these drawings, see below.

### One repair for C1 to C3

`sizeOf` could look like this. Not run.

```js
function sizeOf(picture) {
	picture.removeAttribute('width');
	picture.removeAttribute('height');
	picture.style.width = '';
	// Without the limit, only a drawing without a size of its own differs from its natural width.
	picture.style.maxWidth = 'none';
	const { naturalWidth, naturalHeight, offsetWidth, offsetHeight } = picture;
	picture.style.maxWidth = '';
	// The browser rounds the two widths in different ways.
	const fills = Math.abs(offsetWidth - naturalWidth) > 2;
	return fills
		? { width: offsetWidth, height: offsetHeight, fills }
		: { width: naturalWidth, height: naturalHeight, fills };
}
```

- **Cost:** one function and three examples: a fractional size, a narrow view that gets wider, a tall drawing that is drawn again.
- **Benefit:** one place decides, and rounding no longer matters. The name `sizeOf` hides that the function changes the element; `measured` or a comment would say it.

### C4 (low): pictures directly side by side lose their place when an image file changes

- **Where:** `src/editor/images.js:94` and `:127`. The size is remembered with the number of the version, so after a change it is unknown for every new element.
- **Evidence:** CodeMirror treats pictures that touch each other as one changed range. It offers only the elements at the two ends of that range for reuse (`node_modules/@codemirror/view/dist/index.js:2925`, `forward`: the first and last 5 characters). From the third picture on, at least one gets a new, empty element without a size.
- **Input:** three different large pictures without a space between them, each on a line of its own because of its width. Any image file in the workspace changes. The middle picture is gone until it has loaded, and the text below moves up and back. This is a rest of F2; its example uses pictures with text between them.
- **Repair:** also remember the last known size by `address`, and use it until the new one is known. Cost: one more map. It can go into the backlog beside F10.

### C5 (low): other content under the same address keeps the old size

- **Where:** `src/editor/images.js:38`.
- **Evidence:** once a size is known, a later arrival is ignored, also when the new picture has another size. The element keeps the old width. Its height follows the new shape, and the lines are not measured again, so a click below can reach the wrong line.
- **Inputs:** a web image that the server changes while the view is open; a local picture in a folder that is not watched (F11). In both cases the picture has to be drawn again, and the browser has to load it again.
- **Proposal:** accept it and add it to the backlog. Asking for a drawing at each new size would bring the endless loop back for a server that answers with another size each time.

## What was not checked

- Nothing was run. C1 needs a look in Chromium; C2 to C5 follow from the code and the standard, but were not seen.
- Two pictures with the same address in different paragraphs, after their file has changed. When the first one arrives, the second gets the new size while it may still show the old picture (`images.js:111`). If it then arrives in a later frame, its lines are not measured again. A browser usually hands one file to both at the same moment, so this is probably harmless. Unproven.
- The first measuring while the view is hidden. If the width is 0 then, C2 applies to an SVG without a size.
- The behaviour inside VS Code, on macOS and on Linux.
- The quality of the tests: that is the subject of `test-quality.md`. The findings F1 to F12 of `review.md` were not checked again, apart from F9.

## Re-review after follow-ups

Commit `09a6b02`, reviewed on 2026-12-25. Tried in Chromium with the fast test page, not in VS Code.

| Finding | State |
| --- | --- |
| C1 | closed: tolerance of 2 pixels |
| C2 | closed: a 250 pixel window made wider follows, also in a list and a quote. Limit below |
| C3 | closed: the size on the screen is kept, and the new example covers it |

No endless drawing or loading was found. Lists, quotes and wide pictures keep the right width.

**Known limit of C2, low, accepted as it is possible:** an SVG without a size stays 300 pixels wide if the text is 298 to 302 pixels wide at the first arrival (window 306 to 310). Before this commit the range was 298 to 300.

> **State:** R1 and R2 are repaired (tasks 24 and 25 in `todo.md`), each with examples that were red before. For R2 a picture without a width is not measured at all, which also covers an SVG. These last repairs were not reviewed again. The limit of C2 is in the backlog.

### R1 (medium, new, seen): the scroll position jumps while a wide picture is measured

- **Where:** `src/editor/images.js:86-88` (`maxWidth = 'none'`, then `offsetWidth`).
- **Cause (inferred):** without the limit a wide picture widens `.cm-content` during the forced layout. The paragraphs wrap less, the document gets shorter, and Chromium cuts `scrollTop` to the new end.
- **Input:** 30 long paragraphs, `![a](/images/1600x900.png)`, `end`. Window 600 x 500, scrolled to the bottom. An image file changes.
- **Seen:** `scrollTop` 4220 becomes 3923 (297 pixels up). 800x600: 276. 650x400: 180. With 3000x100 the first arrival jumps too (3911 becomes 3219). With `38fa6d3` nothing moves.
- **Not affected:** a picture that is not wider than the text, an SVG without a size, and a picture far from the end.
- **Repair, tried:** `.cm-content { min-width: 0; }` in `styles.css`. All jumps above are gone, and `npm test` stays green (1694 passed).

### R2 (low, new): a picture measured while the page has no width is stretched

- **Where:** `src/editor/images.js:90`.
- **Input:** `x ![a](/images/40x20.png)`, the picture arrives while `body` has `display: none`.
- **Seen:** `offsetWidth` is 0, so `fills` is true. After showing, the 40 x 20 picture is 1272 x 636, and it stays so. With `38fa6d3` it is 40 x 20.
- **Unproven:** that VS Code ever does this. A hidden webview that is kept normally keeps its layout.
- **Repair, tried:** `const fills = offsetWidth > 0 && Math.abs(offsetWidth - naturalWidth) > 2;`. `npm test` stays green.

### Texts

`spec.md`, the backlog entries and the state notes match the code. Two limits of this section (R1, R2) are not in them yet.
