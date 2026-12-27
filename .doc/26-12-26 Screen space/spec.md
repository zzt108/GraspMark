# Specification: screen space

Status: approved by the user on 2026-12-26, with the switch of the toolbar moved into the view (section 3). The findings of the spec review (`spec-review.md`) are accepted by the user and worked in. Issue: `001 screen space.md`. Facts and decisions: `facts.md`. Options and critics: `roast.md`.

## 1. Context & Goal

The formatted view gives about 35 px to the toolbar and, in a question file, about 36 px to the Send bar, wherever the user has scrolled. When a save fails, the bar says "Not saved yet", without a reason or a way out.

Goal:

- The bar at the bottom appears only when it has something to say.
- The button "Send" is at the right end of the toolbar, or floats in the lower right corner when the toolbar is hidden.
- The toolbar can be hidden and brought back, and a setting remembers it.
- The bar says why the answers were not saved, and what the user can do.
- Two sentences in the documentation: Zen Mode in `docs/user-guide.md`, the times of the tests in `NOTES.md`.

Not part of it: a setting for the place of "Send", another length of the countdown, zoom, merging the answers with a newer file (Milestone 1d).

## 2. Affected Files

- `src/editor/sendBar.js`: keeps the state and the countdown; the bar only when needed; tells the button when it is in view.
- `src/editor/corner.js` (new): the buttons that float in the lower right corner while the toolbar is hidden: "Send" and "Show toolbar".
- `src/editor/toolbar.js`: the buttons "Hide toolbar" and "Send" at the right end; can be left out of the page.
- `src/editor/editor.js`: receives the setting, puts the parts together, keeps the cursor in view when the bar appears.
- `src/editor/styles.css`: the button in both places, room at the end of the text.
- `src/messages.ts`: `toolbar` to the page and `setToolbar` from it; `saveState` also tells about newer text in the file and about a refused save.
- `src/saveState.ts`, `src/openDocument.ts`: notice newer text in the file and a refused save.
- `src/toolbarSetting.ts` (new, host): reads and writes the setting.
- `src/markdownEditor.ts`, `src/extension.ts`: connect the new parts to VS Code.
- `package.json`: the setting `graspmark.view.toolbar`, the command `graspmark.toggleToolbar`, and the description of `askInFile`, which speaks for all settings of the group today.
- Tests: `test/features/Send.feature`, `View.feature` and their steps; `test/browser/editorPage.ts`; `test/support/questionFile.ts`, `saveState.test.ts`, `sendOrder.test.ts`, `markdownFiles.test.ts`; `questionScripts.test.ts` and `plugin.test.ts` (only the settings `graspmark.questions.*`); `test/window/realVsCode.ts` and `observations.ts`.
- Docs: `docs/user-guide.md`, `README.md`, `NOTES.md`, `.doc/plans-issues.md`, `.doc/rules-overview.md` (generated).

## 3. Architecture & Data Flow

### What is shown when

One object in the page, `SendBar`, still holds the state and decides about each click. New is only where the state is shown. At any moment there is at most one button to press.

| State | Button "Send" on the toolbar or floating | Bar at the bottom |
| --- | --- | --- |
| Box empty, nothing to report | in view | none |
| Countdown | away | Sending in 5 … 1, "Undo" |
| Countdown over, until the host reports the end | away | Sending |
| Box ticked and all saved | away | Sent, for 3 seconds, and only if the bar of this view said "Sending" or "not saved" before. Not if the box was ticked from outside, the user has not typed here since, and "Save" was not pressed here |
| Box ticked, not saved | away | Ticked, but not saved. Save to send your answers. "Save" |
| Box ticked, VS Code refused the save, reason not known | away | VS Code could not save the file. Its message says why. "Save" |
| The file has newer text, box ticked or not | away | the text below, no button, until the document is saved or loaded again |
| Changed after sending | away | Changed after sending, "Send" |
| New text arrived during the countdown | away | The file has changed. Not sent. "Send" |
| VS Code refused the tick | away | Could not be sent. "Send" |

The text for newer text in the file: `Not sent: the file has newer text from another program. Copy your answers, then run "File: Revert File" to see it. A later version will merge the two.` Milestone 1d removes the last sentence.

