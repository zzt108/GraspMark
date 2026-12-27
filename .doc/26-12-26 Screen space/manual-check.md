# Manual check: screen space

What the tests cannot show: how the buttons and the bar look in a real window. Specification section 5.

Setup (2026-12-27): the test copy of VS Code 1.151.1 in portable mode, the package `graspmark-0.1.12.vsix` built from the branch, generated files (`kerdesek-1.md` and `kerdesek-2.md` with a done box, `olvasmany.md` without one). Claude prepares it, the user does the steps. Done by the user on 2026-12-27.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Look at `kerdesek-1.md`, dark theme | "Send" at the right end of the toolbar, no bar below the text | OK |
| 2 | Click "Hide toolbar" | The toolbar is gone; "Send" and "Show toolbar" float in the lower right corner, and the text below them can be scrolled free | OK |
| 3 | Switch to the light theme | The floating buttons are easy to see | OK |
| 4 | Click "Send" and wait | The bar counts down, says "Sent" for about 3 seconds and goes; the box is ticked and saved | OK |
| 5 | Open `olvasmany.md`, then Zen Mode | Only "Show toolbar" floats, no "Send", no bar | OK; Ctrl+K, then Z also wrote a "z" into the text, a known bug |
| 6 | Split `kerdesek-2.md` twice, show the toolbar | Everything can be reached in the narrow views | OK |
| 7 | Hide the toolbar, type an answer, let another program write the file, click "Send" | The bar says that the file has newer text; VS Code shows its message in the same corner | OK |
| 8 | Close the message, run "File: Revert File" | The new questions show, the bar is gone, "Send" is back | OK |

## Rehearsal by Claude (2026-12-27)

Claude ran similar steps with Playwright and looked at the pictures. Seen:

- Steps 1 to 6 looked as expected. In views about 300 pixels wide the toolbar takes three rows, and "Send" stands at the left of the third one.
- In step 7, VS Code's message covers the right end of the bar's text until it is closed.
- With a file whose modification time is not newer, the save overwrites the text of the other program. The user decided on 2026-12-27 to leave this to Milestone 1d; see its entry in `.doc/plans-issues.md`.

## Result (2026-12-27)

- All 8 steps showed what was expected. The user accepts the place of "Send" in narrow views, and that VS Code's message covers the end of the bar's text.
- Read on the disk afterwards by Claude: `kerdesek-1.md` has its done box ticked, `kerdesek-2.md` has the text of the other program with an empty box, and the setting `graspmark.view.toolbar` is false.
- The "z" of step 5 is in the backlog (`.doc/plans-issues.md`, reported on 2026-12-26) and does not come from this feature.
