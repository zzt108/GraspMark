# Facts: screen space

The request is in `001 screen space.md`.

## How it works today

- The formatted view is a CodeMirror 6 editor in a webview. Toolbar and Send bar are CodeMirror panels (`showPanel`), which stay in view while the text scrolls.
- **Toolbar** (`src/editor/toolbar.js`): 14 buttons and a gear, one row of about 35 px. It wraps to more rows in a narrow window. The gear opens the settings.
- **Send bar** (`src/editor/sendBar.js`): about 36 px, only in a file with a done box (`src/doneBox.ts`: the last tick box with the sign `<!-- graspmark:send -->`; it need not be the last line).
- States of the bar, from `SendBar.state()`:

| Text | Button | When |
| --- | --- | --- |
| Not sent yet | Send | start |
| Sending in N | Undo | countdown of 5 seconds |
| Sending | none | the host ticks the box and saves |
| Sent | none | the file holds the tick and the whole text |
| Not saved yet | Save | the box is ticked, the file does not hold the text |
| Changed after sending | Send | the user typed after sending |
| The file has changed. Not sent. | Send | new text arrived during the countdown |
| Could not be sent. | Send | VS Code refused the tick |

- Escape stops the countdown wherever the focus in the page is. A double click counts once. For half a second after "Undo" or "Save" became "Send", a click is ignored.
- The bar's `span` has `role="status"`, so a screen reader reads its changes.
- **The save conflict:** the document has unsaved changes and the file is written from outside. VS Code does not reload the document, and refuses to save it with a message of its own. The host learns only `saved: false` (`src/saveState.ts`). `OpenDocument.save` drops the result of `document.save()`.
- **Settings** (`package.json`, `contributes.configuration`): three, all for the skill (`graspmark.questions.*`). The extension reads none of them. No message to the page carries a setting (`src/messages.ts`).
- **Reached without the toolbar today:** "Graspmark: Open settings" is in the command palette and in the `...` menu of the tab row.

## Limits

- The rules `Send.*` in `test/features/Send.feature` and `View.ToolbarWorks` in `test/features/View.feature` hold, unless this feature changes them on purpose.
- "Sent" must stay true: only when the file holds everything.
- A widget in the text must never write anything into the file.
- The user can have two views of one file.
- Never write document text to a log.
- Joining the unsaved answers with the new file is Milestone 1d, not this feature.

## The status bar of VS Code

- "Status bar" here is the row at the bottom of the VS Code window, not a part of the page. An extension adds items with `vscode.window.createStatusBarItem`. An item has a text with optional icons (`$(name)`), a tooltip, a command for the click, and text for screen readers. It cannot be styled as a button; its background can only be the warning or the error colour. The command does not learn whether the click was the second of a double click.
- An item belongs to the window, not to a view. So the extension shows and hides it with the active view (`src/activeView.ts` knows the active formatted view).
- Zen Mode hides the status bar by default (`zenMode.hideStatusBar`), and the user can hide it (`workbench.statusBar.visible`). The user of this feature uses Zen Mode.
- The page and the host run apart and talk by messages. The countdown and the state are kept in the page (`SendBar`), so an item in the status bar needs the state sent to the host and the click sent to the page.

## Decided by the user, round 1 (2026-12-26)

- Sketches for the critics: the floating button, the status bar, the toolbar. Not chosen: the end of the file (the user's own first idea) and the line of the done box.
- A bar at the bottom appears only for a time, when it has something to say (countdown, failed sending or saving, changed after sending) and the control itself does not show it. "Not sent yet" and "Sent" do not bring it up.
- Whether the Send button gets a setting, and which: after its place is chosen.
- Two texts instead of "Not saved yet": one for newer text in the file, without the button "Save", which would fail; one for a tick that is only not saved. The first also says that merging the two texts comes in a later version.
- The toolbar is hidden and shown by a button in the status bar, beside "Send". A setting of VS Code remembers it, for all files; open views follow at once. New users see the toolbar.
- The two sentences for the documentation are part of the feature. The feature has rules with examples.

## Decided by the user, round 2 (2026-12-26)

- With the toolbar in view, the button "Send" is at its right end. With the toolbar hidden, it floats in the corner. Not in the status bar.
- No setting for the Send button.
- The text for newer text in the file: `Not sent: the file has newer text from another program. Copy your answers, then run "File: Revert File" to see it. A later version will merge the two.`

## Decided by the user, round 3 (2026-12-26)

- The specification is approved, with one change: the switch of the toolbar is in the view, beside "Send", not in the status bar of VS Code. With the toolbar hidden, a small floating button brings it back, in every Markdown file.
- Phase 1b runs. Test readers read the rules, not the brief.

## Decided by the user, round 4 (2026-12-26)

- After a refused save without a known reason, the bar has a third text: `VS Code could not save the file. Its message says why.` with "Save".
- "Sent" appears only in the view that sent.
- The setting of the toolbar is only for the user, not for one project.
- All other findings of `spec-review.md` are accepted. Phase 2 may start.

## Seen in VS Code 1.151.1, task 1 (2026-12-26)

- With an unsaved answer and a file that another program wrote during the countdown, VS Code refuses the save. The file keeps the text of the other program, the document stays unsaved, and the answer stays in the view.
- The message of VS Code has the buttons "Compare" and "Overwrite".
- "File: Revert File" is in the command palette while the formatted view is active. It brings the new text into the view and takes the mark of unsaved changes away.
- Decided by the user, round 6 (2026-12-26): the user guide warns about "Overwrite", the bar does not. Neither button was tried.
