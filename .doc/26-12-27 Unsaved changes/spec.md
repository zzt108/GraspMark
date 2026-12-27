# Joining unsaved changes with the file on disk (Milestone 1d)

Issue: `001 unsaved changes.md`. Trials and decisions: `facts.md`. The findings of `spec-review.md` are worked in (approved by the user on 2026-12-27).

## 1. Context & Goal

The user has unsaved changes in a Markdown file, and another program, such as Claude, writes the same file. Today VS Code keeps the user's text, says nothing, and refuses the next save. The user then copies the answers by hand. In a rare case (the newer text has the same length, or the file has an older time) Ctrl+S overwrites the text of the other program without a message.

Goal: the text of the other program appears in the formatted view by itself, next to the unsaved changes. After that, saving works, and nobody's text is lost.

Agreed with the user on 2026-12-27:

- The new text appears by itself, without a button.
- If both changed the same line, both lines stay, without a question.
- Ctrl+S and automatic saving are protected too. The price is accepted: the time of the file is set back for a moment right before the save, and the saved file may hold lines that the user has not seen yet.
- "Send" stays careful: it sends nothing until the user could read the new text.
- If Graspmark does not know the text that both started from, the bar offers a button "Merge". Ctrl+S and automatic saving before the click merge by themselves. This and every other message about newer text appears in every Markdown file, not only in question files.

Not part of this feature: files that are open only in the plain-text editor, and a view that shows what has changed.

## 2. Affected Files

| File | Change |
| --- | --- |
| `src/fileJoin.ts` (new) | Knows the last common text, and joins the document with the file. Knows no VS Code. |
| `src/fileOnDisk.ts` (new) | Reads the file until it is quiet, sets an old date and restores the real time. |
| `src/fileSync.ts` (new) | Connects the two: joins when the file changes, before "Send" and "Save", and before each other save. |
| `src/lostTexts.ts` (new) | Keeps the texts of other programs that VS Code can save over. |
| `src/vsCodeDisk.ts`, `src/documentImages.ts` (new) | The file and the images of a document through VS Code, moved out of `src/markdownEditor.ts`. |
| `src/textChange.ts` | The comparison for very different texts, moved out of `src/outsideChange.ts`. |
| `src/saveState.ts` | Hands the last common text over to `fileJoin.ts`. Keeps: saved or not, and why not. |
| `src/openDocument.ts` | Wires the join to the watcher, the save and "Send". |
| `src/documentSync.ts` | A change by the host that no page asked for, and "Merge". |
| `src/sending.ts` | "Send" and "Save" join first, and stop if new text came in. |
| `src/doneBox.ts` | The text with the done box emptied. Used by the host and by the page. |
| `src/markdownEditor.ts` | Watcher, and a handler that VS Code waits for before a save. |
| `src/editor/sendBar.js`, `src/messages.ts` | New texts of the bar and the button "Merge", also in files without a done box. Empties the box if new text arrives while the tick is on its way. |
| `src/editor/editor.js`, `src/pageText.ts` | Pass "Merge" on, after the edits that wait. |
| `test/features/File.feature`, `test/features/Send.feature`, their steps, `test/support/`, `test/window/`, `test/browser/`, `test/probe/` | Rules of section 5, also the words at the head of `Send.feature`. |
| `test/support/fileJoin.test.ts` (new), `saveState.test.ts`, `documentSync.test.ts`, `sendOrder.test.ts` | Unit tests and random orders. |
| `docs/user-guide.md`, `README.md`, `.doc/rules-overview.md`, `.doc/plans-issues.md` | Documentation. |

`src/outsideChange.ts` joins the lines already, and its behaviour does not change.

## 3. Architecture & Data Flow

**The last common text.** To join two texts, Graspmark must know the text that both started from. This is the text that VS Code loaded or saved last. `FileJoin` keeps it. After a join, the text of the file becomes the new common text, but only when the document holds the joined text. If VS Code drops the edit, the old common text stays, and Graspmark reads and joins again.

