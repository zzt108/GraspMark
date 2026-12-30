# Tasks: a sound when a question waits

Specification: `spec.md`. Findings of the spec review: `spec-review.md`, all taken into the specification. The numbers F1 to F9 in part E are the findings of `review.md`, a working file that was deleted before the merge; the history of the branch has it.

Every task ends with a green `npm run test:skill`, `npm run lint` and `npm --prefix test run typecheck`. Its **Verification** line names what comes on top. "Fault" names what no test of today would catch. Every rule is checked with both scripts.

**Decision (user, 2026-12-29):** no sounds on macOS and Linux. **Why:** the tests run on Windows only, so nobody could check them.

**Decision (user, 2026-12-29):** rules with examples are written (Example Mapping). **Why:** not recorded.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.
  - **Done:** `.version/pr-22`, empty.

- [x] **2. Silent tests** (`test/support/questionScripts.ts`): a false player in every start of a script. It refuses a missing file and a file that is no sound, and notes start and end of each sound in one list with the looks. A `watch` can be stopped and started again.
  - **Fault:** a mistake in the scripts plays sounds on the user's computer during a test, or a test cannot see a delay or a broken file.
  - **Verification:** a test of the support itself: a real sound file is noted, a missing one and a text file are refused, in both shells, and nothing is heard.
  - **Done:** the test of the false player is red without the check of the real player: the missing file and the text file were noted as played. The second watching is red if the sign to stop stays. The support refuses to start at all when a script reaches a player in another way.

## Part A: the settings

**Decision (user, 2026-12-29):** `sound` is `once`, `twice` or `off`, and the default is `once`. **Why:** the second sound is for a Bluetooth speaker that sleeps; with `off` as the default most users would never find it.

**Decision (user, 2026-12-29):** each of the four sounds can be replaced by a file, only `.wav`, only from a drive of the computer. **Why:** the simple player of Windows knows only `.wav`; a server that does not answer would hold up the signal.

**Decision (user, 2026-12-29):** only the settings of the user can name a file. **Why:** a project from a stranger must not choose what the computer opens.

- [x] **3. Five settings** (`package.json`, both scripts, `settings`): `sound` is printed, the four paths are not. The two settings of the view move behind them.
  - **Rules:** `QuestionFile.SettingsRead` (`QuestionFile.feature`), `View.SettingsButton` (`View.feature`, `@slow`).
  - **Fault:** a wrong or a strange value of `sound` counts; the settings screen lacks a setting.
  - **Verification:** the two new rows are red before the change. The `@slow` example runs in task 9.
  - **Done:** the two new rows and "the four defaults" were red without `sound` in the scripts. `plugin.test.ts` is red without the row of a setting in the guide or in the skill. `View.SettingsButton` is changed but has not run.

**Decision (Claude, approved by the user, 2026-12-30):** a path with forward slashes on a drive (`C:/...`) counts too. **Why:** otherwise the usual sound would be played without a word.

- [x] **4. Choose and play a sound, with the command `handoff`** (both scripts): the folder of the project, the path, the default when the file cannot be played, silence outside of Windows.
  - **Rules:** `QuestionFile.SoundChosen`, all examples of a handoff.
  - **Fault:** the wrong file is played, a file of the project is opened, or a broken file means silence. The delay begins before the end of the wake-up sound.
  - **Verification:** the examples are red without the check of the path and without the default as the second try. A question file in `.doc/` finds the settings of its project, and a relative path and a path of a network share end the search.
  - **Done:** red without the check of the path: `ring.mp3` and the relative path were played, the server was asked. Red without the default as the second try: silence for the missing and the broken file. Red with the files of the project, and with the delay before or during the wake-up sound. The search for the project was only tried by hand in both scripts (a file in `.doc/`, a relative path, a network share). No command uses it yet, so its test comes with task 5.

**Decision (user, 2026-12-29):** the sound of a handoff comes into the scripts. **Why:** one setting turns off all sounds, and the long command goes away.

**Decision (user, 2026-12-29):** there is always a delay after the wake-up sound, counted from its end. **Why:** not recorded.

## Part B: the sound for questions

**Decision (user, 2026-12-29):** the scripts give the sound, not the extension. **Why:** they run for every round, also when the question file is not open in VS Code.

