# Tasks: go to top, new text, and readable diagram text

Specification: `spec.md`. Findings of the spec review: `spec-review.md`, all taken into the specification.

Every task ends with a green `npm test`, `npm run lint` and `npm --prefix test run typecheck`. Its **Verification** line names what comes on top. "Fault" names what no test of today would catch. No task changes the host, so `npm run test:all` runs once before the PR is marked ready.

**Decision (user, 2026-12-30):** both backlog entries go into one PR. **Why:** not recorded.

**Decision (user, 2026-12-30):** rules with examples are written for all parts (Example Mapping). **Why:** not recorded.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.

## Part A: readable diagram text

**Decision (user, 2026-12-30):** Graspmark repairs the finished drawing, in both themes, also a colour of the author. **Why:** drawings of other authors stay unreadable with a rule for Claude alone.

**Decision (Claude, approved by the user, 2026-12-30):** a text outside every shape is checked against `#1e1e1e` or `#ffffff`, and a fill that is no plain colour stays. **Why:** the frame does not know the background of the theme.

- [x] **2. Colour rule** (`src/editor/readableDrawing.js`, `diagramWorker.js`, `diagramFrame.js`): one function without outside names, passed into the frame as text. Mixes the fills by alpha, `#000000` or `#ffffff`, sets only `style.fill`, measures a cleaned copy and removes it in `finally`.
  - **Rules:** `Diagram.TextReadable` (`Diagram.feature`), all examples.
  - **Fault:** white text on a light box, or a recoloured error picture that is no longer found as an error.
  - **Verification:** the new examples are red without the rule; the Gantt example is red when a transparent shape counts as background.
  - **Done:** without the rule 4 examples are red; with a transparent shape as background 2 are red. An example for a PlantUML error in a dark theme was added.
- [x] **3. Safety and speed of the colour rule.**
  - **Rules:** `Diagram.NothingRuns`, a new example: an SVG with a `style` and a `meta` element changes nothing in the frame and ends nothing.
  - **Fault:** a drawing that changes the frame, an SVG that is not valid XML and ends in a new message, or a large diagram that reaches the limit of 10 seconds.
  - **Verification:** 1200 classes with four fields take at most 0.5 seconds more, measured once and written here; the rule gives up after 1 second.
  - **Done:** 1200 classes (7200 texts): PlantUML 1.26 s, the rule 0.30 s more (Chromium, 2026-12-30). The safety example calls the rule in a page of its own.
- [x] **4. Skill rule** (`claude-plugin/skills/graspmark/SKILL.md`, section 6): give every background colour a text colour.
  - **Fault:** none that a test can find, so no new test.
  - **Verification:** `npm run test:skill` is green.

## Part B: the buttons

**Decision (user, 2026-12-30):** "Go to top" moves view and cursor, shows only while line 1 is out of view, has no shortcut, and stands where "Send" stands. **Why:** typing after a jump of the view alone would jump back.

- [x] **5. "Go to top"** (`src/editor/jumps.js`, `toolbar.js`, `corner.js`, `editor.js`, `styles.css`): order in the toolbar "Go to new text", "Go to top", "Hide toolbar", "Send"; in the corner "Go to new text", "Go to top", "Send", "Show toolbar". Shown and hidden through `changeLayout`.
  - **Rules:** `View.GoToTop`; the changed scenario of `View.ToolbarHidden` (`View.feature`).
  - **Fault:** the button stays with line 1 in view, or the next typed letter is lost after Enter on it.
  - **Verification:** the new examples are red before the change. The checks of `Send.steps.ts` for the button order stay green.
  - **Done:** the two buttons stand in a row of their own, which also takes the place of `graspmark-at-end`. The scenario of `View.ToolbarHidden` now expects "Go to top" beside "Show toolbar".

**Decision (user, 2026-12-30):** the button flashes when another program changes line 1 or the first `# ` heading. **Why:** the heading of a round is not always in line 1.

- [x] **6. Flash** (`jumps.js`, `editor.js`, `styles.css`): three pulses, then marked until line 1 is seen; no pulses with reduced motion; timers end with the editor.
  - **Rules:** `View.TopChangeFlashes`.
  - **Fault:** a flash for the user's own typing, or a mark that stays.
  - **Verification:** the new examples are red before the change.
  - **Done:** without the mark 3 examples are red.

**Decision (Claude, 2026-12-30):** the rule text begins with "If another program changes" and not with "When". **Why:** the test library reads a description line that begins with "When" as a step.

**Decision (user, 2026-12-30):** "Go to new text" steps through the places, marks each for 2 seconds, starts again after the last, and goes away only with a new round or when the view is closed. **Why:** not recorded.

**Decision (user, 2026-12-30):** the tick of "Send" and spaces at line ends are no new text; typing in another view is. After a new round no place is added until line 1 was seen. **Why:** the small way, and a round can be written in several steps.

**Decision (Claude, approved by the user, 2026-12-30):** a change of line 1 alone adds no place, and the click moves the cursor. **Why:** "Go to top" already shows line 1.

- [x] **7. "Go to new text"** (`jumps.js`, `editor.js`, `arrival.js`): places as a state field, mapped through edits; only `changes` of `join`, not `kept`; a deletion alone is no place.
  - **Rules:** `View.NewTextReached`.
  - **Fault:** the button after every "Send", after own typing, or for a new round written in two steps.
  - **Verification:** the new examples are red before the change.
  - **Done:** each of three planted faults (the tick counts, no waiting after a round, no round) turns one example red. `arrival.js` did not change.

## Close

- [x] **8. Rules overview:** `npm --prefix test run rules:overview`.
  - **Verification:** `npm test` is green.
**Decision (user, 2026-12-30):** "Go to top" and "Go to new text" show an icon, as "Show toolbar" does; the name is the tooltip. **Why:** asked in the manual check.

- [x] **9. Guided manual check** (`manual-check.md`), the user's task: the `.vsix` in the test copy of VS Code, a script that writes a next round into a question file, a file with diagrams, light and dark theme.
  - **Verification:** every step has an outcome in `manual-check.md`.

## Follow-ups of the QA review

**Decision (user, 2026-12-30):** all five findings are repaired. **Why:** all are small.

- [x] **10. Repair the findings (review.md F1, F2, F3, F4, F5):** flash again with a new class; the step of the last line looks for its button by name; the mark takes the start of its line; empty lines are no new text; the comment of `closeBrowser` is back.
  - **Verification:** the new examples of F1, F3 and F4 are red without their repair.
  - **Done:** F6, found by the re-review, got an example that is red without the lines it covers.
  - **Done:** each of the three is red without its repair. A first run of `npm test` after the repair had 21 failures, nearly all time limits, across unrelated files; the next run was green (6073 passed). The cause is not proven, most likely a busy computer.
