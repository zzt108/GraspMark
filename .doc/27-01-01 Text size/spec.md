# Text size of the formatted view

## 1. Context & Goal

The formatted view has no text size of its own. It inherits the font size of the webview (13 px, the size of the VS Code workbench) and only the zoom of the whole window changes it. The user wants to change the text size with Ctrl+mouse wheel and toolbar buttons.

Agreed (user, 2027-01-01):

- Setting `graspmark.view.fontSizeSource`: `editor` (default) follows `editor.fontSize`; `graspmark` uses `graspmark.view.fontSize`.
- Pixels, steps of 1 px, limits 8 and 40 px. `graspmark.view.fontSize` defaults to 14.
- Controls: Ctrl+wheel, the toolbar buttons `A-` and `A+`, and the command "Graspmark: Reset text size".
- Buttons inside the text (code blocks, manual check steps), the message and buttons below a diagram, and the tick boxes of task lists grow with it; the toolbar and the bars do not.
- Diagrams grow and shrink with the text. At 14 px they have today's size. Images keep their size.
- With the source `editor`, a change writes `editor.fontSize`, so the code editors change too. "Reset" takes away the size that counts now, so the next one counts. With the source `graspmark`, "Reset" goes back to 14. The default of `editor.fontSize` is 12 on macOS, 14 elsewhere.

Out of scope: pinch gestures as a feature of their own, a size per view or per file, the size of images, the size of the toolbar and the bars.

## 2. Affected Files

- Create `src/textSize.ts` (host: effective size, step, reset, write, change events).
- Create `src/editor/textSize.js` (page: wheel, CSS size).
- Change `src/markdownEditor.ts`, `src/messages.ts`, `src/extension.ts`, `src/activeView.ts`, `package.json` (two settings with the scope `application`, one command that is offered while a formatted view is active).
- Change `src/editor/editor.js`, `src/editor/toolbar.js`, `src/editor/diagrams.js`, `src/editor/styles.css`.
- Tests: `test/features/View.feature`, `test/features/Diagram.feature`, their steps, `test/browser/editorPage.ts`, `test/window/realVsCode.ts`, `test/window/observations.ts`, `test/support/fakeSizes.ts`, `src/vsCodeTextSize.ts` (the adapter for VS Code), `.doc/rules-overview.md` (generated).
- Docs: `docs/user-guide.md` (settings), `NOTES.md` (files of `src/`).

## 3. Architecture & Data Flow

- The host owns the size. Each document has its own, because `editor.fontSize` can differ by folder and language. The page never computes a size. "Reset" works on the document of the active formatted view.
- Host to page: `{ type: 'textSize'; px: number }`, before the first text and at each change of `editor.fontSize`, `graspmark.view.fontSize` or the source.
- Page to host: `{ type: 'stepTextSize'; step: 1 | -1 }`, from the wheel and from the buttons.
- The page sets the size on the scrolled text only, so the toolbar and the bars keep theirs. Headings and code are sized relative to it already. It sets it as a CodeMirror theme in a compartment: a changed theme makes CodeMirror measure all lines again, also in a short document, and keep the top line in place.
- The page takes Ctrl+wheel with a non-passive listener and stops the default. It adds up small wheel movements (touchpad) until they make one step; the sum starts again when the direction changes, when the key is released and after a short pause. The wheel counts over the text. The key is Ctrl, on macOS Ctrl or Cmd. The first task measures the amount of one step.
- A diagram has its natural width times `size / 14`, through the CSS variable `--graspmark-scale` of the text, never wider than the window. Its estimated height follows the size too. A page without a size counts as 14 px.
- Writing goes to the level whose value counts now, the first of: folder `[markdown]`, workspace `[markdown]`, user `[markdown]`, folder, workspace, user. With none of them, it goes to the user settings. If only an extension brings a `[markdown]` value, it goes to user `[markdown]`, because a plain value would not count.
- Fast steps: a step starts from the wanted size. The pages get it at once. One write runs at a time; after it, only the newest wanted size is written. While a write runs or waits, changes of the settings send nothing. After the last write the host sends the stored size. "Reset" uses the same queue.

## 4. Edge Cases & Risks

- Not yet tried: whether VS Code hands Ctrl+wheel to the page. This is the first task of the implementation. If it does not, stop and ask.
- A value written by hand counts as VS Code takes it: from 6 to 100, and 0 or anything that is not a number is the default. A step never jumps: 45 up stays 45, 45 down gives 44, 39.5 up gives 40.
- A failed write drops the waiting steps and shows one error message, also after many steps. The pages go back to the stored size. VS Code refuses a write when `settings.json` has an error or unsaved changes.
- "Reset" removes only the level whose value counts. A value of the next level then counts.
- A read-only view can change the size too.
- Listeners end with their page.
- Only settings are written, never a document.

## 5. Verification Strategy — Rules & Examples

| Rule ID | State | Examples (input → expected) | Open | Feature file |
|---|---|---|---|---|
| `View.TextSizeSource` | New | source `editor`, `editor.fontSize` 18 → 18 px; source `graspmark`, own 12 → 12 px | none | `View.feature` |
| `View.TextSizeStep` | New | 14, wheel up → 15; 14, `A-` → 13; 40, up → 40; 8, down → 8; 45 up → 45; 45 down → 44; 39.5 up → 40; many wheel steps → the size never jumps back; refused write → one message | none | `View.feature` |
| `View.TextSizeReset` | New | source `editor`, only user 18 → 14 px; workspace 20 and user 18 → 18 px; source `graspmark`, 20 → 14 px | none | `View.feature` |
| `View.SettingsButton` | Changed | the settings screen lists the two new settings | none | `View.feature` |
| `Diagram.FollowsTextSize` | New | 14 px → 100%; 21 px → 150% | none | `Diagram.feature` |

```gherkin
Rule: View.TextSizeSource
  The text of the formatted view has the size of the code editor. The user can choose that the formatted view has a size of its own.

Rule: View.TextSizeStep
  Ctrl with the mouse wheel, and the buttons "A-" and "A+", make the text 1 pixel smaller or larger, between 8 and 40 pixels. All formatted views follow. With the size of the code editor, the code editors change too.

Rule: View.TextSizeReset
  "Reset text size" takes away the size that counts now. Then the next one counts: for example the user's after the one of the workspace, and the default size if there is no other.

Rule: Diagram.FollowsTextSize
  A diagram grows and shrinks with the text, and is never wider than the window.
```

Manual check (guided, in the installed `.vsix` of the test copy): Ctrl+wheel and the buttons change the text and the diagrams; a code editor beside it follows; Reset; after a restart the size is the same; with the own source the code editor does not change.

## 6. Diagrams

```plantuml
@startuml
actor User
participant "Page" as Page
participant "Host" as Host
database "VS Code settings" as Settings
User -> Page : Ctrl+wheel, A-, A+
Page -> Host : stepTextSize
Host -> Page : textSize (all views)
Host -> Settings : write (one at a time, only the newest)
User -> Settings : edit by hand
Settings -> Host : changed
Host -> Page : textSize (only if no write runs or waits)
@enduml
```
