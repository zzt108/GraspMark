# Four bugs where the formatted view meets VS Code

Decided by the user on 2026-12-27, after the backlog review. The entries are in `.doc/plans-issues.md`:

- "The second key of a VS Code shortcut is also typed into the text"
- "The switch of the view can close the tab of another file"
- Milestone 1d, "Newer text of the same length": only that "Send" and "Save" no longer overwrite newer text without a message. Joining the two texts stays in Milestone 1d.

The last bug was found during Phase 1, and the user took it into this package on the same day: the switch of the view closes a tab group whose only tab is switched, so a split window loses one half.

"Undo does not take the unsaved mark away" was part of the package at first. The user left it out on 2026-12-27, because the repair could throw away unsaved changes of another file (`spec.md`, section 1).

The corrections of the backlog that the user approved on the same day go into the first commit of this branch.
