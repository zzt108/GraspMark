# Spec review: shortcuts, undo, switch and send

Date: 2026-12-27. Reviewed: `spec.md`, `facts.md`, `brief.md`, the issue file and the code on `main` (6efb43d).

## 0. Check by the main session

The undo part of the specification was left out afterwards (user, 2026-12-27), so H1, H2, M1, M2 and L1 have no place in it any more.

- **H1 holds** (tried). Solved in another way: an empty tab holds the group open, and VS Code asks itself, so the switch needs no "Revert File" (`facts.md`). This also settles M5, M6, L2, L4 and L6.
- **H2 holds** (read in the program files, not tried).
- **M5:** two trials did not show the error that the finding describes. The old tab closed normally.
- **M1, M2, M3, M4, M7, L1, L5:** accepted into `spec.md`. M1 leaves a small risk that section 4 names.
- **L3:** the sentence of the rule stays true, because VS Code asks. The diagrams are corrected.

## 1. Summary & Verdict

**Needs changes.** The goals, the five solutions and the rules are sound. But "Revert File" can lose text in two ways that the specification does not name (H1, H2), and the check before a save can take our own running save for another program (M3). All findings can be repaired in the text of the specification; no decision of the user has to change. L6 needs a decision of the user.

| ID | Severity | Finding |
| --- | --- | --- |
| H1 | high | "Don't Save" in the question of Graspmark can throw away the text of another file |
| H2 | high | "Revert File" during a running save takes the mark away although the text is not in the file |
| M1 | medium | Undo: a tab that is changed at the wrong moment lets "Revert File" hit another file |
| M2 | medium | Undo: a drive that does not answer keeps back everything that is typed afterwards |
| M3 | medium | "Send" and "Save": a save that still runs is taken for another program |
| M4 | medium | The button of a group that is not active can be the wrong one, and then nothing is found |
| M5 | medium | A preview tab is already gone when the switch wants to close it |
| M6 | medium | Graspmark asks where VS Code would not ask, and "Don't Save" then loses text in the other tab |
| M7 | medium | Section 2 is not complete, and one test cannot stay unchanged |
| L1 | low | An unsaved change of the line ending is thrown away after undo |
| L2 | low | Untitled documents in the question of Graspmark |
| L3 | low | One rule sentence is no longer true, and the diagrams leave out branches |
| L4 | low | A letter that is on its way when the view is switched |
| L5 | low | AltGr and Ctrl+K |
| L6 | low | "Save" in the question of Graspmark can overwrite newer text |

**How the findings were proved.** "Read in VS Code" means: in `workbench.desktop.main.js` or `extensionHostProcess.js` of the test copy 1.151.1. These orders of events were not tried in a window. "Tried" means: with a copy of `src/` and `test/` outside the repository, which was removed afterwards.

## 2. Findings

### H1 (high): "Don't Save" can throw away the text of another file

`spec.md:39` says: "Don't Save" runs "Revert File" on that tab. The command cannot be given a tab. Read in VS Code: its handler takes no arguments. If the list "Open Editors" has the focus, it takes the files that are chosen there; otherwise it takes the active tab of the active group. It asks nothing.

Two orders of events:

1. Group 1 is active and shows `b.md` with unsaved changes. Group 2 has only `a.md`, also unsaved. The user clicks the button of group 2 and answers "Don't Save". The command reverts `b.md`. Its changes are gone, and `a.md` stays unsaved.
2. `a.md` is the only tab of the active group and unsaved. The focus is in "Open Editors" in the Explorer, on `b.md`. The user presses Shift+Alt+V, which has to work there (`View.SwitchCommands`), and answers "Don't Save". If the focus returns to the list after the question, the command reverts `b.md`.

`spec.md:33` knows the limit of the command, but only for undo. No example covers it: "the same, 'Don't Save'" (`spec.md:99`) does not say which group is active.

**Proposal:** before the command, bring the tab to the front with the focus in it, check that it is the active tab, and only then run the command. Check afterwards that the document has no mark. Otherwise stop and change nothing. See the diff for section 3.

