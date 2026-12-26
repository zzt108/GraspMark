# QA review: a Send button in the formatted view

Phase 4, 2026-12-26. Scope: `git diff main...HEAD` on `feature/send-button`, commit `c6d1620`. Input: `spec.md`, `todo.md`, `manual-check.md`. The reviewer did not write the code.

Sections 1 to 7 describe that commit. What became of each finding stands in its **State** line; the new findings and the verdict on the fixes are in section 8 (Re-review).

## 1. Summary and verdict

**Changes needed before the merge: F1 and F2. Everything else can follow or go to the backlog.**

The order of events between page and host is sound. I found no order in which the host ticks a text that the page did not know, in which typed text is lost, or in which the bar says "Sent" while the file on the disk lacks the tick or a change. The numbers in `send`, the lone task in the queue, VS Code's own version check on an edit, and the comparison with the file after a save cover each other.

The weak place is the button itself. One element is "Send", "Undo" and "Save" in turn, and a click counts for what the button is at that moment, not for what the user aimed at. So a double click on "Undo" starts a new countdown, and the file is sent (F1). The same happens to a click on "Undo" that comes just after new questions have arrived (F2).

| Severity | Findings |
| --- | --- |
| High | F1 |
| Medium | F2, F3 |
| Low | F4 to F11 |

### Commands

| Command | Result |
| --- | --- |
| `npm run lint` | passed |
| `npm --prefix test run typecheck` | passed |
| `npm run check:page` | passed |
| `node scripts/buildEditor.ts --if-outdated` | up to date |
| `npm test` | passed: 23 files, 2149 tests passed, 361 skipped (`@slow`), 0 known failures |
| `sendOrder.test.ts` with 25,000 runs instead of 5,000 (in a copy) | passed |

`npm run test:all` was not run by the reviewer. The author reports it green on this commit.

"Reproduced" below means: played in a copy of the repository with the page in Chromium, the real host code and the stand-in `QuestionFile`. "Read" means: follows from the code, not played.

## 2. Compliance with the specification

| Point of `spec.md` | Result |
| --- | --- |
| §1 Definition of the done box, last one counts, no bar without one | Yes. A fence that begins in the line of a list item is misread (F4). |
| §3 The bar: texts, buttons, tooltip, priority of the ticked box | Yes |
| §3 Countdown ends at a point in time; Undo, Escape and every change stop it; the cursor does not | Yes |
| §3 The second click of a double click on "Send" is no "Undo" | Yes. The opposite case is missing (F1). |
| §3 Send: waits for the edits before it, `changed` / `failed` without writing, tick, save, `done` | Yes |
| §3 Save state: unsaved at once after a change, compared with the file after a save | Yes |
| §3 A change after sending empties the box, both posted as one edit | Yes in the view that sent. Gaps: F5, F6, F8. |
| §3 No change of the done box's letter by click, Ctrl+Enter or page is an undo step | Yes |
| §4 Automatic saving, two views, untitled document, slow save, reloaded page | Handled as described (read) |
| §4 "Send" makes the tab a lasting one | Yes for a normal tab. Not in a diff (F3). |
| §4 No document text in logs | Yes. The only log line is the fixed `PAGE_READY_LINE`; error messages hold no text; exceptions of a save are swallowed. |
| §5 All examples of the table exist in `Send.feature` or in a plain test | Yes. "A letter is typed after the tick, before the page got it" is a plain test in `sendOrder.test.ts`. |
| §5 Random orders | Yes, in `sendOrder.test.ts` instead of `outsideChangeOrder.test.ts` (known) |
| §2 File list | `src/openDocument.ts` is extra (known). `src/editor/doneBox.js` is extra as well: the state field and the undo rule, shared by three files. Both are sensible. |

Timers and listeners: the countdown timer is cleared on every way out; the `keydown` listener lives as long as the page, and there is one bar per page; the two document listeners are disposed when the last view has closed. No leak found.

## 3. Findings

### F1 (high, reproduced): a double click on "Undo" sends the file

**State:** fixed (`pressed`, `src/editor/sendBar.js:73`). Its example does not prove this line alone, see F14.

`src/editor/sendBar.js:67-80`

`event.detail > 1` is only looked at while a countdown runs. The first click of the double click stops the countdown. For the second click no countdown runs any more, so it is taken as "Send".

- **Order:** "Send", 2 seconds, double click on "Undo".
- **Seen:** the bar says "Sending in 5". 5 seconds later it says "Sent", and the file on the disk has `[x]`.
- **Expected:** "Not sent yet".

