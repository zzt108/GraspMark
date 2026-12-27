# Facts: unsaved changes

"Tried" and "read" as in `../26-12-27 Shortcuts, switch and send/facts.md`. The older trials are in `../26-12-24 Outside changes/facts.md` (2, 3, 9, 10) and its `roast.md` (E).

## Today

- Tried: with unsaved changes VS Code does not load the newer file and gives no event. It refuses the save, with the buttons "Compare" and "Overwrite".
- Tried: if the newer text has the same length, or the time of the file is not newer, VS Code does not notice it, and Ctrl+S overwrites it without a message. "Send" and "Save" of Graspmark no longer do this since PR 13.
- Read (`src/saveState.ts`): Graspmark looks for newer text only while the done box is ticked and the document is unsaved, or before "Send" and "Save". In a file without a done box it says nothing.
- Joining two texts line by line exists (`src/outsideChange.ts`). It needs the last common text; `SaveState` keeps it as `loaded`, which is not known if the document was unsaved before the view was opened.

## Limits

- Tried: after a "revert" the joined text can be written and saved (4 to 22 ms). The command takes no file and works on the active tab. If the user changes the tab at that moment, another file can lose its unsaved changes.
- On 2026-12-27 the user left out the repair of the unsaved mark after undo because of this same risk. The decision for automatic joining (2026-12-24) is older.
- No document text in logs.

## Ideas, not tried

- `onWillSaveTextDocument` lets an extension change the text before a save. So text that VS Code does not notice could be joined at Ctrl+S and at automatic saving, without a "revert". To try: whether this also works with automatic saving, and at closing a tab.
- A copy of all unsaved texts before the "revert", to put back what was lost.

## Decided by the user, round 1 (2026-12-27)

- A button "Merge" joins the two texts, not the program by itself. Asked again in round 2, because its reason, the risk of the "revert", is gone.
- If both changed the same line, both lines stay, without a question.
- Ctrl+S and automatic saving are protected too, if the trial works. It did.
- The bar tells of newer text in every Markdown file, not only in question files.
- The feature has rules with examples.

## Trial: joining at the save, without a "revert" (2026-12-27)

VS Code 1.151.1 in portable mode, a throwaway extension, one run, plain-text editor, local disk. The document had an unsaved letter, and another program wrote the file. `onWillSaveTextDocument` put the other text into the document. "Reset" means: it also set the time of the file back to before the last loaded one.

| # | Newer text in the file | Handler | Result |
| --- | --- | --- | --- |
| 1 | same length | none | overwritten without a message, as today |
| 2, 3 | same length; older time | joins | saved, both changes in the file |
| 4 | same length, automatic saving | joins | saved, both changes in the file |
| 5 | noticed by VS Code | joins | refused; the document has both, the file is untouched |
| 6 | noticed by VS Code | joins, reset | saved, both changes in the file |
| 7 | as 6, after a refused save | joins, reset | saved, both changes in the file |
| 8 | as 6, automatic saving | joins, reset | saved, both changes in the file |
| 9 | as 7, automatic saving | joins, reset | no save: after a refused save VS Code does not save by itself until the user saves |
| 10 | as 6, a third program writes after the reset | joins, reset | refused; the text of the third program is untouched |

So no "revert" is needed, no other tab can be hit, and VS Code still guards against a write in the last moment.


## Trial 2: who writes the joined text into the document (2026-12-27)

Same setup, one run, a formatter that adds a line at the end. All cases have newer text that VS Code notices, except 16. "Itself" means: the handler puts the text into the document with an edit of its own and sets the time back after that.

| # | Join | Result |
| --- | --- | --- |
| 11 | already before the save, the handler only sets the time back | saved, both changes in the file |
| 12 | itself | saved, both changes in the file |
| 13 | itself, the user types during the handler | saved, both changes and the typing in the file |
| 14 | returned to VS Code as text edits, the user types during the handler | **the text of the other program is overwritten without a message** |
| 15 | itself, with format on save | saved, both changes and the line of the formatter in the file |
| 16 | itself, same length | saved, both changes in the file |
| 17, 18 | as 11 and 12, with automatic saving | saved, both changes in the file |

In 14 VS Code drops the returned edits because the document has changed, but it still saves, and the time of the file was already set back. So the handler must write the text itself, and set the time back only when the document holds the text. The edit took 1 to 3 ms. The file watcher of VS Code told of the change after 113 to 147 ms.

Not tried: the formatted view, "Save" in the question at closing a tab, network drives.

## Decided by the user, round 2 (2026-12-27)

- The new text appears by itself next to the unsaved text, as today with saved text. There is no button "Merge". This replaces the first point of round 1; the reason for the button, the risk of the "revert", is gone.

## Decided by the user, round 3 (2026-12-27)

- The spec was not approved as it was: if the last common text is not known, a message alone is not enough. The bar offers a button "Merge" in this case. The rest of the spec got no remark.
- No test readers in Phase 1.

## Decided by the user, round 4 (2026-12-27)

- The spec and the brief with the button "Merge" are approved. The spec review (Phase 1b) may start.

## Decided by the user, round 5 (2026-12-27), after the spec review

- Ctrl+S and automatic saving before the click on "Merge" always merge by themselves, if the file has changed since the view was opened. The price is accepted: doubled or returned lines can be saved without a click.
- All other proposals of `spec-review.md` are accepted. Phase 2 may start.