**Decision (user, 2026-12-29):** one sound for each new round, none after reading the answers or after a pause; an answer before the signal leaves it out. **Why:** no new question waits then.

- [x] **5. The marker and the sound in `watch`** (`written`, `watch`, `take`, both scripts).
  - **Rules:** `QuestionFile.SoundForQuestions`, all examples; `QuestionFile.SoundChosen`, the examples of a question.
  - **Fault:** new questions stay silent, or there is a sound when nothing waits.
  - **Verification:** red without the marker, and the example of the other round is red if `watch` deletes the marker at its end. `question-file.sh` ends at once while a sound still plays: red if the player gets the output of the script. The existing examples stay green.
  - **Done:** each named fault turns the tests red. Also red: `take` keeps the marker, the signal without a look at the marker, 8 looks in the place of 12, the settings of the project not searched. The test for the search of the project (task 4) is here.
  - **Technical repair of tests:** at first two examples were red when the computer was busy. The test let bash go on while PowerShell still started, so 12 looks passed before the user "answered". A user who is 5 seconds late made them red every time. Now the test holds the scripts after the first look, and the late user changes nothing.
  - **Speed:** the examples made `npm run test:skill` last 125 seconds. With 12 parts in the place of 6, and shorter waits in the examples with a signal, it lasts about 90.

## Part C: the end of the work

**Decision (user, 2026-12-29):** the end of the work gives the same sound as a question, the line directly after "Send" gives none. **Why:** both sounds mean "look at the question file", and its first line says the rest; directly after "Send" the user is still there.

**Decision (user, 2026-12-29):** `finish` writes the first line, although a save by the user in the same moment can get lost. **Why:** it is rare, and without the line the file would say "in progress" for ever.

- [x] **6. The command `finish`** (both scripts).
  - **Rules:** `QuestionFile.FinishedTold`, all examples.
  - **Fault:** a correction of the user is no longer noticed, or the file of a paused or another round is changed.
  - **Verification:** red if `finish` remembers the text. A save between its two looks is kept, and a file that is empty for a moment is no pause. The errors for a missing heading, first line and folder.
  - **Done:** red if `finish` remembers the text, and red if it looks only once.

## Part D: texts and closing

**Decision (Claude, approved by the user, 2026-12-30):** if a new round of questions follows at once after the work, Claude does not run `finish`, so only the sound of the new round plays. **Why:** otherwise the user hears the same sound twice in a row.

- [x] **7. Skill and guide** (`SKILL.md`, `docs/user-guide.md`, `test/support/plugin.test.ts`): the settings, `finish` and `handoff` in the background, no other sound in addition, sounds on Windows only.
  - **Fault:** the guide lacks a setting, or the skill lacks one that `settings` prints.
  - **Verification:** `plugin.test.ts` is red without a row for each. Every command in the skill is run once as it stands there.
  - **Done:** each command ran once with a generated question file. The test for the rows came with the settings (task 3).

- [x] **8. Backlog and overview:** the finished entry and the new one for macOS and Linux in `.doc/plans-issues.md`, `npm --prefix test run rules:overview`.
  - **Verification:** the `Meta` scenarios and `npm test` are green.

- [x] **9. Slow tests:** `npm run test:all`, 3 to 4 minutes, before the PR is marked ready.
  - **Verification:** green, also `View.SettingsButton` with ten settings. If the settings screen draws only a part of them, `openSettings` in `test/window/realVsCode.ts` scrolls.
  - **Done:** 6969 passed on 2026-12-30, after two repairs in `test/window/realVsCode.ts`. No expected value changed.
    - The first run was red (347 failed, nearly all from one window). Cause: a script writes a file at the moment of a click in the Explorer, the rows move, and the click opens the neighbour. Repeated in 3 of 14 windows. `openFromExplorer` now clicks again when another file has opened; after that 28 of 28 windows were good, and 3 of them had needed the second click.
    - The second run had one failure, `View.SettingsButton`: the settings screen holds only the settings in view, so 5 of 10 were found. `openSettings` now scrolls; 10 of 10 windows found all ten.
    - **Bug class:** no check of its own. Both faults are in the test's own way of operating VS Code, and the slow tests turn red if they come back.

