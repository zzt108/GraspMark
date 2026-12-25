# QA review: Images and leftovers (Milestone 1c)

Reviewed on 2026-12-25: `138b385..c93f609` on `milestone-1c`. `138b385` is `origin/main`. The local branch `main` is older (`214f5be`), so `git diff main...HEAD` also shows Milestones 1a and 1b, which are not part of this review.

## Summary and verdict

**Fix F1 and F2 before closing.** The rest does what `spec.md` says.

- Privacy holds: no address tried here left the page before the click, and no file outside the folder could be read.
- The text of the document is not changed by images. All tests are green.
- The bug "a click below a picture lands in the wrong line" is only fixed for the first time a picture is drawn (F1). It was seen again in VS Code.
- When any image file in the workspace changes, the view can jump to another place (F2).

## Test results

| Command | Result |
| --- | --- |
| `npm run lint` | passed |
| `npm --prefix test run typecheck` | passed |
| `npm run check:page` | passed |
| `npm test` | 1588 passed, 326 skipped (slow ones), 0 failed; 40 s |
| `npm run test:all` | 1917 passed, 0 failed, known failures: 0; 106 s |

### Why the fast tests take 40 seconds

Milestone 1c did not cause it. The commit before it (`138b385`), measured in a copy on the same computer, takes 36 s.

- Test files run side by side, but the examples inside one file run one after the other. So the run takes as long as its slowest file: `View.steps.ts`, 39 s now and 35 s before.
- This milestone added 5.7 s to that file (`View.ImageDrawn`). `Privacy.steps.ts` grew from 3.5 s to 19 s, mostly fixed waits (500 ms and 200 ms for each example), but it runs beside the View file and does not make the run longer.
- To make it faster, split `View.steps.ts`. The "about 10 seconds" in `CLAUDE.md` is out of date (F7).

## Compliance checklist

| `spec.md` | Result |
| --- | --- |
| 1: images from the computer and embedded ones are drawn | yes |
| 1: web images after one click for the whole document | yes |
| 1: no backup; README says how to get an older text back and what Local History does not hold | yes |
| 1: reference, `<img>`, table, several lines and `http:` stay source | yes |
| 2: affected files; no new package | yes |
| 3: every row of the table of addresses | yes, with a unit test for each row |
| 3: text cannot turn a local address into one from the web | yes |
| 3: only `images.js` creates an `<img>` with an address, with `no-referrer` | yes, but no test fails when `no-referrer` is removed (F5) |
| 3: source while the cursor touches the image; a click puts the cursor there | yes |
| 3: after loading, the lines are drawn and measured again | **only the first time (F1)** |
| 3: a picture that cannot be loaded shows its source | yes |
| 3: box with description, server and text; one switch, never saved | yes |
| 3: text and undo history do not change | yes. Tried by hand: typed, clicked the box, changed image files, then undo and redo |
| 3: policy `img-src data: https:`, the rest unchanged | yes |
| 3: the page may read the workspace folder, or the document's own folder | yes, both tried in VS Code |
| 3: watcher, 200 ms, one message without a path, new number at the address | yes |
| 3: the watcher ends with the view | yes, `imageFiles.check.ts` |
| 3: `check:page` runs first in `webpack` and `package` | yes |
| 4: "they can flicker" after a change | **more than flicker: the view jumps (F2)** |
| 4: no address in a log | not by our code; VS Code writes one in a rare case (F3) |
| 4: the clipboard is put back | yes, from reading the test |
| 5: all rules and examples exist | yes |

## Findings

### F1 (medium): a click below a picture still lands in the wrong line when the picture is drawn again

- **Where:** `src/editor/images.js:31` and `:65`. `ended` does nothing when the address is already in `loaded`. A picture that is drawn a second time therefore counts as loaded before it has arrived, and nothing measures the lines when it does.
- **Input:** `![a](pic.png)` (300 pixels high), then the lines one, two, three, four, five. Click the picture, so that its Markdown shows. Wait 15 seconds. Click "two": the picture is back. Click the end of "three" and type `X`.
- **Expected:** `threeX`. **Seen:** `X` in the last, empty line of the document.
- **In VS Code 1.151.1:** wrong in 2 of 3 trials with these steps (table below). It seems to depend on whether the browser still holds the picture.
- **In the page of the fast tests:** every time, by mouse and by keyboard, because there nothing is kept.
- **Proof of the cause:** in a copy where every `load` event asks for a new drawing, the same steps give `threeX`, and the 85 fast tests of `View.Image...` stay green.

