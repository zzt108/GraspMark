# DRY and SOLID analysis: screen space

Phase 6, done on 2026-12-27 by a fresh subagent that did not write the code. DRY means "Don't Repeat Yourself". SOLID is the short name of five design principles; this file names in full the ones it uses. Each finding was weighed against YAGNI ("You Aren't Gonna Need It"): an abstraction with only one user is no finding.

Compared: `git diff origin/main` with the uncommitted fixes in the working tree. Line numbers are those of the working tree on that day. Nothing was run. All findings come from reading.

## 1. Summary and verdict

**Verdict: the structure is good.** The new parts have clear borders: `corner.js` floats the buttons, `toolbarSetting.ts` owns the setting, and `saveState.ts` knows no VS Code. There is no finding of high severity.

| No. | Finding | Principle | Severity | Recommendation |
| --- | --- | --- | --- | --- |
| 1 | The style of the icon buttons says "every button except Send", and this has changed the menu of headings | Open/Closed Principle, DRY | medium | do now |
| 2 | Two places must remember the same pair of protections for a change of the layout | DRY | low | do now |
| 3 | The rule "everything is saved" is written twice | DRY | low | do with the next change of `sendBar.js` |
| 4 | `SendBar` decides and also draws | Single Responsibility Principle | low | backlog, look again in Milestone 1d |

## 2. Findings

### 1. The style of the icon buttons names its exception five times (medium)

**Status: fixed** (re-review, 2026-12-27). The class is `graspmark-button`.

- **Where:** `src/editor/styles.css:210`, `:211`, `:223`, `:279` and `:286`.
- **Principle:** Open/Closed Principle: a new kind of button should not force a change of the old rules. Also DRY: the same exception stands in five selectors.
- **Evidence:** each selector says `button:not(.graspmark-send-button)`. The next button with another look needs its own exception in all five places.
- **It has already done harm:** `:not(.graspmark-send-button)` makes a selector stronger, because the class inside `:not()` counts.
  - On `origin/main`, `.graspmark-toolbar button` and `.graspmark-menu button` were equally strong. The second one stands later, so the entries of the menu "Heading" had `padding: 4px 12px`.
  - Now the first one is stronger (two classes and one element against one class and one element). The menu is inside the toolbar (`src/editor/toolbar.js:100`), so its entries get `padding: 4px`. The rule in `styles.css:259` has no effect any more.
  - The user sees menu entries with 8 px less room on the left and on the right. No test looks at this, and the QA review does not name it.
- **Proposed refactoring:** `button()` in `toolbar.js` gives each of its buttons a class, for example `graspmark-plain-button`. The rules use this class and need no exception:
  - `.graspmark-plain-button` for the common look. It is weaker than `.graspmark-menu button`, so the menu gets its room back.
  - `.graspmark-toolbar .graspmark-plain-button:hover` for the toolbar.
  - `.graspmark-corner .graspmark-plain-button` and its `:hover` for the floating button.
  - `toolbar.js:105` must then use `classList.add`, because `className =` would remove the new class.
- **Cost:** about 8 lines in two files, and one example that measures the room of a menu entry.
- **Benefit:** the menu looks as before, and the five exceptions are gone.
- **Risk to behaviour:** low. Only the look can change. Look at the toolbar, the menu and the floating button once, in a light and a dark theme.
- **Smallest fix without the refactoring:** write `.graspmark-toolbar .graspmark-menu button` in line 259. It repairs the menu but keeps the five exceptions.
- **Recommendation: do now,** because this feature brought the change of the menu.

### 2. Each change of the layout must remember two protections (low)

**Status: fixed** (re-review, 2026-12-27).

- **Where:** `src/editor/editor.js:99-100` (the bar) and `:188-189` (the toolbar).
- **Principle:** DRY. The repeated knowledge is: "a change that moves the parts of the page must keep the focus and keep the cursor in view".
- **Evidence:** both places write `keepFocus(view, () => keepInView(view, ...))`. The two functions have no other caller. Finding 1 of the QA review was this mistake: the second place had only `keepFocus`, and "Show toolbar" cut off the line of the cursor.
- **Proposed refactoring:** one function that both places call:

  ```js
  /** Runs a change of the parts around the text. The focus and what was in view stay. */
  const changeLayout = (view, change) => keepFocus(view, () => keepInView(view, change));
  ```

- **Cost:** 2 new lines and 2 changed calls.
- **Benefit:** the next part around the text cannot forget one of the two.
- **Risk to behaviour:** none expected. The order of the calls stays the same, and the examples of `Send.BarShown` and `View.ToolbarHidden` cover both places.
- **Recommendation: do now.** The lines are being changed for the QA finding anyway.