### H2 (high): "Revert File" during a running save

Read in VS Code (text model, `revert` and `resolve`): "Revert File" first takes the mark away and then loads the file. The loading does nothing while a save of this file runs. When the save ends and the text has changed since its start, the save does not touch the mark.

Order of events:

1. The user deletes a paragraph and presses Ctrl+S, or automatic saving starts. VS Code begins to write the text without the paragraph.
2. The user presses Ctrl+Z. The paragraph is back in the document.
3. The host reads the file. The write has not reached the disk yet, so the file still has the old text, with the paragraph. Document and file are the same, the mark is there, the view is active.
4. "Revert File" takes the mark away and does not load, because the save runs.
5. The save ends. The file has no paragraph, the document has it, and **there is no unsaved mark**.
6. The user closes the tab. VS Code does not ask, and the paragraph is lost.

VS Code does not load the file by itself in step 5 either, because it knows the time and size of its own save. The moment is short on a local disk. It is longer on a network drive, a synchronised folder or a remote computer.

Section 4 says that nothing is lost if the file changes between the reading and "Revert File" (`spec.md:48`). That does not hold for our own save.

**Proposal:** no "Revert File" while a save of the document runs. VS Code tells of the start with `onWillSaveTextDocument` and of the end with `onDidSaveTextDocument`. A save that fails sends no end; then the mark stays until the next save that works, as today.

### M1 (medium): the active tab changes at the wrong moment

`spec.md:31` gives three conditions, but not their order. The diagram (`spec.md:171-173`) reads the file before it asks for the active tab, which is right; the text does not say that it matters.

Order of events: `x` is typed in `a.md`, Ctrl+Z, then at once Ctrl+Tab to `b.md`, which has unsaved changes. If the active tab is checked before the reading, the whole reading is a window in which "Revert File" hits `b.md`. If it is checked after the reading, a small window stays: the way of the command from the extension to the window. It grows when another extension blocks the extension host at that moment, because the change of the tab then arrives late.

**Proposal:** check the mark, the text and the active tab after the reading, without any waiting between the checks and the command. Name the rest of the risk in section 4, so that the user accepts it knowingly. The command offers no way to exclude it.

### M2 (medium): a drive that does not answer

The task runs alone in the queue (`src/editQueue.ts:29-36`), and `run` waits for it without a limit (`src/editQueue.ts:55`). Tried with the real `EditQueue`: with a task that never ends, a text that is typed afterwards is never written.

Order of events: a file on a network drive, `x`, Ctrl+Z, the drive stops answering, the user goes on typing. Nothing of it reaches the document. When "Revert File" itself hangs, the mark is already gone, so VS Code closes the tab without asking.

**Proposal:** read the file before the task, outside the queue. The task then only checks and runs the command, and the queue waits for it for 2 seconds at most. Read in VS Code: a letter that is written while "Revert File" loads is not overwritten, because VS Code drops the loaded text when the document has changed, and the mark comes back. So the limit costs nothing.

### M3 (medium): a save that still runs is taken for another program

`spec.md:41` covers a save that "has just ended". It does not cover a save that has written the file but has not ended yet. In that time the file has the text of the save, `loaded` has the text before it (`src/saveState.ts:98` runs only after `fileSaved`), and the document may be newer than both. So the check says "newer text", and the second save does not run. The bar shows "Not sent: the file has newer text from another program" although there is none, until the first save ends.

Tried: the check as specified, and `sendOrder.test.ts` with 5000 runs.

| Stand-in for VS Code | Saves left out although nobody else wrote | `sendOrder.test.ts` |
| --- | --- | --- |
| as today: writing and reporting in one step | 0 | green |
| the file is written first, reported a step later | 26 | green |
| the same, and no check while another save of ours runs | 0 (also with 20000 runs) | green |

So the test that "has to stay green" (`spec.md:112`) does not see this fault: its stand-in writes and reports in one step, and nothing counts saves that were left out. Running our saves strictly one after the other is not the answer: in the trial it brought back "sent what nobody sent" in 3 of 5000 runs.

