# Test review: Images and leftovers (Milestone 1c)

Reviewed on 2026-12-25: `138b385..38fa6d3` on `milestone-1c`. All sabotage was done in a copy outside the repository. QA findings F1 to F12 are in `review.md` and are not repeated here.

## Summary and verdict

**The main paths are well guarded. Seven gaps of medium severity remain: a test stays green although the program is broken.** No defect in the program was found: every gap was tried or read against code that behaves correctly today.

- Well guarded: the one switch for web images, `no-referrer`, the side-by-side loop (F9), keeping the text in its place (F2), drawing again after loading (F1), reading of addresses.
- Weak: what happens after an image file changes (T2, T3), privacy details of the box and the switch (T1, T7), and the host side (T4, T5).
- Cheapest fix first: T6 is one row in a table.

Coverage is not measured in this project (see `CLAUDE.md`).

## Sabotage tried (fast tests)

One change at a time. "Red" means a test noticed. "Green" means no test noticed. The green ones, except "switch kept in `localStorage`", were also put in together and `npm test` stayed green (1643 passed).

| # | Change in the production code | Result | Note |
| --- | --- | --- | --- |
| 1 | `images.js`: no "size already known" check | red | the side-by-side examples |
| 2 | `images.js`: no `isConnected` check | green | no input found where the view goes wrong; not counted as a finding |
| 3 | `images.js`: no new drawing after the first arrival | red | |
| 4 | `images.js`: `eq` ignores the size | red | |
| 5 | `images.js`: `fills` always false | red | |
| 6 | `images.js`: `sizeOf` keeps the old `width`, `height` | **green** | T2 |
| 7 | `images.js`: no size is reserved | red | |
| 8 | `images.js`: size remembered per file, not per version | **green** | T2 |
| 9 | `images.js`: `updateDOM` never keeps the element | red | |
| 10 | `images.js`: `updateDOM` keeps the element of any address | green | only a short old picture; harmless |
| 11 | `images.js`: `updateDOM` never loads the new version | red | |
| 12 | `images.js`: a failure is not recorded | red | |
| 13 | `images.js`: the change counter does not count | red | |
| 14 | `images.js`: embedded pictures get the change number too | **green** | T3 |
| 15 | `images.js`: web pictures get the change number too | **green** | T3 |
| 16 | `images.js`: the change number replaces the query | green | a query means nothing for a local file |
| 17 | `images.js`: a click does not forget failures | red | |
| 18 | `images.js`: web images drawn without the switch | red | 16 tests |
| 19 | `images.js`: switch kept in `localStorage` | **green** | T7 |
| 20 | `images.js`: switch kept in the view state (`setState`) | **green** | T7 |
| 21 | `images.js`: box `eq` ignores the server | **green** | T1 |
| 22 | `images.js`: box `eq` ignores the action | green | two boxes with different actions never meet; harmless |
| 23 | `images.js`: no `no-referrer` | red | |
| 24 | `editor.js`: `imagesChanged` ignored | red | |
| 25 | `preview.js`: backslash escapes kept | red | |
| 26 | `preview.js`: `&amp;` not read | red | |
| 27 | `preview.js`: `<>` kept | red | |
| 28 | `preview.js`: no one-line check | red | |
| 29 | `preview.js`: address may come from the description | **green** | T6 |
| 30 | `styles.css`: no `height: auto` | red | |
| 31 | `imageAddress.ts`: `//server` check removed | red | unit tests only; no rule turns red, because the result is a harmless local file |
| 32 | `imageAddress.ts`: `//server` loaded as local | red | unit tests and `Privacy` |
| 33 | `imageAddress.ts`: `http:` counts as web | red | |
| 34 | `imageAddress.ts`: a folder address is allowed | red | |
| 35 | `pageHtml.ts`: `img-src * data:` | **green** | T10 |
| 36 | `package.json`: `check:page` is `echo skipped` | **green** | T8 |

Two more: without the guard in `notLoaded` all stays green (it only saves a drawing). With the F9 loop and `setAttribute('src', …)` in place of `picture.src`, only one of the three side-by-side examples turns red, because "no picture is loaded again" counts only the property.

## Findings

> **State after this review:** T1 to T11 are closed (task 22 in `todo.md`). Each new check was seen red with the change its finding describes, the slow ones in VS Code. For T11 the check reads the "when" clauses; the buttons are not clicked. T12: `spec.md` is up to date; the duplicated step stays, because a step text may occur only once in a scenario.

