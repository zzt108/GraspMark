# Spec review: the page "Work"

Reviewed on 2027-01-01: [spec.md](spec.md) against the request, the recorded decisions, [brief.md](brief.md) and the code on `feature/workflow-panel` (no source change yet).

## Summary and verdict

**Needs changes before Phase 2.** The design holds: the three sources, a page in memory, one writer for the records. But the spec has three faults that the user would see on the page:

- Answers that the user has just sent can disappear from the page (F1).
- A question that waits can stand under "Claude's turn" (F2).
- Escaped names show their backslashes (F3).

The other findings are decisions that Phase 2 or 3 would have to invent. Five changes touch a rule or its examples (F1, F2, F5, F6, F7). Option A of F3 needs a new rule or example for all documents. They are proposals, because the wording belongs to the user.

| Severity | Findings |
| --- | --- |
| high | F1, F2, F3 |
| medium | F4, F5, F6, F7, F8, F9 |
| low | F10, F11, F12, F13, F14, F15, F16 |

## Findings

### F1 (high, fixed): Answers that the user has just sent can vanish from the page

**What is wrong.** Sending the answers is not an activity. "Last activity" counts the last change of the memory, of the record and of the file with the tasks. "Send" changes only the question file.

**Proof.** Only tools of the bridge change `changed` in a memory (`src/bridge/memory.ts:61`). The command `wait` writes only its own small file (`src/bridge/wait.ts:33-36`). `lookAt` gives `answered` as soon as the sent text is in the file (`src/bridge/dialogue.ts:106`).

Order of events:

1. Claude hands over a round. The session ends.
2. After 31 days the user answers and presses Send. Until then the work stood under "Waiting for you".
3. The look is now `answered`, so the work belongs to "Claude's turn". Its last activity is 31 days old, so the page does not show it at all. After 8 days instead of 31, it goes directly to "No progress".

**What the user notices.** The work disappears at the moment of Send, although nobody has read the answers. This is the case in which the user most needs the page, because no session runs.

**Recommended change.** The time of the question file counts as an activity too, if the look is `answered`. Do not count it in general: the user can save the file at any time. Add an example to `Work.NoProgressShown`.

Note of the main session: the finding holds, but the repair needs one more sentence. While VS Code saves, Graspmark sets the time of the file to 1990-01-01 and puts the real time back afterwards (`src/fileOnDisk.ts:24`, `:86-107`). A look in this moment would find an activity of 1990, so the work would leave the page for 3 seconds. The time 1990-01-01 does not count: the time of the last look stays. The same holds for the file with the tasks.

### F2 (high, fixed): The table "Which section" gives two answers for some states, and none for others

**What is wrong.** The rows mix the result of `lookAt` with the first line of the file, and the table has no order. Some states match two rows, some match none.

**Proof.** I ran the real `lookAt` (`src/bridge/dialogue.ts:100`) in the scratchpad, with texts that the real functions had made:

| Situation | `state` | `lookAt` | First line | Rows of the table |
| --- | --- | --- | --- | --- |
| "elsewhere", then the user corrects an answer and sends | `read` | `answered` | `⏳` elsewhere | two: "Waiting for you" and "Claude's turn" |
| The bridge fails, and Claude writes the next round with the scripts | `read` | `written` | `⏳` waiting | two: "Waiting for you" and "Claude's turn" |
| The user changes the beginning of the heading in a waiting round | `waiting` | `written` | `⏳` waiting | "Claude's turn", which is wrong |
| A program empties the file for a moment while it saves | `waiting` | `due` | none | none |
| Sent, then the box emptied before Claude reads | `waiting` | `waiting` | `⏳` paused | "Waiting for you", but with the round and not with "Paused" |

- Row 1: the pause leaves the line of "elsewhere" in place, because `lineOfClaude` knows only lines with `✅` (`src/stateLine.ts:53-56`, `:77-81`).
- Row 2: source 2 does not help, because it takes only files without a running memory. The instructions allow the scripts when the tools fail (`src/bridge/instructions.ts:9`).
- Row 4: `place` knows this problem and reads an empty file again after one second (`src/bridge/questionFile.ts:10-26`).
- Row 5 contradicts the example "box emptied after Send → there, 'Paused'".

