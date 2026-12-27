# DRY and SOLID analysis: joining unsaved changes with the file on disk

Analysed on 2026-12-27: the production code in the working tree of `milestone-1d` against `origin/main`, and the code that it calls. The reviewer did not write the code. This was reading only: no build, no test, no trial of a proposal.

DRY means "Don't Repeat Yourself": each piece of knowledge has one place. SOLID is a group of five design principles. The ones used here are the Single Responsibility Principle (SRP: one reason to change for each part) and the Interface Segregation Principle (ISP: a part sees only what it needs). Each finding is weighed against YAGNI ("You Aren't Gonna Need It"): no abstraction without a present need.

## Summary and verdict

**Good structure, no change is required before the merge.** The split of `spec.md` §3 is real: the text rules, the disk, the order of the steps and the report to the bar are in separate files, and only `markdownEditor.ts` and `extension.ts` know VS Code. No high finding.

The weak place is `FileSync`. It holds the order of the steps and also two other concerns: when a save runs, and which texts could get lost.

| No. | Severity | Finding | Recommendation |
| --- | --- | --- | --- |
| 1 | Medium | Three answers to "does a save run?", and two constants with one name | Rename and correct the comments now. Keep the three |
| 2 | Medium | `FileSync` also keeps the lost texts | Move them out, as a separate step |
| 3 | Low | The fallback for very different texts exists twice | Do it now, it is small |
| 4 | Low | `FileJoin.compare` also changes the state | Say so in its comment now |
| 5 | Low | `markdownEditor.ts` also holds the access to the file | Move it together with the watching of images, already in the backlog |

`SendBar` grew a little, but a split is not worth it now. See the section below.

## Findings

### 1. [Medium] Three answers to "does a save run?", and two constants with one name

**State (second re-review, 2026-12-27):** fixed. The constants have different names, and the comments name the other places. As proposed, the three states stay.

**Principle:** DRY, for knowledge and not for lines.

**Where and evidence:** VS Code does not tell when it refuses a save. The code keeps its guess in three places:

| Place | Ends when | Used for |
| --- | --- | --- |
| `saveBegan`, `isSaving` (`src/fileJoin.ts:44`, `:77`) | saved, or 10 seconds (`isSaving` only) | which texts can be our own save, and what an undo means |
| `writing` (`src/fileSync.ts:49`) | saved, refused, next save, or 2 seconds | readings wait |
| `canWrite` (`src/fileSync.ts:51`) | saved, or the next save begins | which lost texts are kept |

- `SAVE_LIMIT_MS` is 10000 in `src/fileJoin.ts:30` and 900 in `src/fileSync.ts:15`. The two mean different things.
- The comment at `src/fileJoin.ts:29` says that a longer save "counts as refused". For `FileSync` a save counts as refused after 2 seconds (`REFUSED_AFTER_MS`, `src/fileSync.ts:18`).
- `FileSync.saveRefused` (`src/fileSync.ts:109`) ends `writing`, but does not tell `FileJoin`. So after a refusal the two disagree for up to 10 seconds. Findings 2 and 12 of `review.md` both happen in this time.

**The three are not simple copies.** A save that counts as refused can still be a slow one, and then its text must count as our own. One common flag would break this.

**Proposal:**

- Now: rename the constants, for example `OWN_SAVE_MS` in `fileJoin.ts` and `HANDLER_LIMIT_MS` in `fileSync.ts`. Correct the comment, and name the other two places in it.
- Not now: one class for the state of a save, with the questions "can it still write?" and "do we still wait?". Do it if another fault of this kind appears.

**Cost:** a few lines without a change of behaviour. **Benefit:** the next reader does not take 900 for 10000, and sees that the difference is meant.

### 2. [Medium] `FileSync` also keeps the lost texts

**State (second re-review, 2026-12-27):** fixed. `src/lostTexts.ts` holds the rule, without a change of behaviour. Three of its calls have no test, see finding 19 of `review.md`.

**Principle:** SRP.

