# Specification: go to top, new text, and readable diagram text

Status: approved by the user (2026-12-30, round 4), with the changes of the spec review (`spec-review.md`), approved on 2026-12-30. Issue: `001 go to top and readable boxes.md`.

## 1. Context & Goal

Three changes of the formatted view, in one PR.

- A button "Go to top" jumps to the first line. It flashes when another program changes that line.
- A button "Go to new text" steps through the places that another program changed.
- Every text of a PlantUML drawing is readable in a light and in a dark theme.

Decided by the user on 2026-12-30:

- "Go to top" moves the view and the cursor. It shows only while the first line is not visible, in every document. No new shortcut key.
- Both buttons stand where "Send" stands: in the toolbar while it shows, else floating in the lower right corner.
- "Go to new text" goes to the next changed place at each click and marks it for 2 seconds. After the last place it starts again at the first one. It goes away only with a new round or when the view is closed.
- After a new round "Go to new text" does not show until the user has seen the first line and more new text comes. "Go to top" flashes, also when the heading of the round is not in the first line.
- The tick of "Send" and spaces at line ends are no new text. Text that the user types in another view of the document is.
- Graspmark recolours every text that is hard to read, also a colour of the author, in both themes.
- The `graspmark` skill tells Claude to give a text colour with every background colour.

Decided by Claude, approved by the user on 2026-12-30:

- A new round is an outside change that changes the first `# ` heading of the document (the first match of `/^# .*$/m`, as the sound for a round uses it).
- A change of the first line alone adds no place for "Go to new text", because "Go to top" shows it.
- A click on "Go to new text" moves the cursor there too.
- A text outside every shape is checked against `#1e1e1e` in a dark theme and `#ffffff` in a light one.
- A text on a gradient background stays as PlantUML drew it.

Not part of this: a shortcut key, marking changed words, the outline of the document.

## 2. Affected Files

- `src/editor/jumps.js` (new): the two buttons, the changed places, the mark.
- `src/editor/editor.js`: hands outside changes to `jumps.js`.
- `src/editor/toolbar.js`, `src/editor/corner.js`: place the buttons beside "Send".
- `src/editor/styles.css`: flash and mark.
- `src/editor/readableDrawing.js` (new): the colour rule.
- `src/editor/diagramWorker.js`: applies it to a finished drawing.
- `src/editor/diagramFrame.js`: passes the colour rule to the worker as text.
- `src/editor/arrival.js`: the mark for 2 seconds, used by `jumps.js`.
- `claude-plugin/skills/graspmark/SKILL.md`: the colour rule for Claude.
- `test/features/View.feature` (also `View.ToolbarHidden`), `test/features/Diagram.feature` (also `Diagram.NothingRuns`) and their steps, `.doc/rules-overview.md`.

## 3. Architecture & Data Flow

**Buttons.** `jumps.js` owns a state field with the changed places. A place is a range of lines; CodeMirror maps it through later edits. `join` in `editor.js` receives every change that this view did not make, also the tick of "Send". It passes on only `changes`, not `kept`, and only if more than the done box and spaces at line ends changed. A place is the new text of such a change; a deletion alone is no place. "Next" is the first place below the one shown last, in the order of the text. The mark is the one of `arrival.js`. The buttons are two DOM elements that move between toolbar and corner, as the "Send" button does, through `changeLayout`, so a button that hides while it has the focus gives it to the text.

Order in the toolbar: "Go to new text", "Go to top", "Hide toolbar", "Send". In the corner: "Go to new text", "Go to top", "Send", "Show toolbar".

**Colour rule.** It runs inside the sandboxed diagram frame, on the SVG that the engine returns. For each `<text>` it mixes the colours of the filled shapes before it that hold the middle of the text, by their alpha, on top of the assumed background. If the contrast is below 4.5 to 1, it sets `#000000` or `#ffffff`, the one with more contrast. It sets only the property `fill` of the `style` and leaves the `fill` attribute, because `diagramResult.js` reads `fill="#FF0000"` to find an error of PlantUML.

`diagramFrame.js` puts the rule into the frame as text, so it is one function that uses nothing from outside of itself. It measures a copy that holds only groups, shapes and texts, and takes it out again in the same step (`finally`). It reads the size and the colour of each shape once, and tests a shape only if the point is in its box.

