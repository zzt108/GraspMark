# Specification: shortcuts, switch and send

Status: approved by the user on 2026-12-27, with the changes after the spec review (`spec-review.md`). On the same day the user left out the repair of undo, see section 1. Issue: `001 shortcuts, switch and send.md`, facts: `facts.md`.

## 1. Context & Goal

Four bugs where the formatted view meets VS Code:

1. **Second key:** the key after Ctrl+K goes to VS Code only and is not typed.
2. **Wrong tab:** the switch of the view replaces only a tab of the file that it switches.
3. **Lost group:** the switch keeps a tab group whose only tab is switched.
4. **Newer text:** "Send" and "Save" do not overwrite text that another program has written into the file.

Not part of this: joining the two texts (Milestone 1d), Ctrl+S and automatic saving over newer text, shortcuts with two keys that begin with another key than Ctrl+K, a pinned tab that loses its pin.

**Left out: the unsaved mark after undo** (user, 2026-12-27). Only "Revert File" takes the mark away, and this command cannot be given a file. If the user goes to another tab at that very moment, it can throw away the unsaved changes of the other file. The mark that stays is only a nuisance. The bug stays in the backlog.

## 2. Affected Files

- `src/editor/shortcuts.js`, `src/editor/editor.js`: the key after Ctrl+K.
- `src/openDocument.ts`, `src/markdownEditor.ts`: know whether a save of the document runs.
- `src/saveState.ts`: no save over newer text.
- `package.json`: the buttons above the text ask for the view of their own group.
- `src/switchView.ts` (new): finds the tab and replaces it. `src/extension.ts` calls it. `src/activeView.ts` loses `lastActiveDocument`, which nothing else uses.
- Tests: `test/features/View.feature`, `Send.feature` and their steps; `test/window/realVsCode.ts`, `test/window/observations.ts`; `test/support/saveState.test.ts` (two tests change, because the file is now read before the save), `sendOrder.test.ts`, `markdownFiles.test.ts`, `questionFile.ts`, `test/browser/editorPage.ts`.
- `docs/user-guide.md`, `.doc/rules-overview.md` (generated), `.doc/plans-issues.md` (also the corrections approved on 2026-12-27).

## 3. Architecture & Data Flow

**Second key.** A handler in front of all other key handlers of the editor remembers Ctrl+K (Cmd+K on a Mac), without Shift, Alt or AltGr, for 5 seconds. The next key that is not Ctrl, Shift, Alt, AltGr or Cmd is taken from the editor with `preventDefault`, also a key that the editor otherwise keeps for itself, such as Ctrl+B. The event is not stopped, because VS Code gets its keys from it. The waiting ends with that key, after 5 seconds, or when the text loses the focus.

**Switch.** The button gives the file, the key and the command palette do not.

- Without a file, only the active tab counts. "Open plain text" needs a formatted view there, "Open formatted view" a Markdown file. Otherwise nothing closes, and a message says why: "The active tab is not a formatted view." or, as today, "The active tab is not a Markdown file."
- With a file, the tab in front of its group that shows this file in the view to be left counts: first in the active group, then in the others. For "Open formatted view" that is plain text, the right side of a comparison or another custom editor, as today. If there is no such tab, nothing closes, and the message of the command appears.
- The buttons look at the view of their own group (`activeCustomEditorId`), not at the active group. Otherwise a group that is not active can show the wrong button.
- The other view opens in the group of that tab (`viewColumn`).

The tab is closed first and the other view opens afterwards, as today, and VS Code asks about unsaved changes. If the tab is the only one of its group and there are more groups, an empty tab (`createWebviewPanel`) holds the group open meanwhile. It opens before the old tab closes, and it closes when the other view is open, after "Cancel", and after an error.

