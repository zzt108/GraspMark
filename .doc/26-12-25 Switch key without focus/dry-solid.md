# DRY and SOLID analysis: a key of its own for the switch

Phase 6, 2026-12-25. DRY means "Don't Repeat Yourself". SOLID stands for five design principles: Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation and Dependency Inversion. Candidates were weighed against YAGNI, "You Aren't Gonna Need It".

Scope: `git diff main...HEAD` for `package.json`, the code in `src/` that belongs to it, and the test helpers as a secondary part.

## 1. Summary and verdict

**Good as it is. No High or Medium finding, three Low ones.** None needs a new abstraction.

- The change reduces repetition: the condition "is it a Markdown file?" was in five "when" clauses and is now in three. The key to the plain text asks only for `graspmark.formattedViewActive`.
- No breach of a SOLID principle. No program code changed, and `src/activeView.ts` is still the only place that sets `graspmark.formattedViewActive`.
- F1 is worth doing before the merge: a comment became partly wrong. F2 is small and optional. F3 should wait.

## 2. Findings

### F1 (Low): a comment in the code describes the old keys

- **Location:** `src/extension.ts:5`
- **Principle:** DRY, repeated knowledge that has drifted apart.
- **Evidence:** the comment on `isMarkdown` says: "The "when" clauses in `package.json` ask the same." This is now true only for the buttons (`package.json:57`, `:62`, `:67`). The keys (`package.json:75`, `:80`) ask something else. The comment is the only link between the two places, so a wrong one misleads whoever changes the rule.
- **Proposal:** say "The "when" clauses of the buttons in `package.json` ask the same; the key asks whether the formatted view is offered for the file."
- **Cost:** one comment line. **Benefit:** the next change of the rule looks in the right places.

### F2 (Low): the test helper writes down key names apart from the keys it presses

- **Location:** `test/window/realVsCode.ts:46`, `:48` and `:147`; also `:109`
- **Principle:** DRY.
- **Evidence:** the pressed keys are `SWITCH_KEYS` and `EXPLORER_KEYS`. The recorded names are separate texts: `keys: ['Ctrl+Shift+E', 'Shift+Alt+V']`. The step in `test/features/steps/View.steps.ts` compares only those texts with the feature file. If someone changes a constant and not the text, the record names a key that was not pressed. The keys themselves are still checked in part: the views and the focus would normally come out wrong.
- **Proposal:** one table, and `pressKeys` takes the name:

  ```ts
  const KEYS = {
  	'Shift+Alt+V': ['Shift', 'Alt', 'V'],
  	/** VS Code's own key. */
  	'Ctrl+Shift+E': ['Control', 'Shift', 'E'],
  };
  ```

  `switchView` then calls `pressKeys(page, using)`, and a round records the names that it passed to `pressKeys`.
- **Cost:** about ten lines in one file, and one slow test run. **Benefit:** the name in the record is always the key that was pressed.

### F3 (Low, leave it for now): "which files are ours" is written in three ways

- **Location:** `package.json:34` (selector `*.md`), `package.json:57`, `:62`, `:67` (language or ending), `package.json:75` (is our view offered, or language), `src/extension.ts:6` (`isMarkdown`)
- **Principle:** DRY.
- **Evidence:** `spec.md`, section 3, says that the list of files stays in one place. This holds for the first half of the key's clause. The buttons and `isMarkdown` have their own copies, which are older than this change. Adding an ending such as `.markdown` means the selector, three clauses and `isMarkdown`; the key follows the selector by itself.
- **Possible refactoring:** give the buttons the same condition as the key. In VS Code 1.151.1, `activeEditorAvailableEditorIds` is bound for each editor group (seen in its bundled code), so it should suit buttons too; this was not tried. A JSON manifest has no constants, so the condition would still stand in several clauses. Only the ending would disappear from them.
- **Cost:** three clauses, the check in `test/support/markdownFiles.test.ts`, a slow test run, and more dependence on a value that belongs to VS Code. `isMarkdown` stays. Generating the manifest would cost a build step for five short texts. **Benefit:** fewer places to change, but only when an ending is added.
- **Recommendation:** do nothing now. Think again when a second ending is wanted.

## 3. Looked at and rejected

- **`!graspmark.formattedViewActive` and its opposite in five clauses:** each entry needs its own direction; JSON cannot share it.
- **One "toggle" command instead of two keys:** the buttons need two commands for their two titles and icons, so it would be a third command with one user.
- **The key `shift+alt+v` twice in `package.json`:** VS Code needs one entry for each command, and the fast test checks that both are the same.
- **`graspmark.formattedView` once more, in the key's pattern (`package.json:75`, `src/markdownEditor.ts:96`):** the name is an identifier that should not change, and the slow test shows a mismatch.
- **`editorLangId == markdown` next to the list of views:** not a repetition; it covers Markdown under other endings and unsaved files.
- **The two commands in `src/extension.ts:17` and `:36` look alike:** older than this change, a few lines, with different checks and targets.
- **`switchOtherLanguage` and `switchFromExplorer` (`test/window/realVsCode.ts`):** they share two waiting lines, but the steps and the record differ.
- **The two patterns in `test/support/markdownFiles.test.ts`:** buttons and keys follow different rules on purpose; one pattern would hide that.

## 4. Not checked

- No test, build or package command was run; another reviewer runs them. Everything here comes from reading.
- Whether the buttons work with `activeEditorAvailableEditorIds` (F3).
- A question of behaviour, not of design: the key's clause asks whether the file can be opened in our view, but the command (`src/extension.ts:19`) needs an active text editor. A `.md` file shown in another extension's view would probably get the message "No active text editor." The old clause had the same gap.
- The quality of the tests and the correctness of the change belong to Phases 5 and 4.

## Re-review of the follow-ups

2026-12-25.

| Finding | Result |
| --- | --- |
| F1 comment | **Fixed** (`src/extension.ts:5`) |
| F2 key names | **Fixed** for the recorded rounds and the new examples (`nameOf`). `switchView` (`test/window/realVsCode.ts:101-119`) still records the typed text `'Shift+Alt+V'` while it presses `SWITCH_KEYS`; small, left as it is |
| F3 list of files | **Open on purpose** |

No new finding. `isMarkdown` and `activeMarkdownFile` each have one job and one caller.
