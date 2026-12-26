# Review of the specification: Send button

Review of `spec.md` as of 2026-12-25 22:28, by a reviewer who did not write it. No code of the feature exists yet.

## Summary and verdict

**Needs changes before Phase 2.** The main idea holds: the page counts, the host ticks and saves, and a newer text from outside stops the sending. The tick by the host cannot land in questions that nobody has read.

Four gaps are serious. "Sent" can be shown while a letter is not saved (H1). Letters typed after the countdown can go along, or stay unsent without a warning (H2). Claude can miss a second answer (H3). Ctrl+Z can destroy the done box (H4). All four can be closed in the specification.

One part can become simpler: the page empties the box, not the host (M1). That removes a race, a retry and a second write.

How I checked:

- **Tried:** a throwaway script outside the repository, with the real `documentSync.ts`, `pageText.ts`, `outsideChange.ts` and CodeMirror's history. No editor page and no VS Code.
- **Read:** the program files of VS Code 1.151.1 in `.vscode-test/`. What is marked "read" was not seen running.

## Findings: high

### H1. "Sent" although something is unsaved

Section 3, "Save state"; rule `Send.StateTrue`.

- **Case:** a save is running and the text changes before it ends, for example a tick by hand, Ctrl+S and quickly another letter. Or a change in the plain-text editor during the save.
- **What VS Code does (read):** its window keeps the unsaved mark, because the text is newer than what it wrote. But it reports the save to the extension all the same, and the extension's side then sets `isDirty` to `false` (`$acceptModelSaved` calls `$acceptDirtyStateChanged(…, false)`). No correction follows until the next change or save.
- **Result:** box ticked, `isDirty` false, bar "Sent", and the last letter is not in the file. This is the forgotten save that the feature is meant to show.
- **Proposal:** after each save event, while the done box is ticked, the host reads the file and compares it with the document. If they differ, the state is "unsaved". `workspace.decode` turns the bytes into text (it is in the installed `vscode.d.ts`). Add this order of events to "To measure first".

### H2. The moment between the end of the countdown and the end of the save

Section 3, "Send", steps 1 and 3, and "A change after sending".

- **Case a:** the countdown ends, the page posts `send` with edit 1, and the user types on. Edit 2 reaches the queue before the host's turn. "The last edit is not in it" lets this pass, because edit 1 is in the document, and so is edit 2. Tried: the document then holds "yes, but". A half-typed answer is sent.
- **Case b:** the user types after the tick, before the save has ended. "While the box is ticked and all is saved" is not true yet, so the box is not emptied. The file on the disk says sent, the document holds a changed answer with a ticked box, and "Save" sends it without a countdown. Together with H1 the bar can even say "Sent".
- **Proposal:** the host sends only if the last edit in the document is exactly the one named in `send`. A change by the user after `send` was posted always counts as a change after sending, whether the save has ended or not.

### H3. Claude can miss a second answer

Section 3, "Claude's side".

- **Case:** Claude reads answer 1. While it works, the user changes an answer, sends again, and the file is saved. Then Claude writes its state line and "remembers the content after its own last write". That content already holds answer 2. The watcher sees no difference, and nobody ever reads answer 2. The bar says "Sent".
- **Proposal:** Claude remembers the text that it has **read**. After writing the state line it compares the file, without that line, with the text it read. If they differ, that is a new answer. The watcher also compares once when it starts, not only at the next save.

### H4. Ctrl+Z can destroy the done box

Section 3, "The emptying is no step of the page's undo"; `src/editor/preview.js:66` (`toggleTask`), `src/editor/commands.js:757`.

