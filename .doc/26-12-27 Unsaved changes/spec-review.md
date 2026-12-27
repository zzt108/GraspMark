# Spec review: joining unsaved changes with the file on disk

Reviewed on 2026-12-27: `spec.md`, `brief.md`, `facts.md`, `001 unsaved changes.md`, against the code on `main` and the program files of VS Code 1.151.1.

## Summary and verdict

**Verdict: needs changes.** The main idea holds: one join, own edit before the save, then the time set back. The trials support it.

Three points can lose or send text as the spec is written:

- The spec uses "VS Code then refuses the save" as its safety net. VS Code refuses only if the size of the file differs too. The feature exists for the cases where this net has a hole (finding 1).
- Without the common text, Graspmark cannot know whether VS Code would notice the newer text, but the spec makes it decide that (finding 2).
- A tick that is on its way from the page survives the join, so a ticked box can be saved with questions that nobody has seen (finding 3).

The other findings are gaps that Phase 2 would have to guess.

| Severity | Findings |
| --- | --- |
| HIGH | 1, 2, 3 |
| MED | 4 to 14 |
| LOW | 15 to 19 |

"Read" means read in the program files of VS Code 1.151.1 or in the source. "Tried" means a small Node experiment with the real modules of `src/`.

VS Code's check before it writes (read, `workbench.desktop.main.js`, in the function that throws "File Modified Since"). It refuses only if all three are true:

1. The time of the file is later than the time that VS Code remembers.
2. The size of the file differs from the size at the last load or save of VS Code.
3. The bytes of the file differ from the bytes to be written.

The backlog says the same (`.doc/plans-issues.md:80`).

## Findings

### 1. [HIGH] "VS Code refuses the save" is not a safe way out

Evidence: `spec.md:64`, `spec.md:66`, `spec.md:81`, `spec.md:83`, `spec.md:130`, and the check above.

The spec leaves the save to VS Code if a step fails, if 1 second is over, if the file is not quiet, if the text cannot be decoded, and if step 3 finds other text. It says "no text is lost" and "A write after step 2 gives the file a new time, so VS Code refuses then too". Both are false if the newer text has the size of the last loaded or saved text, or an older time.

Orders that lose text without a message:

- The last loaded text has 100 bytes. Another program writes 100 other bytes. The user presses Ctrl+S and types a letter while the handler writes its edit. VS Code drops the edit (`src/editQueue.ts:2`, "VS Code drops a change"). The handler gives up and leaves the time. VS Code saves over the text.
- Another program writes 120 bytes. The handler joins them and sets the time back. A third write has 100 bytes. Step 3 sees it and restores the time. The size is the known one, so VS Code saves over it.
- The newer text has the known size, but its characters cannot be read in the encoding of the document. No join, and VS Code saves over it.

Trial 10 shows the refusal only for text that VS Code notices.

Proposed change: try again instead of giving up, and keep what was read.

```diff
-3. Read the file again. If it has other text than in step 1, restore its time, so that VS Code refuses the save. The watcher then joins that text.
+3. Read the file again. If it has other text than in step 1, start again with step 1.
 
-If a step fails, or 1 second is over, the handler does not set the time back, or restores it. VS Code then refuses the save, as today, and no text is lost. A write after step 2 gives the file a new time, so VS Code refuses then too (trial 10).
+If VS Code drops the edit of step 1, the handler reads and joins again. If 1 second is over, or a step fails for another reason, the handler restores the time. VS Code then refuses the save if the file is newer and its size differs from the last loaded or saved text. Otherwise VS Code saves over the newer text. So Graspmark remembers the last text that it read and could not join. If the save goes through, it joins that text into the document after the save, and the document is unsaved again.
+
+What stays open: a write after step 3 that has the size of the last loaded or saved text, or an older time. Nobody has read it, so it is lost. The formatters of other extensions run in this time, so it can be longer than a few milliseconds. The same holds for text that cannot be read in the encoding of the document.
```

New examples for `File.SaveKeepsNewerText`: "same length, and the user types while Graspmark writes the joined text" and "a second write of the length of the old text during the save". Both expect all texts in the document.