**Where and evidence:** `src/fileSync.ts` has 367 lines, and the class has 19 fields. Four of them serve only the texts that VS Code can save over: `lost` (`:42`), `savedOver` (`:44`), `canWrite` (`:51`) and `readings` (`:55`). Their rules are spread:

- `fileSaved` (`:98-100`), `writingStarts` (`:130`) and `prepare` (`:218`) change them.
- `remember` (`:313-319`) and `lastLost` (`:309`) decide what is kept.
- `bringIn` (`:301-303`) decides what is dropped.
- `bringLostBack` (`:328-343`) brings them back.
- `remember` and `withLost` in `src/fileJoin.ts:204-214` do the text part.

Because of this, `bringIn` (`:257-307`) does eight things: it waits, reads, knows our own save, finds unreadable text, edits, cleans the lost texts, notes the time and reports. To understand the rule for lost texts, the reader needs six places.

**Proposal:** a class `LostTexts` in a file of its own, without VS Code, disk or timers. `FileSync` tells it "read", "in the document", "a save can write", "saved", and asks it for the next text to bring back. `FileJoin` keeps the text part.

```plantuml
@startuml
title Who keeps the lost texts
left to right direction
package "Today" {
  rectangle "FileSync\norder of the steps\n+ state of a save\n+ lost texts" as A
  rectangle "FileJoin" as B
  rectangle "FileOnDisk" as C
  A --> B
  A --> C
}
package "Proposal" {
  rectangle "FileSync\norder of the steps\n+ state of a save" as D
  rectangle "LostTexts\nwhat VS Code can save over" as E
  rectangle "FileJoin" as F
  rectangle "FileOnDisk" as G
  D --> E
  D --> F
  D --> G
}
@enduml
```

**Weighed against YAGNI:** the new class has one user. The reason is not reuse, but that a rule which protects against loss of text stands in one place and can be tested without a disk and a clock.

**Cost:** medium. About 50 lines move, and the order of the calls must stay exactly the same. The random orders and `fileSync.test.ts` guard it. The code was reviewed twice as it is, so a move needs a new look. **Benefit:** `FileSync` gets smaller, and the rule gets direct tests.

**Recommendation:** a commit of its own after the behaviour is settled, or the next time when this rule changes. It does not have to hold up the PR.

### 3. [Low] The fallback for very different texts exists twice

**State (second re-review, 2026-12-27):** fixed. One `betweenEqualEnds` in `src/textChange.ts`, without a change of behaviour.

**Principle:** DRY.

**Where and evidence:** if two texts differ in more than 2000 lines, `differingRuns` gives up. Both callers that join lines then search for the equal lines at both ends: `betweenEqualEnds` (`src/outsideChange.ts:51-58`) and the end of `commonLines` (`src/fileJoin.ts:251-257`). The two loops are the same, except that the first ignores spaces at the end of a line.

**Proposal:** move `betweenEqualEnds` to `src/textChange.ts`, next to `differingRuns`, with the comparison of two lines as a parameter. `commonLines` then has one way: `differingRuns(before, after) ?? [betweenEqualEnds(...)]`, and its own loops go away. Leave `smallestChange` alone: it compares letters and must not cut a character.

**Cost:** small, two files and no change of behaviour. The new parameter must keep the exact comparison in `commonLines`. **Benefit:** about 7 lines less, and one place for a rule that is hard to test, because it needs very large texts.

### 4. [Low] `FileJoin.compare` also changes the state

**State (second re-review, 2026-12-27):** fixed. The comment says that the method also changes the common text.

**Principle:** SRP, here for a method: a question should not change anything.

**Where and evidence:** `compare` (`src/fileJoin.ts:167-193`) sounds like a question. It also sets the common text (`:175`, `:187`), forgets our own texts (`:171`), sets `joined` (`:174`, `:188`) and remembers the expected edit (`:191`). `isKnown` and `isFromOutside` (`:144-161`) next to it are real questions. A second call with the same text can give another answer.

**Proposal:** say in the comment that the method takes the text of the file over, or name it for this, for example `takeIn`. Do not split it into a question and a change: both need the same state at the same moment, and `FileSync` calls it only inside the queue.

