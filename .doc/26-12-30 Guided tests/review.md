# QA review: guided tests, the bridge, and the spoken signal

Reviewed on 2027-01-01: `git diff origin/main` of `feature/guided-tests` at `2ab849d` (draft PR 25), against [spec.md](spec.md) and the decisions in [todo.md](todo.md).

## Summary and verdict

**Needs changes.** One fault can store an "OK" that the user never gave (F1). One slow test is out of date and red (F2). Two smaller points follow (F3, F4).

The design holds. The bridge, the copies in the user's folders, sending, the pause and the sounds do what the specification and the decisions say, apart from the findings below.

**The slow tests are not green.** The one run of `npm run test:all` was red, because one test window got stuck. The cause is not known. F2 was hidden behind it. A green run is still needed before the PR is marked ready.

## Spec compliance

| Part | Result |
| --- | --- |
| Spoken signal, sound before the voice, volume | as agreed. The new setting is missing in one test (F2) |
| Tools of the bridge, the place of a dialogue, counting of rounds | as agreed |
| `finish` keeps what the user has changed | not after a repeated `hand_over` (F3) |
| `wait`: answered, paused, replaced, finished | as agreed |
| Finding the window, token, `Origin`, `Host`, Restricted Mode | as agreed |
| State line, pause, a change taken back | as agreed |
| Buttons of a step | "Repeat" can give an answer (F1). The rest as agreed |
| "Set up Claude Code", copy of the bridge, copy of the skill | as agreed. One line of the spec is out of date (F4) |
| No text of a document in a log | as agreed. Errors name paths, as the user decided |
| `README.md`, `docs/user-guide.md`, `NOTES.md`, the skill | match the code |

## Findings

### F1 (high, fixed): A click on "Repeat" can tick and save "OK"

**Evidence:** `src/editor/guidedSteps.js:84`. When a row of buttons changes from "OK" and "Something else" to "Repeat", `fill` uses the first button again. It sets the new label, but leaves the old `data-sign="ok"` and `aria-pressed`. The click handler in line 67 reads `data-sign`, so the click on "Repeat" counts as a click on "OK", and the answer is saved.

**What goes wrong:** tried in Chromium on a copy, each time with a wrong "OK" in the file.

- **New round:** the page of round 1 is open, and its first step is answered with "OK". Claude writes round 2, and its first step is one that Claude has checked. "Repeat" looks pressed. The user clicks on it to see the two buttons, and the file gets `[x] OK`.
- **Finding added:** Claude adds its finding to a step that is open on the screen. The click on "Repeat" ticks "OK".
- **Answer taken back:** the user opens a page in which a checked step already has an answer, and takes the answer back. The click on "Repeat" then ticks "OK".

After "Send", Claude reads an "OK" that the user did not give. The specification says of this click: "It changes nothing in the file" (`spec.md:225`). No scenario of `GuidedStep.ButtonsShown` has a row that changes to "Repeat". The guided manual check did not meet this case.

**Proposed change:** tried on the copy. All the cases above are right then, and the scenarios of `GuidedStep.feature` stay green. Add a scenario for the new round and one for the answer that is taken back.

```diff
-			if (!sign) return;
+			if (!sign) {
+				delete button.dataset.sign;
+				button.removeAttribute('aria-pressed');
+				return;
+			}
```

### F2 (medium, fixed): The test of the settings screen does not know "Voice Volume"

**Evidence:** `test/features/View.feature:1382`. The slow scenario "The settings screen shows the settings of Graspmark only" lists 11 settings. Since `2ab849d` there are 12: "Graspmark › Questions: Voice Volume" comes after "Signal".

**What goes wrong:** the scenario is red in each run of `npm run test:all`. The product is right. The fast tests leave the scenario out, so nobody saw it. I found it by checking the recorded results of the slow run again, without the error of the stuck window.

**Proposed change:**

```diff
         | Graspmark › Questions: Signal                   |
+        | Graspmark › Questions: Voice Volume             |
         | Graspmark › Questions: Sound File               |
```

