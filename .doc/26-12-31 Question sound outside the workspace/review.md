# QA review: a sound for question files outside the opened folders

Reviewed on 2026-12-31: `git diff origin/main...HEAD` of the branch `bug/question-bell-open-files` (`5fe4b59`, `bd9b398`), against `spec.md` and the Decision lines of `todo.md`.

## Summary and verdict

**Good, with follow-ups.** The reported bug is repaired: a question file on a tab, seen before, or in a trusted project of Claude Code gets its bell. The look does not overlap, ends with the window, holds no folder and stores no text. No finding of high severity.

Two findings of medium severity should be repaired before the merge:

- Three parts of `src/vsCodeQuestions.ts` can be broken without a red test, among them two decisions of the user (F1).
- The version marker of the PR is missing, so the package would again be 0.2.23 (F2).

| Check | Result |
| --- | --- |
| `npm run lint`, type check of the tests | no errors |
| `npm test` | 6119 passed, 684 skipped (the slow examples), 0 known failures |
| `npm run test:all` on the clean code | 7327 of 7327 passed, 0 known failures (225 seconds) |
| Guided manual check | ran and passed on 2026-12-31: the user heard the signal for a file on a tab and for a first round in a listed project that was not open (`manual-check.md`). It does not say whether the tab showed the formatted view |

## Spec compliance

| Point of the specification | Result |
| --- | --- |
| Four sources: opened folders, tabs, remembered files, projects | met (`src/vsCodeQuestions.ts:88-105`, `src/questionPlaces.ts:116-131`) |
| Root, `.doc/` and the user's `folder`, without subfolders; the conditions of the skill; read at each look | met (`src/questionPlaces.ts:48-53`, `:125-131`) |
| The last good list holds, a failed read is repeated, a project that leaves the list stays | met (`:144-156`), two of the three without a test (F7) |
| A look every 3 seconds, no watcher outside | met (`src/vsCodeQuestions.ts:108-112`) |
| First find counts as "at the start", only a changed file as a change | met (`src/questionPlaces.ts:135-139`), the second half without a test (F7) |
| A remembered file is forgotten only when its folder is gone | met in the usual case; also forgotten when the folder cannot be reached (F4) |
| A remembered file that cannot be read is tried less often | **not met** (F5) |
| One form of a path, compared in small letters | met (`src/questionPlaces.ts:18-23`) |
| Outside, only the user's `sound` counts, and `off` stays out of the shared memory | met in the code (`src/vsCodeQuestions.ts:33-36`, `:46`), without a test (F1) |
| The choice of the `sound` value is a function without VS Code, with fast tests | **not met** (F1) |
| "The project has `off`, the user does not: a second window still rings" | true only in one order (F3) |
| Nothing starts after the window closes | met (`src/vsCodeQuestions.ts:76`, `:110`, `:114-119`) |
| Privacy: only project paths are used, no text is stored, nothing is logged | met |
| User guide, `NOTES.md`, setting text, overview, backlog, layout in `CLAUDE.md` | met |

**Bug class:** the three slow examples are the check. With the look switched off (the first `lookAgain()` removed), all three turn red, so the check works.

## Findings

### F1 (medium, fixed): Three faults in `vsCodeQuestions.ts` pass all tests

