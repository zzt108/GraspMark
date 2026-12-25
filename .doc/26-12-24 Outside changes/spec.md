# Outside changes (Milestone 1b)

## 1. Context & Goal

The formatted view learns about a change from outside only when some document is saved. Until then it shows the old text, and the next key puts that old text back into the document: the outside change is lost. Seen in VS Code on 2026-12-24 with a file that another program wrote, and with two formatted views of one document (`facts.md`, 1 and 4).

"Outside change" means every change of the document that this view did not make: a file that VS Code read again from disk, the plain-text editor, another formatted view of the same document, a formatter, VS Code's own undo.

Goal: an outside change appears in the view within one second, without moving a cursor in an unchanged line, and typing never takes it out again. If both changed the text of the same line at the same moment, both texts stay visible.

Not in this feature:

- **Unsaved changes and the file changes on disk.** VS Code does not touch the document then and refuses the save ("The content of the file is newer"). Joining the two automatically is Milestone 1d, after the backups of 1c (user, 2026-12-24). Until then it stays as today.
- A cursor in a line that the outside change replaces together with a different number of lines: it goes to the edge of the replaced part, as today (backlog).

## 2. Affected Files

Create:

- `src/outsideChange.ts`: joins three texts line by line; knows neither editor, view nor messages
- `src/documentSync.ts` (added in Phase 3): one for each document; its queue and its views, and the question "own or outside"
- `src/pageText.ts` (added in Phase 3): the page's side without CodeMirror, so that the simulation runs the real code
- `test/support/outsideChange.test.ts`
- `test/support/outsideChangeOrder.test.ts`: the random simulation, with the real queue, page sync and joining function

Modify:

- `src/markdownEditor.ts`: listens to `onDidChangeTextDocument` instead of `onDidSaveTextDocument`; keeps one `DocumentSync` for each document, which tells own writes from outside changes
- `src/pageSync.ts`: the counter of outside changes, sending at most every 50 ms
- `src/editQueue.ts`: one waiting text for each view, the result "out of date"
- `src/messages.ts`, `src/markdownEditorInitScript.js`: the messages of section 3
- `src/editor/editor.js`: gives `pageText.ts` what it needs of CodeMirror and keeps the place of the cursor
- `src/textChange.ts`: gives the runs of differing lines to `outsideChange.ts` too, there compared without their line ends
- `scripts/editorBuild.ts`: `src/outsideChange.ts` and `src/pageText.ts` count as sources of the editor
- `test/support/pageSync.test.ts` (now `documentSync.test.ts`), `test/support/editQueue.test.ts`, `test/support/textChange.test.ts`
- `test/browser/editorPage.ts`, `test/probe/hostCode.ts`, `test/probe/index.ts`, `test/probe/observations.ts`, `test/window/realVsCode.ts`, `test/window/observations.ts`. The probe gets one provider for both views of a document (today one for each page, `hostCode.ts:82`), its stand-in page sends the counter back, and it no longer waits for a text after a save (`hostCode.ts:169`, `:295`, `:355`)
- `test/features/File.feature`, `test/features/View.feature`, `test/features/Package.feature` and their steps; `test/records/known-failures.json`; `.doc/rules-overview.md` (generated)
- `CLAUDE.md` (layout and build notes: `src/outsideChange.ts`), `README.md` (what happens with changes from outside), `.doc/plans-issues.md`

No new package.

## 3. Architecture & Data Flow

### Principle

The host is the referee, the page joins. The host never writes a text that was made without knowing the newest outside change. The page moves the user's typing over the new text and posts again. VS Code itself refuses a write for an older version of the document (`facts.md`, 5), so nothing can slip in between.

### Messages

| Direction | Message | Meaning |
| --- | --- | --- |
| page → host | `initialized` | as today |
| page → host | `webviewChanged { text, edit, outside }` | the whole text, the number of the edit, and the newest outside change that the page knows |
| host → page | `load { text, edit, outside }` | the first text, only as the answer to `initialized` |
| host → page | `documentChanged { text, edit, outside }` | an outside change; `edit` is the last edit of this view that the text contains |
| host → page | `written { edit }` | the edit is in the document |

