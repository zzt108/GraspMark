# Tasks: opening links from the formatted view

Specification: `spec.md`. Approved by the user on 2026-12-28, with all 16 changes of the spec review.

Each new example is seen red before the code that makes it green. The slow tests take 2 to 3 minutes for each run; they are planned in task 11. A decision stands in front of the first task that it caused.

**Decision (user, 2026-12-28):** this feature comes before the rest of Milestone 2. The copy button and running a script from a code block follow it. Icon libraries have low priority. **Why:** not recorded.

**Decision (user, 2026-12-28):** no opening with the keyboard, no wiki links, no links in HTML, no footnotes, and no links with a label in tables. **Why:** not recorded; the keyboard goes to the backlog.

- [x] **1. Version marker:** `.version/pr-<N>` with the number of the draft PR. Goes in with the next commit.
  - **Verification:** the file is empty, and `<N>` is the number of the PR.

## What VS Code really does

**Decision (user, 2026-12-28):** what the spec review only read in the program files of VS Code is tried first. **Why:** the design rests on it, and nobody has seen it in a running VS Code.

- [x] **2. Trial in the test copy of VS Code** (a script outside the repository, on the hidden desktop through `test/support/ownDesktop.ps1`; no product code). It answers:
  1. Is `[text](command:...)` in a warning message clickable, and is it plain text with `%5B`?
  2. Does `vscode.openWith` with the column of its group leave an open tab where it is, and does another column move it?
  3. Does `vscode.open` with a column show `run.cmd` as text and not start it? The file would only write a file into the temporary folder.
  4. Does `revealInExplorer` show a folder of the workspace, also one that `files.exclude` hides?
  5. Does a view that was just opened say `initialized` after `vscode.openWith` has ended, or before?
  - **Verification:** `facts.md` has each answer with what was seen. If an answer contradicts `spec.md`, stop and ask the user.

## The parts without a view

**Decision (user, 2026-12-28):** messages and hints show an address only in a form that cannot become a link. **Why:** VS Code turns `[text](command:...)` in a message into a link that runs the command, so a refused link would come back through its message.

- [x] **3. What may be shown** (`src/shownAddress.ts`, new; `test/support/shownAddress.test.ts`, new).
  - **Fault that no other test would catch:** `[`, `]`, a line break or a sign that turns the direction of the text goes into a message or a hint; a long address fills the screen; a cut in the middle of an emoji.
  - **Verification:** the unit tests are red without the code. One of them runs the pattern that VS Code uses on the message of `x[y](command:z).md` and finds no link.

**Decision (user, 2026-12-28):** a link may lead to a file outside of the workspace. Servers, commands and all other schemes are refused. **Why:** somebody else may have written the document.

**Decision (Claude, 2026-12-28):** a control sign is refused in every address, also in one of a website. **Why:** browsers leave out line breaks and tabs, so the address could mean something else there than here.

- [x] **4. What an address means** (`Link.UnsafeRefused`, `Link.FileOpened`; `src/linkTarget.ts`, new; `test/support/linkTarget.test.ts`, new). The steps in the order of `spec.md` section 3. The result is a website, a file with its fragment, or refused.
  - **Fault that no other test would catch:** a spelling of a server or a second stream of a file gets through; `%25` is resolved twice; `%26` in a web address changes; a path with a drive counts as a scheme.
  - **Verification:** every row of the tables of both rules that names `linkTarget` or an address is a test. The function gets no disk and no VS Code, so "the disk is not asked" follows from its result.

**Decision (user, 2026-12-28):** links to headings work in the same document and in other files, and so do lines such as `#L20` and `#L20-L30`. **Why:** not recorded.

**Decision (user, 2026-12-28):** one function finds a heading in a plain text, for the page and for the host. **Why:** the host has no editor, and the tree of the editor can be incomplete in a long document.

**Decision (Claude, 2026-12-28):** rare names of signs in a heading, such as `&szlig;`, are not resolved, so such a heading is found only by the name as it is written. **Why:** the page can read all 2000 names, but the host cannot, and a list of them would be larger than the feature.

**Decision (Claude, 2026-12-28):** `tsconfig.json` has `"moduleResolution": "node"`. **Why:** without it, the type check in webpack did not find `@lezer/markdown`.

- [x] **5. The line that a fragment names** (`Link.HeadingReached`; `src/headings.ts`, new; `test/support/headings.test.ts`, new). `scripts/editorBuild.ts` counts `src/headings.ts` and `src/shownAddress.ts` as sources (`Package.EditorUpToDate`).
  - **Fault that no other test would catch:** `⚠️` leaves an invisible sign in the name; the other Unicode form is not found; front matter counts as a heading; the second heading of the same name is not found; the tests run with an old editor after a change of one of the two files.
  - **Verification:** every row about names in the table of `Link.HeadingReached` is a unit test. The changed example of `Package.EditorUpToDate` is red without the change of the build.

## The page

**Decision (user, 2026-12-28):** Ctrl+click opens a link, and a plain click edits it as today. A hint tells both the address and the key. **Why:** not recorded.

