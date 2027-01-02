# Spec review: Work Dashboard

Reviewed on 2027-01-02: [spec.md](spec.md) against the code of `feature/work-dashboard` (`a6775da`), [facts.md](facts.md) and [roast.md](roast.md).

## Summary and verdict

**Needs changes before Phase 2.** The design holds: a page of its own, data with finished texts, and a page that sends only a key and a kind. No finding asks for another architecture.

The weak part is the data on disk. The specification says that an old bridge drops the new entries. In the memory of a question file it keeps them, so old values count for a new round. Two times are also wrong or missing: the base of the estimate, and the time since when a work waits.

| Severity | Findings |
| --- | --- |
| high | none |
| medium | F1 to F12 |
| low | F13 to F18 |

## Findings

### F1 (medium, fixed): An old bridge keeps the new entries of a memory, so old values count for a new round

**Problem.** Section 3 says: "An old bridge that writes a file drops them, and the card then leaves them out." That is true only for the record. Sessions that began before the update go on with the old bridge, so both write the same files.

**Proof.**

- The record is built entry by entry (`src/bridge/progress.ts:116-126`), so unknown entries are dropped.
- The memory is read with all its entries (`src/bridge/memory.ts:43-44`) and written back with `...dialogue` (`src/bridge/dialogue.ts:215`, `:218-222`, `:235-238`, `src/bridge/place.ts:189`).
- I ran the functions of today on a memory with `sentAt: 1000`, `needs: 40` and a `harness`, for a round 2:

```text
after hand_over of round 2: {"state":"waiting","round":2,"sentAt":1000,"needs":40,"harness":{"name":"OpenCode",...}}
after take of round 2:      {"state":"read","readAt":5000,"sentAt":1000,"needs":40}
```

What the user sees then:

- Round 2 waits: "needs about 40 minutes after your answers", although nobody has said so for round 2.
- Round 2 is answered: the reports of round 1 stay in the list. This is the second bug of the wishes again.
- The card names the harness of the last new bridge, not the one that has called since.

The same gap exists without an old bridge: a work that runs during the update has `readAt` and no `sentAt`, so it shows all its reports until the next round is answered.

**Recommendation.** Store the round with the two values, and count them only for this round. Without a fitting `sent`, `readAt` counts. The wrong harness cannot be noticed: say so in section 4.

### F2 (medium, fixed): The estimate from `sentAt` plus `needs` is wrong after `elsewhere` and after a correction

**Problem.** Case 4 of the estimate adds `needs` to `sentAt`. But `elsewhere` replaces `needs` later than `sentAt` was set, and the next `take` does not change `sentAt`.

**Proof, `elsewhere`.** It works only in the state `read` (`src/bridge/elsewhere.ts:56`) and leaves this state. So the following `take` finds no waiting round and keeps `sentAt`.

1. 14:00: the answers are read, `sentAt` is 14:00.
2. 15:00: `elsewhere` with `minutesAfter: 30`.
3. 15:30: the user is ready, the harness calls `take`.
4. The card shows "Estimated end: 14:30. Overdue". Right is 16:00.

**Proof, correction.**

1. 14:00: the answers are read, with 40 minutes needed.
2. 14:10: `progress` tells 60 minutes, so the card shows 15:10.
3. 14:20: the user has corrected an answer, and `take` sets `readAt`.
4. The end of 14:10 does not count any more (`src/works.ts:154`), and case 4 brings back the older 14:40.

**Recommendation.** Add `needs` to `readAt`, the last reading. The first example gives 16:00, the second 15:00, and the example of the specification (14:00 and 40 give 14:40) stays.

### F3 (medium, fixed): Nothing says since when a work waits for the user

**Problem.** `Work.WaitingTime` needs the time of the question. Section 3 stores no such entry and names no source. The only candidate in the memory is `changed`, and every write sets it (`src/bridge/memory.ts:64-65`).

**Proof.** In each of these cases "Waiting for 25 minutes" starts again at 0:

- `hand_over` is repeated, which its description allows (`src/bridge/server.ts:33`). `handedOver` gives the same dialogue back (`src/bridge/dialogue.ts:229-232`), and `src/bridge/handOver.ts:46` saves it all the same.
- `place` adds a pull request to a round that waits (`src/bridge/place.ts:179-180`).
- After this feature also each call that only writes the harness.