People double-click when they are in a hurry, which is exactly when they press "Undo". Claude then takes the file as an approval. The countdown can be seen, but the user has just stopped it and has no reason to look.

**Fix:** ignore every click with `event.detail > 1` at the top of `pressed`. **Test:** an example in `Send.CountdownFirst`: a double click on "Undo", 6 seconds, nothing sent. Today only the double click on "Send" has one.

By design, a click on "Undo" within the double-click time after "Send" is ignored, and so is every further click as long as they follow each other that fast (three fast clicks on "Send": the countdown runs on). The fix for F1 does not change this.

### F2 (medium, reproduced): a click meant for "Undo" can send questions that nobody has read

**State:** fixed (`renamed`, `OLD_NAME_MS`) for the order described here. Rare neighbours of it: F12.

`src/editor/sendBar.js:67-80`, `133-135`

- **Order:** "Send"; during the countdown another program writes new questions; the countdown stops and the button becomes "Send"; the user, already on the way to "Undo", clicks.
- **Seen:** a new countdown begins, now with the new questions, and sends them. The message "The file has changed. Not sent." is gone after a moment.

The user has 5 seconds to notice, so this is less likely than F1, but the result is the worst error of this feature: unread questions count as answered. The same happens when the user's own typing stops the countdown just before the click.

**Fix:** ignore clicks for about half a second after a countdown has ended in another way than by the button. **Test:** a new text from outside, a click at once, nothing sent; a click after one second starts the countdown.

### F3 (medium, read only; first point not confirmed): `keepTabOpen` does not check whose tab it is

**State:** fixed. Only the view's own tab is kept, and the focus stays where it is. No test covers the case where it should do nothing (F15).

`src/markdownEditor.ts:84-89`

It takes the active tab of the group in which the view is, and looks only at `isPreview`. Then it opens the document anew with `vscode.openWith`.

1. **The view is one side of a diff:** not confirmed. The suspicion was that VS Code builds a diff from the formatted view, so that "Send" would open a second tab. The manual check of 2026-12-26 (step 10, "Compare Selected") showed that VS Code compares two Markdown files as plain text, so there is no bar. The check of the tab's kind would do nothing in a diff in any case.
2. **Another file comes in between** (read). When the view's own tab is already a lasting one and the user opens another file with one click before the message arrives, that file's tab is found, and the view jumps back in front. A few milliseconds, no harm to the file.
3. **Focus** (read). The call has no `preserveFocus`, so VS Code gives the editor the focus. Normally the click on "Send" has just done that.

**Reloading the page:** no. For the view's own tab VS Code finds the open editor again and only marks it as lasting. The `@slow` example "The countdown goes on while another file is shown" shows that the countdown survives.

**Fix:** go on only if `activeTab.input` is a `vscode.TabInputCustom` with this `uri` and `viewType`, and pass `preserveFocus: true`. For the diff decide: do nothing, or `workbench.action.keepEditor` while the panel is active. **Test:** the probe can call it with the active tab of another file. Check the diff once in the test copy of VS Code.

### F4 (low, reproduced): a code block that begins in the line of a list item hides the done box

**State:** in the backlog (user, 2026-12-26).

`src/doneBox.ts:15`, `26-31`

- **Input:** ``- ```ts``, `  code`, ``  ``` ``, an empty line, `- [ ] done <!-- graspmark:send -->`.
- **Seen:** no bar. The opening fence is not recognised because of the `- ` before it, so the closing one counts as an opening one, and the rest of the file as code. The same holds for `1. ` in front.

Nothing wrong is sent, but the button is missing without a reason. Claude's watching command follows the same definition, so a tick by hand would presumably not be noticed either.

**Fix:** allow the signs of a list item before an opening fence; change the definition in `spec.md` §1 and in the skill together. Or say in the skill that question files do not use this form.

### F5 (low, reproduced): cutting and pasting the line of the done box after sending brings the tick back

**State:** in the backlog (user, 2026-12-26).

`src/editor/sendBar.js:110-126`

- **Order:** sent; cut the line of the done box; type a remark; paste the line.
- **Seen:** the document has the remark and `[x]`, the bar says "Not saved yet" with "Save". With automatic saving the remark goes to the disk with a ticked box, without "Send".

Cutting removes the box, which also clears `asked`; the pasted line counts as a tick by hand. This breaks the rule `Send.ChangeAfterSending`.

**Fix:** empty a ticked box that appears by a change that is no toggle (`userEvent` `input.toggle`) when there was none before.

