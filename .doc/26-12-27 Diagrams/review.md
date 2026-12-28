# QA review: PlantUML diagrams in the formatted view (Milestone 2a)

Reviewed on 2026-12-28: `git diff origin/main...HEAD` on the branch `milestone-2a` (8 commits up to 6d63f1f, draft PR 16), against `spec.md` and the Decision lines of `todo.md`.

## 1. Summary and verdict

**Approved with follow-ups.** No critical and no high finding. There are 2 of medium and 4 of low severity.

- The feature does what the specification and the later decisions say. All checks are green.
- The protection holds in every trial: no request left the page, nothing outside the allowed folders was read, and no document text was logged.
- The weakest point is a result that says nothing about the source, "PlantUML did not finish in 10 seconds." or "The diagram engine could not be loaded." It is kept like a drawing, so "Check" repeats it although PlantUML could draw the source by then (finding 1).
- Four promises of the specification have no test that would notice their loss (finding 2).

## 2. Build and tests

Run one after another in the repository on 6d63f1f.

| Command | Exit code | Result |
| --- | --- | --- |
| `npm run lint` | 0 | no message |
| `npm --prefix test run typecheck` | 0 | no message |
| `npm run check:page` | 0 | no message |
| `npm test` | 0 | 56 files, 3358 passed, 519 skipped (they need VS Code), 48 s |
| `npm run test:all` | 0 | 67 files, 4080 passed, 0 known failures, 133 s |

`npm test` ran once more after this file was written, see section 11.

## 3. Compliance with the specification

| Point of `spec.md` | Result | How it was checked |
| --- | --- | --- |
| Blocks at the top level with `plantuml` or `puml`, closed fence only | met | tests, code |
| Source while the cursor is in the block and the view has the focus, else drawing or message | met | tests, code |
| An old drawing stays until the new result is there | met | code; no test (finding 2) |
| "Select all" leaves every drawing and table | met | tests |
| Closed frame, stricter policy, no console, channel of its own, one port | met | faults tried, section 6 |
| The page takes only messages of its own origin | met | fault tried |
| Engine as text through the host; emoji file only on demand; other libraries refused | met | tests, trials |
| Messages of `src/messages.ts` | met | `check:page`, code |
| No answer to a closed page | **not met for `copied`** | finding 3 |
| One drawing at a time, the ones in the window first | met | order watched in a document with 40 diagrams; no test (finding 2) |
| Cache of 100 results, none with an include | met | fault tried. It also keeps results that are not about the source (finding 1) |
| Errors with and without a line, included files, themes from a folder | met | tests |
| Limit of 10 seconds, new frame | met | tests, also in VS Code |
| The frame goes after 1 or 30 seconds without a drawing | met | faults tried |
| "Check" and "Copy error and source" keep cursor and focus | met | tests |
| "Copied" only when the clipboard holds the text | met | faults tried, `@slow` example |
| Includes: text of the path, then real path, then up to 1 MB | met | fault tried, more paths tried |
| Theme of VS Code | met | fault tried |
| Drawings and buttons never change the text | met | tests, code |
| Package holds engine, emoji file and licence; versions checked | met | tests, fault tried |
| `src/pageHtml.ts` unchanged | met | diff |
| Every changed behaviour is in the specification or a Decision line | met | diff read against both |

## 4. Findings

### Medium

**1. A result that is not about the source is kept, and "Check" repeats it.** `src/editor/diagrams.js:74` and `:281`. Reproduced in the built page, with a stand-in for the engine that never answers and then the real one. Partly known, see section 5, points 2 and 3.

- Sequence: PlantUML does not finish a correct diagram, for example because another document keeps it busy. The message appears. PlantUML works again. The user puts the cursor into the source and presses "Check". The view shows "PlantUML did not finish in 10 seconds." at once, without trying.
- Changing the source does not remove the kept result either: after a change the diagram was drawn, and after the change was taken back the old message came again.
- "The diagram engine could not be loaded." is kept in the same way.
- This is against `Diagram.SourceChecked`: after a click on "Check" the view "says below the source whether PlantUML can draw it". The user reads a false statement about a correct source. Closing and opening the document helps, and the user guide says so for the 10 seconds.
- Suggested repair: do not keep these two results in `drawMissing`, and let "Check" clear them as it does for a result with an include.

> **Note of the main session (2026-12-28):** confirmed in the code. `drawMissing` keeps every result without an include, and the update after "Check" clears only one with an include. For the repair: if such a result is not kept at all, an endless diagram is drawn again, for up to 10 seconds, each time its block disappears for a moment, for example while somebody types a new fence above it. Keeping the result and letting only "Check" and a new opening clear it avoids that.