For question files of the scripts only the time of the file is known (`src/works.ts:377`), and each saved tick of the user changes it. The same holds for a pause after sending.

**Recommendation.** Add `asked` to the memory: `hand_over` sets it when a round begins to wait, a repeated call keeps it, and `elsewhere` sets it at each call. For a pause and for files of the scripts, leave the line out. Add an example for each of these.

### F4 (medium, fixed): If every call writes the harness, `elsewhere` can undo what another call has written

**Problem.** "Every call of `place`, `hand_over`, `take`, `elsewhere` and `progress` writes it." Today `elsewhere` writes no memory on purpose (`src/bridge/elsewhere.ts:63`). `place` writes none for most rounds that are not over, and `take` writes none for a pause. A memory is read, changed and written without a lock. Only `finish` and `progress` wait for each other (`src/bridge/server.ts:90-91`, `:152`, `:169`).

**Proof, by reading the code, not by a run.**

- Two sessions on one work: A's `elsewhere` reads the memory (`:49`). B's `place` saves `next` for round 3 (`src/bridge/place.ts:191`). A saves its old copy without `next`. B's `hand_over` then expects the heading of round 2 (`src/bridge/dialogue.ts:165`) and refuses round 3.
- One session with two calls at once: `elsewhere` reads the state `read`, `finish` writes the closing page and the state `finished`, `elsewhere` saves `read` again. The finished work is back under "In progress".
- `place` with the answer `unknown` has no memory to write to.
- A later write with an older pull request wins over a newer record, because `changed` decides (`src/works.ts:334`, `:339`).

**Recommendation.** Write the harness only where the call has a result to store: `place` with `free`, `hand_over` after the check, `take` with `taken`, `elsewhere` with `written`, `progress`. Let all tools that write go through `inTurn`. Before `elsewhere` saves, it reads the memory again and changes only its own entries, and it saves nothing if the work is finished or has a new `next`.

### F5 (medium, fixed): The specification does not say what a wrong optional entry does to its file

**Problem.** Section 2 promises a check "when it is read", but not its result. Today each wrong entry makes the whole file invalid: `isRecord` (`src/workRecord.ts:57-68`) and `isDialogue` (`src/works.ts:83-93`). If the new entries follow this pattern, a wrong `harness` costs the whole work.

**Proof.** A record whose `harness` has a form that this version does not know is then `broken`. The page leaves the work out (`src/works.ts:260`). The next `progress` does not see it (`src/bridge/works.ts:28-29`, `:40`), builds a new record with the same file name, and replaces the old one (`:43-46`). All reports, the stage and the tasks are lost.

The bridge itself does not check a memory at all: `dialogueIn` casts the text (`src/bridge/memory.ts:44`). So the host and the bridge would also disagree.

**Recommendation.** A wrong new entry counts as missing, and the rest of the file counts. One function in `src/harness.ts` reads it for bridge and host. Add an example to `Work.RestShown`.

### F6 (medium, fixed): Reports between Send and the reading of the answers get lost

**Problem.** The user decided: "It counts from the first Send for the latest questions" (facts.md, round 4). The draft rule says "since the user first answered". But `sentAt` is the time of the first reading, not of the Send.

**Proof.**

1. 10:00: the user presses Send.
2. 10:02: the harness still works, or a subagent reports: `progress` with a report.
3. 10:05: `take` sets `sentAt` to 10:05.

Before 10:05 the list is empty by definition, and after it the report of 10:02 is older than `sentAt`. The user never sees it.

A second gap: "`take` sets it only if the round was waiting." `take` also reads a round that was never handed over (`src/bridge/dialogue.ts:234`), with the state `new` or `read` before. Then `sentAt` keeps the time of the round before.

**Recommendation.** The time of the question file is the time of the Send, and the host uses it in this way already (`src/works.ts:302`). `take` notes it before it writes the first line. If it is earlier than `asked`, the time of `take` counts, because Graspmark gives a file the time 1990-01-01 for a moment during a save. Set it if the round of the file is not the round of the stored `sent`. While the answers are not read, the host shows the reports after the time of the file.

### F7 (medium, fixed): An old work can get a wrong start, and a deleted question file brings all reports back

**Problem.** The entries stand in two files, and each file can be made new while the work is old.