**Newer text.** `SaveState.duringSave` reads the file before it saves. If the file has another text than the one that VS Code loaded or saved last, and also another one than the document, it does not save. The check that follows finds "newer text", and the bar shows the message that exists today. If a save has just ended and its text was not read yet, the text of the file counts as the last saved one, so that our own save is not taken for another program. While another save of the document runs, also one by the user or by VS Code, the file can already have its text. Then the check is left out, and the save runs as today. `onWillSaveTextDocument` tells the start of a save and `onDidSaveTextDocument` its end.

The reading takes a moment, and another view can change the text in it. "Send" then does not save, because nobody has sent this text; the view that typed empties the box again, and the bar says "Changed after sending". If the letter is typed in another view that already knew the tick, the box can stay ticked; then the bar says "Ticked, but not saved". "Save" saves all there is, like Ctrl+S. (Found in Phase 3 with the random orders of `sendOrder.test.ts`.)

## 4. Edge Cases & Risks

- **Ctrl+K has another meaning** in the user's own key bindings: the next key within 5 seconds is lost (accepted by the user on 2026-12-27).
- **VS Code waits up to half a second longer than the page.** A key in that half second is also typed, as today.
- **A save that failed** sends no end. Graspmark knows it for its own saves. After a failed save by the user or by VS Code, "Send" and "Save" do not look for newer text until the next save ends, as today.
- **"Send" while a save by the user or by VS Code still runs:** VS Code saves again after it, with the text of that later moment. A letter typed in another view in between is then in the file with the ticked box, as today.
- **The file cannot be read** (deleted, untitled): a save runs as today.
- **The document was unsaved before the view was opened:** the last loaded text is not known, and the save runs as today.
- **Another program writes between the reading and the save** (milliseconds): the text can still be overwritten.
- **Formatting on save and trimmed spaces** change the text during the save. That text must count as our own.
- **The same file in several groups:** the button switches the tab of the active group if that shows the file. Otherwise it takes the first group that shows it, which can be another one than that of the button.
- **The question of VS Code at the switch of the only tab of a group:** the empty tab can be seen in the tab bar as long as the question is open. "Save" in this question can overwrite newer text, as today.

## 5. Verification Strategy — Rules & Examples

Example Mapping: yes (user, 2026-12-27).

| Rule ID | New / Changed | Open questions | Feature file |
| --- | --- | --- | --- |
| `View.VsCodeShortcuts` | New; takes the example "Ctrl+K is left to VS Code" from `View.ShortcutsWork` | none | `View.feature` |
| `View.FocusReturns` | New, found in the manual check | none | `View.feature` |
| `View.SwitchCommands` | Changed | none | `View.feature` |
| `Send.UnreadNotSent` | Changed: one sentence and examples | none | `Send.feature` |

**Rule: View.VsCodeShortcuts.** Some shortcuts of VS Code have two parts and begin with Ctrl+K, for example Ctrl+K, then Z for Zen Mode. They also work in the formatted view: the key after Ctrl+K goes only to VS Code and is not typed into the text, also if VS Code has no shortcut for it. If no second key follows within 5 seconds, typing works as usual.

| Input | Expected |
| --- | --- |
| Ctrl+K | the text stays, VS Code gets the key |
| Ctrl+K, then `z`, Enter or Ctrl+B | the text stays, VS Code gets both keys |
| Ctrl+K, then `q`, for which there is no shortcut | the text stays |
| Ctrl+K, `z`, `z` | only the last `z` is in the text |
| Ctrl+K, then `z` after 6 seconds | `z` is in the text |
| Ctrl+K, a click outside the text and back, `z` | `z` is in the text |
| Ctrl+K, then Z in VS Code (`@slow`) | Zen Mode is on, the text stays |

**Rule: View.FocusReturns.** The text has the focus again as soon as VS Code gives it back to the formatted view, for example after the command palette or when Zen Mode starts or ends. The cursor is where it was, so the user can go on typing without a click. If a button of the view had the focus, that button gets it back.

