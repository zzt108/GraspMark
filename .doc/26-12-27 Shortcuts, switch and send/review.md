# QA review: shortcuts, switch and send

Reviewed on 2026-12-27: `git diff main...HEAD` of branch `bug/shortcuts-switch-send` at `78308cf`, draft PR 13, against `spec.md`. The reviewer did not write the code.

## 1. Summary and verdict

**Verdict: the product code can go on; one test must become stable first.** The five repairs do what `spec.md` promises, and no new way to lose text was found. There is no high finding.

- **Medium, 1:** the slow example "the command palette is opened and closed" of `View.FocusReturns` fails now and then (QA-1). It failed in the slow run of this review. The page never gets the focus back from VS Code in these cases, so `returnFocus` cannot help. In all trials it happened only when Escape followed the opening of the palette within milliseconds, as the test does it.
- **Low, 6:** one older bug with the same effect for the user (QA-2), one order of events in which the box stays ticked (QA-3), missing examples (QA-4, QA-5), and two small points in the documents (QA-6, QA-7).

Words used here: **tried** means that it was seen in a run, **read** means that it was only concluded from the code. All trials with changed code used a copy outside the repository.

## 2. Compliance with the specification

| Promise | Result | Shown by |
| --- | --- | --- |
| `View.VsCodeShortcuts`: the key after Ctrl+K goes only to VS Code | Met | 8 key sequences in the page, Zen Mode in VS Code |
| The waiting ends with the next key, after 5 seconds, or at the loss of the focus | Met | page examples; each one fails without its part of the code |
| Ctrl+Shift+K and AltGr+K do not start the waiting | Met; AltGr is tried only as Ctrl+Alt+K | page examples |
| Cmd+K on a Mac | Read only; the tests run on Windows | `src/editor/shortcuts.js:43` |
| `View.FocusReturns`: text and buttons get the focus back, a new view takes it from nobody | Met in the page and after Zen Mode. After the command palette: met, with the rare loss of QA-1 | page and slow examples, 26 more tries in Chromium |
| `View.SwitchCommands`: only a tab of the switched file is replaced, in the same group | Met | slow examples; all tabs of all groups are compared |
| "Open plain text" on a tab that is not a formatted view changes nothing and says why | Met | slow example |
| The buttons look at the view of their own group | Met | `package.json`, slow examples, `markdownFiles.test.ts` |
| "Cancel", "Save", "Don't Save" for the only tab of a group; the unsaved text of the other group stays | Met | slow examples |
| No empty tab is left, also after "Cancel" and after an error | Met; the case of an error is only read (`finally`, `src/switchView.ts:79`) | slow examples |
| `Send.UnreadNotSent`: no save over newer text of the same length or with an older time | Met for "Send" and "Save" | page and slow examples |
| No save is left out if nobody else wrote | Met | `sendOrder.test.ts`, `saveState.test.ts` |
| "Send" does not save what was typed in another view during the reading | Met; the box is not always emptied, see QA-3 | `sendOrder.test.ts`, `saveState.test.ts` |
| `lastActiveDocument` is gone from `src/activeView.ts` | Met | read |
| `docs/user-guide.md` describes the new behaviour | Met | read |
| `.doc/plans-issues.md` | Met, except for QA-6 | read |
| `.doc/rules-overview.md` is generated again | Met | read |

The limits in section 4 of `spec.md` were accepted by the user. They are not findings here.

## 3. Findings

### QA-1 (medium): the slow example of the command palette fails now and then

- **Where:** `test/window/realVsCode.ts:891-896` (`startZenMode`). Not in `returnFocus` (`src/editor/editor.js:74`).
- **What goes wrong:** F1 opens the palette, and the test presses Escape as soon as the palette is visible, about 20 ms later. In a few cases the letter typed afterwards is not in the text.
- **Tried:** the slow run of this review failed there ("alpha" instead of "alphax"). Then the same steps ran many times in the test copy of VS Code, with a log of the focus events of the first failures:

| Escape after the palette is visible | Tries | Letter lost |
| --- | --- | --- |
| at once | 432 | 6 |
| after 300 ms | 430 | 0 |

  Both kinds took turns in two runs of 9 minutes. An earlier run with Escape at once, partly with the window in the background, lost 2 of 83.