**What the user notices.** A question that waits is not counted in the status bar, and is gone after 30 days. This breaks `Work.WaitingShown`. Or a work flickers while a program saves.

**Recommended change.** Put the rows in a fixed order, in which the first match counts. An empty done box below a line with `⏳` always means that the user has the turn. The new table is below.

### F3 (high, fixed): The formatted view shows the backslashes of escaped texts

**What is wrong.** The spec escapes the names, headings and titles, and the rule `Work.TextShownAsWritten` promises them "letter by letter". The formatted view does not hide the backslash of an escape.

**Proof.** The parser gives a node `Escape` for `\[`. The list of drawn elements has no entry for it (`src/editor/preview.js:318-345`), and no file in `src/editor/` names this node. So the name `[free](http://example.com)` appears as `\[free\]\(http://example.com\)`.

There is a second trap. Escaped brackets do not stop a bare address. For `\[free\]\(http://example.com\)` the parser still gives a node `URL`, and the page makes a link of it (`src/editor/preview.js:182`, `:324`). The same holds for `www.example.com` and `me@example.com`. With `http\://`, `www\.` and `me\@` no link comes.

**What the user notices.** Backslashes in ordinary titles. A title such as ``5. `progress` in the bridge`` shows two of them. Such titles are usual in a file with tasks.

**Recommended change.** There is a real choice:

| Option | Price |
| --- | --- |
| **A. The formatted view hides the backslash of an escape, as other Markdown viewers do. At the cursor it shows it.** | One small function in `src/editor/preview.js`. It changes the view of every document, so it needs a rule or an example of its own, for example under `View.MarksAtCursor`. |
| B. Foreign texts stand in backticks. | No change for other documents. All names of works look like code, also in headings. |
| C. Only signs that would be Markdown are escaped, and their backslash stays visible. | No change in the view. The rule cannot say "letter by letter" any more. |

I recommend A. In each option the writer of the page also has to break bare addresses. `src/editor/preview.js` is missing in section 2.

### F4 (medium, fixed): The spec does not say which record belongs to a work

**What is wrong.** Three programs look for the record: `progress`, `finish` and the page. The spec describes only the page, and in another order than `place`.

- `place` compares the pull request first and then the name (`src/bridge/place.ts:168-170`). The spec compares the name first, and calls this "the comparison of `place`".
- The spec does not name the file of a record. `finish` knows only the question file and the name of its memory, and the project stands there only as a hash (`src/bridge/memory.ts:77`, `src/bridge/finish.ts:60-62`).
- It does not say what `progress` does with a new name and a known pull request: one record or two.
- It does not say which value counts if the memory and the record differ. `place` can change the pull request of a memory (`src/bridge/place.ts:182-185`), and the record keeps the old one.

**Example.** Claude calls `progress` with "Guided tests" and PR 25, and in a new session with "Test steps" and PR 25. With one record for each name, both match the same memory. The page shows one of two stages, or two entries. `finish` can delete one record and leave the other for 30 days.

**Recommended change.** One way to find a record, used by all three, in the order of `place`. The name of the file is `<hash of the project>-<hash of the name>`, made with the same `hashOf` and with the name in small letters and without spaces at its ends. If the memory and the record differ in the pull request, the later change counts.

Note of the main session: the finding holds, but one point of the repair is open. A record that is found through its pull request keeps the name that it got first. Otherwise its name would not fit the name of its file any more, and a later work with the old name would write over it.

### F5 (medium, fixed): A finished work can stay under "Claude's turn" for 30 days

**What is wrong.** The page trusts that each finished work has lost its record. In four cases it has not:

1. **An old session finishes the work.** Its bridge does not know the records, so it deletes none. That old sessions do not learn `progress` is accepted. This consequence is not named.
2. **The deletion fails,** for example because another program holds the file. `finish` has already saved the state `finished`. A second call is refused with "The work of this file is finished already." (`src/bridge/finish.ts:55`), so nobody deletes the record any more.
3. **`progress` runs at the same time as `finish`.** It has read the record before the deletion, and writes it back. Claude can call tools in parallel. Section 4 speaks only of a missing file.
4. **The user has deleted the question file.** Then `finish` is refused with "there is nothing to finish" (`src/bridge/finish.ts:64`), and no text tells Claude to call `progress` with `done`.