**One join, three occasions.** All of them call the same function, which reads the file and compares:

| Text of the file | Result |
| --- | --- |
| same as the common text, or same as the document | nothing to do |
| other text, common text known | join, the document stays unsaved |
| other text, common text not known, the file has changed since the view was opened | the bar offers "Merge"; before a save Graspmark merges by itself |

1. **The file changes.** A file watcher tells it (after 113 to 147 ms in the trial). If the document has the common text, VS Code loads the file itself, as today, and Graspmark does nothing. The text decides, not VS Code's mark for unsaved changes, which can be missing after typing during a save. Graspmark remembers the event until the document has the text of the file: if the user types before VS Code has loaded the file, VS Code does not load it any more, and Graspmark joins.
2. **"Send" or "Save" in the bar.** Graspmark joins before it ticks the box. If new text came in, it neither ticks nor saves.
3. **Any other save,** by Ctrl+S, by automatic saving or at closing a tab. VS Code waits for the handler of `onWillSaveTextDocument`, at most 1.5 seconds. Some saves skip the handler, see section 4.

**"Merge": joining without the common text.** This is needed if the document had unsaved changes before the formatted view was opened. Graspmark then takes the lines that both texts have as the common text, and joins as always. So every line of both texts stays, and where the two differ, the lines of the other program stand first. The price: Graspmark cannot tell a deleted line from a new one. A line that one side has deleted comes back, and a line that one side has changed stands there twice, for example `- [ ] A` and `- [x] A`. That is why the user starts it with a button. Tried on 2026-12-27 with the existing `joinOutsideChange`: in 20000 random pairs of texts no line was lost. After "Merge" the common text is known, and everything works as in the other cases.

**Where the joined text goes.** The host puts it into the document through the existing queue (`queue.alone`), after the edits that wait. Every page gets it as a change from outside, so typing, cursor and undo work as they do today with a saved file. A page that has typed in the meantime joins once more and sends its text again (`File.OutsideChangeKept`).

**The handler before a save.** The order matters, and trial 14 shows why: VS Code drops text edits that a handler returns if the user types in the meantime, but it saves anyway. So the handler works in this order:

1. Read the file and join. Write the joined text into the document with an own edit, and check that the document has changed.
2. If Graspmark has joined text since the last load or save, or the file is newer than at the last look, set the time of the file to a fixed old date. VS Code accepts every time that is not later than its own, and Graspmark cannot know that time for certain. If the common text is not known and the file has not changed since the opening of the view, the time stays, because VS Code may still know of an earlier write.
3. Read the file again. If it has other text than in step 1, start again with step 1.

If VS Code drops the edit of step 1, the handler reads and joins again. If 1 second is over, or a step fails for another reason, the handler restores the time. That alone is no safe way out: VS Code refuses a save only if the file is newer and its size differs from the last loaded or saved text. Otherwise it saves over the newer text. So Graspmark remembers each text that it read and could not join. If the save goes through, it joins that text into the document after the save, and the document is unsaved again.

The 1.5 seconds are shared with the handlers of other extensions, and VS Code ignores a handler for good after four failures. So the handler never throws, and it always ends within 1 second, also if a file operation hangs: it then stops waiting and does nothing more.

The handler must not wait for the queue if the queue waits for that save. "Send" and "Save" run their save outside of the queue already; a test guards this. If a handler is running, "Send" and "Save" wait for its end before they ask for a save, because VS Code answers "not saved" to a second save in this time.

**The done box.** If the user has ticked the box and new text comes in before the save, the tick is taken back: the join uses the user's text with an empty box. If the file itself has a ticked box, it stays ticked. So a save never sends questions that the user could not read. The page does the same: if the user's tick is not in the document yet when new text arrives, the page empties the box before it posts the joined text. The done box is joined apart from the other lines: the line of the file counts, so there is always one box. One exception, found by the random orders: if the last common text has a ticked box and the user has emptied it since, for example by typing after the sending, it stays empty. Otherwise the change would count as sent. Text that comes back after VS Code has saved over it always empties the box.

