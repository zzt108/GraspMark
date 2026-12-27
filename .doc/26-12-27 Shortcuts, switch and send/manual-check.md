# Manual check: shortcuts and switch

What the tests cannot show: a real keyboard, and how the empty tab looks during the switch. Specification section 5.

Setup (2026-12-27): the test copy of VS Code 1.151.1 in portable mode, the package `graspmark-0.1.13.vsix` built from the branch, generated files (`1-olvasmany.md`, `2-bal.md`, `3-jobb.md`) in a temporary folder. Claude prepares it, the user does the steps.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Open `1-olvasmany.md` in the formatted view, click into the text, press Ctrl+K, then Z | Zen Mode starts, no "z" in the text | First round: no "z", but nothing could be typed at all. Second round: OK |
| 2 | Leave Zen Mode with Ctrl+K, then Z; type a letter | Zen Mode ends without a "z"; the letter is written | First round: no letter could be typed. Second round: OK |
| 3 | Show `2-bal.md` at the left and `3-jobb.md` at the right, click "Open formatted view" at the right | The formatted view opens at the right, the left side stays as it was | OK |
| 4 | Type a letter at the right, click "Open plain text", answer "Cancel" | Two sides as before, the letter is still there | OK |
| 5 | Click "Open plain text" again, answer "Save" | The plain text with the letter opens at the right, the left side stays | OK |

## Result

First round on 2026-12-27, done by the user: steps 3 to 5 as expected; Claude read `3-jobb.md` on the disk afterwards, it has the typed letter. Steps 1 and 2 failed: after Ctrl+K, then Z the text did not get the focus back. The same happens with version 0.1.12, and also after the command palette. Repaired (`View.FocusReturns`).

Second round on 2026-12-27, done by the user with a new package: steps 1 and 2 as expected, with a letter typed without a click after each of them. The same after the command palette was opened with F1 and closed with Escape.