- **Tried, case a:** tick by hand, save, type a letter, the box is emptied from outside, Ctrl+Z twice. The line becomes `- [  ] done`, with two spaces.
- **Tried, case b:** tick and untick by hand, "Send", Ctrl+Z. The line becomes `- [xx] done`.
- **Result:** the line is no task any more, so the bar disappears and the file cannot be sent.
- **Why:** the undo history still holds the user's own tick, but the letter it would take back was replaced in the meantime.
- **Proposal:** no change of the done box's letter is an undo step, also not a tick by hand. Tried: both cases then end with a sound box, and the user's decision stays true (after Ctrl+Z the box stays empty). Price: Ctrl+Z does not take back a tick of the done box; a second click does.

## Findings: medium

### M1. The host empties the box: three ways to go wrong, and a simpler design

Section 3, "A change after sending".

- **Two quick letters in the line of the done box.** The second letter is typed before the emptying reaches the page. Both sides changed the same line, so the join keeps both (`outsideChange.ts`, `kept`). Tried, the document then holds:

  ```markdown
  - [ ] done a<!-- graspmark:send -->
  - [x] done ab<!-- graspmark:send -->
  ```

  The last one counts, and it is ticked. The next save says "Sent", although nobody pressed "Send". This needs a second letter within some milliseconds, for example a held Backspace key.
- **VS Code refuses the emptying,** because another change crosses it. The specification does not say what happens then. The box stays ticked, and because the document is now unsaved, later edits do not empty it either.
- **A save between the two writes** puts a changed text with a ticked box on the disk.

**Simpler:** the page empties the box itself, directly after the user's change and before it posts, so both arrive in one edit. Tried with the first case: one line, box empty. The danger that moved the *tick* to the host does not exist here: an emptied box never sends anything. The page also knows best that a change came after `send` (H2). The host then needs no second write, no retry, and no rule for emptying.

Rare cost: if Claude writes a new round with a different done line at the same moment, both done lines can stay. The last one is empty, so nothing is sent.

### M2. What exactly is a done box, on both sides

Section 1, "The done box"; section 3, "Claude's side".

- **Text behind the sign.** The sign is hidden at the end of the line. A user who presses End there and types a remark puts it behind the sign. Then the line does not end with the sign, the bar disappears, and Claude's search fails too. After "Sent" the ticked box stays, without any warning. Proposal: the line *holds* the sign, at any place.
- **No pattern is given.** Open: `[X]`, `*`, `+`, `1.`, indents, a task in a quote, spaces at the end.
- **Windows line ends.** The host sees `\n`, Claude's command sees the file with `\r\n`. A search with `$` directly behind the sign finds nothing.
- **Fences.** The page skips code blocks; the specification does not say that Claude's command does. A question file that shows a ticked example in a code block would wake Claude at once, and that can start a commit.
- **An open fence.** While the user types a code block in a remark, everything below counts as code until the fence is closed. The bar disappears and comes back. Say that this is meant.

### M3. Claude's own state line can block the second "Send"

Section 3, "Claude's side"; section 4, "Claude writes the file while the user has unsaved text".

- **Case:** sent; the user starts a correction at once, still unsaved; Claude writes its state line a few seconds later. VS Code keeps the user's text and refuses every later save. "Send" now ends in "Not saved yet", again and again. Only "Overwrite" in VS Code's message helps.
- This is the accepted limit of Milestone 1d. But here the normal course of this feature leads into it, not a rare accident. The example "sent, type, Send" passes only because no Claude takes part in it.
- **Proposal:** Claude writes the state line directly after reading, before any other work, and does not touch the file again until the next round. Name the remaining case in section 4 and in the brief.

### M4. New questions during the countdown, with unsaved answers

Rule `Send.UnreadNotSent`; brief, "Ha Claude a visszaszámlálás alatt…".

- With unsaved answers, the usual state before "Send", VS Code reports nothing when Claude writes the file (`26-12-24 Outside changes/facts.md`, point 2). So the countdown does not stop. The host ticks the box, and the save is refused.
- Nothing wrong is sent, unless the user has set `files.saveConflictResolution` to `overwriteFileOnDisk`; then Claude's text is overwritten.
- The same happens for about 0.2 seconds after Claude's write when all is saved, because VS Code notices the file only then.
- The brief promises that the sending stops. True is: it is not sent, and the bar says "Not saved yet". Correct the brief and add the example to this rule.

