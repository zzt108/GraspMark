# The Send button: ideas and critics

Dropped by the user: C, a button in the toolbar without a sign in the file (can tick the wrong box in any task list); D, VS Code's own title button and notification (far from the text); E, a direct connection to Claude (needs a bridge; later).

## Common to A and B

1. Claude ends the question file with the line `- [ ] **Kész, mehet** <!-- graspmark:send -->`. The HTML comment is the sign that this file can be sent, and that this box is the done box. Without a sign nothing of the feature is shown. With more than one sign the last one counts; a sign inside a code block does not count.
2. The state comes from the text: box empty = waiting, box ticked = sent. So it is right after closing and opening the file, and also when somebody ticks by hand.
3. "Send" starts a countdown of 5 seconds in the page: "Sending in 5… Undo". Nothing in the file changes. The same button place holds "Undo".
4. Undo, Escape, or a change of the text by the user stops it. A change from outside (Claude writes the file) stops it too.
5. At zero the page ticks the box as one normal change and asks the host to save. The host waits until this change is in the document, then calls `document.save()`. On success: "Sent". On failure the box is emptied again and the view says "Not saved", with "Send" offered again.
6. A change by the user after sending shows "Changed after sending. Claude may not have seen it." with "Send again", which saves and leaves the box ticked. After opening the file anew this warning is gone, because it is not kept in the file.
7. Closing the view during the countdown sends nothing.
8. A tick by hand and Ctrl+S work as today.

## A. The button in place of the done box (axis: inside the text)

- The line of the done box is drawn as: the button "Send", then the line's own words. The box itself is not drawn.
- With the cursor in this line the view shows its Markdown source, as it does for other lines, and the button is gone until the cursor leaves.
- During the countdown the button's place shows "Sending in 4…" and "Undo"; afterwards "✅ Sent".
- The user sees it after scrolling to the end, where the answering ends anyway.
- Built as a drawing (widget) like the task boxes in `preview.js`.

## B. A bar below the text (axis: outside the text, always in view)

- When the file holds the sign, a bar of one line stands at the bottom of the view, over its whole width, and does not scroll. It says "Claude waits for your answers" with "Send" at the right.
- During the countdown: "Sending in 4…" and "Undo". Afterwards "✅ Sent", or the warning.
- The line of the done box is still drawn in the text as an ordinary task box; ticking it by hand changes the bar to "Ticked, not saved" until it is saved, which the host reports.
- Built as a CodeMirror panel like the toolbar, at the bottom.
- When Claude replaces the content with the next round, the empty box in the new text makes the bar say "Claude waits" again.

## What the critics found (2026-12-25)

| Idea | Finding | Severity | Answer |
| --- | --- | --- | --- |
| A, B | "Sent" comes from the box alone; a tick that is not saved shows "Sent" and hides the forgotten save | fatal | Fixed: fix 1 |
| A | The box is not drawn, so a tick by hand is impossible in the formatted view | fatal | Fixed: the box stays, the button stands behind the words of the line |
| A, B | "Send again" tells nobody: the box is ticked already, and Claude acts at the first tick | serious | Fixed: fix 3 |
| A, B | A failed save empties the box, but with automatic saving Claude may have acted already | serious | Fixed: fix 2 |
| A | The countdown and Undo disappear when the user scrolls away or clicks into the line | serious | Partly: the countdown lives in the view and goes on, but Undo is out of sight. Escape works |
| A | Whether the file waits is seen only at its end | serious | Open |
| B | Unsaved answers with an empty box look like "waiting" | serious | Accepted: true, the file does wait; Send saves them |
| A, B | "Sent" promises that Claude reads it; after its session has ended nobody watches | serious | Fixed: fix 4 |
| A, B | Closing the view in the countdown sends nothing and says nothing | minor | Accepted: opened again, it says "Not sent yet" |
| A, B | A second view of the file does not know the countdown | minor | Accepted: a view ticks only an empty box |
| A, B | The sign is shown as grey text | minor | Fixed: the view hides it like other signs |
| A, B | Files without the sign show no button; the skill has to change | minor | Accepted |
| B | A line less for the text; English words beside a state line in the user's language | minor | Accepted |

## The fixes

1. **Saved or not comes from VS Code.** The host tells the page whether the document has unsaved changes (`document.isDirty`): with the first text, and each time it changes. "Sent" is shown only when the box is ticked and nothing is unsaved. Ticked but unsaved: "Not saved yet" with the button "Save".
2. **Nothing is taken back.** At zero the page ticks the box; when the host has this change in the document it calls `save()`. Whether it worked is read from `isDirty`, not from the answer of `save()`. If it failed, the box stays ticked and fix 1 shows "Not saved yet" with "Save". VS Code shows its own message about the reason.
3. **The first change by the user after sending empties the done box**, in the same step as the change, so one Ctrl+Z takes both back. The view says "Changed after sending" with "Send". So the file itself says again that it is not sent; sending ticks and saves it anew. Only changes made in this view count, and not the ticking of the done box itself. In the `dev-workflow` skill: after reading the answers Claude starts watching again, for a save with the box ticked that is newer than the one it has read.
4. **The words speak of the file, not of Claude:** "Not sent yet", "Sending in 4…", "Sent", "Not saved yet", "Changed after sending". The tooltip of "Sent" says: saved with the done box ticked; if Claude does not react, write "done" in the chat.

## The check of the fixes (a third critic, 2026-12-25)

Fix 4 holds. Fixes 1 to 3 had gaps, all with one cause: the page ticked the box itself, like typing. If Claude writes the file in that moment, the page joins the two texts, and the tick lands in a new round that nobody has read.

Reworked. **No critic has checked this version;** the review of the specification can do it.

- **The host ticks, not the page.** At zero the page only says "send", with the number of its last edit and of the newest outside change that it knows. The host first writes what waits from the page. If the document has changed since from outside, it refuses, and the view says "The file has changed. Not sent." Else it ticks the box and saves. The tick reaches the page like any change from outside, so it cannot be posted twice and is no step of the page's undo.
- **"Sent" needs three things:** box ticked, no unsaved change in VS Code, no change of the page still on its way.
- **The host also empties the box** at the first change from a view after sending, unless that change is about the done box itself. Ctrl+Z after that takes back the user's change; the box stays empty, so the answer has to be sent again. This errs on the safe side.
- **Claude's watching** (`dev-workflow`): it remembers the content after its own last write and reacts only to a saved file that differs from it and has the box ticked. So its own state line does not wake it.
- **Open, as today:** if the user has unsaved changes while Claude writes the file, VS Code keeps the user's text and refuses to save. The view then says "Not saved yet". Joining the two is Milestone 1d.
- **Open:** changes in the plain-text editor after sending do not empty the box.

## The user's choice (2026-12-25, second round)

B, the bar below the text. The done box empties at the first change after sending. No key for Send; Escape stops the countdown. Rules with examples: yes. Review of the specification: yes.
