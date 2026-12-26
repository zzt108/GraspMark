# Specification: a Send button in the formatted view

Status: approved by the user on 2026-12-25, with the results of the review (`spec-review.md`). Issue: `001 send button.md`. Facts and first decisions: `facts.md`. Options and critics: `roast.md`.

## 1. Context & Goal

Claude writes questions into a Markdown file, the user answers in the formatted view, ticks the done box at the end and saves. Two things go wrong today: it is not easy to see whether a file still waits, and a forgotten save looks like an answer.

Goal: a bar below the text says whether the file is sent, and its button "Send" ticks the done box and saves, after a countdown of 5 seconds that can be stopped.

Not part of it: a connection to Claude, a key for Send, labels in other languages, joining unsaved text with a newer file (Milestone 1d).

**The done box** is the task whose line holds the sign `<!-- graspmark:send -->`:

```markdown
- [ ] **Kész, mehet** <!-- graspmark:send -->
```

The line begins with at most three spaces, then `-`, `*` or `+`, a space, and `[ ]`, `[x]` or `[X]` with a space behind it. A sign in a fenced code block does not count, also while the block is not closed yet. With several, the last one counts. A sign on a line that is no task counts as none. Without a done box nothing of this feature is seen. Claude uses the same definition, also for files with Windows line ends.

## 2. Affected Files

- `src/doneBox.ts` (new, used by host and page): finds the done box in a text.
- `src/sending.ts` (new, host): carries out "send". Knows no VS Code.
- `src/saveState.ts` (new, host): whether the file on the disk has all changes. Knows no VS Code.
- `src/messages.ts`: `send` and `save` from the page; `saveState` and `sendEnded` (`done`, `changed` or `failed`) to the page.
- `src/editQueue.ts`: a task that runs alone, between two edits.
- `src/documentSync.ts`: changes that the host makes itself; passes `send` on.
- `src/pageSync.ts`: tells whether the page's edit is in the document.
- `src/markdownEditor.ts`: connects the three to VS Code (`document.save()`, `isDirty`, the events).
- `src/pageText.ts`: posts `send` with the numbers of the page; tells whether an edit is still on its way.
- `src/editor/sendBar.js` (new): the bar and the countdown.
- `src/editor/editor.js`, `src/editor/styles.css`: add the bar and its look; empty the done box after a change that follows a sending.
- `src/editor/preview.js`: hides the sign of the done box unless the cursor is in it; a tick of the done box is no undo step. The same in `src/editor/commands.js` for Ctrl+Enter.
- `scripts/editorBuild.ts`: `src/doneBox.ts` counts as a source of the editor. `tsconfig.page.json` if the check of the page needs it.
- Tests: `test/features/Send.feature` and `test/features/steps/Send.steps.ts` (new), `test/support/doneBox.test.ts`, `sending.test.ts`, `saveState.test.ts` (new), `editQueue.test.ts`, `documentSync.test.ts`, `pageText.test.ts`, `outsideChangeOrder.test.ts`, `test/browser/editorPage.ts` (connects the page with the real host code and a stand-in for the document; a clock that the test moves), `test/probe/` or `test/window/` for the slow examples, `test/vitest.config.ts` if needed.
- Docs: `docs/user-guide.md`, `README.md` (feature list), `.doc/plans-issues.md`, `.doc/rules-overview.md` (generated), `CLAUDE.md` (sources of the editor; not in Git).
- Outside this repository, with a commit of its own: the skill `dev-workflow` in AiPrompts ("Questions in a file"): the sign in the last line, and how Claude watches the file (section 3).

## 3. Architecture & Data Flow

The page shows and counts; the host changes the file. The page never ticks the done box for "Send" itself: if Claude wrote the file in that moment, the page would join both texts, and the tick would land in questions that nobody has read.

**The bar** (page). A CodeMirror panel at the bottom, built like the toolbar; it takes no focus from the text. What it shows follows from the text, from what the host says about saving, and from the countdown:

| Situation | Text | Button |
| --- | --- | --- |
| Box empty | Not sent yet | Send |
| Box emptied by a change after sending, in this view | Changed after sending | Send |
| Countdown | Sending in 5 … 1 | Undo |
| Countdown over, until the host reports the end | Sending | none |
| Box ticked, but something is unsaved | Not saved yet | Save |
| Box ticked, all saved, no edit on its way | Sent | none |
| Text changed from outside during the countdown or at its end | The file has changed. Not sent. | Send |
| The host could not tick the box | Could not be sent. | Send |

A ticked box always wins over the last two rows, so two views of one file agree. These two stay until the next press of the button or the next change by the user. "Changed after sending" stays until the next press or the next text from outside. "Sent" has a tooltip: "Saved with the done box ticked. If Claude does not react, write to it in the chat."

**Countdown** (page). It ends at a point in time, so that the slower timers of a hidden page do not make it longer than about a second. Undo, Escape and every change of the text stop it, whoever made the change; moving the cursor and leaving the view do not. Escape works wherever the focus is in the page. The second click of a double click on "Send" does not count as "Undo", nor that on "Undo" as "Send". When a change stops the countdown, "Undo" becomes "Send" under the user's hand; for half a second after that a click does nothing, because it was meant for the old name. The same holds after "Save", and after the user's own "Undo" or Escape. "Save" has no countdown and posts `save`: the box is ticked already, and Ctrl+S would do the same. A change after "Save" empties the box, as after "Send". Both post a text again that may not have reached the document, because VS Code can have refused it.

**Send** (host). The page posts `send` with the number of its last edit and of the newest outside change that it knows. The host lets the edits finish that wait at this moment, then runs alone:

1. If the document has a newer change from outside, or a later edit of this page than the one named in `send`, it ends with `changed`. If the named edit is not in the document, or there is no done box, it ends with `failed`. In both cases nothing is written.
2. Else it ticks the box, if it is empty, as a change of the document. All views get it like any change from outside.
3. Then edits may go on, and the host calls `document.save()`. Whether it worked is read from the save state, not from the answer. VS Code itself tells the user why a save failed; an exception counts as a failed save. The box stays ticked, and the bar says "Not saved yet". Then the host reports the end with `done`.