### M5. The table of states is not complete

Section 3, "The bar"; section 4, "Two views of one file".

- **No order between the rows.** View A sends, so the text of view B changes from outside during its countdown. The table says "The file has changed. Not sent."; section 4 says "both say Sent". Proposal: a ticked box always wins.
- **"Changed after sending" has no end.** When Claude writes the next round, the bar would still say it. Proposal: it ends with the next "Send" and with the next text from outside.
- **After the tick the bar shows "Not saved yet" with the button "Save"** until the save has ended. A late click on "Undo" lands on "Save". Proposal: "Sending" stays until the host reports the end, also a good one.
- **No message for a good end.** Section 2 names `sendEnded` only for `changed` and `failed`. If another view has ticked the box already, no change follows either, and "Sending" would stay for ever.
- **`changed` or `failed`?** Step 1 names three reasons and two answers, without saying which belongs to which.
- **"Save":** the message it posts is not named.

### M6. Many examples cannot be tested where the specification puts them

Section 5.

- The fast tests have a page with a stand-in for the host (`test/browser/editorPage.ts`), and the host's code with a stand-in for the page (`test/support/documentSync.test.ts`). None has both. These examples need both and are not marked `@slow`: "two done boxes, Send"; "move the cursor … sends"; "sent, then type a letter"; "sent, type, Ctrl+Z"; "tick by hand, then type before saving"; "the new text arrives in the host while `send` is on its way".
- **Proposal:** connect the page of `editorPage.ts` with the real host code (`DocumentSync`, `sending.ts`, `saveState.ts`) and a stand-in for the document. Then all of these stay fast.
- **Time:** the examples of 4, 5 and 6 seconds need a clock that the test moves. Playwright 1.66 has `page.clock`; nothing in `test/` uses it yet.
- **Races:** `test/support/outsideChangeOrder.test.ts` already plays random orders of two pages, host and VS Code. It is the best tool for this feature. Add `send`, saves and the emptying, with one check: a file on the disk with a ticked box holds only text that was there when a countdown ended, or that the user saved with a tick by hand.

### M7. Section 2 is not complete

- `test/support/outsideChangeOrder.test.ts`: uses `DocumentSync`, `PageText` and the message types (lines 8, 42, 121, 184).
- `src/editor/commands.js`: Ctrl+Enter also toggles a task (line 757), see H4.
- `CLAUDE.md`: lines 9 and 43 list the files that count as sources of the editor; `src/doneBox.ts` is missing there.
- `brief.md`: changes with M3 and M4.

## Findings: low

- **L1. Escape without focus in the text.** The bar takes no focus. If the user opens a file and presses "Send" at once, no part of the page has it, and a key binding of the editor never sees Escape. Listen on the whole page, and add an example.
- **L2. A double click on "Send"** is "Send" and "Undo", because both buttons have the same place. Ignore the second click of a double click.
- **L3. `document.save()` can throw,** for example when the document was closed in the meantime (read: "Document has been closed"). Treat this like a failed save.
- **L4. "All waiting edits".** Say: those that wait when `send` arrives. A second view in which somebody types would delay it for ever. The lone task must count as running for `whenEmpty` (`editQueue.ts:32`), so that a view that is closed right after the countdown does not end the sync.
- **L5. Diagrams.** In the first one Claude reads from "VS Code"; it reads the file on the disk. The branch of a failed save is missing. The second one lacks "Sending", "Changed after sending", "The file has changed", "Could not be sent", and the ways from "Not saved yet" back to "Not sent yet" (unticked by hand) and from "Sent" to "Not saved yet" (plain-text editor).
- **L6. Sleep.** The countdown ends at a point in time. A computer that sleeps during it sends right after waking. Harmless, but worth a line in section 4.

