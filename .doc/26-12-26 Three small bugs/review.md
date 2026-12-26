# QA review: three small bugs

Phase 4, 2026-12-26. Reviewed: `git diff origin/main...HEAD` on `bug/three-small-bugs` (commit `3f9aa90`), compared with `spec.md`. The reviewer did not write the code.

## 1. Summary and verdict

**Accepted, with follow-ups to decide.** All three bugs are fixed as the specification says, and each has a check that fails without the fix. No finding is high.

The most important finding is F1: bold, italic and struck now work on a whole piece of code, but not when a letter touches the code, as in `` `todo`s ``. Then the signs stay visible as text, and a second click adds more of them. Before this change the buttons did nothing there.

| Check | Result |
| --- | --- |
| `npm test` | 2506 passed, 371 skipped (the slow ones), 0 known failures |
| `npm run lint` | no error |
| `npm --prefix test run typecheck` | no error |
| `npm run test:all` | **not repeated in this review.** The author's last run: 2883 passed, 0 known failures. The changed files in `src/` and `test/` are all older than its results |
| Guided manual check | **did not run.** Section 5 of `spec.md` plans none, because the slow tests press the real buttons in the real VS Code |

## 2. Checklist of the specification

| Item | Result | Proof |
| --- | --- | --- |
| Both starts of VS Code use one file for folders, arguments and variables | yes | `test/support/portableVsCode.ts:18`, `test/support/runProbe.ts:145`, `test/window/realVsCode.ts:743`. No other place in `test/` or `scripts/` starts VS Code |
| Both runs stop with an error outside portable mode | yes | `test/probe/index.ts:191`, `test/window/realVsCode.ts:793`. The error reaches the tests through `test/support/observed.ts:20` and `:29`. Tried by the author, read here |
| Portable mode does not register for the links | yes, read | `mainImpl.js` of VS Code 1.151.1: `!isPortable` stands in front of `setAsDefaultProtocolClient`. The author tried it both ways |
| One check for the five buttons, not for "Code" | yes | `src/editor/commands.js:485`, `:500`, `:538`, `:547` |
| "Link" still removes a link whose text is code | yes, tried | the check comes after the removal, `commands.js:538` |
| Edge of the code, and all of the code selected: the buttons work | yes, except F1 and F2 | tried |
| Selection over several paragraphs with one end inside code: nothing changes | yes, tried | no example in the feature file |
| Whole code blocks and front matter keep their own check | yes | `noFormatting` is unchanged |
| After "Cancel" nothing changes, in both directions | yes | `src/extension.ts:24`; the recorded results show one tab, the same view, unsaved, file unchanged |
| No active tab: nothing closes, nothing opens | yes, read | `src/extension.ts:26` |
| A comparison is closed and its right side opens | yes, read | `src/extension.ts:18`; the call closes the whole comparison tab |
| Second tab with the same file: no question, the switch goes on | yes, read | VS Code's `isOpenedInOtherGroup` |
| Rule texts as approved | yes | `test/features/View.feature:36`, `:902`; but see F3 |
| Examples of the table in section 5 | all there | plus useful extra ones: Italic and Struck on all of the code, Bold back, Link behind the code, Image in a link |
| `docs/user-guide.md` | the row about "Cancel" is gone, the new sentence is there | see F3. `README.md` says nothing about these places and is still true |
| `CLAUDE.md`, slot "Manual check" | yes | ignored by Git, so not in the diff |
| `.doc/rules-overview.md` generated | yes | its `Meta` scenario is green |
| `.doc/plans-issues.md` when closing | open | the entries of the three bugs are still there, as planned. The first commit of the branch also adds other backlog entries that do not belong to these bugs |

**Bug class checks**

| Bug | Check | Fails without the fix? |
| --- | --- | --- |
| Links | the stop of both runs | Yes. The author ran both without the variable, and both stopped. The check comes after the start, so it reports the damage and does not prevent it |
| Cancel | the two examples with "Cancel" | Yes. Both were red in the author's slow run before the fix, at the step "the only tab still shows" |
| Buttons | the examples in inline code | Yes. The commands of `origin/main`, run in Node in this review, write signs into the code or do nothing where they should work. The author saw 15 red examples |

