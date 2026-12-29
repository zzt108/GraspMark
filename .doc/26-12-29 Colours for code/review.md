# QA review: colours for code, and the pause of a question file

Phase 4, 2026-12-29. Reviewed: the branch `feature/code-colours` at 722f0a9 against `main`, with `spec.md` and the decisions in `todo.md`. The reviewer did not write the code.

## 1. Summary and verdict

**The code does what the specification says. No finding of high or medium severity, five of low severity.**

One gate is still open: **the slow tests were not green in this review.** 7 of 6394 tests were red, in three examples that use the clipboard of Windows. The screen was locked, and Windows then refuses the clipboard. The feature does not touch that code. The slow tests have to run once more with an unlocked screen before the PR is marked ready.

The open question from the implementation is answered: the observer of the theme is removed when the editor closes. This was checked in Chromium (section 5). No test checks it (finding 1).

## 2. Test results

| Command | Result |
| --- | --- |
| `npm run lint` | passed |
| `npm --prefix test run typecheck` | passed |
| `npm run check:page` | passed |
| `npm test` | passed: 70 files, 5453 tests passed, 672 skipped, 0 known failures, 82 seconds. The same again with this file in place, 91 seconds |
| `npm run test:skill` | passed: 7 files, 262 tests passed, 0 known failures, 47 seconds |
| `npm run test:all` | **failed: 3 of 81 files, 7 of 6394 tests red**, 6387 passed, 0 known failures, 236 seconds |

The 7 red tests are steps of these three examples:

- `Diagram.ErrorCopied`: "Another program holds the clipboard for a moment" and "The text is on the clipboard of Windows"
- `View.ShortcutsWork`: "Ctrl+Shift+V in VS Code pastes only the text"

**The reason:** the first red step of each example says "Windows refused the clipboard. Is the screen locked?". Right after the run, Windows showed its lock screen and refused five of five attempts to open the clipboard, with error 5 (access denied). `src/clipboard.ts` and the steps of both examples are the same as on `main`. The run was not repeated, because the screen stayed locked. So the reason is well supported, but a green run is missing.

## 3. Spec compliance

"Tests" means that the examples of the rule are there and were green in this review. "Read" means that the code was read against the text.

| Part of the specification | Result | Checked by |
| --- | --- | --- |
| `CodeBlock.Coloured` | met | tests, with the example in VS Code |
| `CodeBlock.LanguageGuessed` | met | tests |
| `CodeBlock.GherkinColoured` | met | tests |
| `CodeBlock.MessageColoured` | met | tests |
| `CodeBlock.KeywordStyle` | met | tests, with the example in VS Code |
| `CodeBlock.ColoursReadable` | met | tests |
| `Package.LicencesIncluded`, `Package.OnlyNeededFiles`, `Package.EditorUpToDate` | met | tests, with the built package |
| `Privacy.NoDocumentTextInLogs` | met | tests; read: the `console` calls of the editor hold no document text |
| `Send.LabelShown`, `Send.PauseSaved`, `Send.BarShown` | met | tests |
| `QuestionFile.PauseNoticed`, `QuestionFile.OnlyNewAnswers` | met, the same in both scripts | tests in bash and PowerShell |
| Section 3: a line counts as read only with the same text and the same state in front of it | met | tests, fault trials |
| Section 3: old colours stay until the reading is done | met | read only, see finding 1 |
| Section 3: scripts come with the nonce of the page, the CSP stays as it was | met | tests, read |
| Section 3: "Copy" and "Run" keep their text | met | 47,181 code blocks in 60,000 random documents: the old and the new code gave the same text each time |
| Section 4: waiting work is stopped and the observer is removed when the editor closes | met | tried in Chromium for the observer, read for the timer |
| Section 7: the save of a pause, also with newer text in the file | met | tests, fault trials |
| Section 2: list of the affected files | incomplete | finding 3 |
| User guide, `README.md`, `NOTES.md`, `SKILL.md` | agree with the code | read; for the times of the tests see finding 4 |

## 4. Findings

### 1. Low: six promises of the code have no test that notices when they break

Each line was changed in a copy of the repository, and no test noticed it. The code itself is right today, so this is about later changes.

