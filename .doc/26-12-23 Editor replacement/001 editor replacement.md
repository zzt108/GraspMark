# Editor replacement (Milestone 1a)

User's request, 2026-12-23: "Milestone 1 (Safe files), Phase 1".

Input:

- `.doc/project-starting-spec.md`, sections "Editing block by block", "File safety and privacy" and "1. Safe files"
- `.doc/plans-issues.md`, notes under Milestones 1a, 1b and 1c

## Decisions

- 2026-12-23, user: Milestone 1 is split into 1a (block editing), 1b (outside changes, then the decision about CKEditor) and 1c (backups, web images after a click, small leftovers). Each is a feature with its own PR.
- 2026-12-23, user: three of five sketches go to critics: the view remembers the source of every block (A), comparison afterwards (B), an editor that works on the Markdown text itself (D).
- 2026-12-23, user: likes the idea of dropping CKEditor. A throwaway trial of CodeMirror 6 outside the repository comes first; the decision follows its result.
- 2026-12-23, user: a table may be edited as Markdown source, if it shows as a normal table again after the edit.
- 2026-12-23, user: after the trial, CKEditor is replaced with CodeMirror 6 in Milestone 1a, which is now called "Editor replacement". The decision about CKEditor at the end of 1b falls away.
- 2026-12-23, user: the toolbar and the shortcuts stay as they are, without underline. The table button inserts an empty table, the image button only the reference.
- 2026-12-23, user: line wraps are shown where the file has them.
- 2026-12-23, user: Enter starts a new paragraph and Shift+Enter breaks the line, as today; in a list Enter starts a new item, in code blocks and tables it is one new line.
- 2026-12-23, user: the feature uses Example Mapping. The rules in `spec.md` section 5 are approved: six new ones, the two round-trip rules become one, `View.LogoVisible` and `File.FrontMatterClosed` go.
- 2026-12-23, user: Adam Rose's credit stays. The README sentence becomes "Graspmark started as a fork of [vscode-markdown-wysiwyg](https://github.com/adamerose/vscode-markdown-wysiwyg) by Adam Rose and has been largely rewritten since.", followed by "Copyright 2022 Adam Rose", a copyright line for Tóth Zsolt Zsigmond, and the GPL sentence. The CKEditor paragraph is replaced by one line about CodeMirror (MIT).
- 2026-12-23, user: the findings of `spec-review.md` are accepted and go into `spec.md`. Enter in a quote starts a new paragraph inside the quote, as today.
- 2026-12-23, user: a numbered list is numbered again when an item is added, removed or moved. Embedded pictures (`data:`) are drawn again in 1c, together with web images; until then they show as source.