- **What the log shows:** in each of the logged failures the page lost the focus after F1. Then it got **no `focus` event and no key at all**, although VS Code itself had the element of the view as its active element. In the good try that was logged, the `focus` event came about 60 ms after Escape. `returnFocus` waits for this event, so it is not the cause, and nothing in the page can repair it.
- **What it means:** Most likely only a very quick Escape is affected: with equal chances for both kinds, six losses on one side would be a coincidence of about 1 to 60. A person who reads the palette first is hardly affected. A rate below about 0.7 % after 300 ms cannot be excluded with 430 tries. Why VS Code or Chromium does not pass the focus on was not found. The failure in the slow run itself was not logged. That it has the same cause is likely, not proved.
- **Proposal:** let the test wait about 300 ms between the open palette and Escape, with a comment that says why. Do not repeat a failed try silently: that would hide a real fault of `returnFocus`. Task 9 of `todo.md` can then be closed, if the user accepts that a very quick Escape can lose the focus in VS Code.

### QA-2 (low, older than this branch): after "Cancel" nothing can be typed until a click

- **Where:** `src/switchView.ts:76`.
- **What goes wrong:** type a letter in the formatted view, switch the view, answer "Cancel", type again. The second letter is not in the text.
- **Tried:** 6 of 6 times, with one group and with two groups. The product of `main` does the same, also 6 of 6 times, so the empty tab is not the cause. The page gets no `focus` event here either. Step 4 of the manual check did not type after "Cancel".
- **Proposal:** decide whether it belongs to this package or to the backlog. A possible repair is to give the focus to the active group after a refused close (`workbench.action.focusActiveEditorGroup`). This was not tried.

### QA-3 (low): the box stays ticked if the other view already knew the tick

- **Where:** `src/saveState.ts:95`; `spec.md` section 3, "Newer text".
- **Order of events:** the same file is open in two views. "Send" in view A ticks the box, and the host reads the file. View B gets the tick, and then a letter is typed in B before the reading ends.
- **What happens:** nothing is saved, as promised. But the box stays ticked, and both bars say "Ticked, but not saved. Save to send your answers." with the button "Save". The specification says that the box is emptied and that the bar says "Changed after sending".
- **Tried** on the stand-in for VS Code of `sendOrder.test.ts`, not in VS Code itself. No text is lost and nothing is sent by itself. The time for it is a few milliseconds.
- **Proposal:** correct the sentence in `spec.md`; no change of the code.

### QA-4 (low): two conditions of the newer-text check have no test

- **Where:** `src/saveState.ts`, `isFileNewer`: `this.afterSave !== undefined`, and `saveEvents !== this.saveEvents`.
- **Tried:** with either one taken out, `saveState.test.ts`, `sendOrder.test.ts` (5000 orders) and all fast examples of `Send.feature` stay green. The specification names the first one ("If a save has just ended and its text was not read yet"). Somebody could remove them later without a red test.
- **Proposal:** one test for each in `saveState.test.ts`: a save that changes the text and a "Send" before the file was read again; a save that begins and ends during the reading. If no such test can be made red, remove the condition.

### QA-5 (low): the focus of an element that is gone is not covered

- **Where:** `src/editor/editor.js:74-79`.
- **Input:** a button inside the text had the focus, and an outside change removes it while VS Code has the focus. `last.focus()` on a removed element does nothing, so letters go nowhere until a click. For the toolbar, the corner and the bar, `keepFocus` already handles this.
- **Only read,** not tried.
- **Proposal:** give the focus to the text if `last` is not in the page any more (`isConnected`), with one page example.

### QA-6 (low): the backlog does not name the fifth repair

- **Where:** `.doc/plans-issues.md:116`. The entry of the bug package lists four repairs. The lost focus after Zen Mode and the command palette is missing. The commit says five.
- **Proposal:** add it when the feature is closed, together with the title of PR 13, which still says "four bugs" (already planned).

### QA-7 (low): the reason for the wait in `typeFast` is an assumption

- **Where:** `test/window/realVsCode.ts:384-385`. The comment says that VS Code can still be writing `at-once.md`. `todo.md` says "probably". This review did not see the empty file again (one slow run) and did not look for the cause.
- **Proposal:** write "probably" into the comment too, or wait until the file is not empty, with a time limit. An empty file at the end then still turns the example red.

### Looked at and found sound

- **Second key:** the handler prevents the key and does not stop it, so VS Code gets it. One small side effect: Ctrl+K, then Escape during a countdown stops the countdown (`src/editor/sendBar.js:87`), and VS Code does not get the Escape. Harmless.
- **Switch:** the empty tab is closed in a `finally`, the listener and the timer of `whenInGroup` are always removed. Shift+Alt+V twice (0, 20, 60 and 150 ms apart) on the only tab of a group left one tab for each group, no empty tab and no message.
- **Newer text and special files:** sending twice works for a file with a byte order mark, with single CR line endings, and with bytes that are not valid UTF-8. No send is taken for newer text.
- **Focus and cursor:** 26 of 26 more tries in Chromium kept the cursor or the selection (plain text, table, bold, heading, link, task, code, and changes from outside meanwhile).
- **Listeners and panels:** no leak was found. `returnFocus` runs once for each page and lives as long as the page.

