# Spec review: Outside changes (Milestone 1b)

Reviewed on 2026-12-24, before any code. Focus: the protocol between page and host under every order of events, and the conflict rules.

## Summary and verdict

**Needs changes** before Phase 2. The principle is right: the host is the referee, the page joins. With the additions of findings 1, 5, 6, 8 and 9, a simulation of two pages, host and document came to rest with equal texts in about 338,000 random runs. No letter and no outside change was lost, doubled or put into the wrong line. Without them the same simulation fails.

Two more problems are outside the protocol: the described way to join (`ChangeSet.map`) cannot fulfil two of the approved examples, and the cursor can end up in the text of the other writer, so the next letters go there. Joining three texts line by line is simpler and solves the first one.

| No. | Severity | Finding |
| --- | --- | --- |
| 1 | High | After a join, "the confirmed text of `edit`" is the wrong text to compare with; taken literally, outside lines are doubled |
| 2 | High | `ChangeSet.map` puts letters into the wrong line when both changes touch the same position; joining three texts is simpler and right |
| 3 | High | After a conflict the cursor stays in the outside line, so the user's next letters go into the other version |
| 4 | High | A cursor at the start of an unchanged line, or in the empty last line, ends up in front of the outside text |
| 5 | High | The counter ends with the view, but its waiting text is still written: it takes an outside change out |
| 6 | Medium | An outside change without a visible difference must still be answered, or the last letters never reach the document |
| 7 | Medium | Approved examples of `File.EditReachesFile` contradict the new protocol, and section 5 does not name them |
| 8 | Medium | "Own" and "written" are not defined for a write without an event, for `false` after the own event, and for a second event |
| 9 | Medium | A collected text that is sent after `load` can double a letter |
| 10 | Medium | "One undo takes it out" needs two things that the spec does not say |
| 11 | Low | Gaps in the conflict rules, and a rule text that two of its examples contradict |
| 12 | Low | Two accepted limits are not written down |
| 13 | Low | Details missing in section 2 |

"Ran" means seen in a throwaway script or in Chromium. "Read" means from the code or the spec only.

Checked by the main session on 2026-12-24: every finding of medium severity or higher holds, none was dropped. The simulation was run again: no failure with the additions, and the same kinds of failure for findings 1, 5, 6, 8 and 9 without them. The CodeMirror runs behind findings 2, 3, 4 and 10 gave the same results. Finding 7 was compared with the feature file and the probe. The Chromium runs were not repeated. The order "event before the answer of `applyEdit`" (finding 8) is still an assumption: check it in VS Code as the first task of Phase 3.

The user accepted all 13 findings on 2026-12-24, with the new wording of `File.ConflictShowsBoth` and the changed examples of `File.EditReachesFile`. They are in `spec.md`.

## Findings

### 1. High: which text a new outside text is compared with

Spec lines 67-69: the page keeps the text of each edit, and compares "the confirmed text of `edit`" with the new one. That is right for the first outside change only.

1. The document and the page hold `a`. The user types line `U` (edit 1, not written yet).
2. Outside adds line `O1`: `documentChanged { a O1, edit 0, outside 1 }`. The page joins and posts edit 2.
3. Before edit 2 is written, outside adds `O2`: `documentChanged { a O1 O2, edit 0, outside 2 }`.
4. The confirmed text of edit 0 is still `a`. So `O1` counts as new again, and also as a change of the user. It can be there twice.

Ran: with this literal reading 1,514 of 29,673 random runs doubled a text without any conflict. With the change below: none.

```diff
-- When `documentChanged` arrives, `outsideChange.js` gets the confirmed text of `edit`, the user's later changes and the new text.
+- The page keeps one "document text": the last text of the document that it knows. `load` and `documentChanged` replace it by the received text, `written` by the text of that edit.
+- When `documentChanged` arrives, the edits up to `edit` are confirmed first. Then the document text, the text in the editor and the new text are joined. The new text becomes the document text, and all older posted edits are replaced by the one joined edit.
```

### 2. High: `ChangeSet.map` cannot fulfil the examples; three texts can

Spec line 70. If both changes insert at the same position, `map` takes one fixed answer to "who comes first". Three cases need different answers. Ran with the installed `@codemirror/state`:

| Text | User | Outside | Wanted | outside first | user first |
| --- | --- | --- | --- | --- | --- |
| `beta`, no line end | `x` at the end | new line below | `betax`, `new` | `beta`, **`newx`** | right |
| `a`, `b` | `x` before `b` | new line above `b` | `a`, `new`, `xb` | right | `a`, **`xnew`**, `b` |
| `a`, `b` | line `mine` | line `out`, same place | `a`, `out`, `mine`, `b` | right | wrong order |

