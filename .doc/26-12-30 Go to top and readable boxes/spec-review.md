# Spec review: go to top, new text, and readable diagram text

Reviewed on 2026-12-30: `spec.md` (approved, round 4) against `main` at `d4099f5`. There is no implementation yet.

## Summary and verdict

**Needs changes before Phase 2.** The goal and the design hold. One finding is of high severity, six are medium, and five are low.

- The buttons: the spec counts every outside change as one by another program. The page also gets the tick of "Send" and the typing in another view as outside changes (F1). Two orders of events give a wrong or a missing signal (F4, F6).
- The colour rule: it cannot be a module that `diagramWorker.js` imports (F2). As written, it leaves the bars of a Gantt chart unreadable (F3). The algorithm of the trial makes a large diagram fail that is drawn today (F5).
- Security: the policy of the frame held in my trial. Two small additions make the design safer (F9).
- The open question of section 4, whether the hidden frame lays out text, is answered: it does. See "Checked and fine".

"Trial" below means my own check on 2026-12-30: `dist/diagramEngine.js` in a frame with the sandbox, the size, the `visibility: hidden` and the policy of `diagramFrame.js`, inside a page with the script, style and image rules of `pageHtml.ts`, in Playwright's Chromium.

## Findings

### F1 (high, fixed): "Send" itself and the user's typing in another view count as text of another program

- **Where:** `spec.md:45`, "`join` in `editor.js` already receives the changes of another program".
- **Proof:** `join` receives every change that this view did not make. `sendDocument` ticks the box with `view.changeText` (`src/sending.ts:37`), which goes to `changeByHost` (`src/documentSync.ts:110`). That change has no author, so `documentChanged` calls `changedOutside` for every view (`src/documentSync.ts:84-87`), also for the one that sent.
- **Input that goes wrong:**
  - The user clicks "Send". After the countdown `[ ]` becomes `[x]`, and "Go to new text" shows and leads to the done box. This happens at every "Send".
  - The user types in one of two views side by side, or in the plain text editor. The formatted view beside it shows "Go to new text" for the user's own words. The example "own typing → no button" fails there.
  - The user saves, and VS Code trims spaces (`test/features/View.feature`, `View.OutsideChangeShown`, "A save that trims spaces changes several places at once").
- **Also:** `kept` in `join` holds the user's own lines, with the same annotation `received` (`src/editor/editor.js:250-254`). `jumps.js` must take only `changes`, not every transaction with `received`.
- **Proposal:** skip a change without new text. `OutsideText.hasNewText` already says whether more than the done box changed (`src/editor/pageText.ts:101`). Skip changes of spaces at line ends too. For the second view and the plain text editor the user decides: accept the button there and say so in the rule, or let the host tell the page who made the change. The second way adds `src/messages.ts`, `src/pageSync.ts` and `src/documentSync.ts` to section 2. I recommend the first: it is much smaller.

### F2 (medium, fixed): `diagramWorker.js` cannot use a module, and `diagramFrame.js` is missing in section 2

- **Where:** `spec.md:38-39`.
- **Proof:** `diagramFrame.js:23` puts the worker into the frame as text, `(${worker})();`. The comment in `diagramWorker.js:2-3` says that it "can use nothing from outside of the function". An imported `readableDrawing` is a name that does not exist in the frame. The `try` in `diagramWorker.js:55-65` does not cover the callback for certain, so the result is an error message or no answer until the limit of 10 seconds.
- **Proposal:** `readableDrawing.js` exports one function that needs nothing from outside of itself, also no constant or helper of its module. `diagramFrame.js` passes it to the worker as text, for example `(${worker})(${readableDrawing});`. Add `src/editor/diagramFrame.js` to section 2, and the limit to section 3.

### F3 (medium, fixed): A transparent shape counts as the background

- **Where:** `spec.md:47`, "the topmost filled shape before it that holds the middle of the text".
- **Proof (trial):** a Gantt task with `is colored in #FFD9D9` gives two shapes behind its text: `rect #FFD9D9`, and on top of it `rect #00000000`. By the text of the spec the background is black, white text on it has 21 to 1, and the text stays white on `#FFD9D9`. In a light theme, black text on a box with `#transparent` (also `#00000000`) would become white on a white page.
- **Why the trial of the spec did not show it:** `trial.mjs` skips each colour with an alpha below 0.5. The spec does not say so.
- **Also open:** a half transparent box. `rectangle "Half" as b #FFFFFF80` comes out with `fill="#FFFFFF80"`.
- **Proposal:** mix the colours of the shapes from the bottom to the top, by their alpha, starting with the assumed background. A fully transparent shape then changes nothing, and no limit such as 0.5 is needed. Add a Gantt example to `Diagram.TextReadable`.