**2. Four promised behaviours have no test that notices their loss.** Reproduced: each fault below was put into a copy, and all 514 tests of `Diagram` and `Privacy` that run without VS Code stayed green (each step of an example counts as a test).

| Promise in `spec.md` | Fault that was put in | Place |
| --- | --- | --- |
| "First the ones in the window, then the rest" (section 3) | always the first missing one | `src/editor/diagrams.js:115` |
| "A drawing above the window must not move the text in it" (section 4) | no layout after each drawing | `src/editor/diagrams.js:79-80` |
| "While a mouse button is down, nothing is drawn again" (section 3) | a new result is drawn at once | `src/editor/diagrams.js:314` |
| "If this block had a drawing before, that one stays" (section 3) | the source shows until the new result | `src/editor/diagrams.js:259` |

`todo.md`, task 10, says that the second one was checked once by hand. The first two matter most: without them a long document loads in the wrong order, and the text jumps while the user reads.

> **Note of the main session (2026-12-28):** confirmed by reading. No example in `Diagram.feature` names one of the four promises, and the four faults in the trial change exactly the named lines. The trial was not repeated.

### Low

**3. The answer to "Copy error and source" can go to a closed page.** `src/markdownEditor.ts:134`. Read, and shown with a stand-in for the panel.

- Sequence: another program holds the clipboard, the user clicks the button and closes the tab within the next 2 seconds. `send` then reads `webviewPanel.webview`, which throws "Webview is disposed" for a closed panel (seen in the code of VS Code 1.151.1). Nobody catches it, so the extension host gets an unhandled rejection.
- `spec.md:149` says that the host sends no answer to a closed page. `src/openDocument.ts` has this check for the other answers, and a test for it. `copied` does not go through it.
- The user sees nothing of it, and the error holds no document text.

**4. `spec.md` is out of date in some places.**

- The numbers of examples in the table of section 5 (`spec.md:162-168`) do not fit the tables below it: `Diagram.SourceEdited` says 9 and has 11, `Diagram.SourceChecked` 4 and 5, `Diagram.IncludeRead` 12 and 14, `Diagram.TypingGoesOn` 3 and 9. `todo.md` names yet other numbers in tasks 11 to 15.
- Section 2 names `src/editor/preview.js`, which did not change. It does not name `src/editor/diagramMouse.js`, `src/editor/mouse.js`, `src/editor/images.js` and `src/vsCodeDisk.ts`.
- The two diagrams of section 6 lack the later decisions, see section 10.

**5. The keyboard does not reach "Check" and "Copy error and source", and every drawing has the same name.** `src/editor/diagrams.js:181` and `:135`. Reproduced: of all visible buttons of the page only these have `tabIndex` -1, and no shortcut calls them. A user without a mouse cannot check or copy. A screen reader hears "Diagram" for every drawing. The specification asks for neither, so this is a gap in it, not a deviation. Belongs to known point 5.

**6. Three repairs have a weak check or none, without a stated reason.** Read only.

- `todo.md`, task 16: the program that runs all windows stopped while it closed one. No check, and no line that says why.
- `todo.md`, "Vitest uses 60% of the threads": the same.
- `test/support/projects.test.ts:35` looks for the exact text `AfterAllScenarios(closeBrowser)`. Another spelling, such as `AfterAllScenarios(() => closeBrowser())`, brings the fault back unnoticed.

All three concern the tests, not the product.

## 5. Known points

| # | Known point | Severity | What the review adds |
| --- | --- | --- | --- |
| 1 | Eight faulty diagrams above the window moved the text by 3 pixels | low | Reproduced: 3.5 pixels for eight different faulty sources, 0.5 for eight equal ones, 0 for eight correct ones. Eight equal ones change in one step, different ones in eight steps, so each step loses up to half a pixel. Lines of source are 19.5 pixels high. Likely cause: the place to scroll to is rounded in each step. Not proven. |
| 2 | A diagram that ran out of time is not drawn again until its source changes, unless it has an include | medium | Part of finding 1. A change is not always enough: the message comes back when the change is taken back. |
| 3 | An engine that could not be loaded stays so until the view is opened again | medium | Part of finding 1, and not quite right: the frame goes after 30 seconds of rest, and the next new diagram asks for the engine again. In the trial a new diagram was drawn then, while the two old ones kept the message. |
| 4 | The text of a message cannot be selected with the mouse | low | Cause: `mousedown` on the whole note is stopped (`src/editor/diagrams.js:203`), not only on the buttons. The copy button covers most of the need. |
| 5 | No sign while "Check" works, nothing is announced to screen readers | low | See finding 5. A second "Check" with the same result changes nothing that can be seen. |
| 6 | `NOTES.md` does not name the diagram files, `src/includeFiles.ts` or `src/clipboard.ts` | low | Confirmed. It names only `drawnBlocks.js`. |
| 7 | In the backlog: include through a link to a server; the example "automatic saving"; an endless diagram that takes others with it | low, accepted | The entries fit the code. "Automatic saving" was green in this run. The repair of finding 1 would soften the third one, because "Check" would then draw again. |
| 8 | The program that held the clipboard is not known | low | The repair does not depend on it: the host reads the clipboard after each attempt. |

