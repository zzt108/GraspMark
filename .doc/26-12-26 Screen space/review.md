# QA review: screen space

Phase 4, done on 2026-12-27 by a fresh subagent that did not write the code. Compared: `git diff origin/main...HEAD` (last commit `edd5f70`) with `spec.md`.

"Run" means that the finding was seen in a test. "Read" means that the code path was followed to its end, but not run. The tests of this review use the project's stand-in for VS Code (`test/support/questionFile.ts`), not VS Code itself.

## 1. Summary and verdict

**Verdict: accepted.** The code does what `spec.md` says. There is no finding of critical, high or medium severity. There are five findings of low severity. None of them has to be fixed before the merge. Finding 1 is a change of one line and worth doing now.

No text of a document goes to a log, the content security policy is unchanged, and the new listeners and timers end with their view or page.

## 2. Compliance with the specification

| Point of `spec.md` | Result |
| --- | --- |
| Table "What is shown when", 10 rows | Met. Each row has its case in `phase()`, `follow()` and `state()` of `src/editor/sendBar.js`. |
| At most one button to press | Met. `sendOrder.test.ts` checks it at each drawing, in 5000 random orders. |
| "Not saved" waits half a second, "Sent" stays 3 seconds, both as points in time | Met, with the limit in finding 2. |
| "Newer text" comes first and holds while the user types or empties the box | Met. |
| "Send" keeps its room on the toolbar; no room without a done box | Met. |
| Floating buttons: place, left of the scroll bar, above the bar, room at the end of the text | Met. |
| Cursor or done box stay in view when the bar appears | Met. |
| "Undo" pauses for half a second, Escape works at once | Met. |
| One hidden element with `role="status"`; the visible bar is not announced | Met. |
| Focus goes to the text when a focused button goes away | Met. One branch has no test, see finding 3. |
| Setting with scope `application`, command in the palette only for an active formatted view | Met. |
| `toolbar` comes before the first text; each open page follows the setting | Met. |
| Host finds newer text; nothing to compare with if the document was unsaved from the start | Met. See deviation A. |
| Section 4: a view that did not send shows no "Sent" bar | Met for a save shorter than half a second. See finding 2. |
| Section 4: the setting cannot be written | Met, seen in the slow run before this review. |
| Section 4: no leaks | Met. See deviation B. |
| Section 5: rules and examples | All examples are there. The rule texts agree with the code, apart from the known case of `Send.UnreadNotSent` in the backlog. |
| Docs: `user-guide.md`, `README.md`, `NOTES.md` | Met. The eight fixed texts of the bar in the user guide are the same as in the code. |

Deviations, none of them harmful:

- **A.** "Newer text" also ends when the next check finds that the file holds the loaded text again, holds the text of the document, or cannot be read (`src/saveState.ts:103-106`). The specification names only "saved or loaded again".
- **B.** The listener for the setting ends with its view (`src/markdownEditor.ts`), not only with the extension. This is better than the specification.
- **C.** Section 2 names `test/support/markdownFiles.test.ts`, but it was not changed.

### Bug classes

The code was broken on purpose in a copy of the repository, one place at a time.

| Bug class | Broken code | Tests that failed |
| --- | --- | --- |
| "The bar takes room all the time" | the bar is back when the box is empty | 25 |
| the same | "not saved" does not wait | 5, among them "no bar at any moment" |
| the same | "Sent" does not go away | 3 |
| "Not saved yet" without a reason | the host never says "newer text" | 20 |
| the same | the host never says "refused" | 7 |
| the same | "newer text" ends when the user types | 7 |

So both bug classes have tests, and these fail without the fix.

## 3. Findings

### 1. "Show toolbar" can cut off the line of the cursor (low, run)

**Status after the follow-ups: fixed.** See section 10.

- **Where:** `src/editor/editor.js:188`.
- **Order of events:** the toolbar is hidden, the cursor is in the lowest line in view, the user clicks "Show toolbar" or runs the command.
- **What the user sees:** the toolbar takes 35 px from the text, and the line of the cursor is partly below the edge. Measured: the line ends at 731 px, the text area at 720 px. The next letter or movement of the cursor scrolls it back.
- **Note:** `spec.md` asks for this protection only when the bar appears.
- **Smallest fix:** wrap the change in the function that is there already: `keepFocus(view, () => keepInView(view, () => view.dispatch(...)))`. Tried in the copy: the line then ends at 715 px, and the examples of `View.ToolbarHidden` stay green.

