# Test quality: Editor replacement (Milestone 1a)

Phase 5 test review, 2026-12-24, by a sub-agent that did not write the feature. Reviewed: `git diff main`
on `milestone-1a`. The follow-up fixes were uncommitted when the review started and were committed during it
(`6b0a7a1`, same content). No code or test was changed.

## Verdict

**The tests are honest, but too narrow for the rules they stand for.** No scenario was found that pins a
defect as expected behaviour, and every fix of F1-F7 and F18-F22 that was taken out again turned an
example red (F3 and F22 tried in part). But 17 of 33 deliberate sabotages left the fast tests green, among them ways to lose or rewrite document
text. Four gaps are high; the first one is cheap to close.

## Checks

| Check | Result |
| --- | --- |
| `npm test` | passed: 927 passed, 264 skipped (`@slow`), 0 known failures |
| `npm run test:all` | passed: 1193 passed, 1 known failure (unsaved outside change, Milestone 1b), 85 s |
| `npm run lint`, type check of the tests | clean |
| `.doc/rules-overview.md` | matches the feature files (`Meta.OverviewCurrent` green) |

## Why the QA reviews found what the tests did not

| Gap in the test design | What got through |
| --- | --- |
| Typing is tried at one comfortable place: the end of the document, the end of a cell, behind a word | F18, F27, F4, F7 |
| Fixtures are padded and of one kind: a table always has empty lines around it, a selection is one block, a list has no children, a received text changes one place | F2, F3, F5, F6, F18, F20-F22, F28-F30 |
| The mouse only clicks a point; nothing moves or drags while the layout changes | F1, F12, F19 |
| The only check is the whole text of a hand-written example. Nothing states what must hold everywhere (no lost character, untouched blocks keep their kind and level) | F3, F5, F6, F20-F22, F28-F30 |
| The harness does not see errors that the product or CodeMirror catches, and does not ask whether the host got the editor's text | found by sabotage, see T1 |
| Rules say "every edit" and "only the text the user edited"; a handful of examples make them ✅ | all of the above |

## Findings

### High

**T1. The page harness is blind in two ways.** `test/browser/editorPage.ts:101-110`, `:167-170`, `:356`

- It fails only on `pageerror`. Errors that the drawing or CodeMirror catches go to `console.error`, which the
  harness records and no scenario reads. With link drawing made to throw always, both examples of "no link"
  (`View.feature:114`) stayed green; they cannot tell "no link" from "nothing was drawn".
- No scenario asks whether a button, Enter, Backspace, undo or a checkbox reaches the host. With only typed
  text posted, every fast test stayed green. A clicked checkbox or Ctrl+Enter that is never posted would also
  pass the slow tests (by reading `test/window/realVsCode.ts`: it presses no button and clicks no checkbox).
