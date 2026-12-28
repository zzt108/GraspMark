# Manual check: the buttons "Copy" and "Run"

What the tests cannot show: whether the buttons are quiet but easy to find, and whether the question of "Run" is noticed. Specification section 5.

Setup (2026-12-28): the test copy of VS Code 1.151.1 in portable mode, the package `graspmark-0.2.18.vsix` built from the code of the commit 17eafb7, and a generated file `probak.md` in a temporary folder. Claude prepares it, the user does the steps.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Under "1. Másolás", press "Copy", then paste below "Ide illeszd be:" | The button says "Copied" for a moment; the four lines come without backticks | OK |
| 2 | Under "2.", press "Run" once and wait | "Run 8 lines?" for three seconds, then "Run" again; nothing runs | OK |
| 3 | Press "Run" there, then again within three seconds | A terminal opens below and shows three days and "Kész."; `eredmeny.txt` appears in the project | OK |
| 4 | Under "3.", run the script, type a name at once, press Enter | The name goes into the terminal without a click, and the script greets | OK |
| 5 | Under "4.", run the Bash script | One more terminal, with the folder of the project; the earlier terminals are still there | OK |
| 6 | Look at the block under "5." | No "Run", but "Cannot run: invisible sign in line 1" | OK |
| 7 | F1, "Developer: Reload Window" | The terminals are gone, nothing runs again | OK |

## Result

Done by the user on 2026-12-28: all seven steps did what was expected. The user found the buttons easily, they do not disturb, and the user noticed the question after the first click. The logs of the test copy hold no text of the document.

**Step 5:** the user left its box empty by mistake and confirmed later that it worked. Before that, Claude had repeated the same steps on the hidden desktop: the Bash script ran in a third terminal, in the folder of the project.

## Steps 2 and 3 again, after the follow-ups of the QA review

Done by Claude on 2026-12-28, because the user left them to Claude ("DIY"). Clicks of Playwright in the test copy on the hidden desktop, with the package built from the code of the commit dc91f73.

- **Two fast clicks on "Run", 150 ms and 4 pixels apart:** the button asked "Run 8 lines?" and said "Run" again after three seconds. No terminal opened, no `eredmeny.txt`.
- **A click, one second of waiting, and a click on the question:** the script ran in the terminal and wrote `eredmeny.txt` into the folder of the project.

Not repeated by a person with a real mouse.