"Send" and "Save" of Graspmark do not have this hole as long as they stop before they ask VS Code to save, as `src/saveState.ts:94` does. Keep that.

### 2. [HIGH] Without the common text, Graspmark cannot tell whether VS Code would notice the change

Evidence: `spec.md:79`, `spec.md:145`, and the diagram at `spec.md:205` ("or VS Code would overwrite it?").

The answer depends on the time and size that VS Code remembers from its last load or save. If the document was unsaved before the view was opened, Graspmark never saw them. It knows only the file at the opening of the view.

Order that loses text:

1. VS Code loads 100 bytes. The user types in the plain-text editor.
2. Another program writes 120 bytes. The user opens the formatted view. Graspmark remembers 120 bytes.
3. The other program writes 100 bytes. Graspmark sees another size and a newer time, so it expects a refusal and only shows "Merge".
4. Ctrl+S. For VS Code the size is the known one. It saves over the text.

Proposed change: do not ask the question at all.

```diff
-- **Ctrl+S before the click on "Merge".** Usually VS Code refuses the save, and the bar stays. If VS Code would not notice the change (same length or older time), Graspmark merges by itself before the save, because the text of the other program would be lost otherwise.
+- **Ctrl+S before the click on "Merge".** If the file has other text than at the opening of the view, Graspmark merges by itself before the save. It cannot tell whether VS Code would refuse, because it does not know the size and the time that VS Code remembers. Automatic saving does the same.
```

This is simpler, but it says more than the user decided: "Merge" would then also run by itself in the usual case of Ctrl+S. **The user has to decide.** The other choice is to keep the bar and accept the loss in the order above, and to write it under "What stays open". I recommend the change. The diagram, `File.MergeOffered` and the brief follow from the decision.

### 3. [HIGH] A tick on its way from the page survives the join

Evidence: `spec.md:70`, `spec.md:160`, `src/pageText.ts:82-93`, `src/editor/sendBar.js:179-195`.

Only the join of the host empties the box. The page joins too, and it keeps the user's tick.

Order:

1. The user ticks the box by hand. The post is on its way to the host.
2. The host joins new questions. Its document has an empty box, so there is nothing to empty.
3. The post arrives. The host does not write it, because it does not know the change (`src/documentSync.ts:80`).
4. The page gets the joined text, joins its tick with it, and posts again. Now the host accepts it.
5. Automatic saving, or a Ctrl+S that is still in its handler or formatter, saves the ticked box with questions that the user could not read.

Tried with the real `OpenDocument` and `PageText`: the document ended as `q1\nNEW QUESTION\n\n- [x] done SIGN`. The spec's own random orders (`spec.md:172`, "no ticked box is saved together with text that came in after the tick") would fail only if they count from the moment the text reaches the view, so the definition matters.

Proposed change:

```diff
 **The done box.** If the user has ticked the box and new text comes in before the save, the tick is taken back: the join uses the user's text with an empty box. If the file itself has a ticked box, it stays ticked. So a save never sends questions that the user could not read.
+The page does the same. If the user's tick is not in the document yet when new text arrives, the page empties the box before it posts the joined text, and the bar says "The file has changed. Not sent.".
```

```diff
-| `src/editor/sendBar.js`, `src/messages.ts` | New texts of the bar and the button "Merge", also in files without a done box. |
+| `src/editor/sendBar.js`, `src/messages.ts` | New texts of the bar and the button "Merge", also in files without a done box. Empties the box if new text arrives while the tick is on its way. |
```

New example for `Send.UnreadNotSent`: "the box is ticked by hand, and new questions arrive before the tick is in the document": the box is empty, the same bar. In `spec.md:172` say "text that was not in the view when the user ticked".

### 4. [MED] When the common text may change is not said

Evidence: `spec.md:42` ("After a join, the text of the file becomes the new common text").

