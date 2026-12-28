# Specification: a reliable test of automatic saving

Status: approved by the user on 2026-12-28, with the lint rule and without Example Mapping. Changed after the spec review (`spec-review.md`) and a second measurement; the user approved the changes on the same day. Issue: `001 automatic saving.md`, facts: `facts.md`.

## 1. Context & Goal

The slow example "automatic saving" of `File.SaveKeepsNewerText` turns red about once in 27 runs. Both causes are in the test:

1. It switches automatic saving on just after VS Code has started, and VS Code sometimes misses that. Nothing is saved then.
2. Automatic saving waits only 1 second. On a busy computer the save can come before the other program writes. The other program then writes over the saved letter.

Graspmark is not at fault, and its code does not change.

The goal: the example runs in a VS Code in which automatic saving is on from the start and waits long enough, and no later test can bring the first cause back unnoticed.

Not part of this: a change of `src/`, of the rule or of an expected value.

## 2. Affected Files

- `test/window/realVsCode.ts`: a window of its own for the automatic case; `joinUnsaved` no longer writes the settings file.
- `test/window/observations.ts`, `test/features/steps/File.steps.ts`: the file directly before the other program writes, and the messages after "Save" at closing the tab (added after the reviews).
- `package.json`: the lint reports exceptions that are not needed (added after the reviews).
- `.eslintrc.js`: a rule against writing the settings file of a running VS Code.
- `.doc/plans-issues.md`: the entry of the bug goes, and the order of the next work moves up. The corrections of the backlog review of 2026-12-28 go into the same branch.
- `.version/pr-<N>`: the marker of the PR.

## 3. Architecture & Data Flow

Each entry of `WINDOWS` is a VS Code of its own. An entry can have `settings`, which `useWindow` writes before the start. The windows for groups, links and scripts already use this.

- The automatic case leaves the two halves of `JOIN_CASES` and gets an entry of its own, with `files.autoSave` set to `afterDelay` and `files.autoSaveDelay` set to 3000. The other cases keep automatic saving off, because they press Ctrl+S or answer the question at closing.
- `joinUnsaved` loses the two writes of the settings file and the wait of 2 seconds. What it types and writes stays the same. It now also reads the file directly before the other program writes. If the letter is saved by then, the example says that the save came too early.
- `File.steps.ts` finds a case by how it was saved, in the observations of all windows. This does not change.

**The lint rule** (`no-restricted-syntax`, only for `test/window/`) refuses `writeFileSync` of `settingsFile` or `window.settingsFile`, and names `WindowPlan.settings` as the way to go. `hideToolbar` gets two exceptions with their reasons: it needs a broken file while VS Code runs, and it puts the old file back. The lint also reports an exception that is not needed, so these two show that the rule still works.

## 4. Edge Cases & Risks

- **One more VS Code** runs side by side with the others. It costs memory and can slow the others down a little. The time of the slow run is compared before and after.
- **Automatic saving is on while the file opens.** Nothing is unsaved then, so nothing is saved. The second measurement ran in this way 400 times, and no try stayed unsaved.
- **The automatic save comes before the other program writes.** Then the example turns red without a fault in Graspmark. The longest time seen without an extra wait was 1087 ms, so 3 seconds leave room. The time is not a guarantee.
- **The save comes too late for the test.** The step waits up to 4 seconds for the saved mark, and 1.5 seconds more before it reads the file. All 200 tries with 3 seconds were saved in time.
- **The lint rule knows the names `writeFileSync` and `settingsFile` only.** Another name for the same file gets past it.
- **A real fault in Graspmark with the same look** would now stand out, because the two other causes are gone.

## 5. Verification Strategy — Rules & Examples

No rule is new or changed, so there is no Example Mapping. The expected value of the example stays.

| Check | Expected |
| --- | --- |
| 200 tries with the new settings, before the change (done, `facts.md`) | every file holds the text of both. With the first cause about 4 would not |
| `npm run test:all` (2 to 3 minutes) | green, the example "automatic saving" included |
| `npm run lint` with a `writeFileSync(settingsFile, ...)` put back for a trial | an error that names `WindowPlan.settings` |
| `npm test`, `npm run lint`, type check of the tests | green |

- **Bug class:** settings of VS Code that are changed while it starts. The lint rule refuses them. For the delay no check can be written: whether 3 seconds are enough depends on the computer.
- **Manual check:** none. Nothing changes for the user of Graspmark.

## 6. Diagrams

```plantuml
@startuml
participant Test
participant "VS Code" as Code
participant "The file" as File

== Today ==
Test -> Code : start
Test -> Code : switch automatic saving on
note right of Code : sometimes missed
Test -> Code : type a letter
Test -> File : another program writes
note right of Code : no automatic save is planned,\nor it came before the other program:\nthe example turns red

== After the change ==
Test -> Code : start, automatic saving is on\nand waits 3 seconds
Test -> Code : type a letter
Test -> File : another program writes
Code -> File : saves the text of both
@enduml
```