**Proof.**

- **Wrong start:** a work of an old bridge has a memory and no record. The first `progress` of the new bridge finds no record (`src/bridge/progress.ts:97`) and makes one with `started`. It does not look at the memories. The card shows "Started" with the time of today, against "It is never set later for an old work".
- **Deleted file:** the user answers round 1 and deletes the question file. The look gives `over` (`src/bridge/dialogue.ts:95`), so `place` begins a new dialogue with new entries (`src/bridge/place.ts:119`). It has no `sentAt`, and "A work without any Send shows all its reports". If there is no record, the start is new too.

**Recommendation.** The host shows a start only if every file of the work, memory and record, has one. A new dialogue takes `started` and `sent` over from the last dialogue of the same work that is not finished. `Snapshot.all` has it at hand (`src/bridge/place.ts:162`).

### F8 (medium, fixed): The check of the folder lets a file through, and the way to the file manager is not named

**Problem.** Section 4 asks only for "a local path that exists". The path comes from a file in `~/.graspmark`. Section 3 says "the file manager of the system opens the folder" and names no function.

**Proof.** If `project` is `C:\Tools\x.exe`, it is local and it exists. Passed to the system as an address to open, Windows starts it. `revealFileInOS` of VS Code would be harmless, but it shows the folder inside its parent and does not open it. The code of today avoids this trap for links on purpose (`src/vsCodeLinks.ts:74`).

Two more cases have no text: the folder was deleted, and the program exists but does not start.

**Recommendation.** Require a folder, asked from the disk right before the start, after the check for a network path. Name the function for the case without a setting. I have not tried which function opens a folder on Windows. Say in the rule what happens with a deleted folder.

### F9 (medium, fixed): A restored tab that is not loaded yet leads to a second dashboard, and the activation event is missing

**Problem.** VS Code gives a panel back to the extension only when its tab is shown. Until then the extension has no panel object, but the tab is there. The code of today handles this case (`src/vsCodeWork.ts:18-23`, `:91`): `vscode.openWith` goes to the open tab. A webview panel has no such command.

**Proof.**

1. The dashboard is open behind another tab, and VS Code is started again.
2. The user clicks the text in the status bar.
3. The extension knows no panel, so it creates one. Now there are two tabs.

This breaks a scenario of today that stays: "VS Code has only one tab for it" (`Work.StatusBarText`).

More gaps at the start:

- A panel that comes back needs the activation event `onWebviewPanel:<viewType>` (documented at `registerWebviewPanelSerializer` in `@types/vscode`, line 11737). Section 2 names only the setting and the title for `package.json`. `onFileSystem:graspmark-work` (`package.json:25`) has to go.
- Two old tabs are possible, the formatted one and the plain one (`src/vsCodeWork.ts:20-21`).
- If the old tab stood behind another one, the new panel covers what the user reads.

**Recommendation.** The command looks for a tab of this kind first. If one has no panel, Graspmark closes it and opens the dashboard in its group. `isPageOpen` counts only a loaded panel, so that no look runs for a tab that shows nothing. An old tab that was not in front is only closed.

### F10 (medium, fixed): Section 2 leaves out callers and tests

**Problem.** These files are touched and not listed:

| File | Why |
| --- | --- |
| `src/extension.ts` | `showWorks` gets the address of the extension for the files of the page, and the text sizes. Today it gets neither (`:21`), and `textSizes` is private (`src/markdownEditor.ts:74`). |
| `src/bridge/answers.ts` | The harness acts on the "Next" lines. Without `minutesAfter` in `placeAnswer` (`:85`) and `elsewhereAnswer`, the optional parameter is easily forgotten, and the first bug of the wishes stays as "No estimate". |
| `src/bridge/memory.ts` or `src/works.ts` | the check of the memory, see F5 |
| `test/support/bridgeOnDisk.ts`, `bridgeClient.ts`, `bridgeAsScript.ts`, `twoBridges.ts` | They call `place`, `handOver`, `take`, `elsewhere` and `progress` directly. `bridgeClient.ts` names itself `test` in the handshake. |
| `test/support/bridge.test.ts`, `bridgeServer.test.ts`, `bridgeTools.test.ts`, `works.test.ts`, `workRecord.test.ts` | the functions and types that change |
| `test/features/Bridge.feature` with its steps | the tools get a new parameter and new stored entries |
| `test/features/View.feature:1913` with `View.steps.ts:1127-1131` | the scenario "The buttons ask for a step in a text that can only be read" loses its subject |
| `test/browser/editorPage.ts:129`, `:1023`, `test/support/questionFile.ts:32` | the part for a page that can only be read |
| `test/features/steps/Package.steps.ts:60-61`, `:162-163` | the list of built files and the copy of `src/editor` for the build test |
| `test/support/fakeSizes.ts` | if `TextSizes` changes |
| `.doc/plans-issues.md` | the three entries of the wishes |