## 6. Do the new tests turn red?

24 faults were put into a copy outside the repository, one at a time. The tests of the touched area ran without VS Code. Without a fault, all 514 tests of `Diagram` and `Privacy` were green there.

| Fault | Red |
| --- | --- |
| The page takes messages of any origin | `Diagram.NothingRuns`, "pretends to be VS Code" |
| No policy in the frame | `Diagram.NothingRuns`, "looks for a way out" |
| The console of the frame is not silent | `Privacy.NoDocumentTextInLogs` |
| The frame has no loader of its own for libraries | `Privacy.NoDocumentTextInLogs`, `Diagram.Drawn` (emoji) |
| The second repair of CodeMirror is left out | `Diagram.SourceEdited`, "directly above the button" |
| The button always says "Copied" | `Diagram.ErrorCopied`, "does not take the text" |
| The host does not read the clipboard back | `clipboard.test.ts`, 2 tests |
| Results with an include are kept | `Diagram.IncludeRead`, "takes the change back" |
| "Check" keeps a result with an include | `Diagram.SourceChecked`, "included file is corrected" |
| The frame never goes | `Diagram.TypingGoesOn`, 3 examples |
| A covered view counts as one in sight | `Diagram.TypingGoesOn`, 2 examples |
| A new drawing does not stop the 30 seconds | `Diagram.TypingGoesOn`, "just before that time is over" |
| The limit of 10 seconds leaves the frame | `Diagram.TypingGoesOn` |
| The theme is not watched | `Diagram.Drawn`, 3 examples |
| Pictures of errors count as drawings | 42 tests in `Diagram` and `Privacy` |
| The text of an include path is not checked | `includeFiles.test.ts`, 14 tests |
| `work-secret` counts as inside `work` (two faults) | `includeFiles.test.ts` |
| An answer goes to a closed page | `openDocument.test.ts`, 2 tests |
| The build does not check the version of `@plantuml/core` | `Package.EditorUpToDate` |
| The four faults of finding 2 | **nothing** |

**Only read, not tried with a fault:** the 5 `@slow` examples of `Diagram`, `coveredView.check.ts`, `ownDiagrams.check.ts`, `Package.OnlyNeededFiles`, the other examples of `Diagram.Drawn` and `Diagram.SourceEdited`, and the tests of `diagramResult.js`.

## 7. Repaired bugs and their checks

| Repair | Check | Fails without the repair? |
| --- | --- | --- |
| "Copied" although the clipboard held the old text (task 17a) | `clipboard.test.ts`, an example for "Not copied", an `@slow` example that holds the clipboard | yes for the first two (tried); the third was read |
| A letter joined the line above a drawn block with the next one | an example, and the build stops if the code of the library changes | yes (tried) |
| Every message of VS Code was dropped | the slow tests. The stated reason why no fast test can show it holds: the test page has no window around it | read |
| False messages because an endless program went on | 5 fast examples, 1 `@slow` | yes for the fast ones (tried) |
| `groupStates` waited for a closed view | none; the reason is stated and holds | not applicable |
| The browser was closed after each rule | `projects.test.ts`, by spelling only | read, finding 6 |
| Windows that block each other, 60% of the threads | none, no reason stated | finding 6 |

## 8. Further trials without a finding

- Three diagrams with emoji codes in one document: all are drawn. Without the emoji file the message is "Loader failed for emoji.js".
- Included files with a byte order mark, with Windows line ends, and with their own `@startuml`: drawn.
- `!includeurl`, `!theme ... from https:`, `sprite` with a web address, `%load_json` with a web address, a style with `url(https:...)`: no request left the page. `!import` and `<img:local.png>` read nothing.
- A program in the frame that sends the frame to a web address: no request. The next drawing gets the message after 10 seconds.
- `NUL`, `CON`, `COM1`, `PRN`, `CONIN$`, names with a dot or a space at the end, and `%2e%2e`: refused at once, nothing hangs.
- Enter, Backspace, Delete and a letter directly above and below a drawing: the text gets exactly this change.

