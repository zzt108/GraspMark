# Manual check: joining unsaved changes

What the tests cannot show: whether a person notices the new text, and whether the cursor feels calm. Specification section 5.

Setup (2026-12-27): the test copy of VS Code 1.151.1 in portable mode, the package `graspmark-0.1.14.vsix` built from the branch, generated files (`1-kerdesek.md`, `2-lista.md`) in a temporary folder. A script plays the other program: it writes the file 15 seconds after its start. Claude prepares it, the user does the steps.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Open `1-kerdesek.md` in the formatted view, start the script, type an answer to the last question and go on typing for 20 seconds | A new question appears above; no letter is lost; the cursor stays in the answer | OK |
| 2 | Press Ctrl+S | Saved without a message; the file has the new question and the answer | OK |
| 3 | In `2-lista.md` type a line in the plain text, do not save; split the editor, open the formatted view at the right, start the script | The bar offers "Merge" | OK |
| 4 | Press "Merge", then Ctrl+S | The list has the new line and the typed line; saved without a message | OK |

## Result

Done by the user on 2026-12-27: all steps as expected. The new question was easy to notice, the cursor and the text stayed calm while typing, and the text of the bar was easy to understand.

Claude read both files on the disk afterwards. `1-kerdesek.md` has the new question above the answer and the whole answer; `2-lista.md` has the new line first and the typed line last.