`test/support/bridgeOnDisk.ts:84` passes `process.env` on. When Claude Code runs the tests, `CLAUDE_CODE_HOST_SESSION_ID` is set there, and in a terminal it is not. The examples of `Work.SessionOpened` need a fixed value.

`src/editor/editor.js:215` uses `readOnly` also before the first text. So the many checks of `state.readOnly` in `src/editor/` stay.

**Recommendation.** Complete the list. Say that `INSTRUCTIONS` has about 450 signs left (3,636 of 4,096, `src/bridge/instructions.ts:2`, `test/support/bridgeTools.test.ts:13`).

### F11 (medium, fixed): "Each card" promises more than the data gives

**Problem.** A card can come from a question file of the scripts, without any memory of the bridge (`src/works.ts:360-382`). Its project folder, harness, start and estimate are not known. Works from before the update have no `project` in the memory, and if they have no record, no folder is known either.

**Proof.**

- `Work.FolderOpened`: "Each card has a link that opens the folder of the project." Not for these cards.
- `Work.HarnessShown`: "Each card names the harness that does the work." Only the table says "The agent".
- `Work.WaitingTime`: see F3.
- `Work.EstimatedEnd`: "Each card of a work in progress says at what time". But in case 2 of section 3 (sent, not read) the card stands under "In progress" and shows minutes. The new draft also loses the sentence about "Overdue", which an example still expects.

**Recommendation.** Change the wording as proposed below, and add an example with a question file of the scripts to each of these rules.

### F12 (medium, fixed): Six changed rules have no draft, so the user has not seen their new text

**Problem.** Section 5 says that it holds drafts of the new rules "and of those whose meaning changes". These rows say "Changed" and have no draft: `WaitingShown`, `InProgressShown`, `OverviewDrawn`, `TextShownAsWritten`, `PageUpToDate`, `StatusBarText`.

**Proof.** Their texts of today in `test/features/Work.feature` contradict the table:

- `StatusBarText`: 'If none waits, the text is "Work".' The table says "Work Dashboard".
- `WaitingShown` and `InProgressShown` speak of the page "Work", "Claude's turn" and "a question of Claude".
- `OverviewDrawn`: nothing says that a click on a work goes to its card.
- `PageUpToDate`: nothing says that unfolded cards and the place of the reader stay, or that the page comes back after a restart.
- `Silence`, `NoProgressShown` and `StageShown` are listed as "same meaning", but their texts name "Claude's turn" too.

**Recommendation.** Write these drafts before Phase 2. The wording is the decision of the user.

### F13 (low, fixed): `ready` can come before the host has data that fit the page

**Problem.** Section 3 sends the last data when the page says `ready`. After a restart there are none. And if only the status bar has looked, the data can lack the question files of the scripts, because that look leaves them out before the bridge is used (`src/works.ts:214`). `src/workWatch.ts:51` warns of this case.

**Proof.** The bridge was never used, a script file waits, and the status bar is on. The user opens the dashboard, and `ready` comes. The last data are `list: []`, so the page says "No work is known." until the next look.

**Recommendation.** On `ready`, the host sends the last data of a look for the page. If there are none, it looks at once, as `fillPage` does today. If this look fails, the next one fills the page. Say what the page shows until then.

### F14 (low, fixed): The key of a work without a question file is not exact

**Problem.** "a hash of the path of the question file, or else of project and name". In `Work`, `project` is only the name of the folder (`src/works.ts:31`, `:336`).

**Proof.** `C:\A\Shop` and `D:\B\Shop` both have the work "Icons", each only with a stage. Both get the same key. A click on the folder link of the second card opens the folder of the first one.

