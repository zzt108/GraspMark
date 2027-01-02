# QA review: Text size of the formatted view

Phase 4, 2027-01-02. Reviewed: `git diff main...HEAD` on `feature/text-size` at `03b8511` (draft PR 28), against `spec.md` and the Decision lines in `todo.md`.

## Summary and verdict

**Changes needed before the merge, small ones.** The host part is sound: the right setting value counts, a step writes the level that counts, one write runs at a time, and fast steps do not jump back. Two promises of the spec do not hold in the page: the text does not always stay in place (F1), and the tick boxes do not grow (F2). Both were measured in the built page in Chromium. No document is ever written, and no data is at risk.

| Severity | Findings |
|---|---|
| high | none |
| medium | F1, F2, F3 |
| low | F4, F5, F6, F7, F8 |

| Check | Result |
|---|---|
| `npm test` | 87 files, 9011 passed, 751 skipped, 0 failed, 0 known failures |
| `npm run lint` | clean |
| `npm run check:page` | clean |
| Slow tests (`npm run test:all`) | not run by this review. The main session reports 10315 passed and 1 failed (`View.SettingsButton`). It passed alone after the order of the settings was corrected. The full set was not run again after that. |

## Guided manual check

It ran on 2027-01-02 with `graspmark-0.3.28.vsix` from commit `0a154f6`. The only later commit, `03b8511`, records the check.

- **Seen by the user:** the file opens; one wheel notch with a real mouse makes one pixel, and text and diagram change (in the second round; `manual-check.md` does not say what happened in the first one); the source `graspmark` changes only the formatted view, and the size is still there after a restart.
- **Not answered by the user:** the code editor beside it follows, and "Reset text size". Claude checked these two on a hidden desktop, with a value in the user settings only.
- **Not part of the check:** a long document (F1), a task list (F2), a value of a workspace, a folder or `[markdown]` (F3).

## Spec compliance

| Spec | State | Evidence |
|---|---|---|
| Source `editor` or `graspmark`, default `editor` | met | `src/textSize.ts:139`, `package.json`, tests |
| Steps of 1 px, 8 to 40, own default 14 | met | `steppedSize`, tests |
| Ctrl+wheel, `A-`, `A+`, command "Reset text size" | met | tests for wheel and buttons; the command only in the manual check |
| `A-` and `A+` work in a read-only view | met, no test | measured: both are enabled (F4) |
| Buttons in the text and the note below a diagram grow | met | read in `styles.css` |
| Tick boxes grow | **not met** | F2 |
| Toolbar and bars keep their size | met | read: fixed `13px`, outside of `.cm-content` |
| Diagrams follow, never wider than the window | met | tests; other technique than in the spec (F7) |
| Each document has its own size | met in the code, no test | F3, F4 |
| Order of the levels, also with `[markdown]` | met | tests with settings in memory |
| One write at a time, only the newest, "Reset" in the same queue | met | tests for steps; "Reset" during a write only read |
| A failed write: one message, back to the stored size | met | test; see F6 |
| All lines are measured again, also in a short text | met | test, red without the theme |
| The top line stays in place | **not met** near the end of a long text, and after a large decrease | F1 |
| Values as VS Code takes them (6 to 100, 0 is the default) | met | tests |
| Listeners end with their page | met | read: `src/markdownEditor.ts`, `onDidDispose`; the wheel listener lives as long as the page |
| Settings have the scope `application`; command only while a view is active | met | `package.json` |
| User guide, `NOTES.md`, rules overview, backlog | met | read |

## Findings

### F1 (medium, fixed): In a long text, a smaller size can move the text away

- **Spec:** §3, the changed theme makes CodeMirror "keep the top line in place".
- **Code:** `src/editor/editor.js:295` changes the theme without telling CodeMirror where to stay. `keepInView` (`editor.js:104`) does not help: it acts only if the window of the text gets lower.
- **Measured** in the built page, 600 paragraphs of about 200 characters:

| Change | Place | Top line before | Top line after |
|---|---|---|---|
| one step, 14 to 13 | 95% | 562 | 513 |
| one step, 20 to 19 | 95% | 564 | 543 |
| one step, 9 to 8 | 90% | 517 | 507 |
| reset, 20 to 14 | 80% | 474 | 275 |
| reset, 30 to 14 | 50% | 297 | 0, the start of the text |

