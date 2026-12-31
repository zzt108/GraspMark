# Spec review: guided tests, the bridge, and the spoken signal

Reviewed: [spec.md](spec.md) as approved on 2026-12-31, against the code on `bug/send-pause-gap` (`844f7bc`). There is no code of the feature yet. The findings come from reading; only F4 has a small command behind it.

## Summary and verdict

**Needs changes** before Phase 2. The architecture holds: the file as the only truth, no lasting connection, a short request to open a page. No finding asks for another design.

- **Two gaps are serious:** the plain form of `wait` has no sign of life, so it fails after 30 minutes (F1), and nothing says how `take` and `finish` write into a file that the user can save at the same moment (F2).
- **The bridge promises "the same meaning as the commands of the script".** The spec does not say where it differs, and no test proves it (F3, F5, F6, F7).
- **The definition of a step** also fits the title of the round (F8).
- **One existing rule becomes wrong,** and some files are missing from section 2 (F10, F11).

F9, F10 and F12 need a decision of the user. The others can be settled by wording.

## Findings

### F1 (high, fixed): The plain `wait` gives no sign of life, so it fails after 30 minutes

**Evidence:** `spec.md:83` says that `wait` is an MCP task, "else a plain call that goes to the background after 2 minutes". `facts.md:55`: a call without a response or a sign of progress fails after 30 minutes on `stdio`. The accepted fix S had the answer ("While waiting, the bridge reports progress every minute", `roast.md`, "The fixes"). The spec lost it.

**What goes wrong:** Claude Code has no tasks, or a feature flag is off. Claude hands a page over, and the user presses "Send" 45 minutes later. The call has failed after 30 minutes, and nobody notices the answer.

The same form has a second cost, also found in the roast (`roast.md`, "What the check of the fixes found", second row for `wait`): the second `wait` after `take`, which notices a pause, holds Claude for 2 minutes in each round before it goes to the background. The script never blocks. The trial (`spec.md:207`) asks only whether Claude goes on by itself.

**Proposed change:**

```diff
-`wait` is an MCP task if Claude Code supports that, else a plain call that goes to the background after 2 minutes.
+`wait` is an MCP task if Claude Code supports that, else a plain call that goes to the background after 2 minutes. The plain call reports progress every minute, because Claude Code ends a silent call after 30 minutes.
```

```diff
-**Trial at the start of part 2:** whether Claude goes on by itself when `wait` ends, in the terminal and in the desktop app, and whether the window of an administrator is found.
+**Trial at the start of part 2:** whether Claude goes on by itself when `wait` ends, in the terminal and in the desktop app, also when the user answers after more than 30 minutes; whether Claude can work during the second `wait`, or is held for 2 minutes; and whether the window of an administrator is found.
```

### F2 (high, fixed): Nothing says how `take` and `finish` write into the user's file

**Evidence:** `spec.md:78-79` says only "writes the state line". The script has a procedure for it (`claude-plugin/skills/graspmark/scripts/question-file.sh:88-120`): keep the byte order mark and the `\r` of the first line, read again just before writing, and start over if the text has changed. An own rule protects it, `QuestionFile.TextKept` (`test/features/QuestionFile.feature:176`). The examples of section 5 have nothing like it. "Every other byte is the same" stands only at `GuidedStep.AnswerKept`, which is about the page.

**What goes wrong:**

1. `take` reads the file.
2. The user corrects a remark. The page empties the done box, and VS Code saves (`src/sending.ts:88-91`).
3. `take` writes the text from step 1 with the new state line. The correction and the pause are gone from the file, and the old tick is back.
4. The document has no unsaved changes, so it takes over the text of the file (`src/fileJoin.ts:190`, the case `loads`). The correction is gone from the view too.

The script narrows this to a few milliseconds. A bridge written from this spec need not. A file with Windows line ends or a byte order mark can also change in the first line without any test noticing.

**Proposed change:** in section 3, below the table of the tools:

```diff
+**Writing the state line.** Only the first line changes. The byte order mark, the line end of the first line and every other byte stay. Just before writing, the bridge reads the file again. If it has changed, the bridge starts over with the new text, also with the checks for `paused` and `replaced`. It writes into the file itself and does not replace it by renaming.
```