## 4. Bug-class checks

The new tests ran against the product of `main` (`src/` and `package.json`), in a copy: 97 steps failed, 2712 passed. Then single parts of the repairs were taken out, one at a time, with the fast tests.

| Repaired bug | With the product of `main` | With one part taken out |
| --- | --- | --- |
| Second key | Red: "z" is typed; Ctrl+B, Enter and Backspace act in the text | No handler: 11 steps red. No time limit: 1 red. No end at the loss of focus: 1 red |
| Lost focus | Red: the "x" is missing after all three events | No `returnFocus`: 2 red |
| Wrong tab | Red: the formatted view of `palette.md` is closed although `a.md` is active | Not tried |
| Lost group | Red: the right group is gone, or its file is in the left group | Not tried |
| Newer text | Red: the file is overwritten and the bar says "Sent" (same length and older time) | No reading: 4 page steps and 4 tests red. No exception for a running save: 2 tests red. "Send" saves what was typed in the reading: 2 tests red. Two conditions: nothing red, see QA-4 |

So each repaired bug has a check that fails without its repair. Many of the 97 red steps are examples of the feature "Send" that cannot work here, because the new test page calls host code that the old product does not have. They prove nothing about the bugs and are not counted in the table.

## 5. Test results

One after the other on 2026-12-27, on the branch, nothing else running.

| Check | Result |
| --- | --- |
| `npm run lint` | OK |
| `npm --prefix test run typecheck` | OK |
| `npm run check:page` | OK |
| `npm test` | OK: 2871 passed, 456 skipped, 119 s, no known failure |
| `npm run test:all` | **1 failed**, 3332 passed (3333), 302 s, no known failure. The failed one is QA-1 |

## 6. Manual check

It ran on 2026-12-27, done by the user in the test copy of VS Code (`manual-check.md`).

- **First round:** the three steps of the switch were as expected. The two steps with Ctrl+K, then Z failed: no "z", but nothing could be typed. This led to `View.FocusReturns`.
- **Second round,** with a new package: these two steps were as expected, and typing also worked after the command palette.
- Steps 3 to 5 were not repeated after the repair of the focus. The slow examples cover them.

## 7. Design as built

**Switching the view.** Same as in `spec.md`. New in the diagram: the wait for the empty tab has a limit of 2 seconds. After it the switch goes on, and the group can close.

```plantuml
@startuml
title Switching the view, as built
start
if (Tab of the file found?) then (no)
  :Message, nothing closes;
  stop
endif
if (Only tab of its group,\nand more groups?) then (yes)
  :Open an empty tab in the group;
  :Wait until VS Code tells of it,\nat most 2 seconds;
endif
:Close the old tab, VS Code may ask;
if (Closed?) then (yes)
  :Open the other view in the group;
else (Cancel)
  #MistyRose:The view does not get the focus back (QA-2);
endif
:Close the empty tab, if there is one,\nalso after an error;
stop
@enduml
```

**"Send" and "Save".** The diagram in `spec.md` lacks the second question, which its text describes. It also lacks that a save that began or ended during the reading makes the answer worthless.

```plantuml
@startuml
title "Send" and "Save", as built
start
if (Last text known, no save runs,\nand the text after the last save was read?) then (yes)
  :Read the file;
  if (No save began or ended meanwhile,\nand other text than last loaded or saved,\nand other than the document?) then (yes)
    :Do not save;
    :The bar says that the file has newer text;
    stop
  endif
endif
if ("Send", and the document\nchanged during the reading?) then (yes)
  :Do not save;
  #MistyRose:The bar says why (QA-3);
  stop
endif
:Save;
stop
@enduml
```

**The focus comes back.** `spec.md` has no diagram for it. The red part is QA-1.

```plantuml
@startuml
title The focus after the command palette
actor User
participant "VS Code" as V
participant "Page of the view" as P
P -> P : remember the element\nthat gets the focus
User -> V : F1
V -> P : takes the focus
User -> V : Escape
alt usual case
  V -> P : gives the focus to the window
  P -> P : focus the remembered element
  User -> P : types, the letter is in the text
else rare, seen with Escape after about 20 ms
  V -[#red]x P : no focus event arrives
  User -[#red]x P : types, the letter is lost until a click
end
@enduml
```

## 8. Not checked

- Mac and Linux, a real AltGr key, input methods for other scripts.
- Files on a network drive or over a remote connection, where the reading before the save takes longer.
- Untitled and deleted files in VS Code itself (only read: the save then runs as today).
- A file with the separators U+2028 or U+2029: VS Code asks a question when such a file is opened, and the trial stopped there.
- An error while the other view opens: the closing of the empty tab was only read.
- The cause of the empty `at-once.md` (QA-7), and the cause of QA-1 inside VS Code.