- [x] **10. Guided manual check (manual, with the user):** section 5 of `spec.md`. Claude starts the scripts of the branch with a generated question file and settings of its own, the user listens.
  - **Verification:** the user hears the signal on the Bluetooth speaker, hears none after an early answer, and can tell a handoff from a question. The outcome stands in `manual-check.md`.
  - **Done:** passed with both scripts, also with the speaker asleep. See `manual-check.md`.

## Part E: follow-ups of the QA review

**Decision (user, 2026-12-30):** all six findings of `review.md` are repaired now. No test review (Phase 5) and no DRY and SOLID analysis (Phase 6). **Why:** the QA review tried 13 faults, and the tests noticed all but one, which is F4; the two scripts repeat each other on purpose.

**Decision (Claude, approved by the user, 2026-12-30):** a settings file that cannot be read counts as one without the setting, but only when a sound is due. The command `settings` still ends with an error. **Why:** without the setting `folder` Claude would write the questions into the wrong place.

- [x] **11. A held settings file does not end the watching (review.md F1)** (`question-file.sh`, `question-file.ps1`, `QuestionFile.SoundChosen`).
  - **Fault:** the script ends with an error, and the answer of the user goes unnoticed.
  - **Verification:** the new examples hold the file with another program. All of them are red with the old scripts and green with the repaired ones.
  - **Bug class:** these examples, for the settings of the user and of the project, in `watch` and in `finish`.
- [x] **12. Only one script gives the signal, also in bash (review.md F2)** (`question-file.sh`, `QuestionFile.SoundForQuestions`).
  - **Fault:** a new round stays silent because the folder of the last signal is still there.
  - **Verification:** two programs took the same marker 120 times at a common start. With `rm` both succeeded 12 times, with `mv` 67 times, with `mkdir` never. The script uses `mkdir` now. The new example "Another round after one that had its signal" is red when `written` keeps the folder.
  - **Bug class:** no check for the race itself: it needs two programs within a few milliseconds, so a test would be red only now and then. The example with two watching scripts stays.
- [x] **13. Text of the skill and of the specification (review.md F3, F5)** (`SKILL.md`, `spec.md`): only one new `watch` after `paused` or `replaced` from `finish`; no `finish` when a new round follows at once.
  - **Verification:** read again. No test can check the meaning of these sentences.
- [x] **14. `off` deletes the marker (review.md F4)** (`QuestionFile.SoundForQuestions`).
  - **Fault:** a late sound after the user has changed the setting from `off` to `once`.
  - **Verification:** the new example is red when `off` keeps the marker.
- [x] **15. Click again when nothing opens (review.md F6)** (`openFromExplorer` in `test/window/realVsCode.ts`).
  - **Fault:** the click hits a neighbour that is open already, and the run ends after 20 seconds.
  - **Verification:** a trial that leaves out the first click of each file, in two windows: both go on after two seconds.
**Decision (user, 2026-12-30):** F7 and F8 of the re-review are repaired too. The light boxes in a dark theme stay in the backlog. **Why:** not recorded.

- [x] **17. A held marker does not silence the round (review.md F7)** (`question-file.sh`, `question-file.ps1`, `QuestionFile.SoundForQuestions`).
  - **Fault:** the round stays silent for good in bash. With `off`, both scripts end with an error, so the answer goes unnoticed. This second part was found during the repair.
  - **Verification:** the new examples hold the marker with another program. With the old scripts, `once` is red, and `off` ends the run with the errors of both scripts. With the repaired ones both are green.
  - **Bug class:** these examples.
- [x] **18. `settings` reports a held settings file (review.md F8)** (`QuestionFile.SettingsRead`).
  - **Fault:** the command hides the error, and Claude writes the questions into the wrong folder.
  - **Verification:** the new examples are red when both scripts hide the error.
- [x] **16. Slow tests again:** `npm run test:all`, because task 15 changed the window tests. After the re-review, before the PR is marked ready.
  - **Verification:** 2026-12-30, with tasks 17 and 18: 7050 passed in 89 files, 260 seconds, 0 known failures.

## Part F: the extension gives the sound for new questions

Tasks 5, 12, 14 and 17 built this sound into the scripts. Task 22 takes it out again. The numbers F10 to F20 are findings of `spec-review.md`; all are in the specification.