### F4 (medium, fixed): A round that is written in several steps shows "Go to new text" after all

- **Where:** `spec.md:18` ("After a new round 'Go to new text' does not show") and the diagram, `spec.md:99-103`.
- **Input that goes wrong:** Claude changes the heading with one edit and the questions with a second one. The first change drops all places. The second one leaves the heading alone, so it adds places, and the button shows for the new round.
- **Proof that it happens:** only changes within 50 ms are put together (`src/pageSync.ts:5`, `COLLECT_MS`). The sound for a new round has the same problem, and `src/questionBell.ts:28-29` waits until the text has stayed the same for 1000 ms, because "a program can write a file in several steps".
- **Proposal:** after a new round, changes add no places until the text has stayed the same for a time. Two edits of Claude can be many seconds apart, so 1 second does not cover all cases. A simpler rule that covers them: after a new round, no change adds places until the user has seen the first line. "Go to top" is marked for that time anyway. The user decides.

### F5 (medium, fixed): The time of the colour rule counts against the limit of 10 seconds

- **Where:** `spec.md:55-56`. "A failure of the rule keeps the drawing" does not hold for a slow rule, and "must not become noticeably slower" names no number.
- **Proof (trial):** 1200 classes with `#FFD9D9` and four fields each, 7200 texts. PlantUML needs 1.0 s. The algorithm of `trial.mjs` needs another 13.8 s, because it checks each text against each shape before it. `diagramFrame.js:84` (`LIMIT_MS`) stops the frame after 10 s, so a diagram that is drawn today becomes the error "PlantUML did not finish in 10 seconds".
- **Proposal:** read the size and the colour of each shape once, and call `isPointInFill` only if the point is in the box of the shape. The same diagram then needs 0.1 s (trial). Write a number into section 4, for example at most 0.5 s for this diagram, and let the rule give up after 1 s and return the drawing of PlantUML.

### F6 (medium, fixed): A new round gives no signal at all if its heading is not in the first line

- **Where:** `spec.md:18` says that "Go to top" flashes after a new round. The rule `View.TopChangeFlashes` and the diagram (`spec.md:104`) flash only when the first line changes.
- **Input that goes wrong:** a question file with front matter, a comment or a note above the heading. The new round changes line 5, `# Questions, round 2`. All places are dropped, and the first line is the same. The user sees neither button change.
- **Proof that the heading can be elsewhere:** the skill defines it as "the first line that begins with `# `" (`claude-plugin/skills/graspmark/SKILL.md:68`), and `src/questionBell.ts:47` finds it in any line.
- **Also:** that pattern takes `# install` in a code block for a heading. The spec should say whether the page uses the same definition. I recommend the same one, `/^# .*$/m`, so that sound and buttons agree on what a round is.
- **Proposal:** "Go to top" flashes when the first line **or** the first `# ` heading changes while the first line is out of view.

### F7 (medium, fixed): Existing rules and tests about the buttons are not in section 2

- **Where:** `spec.md:16` and `spec.md:41`. "Where 'Send' stands" names no order of the buttons.
- **Proof:** these examples go red or need new words:
  - `View.ToolbarHidden`, "The button is left of the scroll bar, and the last line is above the button": 100 lines, the cursor at the end, then "only 'Show toolbar' floats over the text". "Go to top" floats there too.
  - `test/features/steps/Send.steps.ts:316` expects `Hide toolbar` and `Send` as the last two buttons of the toolbar, so a new button between them, or behind "Send", breaks it. `Send.steps.ts:322` expects exactly "Send" and "Show toolbar" in the corner.
  - `View.ToolbarHidden` says that "Hide toolbar" is at the right end.
- **Proposal:** name the order. In the toolbar: "Go to new text", "Go to top", "Hide toolbar", "Send". In the corner: "Go to new text", "Go to top", "Send", "Show toolbar". This order keeps all rule texts, and `corner.js:50` goes on working, because it needs "Show toolbar" as the last button. Add the changed scenario of `View.ToolbarHidden`, and the generated `.doc/rules-overview.md`, to section 2. Say what happens in a narrow view: four floating buttons do not wrap (`styles.css`, `.graspmark-corner`).

### F8 (low, fixed): `#111111` and `#ffffff` do not always reach 4.5 to 1

- **Where:** `spec.md:47` against the rule `Diagram.TextReadable`, "at least 4.5 to 1".
- **Proof (calculated):** on `#777777` white has 4.48 and `#111111` has 4.22. On `#D9480F` it is 4.30 and 4.39. With `#000000` it is 4.69 and 4.88. With black and white one of the two always reaches 4.58 or more.
- **Proposal:** use `#000000` in the rule. The reason for `#111111` is that PlantUML turns black text white in a dark theme. It does not apply here, because the drawing is finished. The advice for Claude in `SKILL.md` keeps `#111111`.