If VS Code drops the edit of the join, for example because the user typed, the joined text is not in the document. If the common text was changed already, the next save finds "file same as the common text, nothing to do", sets the time back, and overwrites the other program's text. Section 3 asks for a check only in the handler, not for the watcher and "Send".

```diff
-After a join, the text of the file becomes the new common text.
+After a join, the text of the file becomes the new common text, but only when the document holds the joined text. If VS Code drops the edit, the old common text stays, and Graspmark reads and joins again.
```

Add this to `fileJoin.test.ts` in `spec.md:173`.

### 5. [MED] The time that Graspmark remembers can be later than the one VS Code compares with

Evidence: `spec.md:42`, `spec.md:63`, `spec.md:215`.

VS Code takes its time from the load or from its own save (read: `updateLastResolvedFileStat`; it only ever moves forward). Graspmark can ask for the time only later. If another program writes in between, Graspmark remembers the time of that write.

Order: VS Code saves (time 1). Another program writes (time 2). Graspmark reads the file after the save and remembers time 2. It joins the text. Ctrl+S: the file has time 2, "not newer", so nothing is set back. VS Code compares with time 1 and refuses, at each Ctrl+S, until somebody writes the file again. The same happens if the view is opened between a write and VS Code's load. No text is lost, but "After that, saving works" (`spec.md:9`) is not true.

Every time that is not later than VS Code's is accepted, so no remembered time is needed. The spec uses a fixed old date after "Merge" already. The trials used a time before the last loaded one (`facts.md:33`), not the same time.

```diff
-2. Set the time of the file back to the time that belongs to the last load or save. After "Merge" this time is not known, so a fixed old date is used. Only then does VS Code accept the save.
+2. If Graspmark has joined text since the last load or save, or the file is newer than Graspmark remembers, set the time of the file to a fixed old date. VS Code accepts every time that is not later than its own, and Graspmark cannot know that time for certain.
```

Then the last common text needs no time beside it. Tried: Windows gives a time in whole milliseconds back unchanged (3000 of 3000), so rounding is no reason against either way.

### 6. [MED] The common text after a save, and the file during a save

Evidence: `spec.md:84`, `spec.md:42`, `src/saveState.ts:64`, `src/saveState.ts:134`.

Three cases are open:

- **Which common text for the join after a save?** The user types during the save, and another program writes right after it. The document at `onDidSaveTextDocument` already has the typed letters, but the file never had them. Tried: file `X\nab`, document `abc`. With the document's text `abc` as the common text the result is `X\nab`, so the typed letter is gone. With the text that VS Code saved (`ab`) it is `X\nabc`. With an older text it is `X\nab\nabc`: a doubled line, but nothing lost.
- **The watcher during a save.** VS Code has written `ab`, the user has typed `abc`, and the save is not reported yet. The file is neither the common text nor the document. Tried: the join gives `ab\nabc`, a doubled line without another program.
- **The file cannot be read after the save.** `src/saveState.ts:134` then keeps `loaded`, which line 64 has set to the document's text, with letters that are not in the file. The next join removes them, as in the first case.

```diff
-- **Our own saves and formatters.** After a save the file must have one of the texts that the document had since the save began. If it has another one, another program has written it, and it is joined.
+- **Our own saves and formatters.** From the beginning of a save until the next one, a file that has one of the texts that the document had since that beginning counts as our own save, also for the watcher. That text becomes the common text. If the file has another text, another program has written it, and it is joined. The common text for this join is the text that the document had when the save began, after the join of the handler, not the text at the end of the save: letters typed during the save are not in the file, and a join would take them for deleted. VS Code does not tell when a save fails, so the rule does not wait for an end. If the file cannot be read after a save, the text from the beginning of the save is used too.
```

### 7. [MED] "Without unsaved changes Graspmark does nothing" misses two orders

Evidence: `spec.md:52`.

- **The user types between the write and VS Code's load.** The watcher event finds a document without unsaved changes, so Graspmark does nothing. The user types a letter. VS Code then stops its load (read: "without resolving because model content changed"). No further event comes. The new text does not appear until the next write or save. `File.UnsavedJoined` is broken.
- **A letter typed during a save.** VS Code tells extensions "no unsaved changes" although the letter is not in the file (`src/saveState.ts:2-3`, and the `@slow` scenario "VS Code calls a file saved that is not" in `Send.feature`). VS Code itself does not load, because for it the document is unsaved. Neither side acts.

