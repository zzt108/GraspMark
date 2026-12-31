# Tasks: guided tests, the bridge, and the spoken signal

The details are in [spec.md](spec.md). Every rule and its examples stand in section 5 there.

**Decision (user, 2026-12-31):** the first version leaves out comments, suggestions, unsaved text for Claude, Claude Desktop, the output of a script, and screenshots in a remark. **Why:** they belong to later milestones.

**Decision (user, 2026-12-31):** every task that a program can do in a fixed way belongs to the bridge or the extension, not to Claude. **Why:** the skill is the weak link, because the AI has to interpret it.

## Part 1: the spoken signal

**Decision (user, 2026-12-31):** the signal for a new question is spoken by default, a setting brings the sound file back, and it says the number of the question file. **Why:** the user hears which project and which file waits.

**Decision (Claude, approved by the user, 2026-12-31):** the descriptions of `Sound.NameSpoken` and `Bridge.OutcomeShown` begin with "If" and "After" instead of "When". **Why:** the test runner takes a line that begins with "When" for a step, and then runs none of the tests.

- [x] **1. The spoken text.** New `src/spokenSignal.ts`: name and number from the name of the file, the signs spoken as spaces, the cut after 60 letters. `Rule: Sound.NameSpoken` in `test/features/Sound.feature`, its rows for the text. Fault caught: `GraspMark-dialogue.md` is spoken without a number, or a dash is read aloud.
  **Verification:** `npm test` green; each new example fails without its code.
- [x] **2. The speech, and a silent false player.** `src/questionSound.ts`: speech through PowerShell with the text in an environment variable, and the sound file if it fails. First the false player in `test/support/questionScripts.ts` and the guard in `test/features/steps/Sound.steps.ts` also replace the speech, so that no test speaks. The other rows of `Sound.NameSpoken`. Fault caught: a name that reads like a command runs, or a failed speech leaves silence.
  **Verification:** `npm test` green, and nothing is heard during the run.
- [x] **3. The setting.** `graspmark.questions.signal` in `package.json`, read in `src/vsCodeQuestions.ts` and `src/questionBell.ts`, only the user's value; new text of the setting `soundFile`. `Sound.Chosen` keeps its examples with `signal` `soundFile`. The new wording of `QuestionFile.FinishedTold`. Fault caught: a project turns the speech off for the user.
  **Verification:** `npm test` and `npm run test:skill` green, `npm run lint` without errors.

## Part 2: the bridge

**Decision (user, 2026-12-31):** the bridge talks to the extension directly over `127.0.0.1` with a random port and a token, and it also waits for "Send"; the script stays as a reserve. **Why:** the option with the fewest flaws after the critics, and the user wants the bridge to wait.

**Decision (user, 2026-12-31):** the bridge uses the official MCP SDK, with a pinned version. **Why:** the starting specification plans it.

- [ ] **4. Trial.** A small throwaway server with the SDK, outside of the repository. Questions: does the SDK work with TypeScript 4.5.4 and webpack; does Claude go on by itself when `wait` ends, in the terminal and in the desktop app, also after more than 30 minutes; can Claude work during the second `wait`; does an old `wait` disturb it; is a window of an administrator found. The temporary entry in Claude Code needs the user's yes before. No test: the outcome is a fact about other programs.
  **Verification:** each question has an answer in `facts.md`, and the entry is removed. If Claude does not go on by itself, or the SDK does not work, stop and ask the user.
- [ ] **5. The text of a round.** New `src/questionRound.ts`: state line, heading by its pattern, checks of a file, change of the first line with all other bytes kept. New `src/guidedSteps.ts`: the steps in a text, damaged steps. `Bridge.FileChecked` in the new `test/features/Bridge.feature`. The bell keeps its own condition. Fault caught: a quote in the first line is taken for the state line, or the title counts as a step.
  **Verification:** `npm test` green.

**Decision (user, 2026-12-31):** a dialogue belongs to a piece of work and stays in its file until the work is finished; no file is the main one. The rounds of each pull request begin with 1. **Why:** the user has to know where a dialogue goes on.

- [ ] **6. Place and count.** `src/bridge/`: `place` and `settings`, the memory in `~/.graspmark/rounds/`, `GRASPMARK_HOME`. `Bridge.PlaceKept` and `Bridge.RoundCounted`. Fault caught: a new session overwrites answers that nobody has read, two works get the same file, or Git sees the file.
  **Verification:** `npm test` green, with real files and real Git repositories in a temporary folder.
- [ ] **7. Wait and take.** `src/bridge/`: `wait`, `take`, the writing of the state line. `Bridge.AnswerNoticed`. The bridge becomes a third runner in `test/support/questionScripts.ts` for `QuestionFile.OnlyNewAnswers`, `PauseNoticed` and `TextKept`. Fault caught: a save at the moment of the writing is lost, or a program that empties the file for a moment gives a false pause.
  **Verification:** `npm test` and `npm run test:skill` green.