The first row is an approved example of `File.ConflictShowsBoth`. The third is a rule of section 3.

Simpler: a pure function gets three texts (document text, editor, new text), splits them into lines without line ends, and returns the joined text. `smallestChanges` then brings the editor there, as today (`src/editor/editor.js:72`). This needs no stored changes and no CodeMirror, handles typing that was undone again correctly (the net difference is empty, so there is no false conflict), and the author can explain it as "what git does". The simulation used it, and all three rows came out right.

```diff
-- `src/editor/outsideChange.js`: joins an outside change with the edits that are not in the document yet
+- `src/outsideChange.ts`: joins three texts line by line; knows neither editor, view nor messages
```

```diff
-- The editor keeps, for each posted edit that is not confirmed, the text (...) and the change that led to it.
+- The editor keeps, for each posted edit that is not confirmed, its text (...).
-  2. No line in common with the user's later changes: the outside change is moved over them (`ChangeSet.map`) and applied.
+  2. No line in common with what the user changed: the joined text has both. A new line does not touch the lines beside it. At the same place, new lines come before a changed line.
```

### 3. High: the cursor after a conflict

The spec does not say where the cursor goes. Ran (CodeMirror state, text `the `, user types `cats`, outside `the cow`):

- After the join: `the cow|` and below it `the cats`. The cursor is in the outside line.
- The next key `!` gives `the cow!` and `the cats`. The user is in the middle of a word, so this happens at once.

```diff
 - The outside version of the lines stays. Directly below it comes the user's version, only of the lines that the user changed. This is an edit of the user: it is posted, and one undo takes it out.
+- A cursor or selection in the user's lines goes with them, to the same column, so that the next letter follows the user's own text.
```

New example for `File.ConflictShowsBoth`: line `cat`: user types `s`, outside `cow`, then the user types `!` → `cow`, `cats!`.

### 4. High: the cursor in an unchanged line

The goal (spec line 9) promises that a cursor in an unchanged line does not move. Ran in Chromium with today's page and `receive`, which the spec keeps ("applied as today", line 72):

| Before (`^` is the cursor) | Outside adds `new` | Then `x` is typed |
| --- | --- | --- |
| `a`, `^b` | above `b` | `a`, **`xnew`**, `b` |
| `a`, empty line, `^` in the empty last line | at the end | `a`, empty line, **`xnew`** |

The second row is an everyday case: the user waits at the end of the file while Claude adds a paragraph there. Today it needs a save; with this feature it happens with every change. It is not the known limit (a replaced line with another number of lines): nothing is replaced here. The approved example "a change above the cursor → the cursor stays at its letter" does not find it if the cursor is inside a line (control run: right).

```diff
 - Outside changes are applied as today: not posted back, not in the undo history.
+- Cursor and selection keep their line and column if their line is unchanged. CodeMirror's own rule is not enough: new lines at the position of the cursor would come behind it.
```

New examples for `View.OutsideChangeShown`: the two rows above, with `new`, `xb` and `new`, `x` as the result.

### 5. High: a closed view can still take an outside change out

Spec line 99: the listener ends with the view. Its waiting text stays in the queue, which belongs to the document (`src/markdownEditor.ts:41`).

1. View A posts edits 1 and 2. Edit 1 is being written, edit 2 waits with `outside 0`.
2. A is closed. Its listener ends, its counter stays 0.
3. Another view or a program changes the document. Nobody counts it for A.
4. Edit 2: counter 0 equals 0, so it is written. The host compares with the document of this moment (`markdownEditor.ts:133`), so the outside change is taken out.

This is worse than the accepted risk: that one loses the user's last letters, this one an outside change, against `File.OutsideChangeKept`. Ran: 1,240 of 40,000 runs lost text; none if the counter lives on.

```diff
-- **Listeners:** the listener and the 50 ms timer end with the view.
+- **Listeners:** the 50 ms timer ends with the view. The counter of a closed view goes on until its waiting text is written or out of date. So one listener for each document belongs to the queue, not to the view.
```

One listener for each document also fits "own or outside": the question is answered once for each event, not once for each view.

### 6. Medium: an outside change without a visible difference

If outside adds and removes a line within the 50 ms, the page gets a text equal to the one it knows, with a higher counter. Today's `receive` returns early when nothing differs (`src/editor/editor.js:73`). If this stays, the user's letter was rejected as out of date and is not posted again until the next key. Ran: in 677 of 40,000 runs the page kept a letter that the document never got.