And a rule or examples for it (the wording is the user's): Windows line ends, a byte order mark, no line end at the end, a save between reading and writing → the text of the save is kept.

### F3 (medium, fixed): "The tested rules hold for both" is not tested, and the differences are not named

**Evidence:** `spec.md:72` says that the tools "have the same meaning as the commands of the script, so the tested rules hold for both". The rules in `test/features/QuestionFile.feature` run against the two scripts only (`test/support/questionScripts.ts:8-16`). The spec plans a separate, shorter list in `Bridge.feature`. These behaviours of the script are neither in the text nor in the examples of `Bridge.AnswerNoticed`:

| Behaviour of the script | Where | Without it |
| --- | --- | --- |
| `watch` says `paused` only when the box is gone at two looks in a row | `question-file.sh:280-294` | A program that empties the file for a moment gives a false `paused` |
| `watch` remembers the text when it says `paused` | `question-file.sh:72-76` | The next `wait` says `paused` again at once |
| `finish` looks twice, `take` once | `question-file.sh:307`, `:320` | A false `paused` at `finish` |
| `finish` does not remember the text | `question-file.sh:319` | A correction that Claude has not read is lost |
| The file can be missing for a moment | `question-file.sh:277-279` | `wait` fails |
| The heading may lie in a code block, and spaces behind it do not count | `QuestionFile.feature`, "The heading tells one round from another" | A false `replaced` |

**Proposed change:** run the scenarios of `QuestionFile.OnlyNewAnswers`, `PauseNoticed`, `TextKept` and `FinishedTold` also against the bridge, as a third runner beside bash and PowerShell. That also covers most of F2. Then `Bridge.AnswerNoticed` needs only what is new, such as the restart of the bridge. In section 3, name the real differences: the checksum in place of the text, the place of the memory, who plays the sound (F7), and that `take` does not return the text (F5).

### F4 (medium, fixed): A window of an administrator can look dead, and its file is deleted for good

**Evidence:** `spec.md:68`: the file of a window that does not answer within one second "is deleted if the process is gone". The usual check in Node is `process.kill(pid, 0)`. For a process with more rights it fails with `EPERM` although the process lives, and only `ESRCH` means that it is gone. Tried on this computer with Node 24.22.3: process 4 gives `EPERM`, a number without a process gives `ESRCH`. The user's own VS Code runs as administrator (`spec.md:137`), and Claude's process does not.

**What goes wrong:** the extension host is busy for more than a second. The bridge gets no answer, the check throws, and the bridge takes the process for gone and deletes the file. The window writes its file only at its start, so no page opens there until the user reloads the window.

**Proposed change:**

```diff
-A window that does not answer within one second is left out, and its file is deleted if the process is gone.
+A window that does not answer within one second is left out. Its file is deleted only if the system says that there is no such process. "Access denied" means that it lives: a window of an administrator gives this answer.
```

Add the example "a window that does not answer, its process lives → left out, its file stays". The window should also write its file under a temporary name and rename it, and the bridge should skip a file that it cannot read as a whole without deleting it.

### F5 (medium, fixed): After `take`, Claude can read a half-changed answer

**Evidence:** `spec.md:78`: `take` remembers that the answers were read, and then "Claude reads the file itself". The script prints exactly the text that it remembered (`question-file.sh:313-314`), so the two could not differ.

**What goes wrong:** `take` answers `taken`. Before Claude's next call reads the file, the user begins to correct an answer. The page empties the done box and saves. Claude reads the unfinished text and works with it. The next `wait` says `paused`, but the work has begun. The skill says that a tick counts only while the done box is ticked in the saved file (`SKILL.md:115`), but no step makes Claude look at the box in this second reading.

**Proposed change:**

```diff
-| `take(file, heading, stateLine)` | writes the state line, remembers that the answers were read | `taken`, `paused` or `replaced`. Claude reads the file itself |
+| `take(file, heading, stateLine)` | writes the state line, remembers that the answers were read | `taken`, `paused` or `replaced`. Claude reads the file itself. If the done box is empty in the text that it reads, this counts as `paused` |
```

The skill needs the same sentence.

Note by the main session: solved in another way after round 8: `take` returns exactly the text that it remembers.

### F6 (medium, fixed): `hand_over` cannot be repeated for the same round

**Evidence:** `spec.md:76`: `hand_over` checks the file, remembers the round and opens the page, in this order. `spec.md:87`: it refuses "the same heading as the last round". The script's `written` can be repeated (`question-file.sh:262-269`).

**What goes wrong:**

- No window is open. `hand_over` remembers the round and answers "no window". The user starts VS Code and says so. Claude calls `hand_over` again and gets a refusal, because the heading is that of the last round. The page can only be opened by hand.
- The same happens when the protocol numbers differed and the user has updated, and when Claude corrects a mistake in the text before the user has answered.
- The user answers between the writing and `hand_over`. The box is ticked, so the file is refused. The skill of today then says "read the answers with `take`" (`SKILL.md:87`). The spec does not say whether `take` and `wait` work for a round that the bridge does not remember.

**Proposed change:**

```diff
-no number in the heading, the same heading as the last round, no done box as its last line, a ticked done box, or a step without its two boxes.
+no number in the heading, the heading of a round whose answers were already read, no done box as its last line, a ticked done box, or a step without its two boxes. As long as the answers were not read, `hand_over` can be repeated for the same round. If the box is ticked, the reason says that the user has already answered, and that `take` reads the answers. `take` works without a remembered round, and `wait` then says that `hand_over` is missing.
```

Add the examples "no window, then the same file again with a window → opened" and "ticked before `hand_over`, then `take` → `taken`". The example "the heading of the last round" in `Bridge.FileChecked` changes with it.

### F7 (medium, fixed): Old waits stay, and "finished" is silent without a window

**Evidence, old waits:** after `take`, Claude calls `wait` again to notice a pause (`SKILL.md:96`). Before a new round, the skill says "Stop the script that still watches the old round" (`SKILL.md:82`). The spec has no counterpart for `wait`.

**What goes wrong:** Claude writes round 4 into the file. The `wait` of round 3 ends with `replaced` and calls Claude, which then has to find out that the "other questions" are its own (`SKILL.md:103-106`). This happens in every round. Whether Claude can stop its own task or background call is not in `facts.md`.

**Evidence, the sound:** `finish` "asks for the sound" (`spec.md:79`) through a request to a window (`spec.md:70`). The script plays the sound itself, also when VS Code is closed (`question-file.sh:325`). Section 4 describes "No window" only for `hand_over` and `wait`. With `twice`, the sound takes more than 12 seconds, but a window counts as gone after one second.

**Proposed change:**

```diff
+- **A `wait` of an older round:** `hand_over` for the same file ends it with `replaced`, and the answer names the new round as Claude's own, so Claude does nothing. Claude hands the file over at once after writing it.
+- **`finish` without a window:** the state line is written, there is no sound, and the answer says so. The window answers the request `finished` before it plays.
```

Because the file changes before `hand_over`, the bridge can also see the new heading first. So `wait` should say `replaced` only after a few seconds, or the skill has to say that this `replaced` is expected. The trial can show which one is needed.

Note by the main session: proposed solution: `wait` says `replaced` only when the other heading has stayed for 10 seconds and no `hand_over` for the file has come. A `hand_over` of the new round ends the old `wait` at once, and the answer says that the new round is Claude's own.

### F8 (medium, fixed): By its definition, the title of the round is a step too

**Evidence:** `spec.md:117`: "A step begins at a heading and ends before the next heading of the same or a higher level. It is a step if it holds both signs `ok` and `other`". Each round begins with `# PR 25, round 3: …` (`spec.md:85`), and the steps have `##` (`spec.md:96`). So the section of the title goes to the end of the file and holds both signs of every step.

**What goes wrong:**

- The whole file counts as one more step, with several pairs of signs. A click that "ticks one and empties the other" has no clear pair there, and "the next step without an answer" can be the title.
- The same happens with a heading that groups steps, such as `## Look and feel` above two `###` steps.
- A section with only one sign is no step by this definition ("one sign missing → plain tasks"), but `hand_over` has to refuse "a step without its two boxes" (`spec.md:87`). Both need a definition that finds a damaged step.
- Two pairs under one heading are not described.

**Proposed change:**

```diff
-- A step begins at a heading and ends before the next heading of the same or a higher level. It is a step if it holds both signs `ok` and `other`, each in a task outside of code blocks.
+- A step belongs to the nearest heading above its signs, and ends before the next heading of any level. It is a step if it holds the signs `ok` and `other` exactly once each, each in a task outside of code blocks. If it holds only one of the signs, one of them twice, or `checked` without the other two, it is damaged: the view shows plain tasks, and `hand_over` refuses the file.
```

Add the examples "a title above two steps → two steps, each with its own buttons" and "two pairs under one heading → plain tasks".

### F9 (medium, fixed): The page that opens can take the keyboard from the user

**Evidence:** `spec.md:138`: "The user types in another file while the page opens: the page comes to the front of its group." Nothing is said about the keyboard. The existing way to open a formatted view takes it (`src/vsCodeLinks.ts:61-65`, no `preserveFocus`).

**What goes wrong:** the user writes a long remark in `Shop-dialogue.md`. Another session hands over `Shop-dialogue-2.md`, which lands in the same group and covers the remark in the middle of a word. The text is not lost (`retainContextWhenHidden`, `src/markdownEditor.ts:56`), but the next letters go to another page or to nowhere. The spec avoids this only during the countdown of "Send".

The host also does not know whether a countdown runs. It gets `keepOpen` at the beginning (`src/messages.ts:16-17`) and nothing when the user presses "Undo".

**Proposed change (the user decides):** the page never takes the keyboard. If the front tab of the group is a file that the user is working in, the page opens beside it.

```diff
-- **The user types in another file while the page opens:** the page comes to the front of its group. If that view counts down for "Send", the page opens beside it.
+- **The user types in another file while the page opens:** the page never takes the keyboard. If the user is in a formatted view or a text of this window, the page opens beside it, also during a countdown.
```

This also makes the question of the countdown superfluous, so no new message is needed. Add an example for the keyboard. Say too what happens if the file is already open as plain text: a second tab, or a switch.

Second round: not resolved for a question file that is already open on a tab: showing this tab can still cover the page in which the user types. See F27.

### F10 (medium, fixed): An existing rule and two texts say that both sounds are the same

**Evidence:** `spec.md:162`: "All rules are new, except `Package.OnlyNeededFiles`". But `QuestionFile.FinishedTold` says "the user hears the same sound as for a question" (`test/features/QuestionFile.feature:255-256`). With the new default, a question is spoken, and finished work plays the sound file (`spec.md:62`). The same sentence stands in `SKILL.md:147` and in the user guide ("The skill gives the same sound when the work for your answers is finished"). The setting `soundFile` says "The signal for a question, and for finished work" (`package.json`), and its first half holds only with `soundFile` as the signal. The rule text of `Sound.Chosen` says "If a file cannot be used, the usual sound is played" without a word about the speech.

**Proposed change:** name the two rules in section 5 as changed, and add `QuestionFile.feature` to section 2. A proposal for the wording, which is the user's:

```diff
 Rule: QuestionFile.FinishedTold
-    After the work for an answer is finished, Claude writes this into the first line of the question file, and the user hears the same sound as for a question.
+    After the work for an answer is finished, Claude writes this into the first line of the question file, and the user hears the sound file that is set as the signal.
```

### F11 (medium, fixed): Section 2 lacks files that the feature touches

**Evidence:**

| Missing file | Why it is needed |
| --- | --- |
| `src/editor/preview.js` | `comment()` hides only the sign of the done box and shows every other comment as source (`preview.js:287-292`). `listItem()` draws the tick boxes that become buttons |
| `src/markdownEditor.ts`, `src/vsCodeLinks.ts` | They own the open views and the way to show a formatted view. `src/messages.ts` too, if the page has to report a countdown (F9) |
| `scripts/editorBuild.ts` (only as `scripts/`), `Package.EditorUpToDate` | The list of host files that the editor is built from (lines 134-139) needs `src/guidedSteps.ts`, and the rule has one example for each such file. Else `npm run webpack` keeps an old editor |
| `scripts/licences.ts`, `Package.LicencesIncluded` | It writes the licences of the editor only. `dist/bridge.js` needs its own list |
| `package-lock.json`, and the dependency itself | The spec does not say whether the bridge uses the official MCP SDK, as `project-starting-spec.md:155` plans, or speaks the protocol itself. No MCP package is installed. The installed TypeScript is 4.5.4, with `moduleResolution: node`: whether it can read the types of the SDK is not checked |
| `test/support/questionScripts.ts`, `test/features/steps/Sound.steps.ts` | The false player replaces only `SoundPlayer` and passes every other object to the real `New-Object` (lines 48-49). The guard in `Sound.steps.ts` looks only for `SoundPlayer`, `SystemSounds` and `Beep`. So a test of the speech would really speak on the user's computer |
| `.doc/rules-overview.md`, `test/vitest.config.ts` | Generated again; a project for the tests that start the bridge |

**Proposed change:** add these rows, and one sentence to section 3 that says how the bridge speaks MCP, with the pinned version if it is the SDK.

Note by the main session: proposed solution: the official MCP SDK, as the starting specification plans, with a pinned version that Phase 2 chooses. If it does not work with the installed TypeScript, the user decides.

### F12 (medium, fixed): The signal comes before the check, not with the page

**Evidence:** in the diagram (`spec.md:228-233`), the check comes first, then "page and signal" together. In the code, the signal does not depend on the bridge: the bell rings when the file has a heading and an empty done box and has stayed the same for one second (`src/questionBell.ts:46-52`, `:86-102`, `:124-127`). Claude writes the file first and calls `hand_over` in its next step, usually some seconds later.

**What goes wrong:**

1. Claude writes a round in which one step lacks "Something else".
2. The voice says "GraspMark 2". The user looks, and the page is not there, or the old tab already shows the round. The user begins to answer.
3. `hand_over` refuses the file. Claude corrects it while the user is in it.
4. The heading is the same, so there is no second signal (`src/questionBell.ts:107`).

Section 2 adds to the doubt: `src/questionRound.ts` holds the "checks of a question file", "shared by the bridge and the bell". If the bell used the checks of `hand_over`, a question file without a number in its heading would become silent, against `Sound.NewQuestions` and the user guide ("with a heading and an empty done box").

**Proposed change:** say that the bell keeps its own, weaker condition, and correct the diagram:

```diff
 C -> F : write the round
+F -> G : seen after a second
+G -> User : signal
 C -> B : hand_over
 B -> F : check
 B -> G : open (with the token)
-G -> User : page and signal
+G -> User : page
```

The user decides whether that is good enough. The other way costs more: `hand_over` gets the text, checks it, and only then writes the file.

### F13 (medium, fixed): Who may read the key is not said

**Evidence:** the plan and the facts ask for files "readable only by the user" (`project-starting-spec.md:298`, `facts.md:64`). The spec says only that the window "writes a small file into `~/.graspmark/windows/` with port, token and process id" (`spec.md:68`). `Bridge.OnlyKeyAccepted` calls the key secret, and no example checks the file.

**What goes wrong:** on Linux and macOS, where the extension runs too, a new file is usually readable by every user of the computer. Another user reads the token, gets the names of the open folders with `hello`, and opens pages. On Windows the file takes over the rights of the user's home folder, so it is fine there, but not if `GRASPMARK_HOME` names a folder that others can read.

**Proposed change:**

```diff
-It writes a small file into `~/.graspmark/windows/` with port, token and process id, and deletes it when it closes.
+It writes a small file into `~/.graspmark/windows/` with port, token and process id, and deletes it when it closes. The token is new at each start and random. Only the user can read the folder and the file: on Linux and macOS through their mode (`0700`, `0600`), on Windows through the rights of the home folder.
```

### F14 (medium, fixed): The manual check cannot run as described

**Evidence:** "The page is handed over by the bridge to the test copy of VS Code" (`spec.md:209`). But a test copy has a folder of its own through `GRASPMARK_HOME`, so that it does not get the user's pages (`spec.md:140`). A bridge that Claude Code has started without this variable looks into `~/.graspmark` and does not find the test copy. The test copies also start with the sound `off` (`test/support/portableVsCode.ts:39`), and point 1 of the check needs the voice. Before the merge, the user's own VS Code does not have the new version (`CLAUDE.md`, "Manual check"), so there is no copied bridge in the home folder either. The trial at the start of part 2 has the same need.

**Proposed change:** describe the setup in section 5: a second, temporary entry in Claude Code that starts the bridge of the test copy with `GRASPMARK_HOME` set, a new Claude session, because the tools are loaded at its start, the test copy with `sound` on, and the removal of the entry afterwards. The entry changes the user's Claude Code settings, so the user has to agree to it.

### F15 (low, fixed): What a step does after a reload, and where the cursor goes, is open

**Evidence:** `spec.md:119-120` and `GuidedStep.ButtonsShown`.

- "Repeat" changes nothing in the file. A step has the sign `checked`, the user clicks "Repeat" and "Something else", then closes and opens the view: by the rule, the step shows only "Repeat" again, and the user's answer is hidden.
- "The next step without an answer": it is not said whether a step that Claude has checked counts. If so, "OK" leads the user to steps with nothing to do. "Claude sees them as open" (`spec.md:149`) has the same gap.
- "The cursor goes behind the remark": the line `Remark:` has no sign, and its word is in the user's language. No example describes the place, for example with a remark of two lines, or without the line.

**Proposed change:** a checked step with a ticked answer shows both buttons at once. A checked step without an answer is skipped and does not count as open. The cursor goes to the end of the last line of the step that is not empty. One example for each.

### F16 (low, fixed): A click is not saved if the file has just changed

**Evidence:** `GuidedStep.AnswerKept`: a click "is saved in the file at once". The existing message `save` does not save if the file has newer text, so that the user can read it first (`src/sending.ts:51-52`). The text is joined, but nobody saves afterwards, and with an empty done box the page says nothing about it (`src/saveState.ts:71-72`).

**What goes wrong:** Claude corrects a word in the file while the user clicks on "OK". The click stands only in the document until the next click, or until "Send".

**Proposed change:** say in section 3 that a click also saves after a join, as the pause does, and add the example "the file changes at the moment of the click → both are in the file".

### F17 (low, fixed): Some edge cases have no example, and some conditions are not exact

- **Logs:** "no path and no text of a document, also not when a request fails" (`spec.md:141`) has no example. `Privacy.NoDocumentTextInLogs` is the place for it. The log of the bridge is new: Claude Code keeps what an MCP server writes to its error output.
- **Restricted Mode** (`spec.md:136`): the plan calls it a condition for a release (`project-starting-spec.md:377`), but no example or manual step proves it.
- **Paths:** no example compares `C:/Git/Shop/a.md` with the folder `c:\Git\Shop`, or `C:\Git\Shop2\a.md` with the folder `C:\Git\Shop`. The memory of the rounds needs the same form of the path. `pathForm` and `keyOf` in `src/questionPlaces.ts:18-23` have it.
- **"No number in the heading":** `# PR 25: approval` has a number and no round, and passes. Either say that this is accepted, or look for a second number after "PR".
- **"No state line in the first line":** what counts as one is not said. A line that begins with `> ` would do.

Second round: the point about the state line is not resolved: `spec.md` still does not say what counts as one. See F24. The other points are resolved.

### F18 (low, fixed): Copying the bridge: the version and two windows at once

**Evidence:** `spec.md:66`. VS Code opens several windows at its start, and each one copies the bridge.

- With one fixed temporary name, two windows write the same file, and one renames it while the other still writes. A name of its own for each process avoids that. A failed copy must not stop the start of the extension.
- It is not said how the extension learns the version of the copy that is there, and what happens if it cannot read one.
- The command "Connect Claude Code" run for a second time is not described: does the user see the error of `claude mcp add`, or does Graspmark say that it is already connected?

### F19 (low, fixed): The brief and the diagram of the states differ from the text

- `brief.md` promises that, if Claude does not go on by itself, the waiting stays as today and the rest is built anyway. `spec.md:83` says that the work stops and the user decides.
- The diagram of the states has no way from "Waiting" to "Paused" for a user who empties the box after "Send" but before `take`. `take` answers `paused` then (`spec.md:78`).

**Proposed change:** one sentence in the brief, "then you decide how it goes on", and one arrow:

```diff
 [*] --> Waiting : hand_over
 Waiting --> InProgress : Send, take
+Waiting --> Paused : Send, then the box is emptied\nbefore take
```

Note by the main session, for all findings: F1 to F14 were checked against the code and the documents they name, and all hold. The sequences were read, not reproduced.

### F20 (high, fixed): `place` gives the next round without looking whether the user has answered the last one

**Evidence:** `spec.md:86` and `:113`: `place` "counts the round" and answers with the path, the number and the beginning of the heading. It says nothing about the state of the file. Today the skill protects the answers: "Before you write a new round, read the file. If the user has changed something since the last `take`, deal with that first" (`SKILL.md:82`). `spec.md:92` leaves in the skill "only how to write good questions, and the scripts as the reserve", so this sentence goes away. `spec.md:165` says that a new session "can call `wait` with the same file", but no tool tells the new session that a round waits.

**What goes wrong:**

1. Session A hands over round 3 and ends. The user answers and presses "Send".
2. Session B goes on with the work. It calls `place` with the same `work` and gets the same file and a number.
3. It writes its round into the file. The answers to round 3 are gone, and nobody has read them.

The same happens inside one session, when the user corrects an answer after `take` and Claude writes the next round. Claude Code usually lets Claude overwrite a file only after reading it, which softens this, but the spec does not rely on it and the bridge does not check.

It is also open what a repeated `place` counts. The only examples are "answers read, next round → 2" and "`hand_over` repeated → the same number" (`spec.md:242`). Claude calls `place` again when the pull request is opened, a new session calls it, and Claude can simply repeat it. If the round still waits, the number must not go up. If the pull request is opened while round 6 waits, its heading names the work and the memory names the pull request, so a repeated `hand_over` of round 6 is refused.

**Proposed change:** `place` looks into the file first, with the same checks as `take`:

```diff
-| `place(folder, work, pr, stateTexts)` | finds or takes the question file of this work, counts the round | the path, the number of the round, and how the heading has to begin |
+| `place(folder, work, pr, stateTexts)` | finds or takes the question file of this work, counts the round | `free` with the path, the number of the next round, and how the heading has to begin. If the last round is not over, its state instead of a new number: `waiting`, `answered` or `paused`, and the next step (`wait` or `take`) |
```

```diff
+- The number goes up only when the answers of the last round were read and the text has not changed since. Until then `place` can be repeated and gives the same round. A new number `pr` counts from the next round on.
+- `take` can be repeated: it returns the text again as long as the box is ticked. So a new session gets answers that the old one has read but not worked on.
```

Examples: "round 3 is sent, a new session calls `place` → `answered`, no new number"; "the user has corrected an answer after `take` → `answered`"; "`place` twice before the writing → the same number"; "the pull request is opened while round 6 waits → round 6 stays valid"; "`take` twice → the same text".

### F21 (high, fixed): The same work under another name gets a new file and begins with round 1

**Evidence:** `spec.md:94`: a dialogue is "named by `work` and, once it exists, by the number of its pull request". `work` is a free text of Claude. `spec.md:241` promises "the same work again, also from a new session → the same file". Nothing says how two names are compared, what counts if `pr` agrees and `work` does not, or what a new session does that does not know the name.

**What goes wrong:** session A calls `place` with "Guided tests". Session B goes on from a handoff file and calls it with "Guided tests and bridge" or "Irányított tesztek". The bridge takes this for new work: file 2, round 1. The round in file 1 waits for ever, answers there are never read, and file 1 stays taken (F23). Each new session can do this, so the main promise of `Bridge.PlaceKept` rests on Claude choosing the same words, which is the weakness that the user wants to remove (`facts.md`, round 8).

**Proposed change:** the number of the pull request decides if it is known. Else the bridge does not guess, but shows what runs:

```diff
+- If `pr` belongs to a running dialogue, that is the dialogue, whatever `work` says. Names of works are compared without large and small letters and without spaces at the ends.
+- If other dialogues run in the project and none has this name, `place` takes no file. It answers with their names, pull requests and rounds. Claude then repeats the call with one of these names, or says with `isNew` that it is another piece of work.
```

Examples: "same `pr`, other name → the same file"; "`guided tests` after `Guided tests` → the same file"; "an unknown name while a dialogue runs → the list, no file is taken"; "the same call with `isNew` → number 2".

### F22 (medium, fixed): A file that `place` has given but Claude has not written yet counts as free

**Evidence:** `spec.md:101`: "Deleting a question file frees it", and the example "the file was deleted → free" (`spec.md:241`). `spec.md:86`: `place` gives a path; Claude writes the file afterwards (diagram, `spec.md:274-276`). The first dialogue of a project, and each first use of number 2 or 3, has no file at that moment.

**What goes wrong:** session A calls `place` and gets number 1. It writes its questions, which takes a minute. Session B calls `place`. The memory has an entry for number 1, but no file is there, so the bridge takes it for deleted and gives number 1 to B too. Both write the same file, and one set of questions is lost. The file in `rounds/` that only one can create (`spec.md:100`) does not help: it protects the same moment, not the minute after it.

**Proposed change:**

```diff
-Deleting a question file frees it.
+Deleting a question file frees it. A file that was given by `place` and never handed over does not count as deleted: it stays taken for one hour.
```

Example: "number 1 was given and is not written yet, another work asks → number 2".

### F23 (medium, fixed): A dialogue that nobody finishes keeps its file for ever

**Evidence:** `spec.md:96` and `:98`: only `finish` frees the file. But `finish` answers `paused` if the box is not ticked (`spec.md:90`, `:244`; the script does the same, `question-file.sh:99-103`). So a round that was never sent cannot be finished. The spec names one way out, deleting the file (`spec.md:101`), and nobody tells the user about it. Today the skill does: "Say in the chat which file still waits, and that deleting it frees the place" (`SKILL.md:44`).

**What goes wrong:**

- The user answers in the chat ("merge it, we are done") or drops the work. `finish` says `paused`, although nobody has paused. The file goes on saying "waiting for you", and its number is taken for ever.
- A session ends after `take` and nobody goes on with the work. The file says "in progress" for ever.

With the time, new dialogues get the numbers 3, 4, 5, and the voice says numbers that mean nothing to the user.

**Proposed change:**

```diff
+- If `place` gives a number above 1, its answer names the works that hold the lower numbers, with the time of their last change. Claude tells the user in the chat, and that deleting a file frees it.
+- `finish` also works for a round that was handed over and never sent, if its text is still as `hand_over` left it. The user has answered in the chat then, or the work was dropped, and `outcome` says so.
```

Examples: "handed over, never sent, unchanged → `finished`"; "handed over, never sent, one answer ticked → `paused`, the file stays as it is".

### F24 (medium, fixed): `take` without `hand_over` overwrites the heading, and nothing says what a state line is

**Evidence:** `spec.md:103`: "Claude writes the file from the heading on. If the first line is no state line yet, `hand_over` puts one in front." `spec.md:107`: "Only the first line changes, or `hand_over` puts it in front." `spec.md:117`: "`take` works without a `hand_over`", with the example "ticked before `hand_over`, then `take` → `taken`" (`spec.md:240`).

**What goes wrong:**

1. The file is open in a tab. Claude writes round 4, whose first line is `# PR 25, round 4: the merge`.
2. The user answers and sends before Claude calls `hand_over`.
3. `hand_over` refuses the file, because the box is ticked, and names `take`.
4. `take` changes only the first line, and that is the heading. The file has no heading now, and Claude's next checks of the round have nothing to compare.

The checksum "of the text without its first line" (`spec.md:109`) lacks the heading in the same case.

What counts as a state line is not said either (already asked in F17). If every line with `> ` counts, a round that begins with a quote loses this line. If only the three texts of `stateTexts` count, a line from the script or in another language stays, and a second one is put in front of it.

**Proposed change:**

```diff
-If the first line is no state line yet, `hand_over` puts one in front.
+A state line is a first line that begins with `> ` and one of the signs ⏳ and ✅. If the first line is none, `hand_over` and `take` put one in front. A text of the state line with a line break is refused.
```

`spec.md:107` changes in the same way ("or `hand_over` or `take` puts it in front"). Examples: "ticked before `hand_over`, no state line, then `take` → the heading is still there"; "the first line is another quote → it stays"; "the line of the script → replaced".

### F25 (medium, fixed): `finish` does not see text that the user has not saved yet

**Evidence:** `spec.md:119`: "If the text differs from the one that `take` has returned, `finish` changes nothing, so no answer of the user is lost." The bridge compares the file on the disk. It does not know what stands unsaved in VS Code.

**What goes wrong:** after `take` the user corrects a remark, and `finish` writes in the moment before the save of the pause is over. In the formatted view this moment is short, unless the save is refused. In the plain text view, which has no pause of its own, it lasts until the user saves; without a formatted view nothing is joined there, and VS Code reports a conflict at the save. In the formatted view:

1. The document joins the closing page with the correction (`src/fileJoin.ts:192`). I ran `joinWithFile` with such texts: the result is the closing page with `Remark: wait, not yet` as its last line. The questions and the done box are gone.
2. `Pause` looks into the file, finds no ticked box, and takes the pause for saved (`src/sending.ts:134`). So nothing is saved and nothing is reported.
3. Without a done box there is no button (`src/editor/sendBar.js:282`). The correction stays unsaved in the view. Claude has said "finished" and never learns of it.

The text is not lost, but the answer is. With a new round instead of a closing page this exists today; the closing page makes it final, because no "Send" follows.

**Proposed change:** the bridge can ask, because a window is only one request away:

```diff
+Before `finish` writes, the bridge asks each window whether the file has unsaved changes there. If so, it waits up to 5 seconds for them and then answers `paused`. Without a window nothing is unsaved.
```

This needs one more request beside `hello`, `open` and `finished` (`spec.md:80`). If that is too much, the sentence in `spec.md:119` should at least promise only saved answers. Example: "the user has typed a correction that is not saved yet → `paused`, the file stays as it is".

### F26 (medium, fixed): The `wait` that still runs says `paused` when Claude itself replaces the text

**Evidence:** after `take`, Claude calls `wait` again to notice a pause (`spec.md:252`, "the second `wait`"; `SKILL.md:96`). `wait` says `paused` when the box is emptied or gone (`spec.md:208`). Two steps of Claude look the same to it:

- **`finish`:** the closing page has no done box (`spec.md:119`). Only a new `hand_over` ends an old `wait` (`spec.md:161`); `finish` is not named.
- **A new round before its `hand_over`:** its box is empty and its heading is another one. `replaced` comes only after 10 seconds (`spec.md:161`), but the script needs only two looks, one second apart, for `paused` (`question-file.sh:280-294`). The script asks for the heading first, so it cannot confuse them. The spec does not give this order.

**What goes wrong:** right after "finished", Claude gets `paused`, tells the user that it waits for the next "Send", and stops. There is no Send button in the file.

If the new round or the `finish` comes from another session, its bridge is another process, so "at once" in `spec.md:161` needs the memory on the disk.

**Proposed change:**

```diff
+- **A `wait` when the work is finished:** `finish` ends it with `finished`, and Claude does nothing.
+- **The order of the checks:** `wait` looks at the heading first. As long as another heading stands there, it says nothing for 10 seconds, also not `paused`. It reads the memory of the round once a second too, so that it notices a `hand_over` or a `finish` of another bridge.
```

The table (`spec.md:88`) gets the answer `finished`. Examples: "`finish` while a `wait` runs → `finished`, not `paused`"; "a new round is written, `hand_over` comes 5 seconds later → no `paused`".

### F27 (medium, fixed): A question file that is already open covers the page in which the user types

**Evidence:** `spec.md:172`: "the page never takes the keyboard. If the user is in a formatted view or a text of this window, the page opens beside it", but "If the file is already open as a formatted view, that tab is shown". The example says the same: "the page is already on a tab → that tab comes to the front" (`spec.md:238`). A dialogue stays in its file (`spec.md:96`) and the user guide says "Keep it open in a tab" (`docs/user-guide.md:322`), so from the second round on this is the usual case, not the rare one.

**What goes wrong:** `GraspMark-dialogue.md` and `GraspMark-dialogue-2.md` are two tabs of one group. The user writes a remark in the second one. Claude hands over a round in the first one. Its tab comes to the front of the group and covers the page in which the user writes. That is what F9 described, and the decision "A page never interrupts the user's typing" (`spec.md:27`) forbids it.

**Proposed change:**

```diff
-If the file is already open as a formatted view, that tab is shown.
+If the file is already open as a formatted view, that tab is shown. If this tab would cover the page in which the user is, the file opens a second time beside it.
```

Two views of one document are already possible (`src/markdownEditor.ts:65-66`). Example: "two question files on tabs of one group, the user types in the second, a round comes in the first → shown beside it, the next letter goes to the page of the user".

A smaller point: a page is nearly always active in a window, also when the user works in another program. So "Else it opens in the full width" will rarely happen. If the window does not have the focus, nobody types in it, and the full width would do.

### F28 (medium, fixed): The bridge cannot know how the heading begins, and its check lets wrong numbers pass

**Evidence:** `place` answers "how the heading has to begin" (`spec.md:86`). But "the word for 'round' is in the user's language" (`spec.md:113`), and Claude gives only the three texts of the state line (`spec.md:103`). The order differs too: the brief shows "PR 25, 3. kör", the spec "PR 25, round 3". `hand_over` refuses a heading that "lacks the pull request … or the number of the round" (`spec.md:117`), without saying how it looks for them.

**What goes wrong:** the bridge can only look for the two numbers anywhere in the line.

- `# PR 25, round 4: the 3 open points` passes, although `place` gave 3.
- `# PR 25: 3 approvals` passes without a round.
- In `# PR 3, round 3` one number would do for both.

**Proposed change:** Claude gives the pattern once, and the bridge compares exactly:

```diff
-The word for "round" is in the user's language. The bridge counts: `place` gives the number.
+Claude gives the word order once with `place`, in the user's language, as a pattern such as `{work}, round {n}` or `{work}, {n}. kör`. The bridge counts and fills it in: for `{work}` it puts `PR 25` or the name of the work. `place` returns the whole beginning, for example `# PR 25, 3. kör: `, and `hand_over` accepts only a heading that begins exactly like that.
```

Examples: the Hungarian pattern; the three headings above → refused; a name of a work with a digit in it, such as "Milestone 3".

### F29 (medium, fixed): The scripts as the reserve do not fit the new rules

**Evidence and what goes wrong:**

- **The closing page:** "With the scripts as the reserve, Claude writes the same page itself" (`spec.md:119`). If Claude writes it before the script's `finish`, that finds no ticked done box and ends with `paused`, without a state line and without the sound (`question-file.sh:99-103`, `:320-324`). If Claude writes it afterwards, it writes over a correction that `finish` has let through on purpose (`question-file.sh:319`), and the script that still watches says `paused` or `replaced`.
- **A script session takes a file of the bridge:** the skill leaves a file to another session only "if the state line says that the file waits" (`SKILL.md:44`). A dialogue of the bridge that is "in progress" does not say so. The script session writes its questions into it, against `Bridge.PlaceKept`.
- **The bridge takes a file of a script session:** a file that it does not know is free after 24 hours if its box is ticked (`spec.md:101`). The user sends answers on Friday, the session reads them on Monday, and in between another session has asked in this file. The state line still says "waiting", so nobody has read them.

The second and the third case need only one project with one session that has the bridge and one that has not, for example a session that was started before the connection.

**Proposed change:**

```diff
-counts as taken if its done box is empty or if it was changed in the last 24 hours.
+counts as taken if its done box is empty, if its state line has the sign ⏳, or if it was changed in the last 24 hours.
```

```diff
-With the scripts as the reserve, Claude writes the same page itself.
+With the scripts as the reserve, Claude runs `finish`, stops the script that watches, reads the file once more, and only then writes the same page itself.
```

And the skill says that a file is free only if it has no done box, or if its state line says "finished". Section 5 gets the example "an unknown file, sent two days ago and still ⏳ → taken".

### F30 (medium, fixed): The duties that `place` takes over from the skill have no examples

**Evidence:** `spec.md:94`: `place` "finds the main folder of the project, the folder from the settings and the name of the file, and keeps the file out of Git". The examples of `Bridge.PlaceKept` (`spec.md:241`) cover only the linked worktree. In the skill these are four steps with conditions (`SKILL.md:41-43`).

**What goes wrong without them:**

- **Git:** the file with the user's answers gets into a commit. In this project that would be public. The skill checks three paths with `git check-ignore`, writes into `info/exclude`, and takes another name if Git already tracks the file. That other name is not defined for the bridge, which only knows numbers.
- **The folder:** a project from a stranger names `../other` or `C:/Users` in its settings. The scripts refuse that (`QuestionFile.SettingsRead`), and `folderInProject` does it in the extension (`src/questionPlaces.ts:48-53`). For the bridge no example asks for it.

**Proposed change:** add these examples to `Bridge.PlaceKept`, or to a rule of its own: "the setting names `docs` → the file is there"; "the setting names `../other` → the usual place"; "no setting, the project has `.doc` → there"; "the project has Git → Git ignores the file, its images and the files with other numbers"; "called twice → one line in `info/exclude`"; "Git already tracks number 1 → number 2"; "no Git → the folder of the project". For the folder, the bridge can use `folderInProject`.

### F31 (low, fixed): What stays of the count after `finish` is not said

**Evidence:** `finish` "frees the file" (`spec.md:90`), and the memory of a round holds the work and its number (`spec.md:109`). If the same work asks again (`spec.md:98`), it is open whether it goes on with 8 or begins with 1, also if another work has used the file since.

**What goes wrong:** after the merge there is one more question for PR 25. If the count begins again, the heading can be the same as the last one, for example `# PR 25, round 1: approval of the commit` twice. The bell keeps the last heading of a file, and the closing page does not change that, because it has no done box (`src/questionBell.ts:50-51`, `:107`, `:116`). So the second question stays silent.

Also, "it gets the same file if that is still free" (`spec.md:98`) contradicts "A new dialogue gets the free file with the lowest number" (`spec.md:97`, and the rule) when number 1 and number 2 are both free. No answer of the user asks for the first one.

**Proposed change:** keep the count per pull request or work, apart from the file, and drop the exception:

```diff
-The closing page stays there until the next dialogue needs the file. If the same work asks again later, it gets the same file if that is still free.
+The closing page stays there until the next dialogue needs the file. If the same work asks again later, this is a new dialogue, but its rounds go on counting.
```

Examples: "PR 25 finished after round 7, then one more question → 8"; "PR 25, then PR 26, then PR 25 again → its count goes on".

### F32 (low, fixed): A corrected heading does give a second signal

**Evidence:** `spec.md:115`: "If `hand_over` then refuses the file, Claude corrects it without a second signal." The bell knows a round by its whole heading (`src/questionBell.ts:107`, `src/questionMemory.ts:18`). `hand_over` refuses a file for its heading in three cases (`spec.md:117`): the pull request, the name of the work, or the number is wrong. The correction changes the heading, so the bell rings again. With `twice` the first signal may still wait, and only one is heard.

**Proposed change:**

```diff
-If `hand_over` then refuses the file, Claude corrects it without a second signal.
+If `hand_over` then refuses the file, Claude corrects it. This gives a second signal only if the heading changes.
```

### F33 (low, fixed): Some scenarios of the script cannot run against the bridge

**Evidence:** `spec.md:250` runs all scenarios of `QuestionFile.OnlyNewAnswers`, `PauseNoticed` and `TextKept` against the bridge. "The heading tells one round from another" (`QuestionFile.feature:83-96`) gives the script a heading of its own to watch for. The bridge's `wait(file)` has no such parameter. Its headings `# Code`, `# Round é` have no number, so `hand_over` refuses them. "Round 1" also has no name of a work, unless the test calls the work "Round".

**Proposed change:** except this outline by name, and give the bridge examples of its own for it: spaces behind the heading → the same round; `# ` in a code block above the heading → what counts; the letter é written as one sign and as two → what counts. Say too that `replaced` takes 10 seconds there, or let the test set the clock.

### F34 (low, fixed): Claude Code cuts long instructions and moves long answers into a file

**Evidence:** <https://code.claude.com/docs/en/mcp.md>, read on 2026-12-31: Claude Code cuts the instructions of a server, and the description of a tool that loads at the start, after 4,096 characters. A result of more than 50,000 characters is saved to a file, and Claude gets a reference, unless the tool declares `anthropic/maxResultSizeChars`. The usual limit for the output of a tool is 25,000 tokens.

**What goes wrong:**

- `spec.md:92` moves the explanation from the skill into the descriptions and the instructions. What stands behind the limit is missing, without a message to us.
- The question files of today have 1.5 to 3 KB, so `take` is far from the limits. But a round with a long diff or many steps can reach them, and `take` has already noted the answers as read then.

**Proposed change:** one sentence in section 3: the instructions of the server stay below 4,096 characters, with a test for it, and `take` declares a higher limit for its answer. And `take` can be repeated (F20).

### F35 (low, fixed): Other texts still say that there is one file, and the bridge does not give all settings

- **One file for each project:** `docs/user-guide.md:322` ("Each project has one question file") and `CLAUDE.md` ("Every question goes into `.doc/GraspMark-dialogue.md`, always this one file"). Section 2 names both files, but only for "how to connect, what Graspmark stores, the layout" (`spec.md:57`). A `CLAUDE.md` wins over the skill (`SKILL.md:10`), so in this project Claude would go on using number 1 for everything.
- **The settings:** before each round Claude needs `askInFile` and `diagrams` (`SKILL.md:12-27`). `place` reads only the folder. So Claude still has to run the script for each round, also with the bridge, although reading settings is a fixed task (`spec.md:26`).

**Proposed change:** add "one file for each piece of work" to the row of section 2. Let `place` return `diagrams` with its answer. `askInFile` is needed before `place`, so the skill has to say how Claude gets it: from the script as today, or from a small tool `settings(folder)`.

### F36 (low, fixed): What the user writes into a closing page is overwritten

**Evidence:** after `finish` the file is free, and the closing page stays "until the next dialogue needs the file" (`spec.md:98`). There is no Send button and no `wait` any more (`spec.md:119`).

**What goes wrong:** the user reads the outcome and writes below it "but the icon is still wrong", and saves. Nobody is told. The next dialogue gets this number and writes over the sentence.

**Proposed change:** the bridge keeps the checksum of the closing page. If the text has changed when `place` wants the file, it takes the next number and says in its answer which file has a remark of the user. Example: "the user has added a line to the closing page → the next dialogue gets another file, and the answer names this one".

## Checked and fine

- **Decisions of the user:** the points in section 1 agree with `facts.md`, rounds 1 to 5. That the count of the rounds goes on when the pull request is opened agrees with the diagram that the user saw in the question file.
- **The key, `Origin` and `Host`:** together they keep out web pages, also with a changed DNS name, and other computers. `hello` needs the token too. A dead window's token that reaches another program on the same port is worth nothing.
- **The path to open:** only `.md`, only existing files, no network address. The bridge sends only the path.
- **The speech:** the text goes through an environment variable, as the path of a sound does today (`src/questionSound.ts:29-33`), PowerShell is started by its full path, and `playSound` has a limit of 60 seconds. A fallback to the sound file fits into the same command.
- **Several windows and the signal:** only one window can add a round to the memory (`src/questionMemory.ts:36-40`), so the name is spoken once.
- **The name that is spoken:** it comes from the name of the file, and `isQuestionFile` guarantees its form.
- **A window that closes or reloads during `wait`:** nothing depends on it. The countdown of a hidden view goes on, as `Send.CountdownFirst` says.
- **A failed save:** the box stays empty on the disk, so `wait` goes on. The findings of the roast about this are answered.
- **A click on a step after "Send":** `changedByUser` empties the done box (`src/editor/sendBar.js:174-196`), and `Pause` saves it.
- **The time of the file:** Graspmark sets an old time for a moment during a save (`src/fileOnDisk.ts`). The bridge compares the text, so this does not matter.
- **The new setting:** with the scope `application` it fits the test in `test/support/plugin.test.ts`, which then asks for it in the user guide only.
- **Order and scope:** the three parts can be built one after the other, and I found nothing beyond the request.

## Not checked

- Whether Claude Code goes on by itself when a task ends, whether Claude can stop a task or a background call, and whether the window of an administrator is found. This is for the trial.
- The documentation of Claude Code and MCP. I used what `facts.md` quotes.
- How VS Code treats the keyboard when a formatted view opens with `preserveFocus` in the group in which the user types.
- `question-file.ps1`: I compared the spec with the bash script only.
- No build, no test and no voice was started. The sequences in F2, F5, F9, F12 and F16 are read from the code, not reproduced.

## Second round

Reviewed on 2026-12-31: whether F1 to F19 are resolved, and the parts of `spec.md` that are new since then (the place of a dialogue, the counting, the state line, the answer of `take`, `finish` with the closing page, the page beside the user's page, and the three new rules).

**Verdict: needs changes** before Phase 2. The design holds, and no finding asks for another one. The new parts describe well what happens when one session does everything in order. They say too little about a second session, a session that ends in the middle, and a step that is repeated. F20 and F21 are the serious ones: a new session can write over answers that nobody has read, or begin a second dialogue for the same work.

**The first findings:** 17 of the 19 are resolved, and their solutions agree with each other. F5 is solved well: `take` returns exactly the text that it remembers. Two are resolved only in part, with a note at the finding: F9 (see F27) and F17 (see F24).

**The user decides:** F21 (whether the bridge asks back about an unknown name), F23 (how a dropped dialogue ends), F25 (one more request, or a smaller promise), F27 (a second view beside). The others can be settled by wording.

**Simpler than now:** the exception "the same file if that is still free" can go (F31). The rest of `place` is the most complex new part, but each piece follows from a decision of the user or from something that the skill does today. I found nothing else beyond the request.

### Checked and fine

- **The bell and the state line in front:** the bell looks for the heading at the start of any line, so a new first line does not change the round, and there is no second signal (`src/questionBell.ts:47-52`). The change only makes it wait one second more.
- **The bell and the closing page:** without a done box there is no round, so no signal, also when the second sound of `twice` still waits (`src/questionBell.ts:155-162`).
- **The bell and a file that is used again:** a new heading rings, because only the last heading of each file is kept (`src/questionMemory.ts:41-45`). The exception is in F31.
- **The closing page in an open view without unsaved text:** VS Code loads it (`src/fileJoin.ts:189-190`), and the Send button goes away with the done box.
- **A save at the moment of `finish`:** covered by reading again before writing (`spec.md:107`). The few milliseconds that are left are the same as for the script.
- **Two bridges that ask at the same moment:** a file that only one can create is enough for this moment. The time after it is F22.
- **Number, name and voice:** the number of the file agrees with what is spoken, also for number 1 (`spec.md:66`, `:97`).
- **The diagrams:** they agree with section 3. The state "Finished" is reached only through `take`, which F23 would change.
- **The decisions in section 1** agree with rounds 7 to 9 of `facts.md`, and the brief agrees with the spec apart from the form of the heading (F28).

### Not checked

- Whether Claude goes on by itself when `wait` ends, and whether an old `wait` disturbs it. This is for the trial.
- How VS Code behaves when a page opens beside another one with `preserveFocus`, and when a file opens a second time. Read from the code only.
- `question-file.ps1`: again I compared with the bash script only.
- The MCP SDK, its version and the installed TypeScript.
- The `dev-workflow` skill, whose text about question files changes in its own repository.
- No build, no test and no sound. For F25 I ran the function `joinWithFile` alone, with made-up texts; all other sequences are read, not reproduced.

Note by the main session on the second round: F20 to F30 were checked against the code and the documents they name, and all hold.

## Findings of the review of the changes (2026-12-31)

Reviewed: only the changes of `spec.md` and `todo.md` that are not committed yet, and the parts that they touch. The line numbers are those of the changed files.

### F37 (high, fixed): A program cannot tell whether a step says what the user sees, and the example of the spec would be refused

**Evidence:** `spec.md:143`: "`hand_over` refuses a file with a step that lacks the second part." The only form is `**You should see:**` in the example (`spec.md:160`). The text can be in any language, and the hidden signs exist for that reason (`spec.md:168`). There is no sign for this part. `Bridge.FileChecked` (`spec.md:268`) and task 6 (`todo.md:40`) ask for a test of it.

**What goes wrong:**

1. Claude writes a step in Hungarian, with `**Ezt kell látnod:**`. The bridge cannot find the second part. It refuses a correct file, or it accepts every file.
2. The first step of the example (`spec.md:148-154`) is checked by Claude and has no "Do" and no "You should see". By `spec.md:143` its own example is refused. With "Repeat" the user would also not know what to do.

It is also open whether such a step is "damaged". If it is, the view shows plain tasks instead of buttons (`spec.md:169`). The third part, "what comes next", stands in no example and nobody checks it.

**Proposed change:** a fourth hidden sign, `graspmark:expect`, in the line that says what the user sees. The program checks the sign and that the line holds other text too. It cannot check whether the text is good.

```diff
-Each step has three parts: what to do, what the user sees when it has worked, and what comes next. `hand_over` refuses a file with a step that lacks the second part.
+Each step says what to do and what the user sees when it has worked, also a step that Claude has checked, because the user can repeat it. The line with the second part has the hidden sign `<!-- graspmark:expect -->`. `hand_over` refuses a file with a step in which this sign is missing or stands twice, or in which its line holds nothing else but bold text. A sign in a code block does not count. The view shows the buttons all the same. What comes next is said only where it is not the next step.
```

```diff
 ## 1. The sound comes once
 
+**Do:** save a new round of questions.
+
+**You should see:** nothing new. You hear one sound. <!-- graspmark:expect -->
+
 - [x] Checked by Claude: `sound` is `once`, one sound started. <!-- graspmark:checked -->
```

```diff
-**You should see:** the text is easy to read.
+**You should see:** the text is easy to read. <!-- graspmark:expect -->
```

Examples for `Bridge.FileChecked`: "a Hungarian step with the sign → accepted"; "the sign behind a label without a text → refused"; "a step checked by Claude, without the sign → refused". For `GuidedStep.ButtonsShown`: "the sign `expect` is missing → two buttons". `src/editor/preview.js` hides this sign too.

### F38 (high, fixed): The command `wait` does not know `GRASPMARK_HOME`, so it looks into the wrong folder

**Evidence:** `spec.md:196`: the variable `GRASPMARK_HOME` moves the folder `~/.graspmark`. `spec.md:280`: for the manual check a temporary entry in Claude Code starts the bridge with this variable. The entry sets it for the MCP server only. The command of `spec.md:119` is started by Claude's shell, which does not have the variable. As a tool, `wait` ran inside the server and had it.

**What goes wrong:** in the manual check, `hand_over` writes the round into the `rounds/` of the test copy. `node <bridge.js> wait "<file>"` reads `~/.graspmark/rounds/` of the user, finds no round, and says that `hand_over` is missing (`spec.md:129`). Points 3 and 4 of the check cannot pass.

**Proposed change:** the command gets the memory of the dialogue as its only argument, with the full path. This memory names the question file. So the command needs no variable, and it solves F39 too.

```diff
-The bridge program does it as a command, `node <bridge.js> wait "<file>"`, which Claude starts in the background, as the script today. `hand_over` and `take` return the exact command.
+The bridge program does it as a command, `node "<bridge.js>" wait "<memory of the dialogue>"`, which Claude starts in the background, as the script today. The memory is a file in the `rounds` folder that the server uses, and it names the question file. So the command needs no variable of the server. Both paths are complete and written with `/`. `hand_over` and `take` return the exact command.
```

`spec.md:117` lists what the memory holds. The path of the question file is missing there and has to be added. Example for `Bridge.AnswerNoticed`: "the server has a `GRASPMARK_HOME` of its own, the command is started without it → `answered`".

### F39 (medium, fixed): The command breaks with the backslashes and the special signs of a path

**Evidence:** in `spec.md:119` only the file has quotation marks, not the path of the bridge. Tried in the scratchpad with Git Bash and Windows PowerShell:

| Command | Result |
| --- | --- |
| Git Bash, `node C:\Users\...\show.js`, without quotation marks | the backslashes disappear, "Cannot find module" |
| Git Bash, a folder with a space, without quotation marks | the path ends at the space, "Cannot find module" |
| Git Bash and PowerShell, `"C:/Git/$hop/a.md"` | the program gets `C:/Git//a.md` |

**What goes wrong:** the user `John Smith` gets no wait at all. With a project folder `C:\Git\$hop` the command watches a file that does not exist, and the answer is never noticed. The skill avoids this today: it asks in the chat if the path holds such a sign (`SKILL.md`, section 1). The spec has no such sentence, and a tool did not need one.

**Proposed change:** as in F38. The name of a memory in `rounds/` consists of harmless signs, so the name of the project never gets into a shell. What is left is the home folder:

```diff
+If the path of the home folder holds `$`, a backtick or a quotation mark, `hand_over` returns no command. It says that Claude has to use the chat to learn of the answer.
```

Examples: "home folder with a space → the command runs in Git Bash and in PowerShell"; "the project is in `C:\Git\$hop` → `answered`".

### F40 (medium, fixed): Two processes share the memory of a round, and nothing says how they read and write it

**Evidence:** `wait` "reads the memory of the round once a second too" (`spec.md:183`), while the server writes it in `hand_over`, `take` and `finish`. `spec.md:76` and `:78` let the copy of the bridge and the file of a window be written under a temporary name and renamed. For `rounds/` there is no such sentence. The spec also does not say whether `wait` writes. The script does: it remembers the pause, so that the next `watch` does not say `paused` again (`question-file.sh:72-76`, `:282`).

**What goes wrong:**

1. **Half a file:** `wait` reads the memory while the server writes it. It gets broken JSON and ends with an error, or says that `hand_over` is missing. In a trial with one process that wrote without a break and one that read, 632 of 1,596 reads were empty or half. With a temporary name and a rename no read was bad, but on Windows 2,227 of 3,122 renames were refused, because the file was open in the reader. The load was much higher than one look each second, but each of the two events needs only one hit.
2. **A lost change:** if `wait` writes the pause, it can write an old round over the one that `hand_over` has just stored.
3. **If `wait` does not write the pause,** the next `wait` sees "was ticked, is empty now" and says `paused` at once, again and again.

**Proposed change:** only the server writes the memory. The pause goes into the command:

```diff
+**One writer.** Only the tools of the server write the memory of a round, under a temporary name that is then renamed. If the rename is refused, they try again for up to 2 seconds. `wait` only reads it. If it cannot read the memory as a whole, it looks again a second later. After `paused`, the next step names the command with `--after-pause`: this `wait` does not say `paused` again, and ends with `answered` as soon as the box is ticked.
```

Examples for `Bridge.AnswerNoticed`: "`wait` after a pause, nothing new → goes on waiting"; "the box is ticked again, nothing else is new → `answered`"; "the memory is half written at a look → goes on waiting".

### F41 (medium, fixed): A second `wait` for the same round starts easily, and nobody ends the first one

**Evidence:** "`hand_over` and `take` return the exact command" (`spec.md:119`), with "Start this command in the background now" (`spec.md:94`). Both can be repeated in the same round (`spec.md:129`). Only another round or `finish` ends a `wait` (`spec.md:181-182`). With the script the skill warns: "start one new `watch`, not two" (`SKILL.md:124`). The new tool makes this a normal case, because `take` ends the state "elsewhere" (`spec.md:121`).

**What goes wrong:**

1. `take` reads the answers, and Claude starts wait A.
2. Claude needs the user in the terminal: `elsewhere`. The user does it, Claude calls `take` and gets the command again. Wait B starts, and A still runs.
3. The user corrects an answer and sends. A and B both end with `answered`, and Claude is called twice for one answer. Each use of `elsewhere` adds one more.

The same happens after `hand_over` without a window and then again with one, and when both `elsewhere` and the running `wait` say `paused`. A command that outlives its session would also go on for ever. I did not try whether Claude Code always ends it.

**Proposed change:** the newest `wait` counts.

```diff
+- **A second `wait` for the same dialogue:** each `wait` writes a random number into a small file of its own beside the memory. A `wait` that finds another number there ends with `replaced`, and the next step says that a newer one waits, so Claude does nothing.
-- **Two sessions wait for the same file:** both get `answered`. This happens only if two sessions work on the same piece of work.
+- **Two sessions wait for the same file:** the one that has begun last gets `answered`. This happens only if two sessions work on the same piece of work.
```

The price is one short call of Claude for the old command. It is better than to say "one is running already" and start none: that one can belong to a session that is gone. Example: "a second `wait` starts → the first ends with `replaced`, and one `answered` comes".

### F42 (medium, fixed): No request brings the signal of `elsewhere`, and it is not said which sound it is

**Evidence:** `elsewhere` "asks a window for the signal" (`spec.md:121`). The requests are `hello`, `open`, `unsaved` and `finished` (`spec.md:80`, and task 11, `todo.md:58`). `finished` plays the sound file, so that "finished work sounds different from a question" (`spec.md:70`). The bell cannot help: the heading is the same, so it stays silent (`src/questionBell.ts:107`).

**What goes wrong:** the builder takes `finished`, the only request with a sound. The user hears "the work is finished" while Claude waits for the user. Without a window there is no signal at all, and only `finish` says so in its answer (`spec.md:184`).

Task 10 also comes before the listener and the search for a window (tasks 11 and 12). So "one signal" in `Bridge.PlaceTold` cannot be tested there.

**Proposed change:**

```diff
-`finished` (path, for the sound).
+`finished` (path, for the sound of finished work), `signal` (path, for the same signal as for a new question).
```

```diff
-It asks a window for the signal.
+It asks a window for the same signal as for a new question, as the setting `sound` says. Without a window there is no signal, and the answer says so. Claude writes the task into the chat too.
```

Move task 10 behind task 12, or leave the signal in its test to task 12. Tasks 11 and 13 name the request `signal`. Examples: "no window → `written`, no signal, and the answer says so"; "`sound` is `off` → `written`, nothing is heard".

### F43 (medium, fixed): The bridge has no text in the user's language for "elsewhere", and the sign is not said

**Evidence:** the bridge writes "the sign, the bold type and the text", and Claude gives "the three texts once, in the user's language" (`spec.md:111`). They are "waiting", "in progress" and "finished". `elsewhere` gets only `place` and `task`.

**What goes wrong:** with `place` "the terminal" and `task` "start the trial" the bridge can write `**the terminal** start the trial`, or an English sentence of its own into a Hungarian file. The first is hard to understand, and this line is the whole purpose of the tool. The sign matters too: ⏳ means "your turn", and ✅ would look as if there were nothing to do.

**Proposed change:** a fourth text, a pattern like that of the heading:

```diff
-Claude gives the three texts once, in the user's language, with `place`.
+Claude gives four texts once, in the user's language, with `place`: waiting, in progress, finished, and a pattern for another place, such as `WE WAIT FOR YOU HERE: {place}. One task: {task}`. The bridge refuses a pattern without `{place}` or `{task}`. The signs are ⏳ for waiting and for another place, ✅ for the other two.
```

`spec.md:117` then says "the four texts of the state line". Example for `Bridge.PlaceTold`: "a Hungarian pattern → the line is in Hungarian, with ⏳".

### F44 (medium, fixed): `elsewhere` does not say what happens with an unread correction, and some ways out are missing

**Evidence:** `elsewhere` answers `written`, `paused` or `replaced` (`spec.md:91`). `finish` has `answered` for "an answer that Claude has not read" (`spec.md:92`). `elsewhere` "works only after `take`" (`spec.md:121`). The state diagram has only one way out, `take` (`spec.md:333`), but the text names `hand_over` too.

**What goes wrong:**

1. Claude has read the answers. The user corrects one and sends again.
2. Before `wait` calls Claude, Claude calls `elsewhere`. The call comes after a `take`, so it writes "one task: start the trial in the terminal". The user has just changed the answer to "no trial".

With "refused" instead, Claude does not learn which step is next. The merge is a case for `finish`: Claude asks for something in the chat, the user does it, and the work is over. The spec does not say whether `finish` works then.

**Proposed change:**

```diff
-| `written`, `paused` or `replaced` |
+| `written`, `paused`, `replaced`, or `answered` if the file holds an answer that Claude has not read |
```

```diff
-It works only after `take`, and `take` or `hand_over` ends this state.
+It works only after `take`. It can be repeated with another task. `take`, `hand_over` or `finish` ends this state.
```

```diff
 Elsewhere --> InProgress : done, take
+Elsewhere --> Paused : the user empties the box
+Elsewhere --> Waiting : a new round
+Elsewhere --> Finished : nothing is open:\nfinish, closing page
```

Examples for `Bridge.PlaceTold`: "an answer was corrected and sent after `take` → `answered`, the file stays as it is"; "a second task → the first line names the second one"; "then `finish` → the closing page"; "a `wait` runs → it goes on waiting".

### F45 (low, fixed): Some answers name `wait` as the next step but do not give the command, and an unexpected end is not covered

**Evidence:** only `hand_over` and `take` return the command (`spec.md:119`). `wait` is also the next step after `place` with `waiting` or `paused` (`spec.md:101`), and after `paused` from `wait`, `elsewhere` or `finish`. `spec.md:187` still says that "a new session can call `wait` with the same file". A new session has no command, and it does not know the path of the bridge.

A tool that fails gives Claude an error. A command can also be stopped, or end with an error of Node, without one of the four words. The skill has a sentence for this ("Anything else is not an answer", `SKILL.md`, section 4), and it says what moves out of the skill into the bridge.

**Proposed change:**

```diff
-`hand_over` and `take` return the exact command. Its last line is `answered`, `paused`, `replaced` or `finished`, with the next step.
+Each answer whose next step is to wait returns the exact command, also that of `place`. The output ends with one line that begins with `answered`, `paused`, `replaced` or `finished` and says the next step. Any other end is no answer: Claude starts the command once more, and if that fails too, says so in the chat.
```

```diff
-- **The bridge stops:** the memory is on the disk, so a new session can call `wait` with the same file.
+- **The bridge stops:** the memory is on the disk. A new session calls `place` and gets the command.
```

### F46 (low, fixed): After an update, an old server and a new `wait` read the same memory

**Evidence:** the extension replaces `bridge.js` at its start (`spec.md:76`). "A running session keeps its old bridge until it ends" (`spec.md:189`). That held for `wait` too, as long as it was a tool. The command loads the new file each time.

**What goes wrong:** Graspmark is updated while a session runs. The old server writes the memory in its old form, and the new `wait` expects a new one. It ends with an error or, worse, never notices the answer. The number of the protocol covers only bridge and extension.

**Proposed change:**

```diff
+- **The memory has a number for its form.** If `wait` finds a number that it does not know, it says so and names the way out: a new Claude session. A newer bridge reads the older forms, or says the same.
```

### F47 (low, fixed): The rule `Bridge.PlaceTold` promises more than the bridge can keep, and "place" has two meanings

**Evidence:** `spec.md:251`: "So the file never says that Claude works while Claude waits for the user." Two cases break it:

- After a pause, Claude waits for the next "Send", but the first line still says "in progress". Nobody writes into the file then, because the user is typing. Only the done box says "Paused, Claude waits".
- If Claude does not call `elsewhere`, the bridge cannot notice it.

No test can prove "never". Also, "place" means the question file in `Bridge.PlaceKept` and in the tool `place`, but the chat or a terminal in `Bridge.PlaceTold` and in the parameter `place`.

**Proposed wording, for the user to decide:**

```diff
-Rule: Bridge.PlaceTold
-    If Claude needs the user in another place, such as the chat or a terminal, the first line of the question file names the place and the task, and the user hears the signal. So the file never says that Claude works while Claude waits for the user.
+Rule: Bridge.OtherPlaceTold
+    If Claude tells the bridge that it needs the user outside of the question file, for example in the chat or in a terminal, the first line of the file says where and what to do, and the user hears the signal. Otherwise the user would read there that Claude is working.
```

The parameter could be `where` instead of `place`: `elsewhere(file, where, task)`.

## Summary of the review of the changes

**Verdict: needs changes** before tasks 6, 8 and 10. Task 5 (TypeScript) does not depend on them. The design is right: a command in the background fits the trial, and `elsewhere` closes a real gap. But the change from a tool to a command moves `wait` into a process of its own, and the spec does not follow all the way: its variables (F38), its shell (F39), the shared memory (F40), a second copy of it (F41) and its version (F46).

| Severity | Findings |
| --- | --- |
| high | F37, F38 |
| medium | F39, F40, F41, F42, F43, F44 |
| low | F45, F46, F47 |

**The user decides:** F37 (one more hidden sign), F43 (one more text), F47 (the wording of a rule). The others can be settled by wording.

**Simpler than now:** `wait` only reads the memory and gets its path as the only argument (F38 to F40). This removes the search for the home folder, the quoting of the project path and one of two writers.

## Checked and fine in the changes

- **The state line looks like no answer and no pause:** the checksum leaves it out (`spec.md:117`), and the example "only the first line changes → goes on waiting" covers it. `elsewhere` changes no done box. The bell does not ring, because the heading is the same.
- **The user answers before `wait` has started:** the new `wait` sees a ticked box and an unread text, and says `answered` at once.
- **The user saves while `elsewhere` writes:** `spec.md:115` holds for each change of the first line: read again, and start over if the text has changed.
- **An old `wait` in another process:** it notices a `hand_over` and a `finish` through the memory on the disk (`spec.md:183`), so within about a second.
- **`place` after `elsewhere`:** the answers were read, so it gives the next round.
- **Other texts that speak of `wait` as a tool:** only `spec.md:187` (F45). `todo.md` speaks of the command, apart from the trial, which is done.

## Not checked in the changes

- Whether Claude Code asks for a permission before each start of the command, and whether a rule for `node` is needed. If it asks while the user is on the page, Claude does not wait yet.
- Whether Claude Code ends a background command together with its session, on Windows with Git Bash.
- The variables of an MCP entry: F38 rests on the known behaviour that they reach only the server. I did not try it.
- `question-file.ps1`, and how VS Code joins the new first line with unsaved text in the plain text view.
- The change of TypeScript (outside the review). No build and no test of the project was started. The two small trials (F39, F40) ran in the scratchpad.

Note by the main session on the review of the changes: F37 to F47 were checked against the parts of `spec.md` that they name, and all hold. The two small trials (F39, F40) were not repeated.

Decisions of the user (round 15, 2026-12-31): all are repaired as proposed, except for F43. There the first line is always in English, so no fourth text is needed.