| Trial in VS Code | Result |
| --- | --- |
| Markdown shown for 0.6 s (5 times) or 5 s (once) | right line |
| Markdown shown for 15 s (3 times) | wrong line twice, right line once |
| Picture scrolled away for 15 s and back (2 times) | right line |

- **Bug class:** the check exists (`View.feature:357`) and is good for the first drawing: without the fix it fails (tried). It does not cover the second drawing. One more example closes the gap: click the picture, click "two", wait for the picture, click "three", type.

### F2 (medium): the view jumps when any image file in the workspace changes

- **Where:** `src/editor/images.js:35-38` and `:49-54`; `src/markdownEditor.ts:118`. Each change gives every local picture a new address. Each picture is taken out and an empty one takes its place until the file has loaded, so the text above and below moves.
- **Input:** six pictures, each about 300 pixels high, with a line `p0` to `p5` above each. Scroll until `p3` is in the middle. Another program writes `docs/unrelated.png`, which the document does not use.
- **Seen in VS Code:** the scroll position went from 900 to 338. `p1` stood where `p3` had been a moment before. In Chromium, with pictures that arrive after 150 ms, it went from 900 to 1178.
- **Why it matters:** Claude Code, a build or a Git command that writes images makes the text move away while the user reads. The spec accepted flicker, not a jump.
- **Ways out:** keep the old picture until the new one has loaded; or keep its height for that time; or tell the page which file changed, so that only its pictures are drawn again.

### F3 (low): VS Code writes the path to its log when an image address names a folder

- **Where:** `src/imageAddress.ts:52-56` gives any address inside the folder to VS Code.
- **Input:** `![a](docs/)`, or a folder that is called `x.png`.
- **Seen:** `renderer.log` of VS Code: `[error] Webview.loadLocalResource - Error using fileReader. requestUri=file:///c%3A/.../work/docs/`. So a path and an address of the document are in a log file on the computer.
- A missing file and a file outside the folder are not logged at the normal log level.
- `Privacy.NoDocumentTextInLogs` has no example with an image. An address that ends with `/` could count as "none"; a folder with the name of an image would still be logged.

### F4 (low): `&amp;` in an address is not read as `&`

- **Where:** `src/editor/preview.js:275` and `:287`. Only backslash escapes are taken out, no HTML entities.
- **Input:** `![a](https://example.com/a.png?x=1&amp;y=2)`, then a click on the box. **Requested:** `...?x=1&amp;y=2`. Markdown means `...?x=1&y=2`. The same holds for a file `a&b.png` written as `a&amp;b.png`.

### F5 (low): no test fails when `no-referrer` is removed

- **Where:** `src/editor/images.js:87`. The line was removed in a copy: all 180 fast tests of `View.Image...` and `Privacy` stayed green. `spec.md` section 3 says "always".

### F6 (low): an image from the web that failed once is not tried again

- **Where:** `src/editor/images.js:46`. After one failure, for example without a network, the address stays in `failed` and its Markdown shows until the view is closed. There is no box to click again. The README does not say so.
- Local pictures are tried again after any change of an image file.

### F7 (low): texts that are out of date or in the wrong place

- `CLAUDE.md:25`: "about 10 seconds" for the fast tests; it is about 40. `CLAUDE.md:26` and `:30`: "about 90 seconds" for the slow ones; it was 106.
- `test/probe/observations.ts:80`: the comment of `SentText` now stands above `ImageFilesChanged`.

### F8 (low, from reading only): a document outside a workspace makes VS Code watch its whole folder

- **Where:** `src/markdownEditor.ts:42` and `:99`. The watcher includes all folders below. For a file that lies directly in the user's home folder this is the whole home folder, and the page may read images from all of it. `spec.md` section 3 allows this; section 4 names only large workspaces. The cost was not measured.