The same happens with a save by Ctrl+S or by automatic saving that runs at that moment. Our own counter does not know it, but the signal from H2 does.

**Proposal:** if another save of the document runs, the check is left out and the save runs as today. Extend the stand-in of `sendOrder.test.ts` as in the second row and count the saves that were left out.

### M4 (medium): the button of a group that is not active

The conditions of the two buttons use `graspmark.formattedViewActive` (`package.json`, `editor/title`). This key is one value for the whole window (`src/activeView.ts:12-14`), not one for each group.

Input: `workbench.editor.alwaysShowEditorActions` is on. Group 1 is active and shows `a.md` in the formatted view. Group 2 shows `b.md` as plain text. The button of group 2 is "Open plain text" and gives `b.md`. The new search (`spec.md:36`) looks for a tab that shows `b.md` in the formatted view and finds none. The specification does not say what happens then; the diagram says "Message", and both messages of `spec.md:35` would be wrong. The other way round it is the same. So the example "the tab of that group is switched" (`spec.md:95`) works only if both groups show the same kind of view.

**Proposal:** use `activeCustomEditorId == 'graspmark.formattedView'` in the four conditions of `editor/title`. Read in VS Code: it sets this key for each group. The keys keep `graspmark.formattedViewActive`. Say also what happens with a file and no tab. Also say that for "Open formatted view" the view to be left is, as today, plain text, the right side of a comparison or another custom editor (`src/extension.ts:15-22`).

### M5 (medium): a preview tab is already gone

A click in the Explorer opens a file as a preview tab, with its name in italics. Input: this is the only tab of its group, without unsaved changes, and there is a second group. The specification opens the other view first. Read in VS Code: a new preview takes the place of the old preview, so the old tab closes by itself. Then `tabGroups.close(tab)` throws "Tab close: Invalid tab not found!", and the user sees an error although the switch worked.

**Proposal:** after opening, look for the old tab again and close it only if it is still there. Add an example with a preview tab.

### M6 (medium): Graspmark asks where VS Code would not

Read in VS Code: it does not ask when the same tab is also open in another group, because nothing is lost then. This also explains the "Not explained" trial at the end of `facts.md`.

Input: `a.md` is open in the formatted view in two groups, unsaved, and it is the only tab of the first one. The user switches the first one. As specified, Graspmark asks. "Don't Save" throws the text away in both groups, although the second one would have kept it.

**Proposal:** ask only if no other tab shows the file. Otherwise the document stays open there, and the switch goes on without a question. If the other tab shows the file in another view, VS Code may still ask when the old tab closes; "Cancel" then leaves both views open. Try this case in Phase 3.

### M7 (medium): section 2 is not complete

- `src/documentSync.ts` is missing. The queue is private there (`src/documentSync.ts:33`), and a view offers only `changeText` and `whenWritten` (`src/documentSync.ts:49-61`). `whenWritten` ends the task before the caller goes on, so it cannot be used for a task that runs alone. A new function is needed, and with it `test/support/documentSync.test.ts`.
- `package.json` and `test/support/markdownFiles.test.ts` are missing, if M4 is accepted: the test checks the conditions with a pattern (`CONDITION`).
- `test/support/sendOrder.test.ts` "keeps running unchanged" (`spec.md:112`). It builds an `OpenDocument` with an object of its own (`sendOrder.test.ts:67`). A new required member of `HostDocument` (`src/openDocument.ts:8-15`), for example for "Revert File", breaks the type check of the tests.
- `test/support/saveState.test.ts` is listed, but two of its tests fail with the specified check, because the file is now read before `save` is called: "is none while a save of ours runs" and "does not believe a reading during which a save of ours began" (tried). The plan has to say how they change, so that nobody loosens them on the way.

### L1 (low): an unsaved change of the line ending

The host compares texts in which every line ending is `\n` (`src/markdownEditor.ts`, `readFile` and `readText`). Input: the user changes the line ending of the document from CRLF to LF in the status bar, does not save, types `x` in the formatted view and takes it back. The texts are the same for the host, "Revert File" runs, and the change of the line ending is gone without a message. The rule says "exactly the text of the file".

