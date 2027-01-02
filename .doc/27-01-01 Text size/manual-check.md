# Guided manual check

**What it shows:** the text size works in the real VS Code with a real mouse. The automatic tests use a simulated wheel and do not show how one notch of the user's mouse feels.

**Package:** `graspmark-0.3.28.vsix`, built on 2027-01-02 from commit `0a154f6`.

## Setup

Everything is in the folder `C:\Git\GraspmarkCheck-textsize`, outside of the repository: a test copy of VS Code in portable mode with its own settings, the folder `work` with `read-me.md` and `code.txt`, and `start.ps1`. The user's VS Code and its settings are not used.

## Checked by Claude in advance, on a hidden desktop (2027-01-02)

| Action | Text | Diagram width | Setting in the test copy |
| --- | --- | --- | --- |
| Start | 14 px | 104 px | none |
| Button "A+" | 15 px | 111 px | `editor.fontSize` 15 |
| Three wheel notches up with Ctrl (simulated) | 18 px | 134 px | `editor.fontSize` 18 |
| "Graspmark: Reset text size" | 14 px | 104 px | none |

Not checked in advance: a real mouse, the source `graspmark`, a restart.

## Steps for the user

| Step | Expected | Outcome |
| --- | --- | --- |
| 1. Start the test copy | `read-me.md` opens in the formatted view | OK (user) |
| 2. Ctrl and the wheel over the text | one notch, one pixel; text and diagram change, nothing else zooms | OK (user, second round) |
| 3. "A+", then `code.txt` | the code editor has the same size | not answered by the user; checked by Claude |
| 4. "Graspmark: Reset text size" | 14 px again | not answered by the user; checked by Claude |
| 5. Font Size Source `graspmark`, then restart | only the formatted view changes, and the size is still there after the restart | OK (user) |

**Result (2027-01-02):** the user has seen steps 1, 2 and 5 work. Steps 3 and 4 got no answer from the user; Claude checked them in advance.

## Clean up

Close the test copy of VS Code, and delete `C:\Git\GraspmarkCheck-textsize` after the user agrees.