**Decision (user, 2026-12-31):** a finished file says how the work ended and holds no old questions. A round that was never sent can be finished if the user has not touched the file. "Finished" never stands there while a decision is open. **Why:** no stale content; a finished line before the merge was confusing.

- [ ] **8. Finish.** `src/bridge/`: `finish` with the closing page, `stillOpen` and the question about unsaved text. `Bridge.FinishedOnlyAtEnd` and `Bridge.OutcomeShown`. Fault caught: the closing page replaces an answer that Claude has not read.
  **Verification:** `npm test` green.
- [ ] **9. The listener.** New `src/bridgeMessages.ts` and `src/bridgeServer.ts`: `hello`, `open`, `unsaved`, `finished`, the token, `Origin`, `Host`, the allowed paths, the small file of a window and its rights. `Bridge.OnlyKeyAccepted`, and the example for the bridge in `Privacy.NoDocumentTextInLogs`. Fault caught: a web page or a request without the key opens a file.
  **Verification:** `npm test` green.
- [ ] **10. Hand over.** `src/bridge/`: `hand_over` and the search for a window. `Bridge.PageOpened` with false windows. Fault caught: a busy window of an administrator is taken for dead, or `C:\Git\Shop2` counts as inside `C:\Git\Shop`.
  **Verification:** `npm test` green.

**Decision (user, 2026-12-31):** a page never interrupts the user's typing. It opens beside the page in which the user writes, a second time if its tab is covered. **Why:** letters must not go to the wrong page.

- [ ] **11. Through VS Code.** New `src/vsCodeBridge.ts`, with `src/extension.ts`, `src/markdownEditor.ts` and `src/vsCodeLinks.ts`: the start of the listener, the opening of the page, the last focus, unsaved text, the sound for finished work. Slow rows of `Bridge.PageOpened`, also for the keyboard. Fault caught: the page takes the keyboard, or covers the page of the user.
  **Verification:** `npm run lint` and `npm run webpack` without errors; the slow rows run in task 13.
- [ ] **12. The program of the bridge.** The MCP server with the tools, their descriptions, the next step in each answer, and the instructions below 4,096 characters. `webpack.config.js`, `scripts/`, `.vscodeignore`, `package.json`, `package-lock.json`: `dist/bridge.js` with its licences. `Package.OnlyNeededFiles`, `Package.LicencesIncluded`, `Package.EditorUpToDate`. A check of the length of the instructions. Fault caught: the package lacks the bridge or a licence, or Claude Code cuts the instructions.
  **Verification:** `npm run package` writes the `.vsix` with the bridge; `npm test` green.
- [ ] **13. Copy and connect.** The copy in the user's home folder, the command "Graspmark: Connect Claude Code". `Bridge.OwnCopyKept`, and the slow examples with a real bridge and a real window on the hidden desktop. `test/support/portableVsCode.ts` gives each test copy a `GRASPMARK_HOME` of its own. Fault caught: an older Graspmark replaces a newer copy, or a test changes the user's bridge.
  **Verification:** `npm run test:all` green (3 to 4 minutes, no window on the user's screen).

## Part 3: the guided steps

**Decision (user, 2026-12-31):** the steps are a round in the question file, hidden signs mark the buttons, "Something else" does not send, and Claude carries out in advance what it can. **Why:** place, sound and "Send" stay the same, and the text of a button can be in any language.

- [ ] **14. The buttons.** New `src/editor/guidedSteps.js`, with `editor.js`, `preview.js` and `styles.css`: the two buttons, "Repeat", the hidden signs. `GuidedStep.ButtonsShown` in the new `test/features/GuidedStep.feature`. Fault caught: a step under a group heading gets the buttons of another one.
  **Verification:** `npm test` green, also in a dark theme.
- [ ] **15. The click.** Tick, save, the next step, the place of the cursor, a click while the file changes. `GuidedStep.AnswerKept`, with one slow example. Fault caught: a click is not in the file, or changes other bytes.
  **Verification:** `npm test` green; `npm run test:all` green.

## Closing work

- [ ] **16. The skill.** `claude-plugin/skills/graspmark/SKILL.md`: shorter, the bridge first, the scripts as the reserve, the form of the steps, when a file is free. No new test: no fault that a test could catch; the tests of the scripts stay.
  **Verification:** `npm run test:skill` green; the text is read once against section 3 of the specification.
- [ ] **17. Documents.** `docs/user-guide.md`, `README.md`, `NOTES.md`, `.doc/rules-overview.md`, and `CLAUDE.md`: how to connect, what Graspmark stores, the layout, one question file for each piece of work.
  **Verification:** `npm test` green, `npm --prefix test run typecheck` without errors.
- [x] **18. Version marker.** `.version/pr-<N>` with the number of the pull request, after it is opened. No test: the build reads the marker.
  **Verification:** `npm run package` writes a higher version.
- [ ] **19. Guided manual check,** the first use of the feature itself, with the five points of section 5. Needs the temporary entry in Claude Code again, so the user's yes before.
  **Verification:** the user has answered each step on the page; the outcome stands in `manual-check.md`, and the entry is removed.
