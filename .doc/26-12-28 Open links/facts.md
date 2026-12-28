# Facts: opening links

Read in the code of Graspmark and in the program files of VS Code 1.151.1 on 2026-12-28. What was tried in a running VS Code is in the last section.

- A link is only drawn: `link` in `src/editor/preview.js` for the text, `write` in `src/editor/tables.js` for the cells of a table. Neither keeps the address.
- `definedLabels` in `preview.js` knows which labels are defined, but not their addresses. In a table, a link by label shows as source.
- The parser also finds bare addresses (`URL`) and `<https://...>` (`Autolink`). The view does not mark them.
- `imageAddress.ts` resolves addresses for the page. `includeFiles.ts` refuses servers, drives and schemes by the text of the path.
- Hidden formatted views keep running (`retainContextWhenHidden`), so a message can reach a view that another tab covers.
- `vscode.env.openExternal` goes through the check of VS Code for unknown web addresses (`validateLink`). VS Code asks unless the domain is trusted. The extension cannot skip this.
- `vscode.openWith` takes a view, a column and `preview: false`.

## Tried in VS Code 1.151.1 (2026-12-28)

A script started the test copy of VS Code on the hidden desktop, with the package of Graspmark 0.2.16 and a small trial extension. It read the tabs through the `vscode` API and the page of VS Code through Playwright.

**A command in a message**

- `showWarningMessage` with `x[Repair](command:...)`: the message shows "xRepair" and "Repair" is a link. A click on it ran the command, which wrote its file.
- The same with `x%5BRepair%5D(command:...)`: the message shows this text unchanged, without a link.

**`vscode.openWith` for a formatted view that is open in group 1, while group 2 is active**

- With column 1: the tab stays in group 1, no second tab appears, and group 1 becomes active. If another tab covered the view, its tab comes to the front.
- With column 2, or without a column: the tab does **not** move. It stays in group 1, and a second tab with a formatted view of the same file opens in group 2. This was still so after 2 seconds without a change, in the API and in the page of VS Code.
- **This contradicts `spec.md` section 3** ("VS Code would move it into the group that `vscode.openWith` names") and findings 6 and 10 of `spec-review.md` ("one formatted view per document"). The reason, read in the program files: VS Code moves only views that allow one tab for each document, and it always allows several for a custom editor with a text document, as Graspmark's is.
- So the host still has to name the group of the tab, else a second tab opens. And one file can have formatted views in several groups.
- The tab of a hidden view is in the list of its group (`tabGroups`), so its column is known. In the trial extension's own view, `viewColumn` of the hidden panel was also still 1.

**`vscode.open` with a column and `preview: false`**

| What | What the tab shows |
| --- | --- |
| `run.cmd`, which would write a file | its text; the file was not written. Started directly as a check, it did write the file |
| `random.exe`, random bytes | "The file is not displayed in the text editor because it is either binary or uses an unsupported text encoding.", with "Open Anyway" |
| a missing file, `.txt` or `.md` | "The editor could not be opened because the file was not found.", with "Create File" |
| a folder | "The file is not displayed in the text editor because it is a directory.", with "Open Folder" and "Reveal Folder" |

The command ended without an error in all of these cases, and no message came. So the host cannot learn from the command that a file is missing.

**`revealInExplorer`, while the Search view was shown instead of the Explorer**

- A folder of the workspace, also one inside another folder: the Explorer opens, and the folder is selected and has the focus.
- A folder that `files.exclude` hides: the Explorer opens, but the folder is not in it and nothing is selected. No message and no error.
- A folder outside of the workspace: nothing happens, the Search view stays. No message and no error.

**`initialized` of a view that was just opened**

- In 10 of 10 tries with Graspmark, `initialized` came after `vscode.openWith` had ended: the command ended after 14 to 30 ms, `initialized` came after 61 to 107 ms. It was seen by the line that Graspmark writes to the console at that moment.
- A tiny page in the trial extension, in 5 of 5 tries: 18 to 25 ms and 39 to 52 ms.
- This is what was measured, not a promise of VS Code.

**`vscode.env.openExternal` for `https://a.example/x?q=a%26b`**

- As a text: VS Code asks "Do you want Code to open the external website?" and shows `https://a.example/x?q=a%26b`, unchanged.
- As a `Uri`: the question shows `https://a.example/x?q=a&b`, another address.
- Both were cancelled. The result was `false`, and nothing was passed to the system. What a browser gets was not tried.