**Decision (user, 2026-12-30):** the Graspmark extension gives the sound for new questions, not the scripts of the skill. It watches the question file on the disk, and the file does not have to be open. This replaces the decision of 2026-12-29 that the scripts give the sound (`spec.md`, section 1). **Why:** a script runs only when Claude follows the skill and starts it. The sound must not depend on the AI.

**Decision (user, 2026-12-30):** the sounds of `finish` and `handoff` stay in the scripts. A hook of Claude Code for them goes to the backlog. **Why:** the extension sees only files, so it cannot notice that Claude has finished.

**Decision (user, 2026-12-30):** the new design goes into the same PR, and the feature goes back to Phase 1. **Why:** not recorded.

**Decision (user, 2026-12-30):** the extension watches only files whose name ends with `-dialogue.md` or `-dialogue-<number>.md`. **Why:** other Markdown files, such as examples with a done box, must not ring.

**Decision (user, 2026-12-30):** when VS Code starts, a waiting round that had no sound yet gets it then, once. **Why:** a question can arrive while VS Code is closed.

**Decision (user, 2026-12-30):** if the user changes the heading of a waiting round, it rings once more. **Why:** it is rare, and finding out who saved the file needs more code.

**Decision (user, 2026-12-30):** without the extension, the skill gives no sound for new questions. **Why:** else the scripts and the extension would have to agree on who rings.

**Decision (user, 2026-12-30):** Claude still names the question file in the chat, with a link. **Why:** the user opens the file from there, and it stays open.

**Decision (user, 2026-12-30):** for the extension, the heading may also be the first line of the file. **Why:** the sound shall work with another AI too, which may begin the file with the heading.

**Decision (Claude, approved by the user, 2026-12-30):** the extension stops a sound that lasts longer than 60 seconds. **Why:** a very long file of the user must not keep a PowerShell process for ever.

- [x] **19. Choose and play a sound in the extension** (`src/questionSound.ts`, `test/features/Sound.feature`, rule `Sound.Chosen`): the setting, the path, both files in one start of PowerShell, no window, silence on other systems and in remote windows. The examples run the real command with a false `New-Object`.
  - **Fault:** a file that cannot be played ends in silence, a path becomes a command, or a window opens for a moment.
  - **Verification:** the examples of `Sound.Chosen`, red without the default as the second try and with the path inside the command.
  - **Done:** red without the default as the second try (2 examples) and with the path inside the command (the file named like a command). The table of `sound` runs with the bell, in task 20.
- [x] **20. The bell** (`src/questionBell.ts`, rule `Sound.NewQuestions`): one bell for each file, with the reading, the memory, the clock and the player from outside.
  - **Fault:** a round stays silent for good, or rings twice. No test of today knows this code.
  - **Verification:** the fast examples of `Sound.NewQuestions`, with a false clock. Red, each tried once: a ticked box always goes into the memory (F10), a report starts the round again (F11), a held file drops the round (F12), no memory of its own (F15).
  - **Done:** F10, F11, F12 and F15 each turn the examples red. An example found a fault on the way: with a file in the place of the memory folder, `mkdir` says `EEXIST`, and the round stayed silent; `diskMemory` now tells the two errors apart. The memory on the disk stands in `questionMemory.ts`, so that it can be tested without VS Code; the window tests load it with plain Node. The row of the scopes ("twice" for the user, "off" for the project) only checks that the bell takes the value it is given; the scope itself is tested in task 21. The rule starts with "Graspmark gives" now: the test library reads a line that begins with "When" as a step.
- [x] **21. The bell in VS Code** (`src/vsCodeQuestions.ts`, `src/extension.ts`, `package.json`, `test/support/portableVsCode.ts`, `test/window/`, `test/probe/index.ts`): the watcher, the search at the start, the memory on the disk, `onStartupFinished`, the scopes. All test copies of VS Code get `off` first.
  - **Fault:** the extension does not start without a formatted view, or misses a file that Git ignores or `files.exclude` hides.
  - **Verification:** the two slow examples, a test of the scopes in `package.json`, a test of the memory on the real disk with two writers at the same time.
  - **Done:** the two slow examples passed in the run of task 25. The first run did not start: the window tests load `src` with plain Node, so `diskMemory` moved into `questionMemory.ts`.