```diff
-Without unsaved changes VS Code loads the file itself, as today, and Graspmark does nothing.
+If the document has the common text, VS Code loads the file itself, as today, and Graspmark does nothing. The text decides, not VS Code's mark for unsaved changes, which can be missing after typing during a save. Graspmark remembers the event until the document has the text of the file. If the user types before VS Code has loaded the file, VS Code does not load it any more, and Graspmark joins.
```

New example: "the other program writes, and the user types a letter before VS Code has loaded the text": both changes.

### 8. [MED] The 1.5 seconds are shared, and four failures switch the handler off

Evidence: `spec.md:54`, `spec.md:66`; read in `extensionHostProcess.js`, `$participateInSave`, thresholds `timeout: 1500, errors: 3`.

- The 1.5 seconds hold for the handlers of all extensions together. They run one after the other. If the time is over before Graspmark's turn, its handler is not called. The window side gives up after 1.75 seconds.
- A handler that throws or takes longer than 1.5 seconds counts as failed. After four failures VS Code ignores it until the document is opened again. The count never goes down. Then Ctrl+S is unprotected without a message, and `saveStarts` (`src/markdownEditor.ts:236`) is not called any more either.
- A rejected handler does not stop the save.

```diff
+The time is shared with the handlers of other extensions, and VS Code ignores a handler for good after four failures. So the handler never throws, and it always ends within 1 second, also if a file operation hangs: it then stops waiting and does nothing more. If another extension uses up the time, Graspmark is not called. This stays open.
```

Add a unit test: every step fails or hangs, and the handler still ends in time without an error.

### 9. [MED] Some saves do not call the handler

Evidence: `spec.md:44` ("One join, three occasions"), `spec.md:54` ("Any other save"), `spec.md:120` ("no save overwrites text"). Read: `skipSaveParticipants` in `workbench.desktop.main.js`.

VS Code skips all handlers for "File: Save without Formatting" (Ctrl+K Ctrl+Shift+S), for the "Save" question and the automatic save when the window is closed, and for the saves of its own chat edits. Effects:

- Newer text with the known size, or an older time, is overwritten.
- After an ordinary join, "Save" at closing the window is refused, because nobody sets the time back.
- After a restart with unsaved text, VS Code keeps the old time and Graspmark does not know the common text. So the user gets "Merge" for a text that was joined already, and changed lines can appear twice.

The brief says "A Ctrl+S és az automatikus mentés sem írja felül". This holds for a window that stays open.

```diff
 - **What stays open:** a program writes before the view is opened, over unsaved changes, and VS Code does not notice it. Nobody can tell this from the user's own changes, so Ctrl+S overwrites it, as today.
+- **Saves without the handler:** VS Code does not call it for "File: Save without Formatting", for a save while the window is closed, and for its own chat edits. There everything stays as today: VS Code refuses, or overwrites text that it does not notice. After a restart with unsaved text the common text is not known.
```

Proposed rule text, for the user to decide. The present text says "no save", and `spec.md:80` already has an exception:

```diff
-**Rule: File.SaveKeepsNewerText.** While a file is open in the formatted view, no save overwrites text that another program has written into the file since it was last loaded or saved. Graspmark first puts that text into the document, so the saved file holds the text of both. This holds for Ctrl+S, automatic saving and the question at closing a tab.
+**Rule: File.SaveKeepsNewerText.** If another program has written into a file that is open in the formatted view, Ctrl+S, automatic saving and "Save" in the question at closing a tab keep that text: Graspmark first puts it into the document, so the saved file holds the text of both. "Save without Formatting" and closing the window are not protected.
```

### 10. [MED] "Merge" can appear although nobody else wrote, and its end is not described

Evidence: `spec.md:50`, `spec.md:78`, `spec.md:72`.

