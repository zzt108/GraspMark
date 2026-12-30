# QA review: go to top, new text, and readable diagram text

Reviewed on 2026-12-30: `git diff main...HEAD` of `feature/go-to-top-readable-diagrams` at `8e49a05` (draft PR 23), against `spec.md` and the decisions in `todo.md`.

## Summary and verdict

**Repair F1 and F2 before the merge.** The design is built as agreed, and both parts work. No finding is of high severity, and I found no way for a diagram to run or load anything.

- F1: "Go to top" does not flash for a second change if its first flashes are over and the mark is still there.
- F2: `npm test` was red in my run. One step of `View.ToolbarHidden` depends on which of two events comes first.
- F3 to F5 are small.

| Check | Result |
|---|---|
| `npm test` | **red**: 1 failed, 6056 passed, 678 skipped (F2). One run |
| `npm run lint`, `npm --prefix test run typecheck`, `npm run check:page` | green |
| `npm run test:all`, `npm run test:skill` | not run |
| Guided manual check | ran on commit `94f37e8`, all nine steps passed; the user confirmed step 6 afterwards (`manual-check.md`). It did not cover a second change while the mark is there (F1). The icons came after it, and the user accepted them |

"Trial" below means my own check in a copy of the repository: the built editor page in Playwright's Chromium.

## Spec compliance

| Point of the spec | Result |
|---|---|
| "Go to top" shows only while the first line is out of view, moves view and cursor | yes, in the toolbar and in the corner (trial) |
| Order of the buttons in toolbar and corner | yes |
| Flash for line 1 or the first `# ` heading, mark until line 1 is seen | the mark yes, the flash only the first time (F1) |
| No flashing with reduced motion | yes (trial): no animation, the outline shows |
| "Go to new text": next place, starts again after the last, cursor moves | yes, also with own typing in between and after a conflict with the user's own lines (trial) |
| Each place is marked for 2 seconds | not if the place begins inside a line (F3), hardly visible on an empty line (F4) |
| Tick of "Send", spaces at line ends, deletion alone, line 1 alone: no place | yes, also when the box is emptied again (trial) |
| New round: no places until line 1 was seen | yes |
| A button that hides with the focus gives it to the text | yes |
| Timers end with the editor | yes: `jumps.js` has none, `arrival.js:39` clears its own; the scroll listener goes in `destroy` |
| Colour rule: alpha mixed, `#000000` or `#ffffff`, `fill` attribute stays | yes. It also sets `fill-opacity`, which a half transparent text needs |
| The rule is one function without outside names, passed as text | yes |
| Copy with only groups, shapes and texts, removed in `finally` | yes |
| `parsererror`, an exception and more than 1 second keep the drawing | yes, read only; no test turns red without them |
| 1200 classes at most 0.5 s more | `todo.md` says 0.30 s; I did not measure again |
| Colour rule in `SKILL.md` | yes |

Known deviations, not findings: the rule text of `View.TopChangeFlashes` begins with "If", the buttons show icons, and `arrival.js` did not change.

## Findings

### F1 (medium, fixed): "Go to top" does not flash again while its mark is still there

- **Where:** `src/editor/jumps.js:163-165`. For a further change the code sets `currentTime = 0` on `top.getAnimations()`. An animation that has ended is no longer in that list, and the class `graspmark-marked` stays, so nothing starts the animation again.
- **Input that goes wrong:** the view is at its end. Another program changes `# Round 1` to `# Round 2`: three flashes. More than 1.5 seconds later it changes the heading to `# Round 3`: no flash.
- **Proof (trial):** 0.3 s after the first change one animation runs. After 2.3 s `getAnimations()` is empty. 0.3 s after the second change it is still empty, and `animationstart` came only once in total.
- **Against:** `View.TopChangeFlashes` and the decision of the user, "the button flashes when another program changes line 1 or the first `# ` heading". A user who did not react to the first flashes gets no new signal for the next round, only the mark that is already there.
- **Missing test:** no example looks at the flashing. The step "asks to be pressed" reads only the class.
- **Proposal:** start the animation again for each change, for example take the class away, read the layout, and set it again. Add an example with two changes that counts `animationstart`.