## 9. Manual check

It ran, see `manual-check.md`: on 2026-12-28 by the user in the test copy of VS Code. Seven of eight steps were as expected. The drawings are easy to read in the light, dark and high-contrast theme, and the text does not jump.

Step 5 showed a fault: the button said "Copied", but the old text was pasted. After the repair (task 17a) the user repeated the step once, and it worked. The Decision line in `todo.md` accepts one repeat. The other steps were not repeated with the repaired package. The repair touches only the copying, so this is enough.

## 10. The design as built

```plantuml
@startuml
!include ../style.puml
title What a diagram block shows, as built
[*] --> Source : document opened
state "Source as code" as Source
state "Drawing" as Drawing <<complete>>
state "Source and message" as Error <<blocked>>
state "Source with the Check button" as Editing <<inProgress>>
Source --> Drawing : drawn
Source --> Error : error, or no answer in 10 seconds
Source --> Editing : cursor goes in
Drawing --> Editing : click or arrow key
Error --> Editing : cursor goes in
Editing --> Editing : "Check" shows the result below
Editing --> Drawing : cursor leaves
Editing --> Error : cursor leaves, source is faulty
Drawing --> Error : another program makes\nthe source faulty
note bottom of Drawing
  Not in the diagram of the spec:
  the old drawing stays until
  the new result is there.
end note
note bottom of Error
  Finding 1: "did not finish" and
  "could not be loaded" stay,
  also after "Check".
end note
@enduml
```

```plantuml
@startuml
!include ../style.puml
title From the source to the drawing, as built
participant "Formatted view" as View
participant "Closed frame\nwith PlantUML" as Frame
participant "Graspmark in VS Code" as Host
participant "Disk and clipboard" as Disk
View -> Host : engine, please
Host -> View : engine as text
View -> Frame : engine, source and theme
opt the source has an include
  Frame -> View : file, please
  View -> Host : file, please
  Host -> Host : is the text of the path allowed?
  Host -> Disk : real path, size, text
  Host -> View : text, or nothing
  View -> Frame : text, or nothing
end
alt answer within 10 seconds
  Frame -> View : SVG or reason
else no answer
  View -> Frame : removed
end
note over View, Host : New since the diagram of the spec: the steps below
Host -> View : another tab covers the view, or no longer does
View -> Frame : removed after 30 seconds without a drawing,\n1 second if covered
View -> Host : copy this error and source
Host -> Disk : write, read back, for up to 2 seconds
Host -> View : copied or not
note right of Host : Finding 3: also sent to a closed page
@enduml
```

**Deviations from the diagrams in `spec.md`, section 6:** the removal of the frame, the message about a covered view, and the confirmed copy are missing there. The decisions of 2026-12-28 cover all three, so the diagrams are out of date and the code is right.

## 11. Follow-ups and limits

**Recommended before the merge**

1. Finding 1: do not keep the two results, and let "Check" try again, with an example for each.
2. Finding 2: one example each for the order and for the text that must not move. The other two if they are cheap.
3. Finding 3: send `copied` through the check for closed pages, with a test.
4. Finding 4 and known point 6: bring `spec.md` and `NOTES.md` up to date.

**For the backlog:** finding 5 with known points 4 and 5, finding 6, known point 1.

**Not checked**

- Views of the same or of several documents side by side in VS Code while a diagram never ends.
- Documents that are not on this computer (a scheme other than `file`), and other systems than Windows.
- Typing with an input method, for example for Japanese, while drawings arrive.
- A screen reader.
- Very long documents: the time that one typed letter takes with many diagrams was not measured.
- The licence of the built-in layout engine. The backlog says that it must be settled before a release.
- Whether the engine itself has a fault that lets a source run a program. The review only checked that such a program would not get out of the frame.

**After this file was written:** `npm test` ran again, with exit code 0 and 3358 passed. It draws every PlantUML diagram in the Markdown files of the repository, so the two diagrams above are valid.

## 12. Re-review of the follow-ups

Done on 2026-12-28 on the uncommitted change on top of 6d63f1f (tasks 19 to 22 of `todo.md`), with the code that calls it. Not a full review.