- In the middle of the text (50%), single steps kept the line in place. So did a larger size, at 50% and at 95%. A very large decrease moves the text away also higher up: 40 to 14 at 30% goes from line 178 to line 0.
- **Probable cause, not proven:** the text gets shorter than the old scroll position, the browser cuts the position off, and CodeMirror then goes on from the wrong place.
- **Proposal, tried and taken back:** give the position along, `effects: [textSizePlace.reconfigure(textSize), view.scrollSnapshot()]`. With it the top line stayed within 2 lines in the cases looked at again: 14 to 13 and 15 to 14 at 90%, 95% and 98%, and the resets from 30, 35 and 40. Only at the very end (100%) it can change more, because the last page then shows more lines. Add an example with a long text near its end.

### F2 (medium, fixed): The tick boxes of task lists do not grow

- **Spec:** §1, and the decision of 2027-01-02 in `todo.md`: the tick boxes grow with the text. Task 6 is ticked.
- **Code:** `src/editor/styles.css:132-137` sets `width: 1em; height: 1em` on the `input`. An `input` does not inherit the text size; the browser gives it 13.333 px, and `1em` refers to that.
- **Measured:** 13.3 x 13.3 px at 8, 14, 28 and 40 px.
- **Proposal:** add `font-size: inherit` to this rule, and an example that measures a tick box at two sizes.

### F3 (medium, fixed): No automatic test covers the connection to VS Code

- **Code:** `src/vsCodeTextSize.ts`, and in `src/markdownEditor.ts` the message `stepTextSize`, the first `textSize`, the listener for changed settings and `resetTextSize`. All tests use `test/support/fakeSizes.ts` or send `textSize` to the page themselves.
- **Spec:** §2 names `test/window/realVsCode.ts` and `test/window/observations.ts`. Neither changed. The only slow example lists the two settings.
- **Input that could go wrong unnoticed:** two swapped entries in `TARGETS` (`vsCodeTextSize.ts:12-19`), or a listener that is not registered. The manual check wrote only the user settings, so writing to a workspace, a folder or `[markdown]` was never seen in the real VS Code.
- **Proposal:** one slow example: a workspace value and a user value of `editor.fontSize`; a click on "A+" changes the workspace value and the text; "Reset text size" removes it, and the user's value counts; a change by hand arrives in the view. Add a `[markdown]` value if it is cheap.

### F4 (low, fixed): Seven faults that no fast test notices

Each was put into the source, the tests stayed green, and the file was restored:

| Fault | Place |
|---|---|
| `A-` and `A+` are dead in a read-only view. Task 5 names this fault. | `src/editor/toolbar.js:110-113` |
| Only the first view gets the new size. The rule says "All formatted views follow". | `sendAll`, `src/textSize.ts` |
| Values of two folders count as one place | `placeOf`, `src/textSize.ts` |
| Each refused write shows a message, also within 10 seconds | `writeAll`, `src/textSize.ts` |
| The sum of the wheel does not start again after a pause or a change of direction | `src/editor/textSize.js`, `watchWheel` |
| The wheel does not stop the default | the same |
| The estimated height of a diagram does not follow the size | `src/editor/diagrams.js:130` |

- `FakeSizes` has one view, one document and one folder, so the second and the third fault cannot show there.
- **Proposal:** test the first three. The others are worth a test only if they are cheap.

### F5 (low, fixed): Each message with a size leaves a style rule in the page

- **Code:** `textSizeTheme` (`src/editor/textSize.js`) makes a new `EditorView.theme` each time, and CodeMirror never removes the rules of an old one.
- **Measured:** 184 rules before, 284 after 100 messages that used only two sizes.
- The host sends the size again after each write and at every change of one of the settings, also if it is the same (`sendAll`). So a single step costs each open page two rules and two full measurements. The page keeps them until it is closed. It is small, but it has no limit.
- **Proposal:** the page ignores a size that it already has, and keeps the theme of each size in a `Map`.

### F6 (low, fixed): After a refused write, later tries can stay silent without an end

- **Code:** `writeAll` in `src/textSize.ts` sets `failedAt` at every failure, also at a silent one. So the 10 seconds begin again each time.
- **Input that goes wrong:** `settings.json` has unsaved changes. The user gets the message and then clicks "A+" every 5 seconds: the text gets larger and goes back each time, and no message comes again. "Reset text size" is silent in this time too.
- **Proposal:** set `failedAt` only when the message is shown.

### F7 (low, fixed): `spec.md` and a rule comment do not match what was built