Severity: how likely a real fault goes unseen, and how bad it is. "Tried" means the change was made and the fast tests stayed green. "Read" means judged from the code, because it needs `npm run test:all`.

### T1 (medium, tried): no test checks that the box names the server it will ask

- **Where:** `src/editor/images.js:154`. No scenario changes an address under a box.
- **Change:** `other.server === this.server` taken out of `eq`.
- **Input:** `![a](https://example.com/a.png)` is shown, then another program changes it to `https://other.org/a.png`.
- **Seen:** the box still says `example.com`. A click asks `other.org`. Today the box says `other.org`.
- **Fix:** a scenario under `Privacy.WebImagesAfterClick` with an outside change, then "boxes name the servers". Cost: one new step, about 10 lines, 1 s.

### T2 (medium, tried): a changed picture of another size can be shown in the wrong size

- **Where:** `src/editor/images.js:79-81` and `:94`. The fast test of `View.ImageFollowsFile` gets the same picture again. It checks requests and the place of a line (`test/browser/editorPage.ts`, `changeImageFiles`). The `@slow` examples check only `naturalWidth` (`test/window/realVsCode.ts:323`), which is the size in the file, not on the screen.
- **Changes:** size remembered per file name; or the three `remove` lines of `sizeOf` taken out.
- **Input and seen:** a 40×300 file becomes 80×100: shown as 40×50. A 200×100 file becomes 40×300: shown as 1272×9540. Today both are right.
- **Fix:** the test server answers with another size after the change; assert the shown size. Cost: about 25 lines, 2 s.

### T3 (medium, tried): no test changes image files while an embedded or web picture is shown

- **Where:** `src/editor/images.js:56`.
- **Change:** `found.kind === 'local'` widened, so that `current()` also gets embedded or web addresses.
- **Input:** any image file in the workspace changes.
- **Seen:** every embedded picture disappears. A web image after the click is asked for again, as `a.png?graspmark=1`. Today neither happens.
- **Fix:** one scenario for each: after the change the embedded picture is still there, and the server was not asked again. Cost: about 15 lines, 3 s.

### T4 (medium, read): large parts of the watcher are not checked

- **Where:** `test/probe/hostCode.ts:475-505`, `test/support/imageFiles.check.ts`.
- **Own folder outside a workspace:** every write goes into `images/` or deeper, never beside the document. `const folders = [own]` changed to an empty list (`src/markdownEditor.ts:48`) keeps both checks green. Then a changed picture beside a loose document never shows.
- **File endings:** `a.png`, `b.JPG` and `c.svg` are written together and one message is expected. Any one of the three is enough. The other six endings are never written.
- **Deleted files:** no test deletes a file. `onDidDelete` (`:72`) can be removed.
- **Fix:** write beside the document; write the endings one after the other, each with its own message; delete one file. Cost: about 20 lines, some seconds in the slow run.

### T5 (medium, read): the folders that the page may read are not checked

- **Where:** `src/markdownEditor.ts:118-126`. The stand-in panel of the probe receives the options (`test/probe/hostCode.ts:83`) but no check reads them. All documents of the window test are in a workspace.
- **Changes that stay green:** `folders?.workspace` alone (a loose document shows no pictures at all); or the parent of the document's folder for a loose document (the page may read more than `spec.md` section 3 allows).
- Only a wider root **for a workspace** is caught, by `../../outside.png`.
- **Fix:** the probe records `localResourceRoots` for a workspace document and a loose one; a check compares them. Cost: about 25 lines, no extra start of VS Code.

### T6 (medium, tried): the row for an address in the description cannot fail

- **Where:** `test/features/Privacy.feature:125`, `src/editor/preview.js:290`.
- **Change:** the first `URL` of the image is taken, also one from the description.
- **Input:** `![https://example.com/b.png](/images/40x20.png)`.
- **Seen:** a box for `example.com` instead of the local picture. A click would load it. The row stays green: it only asks for "no request", and a box sends none. Its picture `images/40x20.png` is also missing in the test (the document is in `docs`), so nothing could show that it was drawn.
- **Fix:** add `| ![https://example.com/b.png](/images/40x20.png) | 1 | |` to the table of `View.ImageDrawn`. Tried: 1 picture today, 0 with the change. Cost: one line.

### T7 (medium, tried): "the switch is never saved" cannot be seen by the test