### F9 (low, fixed): The measuring needs a closer description, and no rule covers it

- **Where:** `spec.md:54-55`.
- **Proof (trial):** I put hostile SVGs into the frame. A script, `onload`, `onerror`, `onbegin`, an image, a style sheet, a font and an inner frame: nothing ran, and no request left the browser. Two things still had an effect:
  - `<meta http-equiv="refresh">` inside `foreignObject` ended the page of the frame. The policy blocked its address, but the engine was gone.
  - A `<style>` inside the SVG applies to the whole frame. `text{display:none}` made every text 0 wide.
- I saw no way to bring such elements through PlantUML: an SVG sprite with a script and `onclick` did not come out. So this is a second line of defence.
- **A failure without an exception:** for an SVG that is not valid XML, such as the one with U+0008 in `Diagram.ErrorShown`, `DOMParser` returns a document with `parsererror` and throws nothing. Without a check, the frame would send that document back, and the message "The drawing cannot be shown." could change.
- **Proposal:** measure a copy that holds only `g`, `rect`, `path`, `polygon`, `ellipse`, `circle` and `text`. Put it in, measure and take it out in one step without waiting, with `finally`. Set only the property `fill` of the style, because the texts already have `style="white-space: pre"`. Treat `parsererror` as a failure. Add an example to `Diagram.NothingRuns`.

### F10 (low, fixed): The decision about gradients has no case, and the rule text knows no exception

- **Where:** `spec.md:28` against `spec.md:84`, "Every text of a drawing".
- **Proof (trial):** `rectangle "Grad" as a #FFD9D9/D9F2D9`, also with `|`, `-` and `\`, and `#red|green`: the engine of this version writes no `linearGradient`, only the first colour as a plain `fill`. So the text on it is recoloured like any other, and no test can show the decision with these sources. Other kinds of diagram were not tried.
- **Proposal:** keep the decision as a fallback for a `fill` that is no plain colour, and say that it has no example. Add the exceptions to the rule text: a background that is no plain colour, and a failure of the colour rule.

### F11 (low, fixed): "Place" is not defined exactly enough to test

- **Where:** `spec.md:45`, `spec.md:57-58`.
- **Open cases:**
  - The other program only deletes lines. Is that a place? Recommended: no, there is no new text.
  - The first line and another one change together. Is the first line a place too? Recommended: no, as in the decision for the first line alone.
  - A further change adds a place while the user steps through. Recommended: "next" is the first place below the one shown last, in the order of the text.
  - The place is inside a drawn diagram or a table. The cursor in a diagram makes the view show the source instead of the drawing (`diagrams.js:289`). Recommended: accept that, and add it to section 4, or put the cursor in the line above the block.
- **Simpler:** `src/editor/arrival.js` already marks a line for 2 seconds and ends its timer with the editor (`COLOURED_MS`, `arrivedAt`). Use it instead of a second mark, and name it in section 2. If the whole place gets the mark and not only its first line, `arrival.js` changes.

### F12 (low, fixed): "Go to top" hides itself while it has the focus

- **Where:** section 4 does not mention it.
- **Input that goes wrong:** the user presses "Go to top" with the Enter key. The first line comes into view, the button hides, and the focus goes nowhere, so the next typed letter is lost. `View.ToolbarHidden` has a rule example for the same problem: "The text gets the focus when the pressed button goes away".
- **Proposal:** show and hide both buttons through `changeLayout` in `editor.js:116`, as "Send" does. Add one example with the Enter key to `View.GoToTop`.

## Proposed spec changes

For the case that the user accepts the recommendations. The rule texts are proposals only; their wording stays with the user.

Section 1 (F4, F6):

```diff
-- After a new round "Go to new text" does not show. "Go to top" flashes.
+- After a new round "Go to new text" does not show until the user has seen the first line and more new text comes. "Go to top" flashes, also when the heading of the round is not in the first line.
```

Section 2 (F2, F7, F11):

```diff
+- `src/editor/diagramFrame.js`: passes the colour rule to the worker as text.
+- `src/editor/arrival.js`: the mark for 2 seconds, used by `jumps.js`.
-- `test/features/View.feature`, `test/features/Diagram.feature` and their steps.
+- `test/features/View.feature` (also `View.ToolbarHidden`), `test/features/Diagram.feature` (also `Diagram.NothingRuns`) and their steps, `.doc/rules-overview.md`.
```

Section 3 (F1, F2, F3, F7, F8, F9):

```diff
-`join` in `editor.js` already receives the changes of another program. It passes them on.
+`join` in `editor.js` receives every change that this view did not make, also the tick of "Send". It passes on only `changes`, not `kept`, and only if more than the done box and spaces at line ends changed. Text that the user types in another view of the document counts as new text here.
+Order in the toolbar: "Go to new text", "Go to top", "Hide toolbar", "Send". In the corner: "Go to new text", "Go to top", "Send", "Show toolbar".
```