Until `load`, the page ignores everything else. So a page that is loaded again cannot get an older text first (accepted gap of Milestone 0b).

### Host

- **Own or outside.** The event does not name an author. While the queue writes, it knows the text it is writing and for which view. If the first event after the start of the write leaves exactly this text, the change is that view's own and the result is "written", whatever `applyEdit` returns. `edit` rises at once, before `applyEdit` returns, and the view gets `written`. For every other view of the document it is an outside change. Everything else, also every later event during the same write, is an outside change for all views. Events without a change in them are ignored (`facts.md`, 6).
- **Nothing to write.** A posted text that equals the document counts as written, without an event: `edit` rises and `written` is sent.
- **One listener for each document**, together with its queue. The question "own or outside" is answered once for each event.
- **Counter.** Each view has its own. It rises at the event. The text goes to the page at once; further ones within 50 ms are put together, and the newest text is sent. `load` contains everything that was collected and ends the 50 ms. The counter of a closed view goes on until its waiting text is written or out of date.
- **Check.** Directly before writing, the queue compares the counter in the posted text with that of the view. Older: "out of date".
- **Results of a write:** written, refused, out of date. Without an own event, `applyEdit` that gives `false` counts as out of date if an outside change came since the write began, else as refused. "Out of date" shows no message and does not raise `edit`; the page posts again because the outside change was sent to it. "Refused" stays as today.
- **Queue.** Still one for each document, one write after the other. One text waits for each view; a newer one of the same view replaces it.
- A save sends nothing any more. What a save changes, such as trimmed spaces, comes as an outside change.

### Page

- The page keeps one "document text": the last text of the document that it knows. `load` and `documentChanged` replace it by the received text, `written` by the text of that edit. It also keeps the text of each posted edit that is not confirmed (a whole copy for each; normally an edit is confirmed within milliseconds. Only while VS Code refuses every edit do they add up: 400 keys at 500 KB took about 200 MB).
- A `documentChanged` whose counter is not higher than the one the page knows is ignored.
- When `documentChanged` arrives:
  1. The edits up to `edit` are confirmed.
  2. The page takes over the new counter, before it changes the editor.
  3. `outsideChange.ts` joins three texts: the document text, the text in the editor and the new text.
  4. The editor gets the joined text, and the new text becomes the document text.
  5. If edits are not confirmed, the page posts the joined text once, as one new edit that replaces the older ones. Also when the outside change made no difference: the host has refused the earlier post as out of date.
- **Joining** works as in git. Both changed texts are compared with the document text, line by line, without line ends. What only one side changed is taken over. A new line does not touch the lines beside it. At the same place, new lines come before a changed line. The same line changed on both sides is a conflict, see below.
- Outside changes are not posted back and are not in the undo history, as today.
- **Cursor and selection** keep their line and column if their line is unchanged, also if new lines come exactly where the cursor is. CodeMirror's own rule is not enough: it leaves the cursor in front of the new lines.

### Conflict

It can happen while an edit is on its way, which takes a few milliseconds, or after a refused edit until the next successful one.

- The outside version of the lines stays. Directly below it comes the user's version, only of the lines that the user changed. This is an edit of the user: it is posted, and one undo takes it out. It is a step of its own in the undo history (`isolateHistory`). The outside version replaces the whole line, so that a later undo cannot take letters out of it. The undo history starts again at a conflict, so that no older step can put letters into it (added after the QA review): what the user did before the conflict can then no longer be undone in this view.
- A cursor or selection in the user's lines goes with them, to the same column, so that the next letter follows the user's own text.
- The outside change deleted the line: the user's version stays in its place.
- The user deleted the line and the outside change rewrote it: the outside version stays.
- One side only changed spaces at the end of the line: no conflict, the other side's text counts. Otherwise "trim on save" would double lines.
- Both made exactly the same change at a place: it is there once.
- Different new lines of both at the same place: both stay, the outside ones first. A line that both added can then be there twice.
- The user split or joined lines that the outside change rewrote: the outside lines stay, all changed lines of the user come below.

