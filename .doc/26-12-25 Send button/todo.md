# Tasks: a Send button for question files

Specification: `spec.md`. Approved by the user on 2026-12-25. Examples go into `test/features/Send.feature`.

- [ ] **1. Measure VS Code** (a throwaway probe in the test copy, not kept): the order of the events for change, unsaved mark and save; `isDirty` after a change during a running save; `save()` with a newer file on the disk.
  - **Verification:** the results stand here. If one differs from the specification: stop and report.
- [ ] **2. The done box** (`src/doneBox.ts`): finds it in a text. Sources of the editor (`scripts/editorBuild.ts`, `CLAUDE.md`). The version marker `.version/pr-<N>` goes in here.
  - **Verification:** `test/support/doneBox.test.ts`: marks of lists, indents, `[X]`, text behind the sign, code blocks, several signs, no task.
- [ ] **3. The host** (`src/messages.ts`, `editQueue.ts`, `pageSync.ts`, `documentSync.ts`, new `sending.ts` and `saveState.ts`, `markdownEditor.ts`): "send", "save", the save state.
  - **Verification:** plain tests of each file, with every reason for `changed` and `failed`, and a save that is refused or throws.
- [ ] **4. The page's numbers** (`src/pageText.ts`): posts `send`; tells whether an edit is on its way.
  - **Verification:** `pageText.test.ts`.
- [ ] **5. The bar and the countdown** (new `src/editor/sendBar.js`, `editor.js`, `styles.css`), the hidden sign (`preview.js`), the page's test helper with the real host code and a clock. Examples of `Send.BarShown`, `CountdownFirst`, `UnreadNotSent`, `StateTrue`.
  - **Verification:** the fast examples are green.
- [ ] **6. A change after sending, and undo** (`editor.js`, `preview.js`, `commands.js`). Examples of `Send.ChangeAfterSending`.
  - **Verification:** the examples are green; "Ctrl+Z twice" is red without the change of the undo steps.
- [ ] **7. Random orders** (`outsideChangeOrder.test.ts`): `send`, saves and the emptying.
  - **Verification:** green; red when the host ticks without looking at the numbers.
- [ ] **8. VS Code:** the `@slow` examples (`test/window/`, `test/probe/`).
  - **Verification:** `npm run test:all` (about 2.5 minutes, asked for before).
- [ ] **9. Sabotage:** break each protection alone in a copy: the numbers in `send`, the comparison after a save, the emptying, the undo steps, the stop by a change, the end of "Sending".
  - **Verification:** each turns an example or a plain test red.
- [ ] **10. Texts:** `docs/user-guide.md`, the feature list in `README.md`, `rules:overview`, `.doc/plans-issues.md`.
  - **Verification:** `npm test`, lint, type check, `npm run check:page`.
- [ ] **11. The skill `dev-workflow`** (AiPrompts, a commit of its own, approved separately): the sign in the last line of a question file, and how Claude watches it.
  - **Verification:** the watching command tried with a file: a second answer sent during the work, a ticked example in a code block, Windows line ends.
- [ ] **12. Guided manual check** (done by Claude in the test copy of VS Code): the bar in a light and a dark theme, a narrow window, one whole round with a question file and the watching command.
  - **Verification:** screenshots in the chat, the result in `manual-check.md`.

**Bug class:** not a fix. The forgotten save that led to this feature is covered by `Send.StateTrue`.