- [x] **22. The scripts without the marker** (`question-file.sh`, `question-file.ps1`, `QuestionFile.feature`, its steps, `questionScripts.ts`, `questionScripts.test.ts`): the rule `QuestionFile.SoundForQuestions` goes away. `QuestionFile.SoundChosen` keeps its examples for finished work and for a handoff.
  - **Fault:** `watch` still gives a sound, so the user hears each question twice.
  - **Verification:** `npm run test:skill`. The new test "`watch` starts no player" is red with the old scripts.
  - **Done:** 517 passed. The new test is red with the old scripts in both shells; for that the false player got back its `Play`, the way that does not wait. The examples of a question in `QuestionFile.SoundChosen` are now examples of finished work.
- [x] **23. Texts** (`SKILL.md`, `docs/user-guide.md`, `package.json`, `NOTES.md`, `plugin.test.ts`): who gives which sound, what works without the skill, where there is no sound. The skill still tells Claude to name the file in the chat, with a link.
  - **Fault:** none that a test can find, apart from the settings that `plugin.test.ts` compares.
  - **Verification:** a search for "sound" in these files finds no sentence that says something else than `spec.md`.
  - **Done:** the sound for new questions moved to "Question files and the Send button" in the guide. A search for "sound" found no other statement.
- [x] **24. Backlog and overview** (`.doc/plans-issues.md`, `.doc/rules-overview.md`, `CLAUDE.md`): the entry about the held marker goes away, the entry for macOS and Linux names the extension too, the new files stand in the layout.
  - **Verification:** `npm --prefix test run rules:overview` changes nothing more.
  - **Done:** `rules:overview` ran and `npm test` is green: 5935 passed, 678 skipped, 0 known failures.
- [x] **25. Slow tests:** `npm run test:all`, 4 to 5 minutes.
  - **Verification:** all green, 0 known failures.
  - **Done:** 7137 passed, 0 known failures. The run before it had 7 red examples of the clipboard ("Windows refused the clipboard"); they passed here.
- [x] **26. Guided manual check (manual, with the user):** the three steps in section 5 of `spec.md`, in the test copy of VS Code. No script of the skill runs, and the question file is not open.
  - **Verification:** the user hears what the chat announced. The outcome stands in `manual-check.md`.
  - **Done:** passed on 2026-12-30, all three steps. See `manual-check.md`.

## Part G: follow-ups of the second QA review

**Decision (user, 2026-12-30):** all five findings are repaired now. No test review (Phase 5) and no DRY and SOLID analysis (Phase 6). **Why:** the QA review already tried 24 faults, and the code is small.

**Decision (user, 2026-12-30):** a question file whose name has capital letters also rings when VS Code starts. **Why:** the watcher already takes it.

- [x] **27. The search at the start takes every letter case (review.md F23)** (`src/vsCodeQuestions.ts`, the window tests).
  - **Fault:** `Shop-Dialogue.md` is silent at the start of VS Code.
  - **Verification:** the waiting file of the slow example has capital letters and Git ignores it; red with the old pattern.
  - **Done:** the slow example is red with the old pattern and green with the new one.
- [x] **28. A player that cannot start does not fail (review.md F24)** (`src/questionSound.ts`).
  - **Fault:** the bell stays on the round, and this window never gives its signal.
  - **Verification:** a test that runs a program with a value that `spawn` refuses; red without the repair.
  - **Done:** the test is red without the repair.
  - **Second repair (re-review):** the first one left the bell free, but no sound played. The path with a zero sign or a line end now counts as unusable, so the usual sound plays. The new example of `Sound.Chosen` was red before the change; `test:all` 7166 passed, 0 known failures.
- [x] **29. Tests for the steps of the bell and for the promises (review.md F21, F22)** (`test/features/Sound.feature`, `test/support/questionBell.test.ts`).
  - **Fault:** the faults that the two findings list stay unnoticed.
  - **Verification:** each of the faults is tried once and turns a test red.
  - **Done:** eleven faults tried once, each turned a test red. New rows and one scenario in `Sound.feature`, three tests in `questionBell.test.ts`. The slow example now has a waiting file that Git ignores.
- [x] **30. Texts (review.md F25)** (`spec.md`, `docs/user-guide.md`, `package.json`).
  - **Fault:** none that a test can find.
  - **Verification:** read again.
  - **Done:** `spec.md`, the user guide and two settings texts. The rule of section 5 stood outside its code block after an earlier edit; it is inside again.
