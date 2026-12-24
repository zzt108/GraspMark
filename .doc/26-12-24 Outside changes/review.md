# QA review: Outside changes (Milestone 1b)

Phase 4, 2026-12-24. Reviewed: commits 2bdb1b6 and bdc6cfb on `milestone-1b`. The local `main` is behind `origin/main` and does not hold Milestone 1a, so `git diff main...milestone-1b` also shows 1a (83 files). This review covers `57a97ff..bdc6cfb` (42 files), which is `origin/main...milestone-1b`.

## 1. Summary and verdict

**Good, with one medium finding to decide on.** The protocol between host and page does what the spec says. No lost letter and no lost outside change was found: not in the tests, not in 150,000 runs of the simulation, and not in 400,000 random joins of three texts.

The medium finding is F1. After a conflict, a second undo can put letters into the outside text or into the line below it. One of the spec's own examples (`10`, `20`, `12`) does it. The spec promises that this cannot happen. The text on the screen shows it, so nothing is lost silently, but it should be fixed or the spec changed.

The other findings are low.

The column "Status" and the "Status" lines below are from the re-review of 2026-12-24 (section 9), which also added F9 to F11.

| No. | Severity | Finding | Status |
| --- | --- | --- | --- |
| F1 | Medium | The second undo after a conflict changes the outside text when the user had deleted or replaced letters | Fixed |
| F2 | Low | The page does not answer for seconds when a very large text is rewritten completely | Fixed |
| F3 | Low | The page keeps the whole text for each key as long as no edit is accepted; the spec calls this cheap | Fixed (sentence in the spec) |
| F4 | Low | In documents with empty lines the simulation does not look for doubled text, and there it happens more often than the spec says | Fixed |
| F5 | Low | No test notices when confirmed edits are kept, or when `written` is ignored | Fixed |
| F6 | Low | The "one second" of the rule is not checked for a file that another program writes | Moved to the backlog |
| F7 | Low | A space typed just before a save that trims is taken away under the cursor (not new) | Moved to the backlog |
| F8 | Low | Two checks in the code can never matter | Fixed, but see F9 |
| F9 | Low | A closed view can be forgotten while its text still waits, if everything happens in one go | Fixed after the re-review (`todo.md`, task 17) |
| F10 | Low | The new error of the trial with two views turns all window examples red and drops what was seen | Fixed after the re-review (`todo.md`, task 17) |
| F11 | Low | The limit of 1 % in the simulation is too tight for a run with few seeds | Fixed after the re-review (`todo.md`, task 17) |

## 2. Spec compliance

| Point of the spec | Result |
| --- | --- |
| Messages: `load`, `documentChanged`, `written`, `webviewChanged` with `outside`; before `load` the page ignores everything | Done |
| Own or outside: only the first event of a write can be the own one; the answer of `applyEdit` does not matter then; events without a change are ignored | Done. The filter for events without a change is in `markdownEditor.ts:124` |
| A text that equals the document counts as written | Done |
| One listener and one queue for each document | Done (`markdownEditor.ts`, `syncOf`) |
| Counter for each view, at most one text every 50 ms, `load` ends the 50 ms, the counter goes on for a closed view | Done |
| Check before writing; three results; "out of date" shows no message | Done |
| One waiting text for each view | Done |
| A save sends nothing | Done |
| Page: confirm, take over the counter, join, replace the document text, post once, also without a difference | Done |
| Page keeps the texts of unconfirmed edits, "cheap" | Deviation, F3 |
| Joining line by line, new lines first, both sides changed is a conflict | Done |
| Outside changes are not posted back and are not in the undo history | Done; not checked after a written edit, F5 |
| Cursor and selection keep line and column | Done |
| Conflict: outside lines first, the user's below, cursor in the user's lines, a step of its own in the undo history | Done |
| "A later undo cannot take letters out of it", "and so after a second one" | Partly: no letters are taken out, but letters can be put in, F1 |
| Deleted line, spaces at the end, same change on both sides, split and joined lines | Done |
| Edge cases of section 4: closed views, loading again, timer and listener end with the views | Done, by reading and by unit tests. That the VS Code listener is removed is from reading only |
| Section 5: rules and examples | All there. "A view closed while its text waits" is a unit test, not an example in `File.feature` |
| Section 5: sabotage checks | Six of seven repeated, all red (section 4). "Joining letter by letter" was not repeated |
| Section 5: no known failure left | Done, `{}` |
| Section 2: files and documents | Done. README, `CLAUDE.md`, `plans-issues.md` and `facts.md` match the code. The part "The code today" of `facts.md` describes the time before this feature, as its place says |