- **"Not saved" waits half a second** before it brings up the bar. When a sent file is opened, or Claude writes its state line into it, the host needs a moment to compare the file; the bar must not flash up for that. If the bar is in view already, its text changes at once, except that "Sent" also stays for this half second. If the box was ticked from outside, for example by "Send" in another view, the bar in view goes and waits the half second too; else it could say "not saved" for a moment although all is saved. The half second and the 3 seconds are points in time, as the end of the countdown is, because the timers of a hidden page are slow.
- **"Changed after sending" and the two failures** stay until the next press or until the box is ticked. The next letter that the user types ends the two failures, but not "Changed after sending"; new text from outside ends "Changed after sending". Then the bar goes and the button comes back.
- **"Newer text" comes first:** while it holds, neither typing nor a click on the done box changes the bar or brings "Send" back, because VS Code would refuse each save.
- **On the toolbar** the button is at the right end, after the gear and "Hide toolbar". While it is away it keeps its room, so that the row does not change. In a file without a done box there is no such room.
- **Floating:** with the toolbar hidden, "Show toolbar" is a small button with an icon, 12 px from the lower right corner of the text, left of the scroll bar. It is there in every file, also while the bar is in view, and then just above the bar. "Send" floats directly left of it. The end of the text gets room, so that the last line can be scrolled above the buttons. When the cursor moves, the editor scrolls so that its line is not under them.
- **When the bar appears,** it takes its height from the lower end of the text. If the cursor or the done box was in view, the text scrolls just so far that it stays in view.
- **Clicks:** the pause of half a second after "Undo" or "Save" holds for every "Send", wherever it is. New: "Undo" does nothing in the first half second of the countdown, because the floating "Send" was in the same place. Escape stops the countdown at once.
- **Screen readers:** one element with `role="status"`, always in the page and not visible, says each state. The visible text is not announced a second time.

### Hiding the toolbar

- **Setting** `graspmark.view.toolbar`: true or false, true by default, "Show the toolbar of the formatted view." It holds for all files. With `"scope": "application"` it can only be set for the user, not for one project (user, 2026-12-26).
- **Buttons in the view:** "Hide toolbar" at the right end of the toolbar, and "Show toolbar" floating in the corner while the toolbar is hidden. Each posts `setToolbar` with the wanted value, and the host writes the setting.
- **Command** `graspmark.toggleToolbar`, "Graspmark: Show or hide the toolbar", in the command palette while a formatted view is active. It is the way with the keyboard, and the user can give it a key.
- The host sends `toolbar` with the value to a page before its first text, so that nothing jumps while it opens. When the setting changes, also by hand, it sends the value to every open page. A page that never gets `toolbar` shows the toolbar.
- If a button that has the focus goes away, or the toolbar with it, the text gets the focus. This holds for "Send", "Undo", "Save" and "Show toolbar" too.
- The gear goes with the toolbar. "Graspmark: Open settings" stays in the `...` menu and in the command palette.

### Noticing newer text in the file

VS Code refuses to save a document when the file was written since. It does not tell the extension the reason. So the host finds it out:

1. The host remembers the text that VS Code loaded or saved last: the text of the document before its first unsaved change, and after a save the text that it reads back from the file.
2. When it checks the save state of a ticked, unsaved document, it reads the file. If that text differs from the remembered one and from the document, and no save of ours is running, the file has newer text.
3. This holds until the document is saved or loaded again, also when the done box is emptied.

A check runs after each change of the text or of the unsaved mark, and after each save by "Send" or "Save". VS Code reports nothing when it refuses Ctrl+S or an automatic save. The bar then keeps "Save", and the first press on it brings the right text.

If the document was unsaved already when the view was opened, there is nothing to compare with. After a refused save by "Send" or "Save", the bar then says `VS Code could not save the file. Its message says why.` with "Save". The same holds for every other refused save, such as a write-protected file. The remembered text stays in memory only, never in a log.

## 4. Edge Cases & Risks

- **A done box appears or goes while typing:** the button and its room come and go with it. A countdown ends, as today.
- **Two views of one file:** each has its button, bar and countdown, as today. A view that did not send shows no "Sent" bar, also when its own countdown was running; its done box shows the tick.
- **The toolbar is hidden or shown during a countdown:** the bar and the countdown stay as they are.
- **A narrow view:** the toolbar wraps, and "Send" may come into the second row. A long text in the bar wraps too, with the button beside it.
- **The floating buttons cover some text,** "Show toolbar" in every file. Accepted by the user; scrolling frees it.
- **Notifications of VS Code** may lie over the floating button and the bar (not checked). They can be closed.
- **The file is written before the first unsaved change, and VS Code has not loaded it yet:** it counts as newer text, because the host compares with the text of the document, not with an earlier reading of the file.
- **Newer text with the same number of bytes:** VS Code does not refuse the save and overwrites it (read in its program files). So it is today; the backlog has an entry for Milestone 1d.
- **"File: Revert File" in the formatted view** works: the slow run of task 1 showed the new text in the view, and the mark of unsaved changes was gone.
- **The setting cannot be written** (for example a broken `settings.json`): VS Code gives the error only to the extension (read, not tried; a slow test shows it), so the host shows a message of its own. The toolbar stays as it is, because the page waits for the message `toolbar`.
- **The view is in the background when the sending ends:** "Sent" can be over when the user comes back. The ticked done box shows it. A failure stays in the bar.
- **The tooltip of "Sent"** ("If Claude does not react, write to it in the chat") is too short in view to be read. The sentence goes into the user guide.
- **Closing a view or VS Code:** timers of the bar end with the page; the listener for the setting is disposed with the extension.