**Decision (user, 2026-12-28):** the drawn link carries its address, and what has no hint does not open. **Why:** then what opens is always what the hint shows, and a click beside a link opens nothing.

**Decision (Claude, 2026-12-28):** the sign of the mouse does not change while Ctrl is held. **Why:** the hint says it already, and the spec does not ask for it.

**Decision (Claude, 2026-12-28):** in a table, `[a]()` looks like a link, `[^1](b.md)` shows as source, and of `[https://a.example]` only the address is a link. **Why:** the text shows them like this already, and one table of link forms serves both.

- [x] **6. Address and hint on the drawn link** (`Link.HintShown`; `test/features/Link.feature` and `test/features/steps/Link.steps.ts`, new; `src/editor/links.js`, new; `preview.js`, `tables.js`, `editor.js`). Bare addresses look like links. One table of link forms serves the text and the cells of tables (bug class of `spec.md` section 5).
  - **Fault that no other test would catch:** `[https://good.example](https://other.example)` gives the address of its text; the second definition of a label wins; a link form works in the text and not in a table; `[a]()` gets a hint.
  - **Verification:** the examples are red before the code. The other tests of the view and the round trip stay green.
- [x] **7. Ctrl+click** (`Link.CtrlClickOpens`; `links.js`, `images.js`, the message `openLink` in `src/messages.ts`). The press is kept from the editor, the release on the same link sends the address.
  - **Fault that no other test would catch:** the click opens a link and also moves the cursor into it; a click beside a link opens it; a double click opens it twice; AltGr opens it; the box of a web image loads the image; after the click the editor believes that the button is still down.
  - **Verification:** the examples are red before the code. One example types and moves the mouse after a Ctrl+click, and nothing gets selected. The key on a Mac is tested with a changed platform of the page.
**Decision (Claude, 2026-12-28):** going to a place does not move the focus. **Why:** VS Code decides which tab has the focus, and `goTo` can reach a view that is not in front.

- [x] **8. Going to a place** (`Link.HeadingReached`; `editor.js`, `links.js`, the messages `goTo` and `noHeading`). For a link into the same document, and for a `goTo` from the host, also one that arrives before the first text.
  - **Fault that no other test would catch:** `goTo` before the first text is lost; the heading is found but is not in the window; a missing heading scrolls the text.
  - **Verification:** the examples without VS Code are red before the code. One example has a diagram and a table above the heading: if they move the heading after the jump, it is still in the window.

## The host

**Decision (user, 2026-12-28):** a Markdown file opens in the formatted view, in the same tab group, in a tab of its own. **Why:** not recorded.

**Decision (user, 2026-12-28):** a file that is open already comes to the front where it is, also as plain text. A folder of the workspace is shown in the Explorer. **Why:** not recorded.

**Decision (user, 2026-12-28):** if a file has formatted views in several tab groups, the one in the group of the link comes to the front. **Why:** the eyes of the user are there, and it is the same rule as for plain text. The trial of task 2 showed that VS Code allows several formatted views of one file.

**Decision (user, 2026-12-28):** a link to a folder that `files.exclude` hides shows a message. **Why:** not recorded. VS Code does not tell whether it found the folder, so the host finds it out with `workspace.findFiles`, with and without the setting. This way is not tried yet: try it first in this task.

**Decision (user, 2026-12-28):** in a file open as plain text, a link to a heading puts the cursor into its line, near the top of the window, not exactly at the top. **Why:** VS Code leaves room for the headings that it pins at the top (sticky scroll), and does not say how many lines these are.

**Decision (Claude, 2026-12-28):** a folder outside of the workspace shows the message "This folder is not in the workspace: <address>." **Why:** the Explorer cannot show it, and VS Code does nothing without a word.

**Decision (Claude, 2026-12-28):** a file that is not Markdown and is open already also comes to the front in its own group. **Why:** the user should not get a second tab of it.

**Decision (Claude, 2026-12-28):** an error while opening is not passed on; the log gets one fixed line without the address. **Why:** VS Code would log the error with the address in it.

- [x] **9. Opening the target** (`Link.FileOpened`, `Link.HeadingReached`, `Link.UnsafeRefused`; `src/openLink.ts`, new; `src/markdownEditor.ts`, `src/openDocument.ts`). The host checks that the address is a text and decides again by itself. It finds the tab, opens the file, sends `goTo` after `initialized`, and shows the messages.
  - **Fault that no other test would catch:** a second tab of an open file appears in another group; of two views of one file the wrong one comes to the front; `B.md` opens a second tab beside `b.md`; `run.cmd` starts; a hidden folder opens an empty Explorer without a word; a message names the address without `shownAddress`; an address gets into a log.
  - **Verification:** the examples with (VS Code) are written with `@slow` in this task and are seen in task 11. Unit tests with a stand-in for VS Code cover the choice of the tab, the order of `goTo` and a view that closes before it. `npm test`, lint and both type checks are green.

## Texts and closing

