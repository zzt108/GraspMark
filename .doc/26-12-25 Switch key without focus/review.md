# QA review: a key of its own for the switch, wherever the focus is

Phase 4, 2026-12-25. Reviewed: `git diff main...HEAD` at `bada0e1`, against `spec.md`.

## 1. Summary and verdict

**Verdict: not ready to merge. Fix F1, and decide on F2 and F3.**

The reported bug is repaired. `SKILL.md` outside the opened folder switches both ways with the focus in the Explorer, and Ctrl+Shift+E goes to the Explorer again.

- **F1 is new with this branch.** In a Markdown cell of a notebook the key closes the notebook and opens the cell alone in the formatted view. One more condition in the clause prevents it.
- **F2 and F3: "wherever the focus is" is not true yet.** With the focus in the Output panel the user gets an error message. In the terminal the key does nothing.

| Severity | Findings |
| --- | --- |
| High | F1 |
| Medium | F2, F3 |
| Low | F4, F5, F6 |

## 2. Compliance with the specification

| Point of `spec.md` | Result |
| --- | --- |
| 1: `Shift+Alt+V` switches wherever the focus is | **Partly.** Yes: text, Explorer, Search, Problems. No: Output (F2), terminal (F3) |
| 1: Ctrl+Shift+E belongs to VS Code again | Yes |
| 2: files changed | Yes. The branch also adds a wish to `.doc/plans-issues.md` (Outline), which is not part of this bug |
| 2: same key on a Mac, buttons unchanged | Yes, by reading `package.json` |
| 2: no program code changes | Yes, but a comment in the code is now wrong (F5) |
| 3: the two "when" clauses | As written in the specification. The specification itself leaves the gap of F1 |
| 3: the key is free in VS Code 1.151.1 | Yes: not found in its bundle, its built-in extensions, or the `package.json` files in the user's extension folder |
| 4: another file type is active, `.md` only selected | The view does not switch. VS Code opens its own View menu (F6) |
| 4: `.markdown` only with the focus in the text | With the focus in the Explorer it does nothing, as written. Focus in the text was not tried |
| 5: new example, clause checks, overview | Present |
| 6: diagram | Differs in F1, F2, F3, F4 and F6; see section 7 |

No leftover of the old key was found in code, README or current tests. It remains only in the documents of earlier features, which are history, and in the new scenario, on purpose.

## 3. The two "when" clauses