**Proposal:** compare the line endings too. For a file with both kinds the mark then stays, which does no harm.

### L2 (low): untitled documents

The user guide allows the switch for a document that is not saved yet (`docs/user-guide.md:52`). Read in VS Code: "Revert File" leaves untitled documents out, so "Don't Save" does nothing, and VS Code asks a second time when the old tab closes. "Save" gives the text to a new file, and the other view then opens the old, empty untitled document.

**Proposal:** for a document without a file keep the order of today, and accept that the group closes.

### L3 (low): rule text and diagrams

- `View.SwitchCommands` still says "If the file has unsaved changes, VS Code asks whether to save them." In one case Graspmark asks now.
- The new sentence names only the command "Open plain text"; the key does the same.
- Diagram "Switching the view": the branch "Save fails, nothing is switched" is missing. Diagram "Undo": the condition "has the unsaved mark" is missing. Diagram "Send and Save": "last text not known: save" is missing.

### L4 (low): a letter on its way

Input: `a.md` is saved and the only tab of its group. The user types a letter and presses Shift+Alt+V at once. The letter waits in the queue, the document has no mark yet, so nothing is asked and the other view opens. Then the letter is written, VS Code asks at the closing, and "Cancel" leaves both views open. No text is lost.

**Proposal:** wait for the edits of the view before looking at the mark.

### L5 (low): AltGr and Ctrl+K

On Windows the browser reports AltGr as Ctrl and Alt together. On a Hungarian keyboard AltGr+K gives "ł". If the handler looks at the place of the key, this letter starts the waiting, and the next letter is lost. AltGr also sends a key of its own, `AltGraph`, which is not in the list "Ctrl, Shift, Alt or Cmd" (`spec.md:29`): after Ctrl+K it would count as the second key.

### L6 (low): "Save" in the question of Graspmark

This is a new save by Graspmark, and the specification does not say whether the check for newer text holds for it. Without the check it can overwrite newer text of the same length, as VS Code's own question does today. `SaveState` exists only while a formatted view of the document is open, so the check cannot cover the switch from plain text.

**Proposal:** leave it unprotected, like Ctrl+S, and say so in section 1. The user decides.

## 3. Proposed changes of the specification

Not applied. The wording of the rules is the user's.

**Section 1**

```diff
-Not part of this: joining the two texts (Milestone 1d), Ctrl+S and automatic saving over newer text, shortcuts with two keys that begin with another key than Ctrl+K, a pinned tab that loses its pin.
+Not part of this: joining the two texts (Milestone 1d), Ctrl+S, automatic saving and "Save" in the question at the switch over newer text, shortcuts with two keys that begin with another key than Ctrl+K, a pinned tab that loses its pin.
```

**Section 2**

```diff
-- `src/openDocument.ts`, `src/markdownEditor.ts`: take the mark away after such an edit.
+- `src/openDocument.ts`, `src/documentSync.ts`, `src/markdownEditor.ts`: take the mark away after such an edit; know whether a save of the document runs.
+- `package.json`: the buttons ask for the view of their own group (`activeCustomEditorId`).
-- Tests: `test/features/View.feature`, `File.feature`, `Send.feature` and their steps; `test/window/realVsCode.ts`, `test/window/observations.ts`; `test/support/saveState.test.ts`, `test/support/questionFile.ts`, `test/browser/editorPage.ts`.
+- Tests: `test/features/View.feature`, `File.feature`, `Send.feature` and their steps; `test/window/realVsCode.ts`, `test/window/observations.ts`; `test/support/saveState.test.ts` (two tests change, because the file is read before the save), `test/support/documentSync.test.ts`, `test/support/sendOrder.test.ts`, `test/support/markdownFiles.test.ts`, `test/support/questionFile.ts`, `test/browser/editorPage.ts`.
```

**Section 3, "Second key"**