**What the user notices.** A work that is done stands on the page, first as running and then as stopped. The brief promises that it goes away at once.

**Recommended change.** Three small ones:

- `finish` deletes the record after it has written the closing page and before it saves the state `finished`. Then a second call can repeat the deletion, because `finish` already accepts a closing page that is there (`src/bridge/finish.ts:66-67`).
- The page ignores a record that is not newer than a finished memory of the same work. For this it looks at all memories of the project, not only at the last one of each file. This covers case 1.
- One bridge carries out `progress` and `finish` one after the other. The refusal in case 4 names `progress` with `done`.

### F6 (medium, fixed): After `done`, the page can still show the work

**What is wrong.** `Bridge.ProgressKept` says: if the work has ended, "the page does not show the work any more. Only a question that still waits stays". The table says something else: a memory with the look `due`, `written` or `answered` is under "Claude's turn", with or without a record.

**Order of events.** `place`, `hand_over`, `take`, and then `progress` with `done`. The record is gone. The memory still has the state `read`, so the page says "Claude has read your answers." for up to 30 days.

**Recommended change.** Two options:

| Option | Price |
| --- | --- |
| **A. `progress` refuses `done` while the work has a question file whose answers were read, and names `finish`.** | `progress` has to look at the memories of the project. Each work then ends in one way, and the question file gets its closing page. |
| B. The record stays and holds the time of its end. The page hides memories that are older. | The rule says "deletes", so its text changes. The question file keeps the line "Claude works on them". |

I recommend A. A waiting question still does not stop `done`, as the example says.

Note of the main session: the finding holds, but the text of option A and the repair of F5 block each other. If the user has deleted the question file after the answers were read, `finish` refuses and names `done`, and `done` refuses and names `finish`. So `done` is refused only while the question file alone would keep the work under "Claude's turn", which means the rows 4, 6 and 7 of the new table in F2. With a deleted file the look is `over`, and `done` works.

### F7 (medium, fixed): The text in the status bar does not appear after the first use of the bridge

**What is wrong.** The look "runs while the status bar shows the text or the page is open". Without the two folders there is no text. So on a new computer no look runs, and nobody notices that the folders appear.

**Order of events.** VS Code starts without `~/.graspmark/rounds`. Claude calls `place` for the first time, which creates the folder (`src/bridge/memory.ts:115`). The text stays away until the next start of VS Code.

**What the user notices.** The rule `Work.StatusBarText` does not hold for a new user on the first day. A test that creates the folder before the start would stay green.

**Recommended change.** The look runs while the setting is on or the page is open. Without the folders it only asks whether they are there. Add an example: the folder appears while VS Code runs → the text appears.

### F8 (medium, fixed): The fallback for the own scheme changes approved rules

**What is wrong.** Section 4 says: if the own scheme does not work, the page becomes a real file in the storage folder, "and the rest of the design stays". It does not stay:

- `Work.PageOnlyRead` says "Graspmark does not save the page as a file".
- Section 4 says that the texts from other projects stay in the memory of VS Code. They would be on the disk.
- "There is one for each window" needs a file name for each window. Without it, two windows with different folders write over each other every 3 seconds, because the order differs. After a restart, the restored tab has to find its file again.
- The plain text of a real file can be edited, and VS Code can save it.
- For the scheme `file`, Graspmark also watches images and reads the folder (`src/documentImages.ts:17-40`), and a save can change the time of the file (`src/fileOnDisk.ts:86`).

I expect the own scheme to work, because the code reads through `workspace.fs` and leaves other schemes alone where it has to. I have not tried it.

**Recommended change.** If the trial fails, stop and go back to the user with these consequences.

### F9 (medium, fixed): Section 2 lacks files that the change touches

| File | Why |
| --- | --- |
| `src/bridge/git.ts`, `src/bridge/project.ts` | `tasks` may lie in a linked working tree. The bridge has no list of them: `mainOfLinked` takes one path out of the list of Git and drops the rest (`src/bridge/git.ts:44-48`), and `Repository` does not offer it (`:7-15`). |
| `src/editor/preview.js` | see F3 |
| `test/support/bridgeTools.test.ts` | It expects exactly six tools, and each of them in the instructions (`:60-64`). It turns red. |
| Unit tests in `test/support/` for the new files | The project has one beside each such file, for example `questionPlaces.test.ts`. |
| `.doc/rules-overview.md` | It is generated after each change of a feature file. |