```diff
-For each `<text>` it takes the topmost filled shape before it that holds the middle of the text, else the assumed background. If the contrast is below 4.5 to 1, it sets `#111111` or `#ffffff`, the one with more contrast. It writes a `style` and leaves the `fill` attribute,
+For each `<text>` it mixes the colours of the filled shapes before it that hold the middle of the text, by their alpha, on top of the assumed background. If the contrast is below 4.5 to 1, it sets `#000000` or `#ffffff`, the one with more contrast. It sets only the property `fill` of the `style` and leaves the `fill` attribute,
+`diagramFrame.js` puts the rule into the frame as text, so it is one function that uses nothing from outside of itself. It measures a copy with only groups, shapes and texts, and takes it out again in the same step.
```

Section 4 (F5, F9, F12):

```diff
-- The rule needs the sizes of the texts, so the SVG must be laid out. A hidden frame may report size 0. The first implementation task checks this.
+- The rule needs the sizes of the texts. The hidden frame lays them out (checked on 2026-12-30).
-- A failure of the rule keeps the drawing as PlantUML made it.
+- A failure of the rule keeps the drawing as PlantUML made it. An SVG that is not valid XML, and a rule that needs more than 1 second, count as a failure.
-- A drawing with thousands of texts must not become noticeably slower. Measure it.
+- 1200 classes with four fields each take at most 0.5 seconds more.
+- A button that hides while it has the focus gives the focus to the text.
```

Section 5, rule texts (F1, F4, F6, F10):

```diff
 Rule: View.TopChangeFlashes
-  When another program changes the first line while it is out of view, "Go to top" flashes three times and stays marked until the user sees the first line.
+  When another program changes the first line or the first `# ` heading while the first line is out of view, "Go to top" flashes three times and stays marked until the user sees the first line.

 Rule: View.NewTextReached
-  After another program has changed the text, the button "Go to new text" shows. Each click goes to the next changed place and marks it for 2 seconds. After the last place it starts again. A new round removes the button.
+  After the text was changed outside this view, the button "Go to new text" shows. Each click goes to the next changed place and marks it for 2 seconds. After the last place it starts again. A new round removes the button. The tick of "Send" is no new text.

 Rule: Diagram.TextReadable
-  Every text of a drawing contrasts at least 4.5 to 1 with what is behind it. Text that already does so keeps its colour.
+  Every text of a drawing contrasts at least 4.5 to 1 with the plain colour behind it. Text that already does so keeps its colour. If Graspmark cannot check a drawing, it shows it as PlantUML drew it.
```

Section 5, further examples: "Send" → no "Go to new text"; heading and questions written in two steps → no button; heading in line 3 changed → "Go to top" flashes; "Go to top" pressed with Enter, then "x" typed → "x" is at the start; a coloured Gantt task → dark text; a transparent box in a light theme → text unchanged.

## Checked and fine

- **Hidden frame:** `getBBox` and `isPointInFill` give real sizes in the sandboxed frame of 1 by 1 pixel with `visibility: hidden`. `styles.css` says the same: "Not `display: none`: PlantUML measures its texts there". The first implementation task can go.
- **Errors of PlantUML:** `diagramResult.js:21` looks for `fill="#FF0000"` in the attributes, so a colour in `style` does not disturb it. The first two texts, which tell an error from a drawing, stay as they are.
- **Background of a text (`<back:...>`):** the engine draws it as a `rect` before the text, so the rule sees it.
- **Coloured activities:** the open point of `spec.md:49`. With the class syntax `:red step; <<red>>` the box is a `rect #FFD9D9` with a white text, so the rule covers it.
- **Kept results:** `diagrams.js:36` keeps them by theme and source, so a change of the theme draws and recolours again.
- **Loading:** `load` in `editor.js:223` makes a new state from `extensions`, so a state field of `jumps.js` starts empty and needs no reset.
- **Diagrams in `spec.md`:** both are drawn without an error. After F4 and F6 the first one needs the new conditions, and after F2 the second one needs `diagramFrame.js`.

## Not checked

- Nothing ran inside a real VS Code. All trials used Playwright's Chromium.
- `npm test`, `npm run lint` and `test:all` did not run, because there is no code of the feature.
- The hostile SVGs went directly into the frame. I did not search the engine for a source that produces such elements, beyond one SVG sprite and one `javascript:` link.
- Text that is turned or moved by a `transform`: none came up in the diagrams that I tried, and I did not look for a kind that has it.
- The colours of high contrast themes, and of themes whose background is far from `#1e1e1e` or `#ffffff`.
- How the flash looks, and whether the toolbar wraps to a second line when a button shows.