- **Where:** `test/features/steps/Privacy.steps.ts:62-65`. "Closed and shown again" opens a new browser context without a saved state.
- **Change:** the switch is kept with `setState` or in `localStorage`.
- **Seen:** all green. With `setState`, VS Code gives the state back when it restores the view, and web images would load without a click.
- **Fix:** the step passes the saved state of the first page (`openEditorPage` already takes it) and keeps the same browser context. Cost: about 15 lines.

### T8 (low, tried): the build check can be emptied

- **Where:** `package.json:87`, `test/features/steps/Package.steps.ts:233`.
- **Change:** `"check:page": "echo skipped"`. The examples call `tsc` themselves, and the scenario only checks that each build starts with `npm run check:page`.
- **Fix:** the scenario also asserts that `check:page` runs `tsc -p tsconfig.page.json`. Cost: 2 lines.

### T9 (low, read): "shows as Markdown" in VS Code means only "no loaded picture"

- **Where:** `test/features/steps/View.steps.ts:211`, `test/window/realVsCode.ts:323` and `:337`.
- A broken picture, a line that was not drawn, or a picture that needs more than the fixed 1000 ms all give width 0 and pass. This holds for `later.png` and `../../outside.png`.
- **Fix:** also read the text of the view and expect the Markdown of the two addresses. Cost: about 8 lines.

### T10 (low, tried): no test checks `img-src`

- **Where:** `src/pageHtml.ts:38`. `test/support/pagePolicy.check.ts` checks scripts and styles only.
- **Change:** `img-src * data:` stays green. `imageAddress.ts` still blocks `http:`, so only the second line of defence is unguarded.
- **Fix:** one check that an `http:` image element put into the page is blocked. Cost: about 10 lines.

### T11 (low, read): the switch for `.md` files is checked only by key

- **Where:** `package.json:57`, `:62`, `:67`. The `SKILL.md` scenario uses Ctrl+Shift+E. The three title bar buttons can lose `resourceExtname` without a red test. A file ending in `.MD` is not tried either.
- **Fix:** a fast check that all five `when` clauses hold the same condition. Cost: about 10 lines.

### T12 (low): texts

- `spec.md` section 5 does not list the examples added after the QA review: pictures drawn again, wide picture, drawing without a size, side by side, list and quote (`View.ImageDrawn`); the text keeps its place (`View.ImageFollowsFile`); `&amp;`, the failed box, the referrer step (`Privacy.WebImagesAfterClick`). "Every build starts with the check" is missing too.
- Duplicated step: "the picture is there again" (`View.feature:377`) says the same as "the view shows 1 pictures".
- **Fix:** about 10 minutes.

## Other checks

- `.doc/rules-overview.md` matches the feature files (the `Meta` tests are green).
- The rule descriptions in `spec.md` section 5 match the feature files word for word. The examples differ, see T12.
- Vocabulary and declarative steps: nothing else to report.
- Silent green through edge whitespace, culture or `null`: none found. The empty address has its own rows.
- Fixed waits: the "no request" steps wait 500 ms and 200 ms. That is acceptable for a negative check. The window test is in T9.
- Pasting: the `@slow` example fails when nothing is pasted. An ordinary paste would also give plain text, because the editor takes only the text. For the user the result is the same, so this is no finding.

## Not checked

- `npm run test:all` was not run. The slow tests have not run on `38fa6d3`. T4, T5, T9 and T11 and all `@slow` examples were judged by reading.
- Host sabotage (watcher, readable folders, `isMarkdown`, `when` clauses, `plainPaste`) was not run.
- Sabotage of the test code itself and of tests of earlier milestones.
- Coverage (not measured in this project), macOS and Linux.

## Test results

| Command | Where | Result |
| --- | --- | --- |
| `npm test` | copy of `38fa6d3` | 1643 passed, 329 skipped (slow ones), 0 failed, known failures: 0; 58 s |
| `npm test` with the green sabotages together | copy | 1643 passed, 329 skipped |
| `npm run test:all` | not run | |

## Re-review after follow-ups

Commit `09a6b02`, reviewed on 2026-12-25.

- **T1 to T11: closed.** Each new check looks at the thing its finding describes. No way to pass for the wrong reason and no flaky step was found. This is from reading; the sabotage was not repeated.
- **T12: closed**, as the note above says.
- **New, low (closed, task 24 in `todo.md`):** no example guards the scroll position while a picture is measured (finding R1 in `dry-solid.md`). All fast tests are green with R1 present. An example needs long paragraphs, a picture wider than the text near the end, the view scrolled to the bottom, then a changed image file.
