# Spec review: Text size of the formatted view

Phase 1b, 2027-01-02. Reviewed: `001 Text size.md`, `spec.md`, and the code that the spec names, on `main` at `6d46ff3`.

## Summary and verdict

**Needs changes before Phase 2.** The design holds: the host owns the size, the page shows it, and VS Code lets an extension write `editor.fontSize` at every level. But as written, the text jumps back and forth during fast scrolling (F1), and the host treats the size as one number although each document can have its own (F2). The other findings are gaps that the implementer would have to guess.

| Severity | Findings |
|---|---|
| high | F1 |
| medium | F2, F3, F4, F5, F6, F7 |
| low | F8, F9, F10, F11 |

"VS Code build" below is `.vscode-test/vscode-win32-x64-archive-1.151.1/5333c1dd67/resources/app/out/vs/workbench/workbench.desktop.main.js`. It is minified, so the place is given as a character offset. "CodeMirror" is `node_modules/@codemirror/view/dist/index.js`.

## Findings

### F1 (high, fixed): During fast steps the pages jump back to older sizes

- **Spec:** `spec.md:29` sends `textSize` at each change of the settings, `spec.md:35` sends the wanted size at once and writes "one after another". The diagram (`spec.md:84-87`) shows both paths without a condition.
- **Code:** the pattern to copy reads the stored value at every change event and sends it: `src/toolbarSetting.ts:22-25`, `src/markdownEditor.ts:136-137`.
- **Input that goes wrong:** size 14, three quick wheel steps. The pages show 15, 16, 17. Then the write of 15 ends and VS Code reports the change. The host reads 15 and sends it, so the pages show 17, 15, 16, 17. If a fourth step comes in between and starts from the stored value, steps get lost.
- **Also open:** "one after another, the last value wins" can mean that every value is written, or only the newest. "Reset" during a running write is not mentioned.
- **Proposal:** a step starts from the wanted size. While a write runs or waits, change events send nothing. Only the newest wanted size is written after the running write, and values in between are skipped. When nothing waits any more, the host reads the stored size and sends it. "Reset" goes through the same queue.

### F2 (medium, fixed): The size belongs to a document, not to the host

- **Spec:** "The host owns the number" (`spec.md:28`), "sends it to the pages at once" (`spec.md:35`), rule `View.TextSizeStep`: "All formatted views follow" (`spec.md:62`).
- **Code:** `editor.fontSize` can be set for a workspace folder and for a language. The `editor` settings have scope 6 in the VS Code build (offset 2588314), and VS Code treats 5 and 6 as allowed for a folder (offset 5007075). `getConfiguration()` without a document, as in `src/toolbarSetting.ts:10`, sees neither the folder value nor the `[markdown]` value.
- **Input that goes wrong:** two folders in one workspace, folder A has `editor.fontSize` 18, the user setting is 14. A step in a view of A makes it 19, and a view of folder B gets 19 too, until the next change event.
- **"Reset":** the command has no document. `src/activeView.ts:8` keeps the active panel, but does not export it or its document, and `src/activeView.ts` is not in §2.
- **Proposal:** read with `getConfiguration(undefined, { uri, languageId: 'markdown' })` for each document. After a step, every page gets the size that counts for its own document. "Reset" works on the document of the active formatted view and is offered only while one is active, like `graspmark.toggleToolbar` (`package.json:212-217`).

### F3 (medium, fixed): Which level "now holds the value" is not exact

- **Spec:** "workspace folder, workspace or user, also the `[markdown]` value if that one counts" (`spec.md:34`).
- **Code:** in VS Code any `[markdown]` value wins over any plain value, also a user `[markdown]` value over a plain folder value (`node_modules/@types/vscode/index.d.ts:6775-6785`). An extension can bring a `[markdown]` default (`defaultLanguageValue`, line 6900).
- **Input that goes wrong:** user `[markdown]` 16, workspace 12. The view shows 16. If the code looks for the narrowest level first, it writes 17 into the workspace, and the view stays at 16. With a `[markdown]` default and no other value, "goes to the user settings" has no effect for the same reason.
- **Proposal:** name the order in the spec, first match wins: folder `[markdown]`, workspace `[markdown]`, user `[markdown]`, folder, workspace, user. With none of them: the user settings. If `defaultLanguageValue` is set and there is no other `[markdown]` value, the write goes to user `[markdown]`, because a plain value would not count.

