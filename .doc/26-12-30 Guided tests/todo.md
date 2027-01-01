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

- [x] **4. Trial.** A small throwaway server with the SDK, outside of the repository. Questions: does the SDK work with TypeScript 4.5.4 and webpack; does Claude go on by itself when `wait` ends, in the terminal and in the desktop app, also after more than 30 minutes; can Claude work during the second `wait`; does an old `wait` disturb it; is a window of an administrator found. The temporary entry in Claude Code needs the user's yes before. No test: the outcome is a fact about other programs.
  **Verification:** each question has an answer in `facts.md`, and the entry is removed. If Claude does not go on by itself, or the SDK does not work, stop and ask the user.
**Decision (user, 2026-12-31):** the bridge waits as a command in the background, not as a tool. This replaces the waiting tool of the specification. **Why:** in the desktop app a waiting tool holds Claude, so Claude would not notice a correction.

**Decision (user, 2026-12-31):** the whole project gets a newer TypeScript, not only the file that uses the SDK. **Why:** 4.5.4 cannot read the types of the SDK, and the user wants the newest one everywhere.

**Decision (user, 2026-12-31):** TypeScript 6.0.3, or 5.9.3 if webpack or the lint does not work with it. Version 7 follows when the lint supports it; the closing of this feature writes that into the backlog. **Why:** the lint does not support version 7 yet.

- [x] **5. A newer TypeScript.** `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.page.json`, `webpack.config.js`, `.eslintrc.js`, `test/package.json`: one version for the root and `test/`, with the versions of `ts-loader`, ESLint and its TypeScript parser that go with it. No new test: the type check, the lint and all existing tests are the check.
  **Verification:** `npm run lint`, `npm run check:page`, `npm run package`, `npm --prefix test run typecheck` and `npm run test:all` green.
  **Done:** TypeScript 6.0.3 in the root and in `test/`, `ts-loader` 9.6.2, ESLint 10.17.0 with `typescript-eslint` 8.79.0, `@types/node` 24.19.5. ESLint 10 reads only the new form of its settings, so `eslint.config.mjs` replaces `.eslintrc.js` with the same rules. One statement in `test/support/sendOrder.test.ts` has another form, because the newer lint refuses the old one; it does the same.
  **Repair of a test:** the list in `View.SettingsButton` lacked the setting `Signal` of task 3.
  **Failed once:** in the first of two runs of `test:all`, three examples of `Diagram` in the window of VS Code failed with one cause: the first diagram was not drawn in 10 seconds. The code that draws is byte for byte that of version 0.2.24. At the same time a plain `grep` of another process took 18 seconds, so the whole computer was slow. What slowed it down is not known. The second run was green (7,384 tests).
  **Decision (user, 2026-12-31):** the task counts as done, although nobody knows what slowed the computer down. If the failure comes back, it is examined as a bug of its own. **Why:** the code that draws has not changed, and the whole computer was slow at that moment.

**Decision (user, 2026-12-31):** each guided step says what the user sees when it has worked, and the bridge refuses a step without it. **Why:** in the trial the user had to ask twice if there was something to do.

**Decision (user, 2026-12-31):** the hidden sign `graspmark:expect` marks the line that says what the user sees. **Why:** the text can be in any language, so a program cannot find it otherwise (spec-review.md F37).

**Decision (Claude, approved by the user, 2026-12-31):** details of the checks in task 6 that the specification leaves open. A heading without a topic is refused. "Already read" and "already answered" are the only reason then, so that Claude does not write over the answers. `checked` counts only with a ticked box. A section with the sign `expect` alone, or with signs outside of tick boxes, is no step and is not refused. **Why:** the safe reading of the specification; the user has replaced the last one, see the decision in front of task 8.

- [x] **6. The text of a round.** New `src/questionRound.ts`: state line, heading by its pattern, checks of a file, change of the first line with all other bytes kept. New `src/guidedSteps.ts`: the steps in a text, damaged steps. `Bridge.FileChecked` in the new `test/features/Bridge.feature`. The bell keeps its own condition. Fault caught: a quote in the first line is taken for the state line, or the title counts as a step.
  **Verification:** `npm test` green.