**The bar.** After a join that emptied the box, or that stopped a countdown, it says "The file has changed. Not sent." with the button "Send". If the common text is not known, it says: `The file has other text than this view. "Merge" keeps the lines of both.` with the button "Merge". If the newer text cannot be read, it says: `The file has newer text that Graspmark cannot read. Copy your changes, then run "File: Revert File" to see it.` without a button. The bar goes away when the document is saved or loaded, or when the file has the text of the document. As long as it offers "Merge" or says that the newer text cannot be read, "Send" cannot be pressed. The two texts replace the text "Not sent: the file has newer text ... A later version will merge the two."

**Responsibilities.** `FileJoin` decides, `LostTexts` keeps the texts that a save can overwrite, `FileOnDisk` touches the disk, `FileSync` connects the two, `SaveState` reports, `OpenDocument` wires all of them. `FileJoin` and `SaveState` get the file through an interface, so they are tested without VS Code.

## 4. Edge Cases & Risks

- **The common text is not known** if the document had unsaved changes before the formatted view was opened, until the next load or save. Graspmark remembers the text of the file at the opening only to notice a later change. It does not use it as the common text: another program may have written before, and that text would be lost. The bar offers "Merge" when the file changes after the opening, and when a save has not ended after 2 seconds and the file is not write-protected. In the second case Graspmark cannot tell a slow save from a refused one, or newer text from the text that the user started from. So "Merge" can double lines that only the user has changed. If the file has not changed since the opening, "Send" and "Save" work as today.
- **Ctrl+S before the click on "Merge".** If the file has other text than at the opening of the view, Graspmark merges by itself before the save, also before an automatic one. It cannot tell whether VS Code would refuse, because it does not know the size and the time that VS Code remembers.
- **What stays open:**
  - A program writes before the view is opened, over unsaved changes, and VS Code does not notice it. Nobody can tell this from the user's own changes, so Ctrl+S and "Send" overwrite it, as today.
  - A program writes after step 3 of the handler, and the text has the size of the last loaded or saved text, or an older time. Nobody has read it, so it is lost. The formatters of other extensions run in this time.
  - The newer text cannot be read in the encoding of the document, and VS Code does not notice it: Ctrl+S overwrites it.
  - Another extension uses up the 1.5 seconds: Graspmark is not called.
  - A save takes more than 2 seconds, and another program writes several times during it. Graspmark then takes the save for refused, because VS Code does not tell. A text in between can get lost.