**`activeEditorAvailableEditorIds`** (read in VS Code's bundle): each editor group fills it from the address of its active tab, and VS Code takes the value of the active group. It does not depend on the focus.

| Situation | Key to the formatted view | Seen or read |
| --- | --- | --- |
| Diff with `a.md` on the right | On. The diff closes and `a.md` opens formatted. For a diff the list holds only views that fit both sides | seen (from a comparison with the clipboard, focus in the text) |
| Untitled Markdown document | Only through `editorLangId`, so with the focus in the text | read |
| Notebook, Markdown cell being edited | On through `editorLangId`: **F1** | seen |
| Merge editor | Not checked | - |
| Two groups, `.ts` active, `.md` visible in the other | Off, correct | seen |
| Markdown preview as the active tab | On, but the command fails: **F4** | seen |

**`graspmark.formattedViewActive`** (`src/activeView.ts`): set when a view opens or becomes active, cleared when that same view is left or closed. The comparison with the last active view keeps an older view from clearing the value of a newer one. It stayed right with the focus in the Explorer, Search and Output, and in split groups.

## 4. Findings

All were seen in the test copy of VS Code 1.151.1 or follow directly from the code named. How they were tried: section 5.

### F1 (High): in a notebook the key closes the notebook

- **Where:** `package.json:75`, the part `|| editorLangId == markdown`.
- **Input:** open an `.ipynb` file, edit a Markdown cell, press `Shift+Alt+V`.
- **Result:** the tab `n.ipynb` is gone. A tab `n.ipynb • Cell 1` shows the cell in the formatted view. After typing there and Ctrl+S, the `.ipynb` file did not have the text.
- **Before:** Ctrl+Shift+E went to the Explorer in the same place. So this is new.
- **Why:** the cell has the language Markdown. The command (`src/extension.ts:17-34`) accepts it, closes the active tab, which is the notebook, and opens the address of the cell.
- **Fix:** `(editorLangId == markdown && !notebookEditorFocused)`. VS Code's own Markdown extension uses the same condition for its preview key. Tried in a changed copy: the notebook stays, and `a.md` still switches both ways. The pattern in `test/support/markdownFiles.test.ts:35` and section 3 of the specification have to follow.
- **Not known:** whether the typed text is lost for good. The notebook's tab came back after the typing, so it may still be there as an unsaved change.

### F2 (Medium): with the focus in the Output panel, an error instead of the switch

- **Where:** `src/extension.ts:19-26`; promised in `README.md:9` and section 1 of the specification.
- **Input:** `a.md` as plain text, click into the Output panel, press `Shift+Alt+V`. The same happens when the user goes straight from Output to the Explorer and presses the key there.
- **Result:** "Active editor is not markdown." The view stays.
- **Why:** the clause asks for the active tab, but the command asks for `vscode.window.activeTextEditor`. The Output panel is a text editor too, and VS Code then names that one.
- **Not affected:** the way back from the formatted view works with the focus in Output.
- **Fix:** let the command take the file from the active tab (`vscode.window.tabGroups.activeTabGroup.activeTab`). That is program code, which the specification leaves out, so the user decides. The alternative is to name the exception in `README.md`.
- **Same cause, older:** the button in the title bar shows the same error in this state.

### F3 (Medium): with the focus in the terminal the key does nothing

- **Where:** `README.md:9`, section 1 of the specification.
- **Input:** `a.md` as the active tab, click into the terminal, press `Shift+Alt+V`. The same in both directions.
- **Result:** no switch and no message.
- **Why:** VS Code gives a key to the shell unless its command is in a fixed list or in the setting `terminal.integrated.commandsToSkipShell`.
- **Fix:** name the terminal as an exception in `README.md` and the specification, with that setting for those who want the key there too. The setting was not tried.

### F4 (Low): an error when the Markdown preview is the active tab

- **Where:** `package.json:75`, `src/extension.ts:19-21`.
- **Input:** open `a.md`, run "Markdown: Open Preview", press `Shift+Alt+V` in the preview.
- **Result:** "No active text editor." The old key did the same, so it is not new, but `README.md:9` now promises more.
- **Fix:** comes with the code fix of F2 if the command also takes the file from a preview tab. Otherwise leave it.

### F5 (Low): two comments in the code are no longer true

- `src/extension.ts:5` says that the "when" clauses in `package.json` ask the same as `isMarkdown`. That now holds for the buttons only.
- `src/extension.ts:18` says "These cases shouldn't happen". F2 and F4 are these cases.
- **Fix:** correct them together with F2.

### F6 (Low): where the key does not apply, VS Code opens its View menu

- **Where:** sections 4 and 6 of the specification ("does nothing", "Nothing").
- **Input:** `x.ts` active, `Shift+Alt+V`.
- **Result:** the View menu of VS Code opens, because Alt+V is its access key. Nothing in the file changes. Seen with Playwright's keyboard.
- **Fix:** only the wording of the specification.

### Older behaviour, not part of this change

With unsaved changes the switch asks whether to save. "Cancel" still opens the formatted view, in a second tab (`src/extension.ts:31`, the answer is not looked at). Seen with the new key on `a.md`, and with old and new key on an unsaved comparison of two untitled documents. Worth an entry in the backlog.

## 5. Tests and checks

| Check | Result |
| --- | --- |
| `npm test` | Passed: 1716 passed, 333 skipped (`@slow`), no known failure |
| `npm run lint` | Clean |
| `npm --prefix test run typecheck` | Clean |
| `npm run test:all` | **Not run in this review**, by a project rule. The author reports 2055 passed on the committed code; not verified here |
| Manual check | None ran, and the specification plans none |

**Bug class: the new checks fail without the fix.** Tried outside the repository.

- `markdownFiles.test.ts` on a changed copy of `package.json`: red with both old clauses, with either one alone, with the old key, without the end of the pattern, without `editorLangId`, and with a misspelled view ID. Green with the real file.
- The steps of the new scenario, repeated by a script: with the new key and the old conditions the first press in the Explorer does not switch. With the new conditions both presses do.
- Neither check sees F1, F2 or F3. The scenario knows only the Explorer.

**How the findings were tried:** a script drove the test copy of VS Code in `.vscode-test/`, with its own profile and extension folder outside the repository. It used the built files in `dist/` with the manifest of this branch, and that of `main` for comparison. Nothing was installed into the user's VS Code.

## 6. Recommended follow-ups

1. Fix F1 before the merge, with a check for it.
2. Decide F2: repair the command, or name the exception. Recommended: repair it. The goal of this bug fix is that the focus does not matter.
3. Correct `README.md:9` for F3.
4. Run `npm run test:all` again after the changes; the last run no longer covers them.
5. Put the "Cancel" behaviour into the backlog.

**Known open points:** the Mac, the keyboard language with Alt+Shift, and `.markdown` files are named in `spec.md` or `todo.md`. None blocks the merge.

## 7. As built

The notes mark the differences from the diagram in the specification.

```plantuml
@startuml
start
:Shift+Alt+V;
if (Is the focus in the terminal?) then (yes)
  :The shell gets the key;
  note right: F3: no switch
  stop
endif
if (Is the formatted view the active tab?) then (yes)
  :Show the plain text;
elseif (Can the active tab be opened formatted,\nor is the focus in Markdown text?) then (yes)
  if (Which text editor does VS Code name?) then (a Markdown file)
    :Show the formatted view;
  elseif (Is it a notebook cell?) then (yes)
    :Close the notebook,\nshow the cell formatted;
    note right: F1: should do nothing
  else (Output panel, or none)
    :Show an error;
    note right: F2, F4: no switch
  endif
else (no)
  :VS Code opens its View menu;
  note right: F6: not "Nothing"
endif
stop
@enduml
```

## 8. Not checked

- The key on a Mac or Linux, and the keyboard language with Alt+Shift.
- The merge editor, windows split off from the main one, and a diff from Git.
- The key in the text of comments, chat and similar input fields.
- Test quality and DRY/SOLID in depth: `test-quality.md` and `dry-solid.md`.
