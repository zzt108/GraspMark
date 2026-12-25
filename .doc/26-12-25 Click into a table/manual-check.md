# Manual check: a click into a drawn table

What the tests cannot show: whether the colour of a drag in a drawn table looks like a normal selection. Specification section 5.

Setup (2026-12-25): the test copy of VS Code 1.151.1 from `.vscode-test/` with its own user data and extensions, the package of the last full test run, a generated `table.md` with a table of three columns between two lines of text. Done by Claude with Playwright, as agreed with the user.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Light theme: drag from "ba\|nana" to "gro\|ws" one row above | While the button is down the table is drawn and exactly the letters between are coloured; after the release the same part of the source is selected | OK |
| 2 | Dark theme: drag from the text above to "yel\|low" | As in 1, and the text above and the cells look like one selection | **Partly:** the right letters are selected, but the blue of the cells is brighter than the blue of the text. After the release all of it has the blue of the text |

Step 1 in the dark and step 2 in the light theme ran as well; their pictures were taken but not looked at one by one.

**Finding:** the system colour `Highlight` is not the colour that the browser gives to selected text. The specification names `Highlight`, so the user decided: both get the selection colour of VS Code's theme.

**Second run** (2026-12-25, `graspmark-0.1.7.vsix` with that change): in step 2 the text and the cells have the same blue, in the light and in the dark theme. OK.