- **Saves without the handler:** VS Code does not call it for "File: Save without Formatting", for a save while the window is closed (read by the spec review, not confirmed), and for its own chat edits. There everything stays as today: VS Code refuses, or overwrites text that it does not notice. After a restart with unsaved text the common text is not known.
- **`files.saveConflictResolution` set to `overwriteFileOnDisk`:** VS Code never refuses a save. The join works, but nothing protects a text that could not be joined.
- **Half-written file.** A program can empty the file first and write it later. After an event of the watcher Graspmark reads until the file has been quiet for 200 ms, before a save for 50 ms. If the first reading gives the common text or the text of the document, it does not wait. An empty file counts only if it is still empty after 1 second. In the handler, a file that is not quiet is not joined, and its time stays. A program that pauses longer can still move the user's line; no text is lost.
- **Deleted or unreadable file:** no join, no message by Graspmark. VS Code shows its own. After an error Graspmark reads again up to 4 times, 0.5 seconds apart, because the other program can still hold the file.
- **Encoding.** If the newer text holds characters that cannot be read in the encoding of the document, it is not joined, and the bar says so without a button, because "Merge" would save damaged characters. If the document holds characters that the encoding cannot save, the file differs from the document after the save; Graspmark compares with the text as the encoding saves it, so it does not take its own save for another program.
- **Our own saves and formatters.** From the beginning of a save until the next one, a file that has one of the texts that the document had since that beginning counts as our own save, also for the watcher. That text becomes the common text. If the file has another text, another program has written it, and it is joined. The common text for this join is the text that the document had when the save began, after the join of the handler, not the text at the end of the save: letters typed during the save are not in the file, and a join would take them for deleted. VS Code does not tell when a save fails, so the rule does not wait for an end. If the file cannot be read after a save, the text from the beginning of the save is used too.
- **Undo.** In the formatted view Ctrl+Z takes back only the user's typing. If both have changed the same line, the user's line goes back to its old text and stays below the line of the other program. This differs from `File.ConflictShowsBoth`, where the page joins the texts itself. "Merge" cannot be taken back there. In the plain-text editor it can also take back the join, and a save then writes the text without the new lines, as after deleting them. If undo reaches the last saved text and the mark for unsaved changes goes away, the file is compared again and joined again.
- **Two handlers can overlap,** because VS Code gives up waiting for the first one and can begin the next save. Then only the last save counts, and nobody waits for the end of the first.
- **The time of the file** is restored if no save has ended 5 seconds after the old date was set, or at once if the last view closes or the extension stops. Graspmark restores it only if the file still has the old date. A second save in this time keeps the first real time. If VS Code crashes, the old date stays. Until then another program, such as a backup, can see the old date. Only files with the scheme `file`, which includes network drives, get this; for others VS Code refuses the save, but the join itself works.
- **After a refused save** VS Code does not save automatically until the user saves (trial 9). Graspmark does not change this.
- **Line endings.** The saved file has the line endings of the document, also if the other program used others.
- **Two views of one document** share one `OpenDocument`, so there is one watcher and one join. The watcher ends with the last view.
- **The watcher can miss a change,** for example in folders that the user excludes. The join at the save still finds it.
- **Large files:** each event reads the file once or twice and compares it line by line. Events that come during a join are put together into one.
- **Privacy:** texts stay in memory. No log gets them.
- **Not tried:** network drives. The user guide says so. The formatted view and "Save" in the question at closing a tab work, see the slow examples in section 5.

## 5. Verification Strategy — Rules & Examples

The base text is `one`, `two`, `three` in three lines, unless the example says otherwise. "Other program" means that the file is written on the disk.

| Rule ID | New / Changed | Examples | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `File.UnsavedJoined` | New | 10 | none | `File.feature` |
| `File.SaveKeepsNewerText` | New | 12 | none | `File.feature` |
| `File.MergeOffered` | New | 9 | none | `File.feature` |
| `Send.UnreadNotSent` | Changed | 8 | none | `Send.feature` |
| `Send.UnsavedExplained` | Changed | 2 | none | `Send.feature` |
| `Send.BarShown` | Changed | 1 | none | `Send.feature` |

**Rule: File.UnsavedJoined.** If another program writes the file while the user has unsaved changes, its text appears in the formatted view by itself, and the user's changes stay. If both have changed the same line, the line of the other program stands first and the user's line below it. The file stays unsaved until the user or automatic saving saves it.

| Input | Expected in the view |
| --- | --- |
| the user types in line 1, the other program changes line 3 | both changes; the file has only the change of the other program |
| both change line 2 | the line of the other program, below it the line of the user |
| the other program writes twice, 1 second apart | the user's change and the last text of the other program |
| the user types while the text arrives | every typed letter is there, the cursor is behind the last one |
| two views of the file | both show the same joined text |
| the other program empties the file, and writes its text 200 ms later | the joined text; the user's line is in its old place |
| the user presses Ctrl+Z after the join | the user's change is gone, the change of the other program stays |
| both change line 2, then the user presses Ctrl+Z | the line of the other program, below it the old line 2 |
| the other program writes, and the user types a letter before VS Code has loaded the text | both changes |
| the same in real VS Code (`@slow`) | both changes, and the mark for unsaved changes |