**Bug class.** This is a feature, but it ends an old data loss. If that loss comes back, these checks fail:

- The host writes a text that does not know the outside change: three fast tests (two in `documentSync.test.ts`, and the simulation), seen red. Also the slow example "A text made without knowing the outside change is not written".
- The host stops listening to changes of the document: the slow examples of `View.OutsideChangeShown` and `File.OutsideChangeKept` (probe and window). From reading, not run.
- The page does not post again, or compares with the wrong text: the examples of `File.OutsideChangeKept` in Chromium and the simulation, seen red.

## 3. Findings

### F1. Medium: the second undo after a conflict changes the outside text

**Status: fixed.** The undo history starts again before the user's lines are put in. All rows of the table are right, see section 9.

`src/editor/editor.js:71-94` (`join`), spec section 3 "Conflict" and section 5, `File.ConflictShowsBoth`.

The outside version replaces the whole line, so undo finds no typed letters to take out. But a deletion or a replacement is undone by **putting letters back**. CodeMirror has moved the place of the deletion to the edge of the replaced line, and puts them there.

Seen in Chromium with the built editor, on a copy of the repository:

| Before | User | Outside | After the join | First undo | Second undo |
| --- | --- | --- | --- | --- | --- |
| `cat` | types `s` | `cow` | `cow`, `cats` | `cow` | `cow` (right) |
| `10` | replaces `1` by `2` | `12` | `12`, `20` | `12` | **`112`** |
| `the cat sat` | replaces `the` by `one` | `the cow sat` | `the cow sat`, `one cat sat` | `the cow sat` | **`thethe cow sat`** |
| `cat`, `end` | Backspace | `cow`, `end` | `cow`, `ca`, `end` | `cow`, `end` | `cow`, **`tend`** |

The result is posted, so it goes into the document. The last row changes a line that nobody touched. The test "Undo leaves only the outside version, also when it is pressed again" uses only the first row, a pure insertion, so it is green.

The same happens without a conflict: Backspace in `cat`, written, then outside rewrites the line to `cow`, then undo gives `cowt`. That is how CodeMirror moves an undo step over a foreign change, and the spec promises nothing for it.

Checked again by the main session on the unchanged code: the rows `cat`, `10` and Backspace gave the same texts.

**Proposed fix.** After a conflict, start the undo history again just before the user's lines are put in (the `history()` extension in a `Compartment`, taken out and put in again). Then the first undo takes out the user's lines and there is nothing older. Tried on the copy: all rows of the table are right then, also after three undos and redo, and all 1,341 fast tests stay green. Price: older undo steps of this view are gone after a conflict, which is rare. Add rows with a replacement and with Backspace to the scenario outline. If the price is too high: say in the spec that only the first undo is safe.

### F2. Low: a complete rewrite of a very large text blocks the page

**Status: fixed.** Same results as before, 100,000 lines in 0.15 s, see section 9.

`src/outsideChange.ts:80, 81, 101, 107`.

`hunksOf` takes the runs from the front of an array with `shift()`. For a very long array each `shift()` moves all the others, so the time grows with the square of the number of runs. `changedRuns` makes one run for each line when the number of lines stays the same.

| Text, every line changed | Time of the join (Node) | With an index instead of `shift()` |
| --- | --- | --- |
| 24,000 lines, 640 KB | 190 to 530 ms | 75 to 130 ms |
| 100,000 lines, 2.7 MB | 5 to 13 s | 0.3 to 0.4 s |