### 3. The rule "everything is saved" is written twice (low)

**Status: fixed** (re-review, 2026-12-27). The getter is `allSaved`.

- **Where:** `src/editor/sendBar.js:161` and `:246`.
- **Principle:** DRY.
- **Evidence:** both lines contain `this.saved && !this.host.isWaiting()`. It means: the file has the whole text of the document, and no edit is on its way. If only one of them changes, the bar can show the file as sent while the next letter does not count as "changed after sending".
- **Proposed refactoring:** a getter `isAllSaved`, beside `hasNewerText`, used in both lines.
- **Cost:** 3 new lines and 2 changed ones.
- **Benefit:** small. The rule has a name and one place.
- **Risk to behaviour:** none expected. The getter reads the same values at the same moment.
- **Recommendation:** do it with the next change of `sendBar.js`. It is not worth a round of its own.

### 4. `SendBar` decides and also draws (low)

- **Where:** `src/editor/sendBar.js:30-316`.
- **Principle:** Single Responsibility Principle: a class should have one reason to change.
- **Evidence:** the class holds the states and the points in time, and it also builds the bar, two buttons and the status element. `sendOrder.test.ts` wants only the decisions, but its pages must also have stand-ins for the buttons.
- **Proposed refactoring:** a class for the decisions (`phase`, `follow`, `state` and the events) that knows no page, and a small one that draws the result.
- **Cost:** medium. About 300 lines move, and `sendOrder.test.ts` and `editor.js` change with them.
- **Benefit:** small today. There is one user of the decisions and one way to draw them. The drawing is already in one place (`show`), and the random test covers the decisions.
- **Risk to behaviour:** medium. The order of `follow`, `setTimer`, `state` and the drawing matters.
- **Recommendation: backlog, not now.** Milestone 1d will change what happens with newer text. Look at it again then, and split only if the class grows.

## 3. Looked at, no finding

- **Two functions make a button that leaves the focus in the text** (`toolbar.js:56`, `sendBar.js:97`). They share four lines. The first one gives a fixed name for the tooltip and the screen reader, the second one has a text that changes. A common function would save almost nothing.
- **`corner.js` takes `button` and `icon` from `toolbar.js`.** A file of their own would be tidier, but there are only these two users.
- **`OLD_NAME_MS` and `UNDO_PAUSE_MS`** are both 500 (`sendBar.js:11` and `:13`). They protect against two different mistakes and may change apart.
- **`SavedDocument` and `HostDocument`** name three of the same functions (`saveState.ts:8`, `openDocument.ts:8`). Each class asks only for what it needs, as the Interface Segregation Principle wants.
- **`SaveState`** both compares the file and remembers the last loaded text. The second part serves only the first, so a class of its own would have one user.
- **`check()` in `saveState.ts` asks for the same conditions twice** (lines 93-95 and 104). This is needed: they can change while the file is read.
- **The name of the setting** stands in `package.json` and in `toolbarSetting.ts`. VS Code needs the first one. In the code it stands only once.
- **The texts of the bar** also stand in the steps of the tests and in the user guide. A test must not take its expected text from the code.
- **The list of `if` lines for messages** in `markdownEditor.ts:172-189` got one more line. A table of handlers would not make it easier to read.
- **The known backlog entry** "Three files of the page and the watching of images are not in the best place" is still true. This feature does not make it worse.

## 4. Not checked

- Nothing was run: no build, no test, no VS Code. The effect in finding 1 follows from the rules of CSS (Cascading Style Sheets) for the strength of selectors. It was not measured in a page.
- The test support code was only searched for repeated knowledge, not read as a whole.
- Whether the finished fixes of the QA findings are correct. That belongs to the re-review.

## Re-review

Done on 2026-12-27, on the uncommitted diff only. **Verdict: findings 1, 2 and 3 are fixed. No new finding.**

- **Finding 1:** a script built the editor from `HEAD` and from the working tree, loaded each page into Chromium and compared all computed styles of all buttons. It covered light and dark colour scheme, with and without theme variables, the normal, hover and hover with focus states, the toolbar, the open menu, the corner and the button "Save" of the bar. The only differences: the menu entries have 12 px side padding instead of 4 px, and the width and origin values that follow from it.
- **The new example** `View.ToolbarWorks`, "The names in the heading menu do not touch its edge", measures both sides of all 7 entries. It fails when another rule overrules their side padding. It does not look at other properties; the menu rule sets no other.
- **Findings 2 and 3:** `changeLayout` and `allSaved` run the same calls in the same order as before.
- **Not checked:** VS Code, forced colours, the pressed state (`:active`, no rule uses it). `npm test` did not run again.
