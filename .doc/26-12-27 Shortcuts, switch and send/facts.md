# Facts (2026-12-27)

"Tried" means: in VS Code 1.151.1 in portable mode with `graspmark-0.1.12.vsix`, driven by Playwright. "Read" means: in the program files of VS Code or in our code.

## The second key

- Tried: Ctrl+K, then Z starts Zen Mode and types "z". Ctrl+K, then Enter writes an empty line.
- Read: the page sends each key to VS Code and gets no answer. An extension cannot ask whether VS Code waits for a second key.
- Read: VS Code waits a little more than 5 seconds for the second key. It checks twice a second.
- Tried: when the page calls only `preventDefault` for the key after Ctrl+K, Zen Mode starts and the text stays the same. The same with Enter. The key after that is typed as usual.
- Tried: when the page also stops the event, VS Code does not get the key.
- Tried: without a time limit, a letter 6.5 seconds after Ctrl+K is lost.
- Read: the keys that the editor keeps for itself, such as Ctrl+B, never reach VS Code. So Ctrl+K, then Ctrl+B makes the text bold today.

## Undo

- Tried: "x", then Ctrl+Z: the text is that of the file, the mark stays.
- Tried: the command "File: Revert File" then takes the mark away. The text, the time of the file and the redo of the formatted view stay as they are.
- Tried: VS Code's own undo, run by the host, takes the mark away after one letter. After three letters it takes back only one, but the formatted view takes back all three. So its steps do not fit ours.
- Read: "Revert File" loads the file again. If the file is newer, its text comes into the view.

## The switch

- Tried: "Open plain text" from the command palette while the tab of another file is active: that tab is closed, and the plain text of the file of the last formatted view opens.
- Tried: two groups, `workbench.editor.alwaysShowEditorActions` on, a click on the button in the group that is not active: the active tab of the other group is closed, and the formatted view opens there.
- Tried: `vscode.openWith` with `viewColumn` opens the view in the wanted group.
- Tried, found on the way: when the tab is the only one of its group, the switch closes the group too, and the other view opens in the neighbour group.

## "Send" over newer text

- Tried: another program writes text of the same length while the document has unsaved changes. Ctrl+S overwrites it without a message. Until now this was only read.
- Tried on 2026-12-27 before the review: the same with a text of another length and a time that is not newer, with "Send".
- Read: `SaveState` (`src/saveState.ts`) keeps the text that VS Code loaded or saved last and compares it with the file. `sendDocument` does not ask it before the save.
- Read: `loaded` is not known when the document was unsaved before the view was opened. Then newer text cannot be told from old text.

## Opening the new view before the old one closes

Tried with the only tab of a group.

- Without unsaved changes, or with "Save" or "Don't Save": the group stays, and the other view replaces the tab.
- VS Code still asks about unsaved changes when the old tab closes.
- After "Cancel" both views are open. Closing the new one again asks a second time, so "Cancel" cannot be made to change nothing in this way.
- Not explained: in one trial VS Code did not ask. The same file was open in a second group then.

This is explained now: VS Code does not ask when the same tab is also open in another group (read in its program files, and seen in the trial below).

## A tab that holds the group open

Tried in VS Code 1.151.1 with 18 cases, both directions of the switch, always the only tab of the second group. An empty tab opens beside the old one, the old one closes, the other view opens, and the empty tab closes.

- The group stays in every case, and VS Code itself asks about unsaved changes.
- "Cancel": the old tab is there with its unsaved text, and nothing else is open. "Save" and "Don't Save": the other view with the right text.
- Another file with unsaved changes in the first group kept its text and its mark, also when that group was active.
- A preview tab, and a file that is also open in the other group, make no trouble.
- Without a question it takes about 50 milliseconds. During a question the empty tab can be seen in the tab bar.

## "Revert File" hits the active tab

- Tried: with `b.md` active in the first group, the command threw away the unsaved text of `b.md` and left `a.md` in the second group as it was. The command takes no file.
- Read in the program files: the command takes the mark away first. If a save of the file still runs, it does not load the file.
