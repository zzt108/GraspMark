# Tasks: a sound when a question waits

Specification: `spec.md`. Findings of the spec review: `spec-review.md`, all taken into the specification.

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