- Tried in a copy outside the repository: two checks in `editorText()` (no `Graspmark:` error line unless the
  scenario breaks the drawing on purpose; the last posted text equals the editor's text) pass on today's code
  and turn all three sabotages red. About 20 lines, no feature file changes.

**T2. `File.EditReachesFile` and `File.OnlyEditChanged` are only tried at easy places.**
`File.feature:35-45`, `:136-155`, `RoundTrip.steps.ts:62-64`, `test/support/editorTexts.ts`

- All examples of `File.EditReachesFile` type a letter at the end of `alpha`. The 39 samples and the documents
  of `.doc/` get one letter at the very end. Over 40 cases, one position.
- F18 (typed text lost) and F27 (letters reversed) need another position.

**T3. Sabotages that change or lose document text stay green.**

| Sabotage | What a user would see | Missing example |
| --- | --- | --- |
| Front matter not protected (`commands.js:141`) | buttons rewrite the YAML block | any button or key in front matter |
| HTML and comments not protected (`commands.js:153`) | buttons rewrite HTML | the same in HTML |
| Enter in table, front matter, HTML acts as in text (`commands.js:249`) | broken table or YAML | three rows of the table in spec section 3 |
| Backspace removes signs inside code (`commands.js:315`) | code loses characters | Backspace behind `- ` in a code block |
| Image button drops the selection (`commands.js:538`) | selected text deleted | Image, Table, Line with a selection |
| Tab in a paragraph inserts a tab (`commands.js:410`) | paragraph becomes code | "elsewhere it does nothing" |

The table of `spec.md` section 5 asks `View.EnterWorks` for "each row of the table in section 3, for both
keys", and task 7 in `todo.md` is ticked with those words. The rows for table, front matter and HTML have no
example.

**T4. The privacy limit cannot fail on the error paths.** `Privacy.feature:8-19`, `View.feature:208-215`

- With the table's error line made to log the table's source, every fast test stayed green. The scenario that
  breaks the tables does not read the log, and `Privacy` only opens, edits, saves and scrolls.
- No test makes the text drawing (`preview.js:303-313`), the whole drawing (`:336`) or CodeMirror's own handler
  (`:372`) fail, although task 5 names "a drawing that is made to fail".

### Medium

**T5. Spec behaviour with no example** (each sabotage survived):

- Leaving a numbered list from an empty nested item does not renumber (`commands.js:226`).
- Ctrl+Shift+Z does nothing (`editor.js:30`).
- A link with a definition in the document is not drawn as a link (`preview.js:93-109`).
- Cells of a drawn table show no formatting (`tables.js:56`).
- A line (`---`) is not drawn (`preview.js:217`). Underlined headings, list dots and what
  has to stay visible (backslashes, `<...>`, `&amp;`) have no `View.MarksAtCursor` example either (by reading).
- Link and Image leave the cursor at the end instead of between the brackets (`commands.js:530`, `:539`). The
  spec names the place; the next typing goes there.

**T6. Keys kept from VS Code are barely checked.** With no key stopped at all, the fast tests stayed green.
The slow tests press only Ctrl+Z, Ctrl+Y and Ctrl+B in VS Code; the other keys of `editor.js:47` could reach it
unnoticed.

**T7. Commands are compared with one hand-written result and nothing else.** `View.feature:229-403`. This is a
design gap, not a wrong example: see "Why the QA reviews found what the tests did not". F23-F30 are open and
none has an example.

### Low

- **T8. Name does not match.** The examples for F18 and F19 sit under `View.TableDrawn`
  (`View.feature:169-193`). "The view draws again ..." holds no table, and "Text typed directly above a table
  stays" is a `File.EditReachesFile` matter that asserts the editor only, not what was posted.
- **T9. Vocabulary.** The same check is "the editor holds the lines" in `File` and "the editor holds the
  Markdown" in `View`, with two escape alphabets (`→` against `\t` and `¦`; `File.steps.ts:55`,
  `View.steps.ts:22`). There are four phrases for a received text.
- **T10. Silent-green.** `.trim()` on the shown text of the window hides lost or added space
  (`File.steps.ts:246`, `View.steps.ts:54`). `placeCursor` presses Arrow Right and never checks where the
  cursor landed (`View.steps.ts:130-136`); an example that expects "unchanged" would not notice.
- **T11. The build's repair of `@codemirror/view`** stops the build when its line is gone
  (`scripts/editorBuild.ts:29`); `Package.EditorUpToDate` has no scenario for that. The repair itself is pinned
  by the F18 examples.
- **T12. Fixed waits** (500 ms for "nothing was posted", 100 ms in the click with a moving mouse) and live
  `.doc/` files as test data.

Checklist items with no failure in the diff: independent oracle, exact assertions, shared paths, change
detectors, near-duplicates, thinking-aloud comments, declarative steps (apart from the 15-row table literal at
`View.feature:163`, which is hard to read but needed for F1).

## Sabotage results

Run on a copy in the session's scratch folder, one at a time, fast page tests only (`--project page`).