**What the developer notices.** The plan of Phase 2 has no task for the list of working trees, which is the largest of these.

**Recommended change.** Add the files. Also say what `progress` does for a folder without Git: only the folder itself counts.

### F10 (low, fixed): "The opened folder" is not defined for a memory

**What is wrong.** The order and the line "no work of an opened folder is known" need an answer to the question whether a work belongs to an opened folder. A memory has the project only as a hash. The host can compare an opened folder with this hash, but this fails if the user has opened a folder inside the project, or a linked working tree. The host does not ask Git.

**What the user notices.** In a window with a linked working tree, the page says that no work of this folder is known, although one runs.

**Recommended change.** Define it with paths only. A work belongs to an opened folder if its question file or the main folder of its record lies in this folder, or if the opened folder lies in the main folder of its record. Name the linked working tree outside of the main folder as a known limit.

### F11 (low, fixed): A question file on a server is read every 3 seconds

**What is wrong.** Section 4 protects only the paths in a record. A memory holds the path of its question file too. `place` accepts a project on `//server/share`, and no check in `src/bridge/project.ts:14-22` stops it. The existing look leaves such paths out on purpose, because "a server that does not answer would hold up the look" (`src/questionPlaces.ts:14-15`).

**What the user notices.** If the server is off, each look waits for it, and the page and the status bar stand still. The link would not open either, because `linkTarget` refuses such paths (`src/linkTarget.ts:49-52`, `:72`).

**Recommended change.** The same rule for memories: the path is not read, and the work is left out and counted in the line of `Work.RestShown`. `progress` refuses such a path in `tasks`, so that Claude learns the reason at once.

### F12 (low, fixed): The file with the tasks follows the branch

**What is wrong.** The file usually belongs to a branch. When the user changes the branch in the same folder, Git deletes the file or writes it again.

- On the other branch the page says "The file with the tasks cannot be read."
- After the way back, the file has a new time. That counts as an activity, although nobody has worked. A work that stood for 20 days goes back to "Claude's turn".

**Recommended change.** Accept it, and name it in section 4, so that nobody looks for a mistake later. A memory of the last count would repair the first point, but it is not worth its price now.

### F13 (low, fixed): What counts as "left out", and what `progress` does with such a record

**What is wrong.** Three points are open:

- The folder `rounds` holds other files: the sign of each `wait` command (`<memory>-wait`, `src/bridge/wait.ts:34`) and left-over files `new-<uuid>` of a bridge that was stopped (`src/bridge/memory.ts:66`). If the page counts them as broken, it always says that some works are left out. The real folder of the user has such a `-wait` file now.
- The first text of a memory goes directly into the file (`src/bridge/memory.ts:117`), so a reader can find half of it. A single look at it must not count it as broken.
- `progress` can meet a record of a newer form, or a broken one. "What a call leaves out keeps its value" is not possible then.

**Recommended change.** Only names in the form of a memory or a record count. A file counts as left out if it is broken in two looks in a row, or has a newer form. `progress` refuses a newer form, as `place` does (`src/bridge/memory.ts:43`), and replaces a broken record. An empty `stage` or `work` is refused.

### F14 (low, fixed): The first line of "elsewhere" is Markdown itself

**What is wrong.** For "elsewhere" the page shows "the first line". This line is `> ⏳ **WAITING FOR YOU ELSEWHERE: the terminal.** One task: start the trial.` (`src/bridge/elsewhere.ts:41-44`). Section 3 says that all texts from files are escaped. Then the user sees `>` and `**`. If it is not escaped, a link in the task becomes a link on the page.

**Recommended change.** Take the line without `> ⏳ ` and without the two pairs of `**`, and escape the rest. The bridge itself has put backslashes into the place (`src/bridge/elsewhere.ts:42`), so remove those first.

### F15 (low, fixed): The state diagram lacks four ways

**What is wrong.** The second diagram in section 6 does not show:

- "Waiting for you" → gone, when the question file is deleted. `Work.NoProgressShown` names it.
- "Waiting for you" → gone, with `finish`. `lookAtEnd` allows it for a round that nobody has touched (`src/bridge/dialogue.ts:138`).
- "No progress" → "Waiting for you", when Claude hands over a round or the user pauses after a long time.
- "No progress" → gone, with `finish` or `done`.