**Recommendation.** Use the full path of the project, in the form of `keyOf`. Add an example with two projects of the same name.

### F15 (low, fixed): The GitHub address leaves open who reads the file, which names count, and a few forms

**Problem and proof.**

- No section says where `.git/config` is read. `workPage.ts` knows no disk. If `works.ts` reads it through `KnownFiles`, the example "Graspmark has read 4 files" (`Work.PageUpToDate`) changes as soon as the work has a pull request.
- The project can lie on a server. `.git/config` must then not be asked for, or `Work.RestShown` breaks ("never opens a file on a server").
- `.git` is a file in a submodule. There is no `.git/config` then, so there is no link, although the rule promises one.
- No pattern for owner and repository is given. `https://github.com/a/b/../../x` or a name with `?` must give no link.
- In a fork, `origin` is the fork, and the pull request usually belongs to the original. The link then leads to the wrong place.

**Recommendation.** Read it in `works.ts`, only for a work with a pull request and a local project. Keep only owner and repository in memory, never the whole text. Name the patterns. Name the submodule and the fork in section 4 as known limits.

### F16 (low, fixed): Rules and examples do not cover each other

Claims without an example:

- `WaitingTime`: "does not change the order of the cards".
- `HarnessShown`: a name with more than 40 characters, or with a line break (section 3).
- `SessionOpened`: Claude Code in a terminal, without the variable. An unknown harness.
- `Reports`: a work without any Send shows all reports. A report between Send and reading (F6).
- `EstimatedEnd`: answers sent and not read. Both sources at once, where `progress` has told the later end. After `elsewhere` (F2).
- `PullRequestLinked`: the form `ssh://git@github.com/`.
- `FolderOpened`: the folder is missing, the program does not start.

Examples without a claim in the rule:

- `PageReadable`: a contrast of 4.5 to 1. The rule says that the colours are those of the theme, and a theme of a stranger can have less. Say for which themes it holds.
- `FolderOpened`: `/O /T` for Total Commander.

`minutesAfter` goes up to 1440, but no text says how 90 or 1440 minutes are written.

**Recommendation.** Add the examples in Phase 2 at the latest, and the sentences together with F12.

### F17 (low, fixed): The links of the harnesses stand in shared code, and the patterns of the ids are not written down

**Problem.** `CLAUDE.md`, "Limits": "New code that belongs to a specific harness [...] goes into an adapter connecting to that harness." The specification puts the three links and the three patterns into the shared `src/harness.ts`, and only the reading of the id into the adapters. So a new harness needs changes in two places.

The specification says "an id that fits its pattern exactly", but names no pattern. The security of the link depends on it.

**Recommendation.** One file for each harness with its name in the handshake, its title, the pattern and the link. The bridge and the host both import it, as `src/works.ts:6` does with a file of the bridge today. Write the patterns into section 3: `local_` and a UUID, `ses_` and only letters and digits, a UUID.

### F18 (low, fixed): Small gaps in sections 1, 3 and 6

- **Text size:** `vsCodeTextSize.ts:9-10` asks for the settings of a document with its language. Without a document, a value for `[markdown]` in `editor.fontSize` is missed, and the dashboard has another size than the formatted view. Ask with the language `markdown` and without an address.
- **Lost without a word:** Ctrl with the wheel and "A+" change the size on the page of today. On the dashboard they do not. Section 1 does not say so.
- **No progress:** section 1 names two columns. Nothing says where the one-line list, the line about works that are left out and "No work of the opened folder is known" stand.
- **State diagram:** "first Send of a round; the reports start again" is the only way from "Waiting for you" to "In progress". A correction and the end of `elsewhere` go the same way, and there the list goes on. The way from "Waiting for you" to the end is missing (`finish` of an untouched round, `src/bridge/dialogue.ts:186`, or a deleted question file).
- **Files that the page may read:** say that `localResourceRoots` is only `dist`, and that links with commands stay off.

## Proposed changes of the specification

The wording of the rules is a proposal. The user decides.

Section 3, "What the bridge stores" (F1, F3, F4, F5, F6, F7):

