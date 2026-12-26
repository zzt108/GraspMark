# Specification: three small bugs

Status: approved by the user on 2026-12-26, without Phase 1b. Issue: `001 three small bugs.md`, facts: `facts.md`.

## 1. Context & Goal

1. **Links:** the test copy of VS Code no longer registers itself for the `vscode://` links of Windows.
2. **Buttons:** bold, italic, struck, link and image no longer write signs into inline code, and work directly beside it.
3. **Cancel:** after "Cancel" at the save question, the switch of the view changes nothing.

Not part of this: the other entries about the buttons and lists in the backlog, and Zen Mode.

## 2. Affected Files

- `test/support/portableVsCode.ts` (new): the folders, arguments and variables of a test copy in portable mode.
- `test/support/runProbe.ts`, `test/window/realVsCode.ts`: use it.
- `test/probe/index.ts`: the probe stops with an error when its VS Code is not in portable mode.
- `src/editor/commands.js`: one check for the five buttons.
- `src/extension.ts`: one function that closes the tab and opens the other view.
- `test/window/observations.ts`: what is seen after "Cancel".
- `test/features/View.feature`, `test/features/steps/View.steps.ts`: the two rules and their examples.
- `docs/user-guide.md`: the row about "Cancel" in the table of known problems goes away; one sentence about the buttons in inline code.
- `CLAUDE.md` (slot "Manual check"): a test copy is started with `VSCODE_PORTABLE`, because `--user-data-dir` has no effect then.
- `.doc/rules-overview.md` (generated), `.doc/plans-issues.md` when closing.

## 3. Architecture & Data Flow

**Links.** VS Code is in portable mode when `VSCODE_PORTABLE` names a folder that exists. It then keeps its user data in `<folder>/user-data` and does not register itself. The new file creates the folder and gives back the environment, the arguments and the path of the user data. So the two places that start VS Code cannot differ. The settings of the window run go into `<folder>/user-data/User/settings.json`. `--extensions-dir` stays.

VS Code deletes the variable at its start when it is not in portable mode. So the variable, read inside the running VS Code, says which mode it is in. The probe reads it in the extension host, the window run through Playwright in the main process.

**Buttons.** A place is inside inline code when it is behind the start and before the end of an `InlineCode` node of the syntax tree. The five buttons and their keys do nothing when the cursor or an end of the selection is inside. At the edge of the code, or with all of the code selected together with its signs, they work. The check replaces the one that `format` has today. The button "Code" does not get it, because it takes the code away again. The button "Link" looks for a link to remove first, so a link whose text is code can still be removed.

**Cancel.** `vscode.window.tabGroups.close(tab)` replaces the command `workbench.action.closeActiveEditor`. It gives `false` when the tab stays open. Then the function returns and opens nothing. Both directions use the same function.

## 4. Edge Cases & Risks

- **Portable mode and the entry:** that no entry is written is read in the code of VS Code 1.151.1, not proven by a trial. A session in the Claude app has a registry copy of its own, and a test run started there changes only this copy. The copy names the test copy of VS Code since earlier runs. So the check is made in the copy: before a slow run the entry is set to the user's own VS Code, and after the run it must still name it.
- **`tabGroups.close` after "Cancel"** is read in the code, not tried. The first task of this part is the example with the real dialog. If it does not give `false`, stop and report.
- **"Don't Save"** closes the tab and drops the changes, as today.
- **The file is open in a second tab:** VS Code does not ask, and the switch goes on, as today.
- **A comparison is the active tab:** it is closed and the right side opens, as today.
- **A pinned tab:** whether the new call treats it as the command did is not known. To look at in the implementation; a difference is reported.
- **No active tab:** nothing is closed and nothing opens.
- **A selection over several paragraphs with one end inside code:** nothing happens to any of them.
- **Whole code blocks and front matter** keep their own check.

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Examples (input → expected) | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `View.SwitchCommands` | Changed | Unsaved changes, switch, "Cancel" → the same single tab, the same view, still unsaved, the file unchanged. Once from the plain text with the button, once from the formatted view with Shift+Alt+V. `@slow` | none | `View.feature` |
| `View.ToolbarWorks` | Changed | See the next table | none | `View.feature` |

Texts of the rules, approved by the user on 2026-12-26:

- `View.SwitchCommands`, at the end: "If the file has unsaved changes, VS Code asks whether to save them. After "Cancel" the view does not change and the changes stay."
- `View.ToolbarWorks`, behind the sentence about front matter: "The buttons for bold, italic, struck, link and image also do nothing if the cursor or an end of the selection is inside inline code." Added after the QA review: "The button for links still takes away a link whose text is the code." The user decided on 2026-12-26 that the button for links otherwise does nothing in inline code.

`^` is the cursor, `[ ]` in the column "Place" names the selection:

| Button | Text | Place | Expected |
| --- | --- | --- | --- |
| each of the five | `` `ab` `` | cursor behind `a` | nothing |
| each of the five | `` `ab` `` | `ab` selected | nothing |
| each of the five | `` x `ab` `` | `` x `a `` selected | nothing |
| Bold | `` `ab` `` | cursor behind the code | `` `ab`**** `` |
| Bold | `` `ab` `` | all selected | `` **`ab`** `` |
| Link | `` `ab` `` | all selected | `` [`ab`]() `` |
| Image | `` `ab` `` | cursor behind the code | `` `ab`![]() `` |
| Link | `` [`ab`](u) `` | cursor in the code | `` `ab` `` |

- **Links:** no rule, because this is not behaviour of Graspmark. Both runs stop with an error when VS Code is not in portable mode.
- **Bug class:** the stop of the two runs; the example with "Cancel"; the examples in inline code for all five buttons.
- **Test runs:** `npm test`, lint and type check. Then `npm run test:all` (about 2.5 minutes), because host code and the start of VS Code change.
- **Manual check:** none. The slow tests press the real buttons in the real VS Code. Claude checks the registry entry before and after the slow run, as section 4 says.

## 6. Diagrams

```plantuml
@startuml
start
:The user switches the view;
:VS Code closes the tab;
if (Unsaved changes?) then (yes)
  :VS Code asks whether to save;
  if (Answer) then (Cancel)
    :Nothing changes;
    stop
  else (Save or Don't Save)
  endif
else (no)
endif
:The other view opens;
stop
@enduml
```

```plantuml
@startuml
start
:One of the five buttons or its key;
if (Link button, and the cursor is in a link?) then (yes)
  :Take the link away;
elseif (Cursor or an end of the selection\ninside inline code?) then (yes)
  :Do nothing;
else (no)
  :Write the signs or take them away;
endif
stop
@enduml
```