- **Width of a diagram:** §3 and task 6 say `natural width / 14` in `em`. The code uses a CSS variable, `calc(var(--graspmark-scale, 1) * <width>px)` (`widthInText`). The result is the same, and a page without a size is right too. No Decision line records it.
- **Files:** §2 names `test/window/realVsCode.ts` and `observations.ts`, which did not change (F3), and not the new `src/vsCodeTextSize.ts` and `test/support/fakeSizes.ts`.
- **Rule `View.ToolbarWorks`** still says "Each button of the toolbar changes the Markdown". Its comment excludes only the gear, not `A-` and `A+` (`test/features/View.feature:973-978`). The spec review asked for this in its F11.

### F8 (low, fixed): The estimated height of the note below a diagram is wrong for a small text

- **Code:** `src/editor/diagrams.js:173` estimates 32 px times the scale, but `styles.css` keeps `min-height: 32px`.
- **Input that goes wrong:** at 8 px the estimate is 18 px and the note is at least 32 px high. CodeMirror corrects it when the note comes into view, so the scroll bar moves a little. Found by reading, not measured.
- **Proposal:** `min-height` in `em`, so that both follow the size.

## Fault trials

Put into the source one at a time, with the rules for the text size, the toolbar and read-only pages (635 tests), and restored after each trial. A harmless change as a control stayed green.

| Fault | Result |
|---|---|
| A step always writes the user settings | red, 3 tests |
| A report of VS Code during a write reaches the pages | red |
| An older write removes the newest wanted size | red, 2 tests |
| A `[markdown]` value of an extension gets a plain value | red |
| The waiting steps stay after a refused write | red |
| The size is set without a CodeMirror theme (click in a short text) | red |
| The drawing keeps its width | red, 2 tests |
| The seven faults of F4 | **green** |

Only read, not tried: the limits and fractions of a step, the threshold of the wheel, the limit of a wide diagram, the source of the size, the slow example of `View.SettingsButton`.

## Recommended follow-ups

1. F1 and F2, each with an example. Both are small changes in the page.
2. F3: one slow example. It fits into the full slow run that is due before the PR is marked ready.
3. F4, the first three faults.
4. F5 and F6: a few lines each.
5. F7 and F8 together with the others.
6. In the next manual check: a long document near its end, and a task list.

## As-built design

The flow is the one of `spec.md` §6. The notes mark what differs.

```plantuml
@startuml
actor User
participant "Page\ntextSize.js, toolbar.js" as Page
participant "TextSizes\ntextSize.ts" as Host
participant "vsCodeTextSize.ts" as Adapter
database "VS Code settings" as Settings

User -> Page : Ctrl+wheel, A-, A+
Page -> Host : stepTextSize
Host -> Page : textSize (all views, each its own size)
note right of Page : F1 - a smaller size can move the text away\nF2 - tick boxes keep their size
Host -> Adapter : write (one at a time, only the newest)
Adapter -> Settings : update at the level that counts
note right of Adapter : F3 - no automatic test
Settings -> Adapter : changed
Adapter -> Host : settingsChanged
note right of Host : sends nothing while a write runs
Host -> Page : textSize (stored size, after the last write)
note right of Page : F5 - sent again even if it is the same
User -> Host : command "Reset text size"
note right of Host : same queue, takes the value away
@enduml
```

How a write goes:

```plantuml
@startuml
!include ../style.puml
start
:Step or reset: note the wanted size for its level;
:Send the wanted size to all pages;
if (A write runs already?) then (yes)
  :The running loop takes it up later;
  stop
else (no)
endif
while (Is something waiting?) is (yes)
  :Write it;
  if (Refused?) then (yes)
    :Drop all that waits; <<blocked>>
    :Show the message, if the last failure is\nmore than 10 seconds ago; <<blocked>>
    note right: F6 - silent failures\nmake this time longer
    break
  else (no)
    :Take it off, unless a newer\nsize has replaced it;
  endif
endwhile (no)
:Send the stored size to all pages;
stop
@enduml
```

## Not checked

- Nothing in VS Code: no slow tests, no window, no macOS or Linux, no touchpad.
- Writing to the settings of a workspace, a folder or `[markdown]` in the real VS Code (F3), and the order in which VS Code reports a change and ends the write.
- F1 in the real VS Code. The measurement used the built page in Chromium, with one kind of text and no diagrams.
- `npm run test:skill`: the diff does not touch the skill.