### F3 (low, fixed): After a repeated `hand_over`, `finish` can replace changes of the user

**Evidence:** `src/bridge/handOver.ts:29` and `src/bridge/dialogue.ts:138`. Each `hand_over` remembers the text of that moment as the known one. A second `hand_over` of the same round also takes in what the user has changed since the first one. `finish` then finds the known text and replaces it.

**What goes wrong:** tried on a copy. Claude hands a round over. The user ticks a box, writes a remark and saves, without "Send". Claude calls `hand_over` again, for example because the page did not open the first time. The user then answers in the chat, and Claude calls `finish`. The result is `finished`, and the remark is gone. Without the second `hand_over` the result is `paused`, and the remark stays. `spec.md:184` says: "If the user has changed anything, the answer is `paused`."

**Proposed change:** if the same round was already handed over and not read, keep the first known text. If Claude itself has corrected the file in between, `finish` then says `paused`, which loses nothing. A first form of this kept the remark on the copy, and the tests of the bridge stayed green. Add a test for it.

### F4 (low, fixed): Some lines of the specification are out of date

**Evidence and proposed change:** the code follows the later decisions in each case, so only `spec.md` changes.

- `spec.md:254` says "no path" in a log. The user decided on 2026-12-31 that an error is reported in full, also with a path. Write: "no text of a document, also not when a request fails. An error can name a path."
- `spec.md:251` says that the question about a changed skill does not come again after the user closes it. The decision of 2027-01-01, `spec.md:89` and the code say that it comes at each start until the user has answered it.
- Section 2 does not list `src/bridgeWindow.ts`, `src/pageOpening.ts` and `eslint.config.mjs`. The row of `package.json` lacks the setting `graspmark.questions.voiceVolume`.

**What goes wrong:** the next session takes the specification as agreed, and can "repair" the code to fit an old line.

## Tests

| Run | Result |
| --- | --- |
| `npm run lint`, type check of the tests | no problem |
| `npm test` | green: 7,932 passed, 730 slow ones skipped |
| `npm run test:all`, one run, 292 seconds | **red: 392 failed, 8,824 passed.** The tests of the skill in it passed |
| The recorded results of this slow run, checked again on a copy without the error of the stuck window | 7,257 passed, 12 failed, see below |

**Why so many were red:** `window-14: Error: Found 1 instead of 2.` (`test/window/realVsCode.ts:1623`, called from `openLinks`, line 1865). The test moves a tab into a second group with Ctrl+Alt+Right, and no second group came within the time limit. This is the preparation of a test for links, and the branch does not change this part. After such an error `test/support/observed.ts:30` stops every test that needs the windows. So the run says nothing about them.

**The 12 that were red on the copy:**

- 1 is F2.
- 9 belong to the three cases of `Link.FileOpened` that the stuck window did not reach. They are not checked.
- 2 are checks that need the original folder and its Git: `builtPage.check.ts` and `ownDiagrams.check.ts`. Both passed in `npm run test:all` in the repository.

**Do the new tests find their faults?** I put 19 faults into a copy, one at a time, and the fast tests turned red for each one:

- **Sound:** the voice without the sound, the voice before the sound, the volume not passed on.
- **Listener:** the token, `Origin` and `Host` not checked. `Shop2` counts as a part of `Shop`.
- **Bridge:** `finish` ignores unsaved text, a newer text is overwritten, the rounds of another pull request go on counting, the same answer after a pause is not noticed, a newer copy of the bridge is replaced.
- **Skill:** a changed skill is replaced without a question, `SKILL.md` is not taken away first.
- **Sending:** the tick keeps "PAUSED", a change taken back is not noticed.
- **Steps:** a click is not saved, a double click counts twice, a step under a group heading gets the buttons of another one.

The faults that the other tasks name were only compared with their tests by reading. This includes everything that only the slow tests show.

## Guided manual check

It ran on 2027-01-01 with `graspmark-0.2.25.vsix`, see [manual-check.md](manual-check.md). The user answered eight steps in two rounds, and each one went as expected. Claude checked Restricted Mode in advance: no page opened.

