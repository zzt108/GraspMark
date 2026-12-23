# QA review: Clean base (Milestone 0b)

Reviewed on 2026-12-22: `git diff main...HEAD` (commit 6565c5d) against `spec.md`.

## 1. Summary and verdict

**Approved with follow-ups.** The design of the spec is built as agreed and every example of section 5 is green. No open defect was found that loses text in normal use, apart from the failures already recorded for Milestone 1. Three things should be repaired before the milestone is closed: the host half of the edit numbers is not protected by any test (F1), one group of web addresses still passes the page's policy (F2), and the README says too little about what the formatted view can damage (F3).

| Check | Result |
| --- | --- |
| `npm run lint` | exit code 0 |
| `npm --prefix test run typecheck` | exit code 0 |
| `npm test` | 341 passed, 32 known failures, 79 s |
| Rules project, repeated | 9 more runs: 3 on the unchanged code, 6 with a trial of F1. One of the 6 failed because the window run hung (F4) |
| Guided manual check | Did not run: the user chose the automatic check in the real VS Code (spec section 5). That check is green |
| Working tree after the trials | clean |

## 2. Spec compliance

- [x] Identity: name, publisher, version, licence, IDs, `priority: "option"`; no old ID left in `package.json`, `src/` and `test/`
- [x] `LICENSE.txt`, `ckeditor5-build-markdown/` and `test/samples/` unchanged
- [x] One queue per document in a `WeakMap`; only the newest text waits; an exception counts as refused; one message until a change succeeds
- [x] Edit numbers in page and host; the check runs before `suppressNextDataChangeEvent` is set
- [x] The webview state is neither read nor written; the page is read-only until the first text
- [x] Page policy as written in the spec, nonce from `crypto.randomBytes`, `localResourceRoots`
- [ ] No request to the network when a document is opened: not for every address (F2)
- [x] Only the two fixed log lines are left in `src/`; the scroll listener is gone
- [x] The package holds exactly the listed files; one production build per run
- [x] Unit tests of `EditQueue`; nothing is sent to a closed view after a save
- [x] Round trip records unchanged; repaired entries removed from the known failures
- [x] README and notes credit Adam Rose and list the changes (content: F3)
- [ ] The spec describes the test run as built (F5)

## 3. Findings

### F1 (major, missing tests): the host half of the edit numbers can break without a red test

The numbers protect newer text in the view from an older one. The browser half tests the page with numbers that the test itself supplies. The probe records the texts the host sends, but not their numbers (`test/probe/hostCode.ts`, `receivedTexts`).

Each of these changes to `src/markdownEditor.ts` was tried alone and undone. All 259 rule tests stayed green:

| Trial | What a user would lose |
| --- | --- |
| A refused edit counts as written (2 runs) | The next save replaces the refused text in the view |
| The host always sends the highest number | Every save can replace newer text, as before the repair |
| The number never rises | After the first edit the view ignores every later text of the document |
| `initialized` is answered without waiting for the queue | A page that is loaded again can start with an old text |

The sabotage check of Phase 3 broke only the page's half.

**Proposed:** the probe records the number with each text. New examples: after a written edit and a save the host sends its number; after a refused edit and a save it sends the lower one; `initialized` during a running change is answered only afterwards, with the new text and number. Each trial above must then turn a rule red.

### F2 (major): images from `*.vscode-cdn.net` are still requested

`pageHtml.ts` allows `img-src <webview source> data:`, as the spec says. In VS Code 1.151.1 the webview source is `'self' https://*.vscode-cdn.net` (read in `extensionHostProcess.js`). That is also a public domain of Microsoft, for example `main.vscode-cdn.net`.

- Seen in Chromium with the real source in the policy: `![web](https://main.vscode-cdn.net/p.png)` makes a request, `https://example.com/p.png` does not. Not tried inside VS Code.
- The tests cannot see it: the stand-in panel gives `https://graspmark.test` as the source.
- The practical risk is small, because only Microsoft can put files there. But `Privacy.NoNetworkRequests` and the README promise that nothing is sent.

**Proposed:** `img-src data:` only. Images with relative paths do not load today either (spec section 4), so nothing is lost; Milestone 1 decides anew when it loads images. The stand-in panel gives the real source, and the rule gets an example with such an address.

### F3 (major, documentation): the README does not warn about content that disappears

"Limits" says only that the view "can write Markdown in a different style". The recorded failures of `RoundTrip.MeaningKept` show more: after an edit, HTML comments, task list checkboxes, the language of code blocks and front matter are lost or changed. `brief.md` does say that checkboxes and comments disappear.

"Typing fast no longer loses text" is also too strong. After a save, the first typed letter stays out of the document until the next one is typed (known, Milestone 1). Seen in Chromium: if any file is saved in between, that letter disappears from the view too.

**Proposed:** name both under "Limits", and limit the sentence on fast typing to typing directly after opening.

