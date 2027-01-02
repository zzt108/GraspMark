# Check of diagrams without a skill: tasks

Spec: `spec.md`. Review: `spec-review.md`. Fast tests: `npm test`. Skill tests: `npm run test:skill`. Slow tests: `npm run test:all` (only before the PR is ready, or when the user asks).

Clean baseline (2027-01-02, before the first change of code): `npm run lint` and `npm test` green, no failure. The slow tests did not run.

Batches, one subagent each, one after another: A = task 1, B = tasks 2 to 5, C = tasks 6 to 8, D = tasks 9 and 10. Task 11 stays in the main session.

**Decision (user, 2027-01-02):** the page "Work" shows the number of the question file, as `GraspMark-1: …`; the first file is 1, and a work without a question file has no number. It is part of this PR, with a commit of its own. **Why:** the user wants to see which file belongs to a work.

**Decision (user, 2027-01-02):** the page "Work" as a dashboard is a feature of its own, directly after this one. **Why:** not recorded.

- [x] **1. The number of the question file** (`src/questionNumber.ts` in the place of the two copies in `src/bridge/project.ts` and `src/spokenSignal.ts`; `src/works.ts`, `src/workPage.ts`, `src/workPicture.ts`). Rule `Work.FileNumbered` in `Work.feature`; the expected values of the other rules get the number, as `spec.md` §5 says. Fault: two works of one project look the same, or a work with only a stage gets a number. Own commit.
  - **Verification:** `npm test` green; the new examples red without the number; the order of the works is unchanged.

**Decision (user, 2027-01-02):** every text in the yellow warning box of PlantUML counts as an error. **Why:** a search for the word "deprecated" misses warnings, and finds the word in correct diagrams (spec-review.md F3).

**Decision (Claude, approved by the user, 2027-01-02):** the warning box is recognised by its two colours and its border too, not only by the form of its text; if a warning quotes only a sign such as `{`, its fault gets the first line of the diagram. **Why:** a correct mind map in monospace of size 10 has texts of the same form, and a single sign can stand in any line.

- [x] **2. One reader for the answers of PlantUML** (`src/diagramResult.ts`, moved from `src/editor/diagramResult.js`; new: the texts of the warning box). The editor, `scripts/editorBuild.ts` and `test/support/ownDiagrams.check.ts` use it (spec-review.md F3, F10). Fault: a second warning is lost, or a correct diagram with the word "deprecated" has a fault.
  - **Verification:** `npm test` and `npm run check:page` green; `test/support/diagramResult.test.ts` has both cases.
- [x] **3. Find the diagrams** (`src/bridge/diagrams/findDiagrams.ts`): top-level closed fences through `@lezer/markdown`, with the line in the file (spec-review.md F11). Unit tests. Fault: a wrong line with Windows line ends, or a block inside a longer fence is checked.
  - **Verification:** `npm test` green.

**Decision (user, 2027-01-02):** strategy, registry and adapter as patterns. **Why:** Mermaid follows later and needs a checker of its own.

- [x] **4. The checker for PlantUML** (`checkers.ts`, `plantUml.ts`, `browserStandIn.ts` in `src/bridge/diagrams/`): fault, line and reason as in `spec.md` §3; included files through `readInclude`, limited by the nearest folder with `.git`; a failure of the stand-in is no fault of the diagram (spec-review.md F2, F7, F12). One test checks all diagrams of the repository and the further kinds of `spec.md` §4. Fault: a new engine needs more than the stand-in offers.
  - **Verification:** `npm test` green; with one function of the stand-in removed, the test is red.
- [x] **5. The worker and its limits** (`checkFile.ts`, `src/bridge/main.ts`): 10 s for a diagram, 30 s for a file, 1 GB, all as parameters; a silent console; the check of the version (spec-review.md F6, F8). Fault: a diagram without end blocks the bridge, or a text of the engine gets into the protocol.
  - **Verification:** `npm test` green, with the built `dist/bridge.js` and not only with the sources.
**Decision (Claude, 2027-01-02):** beside a current bridge, only the size of a file tells whether it is damaged. **Why:** else each start of VS Code reads 5.5 MB. Replaced by the next one.

**Decision (user, 2027-01-02):** Graspmark compares the whole content of the files beside the bridge. **Why:** not recorded.

- [x] **6. The copy of the bridge has the engine** (`src/bridgeCopy.ts`): engine, emoji and licence before the bridge; a missing or different file is copied again. Rule `Bridge.OwnCopyKept` (changed) (spec-review.md F5). Fault: a current bridge without an engine stays without it.
  - **Verification:** `npm test` green.