**Rule: File.SaveKeepsNewerText.** If another program has written into a file that is open in the formatted view, Ctrl+S, automatic saving and "Save" in the question at closing a tab keep that text: Graspmark first puts it into the document, so the saved file holds the text of both. "File: Save without Formatting" and closing the window are not protected.

| Input | Expected in the file |
| --- | --- |
| the text was joined, then Ctrl+S (`@slow`) | both changes, VS Code shows no error |
| the other program writes text of the same length, Ctrl+S at once (`@slow`) | both changes |
| the other program sets an older time, Ctrl+S at once (`@slow`) | both changes |
| automatic saving after 1 second (`@slow`) | both changes |
| closing the tab, "Save" (`@slow`) | both changes |
| Ctrl+S, and the user types while VS Code waits for Graspmark | both changes |
| same length, and the user types while Graspmark writes the joined text | all changes |
| a second write during the save, before Graspmark reads the file again, with the length of the old text | the last text of the other program and the user's changes |
| a third program writes after the second reading, with another length | the text of the third program; the save is refused, and its text is joined after that |
| the save is refused for another reason | the text of the other program, and its real time again after 5 seconds |
| a formatter changes the text at the save, nobody else writes | the text of the formatter, joined with nothing |
| a save is refused, then VS Code is closed at once (`@slow`) | the text of the other program, and its real time |

**Rule: File.MergeOffered.** If the file had unsaved changes before the formatted view was opened, Graspmark does not know what the other program has changed. If the file then gets other text, or VS Code does not finish a save within 2 seconds, the bar offers the button "Merge" in every Markdown file. "Merge" keeps all lines of both texts, so a changed line can stand there twice and a deleted line can come back. If the file has got other text and is saved before the click, Graspmark merges by itself. If the text of the file cannot be read, there is no button, and the bar tells how to see it.

In these examples the document was unsaved before the view was opened, except where noted.

| Input | Expected |
| --- | --- |
| the user has added a line, the other program adds another one | the bar: "The file has other text than this view. "Merge" keeps the lines of both." with "Merge" |
| the same, "Merge" is pressed, then Ctrl+S (`@slow`) | both lines in the view and in the file, no bar, no error |
| the user has ticked `A`, the other program adds a question, "Merge" | `- [ ] A`, `- [x] A` and the new question |
| the user has ticked the done box, "Merge"; the box in the file is empty | one done box, empty |
| the other program has written before the view was opened, Ctrl+S is refused | the bar with "Merge" |
| the other program writes, with the same or another length, Ctrl+S without a click | the file has the lines of both |
| nobody else writes | no bar |
| the newer text cannot be read in the encoding of the document (also if the document was saved before) | the bar: "The file has newer text that Graspmark cannot read. ..." without a button |
| the same, then the user runs "File: Revert File" (`@slow`) | the text of the file as VS Code shows it, no bar |

**Rule: Send.UnreadNotSent.** If new questions arrive from another program or another editor before the answers are sent, nothing is sent, so that the user can read the new questions first. A countdown stops, a ticked done box becomes empty, and the bar says "The file has changed. Not sent.". The answers stay, also if they were not saved yet. A click on "Undo" or "Save" at the moment of the change sends nothing either.

The examples that stay the same are not repeated here.