| Place | What was taken out | What the user would see |
| --- | --- | --- |
| `src/editor/readableColours.js:138` | the observer is removed when the editor closes | nothing at once; the observer stays |
| `src/editor/codeColours.js:193` | the timer is stopped when the editor closes | nothing at once; a reading goes on for a closed editor |
| `src/editor/codeColours.js:86` | no new colours while the mouse button is held | text can move under the mouse |
| `src/editor/codeColours.js:82` | a block that has failed gets another try after a change | the block stays plain |
| `src/editor/codeColours.js:185` and `:189` | old colours stay until the reading is done | colours can flicker while the user types |
| `src/sending.ts:117` | no save if the user ticks the box again while the save of the pause waits | the document is saved with the tick, although the user has not pressed "Save" |

About the mouse button: there are two guards, `codeColours.js:86` and `:171`. The example "Colours that come while the user holds the mouse button down wait for its release" is red only if both are gone. A change of the text or of the visible part while the button is held has no example.

**Evidence:** reproduced. Each fault ran alone with the tests of its area, and then all of them together with the whole `npm test`. Two tests were red in that last run, for other reasons: one noticed an eighth fault that was in the same run (no look when the file changes), and one needs Git, which the copy did not have.

**Proposed fix:** the last row first, because it is about sending answers. In `test/support/sending.test.ts`, let `save` ask `isWanted` only after a wait, and call `ends()` during the wait. For the editor: one test that calls `destroy()` on the view and counts the observers, one that types while a grammar is still reading, and one that changes the text from outside while the button is held.

**After the follow-ups:** in the backlog. "Gaps in the tests of the code colours and of the pause" in `.doc/plans-issues.md` has all six places, with the right files and functions.

### 2. Low: one pattern of the guess is slow for an odd line

- **Place:** `src/editor/guessLanguage.js:82`, the part `def \w+\(.*\).*:[ \t]*$` for Python.
- **Input:** a code block without a language, with a line that begins with `def a(` and goes on with `):` up to 10,000 signs, and ends with `!`.
- **Effect:** the guess takes about 350 ms, and it runs again for each typed letter and each scroll step while the block is visible. The time grows with the square of the length of the line. The limit of 10,000 signs keeps it from hanging.
- **Evidence:** reproduced in Node: 351 ms. All other patterns stayed below 50 ms in about 4000 odd texts. A normal block of 10,859 lines takes less than 1 ms for the guess and about 2 ms for its lines.
- **Proposed fix:** a pattern with only one `.*`, for example `def \w+\(.*:[ \t]*$`, or a limit for the length of a line. No real file is known that has such a line, so this can wait.

**After the follow-ups:** in the backlog. "The guess of the language is slow for an odd line of Python" names the right file and pattern.

### 3. Low: the specification does not name two changed source files

- **Place:** `spec.md`, section 2.
- **What is missing:** `src/documentSync.ts` (`documentChanged` now says whether the change came from a view; the pause depends on it) and `src/editor/diagrams.js` (`isDark` is shared with the colours).
- **Effect:** a reader of the specification does not find where the pause learns who made a change. `todo.md` does not record it as a deviation.
- **Evidence:** read, `git diff --name-only 2e808dd..HEAD`.
- **Proposed fix:** add both files to section 2.

**After the follow-ups:** fixed. `spec.md` section 2 now names `src/documentSync.ts` and `src/editor/diagrams.js`. See new finding A about three small files.

### 4. Low: the times that the project gives for its tests are out of date

- **Place:** `test/support/knownFailureReporter.ts:10` says "about 2 minutes" for the slow tests, but `NOTES.md` now says 3 to 4 minutes, and the run took 3 minutes and 56 seconds. `NOTES.md:13` says "under 1 minute" for `npm test`, and two runs took 82 and 91 seconds. `NOTES.md:14` and `knownFailureReporter.ts:58` say "about 30 seconds" for `npm run test:skill`, and the run took 47 seconds.
- **Effect:** somebody may think that a slow run hangs, and stop it.
- **Evidence:** seen in the output. The computer of the review can be slower or busier than the one of the first measurement.
- **Proposed fix:** correct the three texts after one more measurement.

**After the follow-ups:** fixed. `NOTES.md`, `CLAUDE.md` and `knownFailureReporter.ts` give the same times: about 1.5 minutes, about 45 seconds, 3 to 4 minutes.

### 5. Low: the second label can say "Done, sent" before anything is sent