**Verdict: approved.** Every accepted finding is fixed. There are two new findings, both low. The change touches host code, so the slow tests must run before the PR is marked ready for review.

### Accepted findings

| Finding | State | What was seen |
| --- | --- | --- |
| 1, with known points 2 and 3 | fixed | After "did not finish" and "could not be loaded", "Check" draws again. The first message also goes when a change is taken back. |
| 2 | fixed | Each of the four faults turns exactly one example red, the one for its promise. |
| 3 | fixed | `copied` goes through the check for closed pages in `src/openDocument.ts:96`. The test turns red without it, and also when the answer has the wrong number. |
| 4 | fixed | The numbers of examples were counted again: all eight fit their tables. The named files are right, and both diagrams show the later decisions. |
| Known point 6 | fixed | `NOTES.md` names the diagram files, `src/includeFiles.ts` and `src/clipboard.ts`. |

Findings 5 and 6 and known points 1, 4 and 5 stand correctly in `.doc/plans-issues.md`.

### New findings

**7. Low. A missing emoji file is still kept after "Check".** `src/editor/diagramFrame.js:79` and `:91`. Reproduced.

- Input: a diagram with `<:sunny:>`, and the file `diagramEmoji.js` cannot be read at that moment. The message is "Loader failed for emoji.js". Then the file can be read again, and the user presses "Check". The same message stays, and the page does not ask for the file. A new diagram with an emoji code is drawn.
- It is the same kind of fault as finding 1: the message says nothing about the source, but `canChange` does not cover it. It is older than the follow-ups, and `spec.md` names only the other two messages.
- It is rare, because the file is part of the package. Closing and opening the document helps.

**8. Low. The new wording of `Diagram.Drawn` promises too much.** `test/features/Diagram.feature:11`, `spec.md:180` and the generated `.doc/rules-overview.md`. Reproduced.

- The rule says "nothing changes in the view while the user holds the mouse button down". Input: the button is held on a line, and another program changes other text. The view shows the changed text at once. Only the drawings wait.
- Suggested wording: "and no drawing changes while the user holds the mouse button down". The code and the example are right.

> **Note of the main session (2026-12-28):** fixed with the suggested wording in all three places.

### Order of events

Tried in the built page with a stand-in for PlantUML. All of these were right:

- "Check" while another diagram is being drawn: it waits for that one and is then drawn.
- "Check" after the frame was removed at rest: a new frame, one new request for the engine.
- 31 seconds pass, and "Check" is pressed again, while the engine is on its way: the frame stays, and the result comes.
- Three blocks with the same source: one drawing, and all three get the result.
- The source changes while "Check" runs: the old result is not shown. After the change is taken back, it is drawn again.
- The cursor leaves the block while "Check" runs: the message appears and stays, without a second try.
- Two diagrams without an engine: "Check" on one repairs only this one, as the backlog says. Editing without "Check" does not load the engine again.
- A document with 12000 paragraphs and an endless diagram at its end: ten letters typed at the start do not start it again.

### Trials with faults

19 faults, one at a time, in a copy. Besides the four of finding 2 and the two of finding 3, these turn an example red: the results are kept, "Check" does not clear them, no new engine after "Check", either message is final, "Check" is not passed on to the frame, the order of the window is turned round, and the layout without a request to measure.

Five faults turn nothing red. None of them shows the user something false:

- "Check" always makes a new frame, or does so for good after one failure. This costs almost a second for each "Check".
- A broken engine is also loaded again without "Check".
- "Check" also draws a correct result again.
- `view.lineBlockAtHeight(0)` is left out and only the request to measure stays (`src/editor/diagrams.js:80`). The example stays green, so it does not show that this line is needed.

### Tests

| Command | Exit code | Result |
| --- | --- | --- |
| `npm run lint` | 0 | no message |
| `npm --prefix test run typecheck` | 0 | no message |
| `npm run check:page` | 0 | no message |
| `npx tsc --noEmit -p .` | 0 | no message |
| `npm test`, twice; the numbers are from the second run, after this section was written | 0 | 56 files, 3409 passed, 519 skipped (they need VS Code), 0 known failures, 48 s |
| tests of `Diagram`, 6 times in a row in the copy | 0 failures | 425 passed each time, about 16 s |

### Not checked

- `npm run test:all`: not approved for this step. Only the slow tests see whether `src/markdownEditor.ts:177` really reaches the clipboard of VS Code. They have not run since `copy` moved.
- Two or more views in real VS Code, and the button "Copy error and source" there after the move. That part of the manual check (step 5) can be repeated.
- Known point 1 was not measured again.