**Cost:** one comment, or one name with its tests. **Benefit:** nobody calls it "only to look".

### 5. [Low] `markdownEditor.ts` also holds the access to the file

**State (second re-review, 2026-12-27):** fixed. `src/vsCodeDisk.ts` and `src/documentImages.ts` hold the moved lines unchanged.

**Principle:** SRP.

**Where and evidence:** the file grew from 262 to 312 lines. The class connects VS Code with `OpenDocument`. In front of it stand three other things: watching images (`src/markdownEditor.ts:25-81`), keeping a tab open (`:86-98`), and, new, reading, encoding and dating the file with its watcher (`:100-148`). The new part shares only `withLineEndings` with the class.

**Proposal:** move `:100-148` to a file of its own, for example `src/vsCodeDisk.ts`. The backlog already plans to move the watching of images "when the folders that are not watched are taken up". Do both then.

**Cost:** small, only moving. **Benefit:** the provider is readable at a glance again. There is no second user, so there is no hurry.

## `SendBar`: did it grow, and is the split worth it now?

**It grew a little:** from 321 to 353 lines (52 added, 20 removed), and from 22 to 24 fields: `isLoaded` and `wasSaved`. The growth is on the side that decides: the button "Merge", the two texts about the file, and the box that is emptied when unread text arrives (`src/editor/sendBar.js:200-224`). The drawing did not grow. It is about 50 lines: the elements in the constructor (`:77-104`), `newButton` (`:106`), and the end of `show` (`:341-352`).

**The split is not worth it now:**

- The part that would move out is small and did not change. The part that is hard to understand would stay as it is.
- The two are tied together: `follow` (`:286-304`) decides by the text that is shown, for example `text === NOT_SAVED`, and `show` measures when the button got its new name. A split must first replace this by a state of its own.
- The benefit would be a test without a stand-in for the page. `sendOrder.test.ts` has a small one already (`:469-470`).

**When to split:** if a second place draws the state of the sending, or if the texts of the bar are translated. Then the comparison with shown texts has to go anyway.

**One small thing, optional:** `show` lists the buttons that are not "Send" (`:340`). "Merge" had to be added there by hand. `before.button && before.button !== 'Send'` says the same and needs no change for the next button.

## Looked at and good enough

- **`FileOnDisk`:** one concern, small, and it does not know the join. `FileSync` calls `asSaved` and `isWritable` directly on `Disk` (`src/fileSync.ts:206`, `:323`, `:348`). Methods that only pass the call on would add nothing.
- **Interfaces (ISP):** `JoinedDocument`, `SyncedDocument`, `SavedDocument` and `SentFile` each hold only what their user needs. Some lines repeat, and this is the price of parts that do not know each other.
- **`SaveState`** lost its knowledge of the common text and got much simpler. It passes the problem of the file on without using it (`src/saveState.ts:46-49`). The bar needs one state with one order of importance, so this is fine.
- **The done box** has one place for its rules, `src/doneBox.ts`. The host and the page both empty the box for unread text (`joinWithFile` and `changedOutside`). This is no copy: the page handles the tick that the host does not know yet.
- **Loops that try again** (`fileChanged`, `merge`, `hasNewText`, `joinForSave`): they look alike, but each ends in another way. A common helper would need more options than it saves lines.
- **`bringIn` has many options.** Its four callers share the same steps, and four copies would be worse. Finding 2 makes it shorter.
- **`OpenDocument`, `DocumentSync.changeText`, `sending.ts`, `pageText.ts`, `extension.ts`:** small, clear additions in the right place.
- **Open/Closed, Liskov Substitution and Dependency Inversion:** no breach found. There is no inheritance, and the host code gets VS Code and the disk through interfaces.

## Not checked

- No proposal was tried. That findings 1 and 3 do not change behaviour is from reading only.
- Correctness: see `review.md`. Known faults are not repeated here.
- The test code, except to see which tests guard the proposals.
- In `src/editor/`, only `sendBar.js`, `editor.js` and `doneBox.js` were read. The feature does not change the other files.