- **Place:** `src/editor/preview.js:148-152`. The label depends only on the tick.
- **Input:** the user ticks the box by hand, without "Send", and does not save.
- **Effect:** the label says "Done, sent", but the file on the disk has no tick, and Claude does not know. The bar below says at the same time that the answers are not saved.
- **Evidence:** read only. It follows the specification ("the second one while it is ticked"). The first label text, "Done, go ahead", was chosen because it is true before and after sending. The new text, which the user wanted after the manual check, lost this.
- **Proposed fix:** none needed if the user is content with the bar. Else another word, or the label waits for the save.

**After the follow-ups:** no action, by decision of the user (`todo.md`, Part F).

## 5. Fault trials

All trials ran in a copy of the repository. 31 different faults were tried: 22 turned a test red, 9 did not.

**Red, as the tasks say:**

- **Colours:** no observer of the theme; no 80 % rule for pale themes; comments as dark as the text; front matter gets colours; the reader keeps everything below a change; a half-read line counts; no limit of 5000 signs; both guards for the mouse button gone.
- **Pause in the host:** a change from outside counts as a pause; no look after a save; no look when the file changes; the file is not joined and read first; two looks at the same time; no message to the bar.
- **Label:** other text behind the two labels is accepted.
- **bash and PowerShell, each:** `take` does not look at the box; `watch` has no second look; the text of a pause is not remembered. In bash also: a pause without a tick before it.

**Not red:** the seven places in the table of finding 1; the guard at `codeColours.js:171` alone; and one that changes nothing that can be seen: if "pause" comes before "refused" in `src/saveState.ts:79`. A refused save counts only while the box is ticked, and a pause only while it is not.

**The observer:** the test counted the live observers of the page in Chromium. Before the first text there was none, after one, two and three texts there was one of the colours and one of the diagrams, and after `destroy()` none. With the line `theme.disconnect()` taken out, one was left, so the count would have shown it. VS Code throws the whole page away when a view closes, so even a forgotten observer could not outlive it.

**Other trials:**

- 279 languages with all their names: no name belongs to two languages. All names of the ten left out languages stay plain.
- About 2000 odd lines of 4990 signs for each of `git-commit`, `pull-request` and `gherkin`: at most 15 ms for a line. About 100 for each of 13 common languages: only YAML goes over the limit, with 380 ms for a line of 4990 times the digit `1`. That line stays plain, as the specification says.

**Only read, not tried:** the faults that `todo.md` names for the licences, the build ("up to date"), the setting for the keyword style, the grammars for Gherkin and for messages, and the way to the package.

**Bugs repaired on the way:** one, the wait in `openLinks` of `test/window/realVsCode.ts`. It repairs the preparation of a test, not the product. `todo.md` names the reason and the trials: the fault is older than this feature and happened in 3 of 205 tries without the wait, and in 0 of 144 with it. So a check of its bug class in the product is not needed. This was only read; the trials were not repeated. The feature itself is not a bug, so it needs no such check.

## 6. Manual check

The guided manual check ran on 2026-12-29 with the user, with the package 0.2.20 of the commit 9e6847f in the test copy of VS Code. All six steps did what was expected: the colours in ten languages, typing and selecting, two changes of the theme, "Send", the pause, and "Send" again. The script said `answered`, `paused`, `answered`. The logs held no text of the documents that was searched for.

The check led to one change: the second label is now "Done, sent". Only texts were changed after it, so it did not have to run again. The setting for the keyword style was not part of it; tests cover it.

## 7. As-built diagrams

**From a code block to its colours**

```plantuml
@startuml
!include ../style.puml
participant "Editor view" as View
participant "codeColours" as Colours
participant "codeLanguages" as Languages
participant "codeReader" as Reader
participant "readableColours" as Theme
View -> Colours : text, visible part or syntax tree changed
opt mouse button is up
  Colours -> Languages : word behind the fence
  alt the word stays plain
    Languages -> Colours : null, no colours
  else word is known
    Languages -> Colours : name of the language
  else no word, or nobody knows it
    Colours -> Colours : guess from the first 10,000 signs
  end
  opt block is new, or has another language
    Colours -> Languages : grammarOf(name)
    Languages -> Languages : one script for each grammar,\nwith the nonce of the page
    Languages -> Colours : grammar, or nothing if it failed
  end
  loop until the last visible line is read
    Colours -> Reader : read, 10 ms at a time
    Reader -> Colours : parts with roles
    Colours -> View : marks with classes
  end
end
note over Colours : While the button is held,\nonly the old marks move.
Theme -> View : variables ""--code-*"", at the start\nand when the theme changes
note over Theme : destroy() disconnects the observer (checked)
@enduml
```