**Decision (user, 2026-12-28):** the `graspmark` skill tells Claude which links work. **Why:** so that Claude uses them in its question files.

- [x] **10. The texts:** section 6 of `claude-plugin/skills/graspmark/SKILL.md` (link to a file, a heading and a line; paths with `/`, relative to the file; no server and no command), `docs/user-guide.md`, `README.md`, `.doc/rules-overview.md` (generated), and in `.doc/plans-issues.md` the keyboard at "Diagrams without a mouse or with a screen reader".
  - **No new test:** `plugin.test.ts` already refuses paths of one computer in the skill, and the overview has its own check.
  - **Verification:** `npm test` and `npm run test:skill` are green.
**Decision (user, 2026-12-28):** the unit test is enough proof for the wait for `initialized`; the wait stays. **Why:** VS Code keeps early messages by itself, so no example in VS Code turns red without it.

- [x] **11. All tests:** `npm run test:all` (2 to 3 minutes), lint, both type checks.
  - **Verification:** green, no new known failure. The examples of task 9 are seen red once each: without the column for the open tab, without `shownAddress`, and without the wait for `initialized`.
  - **Not met:** without the wait for `initialized` the examples in VS Code stay green, because VS Code keeps early messages by itself (`facts.md`). Only `test/support/formattedViews.test.ts` turns red.
- [x] **12. Guided manual check** with the user, about 5 minutes (`manual-check.md`): read the hint, open a link from a question file, go to a heading in another file, open a website whose address has a `%26` and compare it in the browser, click a link without Ctrl.
  - **Verification:** `manual-check.md` has the result of each step, from the user.

**Decision (user, 2026-12-28):** in the formatted view, the line to which a link has led is coloured for about two seconds. **Why:** in the manual check the user did not see at first where the link had led.

- [x] **13. The line of arrival gets a colour** (`Link.HeadingReached`; `src/editor/arrival.js`, new; `src/editor/editor.js`, `src/editor/styles.css`). The colour is the one that the theme has for found text. It changes nothing in the document.
  - **Verification:** new examples in `Link.HeadingReached`. Faults seen red: the colour never ends, the style is missing, the line of an earlier jump stays coloured.
- [x] **14. Repeat step 4 of the manual check** with the user (half a minute).
  - **Verification:** `manual-check.md` has the result, from the user.

Follow-ups of the QA review, all accepted by the user on 2026-12-28 except finding 6, which is in the backlog.

- [x] **15. A jump reaches the view also when the link writes the name in another way** (finding 1; `Link.HeadingReached`; `src/formattedViews.ts`, `src/linkTarget.ts`, `src/openLink.ts`, `src/markdownEditor.ts`, `src/vsCodeLinks.ts`). Windows does not tell large and small letters apart.
  - **Verification:** a unit test for Windows and Linux, and a slow example with `B.md#two` after `b.md` was open. Both seen red on the old code, the slow one in VS Code 1.151.1.
- [x] **16. A jump whose view never came is forgotten after five seconds** (finding 2; `src/formattedViews.ts`).
  - **Verification:** a unit test with 4 and 6 seconds, seen red on the old code.

**Decision (user, 2026-12-28):** a website address with the name of a user in front of an `@` still opens; the hint and the messages cut a long address in the middle, not at its end. **Why:** the end shows the real website, and honest addresses of this kind go on working. The price: with a very long end the real website can still be missing.

- [x] **17. A long address is cut in the middle** (finding 3; `src/shownAddress.ts`).
  - **Verification:** unit tests, one with the address of the finding, seen red on the old code.
- [x] **18. A second jump to the same line has the full colour again** (finding 4; `Link.HeadingReached`; `src/editor/arrival.js`).
  - **Verification:** a new example, seen red on the old code. It also turns red without `clearTimeout`.
- [x] **19. The faults that no test noticed** (finding 5): the type of the message in "the text of the document is unchanged", the missing `clearTimeout` (task 18), and a footnote that counts as a link (`Link.CtrlClickOpens`).
  - **Verification:** the last two faults seen red.
- [x] **20. The gaps in the texts** (finding 7): `docs/user-guide.md`, `NOTES.md`.
- [x] **21. All tests** (`npm run test:all`).
  - **Verification:** 73 files, 4791 passed, 0 known failures.
- [x] **22. The re-review** of tasks 15 to 20: good, all repaired, three new small findings.
- [x] **23. The findings of the re-review.** The host compares files by scheme and path (`fileOf` in `src/vsCodeLinks.ts`), because `toString(true)` gives `a#.md` and `a%23.md` the same text. The example of the second jump measures the colour that shows. `shownAddress` does not read the middle of a very long address.
  - **Verification:** `npm run test:all`. A colour of one second turns the example red. No test covers the two file names: `fileOf` needs VS Code, and the case is rare. A colour that shows for too long is not noticed: an upper limit would turn red by chance on a slow computer.

**Bug class:** this is not a fix. The table of link forms in task 6 keeps links in the text and in the cells of tables the same.