## 9. Recommended next steps

1. QA-1: change the test, then one slow run before the PR is ready for review.
2. QA-2: the user decides, this package or backlog.
3. QA-3, QA-6, QA-7: small corrections of texts when the feature is closed.
4. QA-4, QA-5: three small tests, one with a one-line change of the code. They can also go to the backlog.

## 10. Re-review of the follow-ups

Reviewed on 2026-12-27: the uncommitted changes on top of `78308cf` (`git diff HEAD` and the untracked files), and the code that calls what they change. The reviewer did not write the code. **Tried** and **read** mean the same as in section 1.

**Verdict: the follow-ups can be committed.** QA-1 to QA-7 are resolved as decided. No fault was found in the product code. There is one new low finding, in a test.

### Findings of section 3

| Finding | State | Seen how |
| --- | --- | --- |
| QA-1, palette example fails now and then | Fixed as decided: the test waits 300 ms before Escape, with the reason in a comment, and does not retry | Read. The rate was not measured again |
| QA-2, no typing after "Cancel" | Fixed | Read `src/switchView.ts:78-81`. Tried the case of the next list |
| QA-3, the box stays ticked | Fixed as decided: `spec.md` section 3 now says what happens | Read |
| QA-4, two conditions without a test | Fixed. Each of the two new tests turns red without its condition | Tried on a copy: 1 failed, 30 passed, both times |
| QA-5, focus of an element that is gone | Fixed. The new example "The button with the focus is gone" turns red without `src/editor/editor.js:80` | Tried on a copy. With the line, the 19 steps of `View.FocusReturns` pass |
| QA-6, the backlog names four repairs | Fixed in `.doc/plans-issues.md`. The title of PR 13 is for the closing of the feature, as planned | Read |
| QA-7, the reason in `typeFast` is an assumption | Fixed: the comment says "Probably", and the test waits for a file with text. See QA-8 | Read |

### Looked at and found sound

- **Focus after "Cancel", button in a group that is not active.** The suspicion: VS Code does not activate the group, and `focusActiveEditorGroup` sends the next letters into the other file. The slow examples do not cover this case, because the right group is active in "Cancel in the formatted view". **Tried** in the test copy of VS Code, in portable mode, with a package built from a copy of the working tree: left group active with plain text, formatted view with unsaved changes in the right group, button of the right group, "Cancel", one key. 3 of 3 times VS Code activated the right group at the click, and the key went into the right file. The left file did not change.
- **Switch by key from the Explorer, then "Cancel"** (read, not tried): the focus moves to the active tab of the active group, which is the tab that was asked about. It does not stay in the Explorer. This fits "you can go on typing" in the user guide.
- **`returnFocus` with `keepFocus`** (read): `returnFocus` listens first, so the one-time listener of `keepFocus` runs after it. The text gets the focus, as before. An opened view still takes the focus from nobody (`src/editor/editor.js:78`).
- **`README.md` and `docs/user-guide.md`** (read against the code): the new sentences are true. The two messages match `src/extension.ts`, and the link `#write-and-format` has its heading. The "more than 3,300 automatic tests" counts what Vitest calls tests, and these include single Gherkin steps.

### New finding

**QA-8 (low): `typeFast` no longer waits for the second save**

- **Where:** `test/window/realVsCode.ts:395-397`.
- **What goes wrong:** the fixed wait of 500 ms after `saved(page)` was replaced by a wait for a file that is not empty. When the first save has already written the file, the loop ends at once. `saved(page)` can also return at once, because the tab has no unsaved mark. So the test can read the file before the second Ctrl+S has ended.
- **Input:** a fault that makes the second save write other text than the first one. The example "after a second save the file holds" can then stay green. If the first save missed letters, it can turn red although the second save is right.
- **Only read,** not tried.
- **Proposal:** keep the 500 ms and add the loop after it.

### Test results

One after the other on 2026-12-27, on the working tree.

| Check | Result |
| --- | --- |
| `npm run lint` | OK |
| `npm --prefix test run typecheck` | OK |
| `npm run check:page` | OK |
| `npm test` | OK: 2880 passed, 462 skipped, 104 s, no known failure |

### Not checked

- The slow run (`npm run test:all`) was not repeated. The main session reports 3348 passed and no known failure on this code.
- That the two "Cancel" examples turn red without the repair was not tried again.
- AltGr, a Mac and `.doc/rules-overview.md` line by line were not checked.

### Note of the main session

QA-8 is fixed: the 500 ms are back, and the loop follows them.