### F6 (low, reproduced): `asked` survives a change during the save, and later empties a tick made by hand

**State:** fixed (`ended`, `src/editor/sendBar.js:165`), with an example.

`src/editor/sendBar.js:126`, `158-165`

- **Order:** "Send"; a letter after the tick, while the save still runs (the box is emptied); the save ends; the user ticks the box by hand; types a letter before saving.
- **Seen:** the box is emptied, "Changed after sending". `spec.md` §5 says: "tick by hand, then type before saving: the box stays ticked".

It errs on the safe side. **Fix:** in `ended`, also clear `asked` when the box is not ticked.

### F7 (low, reproduced): a letter in the line of the done box just before the tick doubles the line

**State:** in the backlog (user, 2026-12-26).

`src/editor/sendBar.js:133-142`, `src/outsideChange.ts:125-126`

- **Order:** the countdown ends; before the host's tick arrives, a letter is typed in the line of the done box.
- **Seen:** `- [x] done …` and below it `- [ ] bdone …`. The bar is right ("Changed after sending"), and the last box counts, but the first line stays as a ticked leftover.

The time for it is a few milliseconds. The example "one done box, empty" (§5) covers only typing after "Sent". **Fix:** drop the outside version of that line when the page empties the box, or accept it and say so in §4.

### F8 (low, reproduced with the stand-in): typing in a second view while the first one's save runs keeps the tick

**State:** in the backlog (user, 2026-12-26).

`src/editor/sendBar.js:115`

- **Order:** two views; "Send" in the first; after the tick, but before the save has ended, a letter in the second.
- **Seen:** the letter is in the document, the box stays ticked, both bars say "Not saved yet". The second view knows neither `asked` nor `saved`.

The bar tells the truth. But automatic saving would send the letter, and so could a save that takes the text late, for example after a slow formatter (suspicion). **Fix:** let the host tell all pages that the tick came from "Send", or add it to the limits in §4.

### F9 (low, reproduced): "Save" does nothing after a refused tick by hand

**State:** fixed (`PageText.save`), with an example and a plain test. If VS Code refuses again, "Save" still changes nothing and there is no second message, because `EditQueue` reports a refusal once until a write succeeds; the bar rightly stays at "Not saved yet".

`src/editor/editor.js:52`, compare `src/pageText.ts:41-45`

- **Order:** VS Code refuses the change of a tick by hand; then "Save", as often as you like.
- **Seen:** "Not saved yet" stays, the document never gets the tick. `PageText.send()` posts a waiting edit once more, `save` does not.

VS Code's error message has told the user, and any typed letter repairs it. **Fix:** post the waiting text again before `save`, as `send` does.

### F10 (low): the user guide leaves out two things

**State:** fixed. One half sentence of the new text is not right, see F16.

`docs/user-guide.md`, "Question files and the Send button"

- "When you change something after sending, the box becomes empty again" holds only for the formatted view. A change in the plain-text editor leaves the box ticked (`spec.md` §4), so saving it there sends it. The guide should say so.
- With automatic saving, a tick by hand is sent at once, without a countdown (`spec.md` §4). The guide should say so next to "You can still tick the box yourself".

"If it stays at 'Not saved yet' …, another program has written the file" names only one reason; a write-protected file is another.

### F11 (low): tests and comments

**State:** partly fixed. The comment in `test/probe/hostCode.ts` is moved, the two gaps of the random orders are in the backlog. Still open: `keepTabOpen` where it should do nothing (now F15).

- `test/support/sendOrder.test.ts:194-199`: letters are never typed into the line of the done box, so F7 cannot be found there. The comment says so, the reason is missing.
- `test/support/sendOrder.test.ts:84-99`: the stand-in takes the text for the disk when the save is called. VS Code can take it later (formatter on save), so F8 cannot be found there.
- `test/window/realVsCode.ts:383-390`: `keepTabOpen` is tested only where it should act, never where it should not (F3).
- `test/probe/hostCode.ts:387`: the comment "Two views of one document …" now stands above `changeWhileSaving`; it belongs to `editInTwoViews`.

## 4. Manual check

It ran on 2026-12-25 in the test copy of VS Code 1.151.1, done by Claude (`manual-check.md`). Six of seven steps were as expected: light and dark theme, narrow window, a whole round with the watching script. Step 7 failed: a tab opened with one click was replaced by the next file, and nothing was sent. The user decided on the lasting tab; a `@slow` example covers it. A second finding, the height of the bar, was fixed and checked again.