**Save state** (host). `isDirty` of VS Code, sent to each page with its first text and at each change. VS Code reports it a moment after a change, so a write of our own counts as unsaved at once. If the text changes while a save runs, `isDirty` is false afterwards although the change is not saved (read in VS Code's program files). So after each save, while the box is ticked, the host compares the file with the document; if they differ, it counts as unsaved.

**A change after sending** (page). When the user changes the text while the bar says "Sent", or after `send` was posted, and the box is ticked, the page empties it at once and posts both changes as one edit. If the tick of the host arrives only after such a change, the page empties the box then. So the file itself says that it is not sent. Emptying in the page is safe, unlike ticking: an empty box sends nothing.

**Undo.** No change of the done box's letter by a click, by Ctrl+Enter or by the page is a step of the undo history. Else Ctrl+Z could put a letter back beside the one that has replaced it, and the box would be no box any more. Price: a tick by hand is taken back with a second click, not with Ctrl+Z.

**Claude's side** (skill). Claude remembers the text that it has read or written itself. It reacts to a saved file whose done box is ticked and whose text differs from that, the state line aside. Directly after reading the answers, before any other work, it writes the state line. Then it compares once and starts watching again, so an answer that was sent in the meantime is noticed too. It does not touch the file again until the next round. Ticking by hand and Ctrl+S, or "done" in the chat, still work.

## 4. Edge Cases & Risks

- **Automatic saving** (`files.autoSave`): the tick may be saved before the host asks for it. Nothing is taken back, so this is harmless. A tick by hand is then sent at once, as today.
- **Claude writes the file while the user has unsaved text:** VS Code keeps the user's text, refuses to save, and does not tell the view. A countdown goes on, and the bar then says "Not saved yet". This can also happen when Claude writes its state line while the user corrects an answer that was just sent. Milestone 1d.
- **Two views of one file:** the tick of one stops the countdown of the other, and both say "Sent".
- **Changes in the plain-text editor** after sending do not empty the box. The bar says "Not saved yet" until they are saved.
- **Closing the view, or switching it to the plain-text editor,** during the countdown sends nothing. Opened again, it says "Not sent yet". A tab that was opened with one click (its name is in italics) would be closed by the next file that is opened, so "Send" makes it a lasting tab (user, 2026-12-25, after the manual check).
- **Before the first text** the bar is not there. A page that is loaded again gets the save state anew; a running countdown is gone.
- **A formatter on save** may change the document; that is a change from outside before the save ends.
- **The save hangs or takes long:** typing goes on; the bar says "Sending" until the save has ended.
- **The computer sleeps during the countdown:** it sends right after waking.
- **An untitled document:** VS Code asks where to save, as with Ctrl+S.
- **Logs:** no message holds text of the document.
- **To measure first:** the order of VS Code's events for change, unsaved mark and save; `isDirty` after a change during a running save; and what `save()` does when the file on disk is newer. If one differs from the above, stop and report.

## 5. Verification Strategy — Rules & Examples

New area `Send`, in `test/features/Send.feature`. "File F" is `question`, an empty line and `- [ ] done <!-- graspmark:send -->`.

| Rule | Description |
| --- | --- |
| `Send.BarShown` | A file with a done box has a bar with the button "Send" below the text. Every other file looks as before. |
| `Send.CountdownFirst` | "Send" changes nothing for 5 seconds. Until then it can be taken back, and every change of the text takes it back. |
| `Send.TicksAndSaves` | After the countdown the done box is ticked and the file is saved with every answer. |
| `Send.StateTrue` | The bar says "Sent" only when the file on the disk has the ticked box and all changes. |
| `Send.UnreadNotSent` | Questions that arrived from outside are never sent by a countdown that began before. |
| `Send.ChangeAfterSending` | A change after sending makes the file unsent again, until "Send" is pressed anew. |

Examples:

| Rule | Situation and step | Expected |
| --- | --- | --- |
| BarShown | F | bar "Not sent yet", button "Send" |
| BarShown | `- [ ] done`, without the sign | no bar |
| BarShown | the sign only in a fenced code block | no bar |
| BarShown | the sign behind a paragraph | no bar |
| BarShown | two done boxes, Send | only the last one is ticked |
| BarShown | F, cursor in the first line | the sign is not seen; with the cursor in it, it is |
| CountdownFirst | Send, 4 seconds pass | nothing posted, text as before, "Sending in 1", button "Undo" |
| CountdownFirst | Send, Undo, 6 seconds pass | nothing sent, "Not sent yet" |
| CountdownFirst | Send, Escape | the same |
| CountdownFirst | Send as the first click in the view, Escape | the same |
| CountdownFirst | double click on Send | the countdown runs |
| CountdownFirst | double click on Undo | not sent |
| StateTrue | a tick by hand that VS Code refused, then Save | saved and "Sent" |
| ChangeAfterSending | a letter just after Save | the box is empty |
| ChangeAfterSending | a letter while the save ran, a tick by hand, a letter | the box stays ticked |
| UnreadNotSent | new questions, a click on the old "Undo" or "Save" at once | not sent |
| CountdownFirst | Send, type a letter | stopped; the letter is in the text |
| CountdownFirst | Send, move the cursor | goes on and sends |
| CountdownFirst | Send, the view is hidden (@slow) | is sent |
| TicksAndSaves | type an answer, Send, 5 seconds (@slow) | the file on the disk has the answer and `- [x] done` |
| TicksAndSaves | line endings CRLF (@slow) | only the letter in the box differs |
| TicksAndSaves | a letter is typed after the countdown, before the host has ticked | not sent |
| StateTrue | tick the box by hand | "Not saved yet", button "Save"; after Save "Sent" (@slow) |
| StateTrue | the file on the disk is newer, Send (@slow) | "Not saved yet", never "Sent" |
| StateTrue | open a file with a ticked box | "Sent" |
| StateTrue | tick by hand, Ctrl+S, a letter typed while the save runs (@slow) | never "Sent" until the letter is saved |
| StateTrue | text typed behind the sign | the bar stays |
| StateTrue | two views, one sends during the countdown of the other | both say "Sent" |
| StateTrue | the tick is refused by VS Code | "Could not be sent.", button "Send" |
| UnreadNotSent | Send, a new text from outside after 2 seconds | "The file has changed. Not sent.", its box stays empty |
| UnreadNotSent | the new text arrives in the host while `send` is on its way | the same |
| UnreadNotSent | unsaved answers, Claude writes the file during the countdown (@slow) | "Not saved yet"; the file on the disk is Claude's |
| ChangeAfterSending | sent, then type a letter | box empty, "Changed after sending", button "Send" |
| ChangeAfterSending | sent, type, Ctrl+Z | box still empty |
| ChangeAfterSending | tick by hand, save, type, Ctrl+Z twice | the box is empty and still a box |
| ChangeAfterSending | a letter is typed after the tick, before the save has ended | box empty, "Changed after sending" |
| ChangeAfterSending | sent, two letters typed quickly in the line of the done box | one done box, empty |
| ChangeAfterSending | sent, type, Send, 5 seconds (@slow) | the file on the disk has the change and the ticked box |
| ChangeAfterSending | sent, then Claude changes the first line | still "Sent" |
| ChangeAfterSending | "Changed after sending", then Claude writes a new round | "Not sent yet" |
| ChangeAfterSending | tick by hand, then type before saving | the box stays ticked |

Plain tests: finding the done box, the queue's lone task, the save state for each order of events. `outsideChangeOrder.test.ts`, which plays random orders of two pages, host and VS Code, also plays `send`, saves and the emptying. Its check: a file on the disk with a ticked box holds only text that was there when a countdown ended, or that the user saved with a tick by hand.

Examples without `@slow` that need page and host run with the page in Chromium and the real host code.

**Manual check:** yes, done by Claude in the test copy of VS Code: the look of the bar in the light and the dark theme, a narrow window, and one whole round with a real question file, with Claude's watching command running.

## 6. Diagrams

```plantuml
@startuml
actor User
participant "Bar (page)" as Page
participant Host
participant "VS Code" as VS
database "File" as File
participant Claude

User -> Page : Send
Page -> Page : Sending in 5 ... 1
note right of Page : Undo, Escape or any change stops it
Page -> Host : send (last edit, last outside change)
Host -> Host : wait for the edits before it
alt something newer in the document
  Host -> Page : changed
  Page -> User : The file has changed. Not sent.
else
  Host -> VS : tick the done box, save
  alt saved
    VS -> File : write
    Host -> Page : done, all saved
    Page -> User : Sent
    Claude -> File : reads the answers
  else save refused
    Host -> Page : done, unsaved
    Page -> User : Not saved yet
  end
end
@enduml
```

```plantuml
@startuml
state "Not sent yet" as NotSent
state "Sending in 5 ... 1" as Counting
state "Sending" as Sending
state "Not saved yet" as NotSaved
state "Sent" as Sent
state "Changed after sending" as Changed
state "Not sent, with the reason" as Refused
[*] --> NotSent
NotSent --> Counting : Send
Changed --> Counting : Send
Refused --> Counting : Send
Counting --> NotSent : Undo, Escape, own change
Counting --> Refused : change from outside
Counting --> Sending : time is over
Sending --> Sent : saved
Sending --> NotSaved : save refused
Sending --> Refused : not ticked
NotSent --> NotSaved : ticked by hand
NotSaved --> Sent : saved
NotSaved --> NotSent : unticked by hand
Sent --> Changed : change by the user
Sent --> NotSaved : change in the plain-text editor
Changed --> NotSent : new text from outside
@enduml
```
