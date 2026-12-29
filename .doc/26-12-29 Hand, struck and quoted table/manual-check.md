# Manual check: the hand, Struck, and a quoted table

What the tests cannot show: whether Windows really draws the hand, and whether a quoted table looks right in a light and a dark theme. Specification section 5.

Setup (2026-12-29): the test copy of VS Code 1.151.1 in portable mode, the package `graspmark-0.2.21.vsix` built from the uncommitted code on `bug/hand-struck-quote`, and three generated files in a temporary folder: `proba.md`, `masik.md` and `sima.txt`. Claude prepares it, the user does the steps.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Rest the mouse on the first link, press and release Ctrl without moving the mouse | The hand comes and goes | OK |
| 2 | Open `sima.txt` beside the view, click into it, hold Ctrl, move the mouse over the link | The hand shows | OK |
| 3 | Press "Struck" in the empty line, look at the text below, type a word, delete it letter by letter | The text below never turns into code; no sign is left | OK |
| 4 | Look at the quoted table in a light and a dark theme | One unbroken bar, no `>`, columns line up | OK |

## Result

Done by the user on 2026-12-29: all four steps did what was expected, without remarks. After the check only the buttons Link and Image changed (they write behind the signs of a line), which no step covers.