### 2. The half second is too short for a slow disk or a slow save (low, run)

**Status after the follow-ups: 2a fixed. 2b still open, it was not to be fixed.** See section 10.

- **Where:** `src/editor/sendBar.js:17` (`COMPARE_MS`), `:255` and `:259`.
- **Order of events, a:** two views of one file. The first one sends, and the save takes longer than half a second, for example because of a formatter on save or a network drive.
- **What the user sees, a:** the second view says "Ticked, but not saved. Save to send your answers." with "Save", and then "Sent" for 3 seconds. Section 4 of `spec.md` says that this view shows no "Sent" bar.
- **Order of events, b:** a file that was sent before is opened, and reading it takes longer than half a second.
- **What the user sees, b:** the same two texts, although nothing was sent now.
- **How bad:** nothing is lost, and "Save" does no harm.
- **Smallest fix for a:** in `follow()`, let "not saved" lead to "Sent" only if the box was not ticked from outside or "Save" was pressed in this view (`text === NOT_SAVED && (this.asked || !this.tickedOutside)`). Not tried. The text "not saved" still shows during the slow save. Case b needs a message "still comparing" from the host; it is not worth it now.

### 3. Two branches have no test (low, run)

**Status after the follow-ups: fixed.** See section 10.

The tests stay green when these lines are taken out:

- `src/editor/editor.js:66`: the page does not have the focus, for example because the command palette is open, while a focused button goes away. The text should get the focus when the page gets it back.
- `src/editor/sendBar.js:184`: after a refused save the file is loaded again with a ticked box. The bar should then not say "Sent". Tried in the page: it behaves correctly today.

**Smallest fix:** one example for each.

### 4. The random test finds a rare wrong sending when it runs longer (low, run)

**Status after the follow-ups: still open, it was not to be fixed.** It is in the backlog. See section 10.

- **Where:** `src/editor/sendBar.js:210`; test `test/support/sendOrder.test.ts`.
- **Seen:** with 40000 runs instead of 5000, 3 runs say "sent what nobody sent" (5400, 17240 and 25672). On `origin/main` it is 1 run of 40000 (25672).
- **Order of events in run 5400:** "Save" was pressed and has not reached the host. The host reports newer text, so the page forgets that "Save" was pressed. The user reverts the file, whose box is ticked, and types a letter before the page knows of the new state. The waiting "Save" then saves the letter with a ticked box.
- **How bad:** all of this has to happen while messages are on their way, which is milliseconds. A person can hardly do it. The other two runs do not come from this line: they also fail when it does not forget the press.
- **Smallest fix:** none now. Put it into the backlog entry "Rare cases of the Send button".

### 5. The date beside the time of the slow run is wrong (low, read)

**Status after the follow-ups: fixed.** See section 10.

- **Where:** `test/support/knownFailureReporter.ts:5-6`. The comment says "Measured on 23 December 2026", but the value below it was changed to "about 4 minutes" on 27 December.
- **Smallest fix:** correct the date.

## 4. The two rare cases of `todo.md`

**Case 1: a letter between VS Code's writing and its report of the save. It happens. Do not fix now.**

- Run with the real host code and the real page: the bar says that the file has newer text, and after VS Code's report it says "Ticked, but not saved" with "Save" again. No text is lost, and the state ends by itself.
- It needs a ticked box with unsaved text: the box was ticked by hand, or the text was changed in another editor. In a sent file, typing in the formatted view empties the box, so this case does not arise there.
- It also needs a save by VS Code itself (Ctrl+S or automatic). During a save by "Send" or "Save" the host does not look for newer text.
- How long this moment lasts in VS Code was not measured. The wrong text gives the advice "File: Revert File", but it should be gone before anybody can read it.
- Smallest fix, if it is ever seen: before the host says "newer text" for the first time, it reads the file again after about 200 ms and says so only if the file still differs.

**Case 2: "Sent" after "File: Revert File" with a ticked box. It happens. Leave it as it is.**

