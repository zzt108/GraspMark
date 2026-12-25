# Outside changes (Milestone 1b)

Input: `.doc/plans-issues.md`, Milestone 1b, and `.doc/project-starting-spec.md`, sections "File safety and privacy" and "1. Safe files".

- An outside change appears within one second, typing afterwards keeps both changes, and the user sees both versions of a conflict. Also for two formatted views of one document.
- Every formatted view refreshes when any file is saved.
- Accepted in Milestone 0b: a save in the few milliseconds between the start of a page that is loaded again and its `initialized` message can still give it an older text.
- Issue "An unsaved outside change does not reach the formatted view": known failure in `View.OutsideChangeShown`.
- Issue "The cursor can jump to the start after a save": seen with the old editor in 1 of 2 trials, cause not known.
- Issue "Smaller rough edges": the cursor jumps and undo loses the typing when a formatter adds a line next to the cursor's line and changes that line, or when a save trims more than 1,000 lines.

## Decisions (user, 2026-12-24)

- All 13 findings of the spec review are accepted. After a conflict nothing is asked: both texts stay. A deleted line and spaces at the end of a line do not count as a text of their own.
- The page joins typing and outside changes (idea A in `roast.md`), not a ready-made package.
- Unsaved changes and a file that changed on disk are joined automatically, and the user is asked only if both changed the same part. This is a milestone of its own, after the backups, because the unsaved text has to be thrown away for a moment.
