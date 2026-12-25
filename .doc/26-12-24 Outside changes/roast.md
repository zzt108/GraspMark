# Design options: outside changes

Five critics (2026-12-24): one for each of three ideas, one for the fixes, one for joining with the file on disk. "Fixed" means fixed in the design, nothing is built.

## A. The page joins (recommended)

The host sends every foreign change to the page at once, with a counter. It writes a text from the page only if the page knew the newest foreign change. Otherwise the page moves its unwritten typing over the new text (`ChangeSet.map`) and posts again.

| Finding | Severity | Answer |
| --- | --- | --- |
| Two edits of one word are joined into a mix that nobody wrote | fatal | Fixed: line by line, as git does. If both changed the same line, the outside line stays and the user's line is put below it, as an edit that undo takes back. Deleted lines count as changed. Exception: only spaces at the end of the line changed |
| The change event does not say who wrote | serious | Fixed: the host compares the document with the text it is writing. A write of one view is foreign for the other view |
| The number of the last written edit rises too late, typing could be applied twice | serious | Fixed: it rises at the event. The page keeps the texts it posted until they are confirmed, and compares a foreign text with the right one |
| An out-of-date write shows the error for refused edits | serious | Fixed: a third result, "out of date", without a message. That VS Code refuses such a write was seen (`facts.md`, 5) |
| One waiting text for all views: the text of one view is lost | serious | Fixed: one waiting text per view |
| Events without a change | serious | Fixed: ignored (`facts.md`, 6) |
| View closed within the milliseconds in which its text is out of date: the last letters are lost | minor | Open |
| Whole text for every key in a plain-text editor beside it | minor | At most one text every 50 ms |

The last form of the fixes was not given to another critic. The spec review (`spec-review.md`) then replaced `ChangeSet.map` by joining three texts line by line; `spec.md` has the final form.

## C. `@codemirror/collab`

The same principle from a ready-made package: the host numbers all changes, the pages send theirs. Needs the same fixes for conflicts, authors and refused writes. In addition:

- The host needs its own copy of the text with `\n`, and has to convert every position. One mistake damages every later write (serious, open).
- VS Code reports a change on disk as one large replacement (`facts.md`, 7), so our own comparison is still needed.
- A new package, CodeMirror in the host, and all messages and their tests written again.

## B. The host joins: dropped

- While the user types without a pause, the page goes on without the outside change. Each letter has to be joined again, and letters can land on the wrong side of the outside text.
- An outside change shows only when the user stops typing, against the limit of one second.

## D. Always ask: dropped before the critics

Typing afterwards has to keep both changes without a question.

## E. Join unsaved changes with the file on disk (wanted by the user)

The last saved text, the unsaved text and the file are compared line by line. No common line: joined. Otherwise the user is asked. To write the result, the unsaved text has to be thrown away for a moment ("revert"), or VS Code refuses the next save.

| Finding | Severity | Answer |
| --- | --- | --- |
| The last saved text goes stale after VS Code reloads the file, or takes in a change nobody saw | fatal | Fixed: it is the document's text whenever the document has no unsaved changes. If it is not known for certain, the user is asked |
| A second change on disk between reading and reverting is lost | fatal | Fixed: the join uses the text that the revert brought, not the one read before |
| The revert works on the active tab only. If the user changes the tab in those milliseconds, another file loses its unsaved changes | serious | Open. Can be made smaller: check directly before, copies of all unsaved texts, put back |
| View not active: no join until it is active again | serious | Accepted: until then the file is protected by VS Code, as today |
| Keys typed in a plain-text editor beside it during the join | serious | Open, a few milliseconds |
| Auto save writes the joined text at once | serious | Accepted: that is what the setting asks for |
| File deleted, replaced or half written | serious | Open, for its own specification |