**Do the new steps prove what the examples say?** Yes.

- **"Cancel":** the recording waits for the unsaved mark, presses the real button in VS Code's dialog, waits 3 seconds, and then reads the tabs, the view, the text, the mark and the file on the disk.
- **Inline code:** the step checks the selected text. It does not check the place of a cursor without a selection. A wrong place would still be noticed in all examples but one: "Link" in `` [`a^b`](u) `` removes the link from any place in it.

## 3. Findings

`^` is the cursor; the text between two `^` is selected. "Tried" means: the commands ran in Node on the real `src/editor/commands.js`.

### F1 (medium, tried): signs around code that touches a letter do not work, and a second click adds more

- **Where:** `src/editor/commands.js:500` lets the whole code through; `:517` then puts the signs around it.
- **Input:** `` ^`todo`^s ``, button "Bold". First click: `` **`todo`**s ``. Second click: `` ****`todo`****s ``. A third click adds two more on each side.
- **Also:** `` x^`ab`^ ``, and "Italic" and "Struck" in both places.
- **Expected:** bold text, or no change. The rule `View.ToolbarWorks` also says that a second click takes the signs away.
- **Cause:** in Markdown, `**` between a backtick and a letter is not a sign for bold. So the syntax tree has no bold node, and the button does not find its own signs.
- **New or old:** the weakness is older; `x^(ab)^` does the same on `origin/main`. For code it is new: the old check did nothing there. A plural or an ending behind a piece of code is common. One undo takes each click back.

### F2 (low, tried): "Struck" in front of code at the start of a line turns the rest of the document into a code block

- **Where:** `src/editor/commands.js:500`.
- **Input:** `` ^`ab` is ``, button "Struck", nothing selected. Result: `` ~~~~`ab` is ``. This opens a code block that goes on to the end of the document, until a word is typed between the signs.
- **New or old:** `.doc/plans-issues.md` knows this for a line that starts with a word ("Struck at the start of a line writes `~~~~`"). In front of code the button did nothing before, so the known bug now reaches one more place.

### F3 (low, read and tried): the rule and the user guide say that "Link" does nothing inside code, but it removes a link

- **Where:** `test/features/View.feature:902` and `docs/user-guide.md:75`, against the example in `test/features/View.feature:1053`.
- **Input:** `` [`a^b`](u) ``, button "Link". Result: `` `ab` ``. This is what the specification wants (section 3). Only the two texts leave it out.
- **Also:** this example stands under "A button works beside inline code and on all of it" (`View.feature:1037`), but its cursor is inside the code. A comment explains it; the title does not fit.

### F4 (low, tried): bold can no longer be taken away when the selection ends inside code

- **Where:** `src/editor/commands.js:500`, before the signs are taken away in `:513`.
- **Input:** `` **^x `a^b`** ``, button "Bold". `origin/main` gives `` x `ab` ``, which is right. Now nothing happens.
- **Not a deviation:** the approved rule says that the buttons do nothing there. But `facts.md` lists "selection ends inside the code" only as wrong, so this working case was probably not seen when the rule was decided. "Link" has the same case and still removes its signs.

### F5 (low, read): no example presses "Save" or "Don't Save"

- **Where:** `test/window/realVsCode.ts:226` answers only with "Cancel".
- `spec.md` section 4 says that "Don't Save" closes the tab and drops the changes. In VS Code's code both answers let `tabGroups.close` give `true`, so the other view opens. If saving fails, it gives `false` and the switch stops, which is better than before. No test shows any of this, with the old or the new call.

### F6 (low, read, older than this branch): the switch can close a tab that does not belong to the file

`switchActiveTab` closes the active tab, whatever the uri is (`src/extension.ts:25`). The old command did the same. Two ways to get there:

- **Several tab groups:** with VS Code's setting `workbench.editor.alwaysShowEditorActions` on, a group that is not active shows our button too. A click on a button in the title does not make its group active. So the active tab of the *other* group closes, and the file of the button opens there. With the setting off, which is the default, the button is only in the active group.
- **"Open plain text" from the command palette:** `lastActiveDocument()` (`src/extension.ts:53`) remembers the last formatted view, also after another tab became active. So the command closes that other tab.

VS Code asks before it drops unsaved changes, so no text is lost.

### Looked at, no finding

- **Buttons, tried:** code with double backticks, code over two lines, code in tables, quotes, lists and headings, links with a reference or a title, code in the text of an image, and a selection made backwards. Nothing is written into the code. Bold, italic and struck go on and off again when the code stands alone.
- **One rare exception, tried:** `` `a `` with `` 2. b` `` in the next line, all selected, "Bold" writes signs into the code, because the button takes the second line for a list item. On `origin/main` nothing happened. Too rare for a finding of its own.
- **Errors:** the new code waits for `vscode.openWith`, so an error there now reaches the user. Before it was lost.
- **Leaks:** the temporary folders of both runs are inside the one that `runProbe` deletes.

## 4. Recommended follow-ups

1. **F1:** decide what the buttons do when a letter touches the selected code. Simplest: do nothing when the signs would not work. It is better solved for all texts, not only for code; then it is a backlog entry.
2. **F3:** add to the rule and the user guide that "Link" still removes a link. Give the example a scenario or a title that fits. The wording of the rule belongs to the user.
3. **F4:** decide whether bold, italic and struck may be taken away when the selection ends inside code, as "Link" may.
4. **F2, F5, F6:** backlog. F2 belongs to the existing entry about `~~~~`.

## 5. The design as built

Both diagrams have the shape of those in the specification. The notes name the differences.

```plantuml
@startuml
start
:The user switches the view;
if (Is there an active tab?) then (yes)
  :tabGroups.close(active tab);
  note right
    F6: always the active tab,
    also when the button belongs
    to another tab group
  end note
  if (Did the tab close?) then (yes)
    :vscode.openWith(file, other view);
    note right: F5: "Save" and "Don't Save" have no example
  else (no, "Cancel" or saving failed)
    :Nothing changes;
  endif
else (no)
  :Nothing changes;
endif
stop
@enduml
```

The specification draws only "Cancel" as the way to stop. As built, a failed save and a missing tab stop the switch too.

```plantuml
@startuml
start
:One of the five buttons or its key;
if (Front matter, HTML or a code block?) then (yes)
  :Do nothing;
elseif (Link button, and the selection is in a link?) then (yes)
  :Take the link away;
  note right: F3: missing in the rule and the guide
elseif (Cursor or an end of the selection\ninside inline code?) then (yes)
  :Do nothing;
  note right: F4: also when bold could be taken away
else (no)
  :Write the signs or take them away;
  note right
    F1: a letter touches the code
    F2: Struck at the start of a line
  end note
endif
stop
@enduml
```

The first question is not in the diagram of the specification, but section 4 names it. It is older than this branch.

```plantuml
@startuml
[runProbe.ts] as probe
[realVsCode.ts] as window
[portableVsCode.ts] as portable
[VS Code 1.151.1] as code
folder "temporary folder" {
  folder "portable" as p1
  folder "window-portable" as p2
}
probe --> portable
window --> portable
portable --> p1 : user-data, settings
portable --> p2 : user-data, settings
probe --> code : starts, the probe checks the variable inside
window --> code : installs the package and starts,\nchecks the variable in the main process
@enduml
```

The specification has no diagram for this part.

## 6. Not checked

- The slow tests were not repeated, and no VS Code was started. What this review says about "Cancel" and about portable mode comes from the author's results and from reading the code of VS Code.
- The registry entry for the `vscode://` links was not looked at.
- A pinned tab, several selected tabs, a comparison tab and several tab groups were only read, not tried.
- F1 to F4 were tried with the commands in Node, not by clicking in the view.
- macOS and Linux.