### F4 (medium, fixed): "Reset" has two meanings, and the scope of the two new settings is missing

- **Spec:** "Reset goes back to 14" (`spec.md:14`) and "goes back to the default size" (`spec.md:65`), but also "removes only the level that holds the value. A value of a lower level then counts" (`spec.md:43`).
- **Input that goes wrong:** workspace 20, user 18. After "Reset" the size is 18, not the default.
- **The default is not always 14:** VS Code has 12 on macOS (VS Code build, offset 406793).
- **Scope:** `spec.md:22` does not say where the two new settings may be set. The other two `graspmark.view.*` settings have `"scope": "application"`, so they hold for all files (`package.json:180-201`, `docs/user-guide.md:130`).
- **Proposal:** give both new settings `"scope": "application"`. Then the levels concern only `editor.fontSize`, and with the source `graspmark` "Reset" always gives 14. For the source `editor`, the user decides the wording of the rule, see "Proposed changes".

### F5 (medium, fixed): "Asks CodeMirror to measure again" is not enough in a short document

- **Spec:** `spec.md:31`.
- **Code:** after `requestMeasure`, CodeMirror measures the lines only if the height of the whole text has changed or a flag is set (CodeMirror 6538). The text is at least as high as the window (`minHeight: "100%"`, CodeMirror 7071), so in a short document its height stays the same. The project has met this before: `src/editor/images.js:109-113` says that `requestMeasure` "is not enough while the text is shorter than the window. Without it a click lands in the wrong line."
- **Input that goes wrong:** a document of five lines, size 14 to 30. CodeMirror keeps the old line heights.
- **Proposal:** put the size into a `Compartment` with `EditorView.theme({ '.cm-content': { fontSize } })`. A changed theme sets the flag (CodeMirror 8301-8302). The compartment must be among the extensions in `load`, because `setState` starts again without it (`src/editor/editor.js:235-236`), as for `toolbarPlace`. CodeMirror then keeps the top line in place by itself (CodeMirror 8507-8531), so the page needs no code of its own for it. Add an example with a short document: after the change, a click goes to the line under the mouse.

### F6 (medium, fixed): How a diagram gets the new size is not said, and the drawn diagrams would not follow

- **Spec:** "natural size times `px / 14`" (`spec.md:33`).
- **Code:** a drawing counts as the same one if its address is the same (`src/editor/diagrams.js:125-127`), and the drawings are made again only when the blocks change (`src/editor/diagrams.js:312-316`). A new size changes neither.
- **Height:** `estimatedHeight` is the natural height (`src/editor/diagrams.js:128-130`), and `styles.css:214` relies on it. At 28 px it is half the real one. After a new font size CodeMirror drops all measured heights (CodeMirror 6608) and uses these estimates for everything out of view.
- **Simpler design:** give the image the width `width / 14` in `em`. A diagram is a direct child of the text, so its `em` is the text size, and the browser resizes it without a redraw. `max-width: 100%` and `height: auto` (`styles.css:215-219`) keep the limit and the shape. Only `estimatedHeight` still needs the size.
- **Without the message:** a page that never gets `textSize`, as in most page tests, has 13 px, so its diagrams would have 93% of today's size. Say which size counts then. Recommended: 14.

### F7 (medium, fixed): A refused write shows one error message for each step

- **Spec:** "A failed write shows an error message, as for the toolbar setting" (`spec.md:42`).
- **Code:** the toolbar setting is written once per click (`src/toolbarSetting.ts:13-19`). The wheel writes many times. VS Code refuses a write of an extension also when `settings.json` is open with unsaved changes, not only when it has an error (VS Code build, offset 25555432: `t&&this.textFileService.isDirty(e.resource)`; extensions pass no `handleDirtyFile`, offset 5007075).
- **Input that goes wrong:** `settings.json` has unsaved changes, ten wheel steps: up to ten messages on top of each other.
- **Proposal:** one message for a series of steps, and the waiting steps are dropped when a write fails. The text names both causes, an error in the file and unsaved changes.