- Run: a sent file is changed in another editor, the bar says "Ticked, but not saved", the file is reverted, and the bar says "Sent" for 3 seconds.
- This is what `spec.md` asks for (row "Box ticked and all saved": "only if the bar of this view said 'Sending' or 'not saved' before").
- The text is also true by `Send.StateTrue`: the file has the ticked box and everything that the user sees.
- After a refused save, or after newer text, a reload does not bring "Sent".

## 5. Manual check

It ran on 2026-12-27 in the test copy of VS Code 1.151.1, done by the user (`manual-check.md`). All 8 steps showed what was expected: light and dark theme, floating buttons, sending, Zen Mode, narrow views, newer text and "File: Revert File". The user accepted the place of "Send" in narrow views, and that VS Code's message covers the end of the bar's text. If finding 1 is fixed, a look at "Show toolbar" is enough; the whole check need not run again.

## 6. Test results

Run on 2026-12-27, one after the other, on `edd5f70`:

| Command | Result |
| --- | --- |
| `npm run webpack` | green |
| `npm run lint` | green |
| `npm --prefix test run typecheck` | green |
| `npm test` | green: 26 files, 2730 passed, 390 skipped (the examples with `@slow`), 0 known failures, 113 s |

`npm run test:all` was not run, as agreed. It was green on this code before (3126 passed, 241 s, as told by the main session).

In a copy outside the repository, 17 places of the code were broken on purpose, one at a time. The tests noticed 14 of them. Two of the other three are finding 3. The third (`before !== 'newer'` in `sendBar.js`) decides only whether "not saved" waits half a second after "newer text".

## 7. Not checked

- Anything in a real VS Code: the slow examples, and how long the moment of rare case 1 lasts there.
- The focus after the command palette closes (the first branch of finding 3) was only read.
- A real screen reader, high contrast themes, and macOS or Linux.
- Settings Sync and several VS Code profiles with the new setting.

## 8. Recommended follow-ups

1. Fix finding 1 (one line and one example) and finding 5 (one comment).
2. Add the two examples of finding 3.
3. Decide on finding 2a: fix the "Sent" in the second view, or accept it in `spec.md`.
4. Put finding 4 and rare case 1 into the backlog entry "Rare cases of the Send button".

Fixes 1 and 3 change code of the page. The fast tests cover it. The rule of the project still asks for a slow run before the PR is marked ready.

## 9. The design as built

Components and messages:

```plantuml
@startuml
package "Page of each view" {
  [editor.js] as editor
  [sendBar.js] as bar
  [toolbar.js] as toolbar
  [corner.js] as corner
}
package "Host" {
  [markdownEditor.ts] as provider
  [openDocument.ts] as open
  [saveState.ts] as save
  [toolbarSetting.ts] as setting
}
[VS Code] as code
editor --> bar : changes, saveState, sendEnded
bar --> toolbar : button Send
bar --> corner : button Send
editor --> toolbar : in view if shown
editor --> corner : in view if hidden
editor --> provider : setToolbar, send, save,\nkeepOpen, webviewChanged
provider --> editor : toolbar, text messages,\nsaveState, sendEnded
provider --> setting : setToolbar
provider --> open : other messages,\nVS Code's events
open --> save : text changed, mark changed,\nsaved, our save runs
save --> code : read the file
setting --> code : write the setting
code --> setting : setting changed
note bottom of setting
  Deviation B: one listener for each view,
  and it ends with the view
end note
@enduml
```

This agrees with the sequence diagram in `spec.md`.

