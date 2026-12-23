# QA review: CKEditor upgrade (Milestone 0c)

Reviewed on 2026-12-23: `main...milestone-0c` at `93b358e`, compared with `spec.md`.

## Summary and verdict

**Good, with one repair recommended before closing (R1).** The new editor does what the spec asks. No case was found where it loses more than the old one.

| Check | Result |
| --- | --- |
| `npm run test:all` on `93b358e` | 555 passed, 26 known failures |
| `npm test`, lint, type check, on the same code before the commit | 320 passed, no errors |
| After the follow-ups | `npm run test:all`: 570 passed, 26 known failures; lint and type check without errors |
| Manual check | done by Claude from screenshots, not by the user; three findings repaired, see `manual-check.md` |
| Old and new editor side by side in Chromium | about 40 small cases, see below |

## Spec compliance

- [x] CKEditor 49.3.2 with the `GPL` key, built from `src/editor/`; the old package is deleted
- [x] Line wraps and hard breaks survive, also in bold text, links, tasks, quotes and copied text
- [x] Task lists, start numbers and the labels `plantuml`, `mermaid`, `json`, `js` survive
- [x] Shortcuts work, the quote included
- [x] The build runs when needed, stops when the installed CKEditor is the wrong one
- [x] The package holds only the listed files; the page's policy did not change
- [x] No Google font; existing samples, their baseline and `LICENSE.txt` did not change
- [x] The seven samples that were expected to pass now pass
- [ ] Task 12 asked for the user's own confirmation of the look. At the user's request Claude judged it instead.

## Findings

| No. | Severity | Finding | Proposal |
| --- | --- | --- | --- |
| R1 | Medium | The logo lies over the text area at the bottom right. Elsewhere scrolling helps, but the end of a long last line stays covered. Worked out from the positions in the screenshots, not seen with such a line. | Leave empty space below the last line |
| R2 | Low | In the dark theme the logo is a white patch. | Dark background and light text; CKEditor's documentation describes this |
| R3 | Low | No test notices when the logo disappears. That happened once in this milestone, and the free licence key requires the logo. | One rule in `View.feature`, together with R1 |
| R4 | Low | In a paragraph with a line wrap, Ctrl+3 to Ctrl+6 make a heading of the first line only once the file is read again. The old editor does the same. | Backlog |
| R5 | Low | Each keystroke writes the whole document again: 0.4 s at 100 KB, 1.8 s at 500 KB. The old editor needed 1.4 s and 34 s. | Backlog, Milestone 1 (editing block by block) |

No memory leak was found by reading the code: the new plugins register their listeners on the editor, which lives as long as its page.

## After the follow-ups

Checked on 2026-12-23, only the changes for the findings:

- **R1 fixed.** The cause was not quite as described: after scrolling, the end was already free; while typing, the browser scrolled only as far as the cursor, and the line stayed behind the logo. Now the editor keeps room below the cursor too. In the middle of a document the logo can still cover the end of a long line until the user scrolls.
- **R2 fixed.** Seen in the installed package in both themes. High contrast themes were not looked at.
- **R3 fixed.** Rule `View.LogoVisible`; its example for typing failed before the repair.
- **R4 and R5** are in the backlog.
- No new findings. No Phase 5 and 6 (user).

## Old and new editor compared

- Better: wraps, tasks, start numbers, several paragraphs in one list item, `2*3*4`, code labels.
- Same: joining lines with Backspace and Delete, Enter at a wrap, copy and paste, undo, Tab between table cells.
- Different and accepted: a bare web address becomes `[address](address)`; `~x~` becomes `~~x~~`, which means the same on GitHub.
- Time to open: 100 KB in 1.1 s (old 2.4 s), 500 KB in 4.9 s (old 42 s). One measurement each, and the times include starting the page.

## As-built design

No deviation from the diagrams in the spec. Added since its first version: the `---` underline of front matter in the writer, and the place of the logo.

```plantuml
@startuml
folder "src/editor" {
  [editor.js] as editor
  [lineBreaks.js] as breaks
  [markdownWriter.js] as writer
  [shortcuts.js] as keys
  [styles.css] as styles
}
[ckeditor5 49.3.2] as cke
[scripts/editorBuild.ts] as build
folder "dist (not in git)" {
  [editor.js + editor.css] as built
}
[Page of the formatted view] as page
[Extension host with Prettier] as host
editor --> cke
editor --> breaks
editor --> keys
editor --> styles
breaks --> writer
editor --> build : bundled by
build --> built
built --> page
page --> host : Markdown after each edit
@enduml
```

```plantuml
@startuml
participant "Host" as host
participant "Page" as page
participant "lineBreaks.js" as breaks
participant "markdownWriter.js" as writer
host -> page : text of the document
page -> breaks : Markdown
breaks -> page : view, wraps marked
page -> page : the user types
page -> writer : HTML of the view
writer -> page : Markdown, both kinds of break kept
page -> host : changed text
host -> host : Prettier, then into the document
@enduml
```