**Decision (user, 2027-01-02):** `hand_over` refuses a question file with a wrong diagram; there is no separate MCP tool. **Why:** a tool of its own costs tokens in every session, and the hook and `hand_over` cover the same files.

- [x] **7. `hand_over` checks the diagrams** (`src/bridge/handOver.ts`, `answers.ts`, the description in `server.ts`). Rule `Bridge.DiagramsChecked`. Fault: a wrong diagram reaches the user, or a broken check blocks every question. This is also the check for the bug class of the backlog entry "`hand_over` lets a diagram with a warning through".
  - **Verification:** `npm test` green; the examples with a wrong diagram are red without the check.

**Decision (user, 2027-01-02):** a hook of Claude Code checks each Markdown file after it was written, and "Set up Claude Code" installs it. **Why:** it works without a skill, and a correct diagram costs no tokens.

- [x] **8. The command `check-edit`** (`src/bridge/claudeCode/editHook.ts`, `main.ts`). Rule `Bridge.EditChecked`. Fault: a text for a correct file, or the wrong exit code, so that Claude does not get the message.
  - **Verification:** `npm test` green; the test starts `dist/bridge.js` as Claude Code does.

Seen after task 8 (2027-01-02), in four runs of `npm test` with the same product code (114, 138, 140 and 129 seconds):
- The first step of `Bridge.DiagramsChecked` took more than 5 seconds once, because it also built the bridge. Repaired: the build runs before the steps.
- Two older tests were over their time limit once each: the `bash` script with a profile (`CodeBlock.ScriptRuns`), and the closing of the browser in `File.steps.ts`. Nearly all files of these runs were slower, and other programs used the computer. Extra load of our own did not repeat it, so the cause is not proven.

**Decision (user, 2027-01-02):** `jsonc-parser` 3.3.1 (MIT) inserts the entry into the settings. **Why:** every other character of the user's file stays (spec-review.md F1).

**Decision (Claude, approved by the user, 2027-01-02):** an entry for the check that the user has changed counts as installed. **Why:** else Graspmark adds a second one, and each edit is checked twice.

**Decision (Claude, 2027-01-02):** Graspmark adds nothing to settings with comments, an empty file, or a form that it does not know, and names the reason. **Why:** it must not damage a file that it does not understand.

**Decision (user, 2027-01-02):** Graspmark fills an empty settings file, and does not touch the others that it does not understand. This replaces the part about the empty file above. **Why:** not recorded.

**Decision (Claude, approved by the user, 2027-01-02):** a message of its own says that the check is installed. **Why:** the message about the terminal does not cover it, and a failure must be visible.

- [x] **9. Install the hook** (`src/claudeHook.ts`, `src/wholeFile.ts`, `src/setUpClaude.ts`, `src/vsCodeBridge.ts`, `package.json`, the licence text in the package). Rule `Setup.HookInstalled`; `test/support/setUpClaude.test.ts` adjusted as `spec.md` §5 says (spec-review.md F1, F4, F13). Every test uses a home folder of its own. Fault: another setting is lost or reformatted, a link is replaced, or a write that failed is reported as done.
  - **Verification:** `npm test` green; `~/.claude/settings.json` of the user is unchanged after the run.
- [x] **10. Docs** (`docs/user-guide.md` with the minimum version of Claude Code and the removal, `claude-plugin/skills/graspmark/SKILL.md`, `CLAUDE.md`), `npm --prefix test run rules:overview`, and a check of the list of changed files and tests against `spec.md` §2 (spec-review.md F9).
  - **Verification:** `npm test`, `npm run test:skill` and `npm run lint` green.
Seen after task 10 (2027-01-02): one of five full runs of `npm test` had a red example in `CodeBlock.LanguageGuessed` (Python). The three runs after it were green. Probable cause, in older code: `src/editor/codeReader.js` leaves a line plain for good if reading it takes more than 100 ms, so a short stop of the computer is enough. With a limit of 1 ms, the same step fails in all languages. The text of the one red run was not kept, so it is not proven that this was its cause.

**Decision (user, 2027-01-02):** the fault in `codeReader.js` goes into the backlog as a bug of its own, when this feature is closed. **Why:** it is not code of this feature.

- [ ] **11. Guided manual check** (`manual-check.md`, test copy, a configuration folder of its own for Claude Code): "Set up Claude Code" shows the new step; then Claude Code writes a file with an old colour, and Claude gets the message.
  - **Verification:** the user has sent the result of each step.
