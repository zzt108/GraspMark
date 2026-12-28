# Manual check: diagrams in the formatted view

What the tests cannot show: whether the drawings are easy to read, whether the text jumps, and whether editing a diagram feels natural. Specification section 5.

Setup (2026-12-28): the test copy of VS Code 1.151.1 in portable mode, the package `graspmark-0.2.16.vsix` built from the commit 39082d0, generated files in a temporary folder: `1-diagramok.md` with five diagrams (sequence, state, class, one with an included file, Gantt), `2-masik.md` with one. Claude prepares it, the user does the steps.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Open `1-diagramok.md` in the formatted view | Five drawings, easy to read | OK |
| 2 | Scroll to the end and back | The text does not jump | OK |
| 3 | Click the first drawing, change a text in it, leave it with the arrow key | The source shows, then the new drawing | OK |
| 4 | Add a line that is not PlantUML, press "Check" | A message with the number of the line; the cursor stays | OK |
| 5 | Leave the diagram, press "Copy error and source", paste into a chat | The source stays with the message; the pasted text has both | **Not as expected:** nothing could be pasted |
| 6 | Delete the line, press "Check", leave the diagram | "No error found.", then the drawing | OK |
| 7 | Change to a light, a dark and a high-contrast theme | The drawings follow and stay easy to read | OK |
| 8 | Open `2-masik.md` to the side in the formatted view, edit the diagram in each file | Both draw the change | OK |

## Result

Done by the user on 2026-12-28: seven of eight steps as expected. The drawings are easy to read in all three themes, the text does not jump, and the wait for the first drawing after a pause does not disturb.

**Step 5, not as expected at first:** the button said "Copied", but Ctrl+V pasted the old text. Most likely cause: another program had the clipboard of Windows open, so Windows did not take the text, and VS Code reported no error. Claude saw the same in real VS Code while a script held the clipboard. Which program it was on the user's computer is not known. Repaired in task 17a: Graspmark checks the clipboard and tries again for 2 seconds; if that fails, the button says "Not copied".

**Step 5, repeated with the repaired package:** OK (user, 2026-12-28). The error and the source were pasted. The user did it once, not five times as asked, so this run alone does not prove that the fault is gone; the `@slow` example of `Diagram.ErrorCopied` covers the held clipboard. If the fault comes back, the user reports it as a bug.