### F4 (minor, tests): the window run hung once in 10 runs

One run ended with "VS Code did not finish within 120000 ms". The same code passed in two further runs.

Corrected on 2026-12-23: the first version of this finding blamed the start of VS Code. That was wrong. Playwright's log of a hanging run shows the last call: `keyboard.press('Control+Shift+E')` in the formatted view. The key closes the view that has the focus, the answer to the key event is sometimes lost with it, and `keyboard.press` has no time limit. The view itself was switched, so this is a defect of the test, not of Graspmark.

**Proposed:** wait only a moment for the answer to each key event, and judge the switch by the view that is there afterwards.

### F5 (minor, documentation): the spec still shows both VS Code runs side by side

Section 3 ("It runs at the same time as the probe") and the second diagram differ from the code, which runs them one after the other. The reason is in `todo.md`, task 5, and section 4 allows it. `test/support/closedView.check.ts` is missing in section 2.

**Proposed:** correct the sentence, the diagram and the table.

### F6 (minor): a save during a reload can give a reloaded page a number that is used twice

The host answers `initialized` only when the queue is empty, but the save listener does not wait. If a save falls between the two, the new page starts with number 4 while edit 5 of the old page is still running. If the user types at once, that is edit 5 again, and the text of the old edit 5 then replaces it.

The page half was seen in Chromium (view with `alphax`, text of "edit 5" arrives, `x` is gone). The host half is from reading the code. It needs "Developer: Reload Webviews", a save and a key press within a fraction of a second.

**Proposed:** the save listener sends nothing between `initialized` and its answer. Small enough to do together with F1.

## 4. Re-review after the follow-ups (2026-12-23)

Scope: the uncommitted changes of tasks 15 to 20. `npm run lint` and the type check end with exit code 0; `npm test`: 360 passed, 32 known failures.

| Finding | Status | Evidence |
| --- | --- | --- |
| F1 | Fixed | Each of the four trials now turns `File.EditReachesFile` red |
| F2 | Fixed | `img-src data:`. The new example is red with the old policy, green with the new one; toolbar and styles are still there in VS Code. Not tried in VS Code with a real image from that domain |
| F3 | Fixed | Each loss named in the README is in the known failures or the backlog |
| F4 | Fixed | A loop that only switches the views hung after 9 and after 34 rounds with the old way; 2 x 100 rounds were completed with the new one, although 2 answers were lost. The repeated runs showed a second race: the view can close while the test asks whether it is visible. Now it asks again; 48 of 48 window runs were green, and this happened in 4 of them |
| F5 | Fixed | Section 2, section 3 and the second diagram of the spec |
| F6 | Fixed, with a small rest | Without the wait `File.EditReachesFile` is red. Rest, from reading the code: a save in the few milliseconds between the start of the new page and the arrival of its `initialized` is not covered. Accepted |

### F7 (minor, tests): the test run spends a third of its time on making the code smaller

`npm test` takes 84 to 95 s. The production build takes 29 s of it, and 4.6 s without minification (`dist/extension.js` 5.9 MB instead of 4.8 MB). Decided by the user on 2026-12-23: the slow tests run only when necessary or asked for. `npm test` now runs without VS Code in about 7 s, `npm run test:all` runs everything. The minification stays as it is.

## 5. Recommended follow-ups

| Finding | When |
| --- | --- |
| F1, F2, F3 | Now, before closing the milestone |
| F5, F6 | Now, small and in the same files |
| F4 | Now; if it still hangs afterwards, into the backlog |

## 6. As-built design

### An edit on its way to the document

As in the spec. The notes mark the findings.

```plantuml
@startuml
participant "Page" as Page
participant "Host" as Host
participant "Edit queue\n(one per document)" as Queue
participant "Document" as Doc

Page -> Host : initialized
Host -> Queue : wait until empty
note right of Host : until the answer a save\nsends nothing (F6, fixed)
Queue --> Host : empty
Host -> Page : text, last written edit
Page -> Host : text, edit 1
Host -> Queue : write
Queue -> Doc : change
Page -> Host : text, edit 2
Host -> Queue : write
note right of Queue : edit 2 waits
Doc --> Queue : done
Queue --> Host : edit 1 is written
note right of Host : checked by tests\nsince F1
Queue -> Doc : change

== The user saves ==
Host -> Page : text, edit 1
note left of Page : ignored:\nthe page is at edit 2
Doc --> Queue : done
Queue --> Host : edit 2 is written
@enduml
```

### One test run

As in the spec since F5: the two runs of VS Code follow each other.

```plantuml
@startuml
start
:Build the package;
fork
  :Probe inside VS Code;
fork again
  :Browser half reads the samples;
end fork
:Playwright drives VS Code\nwith the installed package;
:Steps compare what was seen with the rules;
stop
@enduml
```