Found by the user in the manual check on 2026-12-27; older than this feature. VS Code takes the focus from the text and gives it back only to the page (its `window`), so letters went nowhere until a click. `src/editor/editor.js` remembers the element that had the focus. A view that has just opened has none, so it takes the focus from nobody.

| Input | Expected |
| --- | --- |
| the text had the focus, VS Code takes it and gives it back, `c` | `c` is at the cursor |
| the button "Bold" had the focus | "Bold" has it again |
| nothing in the view had the focus yet | nothing gets it |
| Zen Mode starts, Zen Mode ends, the command palette opens and closes (`@slow`), then `x` | `x` is in the text |

**Rule: View.SwitchCommands,** added at the end: "Only a tab of the switched file is replaced. The other view opens in the same tab group, also if that tab was the only one there. If the active tab is not a formatted view, the command "Open plain text" changes nothing, and a message says why."

| Input (all `@slow`) | Expected |
| --- | --- |
| `a.md` in the formatted view, `b.md` active, "Open plain text" from the command palette | both tabs stay, the message appears |
| two groups, the button of the group that is not active; the active group shows the same kind of view, or the other kind | the tab of that group is switched, the other group stays the same |
| two groups, the only tab of one is switched, both directions | both groups stay |
| the same with unsaved changes, "Cancel" | the same tab, still unsaved |
| the same, "Save" | the other view, saved |
| the same, "Don't Save", while `b.md` with unsaved changes is in the active group | the other view with the text of the file; `b.md` keeps its text and its mark |
| after each of these | no empty tab is left |

**Rule: Send.UnreadNotSent,** new sentence behind "the bar says that the file has newer text": "The bar says so even if the newer text is as long as the old one, or if the time of the last change of the file is older." The sentence before it, "The new questions then stay in the file, ...", begins with "At its end nothing is sent:", because both test readers asked how the countdown ends.

| Input | Expected |
| --- | --- |
| unsaved answer, another program writes text of the same length, "Send" (`@slow`) | the file keeps its text, the bar says "Not sent: the file has newer text ..." |
| the same with another length and an older time (`@slow`) | the same |
| the same, "Save" instead of "Send" | the same |
| "Send", a letter, "Send" again, nobody else writes | both are saved |
| "Save" while a save still runs, nobody else writes | both are saved, the bar never says "newer text" |
| VS Code trims spaces during the save, "Send" twice | both are saved |

- **Bug class:** each rule above has an example that is red today. For the switch, the examples compare all tabs of all groups, not only the active one.
- **Random orders:** the rules of `sendOrder.test.ts` stay the same and have to stay green. Its stand-in for VS Code now writes the file first and reports the save a step later, as VS Code does. New: no save is left out if no other program has written the file.
- **Test runs:** `npm test`, lint and type check; `npm run test:all` (about 4 minutes) before the PR is ready for review, because host code changes.
- **Manual check:** yes, short: Ctrl+K, then Z on a real keyboard, and the switch in a split window with the question of VS Code. Playwright's keys skip the keyboard layout, and only a person can say whether the empty tab disturbs. Test data: generated files in a test copy of VS Code.

## 6. Diagrams

```plantuml
@startuml
title Switching the view
start
if (Tab of the file found?) then (no)
  :Message, nothing closes;
  stop
endif
if (Only tab of its group,\nand more groups?) then (yes)
  :Open an empty tab in the group;
endif
:Close the old tab, VS Code may ask;
if (Closed?) then (yes)
  :Open the other view in the group;
else (Cancel)
endif
:Close the empty tab, if there is one;
stop
@enduml
```

```plantuml
@startuml
title "Send" and "Save"
start
:Read the file;
if (Last text known, no other save runs,\nother text than last loaded or saved,\nand other than the document?) then (yes)
  :Do not save;
  :The bar says that the file has newer text;
else (no)
  :Save;
endif
stop
@enduml
```