```diff
-**What the bridge stores.** All new entries are optional, so old files stay valid and the number of their form stays. An old bridge that writes a file drops them, and the card then leaves them out.
+**What the bridge stores.** All new entries are optional, so old files stay valid and the number of their form stays. A new entry with a wrong form counts as missing, and the rest of the file counts. An old bridge drops them from a record, but keeps them in a memory. So `sent` and `needs` name their round, and count only for it.

-- `harness: { name, client, session?, told }` in the memory of a question file and in the record of a work. Every call of `place`, `hand_over`, `take`, `elsewhere` and `progress` writes it. The entry with the later `told` counts.
-- `started` in both: the time of the first call for this work. The earlier one counts. It is never set later for an old work.
+- `harness: { name, client, session?, told }` in the memory of a question file and in the record of a work. These answers write it: `free` of `place`, a round that `hand_over` has handed over, `taken` of `take`, `written` of `elsewhere`, and `recorded` of `progress`. The entry with the later `told` counts.
+- `started` in both: the time of the first call for this work. The earlier one counts. If the memory or the record of a work has none, the card shows no start.
+- `asked` in the memory: the time since when the user has the turn. `hand_over` sets it for a new round, and a repeated call keeps it. `elsewhere` sets it at each call.

-- `sentAt` in the memory: the time at which the answers of the last round were read for the first time. `take` sets it only if the round was waiting. A later `take` of the same round, for example after a correction, does not change it. `readAt` cannot serve for this, because every `take` sets it.
-- `needs` in the memory: minutes that the harness needs after the answers. `hand_over` and `elsewhere` get the optional parameter `minutesAfter` (1 to 1440). Each of these calls replaces the value, also by nothing.
+- `sent: { round, pr?, at }` in the memory: the time of the first Send of a round. `take` sets it if the stored one is of another round. The time is that of the question file before the bridge writes its first line, or the time of `take` if the file is older than `asked`. Without an entry for the last round, `readAt` counts.
+- `needs: { round, pr?, minutes }` in the memory: the time that the harness needs after the answers. `hand_over` and `elsewhere` get the optional parameter `minutesAfter` (1 to 1440). Each of these calls replaces the value, also by nothing.
+
+A new dialogue takes `started` and `sent` over from the last dialogue of the same work that is not finished. All tools that write run one after the other. Before `elsewhere` saves, it reads the memory again and changes only its own entries. It saves nothing if the work is finished or has a new round.
```

Section 3, "The estimate of a work" and "The reports" (F2, F6):

```diff
-4. It is in progress, without such an end, but with `needs`: the time of `sentAt` plus `needs`.
+4. It is in progress, without such an end, but with `needs`: the time of `readAt` plus `needs`.

-**The reports:** those told after `sentAt`, so from the first Send of the last answered round on, also while the work waits for the next answers. A correction of answers that were sent before does not shorten the list (user, 2027-01-02). If the first answers of a round are sent and not read yet, the list is empty. A work without any Send shows all its reports.
+**The reports:** those told after `sent.at`, so from the first Send of the last answered round on, also while the work waits for the next answers. A correction of answers that were sent before does not shorten the list (user, 2027-01-02). While the first answers of a round are sent and not read yet, the time of the question file counts. A work without any Send shows all its reports.
```

Section 3, "Host to page" and "Page to host" (F13, F14):

```diff
-VS Code throws a hidden page away, so `ready` comes again each time it is shown.
+VS Code throws a hidden page away, so `ready` comes again each time it is shown. The answer is the last data of a look for the page. If there are none, the host looks at once.

-The key is a hash of the path of the question file, or else of project and name.
+The key is a hash of the path of the question file, or else of the full path of the project and the name of the work.
```

Section 3, "An old tab" (F9):

```diff
 **An old tab** with the address `graspmark-work:/Work.md` is closed at the start, and the dashboard opens in its group.
+If it was not in front, it is only closed. After a restart, the tab of the dashboard has no panel until it is shown. If the user opens the dashboard before, Graspmark closes this tab and opens the dashboard in its group. `package.json` gets the activation event `onWebviewPanel` for it and loses `onFileSystem:graspmark-work`.
```

Section 4, "Starting a program" (F8):

```diff
-The folder has to be a local path that exists. Network paths are refused before the first look at the disk. If it does not start, a message names the program.
+The folder has to be a local folder that exists, and a file is refused. Network paths are refused before the first look at the disk. This holds also without the setting, because Windows would start a program that stands in the place of the folder. If the folder is missing or the program does not start, a message says so.
```