**Decision (user, 2026-12-31):** a dialogue belongs to a piece of work and stays in its file until the work is finished; no file is the main one. The rounds of each pull request begin with 1. **Why:** the user has to know where a dialogue goes on.

**Decision (user, 2026-12-31):** the state line is always in English, for each of its four states, and the bridge holds the words. `place` no longer takes texts for it. **Why:** exact communication with an AI is in English, because an AI understands it best; for large amounts of text the user's mother tongue is better.

**Decision (Claude, approved by the user, 2026-12-31):** details of place and count in task 7 that the specification leaves open. If Claude asks for a work with an unknown name while others run, and does not say that it is new, it gets the list of the running works and no file. The same work with another pull request begins at round 1 in the same file. A round that the user deleted before it was read gets the same number again. A closing page with a remark of the user keeps its file until the user deletes it. If a `.gitignore` of the project makes the question file visible for Git, the bridge refuses. The memories of finished works stay, so that the count goes on. **Why:** no answer is overwritten or lost, and no question file gets into a commit.

- [x] **7. Place and count.** `src/bridge/`: `place` and `settings`, the memory in `~/.graspmark/rounds/`, `GRASPMARK_HOME`. `Bridge.PlaceKept` and `Bridge.RoundCounted`. Fault caught: a new session overwrites answers that nobody has read, two works get the same file, or Git sees the file.
  **Verification:** `npm test` green, with real files and real Git repositories in a temporary folder.

**Decision (user, 2026-12-31):** the points F38 to F42 and F44 to F46 of `spec-review.md` are repaired as proposed there: the command gets the path of the memory, only the server writes the memory, and the newest `wait` counts. **Why:** the command is a process of its own, and the user shall get each answer through, once.

**Decision (user, 2026-12-31):** the bridge also refuses a step that has lost both buttons, if another sign of the step is there: the sign `expect` alone, or a sign outside of a tick box. This replaces the last detail of the decision in front of task 6. **Why:** the user would see a step without buttons and could not answer it.

**Decision (Claude, approved by the user, 2026-12-31):** details of waiting in task 8 that the specification leaves open. `paused` needs two looks in a row, so it comes 1 to 2 seconds after the box was emptied. If other questions stand in the file and nobody hands them over, `replaced` comes after 10 seconds. If the path of the home folder has a sign that a shell would change (`$`, a backtick, a double quotation mark), there is no command, and Claude asks in the chat. A step that has lost both buttons gives one reason, not two. **Why:** a program can empty the file for a moment while it saves, Claude needs time to hand over, and a changed path would start the wrong command.

- [x] **8. Wait and take.** First the decision above, in `src/guidedSteps.ts` and `Bridge.FileChecked`. `src/bridge/`: the command `wait`, `take`, the writing of the state line. `Bridge.AnswerNoticed`. The bridge becomes a third runner in `test/support/questionScripts.ts` for `QuestionFile.OnlyNewAnswers`, `PauseNoticed` and `TextKept`. Fault caught: a save at the moment of the writing is lost, or a program that empties the file for a moment gives a false pause.
  **Verification:** `npm test` and `npm run test:skill` green.

**Decision (user, 2026-12-31):** a finished file says how the work ended and holds no old questions. A round that was never sent can be finished if the user has not touched the file. "Finished" never stands there while a decision is open. **Why:** no stale content; a finished line before the merge was confusing.

**Decision (Claude, approved by the user, 2026-12-31):** details of `finish` in task 9 that the specification leaves open. If the question file was deleted, `finish` refuses, because its place is free already. The heading of the closing page is only the pull request or the name of the work, without a topic. After the user has deleted the file of a work that is not finished, each `place` in this project takes up to 1 second longer, until the file is used again. **Why:** there is no page to write without a file, the outcome says the rest, and some programs save by deleting the file for a moment.

