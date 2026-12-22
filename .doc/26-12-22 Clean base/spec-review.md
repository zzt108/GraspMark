# Spec review: Clean base (Milestone 0b)

Reviewed on 2026-12-22 by a new sub-agent (Sonnet) without the conversation. Its findings were then checked against the code and, where noted, in the test copy of VS Code.

## 1. Summary and verdict

**Needed changes** before Phase 2; the user accepted F1 to F10 on 2026-12-22 and they are in `spec.md`. The design holds: one queue per document and numbered edits. Four major gaps remain: a reloaded page, the way out after a refused edit, the order of the builds, and test code missing from section 2. No finding needs a changed rule. One finding was dropped because a trial contradicted it.

## 2. Findings

### F1 (major): the edit number breaks the round trip checks, and the harness cannot carry it

- Evidence: `test/features/steps/RoundTrip.steps.ts:51-54` compares the whole posted message; `PostedMessage` and `receive` in `test/browser/editorPage.ts` know only the text; the stand-in's saved state cannot be set, but File.NewerTextKept needs it.
- Change: name these in section 2.

### F2 (major): after a reload of the page, old text can come back

- Evidence: "Developer: Reload Webviews" loads a new page into the open view (seen in the test copy). The new page would count from 0 while the host still holds a higher number, so an old text would pass as new.
- Change: the page takes over the number that comes with its first text. The host answers `initialized` only when the queue is empty, so an edit of the old page cannot be missed. The page is read-only until then.

### F3 (major): after a refused edit the view stays cut off, and its example can pass with the defect

- Evidence: the number of the view stays lower, so it ignores every later text until an edit succeeds. The refused edit leaves the document unchanged, so a save may send nothing and the example proves nothing.
- Change: the message tells the user to copy the text and to open the view again; typing on also tries again with the whole text. Recorded as an accepted limit. The example checks the view with a text that carries the lower number.

### F4 (major): two builds write into `dist/`

- Evidence: `test/support/runProbe.ts` makes a development build; the package makes a production build in the same folder.
- Change: one production build per run, by the package. The probe uses the same files.

### F5 (minor): two views of one document can lose an edit

- Evidence: the text of view B does not contain unsaved edits of view A, so the queue may replace them. Same result as today.
- Change: say so in sections 3 and 4. The wording of File.EditReachesFile stays: it says what is wanted, and Milestone 1 closes this gap. (The reviewer proposed limiting the rule to one view.)

### F6 (minor): two cases of the queue are not defined

- Change: a text equal to the document counts as written. A refusal is reported only if no newer text waits; otherwise the newer text is tried first.

### F7 (minor): claims about a closed document have no basis

- Change: say that an edit waiting while the document is closed is still written, that VS Code may then show the document as changed again, and that this is not tested.

### F8 (minor): some examples need more detail to be testable

- "Typing, then Ctrl+S at once" runs in the window half and checks the letters in the view, and that the file holds all of them after a second save.
- Scrolling needs a plain-text editor beside the view, a long document and a new action in the probe.
- Requests are counted where the harness receives them. The sabotage check proves that a missing `img-src` limit is noticed.
- View.Opens in the window half also checks the toolbar and its styles, because only there the real policy source is used.

### F9 (minor): the package

- The comparison of the file list has to allow for the folder and the renamed files that `vsce` makes.
- `repository` still points to Adam Rose's repository. Remove it until Graspmark has its own and tell `vsce` that this is intended.

### F10 (minor): what `lint` covers

- Evidence: the script covers only `.ts` files. With the page's script and the tests there are 9 errors: 6 in `src`, 3 empty functions in `test`.
- Change: `lint` covers `src` with the page's script, and `test`.

### Dropped: the first letter in an empty document is lost

Typed into an empty document in the test copy, the first letter reached the file in 2 of 2 trials.

### Seen on the way, not part of this feature

In one of these 2 trials the cursor jumped to the start after the first save: `b`, save, `c` gave `cb`. Cause not known; proposed for the backlog, Milestone 1.

## 3. Proposed spec changes

```diff
 ## 2. Affected Files
+| `test/features/steps/RoundTrip.steps.ts` | Posted messages carry a number |
-| `test/support/runProbe.ts`, `test/probe/*`, `test/browser/editorPage.ts` | New IDs, new observations, the page's policy source, attempted requests |
+| `test/support/runProbe.ts`, `test/probe/*`, `test/browser/editorPage.ts`, `test/vitest.config.ts` | New IDs, new observations, the page's policy source, attempted requests, edit numbers, a saved state set by the test, one production build |

 ### Edits reach the document one after the other
-every text is the whole document, so a newer one contains the older one.
+every text is the whole document. Within one view a newer text contains the older one.
+- A text equal to the document counts as written.
+- A refusal is reported only if no newer text waits.

 ### The view never gets older text than it sent
+- The page takes over the number that comes with its first text. The host answers `initialized` only when the queue is empty.

 ### Package
+`repository` is removed until the project has its own.

 ## 4. Edge Cases & Risks
-| The document is closed while an edit waits | The change is refused or reopens nothing; no message after the view has been closed. … |
+| The document is closed while an edit waits | The edit is still written. VS Code may show the document as changed again. Not tested |
+| After a refused edit the view ignores texts from the document | Accepted. Typing on tries again; the message says to copy the text and open the view again |
```

The test details of F8 to F10 go into section 5 in the same way.