Deviations from the first two diagrams of the specification: none in the behaviour. The specification does not draw two things: words that stay plain are sorted out before the guess, and nothing new is drawn while the mouse button is held. Both are in its text.

**From the emptied box to `paused`**

```plantuml
@startuml
!include ../style.puml
actor User
participant "Formatted view" as View
participant "OpenDocument" as Host
participant "Pause" as Pause
participant "File" as File
participant "watch" as Watch
User -> View : empties the ticked box, types, or deletes its line
View -> Host : webviewChanged
Host -> Pause : begins(), only for a change from a view
loop as long as somebody asks for a look
  Pause -> File : joins newer text and reads the box
  opt box in the file is ticked and the pause still holds
    Pause -> File : saves
    Pause -> File : joins and reads again
  end
  alt the file shows the pause
    Pause -> View : no message
  else still ticked, or nobody can tell
    Pause -> View : "Not saved, so Claude does not know that you paused."
  end
end
note over Host, Pause : fileSaved() asks for another look,\nfileChanged() only after a failure
Watch -> File : looks once a second
opt box is not ticked, and the remembered text had a tick
  Watch -> File : looks again after 1 second
  Watch -> Watch : same text: remembers it, says ""paused""
end
@enduml
```

Deviations from the state diagram of the specification: it calls the second state "Box ticked and saved, label: sent". As built, the label follows the tick alone, also before the save (finding 5). The diagram also leaves out the pause that cannot be saved, which the text of section 7 describes.

## 8. Not checked

- The three clipboard examples of the slow tests, see section 2.
- Known and accepted, so not looked at again: the plain first lines of the first C++ block, and the rare order of saves that loses a letter (both in the backlog).
- The share of right guesses on real files. The specification keeps those files private.
- Whether the licence texts are legally enough. Only that they are there, and that the build stops if one is missing.
- macOS and Linux. The script for bash ran only in Git Bash on Windows.
- Odd lines in the other languages of `tm-grammars`, about 260.
- Screen readers and the look of the colours in themes other than those of the manual check.

## 9. Recommended follow-ups

1. **Before the PR is marked ready:** run `npm run test:all` once more with an unlocked screen.
2. In this PR, because they are small: the test for `src/sending.ts:117` (finding 1), the two files in section 2 of the specification (finding 3), and the times of the tests (finding 4).
3. Ask the user whether "Done, sent" is right for a box that was ticked by hand and is not saved yet (finding 5).
4. The other tests of finding 1 and the pattern of finding 2: in this PR or in the backlog.

## Re-review (2026-12-29)

**Verdict: passed. The accepted findings (3 and 4) are fixed, the deferred ones are in the backlog, and no fault was found in the code change.** Two new findings of low severity, both in documents.

The open gate of section 1 (green slow tests) is closed according to the main session: `npm run test:all` with the code changes, 6394 passed, unlocked screen. After it only the two examples and documents changed.

### New findings

**A. Low: the specification still does not name three changed files in `src/`.** `spec.md` section 2 (line 39) names `glsl.LICENSE.txt`, but not `src/editor/grammars/gherkin.LICENSE.txt`, `messages.LICENSE.txt` and `package.json`, which the branch also adds. `todo.md:188` ticks the check "each changed file in `src/` stands in section 2", and that is not quite true. No effect on the product.

**B. Low: a decision in `todo.md` joins the list item above it.** `todo.md:192` follows the "Done" line of task 25 (line 191) without an empty line. Markdown then shows the decision as a part of that item, not as a paragraph of its own.

### Checked, and how

- Code: read. The only importer of `graspmark:code-languages` is `src/editor/codeLanguages.js`; `test/support/licences.test.ts` uses only its name. The new word list has the same 12 words as the old one, compared with the installed `tm-grammars` (`kql` for `kusto`, `lit` for `ts-tags`). `scripts/codeGrammars.ts` and `editorBuild.ts` count for "up to date".
- The two new examples: read. A JSON text is guessed as `json`, so without the words both would be red. `.doc/rules-overview.md` has 25 examples, two more than before.

### Not checked

- No test, build or lint ran in this re-review.
- The measured times, the 194 s run and the trial with `leftOut: []`: taken from the main session.
- The speed claim of finding 2, and the mirror of `CLAUDE.md`.