A profile shows nearly all of the time in `hunksOf`. In Chromium the 24,000 lines took 379 ms from message to view. One changed line takes about 10 ms, so normal use is not affected.

**Proposed fix.** Two index variables instead of `shift()`.

### F3. Low: every unconfirmed edit keeps the whole text

**Status: fixed** by the corrected sentence in the spec. The code is unchanged, as decided.

`src/pageText.ts:19, 31`; spec section 3, "CodeMirror shares the unchanged parts, so this is cheap".

The page keeps the result of `doc.toString()`, a complete copy, not CodeMirror's shared text. Normally an edit is confirmed within milliseconds. If VS Code refuses every edit, nothing is confirmed. Measured with the real `PageText`: a 500 KB text and 400 keys grow from 4 to 205 MB; `written` frees it. Whether VS Code can refuse edits for that long was not tried.

**Proposed fix.** Keep `view.state.doc` (CodeMirror's `Text`) and make a string only when it is needed, or correct the sentence in the spec and accept it.

### F4. Low: doubled text with empty lines is hardly watched

**Status: fixed.** The simulation counts these runs and fails above 1 %; the spec says it for lines that only the user changed too.

`test/support/outsideChangeOrder.test.ts:259` (the condition `!world.hadEmptyLines`), spec section 4 "Empty lines beside a conflict".

- The check for doubled text runs in only 15 % of the runs (1,535 of 10,000): those without a conflict and without empty lines. Markdown paragraphs are separated by empty lines, so the usual document is in the unchecked part.
- The 0.6 % of the spec is right for its start texts (634 of 100,000). With paragraphs separated by empty lines as start texts it is 2.2 % (2,199 of 100,000).
- The simulation changes far more at once than real life. One letter in one paragraph, and one to three outside changes in **other** paragraphs: 104 of 200,000 joins kept the paragraph twice. Example: `P0`, `P1`, `P2` with empty lines between; the user makes `P0x`; outside puts `N1` and `N2` in front and deletes `P1`. Result: `N1`, `P0x`, empty line, `N2`, empty line, `P0`, empty line, `P2`. The user's line sticks to `N1` without an empty line, so Markdown shows both as one paragraph.

Nothing is lost, and it needs a letter that is on its way at that moment. But the spec speaks of "a line changed on both sides", and here only the user changed it. And if a later change of the joining makes this ten times more frequent, no test says so.

**Proposed fix.** Let the simulation count these runs and fail above a limit (for example 1 % with today's start texts), and correct the wording in the spec. A better comparison (first pair the lines that occur once, as git's "patience" does) could be a backlog item.

### F5. Low: two parts of `confirm` are not tested

**Status: fixed.** `test/support/pageText.test.ts` is red for both changes.

`src/pageText.ts:47, 57`. Both changes were made on a copy; all 1,341 fast tests stayed green:

- `written` is ignored (known). Harmless for the text: the next outside change carries the same number. It only keeps memory longer.
- Confirmed edits are never removed. Then memory grows with every key, and each outside change after the first typed letter is posted back to the host, against "Outside changes are not posted back". The host sees an equal text and writes nothing, so the document stays right.

**Proposed fix.** A small unit test of `PageText`: type, `written`, outside change; expected: no new post.

### F6. Low: "within one second" is not checked for a file written by another program

**Status: moved to the backlog** (`.doc/plans-issues.md`).

`test/window/realVsCode.ts:230` waits up to 20 s for the new line (`STEP_LIMIT_MS`), and the probe waits up to 10 s for VS Code to read the file. The rule says one second. It was measured once by hand: 210 ms (`facts.md`). For a change inside VS Code the probe does check one second.

**Proposed fix.** Record the time in the window observation and check it with some reserve, or say in the feature file that this example does not check the time.

### F7. Low, not new: a space before the cursor disappears when a save trims

**Status: moved to the backlog** (`.doc/plans-issues.md`).

With automatic saving and `files.trimTrailingWhitespace`: type `word `, pause, the save trims the line, the outside change takes the space out of the view, type `next`. Result: `wordnext`. Seen in Chromium with the messages that the host would send. From reading, the version before did the same after a save. The spec's rule about spaces covers only edits that are not written yet.

**Proposed fix.** Backlog: keep spaces directly in front of the cursor.

### F8. Low: two checks that never matter

**Status: settled.** `holds` was removed and then put back with a comment and a test, because of F9; the check in `pageText.ts` stays. The sentence "can never matter" was not quite right for `holds`, see F9.

- `src/documentSync.ts:88`: `!this.queue.holds(view)` is asked only after the queue is empty, and a closed view posts nothing more. Without it all fast tests stay green. `EditQueue.holds` exists only for this.
- `src/pageText.ts:48`: `message.outside > this.outsideChanges`. With `>= 0` all fast tests are green, also the feature tests in Chromium. Messages arrive in order and the host counts up, so the only message it stops is a second `load` with the same counter; joining that one would change nothing. It is a cheap safeguard and part of the spec: keep it.

**Proposed fix.** Remove `holds`, or say in a comment that it is a safeguard.

### Judged, no finding

- `documentSync.ts` and `pageText.ts` were added in Phase 3 and are in the spec now. The split is good: it is the reason why the simulation runs the real code.
- The simulation's bookkeeping is a little generous: a letter of a deleted line, an undone letter and the letters of a closed view may be gone. Each of these is a real reason, and two thirds of the runs have no closed or reloaded view. It does not look at the cursor or at empty lines. To cover the second, 200,000 random joins with the changes of both sides in separate places, empty lines included, were compared with the exact result: no difference.

## 4. Test results

| Check | Result |
| --- | --- |
| `npm run lint` | No message |
| `npm --prefix test run typecheck` | No message |
| `npm run test:all` | 17 files, 1,641 tests passed, 96 s, known failures: 0 |

Throwaway scripts, outside the repository, with the real source:

| Script | Result |
| --- | --- |
| Random joins of three small texts, 400,000 | No fault: the changes give the joined text and are in order; without typing the result is the outside text; without an outside change it is the user's text; no new line of either side is lost; every cursor place is inside the text |
| Changes in separate places, 200,000 | Always the exact result |
| The simulation with 150,000 seeds | No failure |

Changes made on purpose, each on a copy of the repository with the fast tests (`npm test`):

| Change | Tests |
| --- | --- |
| Counter not checked | Red, 3 |
| One waiting text for all views | Red, 2 |
| An own write is nothing for the other view | Red, 2 |
| The counter ends with the view | Red, 2 |
| No post without a difference | Red, 2 |
| The old edit as the base | Red, 2 |
| No `isolateHistory`; outside changes in the undo history; cursor not placed after a conflict | Red, 1, 3 and 1 |
| `load` does not end the 50 ms; `load` does not wait for the queue; collected changes never sent | Red, 1, 2 and 3 |
| "Refused" although an outside change came; the answer decides instead of the own event; no check for an equal text | Red, 2, 1 and 1 |
| A closed view is forgotten at once | Red, 1 |
| The outside version replaces only the differing letters, not the whole line | Red, 1 |
| `written` ignored; confirmed edits kept; older counter accepted; `holds` not asked | **Green**, F5 and F8 |

## 5. Manual check

It ran: all three steps of the spec, OK (`manual-check.md`). Claude carried it out with Playwright in the test copy of VS Code, at the user's request. It showed that the text and the cursor were right and that no message appeared. No person has judged how it feels while reading and typing. This review did not repeat it. A fix of F1 changes code of the page, but none of the three steps contains a conflict.

## 6. Recommended follow-ups

1. F1: fix it, or change the promise in the spec. This needs a decision of the user.
2. F2: two index variables, small and safe.
3. F4 and F5: a limit in the simulation and one unit test.
4. F3 and F4: correct two sentences in the spec.
5. F6, F7, F8: backlog, or together with the others.

## 7. Not checked

- Changes to the test probe and to the window tests were read, not tested with changes made on purpose. The slow tests ran only on the unchanged code.
- "Joining letter by letter" of the sabotage list.
- That the VS Code listener is removed with the last view, a change of the line endings in the status bar, and undo from VS Code's menu: from reading only.
- Input with an on-screen or Asian keyboard, remote workspaces, other systems than Windows.
- The measured times of `facts.md` were not repeated in VS Code.

## 8. Diagrams (as built)

### Parts

```plantuml
@startuml
title Parts as built

package "Host" {
  [markdownEditor] --> [documentSync] : one for each document
  [documentSync] --> [editQueue] : one write after the other
  [documentSync] --> [pageSync] : one for each view
}
package "Page" {
  [editor.js] --> [pageText] : typed text, messages
  [pageText] --> [outsideChange] : joins three texts
  [outsideChange] --> [textChange] : differing lines
}
[pageSync] ..> [pageText] : load, documentChanged, written
[pageText] ..> [documentSync] : webviewChanged
[markdownEditor] --> [textChange] : smallest change

note bottom of [documentSync]
  Not in the first version of the spec,
  added in Phase 3
end note
note bottom of [pageText]
  Not in the first version of the spec.
  F3: keeps whole texts, not shared ones
end note
note bottom of [outsideChange]
  F2: slow when very many lines change
end note
@enduml
```

### Whose change is it?

```plantuml
@startuml
title The document has changed (not drawn in the spec)

start
if (A write runs, this is its first change,\nand the document has exactly the written text?) then (yes)
  :Own change of that view: written;
  :Outside change for every other view;
else (no)
  :Outside change for all views;
endif
:Raise the counter of each view for which it is outside;
if (A text went to its page less than 50 ms ago?) then (yes)
  :Send the newest text when the 50 ms are over;
else (no)
  :Send the text at once;
endif
stop
@enduml
```

### Undo after a conflict

```plantuml
@startuml
title Undo after a conflict: "10", the user makes "20", outside makes "12"

actor User
participant "Page" as page
participant "Host" as host

User -> page : replaces "1" by "2"
page -> host : "20"
host -> page : outside change "12"
page -> page : shows "12" and below it "20"
page -> host : both lines
User -> page : undo
page -> host : "12"
User -> page : undo again
page -> host : "112"
note over page : F1, deviation: the spec wants "12" here too
@enduml
```

Both diagrams of the spec (a letter and an outside change cross; the page receives an outside change) are built as drawn. The only deviation is F1, which the spec describes in words and does not draw.

## 9. Re-review after the follow-ups

2026-12-24. Scope: the uncommitted changes on `milestone-1b` and the code that calls them.

**Verdict: good.** All accepted findings are resolved, and no fix broke anything that was found. Three new findings, all low.

### Test results

| Check | Result |
| --- | --- |
| `npm run lint` | No message |
| `npm --prefix test run typecheck` | No message |
| `npm run test:all` | 18 files, 1,668 tests passed, 91 s, known failures: 0 |

Changes made on purpose, on a copy of the repository:

| Change | Tests |
| --- | --- |
| The undo history is not started again | Red, 2: the new examples with undo pressed twice (`112`, `tend`). With undo pressed once they are green without the fix too, as expected |
| The history is taken out and not put back | Red, 7 |
| `written` ignored | Red, 1 |
| Confirmed edits kept | Red, 2 |
| A confirmed edit does not become the document text | Red, 2 |
| `hunksOf` with `shift()` again | Red, 1 (7.7 s, the limit is 3 s) |
| Changed lines beside empty lines count as removed and new | Red; 701 runs with a doubled text, the limit is 100. The older check for doubled text sees this change too |

### What was checked

- **F1**, in Chromium with the built editor:
  - Undo three times, redo three times, undo again: right for a replaced letter, a replaced word, Backspace, a text without final newline, two joined lines and a table row.
  - Also right: letters typed after the conflict, a second conflict, an undone step before the conflict, edits that were already written, the bold and heading buttons and Ctrl+B after the conflict.
  - A backwards selection in the user's line and the focus stay. The editor allows only one cursor. No Ctrl key goes to VS Code when there is nothing to undo.
  - Nothing else in `src/editor/` reads the history. In a text of 355 KB a conflict takes as long as without the fix (about 27 ms).
  - 333 random texts with real key presses, 190 of them with a conflict: undo always ended at the joined text without the user's lines, redo brought them back.
  - The history does not start again when the user deleted the whole line and the outside change rewrote it, because no line of the user is added. Undo then brings the deleted line back as a line of its own (`cow`, `cat`), also with an older edit in that line. No letters are mixed.
- **F2**: old and new version compared on 2,328,000 small texts (266,016 with a conflict) and 25 texts of 1,500 to 4,500 lines: same text and same changes in all of them. The places of the cursor were compared in the texts below 200 characters: also the same.
- **F4**: five blocks of 10,000 seeds gave 79, 65, 61, 62 and 53. The "0.6 %" of the spec is right. With fixed seeds the number changes only when the code or the simulation changes, so 100 is a sensible limit for 10,000 runs. The 79 are 3.5 % of the 2,270 runs that have empty lines and no conflict.
- **F8**: right when a view closes while its write runs, when another view posts as the queue empties, and when the document gets a new view meanwhile. The exception is F9.
- **Documents**: the changed sentences in `spec.md`, `plans-issues.md` and `todo.md` say what the code does.

### F9. Low: a closed view can be forgotten while its text still waits

`src/documentSync.ts:46, 85-91`.

`close()` waits for the empty queue. If the queue is already empty, `forgetClosedViews` runs a moment later (as a microtask) and removes **every** closed view, also one whose text has begun to wait in that moment.

Input, with nothing in between: view A closes; view C posts `old1` and `old12`; C closes. Then `old1` is written, and an outside change makes the text `OUTSIDE`.

| Code | Result |
| --- | --- |
| Now | The document holds `old12`, the outside change is lost. `onEnd` was called while the first write ran, so the listener is gone too |
| With `holds` (commit bdc6cfb) | The document holds `OUTSIDE` |

With one microtask between the steps the result is right. VS Code reports closed views and messages one by one, so this was not seen in VS Code and probably cannot happen there. That is a judgement, it was not tested.

**Proposed fix.** Put `holds` back with a comment that names this case, or forget the views only when the queue is empty at that moment.

### F10. Low: the new error in the trial with two views says too much and too little

`test/window/realVsCode.ts:263`, `test/support/observed.ts:29`.

The error cannot hide a fault: the run stays red. But it blurs one:

- The error becomes `harnessError`, and then **every** example that reads the window run is red, also undo, bold and saving. Before, only the examples with two views were.
- What both views and the file held is not recorded. In the failure that was seen, exactly this was the useful part.
- The view is read one second after the key. A letter that arrived and was taken out again, which would be a fault of the product (`File.OutsideChangeKept`), gives the same message as a key that never arrived.

**Proposed fix.** Look for the key directly after typing and again after the second, and record both instead of throwing.

**The cause of the failure**, from reading, not proven. The old trial went on as soon as the second frame existed. VS Code gives a new view the focus, and its frame hands the focus to the page when the page has loaded (`webview/browser/pre/index.html:1182-1203` of VS Code 1.151.1). If the first view was clicked before that, the focus went back to the second one. That view takes no keys until its text has arrived (`src/editor/editor.js`, "Nothing can be typed until the document's text has arrived"), so `L` went nowhere, and the later `R` worked. This fits what was seen. No path was found in which the product takes `L` out of the first view: the page takes a first text only once, and `L` was in no other view either. The new waiting for the text of the second view closes this gap, because VS Code makes the page visible in the same step in which it hands over the focus.

### F11. Low: the limit of the simulation with few seeds

`test/support/outsideChangeOrder.test.ts:291`. The limit is `RUNS / 100`. With `GRASPMARK_ORDER_RUNS=300` the test is red without a fault (4 runs, limit 3). The normal run and runs with more seeds are not affected.

**Proposed fix.** Check the limit only from 10,000 runs on, or leave it.

### Not checked

- F9 in the real VS Code. The failure of the trial with two views was not repeated.
- Undo after a conflict in the real VS Code, and input with an on-screen or Asian keyboard during a conflict.
- The 200 MB of F3 were not measured again.
- The manual check was not repeated: none of its steps contains a conflict.