## Security and privacy: what was tried

- In VS Code these did not show a file outside the workspace: `../outside.png`, `..%2foutside.png`, `..%5Coutside.png`, `%2e%2e/outside.png`, `docs/..%2f..%2foutside.png`, `/..%2foutside.png`. A document outside a workspace showed the picture beside it and not the one in the folder above.
- Server names without a protocol (`//server`, `\\server`, `/\server`, with a tab inside) count as web and wait for the click. `file:`, `C:/`, `C:\`, `javascript:`, `blob:` and `data:text/html` are never loaded.
- Drawing web images without the switch turns 17 fast tests red (tried). Taking out the check of the server in `imageAddress.ts` left the `Privacy` tests green, because `//example.com/a.png` then became the harmless `a.png` in the workspace; the unit tests expect "web" there, but were not run against it.
- `script-src`, `style-src`, `font-src` and `default-src` are unchanged. The addresses of the folders are escaped in the HTML (`src/pageHtml.ts:20`).
- An embedded image of 3 MB: about 45 ms for each typed letter, 1 MB: 15 ms (measured in Chromium through Playwright). A text of 1 MB without an image: 13 ms.

## Recommended follow-ups

1. F1: ask for a new drawing at every `load` event, and add the example for the second drawing.
2. F2: keep the place of the text when image files change, and add an example that compares the scroll position.
3. F5: one check for `no-referrer`. F7: correct the texts.
4. F3, F4, F6, F8: decide, or put them into the backlog.

## Manual check

None ran; `spec.md` section 5 says none. The two screenshots `test/out/images-before.png` and `images-after.png` were looked at: local, embedded and list pictures, two boxes, the missing file and the `http:` image look as section 3 describes. They do not show F1 or F2.

## Not checked

- A web image loaded after the click inside VS Code: only the box was seen there; the click was tried in Chromium with answers from the test.
- Remote workspaces (SSH, WSL), several workspace folders, a document directly in the root of a drive, network folders. For a remote document outside a workspace no local image is drawn (`src/markdownEditor.ts:35`).
- An image folder that is renamed as a whole: the watcher waits for files, and may not hear of it.
- Two formatted views of one document with images. From reading: each view has its own watcher and its own switch.
- Typing with an input method (IME) while a picture loads.
- macOS and Linux.
- The sabotage checks "number not added after a change" and "`plainPaste` ignored by the host": they need the slow tests, which ran only once.

## As-built design

The decision flow matches the diagram in `spec.md`. The deviations are marked.

```plantuml
@startuml
title As built: how an image in the text is shown

start
if (One line, and an address\nin the Markdown?) then (no)
  :Show the Markdown;
  stop
else (yes)
endif
if (Is the cursor in the image?) then (yes)
  :Show the Markdown;
  stop
else (no)
endif
switch (Which address?)
case (embedded or\non the computer)
case (https)
  if (Clicked since the view was opened?) then (no)
    :Show a box with the name of the server;
    stop
  else (yes)
  endif
case (anything else)
  :Show the Markdown;
  stop
endswitch
if (Has this address failed before?) then (yes)
  :Show the Markdown;
  note right: Not in the spec diagram.\nF6: a web image is not tried again
  stop
else (no)
endif
:Load the picture;
if (Loaded?) then (yes)
  :Show the picture;
  if (First time for this address?) then (yes)
    :Draw and measure the lines again;
  else (no)
    :Nothing is measured;
    note right: F1: a click can land\nin the wrong line
  endif
else (no)
  :Show the Markdown;
endif
stop
@enduml
```

```plantuml
@startuml
title As built: an image file changes on disk

participant "Other program" as P
participant "Watcher\n(markdownEditor.ts)" as W
participant "Page\n(images.js)" as I
participant "VS Code\n(files of the page)" as V

P -> W : writes any image file in the folder
W -> W : collects for 200 ms
W -> I : imagesChanged, without a path
I -> I : next number
loop every local picture in the drawn part
  I -> V : address?graspmark=number
  note right of I : F2: the old picture is gone until\nthe new one is there, the text moves
  V --> I : picture
end
@enduml
```