- **Where:** `src/vsCodeQuestions.ts:33-36` (the user's value of `sound`), `:46` (`remembersSilent`), `:59` (`TabInputCustom`).
- **Proof:** each fault alone passed the fast tests. All three together passed the Sound tests with the slow examples in VS Code, 239 of 239.
  - `soundOf` always takes `settings.get('sound')`, the value of another project.
  - `remembersSilent` is removed, so a window with `off` silences the window that has the project open.
  - Tabs with a custom editor are ignored. That is the formatted view with its Send button, so the very case that the user reported.
- **Why:** the fast examples use a copy of this logic in the test helper (`test/support/projectsOnDisk.ts:123-124`). The rows "the sound is off for the user" and "the user has off, the project twice" check that copy. The slow examples have `sound` `off` everywhere, look only at the remembered files, and open the file as plain text, because the formatted view is only an option for `*.md` (`package.json:38`).
- **Against the specification:** section 5 says that the choice of the `sound` value is a function without VS Code with fast tests.
- **Proposal:** move the choice of the value and of `remembersSilent` into a function without VS Code, used by the extension and by the test helper. In the slow window, open the file in the formatted view (`workbench.editorAssociations`, as `test/window/realVsCode.ts:59` does for another file).

### F2 (medium, fixed): The version marker of the PR is missing

- **Where:** `.version/` ends with `pr-23`. The diff adds no marker, and `todo.md` has no task for it.
- **What goes wrong:** `npm run package` takes the highest marker (`scripts/packageVersion.ts`), so the package of this branch is `graspmark-0.2.23.vsix`, the version that the user already has. After the merge, nobody can tell from the number whether the repaired version is installed, and the check in `extensions.json` proves nothing.
- **Proposal:** add `.version/pr-<N>` with the number of this PR.
- **Not checked:** the number and the state of the PR on GitHub.

### F3 (low, fixed): With different values of `sound` in two windows, the order decides

- **Where:** `src/questionBell.ts:116`, `:126`, `:171`; `spec.md` section 4.
- **Input 1:** the project has `off`, the user `once`. Window A has the project open, window B does not. The specification says that B still rings. In a trial with the test helper: if A sees the round first, it writes it into the shared memory, and B stays silent. If B is first, B rings. A usually is first, because its watcher reports at once and B looks every 3 seconds. So the same setting is mostly silent and sometimes not.
- **Input 2:** the project has `twice`, the user `once`. In a trial with a false clock: wake-up sound of A after 1 second, signal of B after 3 seconds, and A leaves its signal out. The 12 seconds in which the user can answer before the signal are lost. Before this change, B did not know the file.
- **Proposal:** correct the sentence in the specification and name both cases as known limits. The silence of input 1 is probably what the user wants.

### F4 (low, fixed): A drive that is not connected at the start makes Graspmark forget its files

- **Where:** `src/questionPlaces.ts:79`: any error of `stat` counts as "the folder is gone", also a missing drive or a refused access.
- **Input:** a remembered file on `Q:`, and `Q:` is not there when VS Code starts. In a trial the entry was deleted at the first look.
- **What goes wrong:** when the drive comes back, the file is found only on a tab or in a listed project. A second window that starts at this moment also deletes the entry for the first one, which does not write it again, because its bell exists already (`src/vsCodeQuestions.ts:79-82`).
- **Proposal:** forget only on `ENOENT`, and only when the root of the drive is there.

### F5 (low, backlog): A file that cannot be read is tried each second, without an end

- **Where:** `src/questionBell.ts:89-100` and `src/vsCodeQuestions.ts:18-25`. `spec.md` section 3 says that a remembered file that cannot be read is tried less often.
- **Input:** a remembered or listed question file whose time and size can be read, but not its text (`EACCES`, `EPERM`). The look reports it once, then the bell reads it once a second: 3600 times an hour in a trial with a false clock, in each window.
- **Proposal:** longer waits after several failed reads, or a changed sentence in the specification.

### F6 (low, fixed): The look also runs where no sound can come

- **Where:** `src/vsCodeQuestions.ts:112` starts it always. `src/questionSound.ts:47` plays nothing outside of Windows and in a remote window.
- **Input:** VS Code on macOS or Linux, or a WSL or SSH window.
- **What goes wrong:** every 3 seconds Graspmark reads the list of Claude Code and the folders of all projects for nothing. On macOS, reading a project in `Documents` or `Desktop` can bring up the question of the system for access (not tried).
- **Proposal:** start the look only on Windows and not in a remote window.

### F7 (low, fixed): Some faults in `questionPlaces.ts` pass the fast tests

Each fault was put in alone, and the 243 fast tests of the bell and the places stayed green:

| Fault | Promise without a test |
| --- | --- |
| no filter for network paths in the list (`:43`) | The row "a project of Claude Code on a network share" is green without the code: the share does not exist, so nothing is found either way |
| every find counts as "at the start" (`:139`) | "Only a changed file counts as a change". With this fault, a new heading that still has the old tick for a moment would be silenced |
| a project that leaves the list is dropped (`:152`) | "stays until the window closes" |
| a broken list is not read again while its time and size stay the same (`:150`) | "Graspmark reads again" |

- **Proposal:** one line for the network path in the test of `trustedProjects`, one example for the old tick, one for the project that leaves the list. The last fault is hard to meet in practice and needs no test.

### F8 (low, fixed): Two rows of the examples say something else than the specification

- **Where:** `test/features/Sound.feature`, rows "a seen file whose folder is gone" → `signal` and "outside, not on a tab, seen before" → `signal, signal`; `spec.md` section 5 has "no sound, it is forgotten" and "sound".
- **What goes wrong:** the heard sounds contain the one of the preparation. The first row now reads as the opposite of the rule. `todo.md` has no Decision for the changed values.
- **Also:** the row in `spec.md` says "a seen file does not exist any more", but section 3 forgets a file only when its folder is gone.
- **Proposal:** let the steps count only what is heard after the preparation, and correct the row in `spec.md`.

### F9 (low, fixed): A comment in the window tests is wrong

- `test/window/observations.ts:332` says that `outsideBells` tells "whether each round got into the memory". It tells whether the file is among the remembered files (`test/window/realVsCode.ts`, `isRemembered`).
- `test/window/realVsCode.ts:6`: `writeFileSync , rmSync` has a wrong space.

## Recommended follow-ups

1. F2, before the merge.
2. F1 together with F7 and F8: one task for the tests.
3. F4 to F6: small changes of the code. F5 can also become a changed sentence.
4. F3: a changed sentence in `spec.md`, and in the user guide if the user wants it.

## As-built design

```plantuml
@startuml
!include ../style.puml
start
:Read the list of Claude Code if its time or size has changed;
:Collect tabs, remembered files and the files in the projects;
:Leave out the files of opened folders;
while (another file?) is (yes)
  if (time or size as before?) then (yes)
  else (no)
    if (first find?) then (yes)
      :Report "at the start";
    else (no)
      :Report a change;
    endif
    :The bell reads the file until it stays the same;
  endif
endwhile (no)
:Wait 3 seconds after the end of the look;
stop
@enduml
```

The sources are as in the diagram of the specification. One difference: the shared memory is not the same for every window. A window with `off` leaves a round of an outside file out of it, a window that has the project open does not. This gives the order in F3:

```plantuml
@startuml
!include ../style.puml
participant "Window A\nproject open, twice" as A
participant "Shared memory" as M
participant "Window B\nproject not open, once" as B
A -> A : wake-up sound (1 s)
B -> M : add the round (3 s)
M --> B : added
B -> B : signal
A -> M : add the round (13 s)
M --> A : there
A -> A : no signal
@enduml
```

## Checked and fine

- **The look:** the next one starts 3 seconds after the last one has ended, so two never overlap. An error in one look does not stop the next one. After the disposal, a look that still runs reports nothing.
- **Look, watcher and bell:** a file belongs either to the watcher or to the look, decided at each look. When a folder is opened or closed, the same bell goes on, so a round does not ring twice.
- **Files:** a file that is deleted and created again with a new round rings (trial). A file that is replaced with the same time and size is missed until its next change (trial). That matches the specification and is very rare.
- **Remembered files:** a half-written entry never counts, because it does not end like a question file. They do not grow without limit in practice: one small entry for each question file, removed when its folder is gone.
- **Cost:** about 0.11 to 0.13 seconds for one look at 50 projects and 100 remembered files (trial, while other tests ran). The list of Claude Code is read only when it has changed.
- **`off` for the user, then `once` after a restart:** a round that still waits rings then (trial). This follows from the decision.
- **Faults that the tests catch:** an untrusted project counts, every find counts as a change, a broken list empties the projects, the list is read only once, a file is never forgotten, a file is forgotten although its folder is there, `.doc`, the root or the user's folder is left out, `off` of an outside file goes into the shared memory (inside `questionBell.ts`).
- **Faults without an effect:** the comparison without small letters, and the missing check for opened folders, stay green because the bell of a file is one in any case. So the rows "twice, with other letters" and "in an opened folder, on a tab and in a project" show the result, not these two parts.
- **The user's files:** the fast tests use only temporary folders. Every test copy of VS Code gets its own `CLAUDE_CONFIG_DIR` (`test/support/portableVsCode.ts:44`).

## Not checked

- The PR on GitHub.
- macOS, Linux, WSL and SSH, real network drives and drives that do not answer. By reading: one hanging folder holds up the whole look, also for the files on tabs.
- Two real windows of VS Code at the same time. F3 comes from the bells with a false clock and a false player.
- Older than this change: a folder that is added to a workspace with several folders is not searched for waiting rounds (`src/vsCodeQuestions.ts:92`, only at the start), and the look leaves its files to the watcher. Such a round is silent until the file changes.

## Re-review after follow-ups

2026-12-31, scope: the uncommitted fixes on `3ce55b0` and the code that calls them. **Verdict: good.** Seven of the eight accepted findings are fixed, no new finding. F2 stays open until the pull request has a number.

| Finding | What shows that it is resolved |
| --- | --- |
| F1 | `soundChoice` and `addressOfTab` (`src/questionPlaces.ts:60`, `:68`) are used by the extension (`src/vsCodeQuestions.ts:29-32`, `:54`), `soundChoice` also by the test helper. Each of the three faults alone now turns fast tests red. The slow window opens the question file in the formatted view (`test/window/realVsCode.ts:2137`) |
| F3 | `spec.md` section 4 names both cases as known limits |
| F4 | `isGone` (`src/questionPlaces.ts:74`) needs `ENOENT` and a root that is there. Without either condition, or if a folder never counts as gone, a fast test turns red |
| F6 | The look starts only on Windows and not in a remote window (`src/vsCodeQuestions.ts:106`), the same condition as in `src/questionSound.ts:47`. By reading, no test |
| F7 | The first three faults of the table now turn fast tests red. The fourth has no test, as proposed |
| F8 | The steps drop the sounds of the preparation; both rows and `spec.md` say the same |
| F9 | The comment and the space are corrected |

**Test runs:** nine faults, each put in alone, against the fast tests of the bell and the places: all nine red, the clean code green (241 passed). `src/questionPlaces.ts` is restored byte for byte. Lint, type check, `npm test` (6125 passed) and `npm run test:all` (7333 of 7333) were green before this review and did not run again.

**Not checked:** the slow tests with the faults, so it is not measured that the slow window turns red when tabs of the formatted view are missed. The three lines in `choiceFor` that take the values from VS Code are checked by reading only. macOS, Linux, WSL and SSH.