- **Red (16):** list button throws in a table; link drawing throws; heading rewrites table and code; code
  block and table button ignore kept blocks (2); and the fixes of F1, F2, F4, F5, F6, F7, F18, F19, F20, F21,
  and the second part of F22, each removed again.
- **Green (17):** table error logs the source; only typed text posted; checkbox not posted; front matter,
  HTML and comments unprotected (2); no renumbering on leaving a list; no Ctrl+Shift+Z; keys not kept from
  VS Code; reference definitions ignored; Enter in table, front matter, HTML; no formatting in cells; line
  not drawn; Image drops the selection; Backspace in code; Tab in a paragraph; cursor of Link; cursor of Image.

The slow tests were not run against the sabotages.

## Coverage

Not measured: the Coverage slot of the project says so. The tested code runs in Chromium and in VS Code, which
Vitest's coverage does not see. The sabotages above are a sample of what coverage would not show anyway.

## Recommended follow-ups

In the order of risk closed for the work. None needs a new rule ID.

1. **Two checks in the harness** (T1): error lines and posted text. Smallest change, verified to work.
2. **Rows in existing outlines** (T3): front matter and HTML in "A button leaves ... alone"; Enter,
   Shift+Enter and Backspace in table, front matter, HTML and code; Image, Table and Line with a selection.
3. **A sweep under `File.EditReachesFile`** (T2): one mixed document where blocks touch (text and heading
   directly above a table, items with each sign, task, quote, code, front matter, HTML). At every cursor
   position type two letters: they land there in this order, the host gets them, nothing else changes. It
   would be red today on F27, so fix F27 first or record it as a known failure.
4. **A sweep under `File.OnlyEditChanged`** (T7): on the same document every button and key on every line:
   no character other than space and signs is lost, untouched lines keep their block kind and list level, and
   one Ctrl+Z restores the text.
5. **A privacy example** (T4): a document with a marker word, each drawing made to fail, no log line holds the
   word.
6. T5 and T6 as single rows when their area is touched next; T8-T12 in the backlog.

For the user to decide: until 3 and 4 exist, `File.EditReachesFile` and `File.OnlyEditChanged` are closer to
◐ (`@partial` with a `Gaps:` line) than to ✅.

## Not checked

- The slow tests under sabotage.
- Each scenario of the diff one by one for "can it fail"; the judgement rests on reading and on the 33
  sabotages. `Package.feature`, `File.LineEndingsKept` and the host probe were read only in part.
- Flakiness: each run was made once.
- Whether the two sweeps find defects beyond the known ones; they were not built.
- macOS, Linux, touch, input methods.

## Main session check (2026-12-24)

T1 to T3 hold on reading the tests: the page checks only page errors and blocked resources, `File.EditReachesFile` types at one position, and `View.EnterWorks` has no example in a table, front matter or HTML. The sabotage runs were not repeated. F27 is fixed after this review (`todo.md` task 24), so sweep 3 no longer needs a known failure for it.

## Follow-ups done (2026-12-24)

All five are in (`todo.md` tasks 25-29). Each new check was seen red once against a deliberate break.

Found by the sweeps, open. None loses a letter, and one undo takes each back.

| ID | Severity | Where | What happens | In the sweep |
| --- | --- | --- | --- | --- |
| T13 | Low | Struck at the start of a line | `~~~~` opens a code block, so the rest of the document shows as code until a word is typed. | named exception in `sweep.ts` |
| T14 | Low | Enter at the start of an item directly under the text of its parent item | The new empty `- ` is read as an underline: the parent text becomes a heading until a word is typed. | not checked: same block |
| T15 | Low | Bullet list on an empty line under text or a table | The same underline effect on the text above. | not checked: neighbour of an empty line |
| T16 | Low | Table or Line inside a list item that goes on | The lines below leave the item. | not checked: same block |
| T17 | Low | A formatting button in the line of dashes of a table | The table is no table any more. | not checked: same block |

The sweeps do not check the block that holds the cursor, beyond letters and undo.