**Recommended change.** Add them, see below.

### F16 (low, fixed): The state "only read" of the page is not in the spec

**What is wrong.** `roast.md` records this repair: "the page gets a state of its own for it". Section 3 of the spec does not say it. The obvious way, `EditorState.readOnly`, means today that the first text has not arrived. With it, `goTo` stores each place and never goes there (`src/editor/editor.js:215-218`, `:301`).

**What the developer notices.** A link with `#` to this page does nothing, and the cause is hard to find.

**Recommended change.** One sentence in section 3.

## Proposed spec changes

F1, in section 3 and in the rules. The second and third part are proposals for the user:

```diff
-- **Last activity:** the latest of these times: the last change of the memory, of the record, and of the file with the tasks.
+- **Last activity:** the latest of these times: the last change of the memory, of the record, and of the file with the tasks. If the user has sent answers that Claude has not read, the last change of the question file counts too. The time 1990-01-01, which Graspmark gives a file while VS Code saves it, does not count: the time of the last look stays.
```

```diff
 Rule: Work.ClaudeTurnShown
-    If Claude has no open question to the user in a work, the page shows the work under "Claude's turn". It also shows the time of the last activity: when Claude last asked, read answers or told something about the work, or when the file with its tasks last changed. So the user notices a work that does not go on.
+    If Claude has no open question to the user in a work, the page shows the work under "Claude's turn". It also shows the time of the last activity: when Claude last asked, read answers or told something about the work, when the user sent answers that Claude has not read yet, or when the file with its tasks last changed. So the user notices a work that does not go on.
```

```diff
-a question that waits for 40 days → "Waiting for you"; the page stays open
+a question that waits for 40 days → "Waiting for you"; the same, and the user sends the answers now → "Claude's turn", with the time of now; the page stays open
```

F2, in section 3, in place of the table:

```diff
+The first row that fits counts. "Box" is the done box of the question file. If the file is empty or cannot be read, the result of the last look stays for one more look.
+
-| The memory and the file | Section | Sentence on the page |
-| --- | --- | --- |
-| `waiting` | Waiting for you | the round and its topic |
-| `paused` | Waiting for you | "Paused. Press Send when you have finished." |
-| the answers were read, and the first line has `⏳` ("elsewhere") | Waiting for you | the first line, which names the place and the task |
-| `answered` | Claude's turn | "You have sent your answers. Claude has not read them yet." |
-| `due`, the answers were read | Claude's turn | "Claude has read your answers." |
-| `written` | Claude's turn | "Claude writes new questions." |
-| `due`, no round was handed over yet | only if there is a record | as without a memory |
-| `over` or finished | only if there is a record | as without a memory |
-| no memory, only a record | Claude's turn | no sentence about questions |
+| | The memory and the file | Section | Sentence on the page |
+| --- | --- | --- | --- |
+| 1 | `paused`, or the first line is the one of a pause and the box is empty | Waiting for you | "Paused. Press Send when you have finished." |
+| 2 | the first line has `⏳`, and the box is empty, also without a running memory | Waiting for you | the round and its topic, or the whole heading if it does not begin as the memory says |
+| 3 | `waiting` | Waiting for you | the same |
+| 4 | `answered` | Claude's turn | "You have sent your answers. Claude has not read them yet." |
+| 5 | `due`, the answers were read, and the first line has `⏳` ("elsewhere") | Waiting for you | the place and the task from the first line |
+| 6 | `written` | Claude's turn | "Claude writes new questions." |
+| 7 | `due`, a round was handed over before | Claude's turn | "Claude has read your answers.", but only if the state is `read` |
+| 8 | all others: `due` without a round, `over`, finished, or no memory | Claude's turn if there is a record, else not shown | no sentence about questions |
```

F2, examples for `Work.WaitingShown`:

```diff
-box emptied after Send → there, "Paused";
+box emptied after Send, before or after Claude has read the answers → there, "Paused"; the user has changed the heading of a waiting round → there; a round of the scripts in a file that the bridge knows → there; Claude needs the user in the terminal, and the user then corrects an answer and sends it → "Claude's turn";
```

F3, option A, in section 2 and section 3:

```diff
-| `src/markdownEditor.ts`, `src/openDocument.ts`, `src/editor/editor.js`, `src/editor/styles.css` | a page that can only be read |
+| `src/markdownEditor.ts`, `src/openDocument.ts`, `src/editor/editor.js`, `src/editor/styles.css` | a page that can only be read |
+| `src/editor/preview.js`, `test/features/View.feature` | in every document, the backslash of an escape such as `\[` is hidden, except at the cursor |
```

```diff
-- Texts from files and from Claude are put on one line and escaped. So a name such as `[x](http://...)` is shown as it is, and makes no link, image or heading.
+- Texts from files and from Claude are put on one line and escaped. So a name such as `[x](http://...)` is shown as it is, and makes no link, image or heading. Addresses without brackets are escaped too: `http\://`, `www\.` and `me\@`.
```

F4, in section 3:

```diff
-A record and a memory belong together if they have the same project and the same work (the comparison of `place`), else if they have the same project and the same pull request.
+A record belongs to a work if it has the same project and the same pull request, else if it has the same project and the same name. This is the order of `place`. `progress`, `finish` and the page use the same function. So a second name with a known pull request changes the record that is there, and the record keeps its first name. The name of its file is `<hash of the project>-<hash of the name>`, with the name in small letters and without spaces at its ends. If several records fit, the one with the latest change counts, and the others are not shown. If the memory and the record have different pull requests, the later change counts.
```

F5, in section 2 and section 4:

```diff
-| `src/bridge/finish.ts` | deletes the record of the finished work |
+| `src/bridge/finish.ts` | deletes the record of the finished work, after the closing page is written and before the state `finished` is saved. If the question file is gone, the refusal names `progress` with `done` |
```

```diff
-- **Claude calls `finish` while `progress` runs,** or the record is already gone: a missing file is no error.
+- **Claude calls `finish` while `progress` runs:** one bridge carries them out one after the other. If the record is already gone, this is no error.
+- **A session with the old bridge finishes the work,** so the record stays: the page ignores a record that is not newer than a finished memory of the same work. It looks at all memories of the project for this.
```

F5, an example for `Work.ClaudeTurnShown`:

```diff
-the work is finished → not there;
+the work is finished → not there; the same, but an old bridge has left the record → not there;
```

F6, option A, in the table of the tool and in the examples of `Bridge.ProgressKept`:

```diff
-| `done` | `true` when the work has ended: the record is deleted |
+| `done` | `true` when the work has ended: the record is deleted. Refused while the question file alone would keep the work under "Claude's turn" (rows 4, 6 and 7 of the table below): the answer then names `finish` |
```

```diff
-`done` while a question waits → deleted, the page still shows the question;
+`done` while a question waits → deleted, the page still shows the question; `done` after the answers were read → refused, the answer names `finish`; the same, but the user has deleted the question file → deleted;
```

F7, in section 3 and in the examples of `Work.StatusBarText`:

```diff
-It runs while the status bar shows the text or the page is open.
+It runs while the setting `graspmark.work.statusBar` is on or the page is open. Without the two folders it only asks whether they are there.
```

```diff
-no work known, the folder `rounds` exists → "Work";
+no work known, the folder `rounds` exists → "Work"; the folder appears while VS Code runs → the text appears after one look;
```

F8, in section 4:

```diff
-If not, the page becomes a real file in the storage folder of Graspmark, and the rest of the design stays.
+If not, Phase 3 stops and the user decides. A real file in the storage folder would change `Work.PageOnlyRead` and the point "Privacy", would need a name for each window, and could be edited as plain text.
```

F9, in section 2:

```diff
+| `src/bridge/git.ts`, `src/bridge/project.ts` | the list of the linked working trees. Without Git, only the folder itself counts |
+| `test/support/bridgeTools.test.ts` | the list of the tools |
+| `test/support/` | unit tests for the new files |
+| `.doc/rules-overview.md` | generated |
```

F10, in section 3:

```diff
-- **Order:** the opened folder first, then the latest activity.
+- **Order:** the opened folder first, then the latest activity. A work belongs to an opened folder if its question file or the main folder of its record lies in it, or if the opened folder lies in this main folder. A linked working tree outside of the main folder is not recognised.
```

F11, in section 4:

```diff
-- **Paths to a server** (`//server/...`) in a record are never read, because reading can send the name of the user to that server.
+- **Paths to a server** (`//server/...`) in a record or a memory are never read, because reading can send the name of the user to that server, and a server that does not answer would stop the look. `progress` refuses such a path in `tasks`. A work whose question file lies on a server is left out and counted.
```

F12, in section 4:

```diff
+- **The user changes the branch:** the file with the tasks can be missing there, and the page says so. When the file comes back, its new time counts as an activity.
```

F13, in section 3 and section 4:

```diff
+- An empty `stage` or `work` is refused. A record of a newer form is refused too, and a broken one is replaced.
```

```diff
-- **A record or a memory that cannot be read,** because it comes from a newer Graspmark or is broken: the page shows all others, and one line says how many are left out and that an update can help.
+- **A record or a memory that cannot be read,** because it comes from a newer Graspmark or is broken in two looks in a row: the page shows all others, and one line says how many are left out and that an update can help. Files with other names, such as `...-wait` and `new-...`, do not count.
```

F15, in the second diagram of section 6:

```diff
 You --> Claude : Send
+You --> [*] : finish, or the\nquestion file is deleted
 Claude --> You : hand_over, a pause,\nor elsewhere
 Claude --> Stopped : 7 days without activity
 Stopped --> Claude : a new activity
-Stopped --> [*] : 30 days without activity
+Stopped --> You : hand_over, a pause,\nor elsewhere
+Stopped --> [*] : 30 days without activity,\nfinish, or progress with done
```

F16, in section 3, "The page":

```diff
+- The page gets a state of its own for "only read". `EditorState.readOnly` alone means today that the first text has not arrived, and then the page goes to no place.
```

F14 needs no change of the spec beyond row 5 of the new table.

## Checked and fine

- **Half files and locks:** the records are written like the memories, with a temporary file and a rename. `withPatience` repeats a rename for 2 seconds while a reader has the file open (`src/bridge/outside.ts:42`). Several windows that only read do no harm.
- **Two bridges on one record:** the last call wins, for all fields together. That is a fair price, and section 4 names it.
- **The name of the project** can be found: the name of the question file begins with it (`src/bridge/project.ts:24-31`).
- **The same project for a record and a memory** can be found: the hash of the main folder in the record is the first part of the name of the memory.
- **Linked working trees in `place`:** they lead to the main folder (`src/bridge/git.ts:56`).
- **The save and sync code with an own scheme:** it reads through `workspace.fs` and sets no time outside of `file` (`src/vsCodeDisk.ts:27-31`). Images, scripts and folders of links have no place for such a document (`src/documentImages.ts:19`, `src/vsCodeLinks.ts:11`). The sound looks only at `file` (`src/vsCodeQuestions.ts:64`, `:78`).
- **Links with a full path and a line** open from such a page (`src/linkTarget.ts:76`).
- **The done box and the save bar:** the page has no done box, so nothing can be sent.
- **Times:** `timeOf` in `src/bridge/answers.ts:45` gives the format of the example, in the time zone of the user. Use it again.
- **The instructions** have 3,251 signs now, so about 840 are left for `progress`.
- **The number of the protocol and the form of the memories** stay, so old and new bridges go on reading each other's memories.
- **The update of the bridge:** the copy is replaced only by a newer one (`src/bridgeCopy.ts:27-29`), so an older window does not take `progress` away.
- **`webpack.config.js`, `tsconfig.json`, `.vscodeignore`:** no change is needed. The host already imports files of `src/bridge/`, and the new files go into `dist/extension.js` and `dist/bridge.js`.
- **The brief** agrees with the spec. Two of its promises hold only after F1 and F5: that a finished work goes away at once, and that a work stops only if Claude does nothing.
- **Scope:** nothing beyond the request and the recorded decisions.

## Not checked

- Whether VS Code opens the formatted view for an own scheme, also after a restart. The spec plans this trial.
- How VS Code behaves when a read-only file of a `FileSystemProvider` changes while its page is open.
- The behaviour on macOS and Linux, and in a remote window.
- The copying of text from a page that can only be read, in a real window.
- The wording of the rules with readers who do not know the project. The spec says that this was done.
- No test and no build ran. Only `lookAt` and the Markdown parser ran, in the scratchpad.