The table was not repeated after the lasting tab was built. No step contains a double click on "Undo", a diff or a second view.

## 5. Not checked

- Nothing was started in VS Code by the reviewer. F3 comes from our code and VS Code's program files.
- Files with a byte order mark or an encoding other than UTF-8: `matchesFile` (`src/markdownEditor.ts:92-97`) decodes with the encoding of the document, which looks right. No test covers it. If it went wrong, the bar would stay at "Not saved yet", never a false "Sent".
- `files.saveConflictResolution: overwriteFileOnDisk`: with this setting VS Code would overwrite a newer file instead of refusing the save.
- The skill `dev-workflow` and its watching command (another repository), macOS and Linux, screen readers.

## 6. Recommended follow-ups

1. Before the merge: F1 and F2 together, with their two examples. One small change in `pressed`.
2. Before the merge if possible, because it is small: F3, the check of the tab, and one look at a diff.
3. Small and safe: F6, F9, F10, the comment in F11.
4. To decide or put into the backlog: F4 (definition of the done box, also in the skill), F5, F7, F8.

F1 and F2 change what the manual check covers; repeat its steps 1 and 6.

## 7. Diagrams as built

The parts. Deviations from `spec.md` §2: `OpenDocument` and the page's `doneBox.js` are not in the file list.

```plantuml
@startuml
package "Page" {
  [SendBar] --> [PageText] : send, isWaiting
  [doneBox.js] --> [SendBar] : place and state of the box
}
package "Host, without VS Code" {
  [OpenDocument] --> [sending.ts] : send, save
  [OpenDocument] --> [SaveState] : every event
  [sending.ts] --> [DocumentSync] : tick, alone in the queue
}
[markdownEditor.ts] --> [OpenDocument] : messages and events
[PageText] --> [markdownEditor.ts] : send
[SendBar] --> [markdownEditor.ts] : save, keepOpen
note right of [OpenDocument] : Not in the spec
note bottom of [markdownEditor.ts] : keepOpen acts only on the own tab (F3, fixed)
@enduml
```

A sending. Deviation from `spec.md` §6: `keepOpen` at the start (added to §4 later, not drawn there).

```plantuml
@startuml
actor User
participant "SendBar (page)" as Bar
participant "OpenDocument (host)" as Host
participant "VS Code" as VS
User -> Bar : Send
Bar -> VS : keepOpen, by way of the host
note right : Not in the spec diagram
Bar -> Bar : 5 seconds
Bar -> Host : send (edit, outside)
Host -> Host : edits that wait now
alt numbers are not the newest
  Host -> Bar : sendEnded changed or failed
else
  Host -> VS : tick
  Host -> Bar : documentChanged
  Host -> VS : save
  Host -> VS : read the file and compare
  Host -> Bar : saveState
  Host -> Bar : sendEnded done
end
@enduml
```

What the button does with a click. The two marked ways are not in the state diagram of `spec.md` §6.

```plantuml
@startuml
state "Not sent (button Send)" as Idle
state "Sending in 5 ... 1 (button Undo)" as Counting
state "Sending (no button)" as Sending
[*] --> Idle
Idle --> Counting : click
Counting --> Idle : click, Escape, own change
Counting --> Idle : change from outside
Counting --> Sending : time is over
note right of Idle
  F1 and F2, fixed: the second click of a
  double click, and a click within half a
  second after "Undo" or "Save" became
  "Send", do nothing here.
end note
@enduml
```

## 8. Re-review

2026-12-26, by a reviewer who did not write the fixes. Scope: the uncommitted changes on `feature/send-button` after `c6d1620`, and the code that calls them.

**Verdict: the fixes can be merged. F1, F2, F3, F6, F9 and F10 are resolved, F4, F5, F7 and F8 are in the backlog, F11 is partly done. No finding of high or medium severity is open. The new ones, F12 to F16, are all low, and none has to be fixed before the merge.**

This holds if `npm run test:all` is green. The run was still going during this review, and the reviewer neither ran nor saw it.

How it was checked: by reading, and in a copy outside the repository with the real page and host code and stand-ins for the browser and VS Code. No Chromium and no VS Code. "Played" below means in that copy.

| Tried in the copy | Result |
| --- | --- |
| `sendOrder.test.ts`, 10,000 runs | green |
| The same without F2, F6, F9 or `asked` after "Save", one at a time | green each time: the random orders guard none of them, only the examples in `Send.feature` do |
| The same with the stricter rule of F15 | green; without `asked` after "Save" 26 of 10,000 runs fail |