No question is asked. It would interrupt the typing, and nothing is lost.

## 4. Edge Cases & Risks

- **An outside change while an own write runs:** the text at the event is not the one being written, so it counts as outside; the own write is then refused by VS Code and counts as out of date.
- **An outside change that makes exactly the text being written:** counts as own. In the simulation of the spec review this artificial case still doubled a line in about 1.5 % of the runs. Accepted: a program would have to write letter by letter what the user types at that moment.
- **Order of the messages of VS Code:** "own" relies on the event coming before the answer of `applyEdit`. The first task of Phase 3 checks this in VS Code. If it does not hold, stop and report before anything else is built.
- **Continuous outside changes** (typing in the plain-text editor beside it): each round needs one message there and back. The page posts only when the user typed, so it cannot go in circles. Two views typed into at the same moment is not possible for one user.
- **View closed in the milliseconds in which its text is out of date:** the last letters are lost. Accepted; it needs an outside change at the same moment.
- **Page loaded again** while an outside change crosses its last edits: these letters are lost, as with a closed view.
- **Constant outside changes:** letters are written only when one round between page and host passes without an outside change. A program that writes more often than about every 50 ms holds them back until it stops. The page shows them, nothing is lost, but a save in between does not contain them.
- **Large outside change:** above 2,000 differing lines the comparison counts everything as one change. An edit on its way is then a conflict: the user's line comes below the replaced part. Only the user's lines are added, never the whole document.
- **Input with an on-screen or Asian keyboard (IME):** an outside change during a composition may end it. As today after a save; not tested.
- **Empty lines beside a changed line:** the comparison can take the user's line for a removed and a new one, as git does. Then both versions stay, a few lines apart, also when only the user changed the line and the outside change deleted or added paragraphs around it. In the random simulation this happens in about 0.6 % of the runs; it fails above 1 %.
- **Undo of VS Code's menu** works on the document and is now an outside change: the view shows it at once.
- **Line endings:** the page knows only `\n`; own writes are compared in the document's line endings.
- **Views in the background** get every change (`retainContextWhenHidden`).
- **Speed:** comparing two texts at each own write; the aim stays under 50 ms from a key to the document at 500 KB. Measure it again.
- **Listeners:** the 50 ms timer ends with the view, the listener of a document with its last view, once no text waits any more.
- **Privacy:** no text in logs.
- **Evidence so far:** the review ran the protocol in about 338,000 random runs without a failure (`spec-review.md`). That was a model, not the code.

## 5. Verification Strategy — Rules & Examples

Example Mapping, approved by the user on 2026-12-24. "s" means `@slow`, it needs VS Code.

| Rule ID | State | Examples (input → expected) | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `View.OutsideChangeShown`: A change made to the document outside the formatted view appears in the formatted view within one second. | Changed: "within one second" added, no `@defect` any more | a line added without saving → shown (s); another program writes the file, no unsaved changes → shown (s); two views, a letter typed in the first → shown in the second (s); a change above the cursor → the cursor stays at its letter; `a`, `^b`, outside adds `new` above `b`, `x` typed → `a`, `new`, `xb`; `a`, empty line, cursor in the empty last line, outside adds `new` there, `x` typed → `new`, then `x` on its own line; another document is saved → the page receives nothing (s); `ab` selected, a line added above it, `x` typed → `x` replaces `ab` | none | View |
| `File.OutsideChangeKept`: Typing in the formatted view never takes an outside change out of the document. | New | another program adds a line, then "x" is typed → both in the document, LF and CRLF (s); "L" typed in the first of two views, then "R" in the second → both (s); "x" typed, and before it is written an outside change in another line → both; the same with three letters typed quickly; two outside changes in a row before it is written → all three once; a line added outside and removed again before it is written → `x` is in the document; a view closed while its text waits, then an outside change → the outside change stays; an edit made without knowing the outside change → not written, no error message; all views closed, the document opened again, a line added outside → the new view shows it (s) | none | File |
| `File.ConflictShowsBoth`: If the user and an outside change change the text of the same line at the same moment, the document holds both texts, the outside one first. A deleted line and spaces at the end of a line are not a text of their own. | New | line `cat`: user `cats`, outside `cow` → `cow`, `cats`; `10`: user `20`, outside `12` → `12`, `20`; `cat`: user types `s`, outside `cow`, user types `!` → `cow`, `cats!`; outside deletes the line, user types in it → the user's line; user deletes the line, outside changes it → the outside line; both `cats` → `cats` once; `a··`: outside trims it to `a`, user types `b` at its end → one line, `a··b`; last line `beta` without line end: outside adds a line below, user types `x` → `betax` and the new line, no conflict; one undo after a conflict → only the outside version, and so after a second one; two conflicts at once → one undo takes out both lines of the user; letters typed after a conflict → the first undo takes out only them | none | File |
| `File.EditReachesFile` | Changed examples (user, 2026-12-24) | "A text from before the last edit does not replace the view" and "Typing goes on after …": the text of edit 1 arrives without a change from outside → the view keeps `alphaxy`; "A text sent after a save …": an outside change carries the number of the last edit in it (s); "A view that is loaded again during a change …": with an outside change meanwhile → only the newest text (s) | none | File |
| `Package.EditorUpToDate` | New example | `src/outsideChange.ts` changed → built | none | Package |
| `File.NewerTextKept` | New examples | a page that is loaded again gets an outside change before its first text → ignored, then it shows the newest text | none | File |
| `File.RefusedEditReported` | New example | answer "out of date" → 0 messages | none | File |