### F8 (low, fixed): "Used as it is" gives an unreadable view for some values

- **Spec:** `spec.md:40-41`.
- **Code:** VS Code itself limits `editor.fontSize` to 6 to 100, takes 0 as the default, and reads the text `"18"` as 18 (VS Code build, offset 418614).
- **Input that goes wrong:** 0 gives invisible text and diagrams of width 0. -5 is no valid CSS. `"18"` shows 18 in the code editor and 14 in the formatted view, against the rule `View.TextSizeSource`.
- **Proposal:** treat a value as VS Code does: 6 to 100, 0 and anything that is no number is the default. Also give examples for steps outside the limits and with fractions: 45 up stays 45, 45 down gives 44, 39.5 up gives 40.

### F9 (low, fixed): The wheel step has no numbers

- **Spec:** "adds up small wheel movements (touchpad) until they make one step" (`spec.md:32`).
- **Gap:** how much is one step? The delta of one notch depends on the scroll setting of Windows and on the zoom of the window. With a fixed threshold of 100, one notch could give no step. This is known behaviour of Chromium, not measured here.
- **Proposal:** decide the threshold in the first task, where the wheel is tried anyway. Say that the sum starts again when the direction changes, when Ctrl is released, and after a short pause. Say also where the wheel counts (the text only, or the toolbar and bars too), and that on macOS the key is Ctrl or Cmd; `src/editor/linkMouse.js:11` tells the two apart.
- **Good sign for the open risk in `spec.md:39`:** the webview page of VS Code only passes the wheel on for scrolling and does not stop it (`webview/browser/pre/index.html:789-802`, 1193), and `out/main.js` does not contain Electron's `zoom-changed` event. The try-out stays necessary.

### F10 (low, fixed): Parts of the text that would not grow

- **Code** (`styles.css` is `src/editor/styles.css` in this file)**:** the message and the buttons below a diagram have a fixed `13px` (`styles.css:425-436`), and their `estimatedHeight` is a fixed 32 (`src/editor/diagrams.js:170-172`). The tick boxes of a task list have no size in `styles.css:132-135`, so the browser's fixed size counts.
- **Conflict:** `spec.md:12` says that buttons inside the text grow. It names code blocks and manual check steps, but not these.
- **Proposal:** both grow: `font-size: 1em` for the message, `1em` for width and height of the tick boxes. At 14 px this is close to today's size.

### F11 (low, fixed): Missing files, changed rules and examples

- **Files missing in §2:**
  - `test/browser/editorPage.ts`: it hands the settings to the page, see `toolbar` in lines 543-550.
  - `test/window/realVsCode.ts` and `test/window/observations.ts`: the slow tests of the two existing `graspmark.view.*` settings are there.
  - `docs/user-guide.md`: the settings table (lines 373-390), "the first ten below", and a description like lines 124-130.
  - `NOTES.md`: it describes the files of `src/`.
  - `src/activeView.ts`, if F2 is accepted.
- **Changed rule:** the scenario "The settings screen shows the settings of Graspmark only" lists all settings (`test/features/View.feature:1403-1419`). It turns red with the two new ones. §5 should list `View.SettingsButton` as changed.
- **Rule text:** `View.ToolbarWorks` says "Each button of the toolbar changes the Markdown" (`test/features/View.feature:973-978`). A comment there excludes the gear; `A-` and `A+` need the same.
- **Read-only view:** the formatting buttons are disabled there (`src/editor/toolbar.js:97-98`). `A-` and `A+` must not be, because of `spec.md:44`. §5 has no example for this.
- **No example in §5 for:** fast steps (F1), a failed write, the level that is written (F3), a second formatted view that follows, a diagram that reaches the width of the window.

## Proposed changes to `spec.md`

The rule texts are proposals. The user decides their wording.

§3, for F1, F2, F3, F5 and F6:

```diff
-- The host owns the number. The page never computes a size.
+- The host owns the size. Each document has its own, because `editor.fontSize` can differ by folder and language. The page never computes a size.
-- The page sets the size on the scrolled text only, so the toolbar and the bars keep theirs. Headings and code are sized relative to it already. It then asks CodeMirror to measure again and keeps the top line in place.
+- The page sets the size on the scrolled text only, as a CodeMirror theme in a compartment, so the toolbar and the bars keep theirs. Headings and code are sized relative to it already. A changed theme makes CodeMirror measure all lines again, also in a short document, and keep the top line in place.
-- A diagram is drawn with its natural size times `px / 14`, never wider than the window.
+- A diagram has the width `natural width / 14` in `em`, never wider than the window. Its estimated height follows the size too.
-- Writing goes to the level that now holds the value: workspace folder, workspace or user, also the `[markdown]` value if that one counts. With no value anywhere, it goes to the user settings.
+- Writing goes to the level whose value counts now, the first of: folder `[markdown]`, workspace `[markdown]`, user `[markdown]`, folder, workspace, user. With none of them, it goes to the user settings. If only an extension brings a `[markdown]` value, it goes to user `[markdown]`, because a plain value would not count.
-- Fast steps: the host keeps the wanted size, sends it to the pages at once, and writes the settings one after another, the last value wins.
+- Fast steps: a step starts from the wanted size. The pages get it at once. One write runs at a time; after it, only the newest wanted size is written. While a write runs or waits, changes of the settings send nothing. After the last write the host sends the stored size. "Reset" uses the same queue.
```

§4, for F7 and F8:

```diff
-- A value outside 8 to 40 that was written by hand is used as it is. A step never jumps: it only moves the size towards the limits or inside them.
-- A value that is not a number counts as 14.
-- A failed write shows an error message, as for the toolbar setting, and the pages go back to the stored size.
+- A value written by hand counts as VS Code takes it: from 6 to 100, and 0 or anything that is not a number is the default. A step never jumps: 45 up stays 45, 45 down gives 44, 39.5 up gives 40.
+- A failed write drops the waiting steps and shows one error message, also after many steps. The pages go back to the stored size. VS Code refuses a write when `settings.json` has an error or unsaved changes.
```

§2, for F4:

```diff
-- Change `src/markdownEditor.ts`, `src/messages.ts`, `src/extension.ts`, `package.json` (two settings, one command).
+- Change `src/markdownEditor.ts`, `src/messages.ts`, `src/extension.ts`, `src/activeView.ts`, `package.json` (two settings with the scope `application`, one command that is offered while a formatted view is active).
```

§5, for F4:

```diff
 Rule: View.TextSizeReset
-  "Reset text size" goes back to the default size. With the size of the code editor, it removes the user's editor font size setting.
+  "Reset text size" takes away the size that counts now. Then the next one counts: for example the user's after the one of the workspace, and the default size if there is no other.
```

§6, for F1:

```diff
-Host -> Settings : write (one after another)
+Host -> Settings : write (one at a time, only the newest)
 User -> Settings : edit by hand
 Settings -> Host : changed
-Host -> Page : textSize
+Host -> Page : textSize (only if no write runs or waits)
```

## Checked and fine

- An extension may write `editor.fontSize` at the user, workspace and folder level and as a `[markdown]` value.
- Headings, code, tables, list indents and the buttons of code blocks and steps are sized in `em` or inherit (`styles.css:98-116`, 339-361, 389-401; `src/editor/preview.js:36`, 265).
- The toolbar, the floating buttons and the bar are outside the text and have a fixed `13px` (`styles.css:489-499`, 617-637).
- The size can change while another tab covers the view: CodeMirror measures again when the view comes back (CodeMirror 6577-6583).
- The page "Work" uses the same view, so it gets the size too. It is read-only, see F11.
- A simpler source was considered: VS Code gives the page `--vscode-editor-font-size` (VS Code build, offset 12463511). It is one value for the whole page theme and does not help with the source `graspmark`, so the message is the better choice.

## Not checked

- Nothing was run: no tests, no window of VS Code, no measurement of the wheel. F5 and F6 come from reading the code.
- The exact moment at which VS Code reports a change, compared with the end of `update()`. F1 holds in both orders.
- macOS, Linux, remote windows and VS Code profiles.
- How the browser draws `em` sized tick boxes (F10).