## 5. Verification Strategy — Rules & Examples

Example Mapping: yes (user). The wording is a draft.

| Rule ID | New / Changed | Feature file |
| --- | --- | --- |
| Send.ButtonShown | New | Send.feature |
| Send.BarShown | Changed | Send.feature |
| Send.SignHidden | New, moved out of `Send.BarShown` | Send.feature |
| Send.CountdownFirst | Changed | Send.feature |
| Send.StateTrue | Changed: examples | Send.feature |
| Send.UnsavedExplained | New | Send.feature |
| Send.UnreadNotSent | Changed: last part and examples | Send.feature |
| Send.ChangeAfterSending | Changed: one example | Send.feature |
| View.ToolbarHidden | New | View.feature |
| View.SettingsButton | Changed: one more setting in the table | View.feature |

**Rule: Send.ButtonShown.** A file with a done box has the button "Send" as long as the answers are not sent. The button is at the right end of the toolbar. If the toolbar is hidden, the button floats over the text in the lower right corner, and the last line can be scrolled above it. While the bar below the text is in view, this button is away, because the bar has the button that is needed.

| Input | Expected |
| --- | --- |
| The question file is open, with the toolbar | "Send" at the right end of the toolbar, no bar |
| The same, the toolbar is hidden | "Send" floats in the lower right corner, no bar |
| A file without a done box (the four texts of today) | no "Send" |
| A file whose done box is ticked and saved | no "Send" |
| The toolbar is hidden and the cursor moves to the last line | the last line is not under the button |
| The countdown runs | no "Send" outside the bar, and the other buttons of the toolbar stay in their places |

**Rule: Send.BarShown.** The bar below the text appears only during the sending, or if the user has to do something so that the answers are sent, for example save them. It does not cover the line of the cursor. After a successful sending it says "Sent" for 3 seconds and then disappears, so that it does not take room from the text.

| Input | Expected |
| --- | --- |
| "Send" is pressed | the bar says "Sending in 5" with "Undo" |
| "Undo" is pressed | the bar disappears, "Send" is back |
| 2 seconds after the sending has succeeded | the bar says "Sent" |
| 3 seconds after the sending has succeeded | no bar |
| A file that was sent before is opened | no bar at any moment |
| Another program changes a sent file later than 3 seconds after the sending, and the box stays ticked | no bar at any moment |
| The same within the 3 seconds | the bar says only "Sent", then it disappears |
| Two views, the first one sends | the second shows no bar and no "Send" |
| Two views, "Send" is pressed in both, the first one sends | "Sent" in the first, no bar and no "Send" in the second |
| The cursor is in the lowest line in view, "Send" is pressed | the line of the cursor is still in view |

**Rule: Send.SignHidden.** The sign of the done box is shown only while the cursor is in it. (Example of today: "The sign shows only at the cursor".)

**Rule: Send.CountdownFirst.** Today's text, and at its end: "In the first half second a click on 'Undo' does nothing, because a double click on 'Send' may have hit it. The Escape key works from the start."

| Input | Expected |
| --- | --- |
| "Undo" is clicked 0.3 seconds after "Send" | the countdown goes on |
| "Undo" is clicked 1 second after "Send" | the countdown stops |
| Escape 0.3 seconds after "Send" | the countdown stops |

The other examples stay. Where they say "the bar says 'Not sent yet'", they say that only the button "Send" is in view.

**Rule: Send.UnsavedExplained.** If the done box is ticked but the answers are not saved, the bar says so and what the user can do. If another program has written newer text into the file, "Save" would fail, so the bar says how to see the new text, and has no button.

| Input | Expected |
| --- | --- |
| The done box is clicked, half a second passes | "Ticked, but not saved. Save to send your answers." with "Save" |
| An unsaved answer, "Send", and another program writes the file during the countdown (`@slow`) | the text about newer text, no button; the file is the one of the other program |
| After that "File: Revert File" (`@slow`) | the view shows the new text with "Send", no bar |
| The bar says that the file has newer text, and a letter is typed | the bar stays, no "Send" |
| VS Code refuses the save, and the file has no newer text | "VS Code could not save the file. Its message says why." with "Save" |
| The document was unsaved before the view was opened, and VS Code refuses the save | "VS Code could not save the file. Its message says why." with "Save" |