- [x] **9. Finish.** `src/bridge/`: `finish` with the closing page, `stillOpen` and the question about unsaved text. `Bridge.FinishedOnlyAtEnd` and `Bridge.OutcomeShown`. Fault caught: the closing page replaces an answer that Claude has not read.
  **Verification:** `npm test` green.
- [x] **10. The listener.** New `src/bridgeMessages.ts` and `src/bridgeServer.ts`: `hello`, `open`, `unsaved`, `finished`, `signal`, the token, `Origin`, `Host`, the allowed paths, the small file of a window and its rights. `Bridge.OnlyKeyAccepted`, and the example for the bridge in `Privacy.NoDocumentTextInLogs`. Fault caught: a web page or a request without the key opens a file.
  **Verification:** `npm test` green.
**Decision (Claude, approved by the user, 2026-12-31):** details of the windows in task 11 that the specification leaves open. If a window answers but does not say clearly that nothing is unsaved, `finish` takes it for unsaved and says `paused`. If the window of the project has another number of the protocol, or cannot show the page, the page does not open in another window. **Why:** no answer of the user is lost, and a page does not appear twice or in the wrong project.

- [x] **11. Hand over.** `src/bridge/`: `hand_over` and the search for a window. `Bridge.PageOpened` with false windows. Fault caught: a busy window of an administrator is taken for dead, or `C:\Git\Shop2` counts as inside `C:\Git\Shop`.
  **Verification:** `npm test` green.

**Decision (user, 2026-12-31):** the bridge says in the file when Claude waits for the user in another place. **Why:** the file said "nothing for you to do" while Claude waited in the chat.

**Decision (user, 2026-12-31):** this first line is always in English. **Why:** the AI keeps changing the Hungarian text, and English stands out from the rest of the file.

**Decision (Claude, approved by the user, 2026-12-31):** the texts of `elsewhere` in task 12. The bridge ends each of them with one full stop and removes other signs at the end, also a question mark. It refuses a text with an HTML comment or a control sign. A loose Markdown sign in the name of the place gets a backslash, which the page can show. **Why:** the first line always keeps its form, and no text of Claude can hide or make a done box.

- [x] **12. Another place.** First a repair of task 10: a question file on a network path always counts as unsaved while a window is open, so `finish` always says `paused` there; `unsaved` only compares paths and can accept it. `src/bridge/`: `elsewhere`. `Bridge.OtherPlaceTold`, with false windows for the signal. Fault caught: the first line still says that Claude works while it waits for the user.
  **Verification:** `npm test` green.

**Decision (user, 2026-12-31):** a page never interrupts the user's typing. It opens beside the page in which the user writes, a second time if its tab is covered. **Why:** letters must not go to the wrong page.

**Decision (Claude, approved by the user, 2026-12-31):** the page opens beside any tab that is in front in the group of the user, also beside the settings or an image. The specification names only a formatted view or a text. **Why:** VS Code does not tell where one can type, and a covered page is worse than a narrow one.

**Decision (Claude, approved by the user, 2026-12-31):** to open a page in a group that is there already, Graspmark uses the undocumented command `_workbench.openWith` of VS Code, and the documented one if that fails. **Why:** the documented one makes the group of Claude the active one, so Ctrl+S would save the page of Claude while the user types in another one.

**Decision (Claude, 2026-12-31):** the sound of finished work never speaks. **Why:** the spoken text says that questions wait. Replaced by the next decision.

**Decision (user, 2026-12-31):** for finished work the voice says "GraspMark finished". **Why:** the user hears which project is ready, and does not take it for a question.

- [x] **13. Through VS Code.** New `src/vsCodeBridge.ts`, with `src/extension.ts`, `src/markdownEditor.ts` and `src/vsCodeLinks.ts`: the start of the listener, the opening of the page, the last focus, unsaved text, the sound for finished work. Slow rows of `Bridge.PageOpened`, also for the keyboard. Fault caught: the page takes the keyboard, or covers the page of the user.
  **From task 10:** implement `BridgeWindow`, and close the listener also if the extension stops during the start. `open` has 10 seconds; check that with a slow start of VS Code.
  **From task 12:** the request `signal` plays nothing when the setting `sound` is `off`; this needs an example of its own. `hasUnsaved` can get a network path and may only compare it. The `GRASPMARK_HOME` of the test copies (task 15) comes already here, because from now on each window writes its small file.
  **Verification:** `npm run lint` and `npm run webpack` without errors; the slow rows run in task 15.
