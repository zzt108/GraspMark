# Manual check: the Send button

What the tests cannot show: how the bar looks, and whether Claude's watching script notices an answer that was sent. Specification section 5.

Setup (2026-12-25): the test copy of VS Code 1.151.1 from `.vscode-test/` with its own user data and extensions, `graspmark-0.1.8.vsix` built from the branch, generated question files. Done by Claude with Playwright, as agreed with the user.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Light theme: open the question file, press "Send", wait | "Not sent yet", then the countdown with "Undo", then "Sent"; the sign is not seen | OK |
| 2 | Meanwhile the watching script runs | It goes on during the countdown and ends after "Sent" | OK |
| 3 | The script takes the answers and writes the state line | The view shows the new line and still says "Sent"; the script does not end again | OK |
| 4 | Type a remark, press "Send" again | "Changed after sending", then "Sent"; the script ends and has the remark | OK |
| 5 | Dark theme | Bar and button in the colours of the theme | OK |
| 6 | Narrow window, another program writes the file during the countdown | "The file has changed. Not sent." and "Send" fit beside each other | OK |
| 7 | Open a file with one click (its name is in italics), press "Send", click another file within 5 seconds | Is sent | **No:** VS Code replaces such a tab, the view closes and nothing is sent |

**Finding 1:** step 7. The specification says that closing the view sends nothing, but here the user did not close it. The user decided: "Send" makes the tab a lasting one. Covered by an example with VS Code since then (`Send.CountdownFirst`).

**Finding 2:** the bar was 2 pixels lower without a button. Fixed, and checked in a second run: 36 pixels with and without.

## Again after the fixes of the QA review (2026-12-26)

Same setup, package built anew. Steps 1 to 4 and 6 repeated, all OK. In addition:

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 7 | Open a file with one click, press "Send", click another file | The tab stays, the file is sent | OK |
| 8 | The same with the view in a second editor group, while the first group is active | The tab stays, the file is sent | OK |
| 9 | "Send", then a double click on "Undo", 6 seconds | "Not sent yet", the file has no tick | OK |
| 10 | Compare two Markdown files ("Compare Selected") | F3 of the review suspected a formatted view here | VS Code shows the plain text, so there is no bar |