Section 5, rules (F3, F11):

```diff
 Rule: Work.WaitingTime
-  A card under "Waiting for you" says for how long the work has been waiting for the user. The time does not change the order of the cards.
+  A card under "Waiting for you" says for how long the work has been waiting for the user. If Graspmark does not know it, as after a pause, the card leaves it out. The time does not change the order of the cards.

 Rule: Work.HarnessShown
-  A harness is the program in which the AI runs, such as Claude Code, OpenCode or Codex. Each card names the harness that does the work. If several harnesses have worked on it, the card names the last one.
+  A harness is the program in which the AI runs, such as Claude Code, OpenCode or Codex. Each card names the harness that does the work. If several harnesses have worked on it, the card names the last one. If Graspmark does not know the harness, the card says "The agent".

 Rule: Work.EstimatedEnd
-  Each card of a work in progress says at what time the harness expects to end. While the work waits for the user, the card says instead how many minutes the harness needs after the answers. In both cases, the card says "No estimate" if the harness has not told one.
+  Each card of a work in progress says at what time the harness expects to end. When that time has passed, the card says that the work is overdue. While the work waits for the user, or the harness has not read the answers yet, the card says instead how many minutes the harness needs. In all cases, the card says "No estimate" if the harness has not told one.

 Rule: Work.FolderOpened
-  Each card has a link that opens the folder of the project. The user can name a program for it in a setting, and it must be an .exe file on this computer.
+  If Graspmark knows the folder of the project, the card has a link that opens it. The user can name a program for it in a setting, and it must be an .exe file on this computer.
```

## Checked and fine

- **Form numbers:** both forms can stay at 1. Today's host and bridge accept unknown entries: `readRecord` gives `whole` for a record with one (tried), and `isDialogue` does not look at them.
- **Finished works:** `finish` deletes the records, and a new work in the same file gets a new memory (`src/bridge/memory.ts:149-153`). So `started`, `sentAt` and `needs` do not pass from one work to the next.
- **Two harnesses on one work:** "the later `told` counts" works over memory and record, if both bridges are new.
- **The trap of inherited variables:** the variable counts only for `claude-code`. This fits the trial in facts.md.
- **The handshake and `_meta`:** the SDK gives the server both, the client's name after the handshake and `_meta` with each call. `server.ts` ignores them today.
- **Messages of the page:** a key and one of five words. An address never comes from the page, so `openLink` and the new targets get only what the host has built.
- **The address of a session as text:** `openOutside` passes a text on unchanged (`src/vsCodeLinks.ts:46`).
- **The policy of the page:** a nonce for the script and the style file is enough. Nothing in the design needs images, fonts or the network. The width of a progress bar can be set from the script.
- **The scope `machine`:** a project cannot set such a setting, and Settings Sync leaves it out.
- **Network paths:** `isNetworkPath` also refuses `\\?\` and `\\.\`. A drive letter that leads to a server is not noticed, as everywhere in Graspmark.
- **The looks:** two looks never run at once, and a failed look leaves the page as it is (`src/works.ts:193-205`, `:397-413`).
- **Decisions of the user:** the name, the two columns from 800 pixels on, the plain click, the three session links, no network paths, and the last 3 reports with the rest unfolded all stand in the specification.
- **Simpler design:** I looked for one. Cards in the formatted view do not give what the user asked for (roast.md). `readAt` cannot replace `sent`, because a correction changes it. The three small adapters are required by `CLAUDE.md`.

## Not checked

- Whether VS Code asks the user before it opens `claude://`, `opencode://` or `codex://`.
- Which session id OpenCode gives when a subagent calls the bridge. It could be the one of the subagent.
- How Total Commander reads a folder with a space or a comma behind `/O /T`. Step 2 of the manual check should use such a folder.
- The behaviour of restored tabs (F9) in a real VS Code. It follows from the code and the comments of today and from the documentation of the API.
- No test was run, and no window was opened.

## Checked by the main session

The code behind F1 to F11 was opened, and F12 was compared with `Work.feature`. All of them hold. Two differ from the recommendation in the repaired specification:

- **F4:** reading the memory again makes the gap between two bridges smaller, but does not close it. The specification says so.
- **F18:** Ctrl with the wheel stays on the dashboard, because the text size was promised to stay.