```diff
-If the user has later changes, the joined text is posted with the new counter.
+The page always takes over the new counter. If it has edits that are not confirmed, it posts its text again, also when the outside change made no difference.
```

New example for `File.OutsideChangeKept`: `x` typed, and before it is written a line is added outside and removed again → `x` is in the document.

### 7. Medium: approved examples that the new protocol breaks

Section 5 lists only new examples. These existing ones cannot stay as they are (`test/features/File.feature`, rule `File.EditReachesFile`):

- "A text from before the last edit does not replace the view" and "Typing goes on after a text from before the last edit": `xy` is typed, then the text `alpha` of edit 1 arrives. Expected `alphaxy`. The new protocol reads it as "outside took the `x` out while the `y` was on its way". That is a conflict: `alpha`, `alphaxy`. Ran with the joining function. Today's page gives `alphaxy` (ran in Chromium).
- "A text sent after a save carries the number of the last edit in it" (`@slow`, 3 rows): a save sends nothing any more. The step wants exactly one text (`File.steps.ts:353`).
- "A view that is loaded again during a change gets only the new text" (`@slow`): saving another document triggers nothing any more, so the example would pass without testing anything.

The probe waits for a text after a save in three places: `hostCode.ts:169`, `:295` and `:355`. The page stand-in (`editorPage.ts:204-215`, `hostCode.ts:71-94`) must send `load` first and give the counter back.

Proposed row for section 5; the user decides, because the examples were approved:

```diff
+| `File.EditReachesFile` | Changed examples | the text of edit 1 arrives without a change from outside → the view keeps `alphaxy`; an outside change carries the number of the last edit in it (s); loaded again during a change, with an outside change meanwhile → only the newest text (s) | none | File |
```

### 8. Medium: "own" and "written" have gaps

Spec lines 58 and 61.

- **No event at all.** If the posted text equals the document, nothing is written (`markdownEditor.ts:134`), so no event comes. The user types a letter and undoes it while another edit runs: this is common. `edit` must rise and `written` must be sent here too. Today `pageEdited` does it (read).
- **`false` after the own event.** Outside makes exactly the text being written. The event counts as own, then VS Code refuses the write, and no outside change was counted. By line 61 this is "refused": the user sees the error message although the text is in the document. Ran: happens. Very rare.
- **A second event during the same write.** "The document has exactly this text" can be true again after an outside change and its removal. The page would then only get `written` and go on showing the outside text (read).

```diff
-If the document has exactly this text at the event, the change is that view's own
+If the first event after the start of the write leaves exactly this text, the change is that view's own, and the result is "written", whatever `applyEdit` returns. Every later event is an outside change. A text that equals the document counts as written without an event.
```

### 9. Medium: a collected text after `load`

1. An outside change is collected: the counter is 3, the text waits for the 50 ms.
2. The page is loaded again and gets `load { outside 3 }`. The user types edit 1 with `outside 3`. This is up to date, and the host writes it.
3. The 50 ms end. `documentChanged { edit 0, outside 3 }` was sent before the write was seen. The page gives up edit 1 for a joined edit 2.
4. `written { edit 1 }` arrives, but the page no longer knows edit 1. The next outside text contains the letter, and the page adds its own again.

Ran: 2 of 40,000 runs doubled a line. None with either line below.

```diff
+- `load` contains everything that was collected, so it ends the 50 ms.
+- The page ignores a `documentChanged` whose counter is not higher than the one it knows.
```

### 10. Medium: undo after a conflict

Ran with CodeMirror's history:

- If the cursor goes along (finding 3), letters typed within half a second join the inserted line in one undo step: one undo takes out `the cats` and the `XY` typed after it. With `isolateHistory` the steps stay apart.
- If the outside line is put in as the smallest change (`cats` → `cow` replaces only `ats`), a second undo gives `the ow`: it takes a letter out of the outside version. If the whole line is replaced, the second undo changes nothing.

```diff
 This is an edit of the user: it is posted, and one undo takes it out.
+It is a step of its own in the undo history (`isolateHistory`). The outside version replaces the whole line, so that a later undo cannot take letters out of it.
```

New example: after the conflict, undo pressed twice → still only the outside version.

### 11. Low: gaps in the conflict rules