### F2 (medium, fixed): A step of `View.ToolbarHidden` is red or green by chance

- **Where:** `test/features/steps/View.steps.ts:890-905`, `test/features/View.feature:1436-1441`. The scenario is "The button is left of the scroll bar, and the last line is above the button". This branch changed its last step to expect "Go to top" and "Show toolbar". The step before it, "the last line is above the button "Show toolbar"", still calls `onlyOneFloats`, which waits until "Show toolbar" floats **alone**.
- **Input that goes wrong:** "Go to top" shows before the step looks for the first time. It does not go away again, so the step waits until its time is over.
- **Proof:** in my run of `npm test` exactly this step failed: `expected [ 'Go to top', 'Show toolbar' ] to deeply equal [ 'Show toolbar' ]`. In the trial "Go to top" showed 1.6 ms after the scroll event and was still there 1.5 s later. So the step passes only if it looks in the short time before.
- **Not known:** how often it fails. The permission check of my session refused repeated runs, so I have one run, and it was red.
- **Proposal:** let the step find the button by its name among the floating ones, without the condition that it is the only one.

### F3 (low, fixed): A place that begins inside a line gets no mark

- **Where:** `src/editor/jumps.js:81-83` and `:121`. A place begins at a line start, but `mapPos` can move it into a line. `arrivedAt` then gets a position that is no line start, and CodeMirror draws no line decoration there.
- **Input that goes wrong:** another program changes "line 30" to "news". The user puts the cursor at the start of "news" and presses Backspace twice, so the line is now "line 29news". A click on "Go to new text" goes there without the mark.
- **Proof (trial):** after this click no element has the class `cm-arrived`.
- **Proposal:** use the start of the line that holds `place.from` for `arrivedAt`.

### F4 (low, fixed): An empty line counts as new text, and a place can begin with one

- **Where:** `src/editor/jumps.js:42-54`.
- **Inputs (trial):**
  - Another program adds only an empty line behind "line 30". "Go to new text" shows, and a click marks an empty line. The comment in line 38 says that a place holds "new words".
  - `# T` becomes `# T\n\ntext`. The place begins with the empty line 2, so the mark is there and not on "text".
- **Not affected:** a new paragraph or a new section between others or at the end of the file, and a line end that is added at the end of the file.
- **Proposal:** let a place begin and end at a line with words, and drop it if there is none. The specification does not name empty lines, so the user may also keep it as it is.

### F5 (low, fixed): The comment of `closeBrowser` stands above another function

- **Where:** `test/browser/editorPage.ts:452-454`. `checkedDrawing` was put between the comment "To be called once after the last page, with Vitest's `afterAll`" and its function `closeBrowser`. So `checkedDrawing` has two comments, the first one is wrong for it, and `closeBrowser` has none.
- **Proposal:** move `checkedDrawing` above the comment.

### F6 (low, fixed): No example has new text that begins with an empty line

- **Where:** `src/editor/jumps.js:54-55`, the loop of the F4 repair that skips empty lines at the start of a place.
- **Input that goes wrong without the loop:** `# T` becomes `# T\n\ntext` (the second input of F4): the mark is on the empty line and not on "text".
- **Found by reading, not by a planted fault:** the two new rows with empty lines in `View.NewTextReached` find no place already through `worded` (line 33), and no other example of the rule brings new text behind an empty line. So it stays green without the loop.
- **Proposal:** an example in which another program adds an empty line and a paragraph, and "Go to new text" marks the paragraph.

## Planted faults

Tried in a copy, with the rules `View.GoToTop`, `View.TopChangeFlashes`, `View.NewTextReached`, `Diagram.TextReadable`, `Diagram.NothingRuns` and `Diagram.ErrorShown`. Without a fault all 157 are green.