**Decision (user, 2026-12-31):** a drawing that is too slow only under this load of the tests is not a fault of the product, and nobody looks for one there. **Why:** nobody uses so many copies of VS Code at once.

**Decision (user, 2026-12-31):** at most 3 programs of the tests draw diagrams at once. **Why:** beside 18 other copies of VS Code, a good drawing sometimes needed more than its 10 seconds.

**Decision (Claude, 2026-12-31):** if a tool of the bridge fails, Claude reads only the code of the error, calls the tool once more, and then asks in the chat. **Why:** the text of an error can hold a path, and Claude Code may keep errors in a log. Refused by the user, replaced by the next decision.

**Decision (user, 2026-12-31):** an error of the bridge is reported in full, also with a path. The text of a document still never goes into an error or a log. **Why:** a path in a log is no problem for the user, and the full error shows the cause.

**Decision (Claude, approved by the user, 2026-12-31):** if a question file with a lower number is taken, Claude tells the user which one, and that deleting it frees the number. **Why:** else the numbers only grow, and nobody knows why.

**Decision (Claude, approved by the user, 2026-12-31):** if `finish` finds a change that is not saved, Claude asks the user to save or undo it. **Why:** the outcome would replace text that the user is still writing.

**Decision (Claude, approved by the user, 2026-12-31):** if the window and the bridge do not fit together, Claude says whether a new Claude session or an update of Graspmark is needed. **Why:** else the page does not open, and the user does not know the reason.

**Decision (Claude, 2026-12-31):** the bridge is built with esbuild in `scripts/bridgeBuild.ts`, not with webpack. **Why:** the build of the editor already does it so, and its check of the licences can be used again.

- [x] **14. The program of the bridge.** The MCP server with the tools, their descriptions, the next step in each answer, and the instructions below 4,096 characters. `webpack.config.js`, `scripts/`, `.vscodeignore`, `package.json`, `package-lock.json`: `dist/bridge.js` with its licences. `Package.OnlyNeededFiles`, `Package.LicencesIncluded`, `Package.EditorUpToDate`. A check of the length of the instructions. Fault caught: the package lacks the bridge or a licence, or Claude Code cuts the instructions.
  **From task 9:** `paused` of `finish` can also mean that a window holds unsaved text, so the words for Claude have to cover both.
  **From task 12:** the answer `written` of `elsewhere` names no next step. The words for Claude have to say that the running `wait` goes on, and that the task also goes into the chat.
  **Verification:** `npm run package` writes the `.vsix` with the bridge; `npm test` green.
  **For task 15:** a `package.json` with `"type": "module"` in the user's home folder would stop the copy from running, and the copy needs its licence file beside it. The skill and the instructions of the server have to say the same before Claude Code is connected. The user guide gets the bridge: how to connect it, the voice "Shop finished", and that an error of the bridge can name a path.
**Decision (Claude, 2027-01-01):** details of the copy in task 15 that the specification leaves open. A small `package.json` with `"type": "commonjs"` and the licence file lie beside the copy. If the copying fails, the log and the command show the full error, as the user decided on 2026-12-31. **Why:** Node.js takes the nearest `package.json`, so one in the home folder cannot stop the copy, and the path of the copy stays as agreed.

**Decision (Claude, approved by the user, 2027-01-01):** details of the command in task 15 that the specification leaves open. It reads the settings file of Claude Code to see whether the entry is there. The terminal has the shell that the user has chosen in VS Code, and starts in the folder of the copy, not in the project. The path stands in quotation marks, with `/`. If the path has a sign that a shell would change (`$`, a backtick, a double quotation mark), the command says so and runs nothing. If Claude Code has an entry of the same name with another path, its own error stands in the terminal, and the user guide says what to do. **Why:** no program starts before the user agrees, no program of a project can take the place of `claude`, and one line works in Git Bash, PowerShell and cmd.