**Rule: Send.UnreadNotSent.** Today's text, with a new end of the exception: "The countdown goes on because VS Code does not tell Graspmark about the new file. The new questions then stay in the file, the answers stay in the editor, and the bar says that the file has newer text."

**Rule: View.ToolbarHidden.** The user can hide the toolbar of the formatted view with the button "Hide toolbar" at its right end. Then a small button "Show toolbar" floats over the text in the lower right corner and brings the toolbar back. The command "Show or hide the toolbar" does the same. VS Code keeps the choice in a setting, and it holds for all files, also after a restart.

| Input | Expected |
| --- | --- |
| Nothing was set | the toolbar is in view, no floating button |
| "Hide toolbar" is clicked | the toolbar goes, "Show toolbar" floats, the text and the cursor stay the same |
| "Show toolbar" is clicked | the toolbar is back, no floating button |
| The view is opened with the toolbar hidden | no toolbar at any moment |
| A file without a done box, the toolbar is hidden | only "Show toolbar" floats, no "Send" |
| The toolbar is hidden and the countdown runs | "Show toolbar" is in view above the bar |
| "Hide toolbar" is clicked in VS Code with two views open (`@slow`) | the toolbar goes in both, and the setting is false |
| The command runs after that (`@slow`) | the toolbar is back in both |
| The setting cannot be written, "Hide toolbar" is clicked (`@slow`) | the toolbar stays, and a message says that the setting could not be written |

**Existing scenarios that change:** "Not sent yet" (`Send.feature:22, 112, 180, 301`) becomes "only the button is in view"; "Not saved yet" (lines 128, 167, 227, 282) becomes one of the new texts; "Sent" for a file that was sent before (line 135) becomes "no bar"; "Two views of one file" (lines 182-185) as in the table above. `realVsCode.ts:411-412` looks for "Send" outside the bar.

**Checks that must be able to fail:** "no bar at any moment" and "no toolbar at any moment" use an observer that starts before the first text. "No Send" looks in both places. `sendBar()` in `editorPage.ts` must not read the hidden status element.

**Plain tests:** `saveState.test.ts` (newer text, a file written before the first unsaved change, a save of ours that is running, unsaved from the start, the state ends after a save or a loading); `sendOrder.test.ts` keeps its random orders and also checks that there is never more than one button to press.

**Guided manual check: yes,** at the end of Phase 3, in the test copy of VS Code: the look in a light and a dark theme, the floating button over real text, Zen Mode, a narrow split view, and VS Code's notification beside the floating button. Test data: two generated question files and a plain `.md` file.

## 6. Diagrams

What the page shows:

```plantuml
@startuml
hide empty description
state "Button Send\n(toolbar or floating)" as idle
state "Bar: Sending in N, Undo" as count
state "Bar: Sending" as sending
state "Bar: Sent" as sent
state "Nothing\n(the done box is ticked)" as quiet
state "Bar: reason, and Send" as reason
state "Bar: not saved,\nor save refused" as unsaved
state "Bar: newer text in the file" as newer
[*] --> idle : box empty
[*] --> quiet : box ticked and saved
idle --> count : Send
count --> idle : Undo, Escape, typing
count --> reason : new text arrived
count --> sending : 5 seconds
sending --> sent : saved
sending --> unsaved : save failed
sending --> reason : tick refused
sending --> idle : user typed before the tick
sending --> newer : save refused, newer text
sent --> quiet : 3 seconds
sent --> reason : user types
quiet --> reason : user types
idle --> unsaved : box ticked by hand
unsaved --> sent : saved
unsaved --> idle : box emptied,\nfile reverted
unsaved --> newer : newer text found
unsaved --> reason : user types after\n"Send" or "Save"
newer --> idle : loaded again, box empty
newer --> quiet : loaded again with a ticked box,\nor overwritten
quiet --> unsaved : changed in another editor
count --> quiet : another view sent
reason --> count : Send
reason --> idle : next change
@enduml
```

Who does what:

```plantuml
@startuml
actor User
participant "Page of each view" as page
participant "Host" as host
participant "VS Code settings" as set
page -> host : ready
host -> page : toolbar: shown
host -> page : text
User -> page : Hide toolbar
page -> host : setToolbar: hidden
host -> set : graspmark.view.toolbar = false
set -> host : setting changed
host -> page : toolbar: hidden
page -> page : Show toolbar floats,\nand Send, if the file has a done box
@enduml
```