```diff
-A handler in front of all other key handlers of the editor remembers Ctrl+K (Cmd+K on a Mac) for 5 seconds. The next key that is not Ctrl, Shift, Alt or Cmd is taken
+A handler in front of all other key handlers of the editor remembers Ctrl+K (Cmd+K on a Mac), without Shift, Alt or AltGr, for 5 seconds. The next key that is not Ctrl, Shift, Alt, AltGr or Cmd is taken
```

**Section 3, "Undo"**

```diff
-After the edit is written, the host runs a task alone in the queue of the document (`EditQueue.alone`), so no other edit of a view can come in between. If the document has the unsaved mark, its text is that of the file and its formatted view is the active tab, the host runs `workbench.action.files.revert`. This command works on the active tab, so without the last condition it could hit another file.
+After the edit is written, the host reads the file, outside the queue. Then it runs a task alone in the queue of the document (`EditQueue.alone`). The task runs `workbench.action.files.revert` if all of this holds: the document has the unsaved mark, its text and its line ending are those of the file, no save of the document runs, and its formatted view is the active tab. Nothing waits between these checks and the command. This command works on the active tab, so without the last condition it could hit another file. During a running save it would take the mark away without loading the file. The queue waits for the command for 2 seconds at most.
```

**Section 3, "Switch"**

```diff
 - With a file, the tab in front of its group that shows this file in the view to be left counts: first in the active group, then in the others.
+- For "Open formatted view", the view to be left is plain text, the right side of a comparison or another custom editor, as today. If no tab is found, nothing closes, and the message of the command appears.
 - The other view opens in the group of that tab (`viewColumn`).
```

```diff
-If the tab is the only one of its group and there are more groups, the other view opens first and the tab closes afterwards, so that the group stays. With unsaved changes VS Code would ask in between, and "Cancel" would leave both views open. So in this one case Graspmark asks before it opens anything, with the same three answers. "Save" saves; if that fails, nothing is switched. "Don't Save" runs "Revert File" on that tab. "Cancel" changes nothing.
+If the tab is the only one of its group and there are more groups, the other view opens first and the tab closes afterwards, so that the group stays. If the other view has already taken the place of a preview tab, there is nothing left to close. With unsaved changes VS Code would ask in between, and "Cancel" would leave both views open. So in this one case Graspmark asks before it opens anything, with the same three answers. It first waits for the edits of the view that are on their way. It does not ask if another tab shows the file, because nothing is lost then. "Save" saves; if that fails, nothing is switched. "Don't Save" brings the tab to the front with the focus in it, checks that it is the active tab, and runs "Revert File". If it is not the active tab, or the document still has the mark afterwards, nothing is switched. "Cancel" changes nothing. A document without a file is switched in the order of today, and its group may close.
```

**Section 3, "Newer text"**

```diff
 If a save has just ended and its text was not read yet, the text of the file counts as the last saved one, so that our own save is not taken for another program.
+While another save of the document runs, also one by the user or by VS Code, the file can already have its text. Then the check is left out, and the save runs as today.
```

**Section 4**

```diff
-- **The file changes between the reading and "Revert File":** its newer text is loaded into the view. Nothing of the user is lost, because the document had the text of the file.
+- **Another program changes the file between the reading and "Revert File":** its newer text is loaded into the view. Nothing of the user is lost, because the document had the text of the file.
+- **A save runs during undo:** the mark stays. Otherwise the document could differ from the file without a mark.
+- **The user goes to another tab in the moment between the last check and "Revert File"** (milliseconds, longer if another extension blocks the extension host): the command can hit the other file and throw away its unsaved changes. The command cannot be given a file.
+- **The drive does not answer after undo:** the mark stays, and typing goes on after 2 seconds at most.
```

**Section 5, `File.UndoTakesMarkAway`, new examples**

```diff
 | `x` typed, undo, the active tab is another file | nothing is reverted |
+| `x` typed, a save that still runs, undo | the mark stays |
+| `x` typed, undo, the user goes to another file while the file is read | nothing is reverted |
+| `x` typed, undo, "Revert File" does not end, `y` typed | `y` is in the document |
+| the line ending changed and not saved, `x` typed, undo | the mark and the new line ending stay |
```

**Section 5, `View.SwitchCommands`**

