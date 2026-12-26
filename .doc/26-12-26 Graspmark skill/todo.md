# Tasks: a `graspmark` skill

Specification: `spec.md`. Approved by the user on 2026-12-26. Examples of `QuestionFile` go into `test/features/QuestionFile.feature`, the button's into `test/features/View.feature`. Fast tests: `npm test`, in two halves side by side where possible.

- [x] **1. The done box, one list of examples:** the examples of `test/support/doneBox.test.ts` move into `test/support/doneBoxExamples.ts`; a closing fence may be followed by spaces and tabs only (`src/doneBox.ts`). The version marker `.version/pr-<N>` goes in here.
  - **Verification:** `doneBox.test.ts`; the new example with the no-break space is red before the change.
- [x] **2. The bash script** (`claude-plugin/skills/graspmark/scripts/question-file.sh`): taken over from `dev-workflow`; new `check`, the heading of the round with `replaced`, the byte order mark. `test/support/questionScripts.ts` starts it with the bash of Git for Windows; the new steps run in the project `meta` only (`test/vitest.config.ts`).
  - **Verification:** `QuestionFile.SameDoneBox`, `OnlyNewAnswers`, `TextKept` for bash.
- [x] **3. The PowerShell script** (`question-file.ps1`), the same commands.
  - **Verification:** the same examples with Windows PowerShell 5.1; the state line with an emoji arrives whole; an error ends with a code other than 0; once by hand with PowerShell 7.
- [x] **4. The settings:** three settings in `package.json` with descriptions; the command `settings` in both scripts.
  - **Verification:** `QuestionFile.SettingsRead`, with folders of its own and never the user's; a plain test compares the names, values and defaults in `package.json` with those the scripts know.
- [x] **5. The gear:** the command "Graspmark: Open settings", its entry in the "..." menu of the tab, the button on the toolbar and its message (`package.json`, `src/extension.ts`, `src/markdownEditor.ts`, `src/messages.ts`, `src/editor/toolbar.js`, `src/editor/editor.js`, `test/support/markdownFiles.test.ts`).
  - **Verification:** a fast test that a click posts `openSettings`; `View.SettingsButton` in VS Code (`@slow`), run with task 10.
- [x] **6. The skill and the plugin:** `SKILL.md`, `plugin.json`, `.claude-plugin/marketplace.json`.
  - **Verification:** `test/support/plugin.test.ts`; `plugin validate` of Claude Code with a settings folder of its own; the package of the extension holds the same files as before (`Package.OnlyNeededFiles`, with task 10).
- [x] **7. Sabotage:** in a copy, break each protection of the scripts alone: the comparison with the remembered text, the heading, the done box in a code block, the byte order mark, the line ends, the project before the user, the folder outside the project.
  - **Verification:** each turns an example red, in both scripts.
- [x] **8. Texts:** `docs/user-guide.md` (installing, settings, one of the two ways only, the limits), `README.md`, `rules:overview`, `.doc/plans-issues.md`; `CLAUDE.md` (not in Git): the place of the question file, copying the skill after a merge.
  - **Verification:** `npm test`, lint, type check, `npm run check:page`.
- [x] **9. `dev-workflow`** (AiPrompts, a commit of its own, approved separately): without the script; names `graspmark`; keeps what an approval has to show; without the skill it asks in the chat.
  - **Verification:** no reference to the old script or place is left; every rule of the old section is in one of the two skills, compared one by one.
- [x] **10. Slow tests:** `npm run test:all` (about 3 minutes, needs the user's yes).
  - **Verification:** green, no known failures.
- [x] **11. Guided manual check** (done by Claude; a sign-in would be the user's step): one whole round with each script in the test copy of VS Code, after a setting was changed on the settings screen; a new session in an empty project with only this skill; once from a worktree.
  - **Verification:** `manual-check.md`.
- [ ] **12. After the merge:** install the plugin from GitHub with a settings folder of its own; copy the skill to the user's computer, and only then the new `dev-workflow`, so that no session is without the rules.
  - **Verification:** `plugin list` names it; a question file is written and answered with the copied skill.

## After the QA review (all findings accepted by the user on 2026-12-26)

- [x] **13. Tests first:** the missing examples: shell signs in the folder (F1), a save while the answers are read (F2), `written` without an empty done box (F5), the remembered text is gone (F7), a write-protected file (F9), U+2028 behind an opening fence (F11).
  - **Verification:** each is red before the fix, in the scripts it concerns.
- [x] **14. Scripts and `src/doneBox.ts`:** F1, F2, F5, F7, F9 (writing first, then remembering), F11.
  - **Verification:** the examples of task 13 are green, and all others still are.
- [x] **15. Texts:** `SKILL.md` (F3, F4, F8, F10), `docs/user-guide.md` (F6), `spec.md`; the zero byte of F9 goes into the backlog.
  - **Verification:** `plugin.test.ts`; lint, type check, `npm run check:page`.
- [x] **16. All tests,** also the slow ones, then the re-review, Phase 5 and Phase 6 (both chosen by the user).
  - **Verification:** green, no known failures; the findings are marked in `review.md`.

## After the three reviews (accepted by the user on 2026-12-26)

- [x] **17. Tests:** T1 to T10, T12, T13, D1, D3, and the new wording of `QuestionFile.OnlyNewAnswers` (T11).
  - **Verification:** each protection that a review removed without a red test now turns one red, in both scripts.
- [x] **18. Scripts and `SKILL.md`:** R1 to R6, D2. R7 and the `/* */` comment of T9 go into the backlog. D4 is dropped (user).
  - **Verification:** the examples for R1 and D2 are red before and green after; the fast tests, lint and type check are green.

**Bug class:** not a bug fix. The one bug found on the way (the no-break space behind a closing fence) gets its example in task 1.