### What the fixes might have broken

- **`asked` after "Save", when the save fails or VS Code refuses:** the next change by the user empties the box. That is the safe side and what `spec.md` §3 says. The bar then says "Changed after sending", although nothing was sent. Ticking and unticking by hand, and new questions, clear `asked`.
- **"Save" posts a waiting text again:** harmless. The same text a second time is no change for the host, a text made without the newest outside change is still turned down, and the save waits for the text that was posted before it.
- **`renamed`:** every change of the name goes through `show()`, also when the box disappears or the text comes from outside. The gaps are in F12.
- **Clicks that are ignored:** within half a second after "Undo" or "Save" lost its name, also when the user pressed "Undo" or Escape, and every click that follows another within the double-click time. The keyboard is only affected by the half second (`event.detail` is 0). See F13.

### F12 (low, played): three ways past the protection of F2

`src/editor/sendBar.js:76`, `79`, `171-174`

1. **"Undo" becomes "Save":** during the countdown the text changes and the box is ticked, for example by hand in a plain-text view beside it. The half second is only asked for "Send", so a click meant for "Undo" saves the tick at once.
2. **New questions during the save:** the countdown ends, the box is ticked, new questions with an empty box arrive before the save has ended. `ended('done')` sets `renamed` to 0, so a late click on "Undo" starts a new countdown. The comment there ("nobody is about to press Undo") does not hold for a click in the last moment.
3. **A slow host:** `changed` arrives more than half a second after the end of the countdown. The half second is counted from the moment at which "Undo" disappeared, not from the one at which "Send" appeared.

Each needs two rare things at once. In 2 and 3 the user still has 5 seconds.

**Fix:** ask for the half second before "Save" too; reset `renamed` in `ended` only when the box is ticked or the user made the change; for `changed`, set it to the present time.

### F13 (low, played): quick repeated clicks on "Send" stay without an effect

`src/editor/sendBar.js:73`, `79`

- **Order:** new questions stop the countdown; 0.3 seconds later the user clicks "Send", and again every 0.4 seconds.
- **Seen:** nothing, for as long as the clicks follow each other that fast. The first is within the half second, all others count as parts of a multiple click (`event.detail` 2, 3, …).

The bar tells the truth, and a click after a short pause works. Nothing wrong is sent. A clock that is set back has a similar effect: "Send" does nothing until the old time is reached again (the countdown has the same weakness).

**Fix:** accept it, or show the button as disabled during the half second. `performance.now()` instead of `Date.now()` for `renamed` removes the case of the clock.

### F14 (low, played): the example for F1 does not guard the fix of F1

`test/features/Send.feature:70-75`

With the check of `event.detail` moved back to where it was, a double click on "Undo" still sends nothing, because the half second of F2 catches the second click. So the example stays green unless both protections are gone, and `todo.md` 13 ("red without the protection") is not right for this one. The check is needed: Windows allows a double-click time of more than half a second, and with 600 ms between the clicks the old code sends.

**Fix:** a plain test of `SendBar` with a second click (`detail: 2`) 600 ms after the first.

### F15 (low): two tests are weaker than what they are there for

- `test/support/sendOrder.test.ts:208` (played): when "Save" reaches the host, the letters of **both** pages count as released, also those that the same page typed after the press. Since the fix these must not be sent. With `page !== this` in that line the test is green today and red without `asked` after "Save".
- `keepTabOpen` (`src/markdownEditor.ts:84-95`, read): no test and no step of the manual check where it should do nothing, that is, with another file in front. Left over from F11.

### F16 (low): the documents

- `docs/user-guide.md:157`: "or the file cannot be written. VS Code then shows a message and lets you compare the two." For a file that cannot be written there is nothing to compare. Better: "VS Code then shows a message; in the first case it lets you compare the two."
- `spec.md` §3: does not say that "Save" posts a waiting text again, nor that the half second also follows the user's own "Undo" and Escape. The table's row "Changed after sending" and the state diagram (no way from "Not saved yet" to "Changed after sending") leave out the change after "Save".
- `spec.md` §5: three examples of `Send.feature` are missing in the table: a letter just after "Save", a box ticked by hand after a letter while the save ran, and "Save" after a refused tick.
- `todo.md` 14 says "also in a comparison". What was seen is that a comparison has no bar; only "Compare Selected" was tried, not the comparison from Git.
- `manual-check.md` agrees with the code. `todo.md` 17 is rightly still open.