- The bar offers "Merge" "when a save does not end within 2 seconds while the file has other text than the document". For an unsaved document this is true for every save that is slow or refused, for example by a write-protected file or a formatter that takes 3 seconds. A click then doubles the user's own changes. Tried: document `one!\ntwo\nthree`, file `one\ntwo\nthree` gives `one\none!\ntwo\nthree`. It also contradicts row 2 of `Send.UnsavedExplained` (`spec.md:168`): "VS Code refuses the save, the file has no newer text".
- `spec.md:78`: "'Send' and 'Save' do not save until then." It is not clear until when. Read literally, "Send" never works in a file that was unsaved before the view was opened, also if nobody else writes. Today it works.
- Nothing says when the bar goes away, or whether "Send" can be pressed while it shows "Merge" or "cannot read".

```diff
-The bar offers "Merge" when the file changes after the opening, and when a save does not end within 2 seconds while the file has other text than the document. "Send" and "Save" do not save until then.
+The bar offers "Merge" when the file changes after the opening, and when a save has not ended after 2 seconds and the file is not write-protected. In the second case Graspmark cannot tell a slow save from a refused one, or newer text from the text that the user started from. So "Merge" can double lines that only the user has changed. The bar goes away when the document is saved or loaded, or when the file has the text of the document. As long as the bar shows "Merge" or says that the newer text cannot be read, "Send" cannot be pressed. If the file has not changed since the opening, "Send" and "Save" work as today.
```

Also say in "What stays open" that "Send" has the same limit as Ctrl+S if the program wrote before the opening and VS Code did not notice it. (The limit for Ctrl+S is known already.)

### 11. [MED] A rule that the feature breaks, and files missing in section 2

Evidence: `test/features/Send.feature:73-74`, `spec.md:17`, `spec.md:33-34`, `spec.md:99-105`.

- `Send.BarShown` says: "The bar below the text appears only during the sending, or if the user has to do something so that the answers are sent". After this feature the bar also appears in files without a done box. The rule is not in the table of section 5. The words about the bar at the head of `Send.feature` ("Its button is "Send", "Undo" ... or "Save"") and the comment in `File.OutsideChangeKept` ("Milestone 1d ... is about that case") are out of date too.
- `src/editor/editor.js` connects the bar with the page (lines 111 to 114) and has to pass on "Merge".
- `src/pageText.ts` sends waiting edits again before "Send" and "Save" (lines 39 to 55). "Merge" needs the same, or it joins without the last letters.
- `test/probe/hostCode.ts` creates the provider for the `@slow` examples in VS Code.
- `src/documentSync.ts:98` needs a page and its numbers for each change by the host. The spec names the new way, so only the tests in `test/support/documentSync.test.ts` are missing in the list.

```diff
 | `src/editor/sendBar.js`, `src/messages.ts` | New texts of the bar and the button "Merge", also in files without a done box. |
+| `src/editor/editor.js`, `src/pageText.ts` | Pass "Merge" on, after the edits that wait. |
-| `test/features/File.feature`, `test/features/Send.feature`, their steps, `test/support/`, `test/window/`, `test/browser/` | Rules of section 5. |
+| `test/features/File.feature`, `test/features/Send.feature`, their steps, `test/support/`, `test/window/`, `test/browser/`, `test/probe/` | Rules of section 5, also the words at the head of `Send.feature`. |
```

Proposed wording for the rule, for the user to decide:

```diff
-The bar below the text appears only during the sending, or if the user has to do something so that the answers are sent, for example save them.
+The bar below the text appears only during the sending, if the user has to do something so that the answers are sent, for example save them, or if the file has newer text that Graspmark cannot join by itself.
```

### 12. [MED] Restoring the time can put a wrong time on the file

Evidence: `spec.md:64`, `spec.md:86`, `spec.md:131`.

- **Another program writes after step 2.** The file then has a new, true time. "Restore its time" would replace it with the older time from step 1. Programs that compare times would not notice the write.
- **Two saves within 5 seconds.** The first is refused. The second finds the date that Graspmark set, and remembers it as the real time. The real time is lost.
- **The last view closes, or VS Code ends, within the 5 seconds.** `spec.md:89` ends the watcher with the last view, and nothing says that the restoring outlives it.