## Proposed changes of `spec.md`

The wording of rules and examples is the user's to decide.

Section 1 (M2):

```diff
-**The done box** is the task whose line ends with the sign `<!-- graspmark:send -->`:
+**The done box** is the task whose line holds the sign `<!-- graspmark:send -->`:
@@
-A sign in a fenced code block does not count. With several, the last one counts. A sign on a line that is no task counts as none. Without a done box nothing of this feature is seen.
+The line begins with at most three spaces, then `-`, `*` or `+`, a space, and `[ ]`, `[x]` or `[X]` with a space behind it. A sign in a fenced code block does not count, also while the block is not closed yet. With several, the last one counts. A sign on a line that is no task counts as none. Without a done box nothing of this feature is seen. Claude uses the same definition, also for files with Windows line ends.
```

Section 2 (M1, M5, M7):

```diff
-- `src/sending.ts` (new, host): carries out "send", and empties the box after a change. Knows no VS Code.
-- `src/saveState.ts` (new, host): whether the document has unsaved changes. Knows no VS Code.
-- `src/messages.ts`: `send` from the page; `saveState` and `sendEnded` to the page.
+- `src/sending.ts` (new, host): carries out "send". Knows no VS Code.
+- `src/saveState.ts` (new, host): whether the file on the disk has all changes. Knows no VS Code.
+- `src/messages.ts`: `send` from the page; `saveState` and `sendEnded` (`done`, `changed` or `failed`) to the page.
@@
-- `src/editor/editor.js`, `src/editor/styles.css`: add the bar and its look.
-- `src/editor/preview.js`: hides the sign of the done box unless the cursor is in it.
+- `src/editor/editor.js`, `src/editor/styles.css`: add the bar and its look; empty the done box after a change that follows a sending.
+- `src/editor/preview.js`: hides the sign of the done box unless the cursor is in it; a tick of the done box is no undo step. The same in `src/editor/commands.js` for Ctrl+Enter.
```

Add `outsideChangeOrder.test.ts` to the line of the tests, and `CLAUDE.md` to the line of the docs.

Section 3 (H1, H2, H4, M1, M5):

```diff
-The last two stay until the next press of the button or the next change by the user.
+A ticked box always wins over the last two rows. These two stay until the next press of the button or the next change by the user. "Changed after sending" stays until the next press or the next text from outside. "Sending" stays until the host reports the end.
@@
-1. If the document has a newer change from outside, the last edit is not in it, or it has no done box: it ends with `changed` or `failed`, and nothing is written.
+1. If the document has a newer change from outside, or a later edit of this page than the one named in `send`: it ends with `changed`. If the named edit is not in the document, or there is no done box: it ends with `failed`. In both cases nothing is written.
@@
-**Save state** (host). `isDirty` of VS Code, sent to each page with its first text and at each change. VS Code reports it a moment after a change, so a write of our own counts as unsaved at once.
+**Save state** (host). `isDirty` of VS Code, sent to each page with its first text and at each change. VS Code reports it a moment after a change, so a write of our own counts as unsaved at once. If the text changes while a save runs, `isDirty` is false afterwards although the change is not saved. So after each save, while the box is ticked, the host compares the file with the document; if they differ, it counts as unsaved.
@@
-**A change after sending** (host). When an edit of a page arrives while the box is ticked and all is saved, and the box is still ticked after the edit, the host writes the edit and then empties the box, as one more change of its own. So the file itself says that it is not sent. An edit that empties the box or removes the line needs nothing. The emptying is no step of the page's undo: after Ctrl+Z the box stays empty.
+**A change after sending** (page). When the user changes the text while the bar says "Sent", or after `send` was posted, and the box is ticked, the page empties it at once and posts both changes as one edit. If the tick of the host arrives only after such a change, the page empties the box then. So the file itself says that it is not sent. No change of the done box's letter is a step of the page's undo, also not a tick by hand: after Ctrl+Z the box stays empty.
```

