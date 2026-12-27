# Review of the specification: screen space

Review of `spec.md` as of 2026-12-26, by a reviewer who did not write it. No code of the feature exists yet.

**Status:** all findings accepted by the user on 2026-12-26 and worked into `spec.md`. M3: the third text. M4: "Sent" only in the view that sent. L1: the setting only for the user (`"scope": "application"`). L8: an entry in the backlog.

## Summary and verdict

**Needs changes before Phase 2.** The design holds: one object keeps the state, and only the place where it is shown changes. In no state of the table are there two buttons to press in one view.

One gap is serious: the first letter that the user types removes the message about newer text and puts a false one in its place (H1). Seven findings are of medium weight. Three of them concern how the host notices newer text and what the bar says about a failed save (M1 to M3). All can be closed in the specification. M3, M4 and L1 need a decision of the user.

How I checked:

- **Tried:** a throwaway script outside the repository, with the real `sendBar.js`, `doneBox.js` and CodeMirror's state. No page and no VS Code.
- **Read:** the source, the tests, and the program files of VS Code 1.151.1 in `.vscode-test/`. What is marked "read" was not seen running.
- **Not checked:** see the end.

## Findings: high

### H1. One typed letter replaces the message about newer text with a false one

Section 3, state table; section 6, first diagram.