```diff
-- **The time of the file** is restored if no save has ended 5 seconds after it was set back.
+- **The time of the file** is restored if no save has ended 5 seconds after it was set back, or at once if the last view closes or the extension stops. Graspmark restores it only if the file still has the date that Graspmark set. A second save in this time keeps the first real time. If VS Code crashes, the old date stays.
```

### 13. [MED] Undo after both changed the same line leaves the user's old line

Evidence: `spec.md:85`, `spec.md:117`, `test/features/File.feature`, rule `File.ConflictShowsBoth` ("Undo directly after such a conflict takes the lines of the user out again and leaves those from outside").

Today the page makes this join, so the user's line is one undo step. In the new design the host makes it, and the page gets only an added line. Tried: the common line is `cat`, the user has `cats`, the file `cow`. The page gets `cow\ncats` as one insertion above. From reading: Ctrl+Z then takes back the `s` and leaves `cow\ncat`. The old line `cat` stands below the new one, although the other program has replaced it. No text is lost, but the result differs from the existing rule.

Choose one and write it down. Either accept it:

```diff
-- **Undo.** In the formatted view Ctrl+Z takes back only the user's typing.
+- **Undo.** In the formatted view Ctrl+Z takes back only the user's typing. If both have changed the same line, the user's line goes back to its old text and stays below the line of the other program. This differs from `File.ConflictShowsBoth`, where the page joins the texts itself.
```

or let the host send the text of the file and the common text, and let the page join. The first is much cheaper. I recommend it, with an example in `File.UnsavedJoined` and a remark at `File.ConflictShowsBoth`. After "Merge", Ctrl+Z in the formatted view cannot take the merge back either. The spec and the brief should say so.

### 14. [MED] The stand-ins for VS Code cannot find the holes above

Evidence: `test/support/sendOrder.test.ts` (`crossed`, set by chance for 2 of 3 writes), `test/support/questionFile.ts` (`newerOnDisk`), `spec.md:172`.

Both decide with one flag whether VS Code refuses. They know no size, no time and no handler that VS Code waits for. With them, "VS Code refuses" is always a safe end, so findings 1, 2 and 5 stay green.

```diff
-- **Random orders:** `sendOrder.test.ts` gets writes by another program over unsaved text, Ctrl+S, automatic saves, and a user who types during the handler.
+- **Random orders:** `sendOrder.test.ts` gets writes by another program over unsaved text, Ctrl+S, automatic saves, and a user who types during the handler. Its stand-in for VS Code gets the real check: it remembers time and size of the last load or save, and refuses only if the file is newer and has another size and other bytes. It waits for the handler, drops an edit if the text has changed, and drops its load if the user has typed. Some writes have the size of the last loaded text, or an older time.
```

"No line of the other program is lost" then needs the exception of finding 1: a write that nobody could read before VS Code wrote. Count these cases with a limit, as the test does today with `overwrites`.

### 15. [LOW] "Merge" can leave two done boxes

Evidence: `spec.md:143`, `spec.md:56`.

If the file has a ticked box and the document an empty one, both lines stay. Tried: `x\nanswer\n\n- [x] done SIGN\n- [ ] done SIGN`. The last one counts, so nothing is sent, but "one done box" is not true. Treat the done box alone: take the line of the file, and tick it only if the file has the tick. Or limit the example to "the box in the file is empty".

### 16. [LOW] 50 ms of quiet is short for a write in parts

Evidence: `spec.md:81`, `spec.md:116`.

If a program writes half of the text and pauses longer than 50 ms, the half is joined as a deletion. Tried: common `1 2 3 4`, user `1 2 3! 4`, first half `1 2`, then `1 2 3 4 new`. The result is `1 2 3 4 new 3!`: nothing is lost, but the user's line has moved to the end. The watcher is not in a hurry, so let it wait for about 200 ms of quiet, and keep 50 ms for the handler. Also say that a first reading that equals the common text or the document ends the waiting at once. Otherwise every save of every Markdown file takes 50 ms longer, and every save of an empty file runs into the limit of 1 second.