Section 3, "Claude's side" (H3, M3):

```diff
-**Claude's side** (skill). Claude remembers the content after its own last write. It reacts to a saved file whose done box is ticked and whose content differs from that. After reading the answers it writes the state line and starts watching again, so a second "Send" is noticed too.
+**Claude's side** (skill). Claude remembers the text that it has read or written itself. It reacts to a saved file whose done box is ticked and whose text differs from that, the state line aside. Directly after reading the answers, before any other work, it writes the state line. Then it compares once and starts watching again, so an answer that was sent in the meantime is noticed too. It does not touch the file again until the next round.
```

Section 4 (M3, H1):

```diff
-- **Claude writes the file while the user has unsaved text:** VS Code keeps the user's text and refuses to save. The bar says "Not saved yet". As today; Milestone 1d.
+- **Claude writes the file while the user has unsaved text:** VS Code keeps the user's text and refuses to save, and does not tell the view. A countdown goes on, and the bar then says "Not saved yet". This can also happen when Claude writes its state line while the user corrects an answer that was just sent. Milestone 1d.
@@
-- **To measure first:** the order of VS Code's events for change, unsaved mark and save, and what `save()` does when the file on disk is newer. If one differs from the above, stop and report.
+- **To measure first:** the order of VS Code's events for change, unsaved mark and save; `isDirty` after a change during a running save; and what `save()` does when the file on disk is newer. If one differs from the above, stop and report.
```

Section 5, new or changed examples:

```diff
 | CountdownFirst | Send, Escape | the same |
+| CountdownFirst | Send as the first click in the view, Escape | the same |
+| CountdownFirst | double click on Send | the countdown runs |
+| TicksAndSaves | a letter is typed after the countdown, before the host has ticked | not sent |
+| StateTrue | tick by hand, Ctrl+S, a letter typed while the save runs (@slow) | never "Sent" until the letter is saved |
+| StateTrue | text typed behind the sign | the bar stays |
+| UnreadNotSent | unsaved answers, Claude writes the file during the countdown (@slow) | "Not saved yet"; the file on the disk is Claude's |
+| ChangeAfterSending | a letter is typed after the tick, before the save has ended | box empty, "Changed after sending" |
+| ChangeAfterSending | sent, two letters typed quickly in the line of the done box | one done box, empty |
+| ChangeAfterSending | tick by hand, save, type, Ctrl+Z twice | the box is empty and still a box |
+| ChangeAfterSending | "Changed after sending", then Claude writes a new round | "Not sent yet" |
+| ChangeAfterSending | two views, one sends during the countdown of the other | both say "Sent" |
```

Brief (M4), the sentence about new questions:

```diff
-Ha Claude a visszaszámlálás alatt új kérdéseket ír a fájlba, a küldés leáll.
+Ha Claude a visszaszámlálás alatt új kérdéseket ír a fájlba, a válaszod nem megy el, és a sáv ezt kiírja.
```

## Questions for the user

1. **H4:** may a tick of the done box stop being an undo step? Recommended: yes. Otherwise Ctrl+Z can damage the line.
2. **M1:** nothing changes for the user, only the place in the code. Recommended: the page empties the box.

## Not checked

- Nothing was run in VS Code. H1 comes from reading its program files; the window of time was not measured.
- The proposed page-side emptying was tried only as texts and messages, not inside a real editor page.
- Slow timers of a hidden page inside VS Code, untitled documents, formatters on save, automatic saving, and what happens to the unsaved mark when VS Code restores a file after a restart.
- The look of the bar.

## Outcome (main session, 2026-12-25)

All findings are in `spec.md`, with the simpler design of M1. The host's code confirms M1, M4 and M7; H1 rests on reading VS Code's program files and is measured first in Phase 3. The user decides about H4 and the examples in the third round of questions.