- **Case:** an unsaved answer, "Send", and another program writes the file during the countdown. VS Code refuses the save. The bar says "Not sent: the file has newer text …". The user types one letter.
- **Result (tried with today's code):** the state becomes "Changed after sending" with "Send". `asked` stays true after the refused save (`src/editor/sendBar.js:163-175`), so `changedByUser` takes the text for sent (lines 120-127) and empties the box. Nothing was sent. "Send" then runs 5 seconds and fails again.
- **Also on the host:** with the empty box, `isNeeded` is false (`src/openDocument.ts:31`), so the host does not look for newer text any more. A click that empties the box has the same effect: "Send" is back, although it cannot work.
- **In the specification:** the table ties the message to "Box ticked", and the diagram has no arrow for typing in this state.
- **Proposal:** once found, "the file has newer text" holds until the document is saved or loaded again, whether the box is ticked or not. During that time the bar keeps the text, and there is no "Send". See D1, D2 and D6.

## Findings: medium

### M1. The host can remember the newer text as the old one

Section 3, "Noticing newer text", step 1; section 4, "The file is written between …".

- **Case:** the document has no unsaved changes. Claude writes the file. Before VS Code has loaded the new text, the user types a letter. Now the document is unsaved, and VS Code does not load the file any more (read: `queueModelReload` runs only for models that are not dirty).
- **Result:** the host reads the file at "becomes unsaved" and gets Claude's text. It is the remembered text, so step 3 finds no difference. The bar says "Save to send your answers", and each "Save" is refused. That is the reported bug.
- **Size:** section 4 names only the gap between "becomes unsaved" and the reading. The real gap begins when the other program writes, and also holds the time until VS Code notices it. I did not measure that time.
- **Proposal:** compare with the text that the document had before its first unsaved change. The host has it without reading the file, because `textChanged` runs for each change (`src/openDocument.ts:71`). One exception: after a change during a running save, VS Code says "saved" although the change is not in the file (`.doc/26-12-25 Send button/todo.md:10`). So after a save, the text read back from the file counts. See D2.

### M2. What starts the check, and our own save

Section 3, "Noticing newer text", step 3.

- **What starts it:** a refused save sends no event (`todo.md:11` of the Send button). Only a save by "Send" or "Save" is followed by a check (`src/openDocument.ts:82-85`). After a refused Ctrl+S or automatic save, the bar keeps "Save to send your answers" until "Save" is pressed once. That is acceptable, but the specification has to say it.
- **Our own save looks like another program:** if a check runs while VS Code writes the file, the file no longer has the remembered text. Example: "Save" is pressed, and a setting such as "trim trailing whitespace" changes the text during the save, which starts a check (`src/openDocument.ts:71-75`). The bar can then say "newer text" for a moment, and a screen reader reads it. With H1 the state would also last until the save event.
- **Proposal:** the file has newer text only if it differs from the remembered text **and** from the document, and no save of ours is running. See D2.
- **Code that this touches:** `SaveState.check` ends early for an unsaved document (`src/saveState.ts:37`), and `set` reports only when `saved` changes (line 43). The existing test "reads no file for a document that is changed …" (`test/support/saveState.test.ts:43-50`) says the opposite of step 3 and has to change.

### M3. A refused save without a known reason still ends in today's bug

Section 3, last paragraph; section 5, `Send.UnsavedExplained`, last two rows.

- **Case:** VS Code is restarted, or its window is reloaded, with unsaved answers. The document is unsaved from the start. If the file is newer, or is write-protected, the save fails.
- **Result:** the bar says "Ticked, but not saved. Save to send your answers." with "Save", before and after each press. Section 1 promises that the bar says why and what to do. The user's comment on the old text was "why? what to do?".
- **Why it can be better:** the host knows that a save was refused: `save()` answers false and `isDirty` stays true (`todo.md:11` of the Send button). `OpenDocument.save` drops this answer (`src/openDocument.ts:83`).
- **Proposal (the user decides, because round 1 fixed two texts):** a third text after a refused save without a known reason: `VS Code could not save the file. Its message says why.` with "Save". See D3.

### M4. "Sent" can appear in a view that sent nothing

Section 3, row "Box ticked and all saved"; section 4, "Two views of one file".

- **Contradiction:** the table shows "Sent" "only if the bar was in view before". Section 4 says that a view that did not send shows no "Sent" bar.
- **Case a:** the existing scenario "Two views of one file" (`test/features/Send.feature:182-185`): "Send" is pressed in both, the first one sends. In the second view the bar was in view, so the table says "Sent", and section 4 says nothing is shown. Section 5 does not say what becomes of this scenario.
- **Case b:** the bar says "newer text", and the other program's file has a ticked box. After "File: Revert File" the box is ticked and saved, so the table shows "Sent", although the user's answers were dropped.
- **Proposal:** "Sent" follows only on "Sending" or "Ticked, but not saved" in the same view. The first diagram already has only these two arrows. The scenario then expects "Sent" in the first view and nothing in the second. See D1 and D5.

### M5. "Not saved" flashes within the 3 seconds of "Sent"

Section 3, "'Not saved' waits half a second"; `Send.BarShown`, row "Another program changes a sent file".

- **Case:** another program changes the file less than 3 seconds after the sending, for example Claude's state line.
- **Result:** the host reports "not saved" at once, before it compares (`src/saveState.ts:29-32`). The bar is in view, so "its text changes at once": "Ticked, but not saved" with "Save", then "Sent" again. Tried: `state()` gives "Not saved yet" with "Save" at this moment. The row says "no bar at any moment".
- **Proposal:** the half second also holds while the bar says "Sent". See D4.

### M6. The setting breaks tests and a text that section 2 does not name

- `test/support/questionScripts.test.ts:14,26` compares **all** settings in `package.json` with what the scripts of the skill print. With a fourth setting it fails.
- `test/support/plugin.test.ts:54-73` wants **every** setting in a table of `SKILL.md` and of the user guide. It fails too. The new setting is not for the skill, so both tests have to look at `graspmark.questions.*` only.
- `package.json:73`: "The settings of this group are for the graspmark skill … Without it they do nothing." The new setting is in the same group, so the sentence becomes false. The same holds for `docs/user-guide.md:178`: "They count from the next round of questions on."
- `test/support/questionFile.ts:20-33` and `test/support/sendOrder.test.ts:54-68` stand in for the host's document. If the host gets the text of the file instead of `matchesFile`, both change. `questionFile.ts` is not in section 2.
- `test/support/sendOrder.test.ts:345-355` presses "Undo" 0 ms after "Send" and expects that the countdown stops. With the new pause it does not. The test needs 600 ms between the two.
- See D7.

### M7. VS Code shows no message when the setting cannot be written

Section 4, "The setting cannot be written".

- **Read:** VS Code writes a setting for an extension with `donotNotifyError: true` (`_updateValue` in `workbench.desktop.main.js`). The extension gets the error, and the user sees nothing from this call. So a click on "Hide toolbar" does nothing, without a reason.
- **Proposal:** the host catches the error and shows a message of its own. See D8.

## Findings: low

### L1. The setting for one project

The rule says "it holds for all files", but a value in the settings of a workspace holds only there. With `"scope": "application"` the value could be only in the user's settings. Then the choice between the two places, one row of the rule and one slow test are not needed. The cost: no different value for one project. The user approved the present form, so this is only an offer.

### L2. Pages that never get `toolbar`

Many tests open the page without a host (`openEditorPage(builtPageHtml())`, for example `View.steps.ts:213`) and click the toolbar. Say what holds without the message: the toolbar is in view. For `View.ToolbarHidden`, `test/browser/editorPage.ts` needs a stand-in that sends `toolbar` and answers `setToolbar`.

The order itself is safe: the first text is sent only after an `await` (`src/pageSync.ts:28-37`), so a `toolbar` that is posted in the same step as `initialized` arrives first. A change of the setting before that is not lost, because the host reads the value at `initialized`.

### L3. Focus after a press with the keyboard

Today one button changes its name and keeps the focus. In the new design the pressed button goes away: "Send" on the toolbar, the floating "Send", "Show toolbar", and "Undo" or "Save" with the bar. The focus is then nowhere. The specification covers only "Hide toolbar". Proposal: the text gets the focus, as after the other buttons of the toolbar (`src/editor/toolbar.js:72-77`). Escape works from everywhere. See D9.

### L4. A reason outlives its case

Tried: in the second view a countdown runs, the first view sends, then the first view changes the text. The second view says "The file has changed. Not sent.", although the user did not send there a second time. `changedOutside` sets `reason`, and only a press or typing clears it (`src/editor/sendBar.js:80, 119, 140`). Today this is one text among others; now it brings up a bar. Proposal: a ticked box clears the reason. See D4.

### L5. Slow timers and views in the background

"Sent for 3 seconds" and the half second should be points in time, as the countdown is (`src/editor/sendBar.js:89`). The user guide says that another file can be opened during the countdown. Then the 3 seconds pass unseen, and the user comes back to a view without a button or a bar. The ticked box says that it was sent, if it is in view. That is acceptable, but section 4 should say it. See D8.

### L6. Checks that would pass without proving anything

- "Then there is no bar" (`Send.steps.ts:195`) is true for each file at the start. The four files without a done box have to check that there is no "Send", in both places.
- "No bar at any moment" and "no toolbar at any moment" need an observer that starts before the first text. A look at the end does not show a flash.
- `sendBar()` in `editorPage.ts:390-397` reads the first `span` in `.graspmark-send`. The new hidden status element must not be that span.

### L7. Existing scenarios that change

Section 5 names the replacement only for `Send.CountdownFirst`. "Not sent yet" also stands in `Send.feature:22, 112, 180, 301`, "Not saved yet" in lines 128, 167, 227 and 282, and "Sent" for a file that was sent before in line 135. In `realVsCode.ts:411-412` the button "Send" is looked for inside the bar. `docs/user-guide.md:133-158` describes the bar, its table and the way out. The skill in `claude-plugin/` does not describe the bar and can stay as it is.

### L8. Newer text of the same length

Read: VS Code refuses a save only if the file is newer **and** its size differs. If another program writes text with the same number of bytes, the save goes through and overwrites it. This is so today and is rare. It is not part of this feature, but the host now reads the file and could notice it. Proposal: an entry in the backlog for Milestone 1d.

### L9. The tooltip of "Sent"

"If Claude does not react, write to it in the chat" (`src/editor/sendBar.js:17`) is the tooltip of a text that is now there for 3 seconds. Say whether it goes. The user guide should then have the sentence.

## Proposed changes of the specification

The wording of texts and rules is for the user to decide.

**D1. State table (H1, M4)**

```diff
-| Box ticked and all saved | away | Sent, for 3 seconds, and only if the bar was in view before |
+| Box ticked and all saved | away | Sent, for 3 seconds, and only if the bar said "Sending" or "Ticked, but not saved" before |
-| Box ticked, not saved, the file has newer text | away | the text below, no button |
+| The file has newer text, box ticked or not | away | the text below, no button, until the document is saved or loaded again |
```

**D2. Noticing newer text (H1, M1, M2)**

```diff
-1. When a document with a done box becomes unsaved, the host reads the file and remembers its text.
-2. When the document is saved or loaded again, it forgets that text.
-3. When it checks the save state of a ticked, unsaved document, it reads the file again. If the text differs from the remembered one, the file has newer text.
+1. The host remembers the text that VS Code loaded or saved last: the text of the document before its first unsaved change, and after a save the text that it reads back from the file.
+2. When it checks the save state of a ticked, unsaved document, it reads the file. If that text differs from the remembered one and from the document, and no save of ours is running, the file has newer text.
+3. This holds until the document is saved or loaded again, also when the done box is emptied.
+
+A check runs after each change of the text or of the unsaved mark, and after each save by "Send" or "Save". VS Code reports nothing when it refuses Ctrl+S or an automatic save. The bar then keeps "Save", and the first press on it brings the right text.
```

**D3. A refused save without a known reason (M3, if the user agrees)**

```diff
-If the document was unsaved already when the view was opened, there is nothing to compare with. Then the bar shows the text for "not saved", and VS Code's own message gives the reason. The same holds for every other failed save, such as a write-protected file.
+If the document was unsaved already when the view was opened, there is nothing to compare with. After a refused save the bar then says `VS Code could not save the file. Its message says why.` with "Save". The same holds for every other failed save, such as a write-protected file.
```

**D4. The wait and the reasons (M5, L4, L5)**

```diff
-If the bar is in view already, its text changes at once.
+If the bar is in view already, its text changes at once, except that "Sent" also stays for this half second. Both times are points in time, as the end of the countdown is, because the timers of a hidden page are slow.
-stay as long as today: until the next press, or until the next change that ends them.
+stay until the next press, the next letter that the user types (not for "Changed after sending"), or until the box is ticked. New text from outside ends "Changed after sending".
```

**D5. Examples (M4, M5, H1)**

```diff
-| Another program changes a sent file, and the box stays ticked | no bar at any moment |
+| Another program changes a sent file later than 3 seconds after the sending, and the box stays ticked | no bar at any moment |
+| The same within the 3 seconds | the bar says only "Sent" |
+| Two views, "Send" is pressed in both, the first one sends | "Sent" in the first, no bar and no "Send" in the second |
```

In `Send.UnsavedExplained`:

```diff
+| The bar says that the file has newer text, and a letter is typed | the bar stays, no "Send" |
```

**D6. First diagram (H1 and missing arrows)**

```diff
 state "Bar: not saved" as unsaved
+state "Bar: newer text in the file" as newer
+sending --> idle : user typed before the tick
+sending --> newer : save refused, newer text
+unsaved --> newer : save refused, newer text
+unsaved --> reason : user types after "Send" or "Save"
+newer --> idle : loaded again, box empty
+newer --> quiet : loaded again, box ticked
+newer --> sent : overwritten from VS Code's message
+quiet --> unsaved : changed in another editor
+count --> quiet : another view sent
```

`newer --> sent` fits D1 only if overwriting counts as saving in this view. If it does not, the arrow goes to `quiet`.

**D7. Affected files (M6)**

```diff
-- Tests: `test/features/Send.feature`, `View.feature` and their steps; `test/browser/editorPage.ts`; `test/support/saveState.test.ts`, `sendOrder.test.ts`, `markdownFiles.test.ts`; `test/window/realVsCode.ts` and `observations.ts`.
+- Tests: `test/features/Send.feature`, `View.feature` and their steps; `test/browser/editorPage.ts`; `test/support/questionFile.ts`, `saveState.test.ts`, `sendOrder.test.ts`, `markdownFiles.test.ts`; `questionScripts.test.ts` and `plugin.test.ts` (only the settings `graspmark.questions.*`); `test/window/realVsCode.ts` and `observations.ts`.
-- `package.json`: the setting `graspmark.view.toolbar`, the command `graspmark.toggleToolbar`.
+- `package.json`: the setting `graspmark.view.toolbar`, the command `graspmark.toggleToolbar`, and the description of `askInFile`, which speaks for all settings of the group.
```

**D8. Edge cases (M7, L5)**

```diff
-- **The setting cannot be written** (for example a broken `settings.json`): VS Code shows its message, and the toolbar stays as it is, because the page waits for the message `toolbar`.
+- **The setting cannot be written** (for example a broken `settings.json`): VS Code gives the error only to the extension, so the host shows a message. The toolbar stays as it is, because the page waits for the message `toolbar`.
+- **The view is in the background when the sending ends:** "Sent" can be over when the user comes back. The ticked done box shows it. A failure stays in the bar.
```

**D9. Focus (L3)**

```diff
-- If the focus is in the toolbar when it goes, the text gets the focus.
+- If a button that has the focus goes away, or the toolbar with it, the text gets the focus. This holds for "Send", "Undo", "Save" and "Show toolbar" too.
```

## What I checked and found in order

- **Event order:** a change arrives before the unsaved mark is set, and the mark comes as an event without content changes (`src/markdownEditor.ts:219-224`, `todo.md:8` of the Send button). A revert removes the mark with an event, so the state "newer text" ends.
- **After the refused save,** the check is awaited before `sendEnded` is sent (`src/openDocument.ts:54-57, 82-85`). So the page usually knows the reason before "Sending" ends.
- **Double click:** a click on the floating "Send" and a slow second one on "Undo" are covered by the new pause.
- **Menu of the toolbar:** it lies above floating buttons as long as these stay below the panels of CodeMirror (`z-index` 300).
- **Scopes:** with the default scope `window`, a value in a folder of a workspace with several folders has no effect. So the user and the workspace are the only two places.

## Not checked

- Nothing was run in VS Code or in a browser: not the look, the place of the floating buttons, the scrolling when the bar appears, or a screen reader.
- The time between a write by another program and its loading by VS Code (M1).
- Whether a hidden view gets slow timers in VS Code (L5).
- "File: Revert File" in the formatted view, and notifications over the floating buttons: known points.
- The wording of the rules, except where the meaning is wrong.

## Checked by the main session

- H1 and M1 to M6 hold: read again in the code, the tests and the specification.
- M7 rests on the program files of VS Code. A slow test has to show it.
- D6, last arrow: `newer --> quiet` also after overwriting. The page cannot tell overwriting from loading again, and the ticked box shows the result.
- The rule texts were corrected after this review, from the notes of two test readers. Meaning unchanged; the sentence that the last line can be scrolled above the floating button, and the one about the line of the cursor, come from the examples.