### 17. [LOW] "Send" during a running handler gives a wrong message for a moment

Evidence: read in `doSave`: "refusing to save() recursively from save participant".

While a handler runs, VS Code ignores a second save and answers "not saved". The new handler makes this time longer, at least 50 ms for each save. If the countdown ends during an automatic save, `src/saveState.ts:98` sets `refused`, and the bar says "VS Code could not save the file. Its message says why.", but there is no message. The first save usually writes the tick, and then the bar says "Sent". Let "Send" and "Save" wait for the running handler before they ask for a save. This cannot deadlock, because neither holds the queue at that point (`src/sending.ts:22-26`).

I found no deadlock between the handler and the edit queue in the present code: no task of the queue waits for a save.

### 18. [LOW] Two facts about the settings and the drives

- With `files.saveConflictResolution` set to `overwriteFileOnDisk`, VS Code never refuses (read: `preventSaveConflicts`). The join still works, but the net of finding 1 is gone completely. One sentence in section 4 is enough.
- `spec.md:86`: "Only files on the local disk (scheme `file`)". Network drives have the scheme `file` too, so they do get their time set back, untested. Say "files with the scheme `file`, which includes network drives".

### 19. [LOW] Diagram and brief

- The second diagram shows no way for "VS Code drops the edit", "the file is not quiet", "cannot be read" and "1 second is over". Its two boxes "VS Code refuses the save" have the same problem as finding 1. Redraw it after the decisions on 1, 2 and 5. The syntax of both diagrams is valid.
- The brief does not say that Graspmark sometimes merges by itself before Ctrl+S (`spec.md:79`). With finding 2 this becomes more frequent, so it needs a line. Otherwise the brief agrees with the spec and with rounds 1 to 4 of the decisions.
- The numbers of examples in the table of section 5 are right (8, 9, 8, 7, 2).

## Is there a simpler design?

The design is close to the smallest one that works. Three parts can go:

- the remembered time of the last load or save (finding 5),
- the question whether VS Code would notice the change (finding 2),
- the refusal as a planned result of step 3 (finding 1): joining again is simpler for the user, too, because after a refusal VS Code stops saving automatically (trial 9).

VS Code 1.151.1 has a join of its own for unsaved text and a changed file (read: `reconcileExternalChanges`). Only its own chat uses it, and extensions cannot call it. It gives up if both changed the same place. It is no replacement.

## Not checked

- Nothing was tried in VS Code. All statements about it come from reading its program files, version 1.151.1, or from `facts.md`.
- Known and still untried: the formatted view, "Save" in the question at closing a tab, network drives.
- `npm test`, `npm run test:all`, lint and the package build were not run. No finding needed them.
- The random test of "Merge" with 20000 pairs was not repeated. I tried single examples only.
- Undo in finding 13 was read, not tried in the editor. The behaviour of the bar in findings 3, 10 and 17 was read, not tried in a page.
- Files on remote computers (WSL, SSH), links to files, and very large files.
- The wording of the rules was checked only for exactness against the examples, not with test readers.

## Checked by the main session

No finding of medium severity or higher was rejected. What was opened for the check:

- 1, 2: the size condition was not found again in the program files, but it agrees with trial 1 in `facts.md` and with the trials in `.doc/plans-issues.md:80`.
- 3, 4, 11, 14: the named lines of `src/` and `test/` say what the finding says. The order of finding 3 was not run again.
- 5, 7: read in VS Code: `updateLastResolvedFileStat` only moves forward, and `resolveFromFile` stops if the text has changed.
- 8: read in VS Code: 1500 ms, and a handler is ignored after the fourth failure.
- 9: read in VS Code for "Save without Formatting" and its chat edits. Not confirmed for closing the window.
- 6, 10, 12, 13: they follow from the text of the spec and the code. The examples were not run again.