```diff
-**Rule: View.SwitchCommands,** added at the end: "Only a tab of the switched file is replaced, and the other view opens in the same tab group. If the active tab is not a formatted view, the command "Open plain text" changes nothing and says so."
+**Rule: View.SwitchCommands.** The sentence "If the file has unsaved changes, VS Code asks whether to save them." becomes: "If the file has unsaved changes, a question appears whether to save them." Added at the end: "Only a tab of the switched file is replaced, and the other view opens in the same tab group. If the active tab is not a formatted view, the command "Open plain text" changes nothing and says so."
```

```diff
-| two groups, the button of the group that is not active | the tab of that group is switched, the other group stays the same |
+| two groups with the same kind of view, the button of the group that is not active | the tab of that group is switched, the other group stays the same |
+| the same with a formatted view in the active group and plain text in the other one, and the other way round | the same |
+| two groups, the only tab of one is a preview tab and is switched | both groups stay, no error message |
 | the same, "Don't Save" | the other view, the text of the file |
+| the same, while the active group shows `b.md` with unsaved changes | the other view of `a.md`; `b.md` keeps its text and its mark |
+| the same, while the focus is in "Open Editors" on `b.md` with unsaved changes | the same |
+| the only tab of a group, unsaved, the same file also in the other group | no question from Graspmark, the text stays in both groups |
```

The first three rows replace the row of the button and stand before the rows with unsaved changes. "The same" in the last rows means: two groups, the only tab of one, unsaved, "Don't Save".

**Section 5, `Send.UnreadNotSent`, and the random orders**

```diff
 | "Send", a letter, "Send" again | both are saved |
+| "Save" while a save still runs, nobody else writes | both are saved, the bar never says "newer text" |
-- **Random orders:** `sendOrder.test.ts` keeps running unchanged and has to stay green.
+- **Random orders:** the rules of `sendOrder.test.ts` stay the same and have to stay green. Its stand-in for VS Code writes the file first and reports the save a step later, as VS Code does. New: no save is left out if no other program has written the file.
```

**Section 6** (not rendered)

```diff
 Queue -> Code : write the edit
-Queue -> Code : read the file
-alt same text, and the view is active
+Queue -> Code : read the file, before the task alone
+alt unsaved mark, same text, no save runs, and the view is active
   Queue -> Code : Revert File
```

```diff
     else (Save or Don't Save)
       :Save or revert;
+      if (Worked?) then (no)
+        stop
+      endif
     endif
```

```diff
-if (Other text than last loaded or saved,\nand other than the document?) then (yes)
+if (Last text known, no other save runs,\nother text than last loaded or saved,\nand other than the document?) then (yes)
```

## 4. Checked without a finding

- **Second key:** `preventDefault` without stopping the event ends the key handling of the editor and leaves the key to VS Code. A held Ctrl+K sends the key again and ends the waiting, as in VS Code.
- **`undone`:** an edit that replaces a waiting one (`src/editQueue.ts:25`), or a text that is sent again (`src/pageText.ts:53-55`), can lose the sign or keep it too long. Both do no harm, because the host compares the texts itself. At worst the mark stays.
- **Typing during the task:** the edit waits and is written afterwards. "Revert File" with the same text brings no change from outside.
- **Emptying the done box after undo** (`src/editor/sendBar.js`, `changedByUser`): the text then differs from the file, so nothing is reverted.
- **`lastActiveDocument`:** only `src/extension.ts` uses it.
- **The document that was unsaved from the start:** the save runs as today, as section 4 says.
- **`brief.md`** agrees with the specification. It needs no change for these findings.

## 5. Not checked

- No trial in a window of VS Code. H1, H2, M1, M4, M5, M6 and L2 come from reading its program files and our code. H1, H2 and M5 deserve a trial at the start of Phase 3.
- `npm test`, `npm run test:all`, lint and type check did not run in the repository, because no code has changed.
- macOS and Linux, input methods such as those for Chinese, dead keys, tabs in a separate window, locked tab groups, notebooks.
- The PlantUML diagrams were read, not rendered.
