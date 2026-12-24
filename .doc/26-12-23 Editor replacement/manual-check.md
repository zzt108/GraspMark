# Manual check: editor replacement

What the tests cannot show: how the new formatted view looks and feels. Spec section 5.

Setup (prepared 2026-12-24): the test copy of VS Code 1.151.1 from `.vscode-test/` with its own user data and extensions, package `graspmark-0.1.3.vsix`, test data in `%TEMP%\graspmark-manual-1a\`. `docs\` is a throwaway Git repository; `COPY-of-starting-spec.md` is a copy of `.doc/project-starting-spec.md`. `autosave\` has automatic saving and `files.trimTrailingWhitespace` switched on.

Note: the test copy takes over `vscode://` links until the normal VS Code is started again (backlog).

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Open `every-element.md` in the formatted view, read it in a light and a dark theme, narrow the window | Everything readable, wrapped list items line up, nothing jumps unexpectedly | OK (user). Whether the theme really switched is open, see Finding 1 |
| 2 | In the same file click a table cell, correct a word, click outside | Table, then source with the cursor in the cell, then table again | OK (user) |
| 3 | New text with headings, a list and bold, with toolbar and shortcuts | Feels right | OK (user) |
| 4 | Correct one word in `COPY-of-starting-spec.md`, save | `git diff` shows one changed line | OK, checked with `git diff`: one line changed |
| 5 | In the `autosave` folder type a sentence into `sentence.md` with pauses | No space is lost (a lost one is a finding, not a failed feature) | OK (user) |

Finding 1: `every-element.md` got two empty links `[]()` that the user did not ask for. Likely cause (not reproduced): the theme switch `Ctrl+K Ctrl+T` from the check's own instructions. The formatted view binds `Ctrl+K` to "link" (spec 4) and stops the key, so VS Code's chords that start with `Ctrl+K` do not reach it while the cursor is in the view.

The user confirmed the diagnosis (the theme switch did not work for a while) and saw the dark theme after leaving the view with Ctrl+Shift+E. Fixed the same day: Ctrl+K is no longer bound (spec 4), checked by the example "Ctrl+K is left to VS Code" of View.ShortcutsWork.