A trial on 2026-12-30 ran this rule in Chromium on component, sequence, state, class, mind map, Gantt, Salt and activity diagrams. Boxes with a light background became readable, other texts stayed. The activity sample used an outdated colour syntax, so it proves nothing about coloured activities.

## 4. Edge Cases & Risks

- The rule needs the sizes of the texts. The hidden frame lays them out (checked on 2026-12-30).
- The SVG enters a DOM for the measurement. Nothing in it may run or load. It is parsed as XML, and the page policy of the frame stays as it is.
- A failure of the rule keeps the drawing as PlantUML made it. An SVG that is not valid XML (`parsererror`), and a rule that needs more than 1 second, count as a failure.
- 1200 classes with four fields each take at most 0.5 seconds more. Measure it.
- A fill that is no plain colour stays as it is. The engine wrote none in the trials of the review, so this has no example.
- A place that the user deletes is dropped. With no place left, "Go to new text" hides.
- A further outside change adds places. Overlapping places are joined.
- With reduced motion set in the system, "Go to top" is marked without flashing.
- Timers of the mark and of the flash end with the editor.

## 5. Verification Strategy: Rules & Examples

| Rule ID | New / Changed | Examples (input → expected) | Feature file |
|---|---|---|---|
| `View.GoToTop` | New | first line out of view → button shows; click → line 1 visible, cursor at the start; first line visible → no button; toolbar hidden → button in the corner; pressed with Enter, then "x" typed → "x" at the start | `View.feature` |
| `View.TopChangeFlashes` | New | line 1 out of view, another program changes it → button flashes, stays marked; heading in line 3 changed → flashes; click → mark gone; the user types in line 1 → no flash | `View.feature` |
| `View.NewTextReached` | New | two places changed → first click to the first, second to the second, third to the first; new `# ` heading → no button; heading and questions written in two steps → no button; only line 1 changed → no button; "Send" → no button; own typing → no button | `View.feature` |
| `Diagram.TextReadable` | New | dark theme, box `#FFD9D9` → dark text; light theme, box `#225588` → white text; coloured Gantt task → dark text; transparent box in a light theme → unchanged; readable author colour → unchanged; unreadable author colour → changed; PlantUML error → still shown as error | `Diagram.feature` |

Rule descriptions:

```gherkin
Rule: View.GoToTop
  While the first line is out of view, the button "Go to top" shows. One click shows the first line and puts the cursor at its start.

Rule: View.TopChangeFlashes
  When another program changes the first line or the first `# ` heading while the first line is out of view, "Go to top" flashes three times and stays marked until the user sees the first line.

Rule: View.NewTextReached
  After the text was changed outside this view, the button "Go to new text" shows. Each click goes to the next changed place and marks it for 2 seconds. After the last place it starts again. A new round removes the button. The tick of "Send" is no new text.

Rule: Diagram.TextReadable
  Every text of a drawing contrasts at least 4.5 to 1 with the plain colour behind it. Text that already does so keeps its colour. If Graspmark cannot check a drawing, it shows it as PlantUML drew it.
```

Manual check: yes. Build the `.vsix`, use the test copy of VS Code, a script that writes a next round into a question file, and a file with diagrams, in a light and a dark theme.

## 6. Diagrams

```plantuml
@startuml
participant "Other program" as P
participant "editor.js" as E
participant "jumps.js" as J
actor User
P -> E : new text of the file
E -> J : outside changes
alt first heading changed
  J -> J : drop all places,\nnone until line 1 is seen
else line 1 was seen since the last round
  J -> J : add places
end
opt line 1 or first heading changed,\nline 1 out of view
  J -> User : "Go to top" flashes
end
User -> J : click "Go to new text"
J -> User : next place, marked for 2 s
@enduml
```

```plantuml
@startuml
participant "page" as A
box "sandboxed frame"
participant "diagramWorker.js" as W
participant "readableDrawing.js" as R
end box
participant "diagramFrame.js" as F
F -> W : starts the frame with the\nworker and the rule as text
A -> W : draw(source, dark)
W -> W : PlantUML makes the SVG
W -> R : SVG, dark
R --> W : SVG with readable texts
W --> A : drawn
@enduml
```