States of the bar:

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
[*] --> quiet : box ticked
idle --> count : Send
count --> idle : Undo, Escape, typing
count --> reason : new text arrived
count --> sending : 5 seconds
count --> quiet : another view sent
sending --> sent : saved
sending --> unsaved : save failed
sending --> reason : tick refused
sending --> idle : user typed before the tick
sending --> newer : save refused, newer text
sending --> quiet : D1: another view sent first
sent --> quiet : 3 seconds
sent --> reason : user types
sent --> unsaved : D2: changed in another editor
quiet --> reason : user types
quiet --> unsaved : not saved for half a second
idle --> quiet : D3: another view sent
idle --> unsaved : box ticked by hand
unsaved --> sent : saved
unsaved --> idle : box emptied,\nfile reverted
unsaved --> newer : newer text found
unsaved --> reason : user types after\nSend or Save
newer --> idle : loaded again, box empty
newer --> quiet : loaded again with a ticked box,\nor overwritten
reason --> count : Send
reason --> idle : next change
reason --> unsaved : D4: box ticked by hand
@enduml
```

Deviations from the diagram in `spec.md`: the transitions D1 to D4 are in the code but not in that diagram. All four follow from the table or the edge cases of `spec.md`, so the diagram there is only incomplete.

## 10. Re-review of the follow-ups

Done on 2026-12-27 by a fresh subagent that did not write the code. Scope: the uncommitted changes (`git diff HEAD`) and the code that calls them.

**Verdict: accepted.** Findings 1, 2a, 3 and 5 are fixed. There is no new finding of critical, high or medium severity. There are two new findings of low severity. The user can decide whether to accept R1.

### What was checked

- **Finding 1:** the change of the toolbar now runs inside `keepInView`. Before the first text the compartment is not there, so nothing changes and the function returns. When the toolbar is hidden, the text gets more height, so the function returns without scrolling (read).
- **Finding 2a:** every place that sets or reads `tickedOutside` was followed. A view that pressed "Send" or "Save" has `asked` set, so `tickedOutside` does not take "Sent" from it. This holds with two views and "Send" in both, also with a slow save (run), and with "Save" in a view whose box was ticked from outside (run). "File: Revert File" with a ticked box keeps the earlier value (read). See R1 and R2 for the two cases without a press.
- **Finding 3:** both new examples turn red when their branch is taken out (run).
- **Finding 5:** the comment has the new date.
- **The new examples without the fix:** in a copy outside the repository, with `sendBar.js` and `editor.js` of `HEAD`, the two new "Sent" examples and the new toolbar example fail (run). The two examples of finding 3 test code that was there before, so they pass there.
- **Words:** the changed row in `spec.md` agrees with the code, except for R2. `docs/user-guide.md` still agrees: it says that Ctrl+S does the same as "Save" for a box that the user ticks in the view, and that is still true.
- **Backlog:** finding 4 and rare case 1 are in "Rare cases of the Send button" in `.doc/plans-issues.md`.

### New findings

**R1. No "Sent" after a tick from outside and a save without the button (low, run).**

- **Where:** `src/editor/sendBar.js:257`.
- **Input:** another editor ticks the box, for example the plain text beside the formatted view. The bar says "Ticked, but not saved. Save to send your answers." The user saves with Ctrl+S, or the automatic save runs.
- **What the user sees:** the bar disappears without "Sent". The code before this change said "Sent". The button "Save" still leads to "Sent".
- **Note:** the new row in `spec.md` asks for this. The page cannot know which view or editor saved. Nothing is lost.
- **Smallest fix:** none needed if the user accepts it.

**R2. "Sent" comes back after typing (low, run).**

- **Where:** `src/editor/sendBar.js:158` (`changedByUser` clears `tickedOutside`).
- **Input:** another editor ticks the box. The user types one letter in the formatted view. The file is saved without the button "Save".
- **What the user sees:** "Sent" for 3 seconds. The row in `spec.md` says "Not if the box was ticked from outside and "Save" was not pressed here". The code before this change did the same.
- **Note:** the text is true, because the file has the tick and the letter.
- **Smallest fix:** add to the row in `spec.md`: "and the user did not type here after that".

Also seen by reading, not run: a view that opens during a slow save gets a ticked box with the first text, so it can say "Sent". This belongs to finding 2b.

### Test results

Run one after the other, on the working tree:

| Command | Result |
| --- | --- |
| `npm run lint` | green |
| `npm --prefix test run typecheck` | green |
| `npm run check:page` | green |
| `npm test` | green: 26 files, 2766 passed, 390 skipped (`@slow`), 0 known failures, 112 s |
| `sendOrder.test.ts`, 20000 runs | 2 failed (5400, 17240), as in finding 4 |
| `sendOrder.test.ts`, 40000 runs | 3 failed (5400, 17240, 25672), as in finding 4 |

### Not checked

- `npm run test:all` (task 15), `npm run package`, `npm run webpack` and any VS Code.
- The order of the messages and the focus in a real VS Code.
