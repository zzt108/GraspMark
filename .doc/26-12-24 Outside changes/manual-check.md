# Manual check: outside changes

What the tests cannot show: how it feels when another program writes while the user reads and types. Spec section 5.

Setup (prepared 2026-12-24): the test copy of VS Code 1.151.1 from `.vscode-test/` with its own user data and extensions, package `graspmark-0.1.4.vsix`, generated files in `%TEMP%\graspmark-manual-1b\`. `other-program.mjs` plays the other program. The folder `autosave\` saves automatically 0.3 s after the last key.

Note: the test copy takes over `vscode://` links until the normal VS Code is started again (backlog).

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | `docs\garden.md` in the formatted view, cursor in "The battery lasts", then `other-program.mjs once` | The time in the pump paragraph changes and a new paragraph appears, without a save; the cursor stays in its line, nothing jumps | OK (Claude): time changed, paragraph there, tab without unsaved mark, cursor at the same letter; a letter typed next landed there |
| 2 | `autosave\diary.md` in the formatted view, `other-program.mjs typing`, then type behind "My text:" with short pauses | The counter and the lines of the other program appear while typing; no letter is lost, the cursor stays | OK (Claude): twelve words and all ten lines in the file, counter 10, view and file equal |
| 3 | `docs\side.md` in the formatted view and in the plain-text editor side by side, typing in each | The other one follows at once | OK (Claude): three words in each, each in the other one within 0.4 s; the saved file holds all six |

Not part of it: the other program writes while unsaved text is in the view. VS Code then keeps the text and warns at the save (Milestone 1d).

Tried by Claude before with Playwright: step 2 with eleven words and pauses of 1 s, 0.6 s and none. All words and all lines of the other program were in the file, no message appeared.

Carried out by Claude with Playwright on 2026-12-24, because the user had no time for it and asked for that. No message appeared in any step. Not judged by a person: how it feels while reading and typing.