| Input | Expected |
| --- | --- |
| unsaved answer, "Send", new questions after 2 seconds | the countdown stops, the bar says "The file has changed. Not sent." with "Send"; answer and new questions are in the view |
| the same in real VS Code (`@slow`) | the same; the box is empty in the file |
| the new text has the same length, or an older time (`@slow`) | the same |
| unsaved answer, new questions right before the end of the countdown, before the watcher tells it | not sent, the same bar |
| the box is ticked by hand, not saved, then new questions | the box is empty, the same bar |
| the box is ticked by hand, and new questions arrive before the tick is in the document | the box is empty, the same bar |
| the box is ticked by hand, new questions and Ctrl+S at the same moment | the file holds answer and new questions, the box is empty |
| after any of these "Send" is pressed again and nobody writes | sent; the file holds answers, new questions and the ticked box |

**Rule: Send.UnsavedExplained.** If the done box is ticked but the answers are not saved, the bar says so and what the user can do. If VS Code refuses the save, the bar points to the message of VS Code, which gives the reason.

| Input | Expected |
| --- | --- |
| box ticked by hand, nobody else writes | "Ticked, but not saved. Save to send your answers." with "Save", as today |
| VS Code refuses the save, the file has no newer text | "VS Code could not save the file. Its message says why." with "Save", as today |

The examples of this rule about newer text go away, or move to `File.MergeOffered`.

**Rule: Send.BarShown.** The first sentence becomes: "The bar below the text appears only during the sending, if the user has to do something so that the answers are sent, for example save them, or if the file has newer text that Graspmark cannot join by itself." The rest stays.

| Input | Expected |
| --- | --- |
| a file without a done box, newer text that Graspmark joins by itself | no bar |

- **Random orders:** `sendOrder.test.ts` gets writes by another program over unsaved text, Ctrl+S, automatic saves, and a user who types during the handler. Its stand-in for VS Code gets the real check: it remembers time and size of the last load or save, and refuses only if the file is newer and has another size and other bytes. It waits for the handler, drops an edit if the text has changed, and drops its load if the user has typed. Some writes have the size of the last loaded text, or an older time. In every order: no line of the other program is lost, unless a later write of that program removed it, or nobody could read it before VS Code wrote (counted, with a limit); no typed line is lost; no ticked box is saved together with text that was not in the view when the user ticked. The number of runs stays 5000.
- **Unit tests:** `fileJoin.test.ts` for the common text (load, save, undo to the saved text, text of another program right after a save, encoding) for an edit that VS Code drops, and for the order of the steps before a save. Every step fails or hangs once, and the handler still ends in time without an error.
- **Bug class:** silent overwriting. The examples with the same length and with an older time are red today for Ctrl+S.
- **Test runs:** `npm test`, lint and type check; `npm run test:all` (about 4 minutes) before the PR is ready for review, because host code changes.
- **Manual check:** yes, short, with the user, in the test copy of VS Code with generated files: type an answer, let a script write new questions, and look whether the new text is easy to notice and the cursor stays calm. Then Ctrl+S, and look into the file. Only a person can judge the first part.

## 6. Diagrams

```plantuml
@startuml
title Another program writes the file, the user has unsaved changes
actor User
participant "Formatted view" as View
participant "Graspmark" as Host
participant "File" as File
actor "Other program" as Other
User -> View : types
View -> Host : text, not saved
Other -> File : writes new text
File -> Host : watcher: changed
Host -> File : reads until quiet
Host -> Host : joins last common text,\nunsaved text, new text
Host -> View : change from outside
View -> User : both texts, still unsaved
@enduml
```

```plantuml
@startuml
title Before a save by Ctrl+S or by VS Code itself
start
repeat
  :Read the file;
  if (New text in the file?) then (yes)
    if (Readable and quiet?) then (yes)
      :Write the text of both into the document;
      :Empty the done box if the user ticked it;
    else (no)
      :Restore the time, remember what was read;
      :VS Code refuses or saves;
      :Join after the save what was remembered;
      stop
    endif
  else (no)
  endif
  :Set an old date if VS Code would refuse;
  :Read the file again;
repeat while (Changed, or edit dropped,\nand less than 1 second?) is (yes)
:VS Code saves;
stop
@enduml
```