**Decision (user, 2027-01-01):** the tests open at most 10 windows of VS Code at once. **Why:** with 19 at once, two windows stopped in each of two runs, each time other ones, and all 387 window examples turned red. The cause is not proven. With 10, all 8,633 passed in the same time of 4.5 minutes, although the start of the windows still used up to 95 % of the processor, a large part of it by the virus scanner.

- [x] **15. Copy and connect.** The copy in the user's home folder, the command "Graspmark: Connect Claude Code". `Bridge.OwnCopyKept`, and the slow examples with a real bridge and a real window on the hidden desktop. `test/support/portableVsCode.ts` gives each test copy a `GRASPMARK_HOME` of its own. Fault caught: an older Graspmark replaces a newer copy, or a test changes the user's bridge.
  **Verification:** `npm run test:all` green (3 to 4 minutes, no window on the user's screen).

**Decision (user, 2027-01-01):** if the user changes a question file after sending, Graspmark itself changes the state line to "PAUSED. Press Send again.", in the save that empties the done box. After "Send" the line changes back. **Why:** the file said "ANSWERS READ" while Claude waited for the next "Send", so the user could not see whose turn it was.

**Decision (user, 2027-01-01):** if the user takes back a change after sending, and the text is the same to the letter as the text that was sent, the tick of the done box comes back and Claude goes on. If one letter differs, or if the user emptied the box, it stays a pause. This replaces the rule that the box stays empty after Ctrl+Z. **Why:** a key pressed by mistake should not need a second "Send".

**Decision (user, 2027-01-01):** the command that connects Claude Code also installs the skill, and is then called "Graspmark: Set up Claude Code". After an update of Graspmark the skill is updated too. If the user has changed the installed skill, Graspmark asks before it replaces it. **Why:** one step instead of two, and the bridge and the skill always fit together.

**Decision (user, 2027-01-01):** after the merge of this pull request, a finished `.vsix` can be downloaded from the releases on GitHub. It is a task of its own, not of this feature, and each release needs the user's yes. **Why:** today the user has to build Graspmark first.

**Decision (Claude, 2027-01-01):** details of the pause in task 22 that the user's wish leaves open. **Why:** nothing that the user typed may be lost, and a file that Claude has not read must not say that Claude works.
  - Only a first line with `✅` becomes "PAUSED", because only that one says that Claude has the answers. A line with `⏳` already says that the file waits.
  - Letters that the user has typed into the first line stay, behind the new line.
  - If Graspmark was opened during the pause, it does not know the line from before. After "Send" the line then says "WAITING FOR YOU" until Claude reads the answers.
  - If the user ticks the box in the plain text, "PAUSED" stays until Claude reads the answers.

- [x] **22. The pause in the state line.** First the wording of the rules and examples in `spec.md`, with the exact text of the line, what happens in a file without a state line, and what the bridge and the scripts do with the new line. Then the code and the examples. Fault caught: the first line says that Claude works while Claude waits.
  **Verification:** `npm test` and `npm run test:skill` green.
**Decision (Claude, 2027-01-01):** details of a change taken back in task 23 that the user's decision leaves open. **Why:** Claude must never act on a text that the user did not send.
  - The tick comes back like a "Send" without the countdown: the bar says "Sending" and "Sent".
  - If the user deletes the line of the done box and brings back exactly the same text, that is a change taken back too, and it is sent.
  - A page that was opened during the pause does not know the text that was sent, so the pause stays. The text is kept in memory only.
  - After a tick by click and a typed letter, the first Ctrl+Z brings the sent state back. The second one has nothing to take back, because a click on the box is no undo step. So the box stays ticked.
  - If Ctrl+Z brings back a line with an old tick, and the text is not the one that was sent, Graspmark empties the box.

- [x] **23. A change taken back.** `Send.ChangeAfterSending` and its two examples with Ctrl+Z get their new expected values. Fault caught: the tick comes back although the text differs from the sent one, or although the user emptied the box.
  **Verification:** `npm test` green; the slow examples of `Send` run with the next `npm run test:all`.

**Decision (Claude, approved by the user, 2027-01-01):** a small file, `~/.graspmark/skill.json`, notes the version of the installed skill and a checksum of each file. It exists only after the user has agreed. A skill counts as unchanged when its files have these checksums; the kind of line ends does not matter. **Why:** Graspmark must know what it has installed, and a note inside `SKILL.md` would change the text that Claude reads.

**Decision (Claude, 2027-01-01):** at the start of VS Code, the question about a changed skill comes once for each newer skill, also when the user closes it without an answer. It does not come when the update brings no new skill. **Why:** a question at each start would disturb, and the user can run the command at any time to replace the skill.

**Decision (user, 2027-01-01):** the question about a changed skill comes at each start of VS Code until the user has answered it. "Keep my skill" is an answer too. This replaces "also when the user closes it without an answer" in the decision above. **Why:** not recorded.

**Decision (Claude, approved by the user, 2027-01-01):** if the user deletes the installed skill, it stays away until the user runs the command again. **Why:** deleting it is a clear wish.

**Decision (Claude, approved by the user, 2027-01-01):** Graspmark finds the plugin in `enabledPlugins` of the user settings of Claude Code. If the plugin is on, Graspmark neither installs nor updates a skill of its own. If it cannot read the settings, the dialog says so and the user decides. It does not see a plugin that is on for one project only. **Why:** Claude would read two skills of the same name, and this setting is the documented place, so Graspmark needs no command of Claude Code.

**Decision (Claude, approved by the user, 2027-01-01):** while the files are being replaced, `SKILL.md` is away for a moment and comes back as the last one. **Why:** without it Claude Code finds no skill, which is better than a text and scripts that do not fit together. The next start finishes an interrupted update.

**Decision (Claude, approved by the user, 2027-01-01):** if one of the two parts cannot be set up, the command gives the full error and still sets up the other one. Only when it cannot copy the bridge or read the skill does it stop before the question. **Why:** each part is useful without the other, but without these two Graspmark cannot say what it will do.

- [x] **24. The skill comes with the command.** First the rule, its examples and the cases in `spec.md`: a skill that is there as a plugin, one that the user has changed, an older and a newer one. Then the code. Fault caught: the command replaces a skill that the user has changed.
  **Verification:** `npm test` and `npm run test:skill` green.
  **Repair of a test:** in the first `npm run test:all`, the step that stops the copying ran out of its 5 seconds. Measured: 1.2 seconds alone, 8 seconds beside the copies of VS Code, and all rounds were slower, without one that hangs, so the load is the cause. The steps of this file now have 30 seconds. The expected values did not change. The second run was green (8,984 tests). In a later run of `npm test`, "Two windows start at the same moment" failed with EPERM: the reader of the test did not try again while Windows renamed the file. Now it does, as the product does.

**Decision (user, 2027-01-01):** if the user takes a change after sending back, Graspmark sends nothing again and shows no "Sending" or "Sent". It only puts the tick and the first line back and saves, as if the change had not happened. This replaces "like a Send without the countdown" in front of task 23. **Why:** these answers were sent already.

**Decision (user, 2027-01-01):** Ctrl+Z takes back a tick that the user has set with a click on the done box. This replaces "a click on the box is no undo step" in front of task 23. **Why:** not recorded.

**Decision (user, 2027-01-01):** approved as they are in front of tasks 22 and 23: after the page was closed during a pause, the pause stays, and letters typed into the first line stay. **Why:** the sent text is kept in memory only, and nothing that the user typed may be lost.

**Decision (Claude, approved by the user, 2027-01-01):** the tick and the first line come back in the same change as Ctrl+Z, and the save follows. The bar says "Sent" only if it has not said so before, for example when the user takes the letter back while the first save still runs. If a save is refused, the bar says it with "Save", as always. **Why:** with a tick that comes only later, a quick second Ctrl+Z would find an empty box and leave the tick.

**Decision (Claude, approved by the user, 2027-01-01):** Ctrl+Z on a tick by a click does the same as a click that empties the box. If the answers were sent already, it is a pause, with "PAUSED" and a save, and the next Ctrl+Z goes on with the text from before the click. **Why:** the rules for an emptied box are there already, and an empty box never sends anything.

**Decision (Claude, approved by the user, 2027-01-01):** Ctrl+Y sets the tick again like a click: the bar offers "Save", and it ticks only the text that the user had ticked. **Why:** it must not tick questions that came in the meantime, and nothing is sent that the user did not send.

**Decision (Claude, approved by the user, 2027-01-01):** a tick by "Send" and a click that empties the box are no steps for Ctrl+Z. If the box is empty already, Ctrl+Z goes on with the step before the tick. Ctrl+Enter in the line of the done box counts as a click. **Why:** if Ctrl+Z took back the emptying, it would tick the box, and with automatic saving that sends the answers.

- [x] **25. Nothing is sent twice, and Ctrl+Z on the done box.** `Send.ChangeAfterSending` in `spec.md` and in the feature file gets the new wording and expected values, then the code. Fault caught: the bar says "Sending" although the user has only taken a change back, or Ctrl+Z leaves a tick that a click has set.
  **Verification:** `npm test` green; the slow examples of `Send` run with the next `npm run test:all`.

## Part 3: the guided steps

**Decision (user, 2026-12-31):** the steps are a round in the question file, hidden signs mark the buttons, "Something else" does not send, and Claude carries out in advance what it can. **Why:** place, sound and "Send" stay the same, and the text of a button can be in any language.

**Decision (Claude, approved by the user, 2027-01-01):** while the cursor is in the lines of the two tasks, the view shows them as text, with their signs. A click beside the buttons does not move the cursor there, the arrow keys do. **Why:** tables and diagrams work the same way, and the texts of the buttons stay editable in the formatted view.

- [x] **16. The buttons.** New `src/editor/guidedSteps.js`, with `editor.js`, `preview.js` and `styles.css`: the two buttons, "Repeat", the hidden signs. `GuidedStep.ButtonsShown` in the new `test/features/GuidedStep.feature`. Fault caught: a step under a group heading gets the buttons of another one.
  **Verification:** `npm test` green, also in a dark theme.
**Decision (Claude, approved by the user, 2027-01-01):** if the user has ticked the done box by hand and not saved yet, a click on a button of a step is not saved at once. The bar goes on saying "Ticked, but not saved. Save to send your answers.", and "Save" saves both. **Why:** saving a ticked done box sends the answers, and a click on a button never sends.

**Decision (Claude, approved by the user, 2027-01-01):** the second click of a double click on a button does nothing. **Why:** it would take the answer back, or answer a step right after "Repeat".

- [x] **17. The click.** Tick, save, the next step, the place of the cursor, a click while the file changes. `GuidedStep.AnswerKept`, with one slow example. Fault caught: a click is not in the file, or changes other bytes.
  **Verification:** `npm test` green; `npm run test:all` green.
  **Result:** `npm run test:all` on 2027-01-01: 9,187 tests green, also the slow example. 7 tests of `View.ShortcutsWork` and `Diagram.ErrorCopied` that use the clipboard are inconclusive, because the screen of Windows was locked. They block nothing (user, 2026-12-29).

## Closing work

**Decision (Claude, 2027-01-01):** what the scripts need stands in a second file, `references/scripts.md`, which Claude reads only in a session without the bridge. Claude does not change between the bridge and the scripts while a round waits. **Why:** most sessions load a shorter text, and each of the two remembers the text of the round for itself.

- [x] **18. The skill.** `claude-plugin/skills/graspmark/SKILL.md`: shorter, the bridge first, the scripts as the reserve, the form of the steps, when a file is free. No new test: no fault that a test could catch; the tests of the scripts stay.
  **Verification:** `npm run test:skill` green; the text is read once against section 3 of the specification.
  **Result:** `SKILL.md` has 1,835 words instead of 2,796. `test/support/plugin.test.ts` got one small test more than planned: the second file names both scripts and holds no variable of Claude Code, which replaces those only in `SKILL.md`.
- [x] **19. Documents.** `docs/user-guide.md`, `README.md`, `NOTES.md`, `.doc/rules-overview.md`, and `CLAUDE.md`: how to connect, what Graspmark stores, the layout, one question file for each piece of work.
  **Verification:** `npm test` green, `npm --prefix test run typecheck` without errors.
- [x] **20. Version marker.** `.version/pr-<N>` with the number of the pull request, after it is opened. No test: the build reads the marker.
  **Verification:** `npm run package` writes a higher version.
**Decision (user, 2027-01-01):** the new Claude session of the manual check gets the bridge with `claude --mcp-config <file>` in a terminal. This replaces the temporary entry in the settings of Claude Code. **Why:** the settings of the user do not change, and nothing has to be removed afterwards.

**Decision (user, 2027-01-01):** after the merge the user runs "Graspmark: Set up Claude Code" once, and from then on Graspmark updates the skill in `~/.claude`. Claude does not copy it there any more. **Why:** Graspmark would take a copy by hand for a change of the user, and ask without need.

- [x] **21. Guided manual check,** the first use of the feature itself, with the five points of section 5. (manual, with the user) The steps and the setup stand in `manual-check.md`.
  **Verification:** the user has answered each step on the page; the outcome stands in `manual-check.md`.

## After the manual check

**Decision (user, 2027-01-01):** the signal is the sound, and right after it the voice, also without a wake-up sound and also for finished work. This replaces the voice in the place of the sound. **Why:** the sound draws attention, so that the user does not miss the beginning of the name.

**Decision (user, 2027-01-01):** a setting says how loud the voice is. **Why:** not recorded.

- [x] **26. The sound before the voice, and the volume of the voice.** `Sound.NameSpoken` and the sounds of `Bridge.OtherPlaceTold` and `Bridge.FinishedOnlyAtEnd` get the new expected values, then the code. New setting `graspmark.questions.voiceVolume`. Fault caught: the voice comes without the sound, or the volume does not reach the voice.
  **Verification:** `npm test` and `npm run test:skill` green.

## After the QA review

**Decision (user, 2027-01-01):** all four findings of `review.md` are repaired before the merge. The manual check is not run again. **Why:** the new scenarios show exactly the case of "Repeat".

**Decision (user, 2027-01-01):** in the `npm run test:all` of the review, one test window got stuck in `openLinks`: a tab did not move into a second group. The cause is not known, and the user accepts this risk if the next full run is green. If it gets stuck there again, the cause is looked for. The backlog gets the entry that one stuck window must not turn all slow tests red. **Why:** no long hunt for a fault that came once, in a part that this branch does not change.

**Decision (user, 2027-01-01):** no test review (Phase 5) and no DRY and SOLID analysis (Phase 6). **Why:** the tests have noticed all 19 faults that the reviewer put in.

- [x] **27. "Repeat" gives no answer (review.md F1).** `src/editor/guidedSteps.js`, two scenarios in `GuidedStep.ButtonsShown`. Fault caught: a button that was "OK" before ticks "OK" when it says "Repeat".
  **Verification:** the scenarios are red without the repair; `npm test` green.
- [x] **28. A round that is handed over twice (review.md F3).** `src/bridge/dialogue.ts`, one scenario in `Bridge.OutcomeShown`. Fault caught: `finish` replaces what the user has changed between the two.
  **Verification:** the scenario is red without the repair; `npm test` green.
- [x] **29. The list of the settings screen, and the old lines of the specification (review.md F2, F4).** No new test: the slow scenario is there already.
  **Verification:** `npm run test:all` green.
  **Result:** the run on 2027-01-01 had 9,243 green tests and 1 red one: `.doc/rules-overview.md` was not generated again. All slow tests were green, and no window got stuck. After `npm --prefix test run rules:overview`, `npm test` is green; it contains this test.