Task 26 came later. So nobody has checked by ear that the sound comes before the voice, or how "Voice Volume" works.

## Recommended follow-ups

- Run `npm run test:all` again after F1 and F2 are repaired. A green run does not explain the stuck window. If it comes back, look for the cause in `openLinks`.
- Let one stuck window fail only the tests that need it. Today it hides all other results, and so it hid F2.
- Listen once to the signal with "Voice Volume" at 100 and at a low value, after the next installation.
- The short description in `package.json` changed in `f8fd677`, and no task names it. Nothing to do if the user wanted it.

## As built

A round, from the page to the answer. The notes are the deviations from section 6 of the specification.

```plantuml
@startuml
!include ../style.puml
actor User
participant "Graspmark\n(VS Code)" as G
participant "File on the disk" as F
participant Bridge as B
participant Claude as C
C -> B : place
B -> C : file and number of the round
C -> F : write the round
F -> G : seen after a second
G -> User : signal: the sound, then the voice
C -> B : hand_over
B -> F : check, state line "waiting"
B -> G : open (with the token)
G -> User : page
B -> C : opened
note over B : F3: a second hand_over takes\nchanges of the user as known
C -> B : wait, in the background
User -> G : OK / Something else, Send
note over G : F1: "Repeat" can count as "OK"
G -> F : answers and tick
B -> F : read once a second
B -> C : answered
C -> B : take
B -> F : state line "in progress"
B -> C : the answers
@enduml
```

The parts, and what they write:

```plantuml
@startuml
!include ../style.puml
rectangle "Claude Code" as Claude
rectangle "Bridge\n(src/bridge)" as Bridge
rectangle "Listener of a window\n(bridgeServer, bridgeWindow)" as Listener
rectangle "Page with the buttons\n(openDocument, guidedSteps)" as Page
rectangle "Set up Claude Code\n(setUpClaude)" as Setup
file "Question file" as File
folder "Home folder: .graspmark\nwindows, rounds, bridge" as Home
folder "Home folder: .claude\nskill" as Skill
Claude --> Bridge : six tools, wait
Bridge --> File : state line, closing page
Bridge --> Home : rounds
Bridge --> Listener : short requests with the token
Listener --> Home : port and token
Listener --> Page : opens
Page --> File : answers, tick, PAUSED
Setup --> Home : copy of the bridge
Setup --> Skill : copy of the skill
@enduml
```

The states of a round are as in the second diagram of the specification. The one deviation is F3: "never sent, unchanged" also fits a changed page after a second `hand_over`.

## Re-review

On 2027-01-01: the uncommitted repairs of F1 to F4 (tasks 27 to 29), and the code that calls them.

**Verdict: all four findings are resolved. No new findings.**

| Finding | What was checked |
| --- | --- |
| F1 | "Repeat" loses the sign and the pressed state of the button before. On the way back, `fill` sets both again and adds the second button. The new scenarios cover the three cases of the finding |
| F2 | "Voice Volume" stands in the list, in the order of `package.json` |
| F3 | A round that waits keeps its first known text when it is handed over again. A new round still gets its own text. `take` sets the known text as before |
| F4 | The changed lines of `spec.md` match the code |

**The sequences for F3, followed in the code:**

- **The user ticks a box, Claude hands over again, the user sends:** `wait` says `answered`, `take` reads the answers, and `finish` works after that. If the user does not send, `finish` says `paused`.
- **Claude corrects its own round and hands it over again:** waiting, `take` and `place` work as before. If the user then answers in the chat, `finish` says `paused`, although only Claude has changed the file. The user has to press "Send" once. F3 accepted this price, and nothing is lost. The instructions of the bridge tell Claude not to write into the file after `hand_over`.

**Tests:** by reading, each new scenario for a repair fails without it. The row "nothing new" in `Bridge.feature` is green with and without the repair. It guards against a repair that always says `paused`.

**Not checked:** I ran no tests. The main session reports for `npm run test:all` 9,243 green tests and 1 red one, `Meta.OverviewCurrent`, because the overview was not generated again. By its diff, the overview now has the new scenarios.
