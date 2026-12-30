# Manual check: the buttons and the diagrams in a real VS Code

**What and why:** the tests run the editor page in Chromium. They cannot show that the buttons and the drawings behave the same in VS Code, when a real program writes the file.

**Test data:** generated files in a temporary folder: a question file, a file with two diagrams, and a script `change.mjs` that writes into the question file.

**Setup:** `graspmark-0.2.23.vsix` of commit `94f37e8` in the test copy of VS Code, in portable mode, dark theme, sound off. The user's own VS Code is not touched.

| Step | Action | Expected |
| --- | --- | --- |
| 1 | Open `questions.md` in the formatted view, press Ctrl+End | No "Go to top" at the top; it shows at the end |
| 2 | Click "Go to top" | The first line is in view, the button goes |
| 3 | Ctrl+End, run `change.mjs state` | "Go to top" flashes three times and stays marked; a click ends it |
| 4 | Run `change.mjs news`, click "Go to new text" three times | First place, second place, first place; each marked for 2 seconds |
| 5 | Ctrl+End, run `change.mjs round` | "Go to new text" goes, "Go to top" flashes |
| 6 | Press "Send" | No "Go to new text" |
| 7 | "Hide toolbar", Ctrl+End, then "Show toolbar" | The buttons float in the corner, then are back in the toolbar |
| 8 | Open `diagrams.md` | Every text in the drawings is readable |
| 9 | Change the theme to "Light Modern" | Every text is still readable |

## Outcome

Passed on 2026-12-30 on commit `94f37e8`, all nine steps. The user did not tick step 6 at first and then confirmed that it was right.

After the check the user asked for icons on the two buttons. The icons were added, the package was installed again in the test copy, and the user accepted them.
