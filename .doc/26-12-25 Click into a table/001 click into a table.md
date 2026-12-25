# A click into a drawn table puts the cursor in another place

User, 2026-12-25: bad for selecting and for editing. Taken from the backlog (`.doc/plans-issues.md`, "Issues").

- **Actual:** the cursor lands somewhere else in the cell than where the mouse was clicked.
- **Expected:** the cursor lands at the letter that was clicked, and dragging selects from there.

What was measured is in `facts.md`.

## Decisions

- 2026-12-25, user: two designs go to the critics. A: the table turns into its source when the mouse button is released. D: the table stays a table until something is typed. Left out: only the click made exact (B), the source on the press (C), writing in the cells (E, stays in the backlog).
- 2026-12-25, user: the page scrolls so that the clicked line stays under the mouse when the source appears.
- 2026-12-25, user: dragging also works over the edge of a table, in both directions.
- 2026-12-25, user: the behaviour gets a rule with examples.
- 2026-12-25: copying stays as it is and gives the Markdown source. A click beside the text of a cell or into an empty one goes to the nearest place in the cell's text.
- 2026-12-25, user, after the critics: A is built. The wording and the ten examples of the rule `View.TableClicked` are approved.
- 2026-12-25, user: the specification is approved and gets a review (Phase 1b). No test reader for the brief.
- 2026-12-25, user, after the review: all findings are accepted. The right button also shows the source, with the cursor at the letter. The examples 8 and 9 get harder tables, and 11 is new.