| Task | Fault | Result |
|---|---|---|
| 2 | no colour rule | 4 red |
| 2 | a transparent shape counts as background | 2 red |
| 2 | a half transparent shape counts as opaque | green: no example has one |
| 3 | every element of the drawing goes into the frame | 1 red |
| 3 | the copy stays in the frame | 1 red |
| 3 | no check for `parsererror`, or no limit of 1 second | green, each; `todo.md` plans no test for the limit |
| 5 | the text does not get the focus | 3 red. With only `changeLayout` taken out it stays green, because the click on the button sets the focus too |
| 6 | the mark stays | 3 red |
| 6 | own typing counts as a change from outside | 1 red |
| 6 | no flashing at all in `styles.css` | **green** (F1) |
| 7 | the tick counts | 1 red |
| 7 | no waiting after a round | 1 red |
| 7 | no round | 1 red |
| 7 | no new start after the last place | 1 red |

For task 8 there is no fault to plant, and the test of task 4 did not run.

## Checked and fine

- **Security:** the drawing is parsed as XML, and only `svg`, `g`, shapes and texts are built new for the page of the frame, without `on…` attributes, `href` and attributes with a prefix. The policy of the frame did not change (`diagramFrame.js:21`), and the result still goes to the page only as an image. The text of the rule holds no `</script>`.
- **Errors of PlantUML:** `diagramResult.js` still finds them, because the attribute `fill` stays.
- **Colours (trial, both themes):** `skinparam backgroundColor`, a document background in a `<style>`, `!theme plain`, a half transparent box, a gradient, links, a class, a sequence. A background of the whole drawing comes as a `rect`, so the rule sees it.
- **Order of events:** the state changes only in transactions. `look` reads in the measuring phase and changes the buttons in a microtask, so nothing is dispatched during an update, and `isGone` covers an editor that has ended.
- **Conflict:** the lines of the user (`kept`) have no `fromOutside`, so they are no new text.
- **Tables and diagrams as a place (trial):** the click shows their source and marks the changed line.
- **Narrow view (trial, 420 pixels):** the toolbar did not change its height, and the button did not flicker while scrolling slowly.
- **Harmless:** if the toolbar is hidden or shown while "Go to top" has its mark, it flashes three times again, because the button moves in the page.

## As-built diagrams

The first diagram of the spec holds, apart from F1. New in it: who takes the mark away.

```plantuml
@startuml
!include ../style.puml
participant "Other program" as P
participant "editor.js" as E
participant "jumps.js" as J
participant "arrival.js" as A
actor User
P -> E : new text of the file
E -> J : transaction with fromOutside\n(not for the user's own lines)
alt first heading changed
  J -> J : drop all places,\nwait until line 1 is seen
else not waiting
  J -> J : add places with new words
end
opt line 1 or first heading changed
  J -> J : set the mark
  J -> User : "Go to top" flashes,\nif line 1 is out of view
  note right of J : F1: no flash if the mark\nof an earlier change is still there
end
User -> J : click "Go to new text"
J -> A : arrivedAt: mark for 2 s
note right of A : F3: no mark if the place\nbegins inside a line
J -> User : next place, cursor in it
User -> J : line 1 comes into view
J -> J : mark and waiting end
@enduml
```

The colour rule, as built. It matches the spec.

```plantuml
@startuml
!include ../style.puml
start
:PlantUML gives the SVG;
:Parse it as XML;
if (Valid?) then (yes)
  :Copy groups, shapes and texts into the frame;
  while (Next text?) is (yes)
    :Mix the colours behind its middle;
    if (Plain colour, and contrast below 4.5?) then (yes)
      :Set black or white in its style;
    else (no)
    endif
  endwhile (no)
  :Remove the copy;
  :Give back the drawing;
else (no)
  :Give back the drawing of PlantUML;
endif
stop
note right
  An exception or more than 1 second
  also gives back the drawing of PlantUML.
end note
@enduml
```

## Recommended follow-ups

1. F1 and F2 before the merge, each with its test.
2. F3 and F5 in the same step: each is a change of a few lines.
3. F4 if the user wants it.
4. `npm run test:all` before the PR is marked ready, as planned.

## Not checked

- Nothing ran in a real VS Code. The slow tests have not run on this branch (known).
- `npm run test:skill` after the change of `SKILL.md`: `todo.md` says it was green.
- How often the step of F2 fails.
- The time of the colour rule for 1200 classes, and its limit of 1 second.
- High contrast themes, and themes whose background is far from `#1e1e1e` or `#ffffff`.
- Typing with an input method (IME) while the buttons change.