Unit tests: `outsideChange.ts` (every row of `File.ConflictShowsBoth`, changes above, below and on both sides of the typing, split and joined lines, more than 2,000 lines), `PageSync` (counter, 50 ms, own and outside, nothing to write), `EditQueue` (one waiting text for each view, three results).

The random simulation of the spec review becomes a test: two pages, host and document, messages with their own delays, typing, undo, refused edits, loading again, closing, CRLF. It runs the real queue, page sync and joining function with a fixed list of random seeds, in at most about 5 seconds. At rest, page and document are equal, and nothing is lost or doubled, apart from the limits of section 4.

The issue "The cursor can jump to the start after a save": repeat it 20 times in VS Code with a throwaway script (empty document, `b`, save, `c`). If it no longer happens, close it; if it does, it is a finding of this feature.

Sabotage checks, each must turn a rule red: not checking the counter; one waiting text for all views; treating an own write as an outside change of another view as nothing; joining letter by letter instead of line by line; the counter ends with the view; no post when the outside change made no difference; comparing with the text of the old edit instead of the document text.

After this feature there is no known failure left in `test/records/known-failures.json`.

### Guided manual check

What the tests cannot show: how it feels when Claude Code writes while the user reads and types. In the test copy of VS Code, with a generated file.

1. The formatted view is open; a script changes a paragraph and adds one → both appear, nothing jumps.
2. The same while the user types in another paragraph with automatic saving on → no letter is lost.
3. The formatted view and the plain-text editor side by side, typing in each → the other follows.

## 6. Diagrams

### An outside change crosses a letter

```plantuml
@startuml
title A letter and an outside change cross each other

actor User
participant "Page" as page
participant "Host" as host
participant "VS Code document" as doc
actor "Claude, another view,\nplain-text editor" as other

User -> page : types "x"
other -> doc : changes a paragraph
doc -> host : changed, not by this view
host -> page : new text, outside change 1
page -> host : text with "x", knows outside change 0
host -> host : out of date: not written
page -> page : joins "x" and the new text
page -> host : joined text, knows outside change 1
host -> doc : writes it
doc -> host : changed, this is my own text
host -> page : written
@enduml
```

### How the page joins

```plantuml
@startuml
title The page receives an outside change

start
:Compare the document text with the editor
and with the new text, line by line;
if (Same line changed on both sides?) then (yes)
  :Keep the outside line and put the user's line below it;
  :Move the cursor into the user's line;
else (no)
  :Take over the changes of both, the cursor stays in its line;
endif
if (Typing that is not in the document yet?) then (yes)
  :Post the joined text;
else (no)
endif
stop
@enduml
```
