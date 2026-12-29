# Manual check: colours for code, and the pause after sending

What the tests cannot show: whether the colours are pleasant and readable, whether they follow the writing without a visible delay, and whether the pause is easy to understand. Specification sections 5 and 7.

Setup (2026-12-29): the test copy of VS Code 1.151.1 in portable mode, the package `graspmark-0.2.20.vsix` built from the code of the commit 9e6847f, and two generated files in a temporary folder: `szinek.md` (ten languages, Gherkin, a commit message, blocks without a language, a block of 2500 lines) and `proba-dialogue.md` (a question file with two labels). A script of Claude's watches the question file with the new `question-file.sh`, as Claude would. Claude prepares it, the user does the steps.

| # | Do | Expected | Outcome |
| --- | --- | --- | --- |
| 1 | Open `szinek.md` in the formatted view and scroll through parts 1 to 4 | The code has colours that are easy to read; the last block of part 4 is plain | OK |
| 2 | In part 5, type a comment with accented letters into the code, then select some lines | The colours follow at once; the selected code can be read | OK |
| 3 | Change the theme to Light Modern, then to Dark High Contrast | The colours change with it, without a reload | OK |
| 4 | In `proba-dialogue.md`, press "Send" and wait | The box is ticked, the label says "Kész, mehet" | OK |
| 5 | Choose the other answer | The box is empty, the label says "Szünetel, Claude vár"; the script says `paused` | OK |
| 6 | Press "Send" again | "Kész, mehet" again; the script says `answered` | OK |

## Result

Done by the user on 2026-12-29: all six steps did what was expected. The user wrote no remark about the colours.

- **The script** said `answered`, `paused` and `answered`, in this order, and `take` worked both times. So the pause reached the file without a save by hand.
- **The logs** of the test copy hold no text of the documents that Claude searched for.
- **The accented letters:** the file has `árvíztûrô` for `árvíztűrő`. The user's keyboard layout is US International, which has no `ű` and no `ő`. The tests write both letters into a code block (`CodeBlock.feature`), and they stay as they are.
- **The label:** the user wants "Done, sent" instead of "Done, go ahead". Changed after the check in the skill, the guide and the specification. The steps above show the words of the check.