- **The user deletes the line, outside changes it.** Not named. By the rules the outside line stays and nothing comes below: the deletion is taken back without a word. Recommended, because nothing is lost, but it should be an example.
- **Both add the same new line.** "Both made the same change: it is there once" and "New lines of both at the same place: both stay" contradict each other. Recommended: once if the whole changed part is equal, else both. Then outside `cats`, `new` and user `cats` gives `cats`, `new`, `cats` (ran). Acceptable, but it should be said.
- **The user only adds a space at the end, outside changes the line:** `cow`, `cat·`. The exception for spaces works in one direction only. Recommended: the same in both directions.
- **The user splits or joins lines that outside changes:** the outside lines stay, all changed lines of the user come below (`abcX`, `ab`, `cd`; ran). Worth a unit test.
- **"Only within the few milliseconds"** (spec line 77) is not true after a refused edit. That edit stays unconfirmed until the next write, so a later outside change can conflict with it.

The rule text says "the document holds both versions", but the examples "outside deletes the line" and `a··` end with one line. Proposal, the wording stays the user's:

```diff
-`File.ConflictShowsBoth`: If the user and an outside change change the same line at the same moment, the document holds both versions, the outside one first.
+`File.ConflictShowsBoth`: If the user and an outside change change the text of the same line at the same moment, the document holds both texts, the outside one first. A deleted line and spaces at the end of a line are not a text of their own.
```

### 12. Low: limits that are not written down

- **Loading again:** if an outside change crosses the last edits of a page that is loaded again, they are out of date and nobody posts them again. The same loss as for a closed view, which section 4 accepts.
- **Constant outside changes:** the user's letters are written only when one round between page and host passes without an outside change. A program that writes more often than about every 50 ms holds them back until it stops. The page shows them, nothing is lost, but a save in between does not contain them.

### 13. Low: section 2

- `src/textChange.ts:99-100` splits with the line ends kept. Then `beta` and `beta\n` differ, and the approved example `beta` is a conflict. The runs for the join need lines without line ends.
- `test/probe/hostCode.ts:82` makes a new provider for each page, and each provider has its own queues. Two views of one document need one provider there, or the test proves nothing.
- The page must take over the new counter before it changes the editor: the listener posts during the change (`editor.js:53-56`). With a conflict it posts by itself, so the join must not post a second time.
- Suggested unit test: the random simulation. `PageSync`, `EditQueue` and the joining function run without VS Code, and it found findings 5, 6 and 9 within seconds. Sabotage checks to add: the counter ends with the view; no post without a difference; the text of the old edit as the base.

## Orders of events that were walked through

All with the additions above. "Sim" means part of the random simulation.

| Order of events | Result |
| --- | --- |
| A letter and an outside change cross each other | right (sim) |
| Several unconfirmed edits, one of them written before the outside change | right (sim); needs finding 1 for the next change |
| `written` and `documentChanged` in either order | right (sim): messages keep their order, and an own write cannot succeed after an uncounted outside change |
| Two views with waiting texts | right (sim): each round writes one of them, the other joins |
| An outside change during `applyEdit` | right (sim): VS Code refuses, "out of date" |
| A refused edit, then an outside change | right (sim): the refused letters are posted again |
| The counter has risen, the text is still collected | right (sim); needs finding 9 when the page is loaded again |
| Loaded again with edits under way | right (sim), apart from finding 12 |
| Undo while an edit is unconfirmed | right on the level of the text (sim), if the net difference counts |
| CRLF | right (sim) |

## What was run

- A simulation in pure Node: two pages, host, queue, 50 ms timers, VS Code's document with versions, every channel with its own delay. Rules added one by one, all together, and each fault on its own. The 338,000 runs do not contain one artificial case: outside writes exactly the text of a running edit. With it, about 1.5 % of the runs still reported a doubled line. In the one run that was traced, both had added the same line (finding 11). Together with "outside takes its change back" it also reported lost letters; probably the simulation's own bookkeeping, as outside had then removed the letter itself. These were not traced.
- CodeMirror's `ChangeSet.map`, history and cursor in Node; today's page in Chromium for findings 4 and 7.
- `npm test`: 1,148 passed, 264 skipped, no known failure, about 38 seconds.

## What was not checked

- VS Code itself: that it refuses an out-of-date write, and that events come before the answer of `applyEdit`, is taken from `facts.md` (5) and from knowledge of VS Code.
- The simulation is a model of the spec, not the later code. It leaves out the exception for trimmed spaces, more than 2,000 lines, redo and the real history.
- Speed at 500 KB, IME, and what VS Code reports when the user changes the line endings of a document.
- The joining with the file on disk (Milestone 1d).
