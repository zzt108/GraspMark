# Tasks: a Send button for question files

Specification: `spec.md`. Approved by the user on 2026-12-25. Examples go into `test/features/Send.feature`.

- [x] **1. Measure VS Code** (a throwaway probe in the test copy, not kept): the order of the events for change, unsaved mark and save; `isDirty` after a change during a running save; `save()` with a newer file on the disk.
  - **Verification:** the results stand here. If one differs from the specification: stop and report.
  - **Results** (VS Code 1.151.1, nothing differs from the specification):
    - An edit: a change event with the text while `isDirty` is still false, at once an event without a change with `isDirty` true, then the answer of `applyEdit`.
    - A save: an event without a change with `isDirty` false, the save event, then `save()` answers true.
    - A change during a running save: `save()` answers false, `isDirty` stays false although the file does not have the change; the next `save()` writes it.
    - A newer file on the disk and unsaved changes: `save()` answers false after a few milliseconds, `isDirty` stays true, the file stays that of the other program, no change event.
    - `save()` without changes answers true without an event. Undo back to the saved text, and revert, set `isDirty` to false with an event.
- [x] **2. The done box** (`src/doneBox.ts`): finds it in a text. Sources of the editor (`scripts/editorBuild.ts`, `CLAUDE.md`). The version marker `.version/pr-<N>` goes in here.
  - **Verification:** `test/support/doneBox.test.ts`: marks of lists, indents, `[X]`, text behind the sign, code blocks, several signs, no task.
- [x] **3. The host** (`src/messages.ts`, `editQueue.ts`, `pageSync.ts`, `documentSync.ts`, new `sending.ts` and `saveState.ts`, `markdownEditor.ts`): "send", "save", the save state.
  - **Verification:** plain tests of each file, with every reason for `changed` and `failed`, and a save that is refused or throws.
- [x] **4. The page's numbers** (`src/pageText.ts`): posts `send`; tells whether an edit is on its way.
  - **Verification:** `pageText.test.ts`.
- [x] **5. The bar and the countdown** (new `src/editor/sendBar.js`, `editor.js`, `styles.css`), the hidden sign (`preview.js`), the page's test helper with the real host code and a clock. Examples of `Send.BarShown`, `CountdownFirst`, `UnreadNotSent`, `StateTrue`.
  - **Verification:** the fast examples are green.
- [x] **6. A change after sending, and undo** (`editor.js`, `preview.js`, `commands.js`). Examples of `Send.ChangeAfterSending`.
  - **Verification:** the examples are green; "Ctrl+Z twice" is red without the change of the undo steps.
- [x] **7. Random orders** (in a file of its own, `sendOrder.test.ts`): `send`, saves and the emptying.
  - **Verification:** green; red when the host ticks without looking at the numbers.
- [x] **8. VS Code:** the `@slow` examples (`test/window/`, `test/probe/`).
  - **Verification:** `npm run test:all` (about 2.5 minutes, asked for before).
  - **Result:** green on 2026-12-25, after two corrections in the setup of the new examples; the code under test did not change for it.
- [x] **9. Sabotage:** break each protection alone in a copy: the numbers in `send`, the comparison after a save, the emptying, the undo steps, the stop by a change, the end of "Sending".
  - **Verification:** each turns an example or a plain test red.
  - **Result:** 20 protections broken one at a time, 18 red at once. One had no test (the box is emptied also when the letter was typed before the page got the tick); it has one now, red without the protection. The other was code that nothing needs, and is gone.
- [x] **10. Texts:** `docs/user-guide.md`, the feature list in `README.md`, `rules:overview`, `.doc/plans-issues.md`.
  - **Verification:** `npm test`, lint, type check, `npm run check:page`.
- [x] **11. The skill `dev-workflow`** (AiPrompts, a commit of its own, approved separately): the sign in the last line of a question file, and how Claude watches it.
  - **Verification:** the watching command tried with a file: a second answer sent during the work, a ticked example in a code block, Windows line ends.
- [x] **12. Guided manual check** (done by Claude in the test copy of VS Code): the bar in a light and a dark theme, a narrow window, one whole round with a question file and the watching command.
  - **Verification:** screenshots in the chat, the result in `manual-check.md`.
  - **Result:** one finding, the replaced tab; "Send" now makes it a lasting tab, with an example that runs in VS Code.

Follow-ups of the QA review (accepted by the user, 2026-12-26):

- [x] **13. F1 and F2:** a double click on "Undo", and a click on "Undo" or "Save" just after the button became "Send", do not start a countdown.
  - **Verification:** examples in `Send.CountdownFirst` and `Send.UnreadNotSent`, and a late second click in `sendOrder.test.ts`; red without the protection.
- [x] **14. F3:** "Send" keeps its own tab only and does not move the focus. "Compare Selected" shows the plain text, so there is no bar; other ways to compare were not tried.
  - **Verification:** seen in the test copy of VS Code; the `@slow` example.
- [x] **15. F6 and F9:** a tick by hand stays after a letter during an earlier save; "Save" posts a refused text again. Found on the way by the random orders: a letter typed just after "Save" was sent with it; it now empties the box.
  - **Verification:** an example each, red without the protection.
- [x] **16. F10, F11:** two sentences in the user guide, the misplaced comment in `test/probe/hostCode.ts`; F4, F5, F7 and F8 into the backlog.
- [x] **17. Re-review, `npm run test:all`, manual check** steps 1, 6 and 7 again.

**Bug class:** not a fix. The forgotten save that led to this feature is covered by `Send.StateTrue`.
