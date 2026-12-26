# Design options: where the Send button is

In all three, the toolbar can be hidden with an item in the status bar of VS Code, and a setting remembers it. The states and texts are those of `facts.md`.

## Idea A: floating button

- In a question file a small button "Send" floats over the text in the lower right corner of the view, about 12 px from the edges. It takes no row. In other files there is nothing.
- It stays there while the text scrolls. The end of the text gets extra empty room, so that the last line can be scrolled above the button.
- "Not sent yet" is not written out: the button "Send" alone says it, with the text as its tooltip.
- After a click it grows to the left into a small box: "Sending in 4" with "Undo". Escape works as today.
- "Sent" shows for 3 seconds as a small box and then leaves only a small check mark.
- A failure, "changed after sending" or "not saved" shows as a box with its text and button until it is solved. A long text wraps, at most 320 px wide.
- State, countdown and clicks stay in the page, in `SendBar`. Only the frame around them changes: from a CodeMirror panel to an element over the text.
- Two views of one file have a button each, as today.

## Idea B: status bar of VS Code

- While a formatted view of a question file is active, the status bar has the item "Send" on the right, beside the item for the toolbar. The page itself shows nothing.
- After a click the item says "Sending in 4 - Undo", and a click on it stops the countdown. Then it says "Sent" with a check mark.
- A failure, "changed after sending" or "not saved" gives the item the warning colour and a short text. Because the item has no room for a long text, the bar at the bottom of the page appears for that time, with the full text and the button.
- When the user goes to another file, the item disappears. The countdown goes on, as today.
- The countdown and the state stay in the page. The page tells the host each new state, and the host sends the clicks to the page of the active view.
- When the status bar is hidden, for example in Zen Mode, there is no "Send". The command "Graspmark: Send" in the command palette does the same.

## Idea C: on the toolbar

- In a question file the button "Send" is at the right end of the toolbar row, with the state in front of it: "Not sent yet [Send]", "Sending in 4 [Undo]", "Sent".
- It takes no row of its own while the window is wide enough. In a narrow window the toolbar wraps, and Send can come into a second row.
- A long text, for a failure or "not saved", appears in the bar at the bottom of the page until it is solved.
- With the toolbar hidden, only the button stays: it floats over the text in the upper right corner, without a row.
- State, countdown and clicks stay in the page, in `SendBar`, which is shown inside the toolbar or alone.

# Results of the critics

Each idea had a critic of its own (2026-12-26). What holds, in short:

| Idea | Fatal | Serious |
| --- | --- | --- |
| A, floating | none | The box with a long text covers what the user types; the cursor can be under it; notifications of VS Code may cover it (assumed) |
| B, status bar | Zen Mode hides the status bar, and then neither the countdown nor "Undo" is in view | A double click is "Send" and then "Undo"; a click can be late; a failure shows in two places; needs slow tests |
| C, toolbar | none | With a hidden toolbar "Sent" and the countdown are lost; the row wraps and the text jumps; the button covers the first line; far from the done box |

Not accepted: "`Send.*` says 'Not sent yet', so the idea breaks the rules". The rules change on purpose here.

# The fixes

**Shared by all three:**

- The control outside the bar is only the button "Send", without any state text, and only while the state is "Not sent yet". It never means "Undo" or "Save".
- Every other state that the user has to see is shown by one place, the bar at the bottom of the page, as decided in round 1: the countdown with "Undo", "Sending", each failure, "changed after sending", "not saved". While the bar is there, the button "Send" elsewhere is away or does nothing. So there are never two places to press.
- "Sent" stays in the bar for 3 seconds. Then the bar goes, and a ticked done box in the text shows that it was sent.
- The page is the only one that decides. It ignores a "Send" when it is not in the state "Not sent yet" (or in a failed or changed state), so a double click or a late click does nothing.
- The status text for screen readers stays in the page at all times in one element, also when the bar is not visible.

**A:** only the small button floats, about 60 by 26 px. The editor gets scroll margins, so that the cursor is never under it, and empty room at the end.

**B:** the item says "Send" and, after sending, "Sent" (without a command). In Zen Mode, or with the status bar hidden, two ways are left: the command "Graspmark: Send answers" in the command palette, and a click on the done box itself, which brings up the bar with "Save", as today. The item belongs to the active formatted view; it is hidden when none is active. A click goes to the page of that view.

**C:** the button is at the right end of the toolbar row, without state text, so the row does not change its width. With the toolbar hidden, the button floats as in A, in the lower right corner.

**Setting:** the page can also show the bar at all times, as today (`always`), because that is the same bar without the hiding.

# Check of the fixes

A new critic checked them (2026-12-26). No fatal flaw is left; B holds best.

- **Shared, to solve in the spec:** the bar takes the lowest 36 px of the view when it comes, so it can cover the line that is being typed, or the done box that was just clicked. After it appears, the view scrolls so far that the cursor or the clicked box stays in view. "Sent" for 3 seconds comes only after a sending in this view, not when a sent file is opened.
- **A and C with a hidden toolbar, serious:** the floating button lies where "Undo" of the bar appears, so a slow second click stops the countdown. It needs the pause of half a second that "Undo" and "Save" have today.
- **B, minor:** the item must be away in files without a done box. Its text in each state has to be fixed: "Send" with a click only in the states where sending is possible, else "Sending" or "Sent" without a click. In Zen Mode the way over the done box has no countdown. With two views it follows the active one.
- **C, minor:** the button keeps its room in the row while it is away.

Dropped before the critics, by the user: the end of the file, the line of the done box.
