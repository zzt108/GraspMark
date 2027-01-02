# QA review: the check of diagrams

Phase 4, 2027-01-02. Scope: `git diff main` on `feature/diagram-check` (PR 30), with the uncommitted changes in `SKILL.md`, `todo.md` and `manual-check.md`.

## Summary and verdict

**Good, with one decision for the user before the merge.** The code does what `spec.md` and the decisions in `todo.md` say. No high finding, no loss of data, no leak. The settings of Claude Code are handled with care, and the tests notice 20 of 21 faults that were put in on purpose.

- **F1 needs a decision:** the hook runs in all projects, and tells Claude that a correct diagram with a library of PlantUML, such as C4, is wrong.
- **F2 needs an answer:** the run with 122 red page tests is not in `todo.md`, and its cause is unknown.
- F3 to F8 are small.
- The slow tests have not run on the latest host changes. They are due before the PR is ready for review.

| Check | Result |
|---|---|
| `npm test` | green, 9415 passed, 753 skipped, 0 known failures, 102 s |
| `npm run test:skill` | green, 546 passed, 81 s |
| `npm run lint` | green |
| `npm --prefix test run typecheck` | green |
| `npm run test:all`, `npm run package` | not run (not allowed in this review) |

`npm test` ran once. The editor in `dist/` was current (built at 15:23), so the run did not build it.

## Spec compliance

| Point of `spec.md` | Result | Seen how |
|---|---|---|
| `hand_over` checks the diagrams and refuses the file (§1, §3) | yes | tests, fault 12 |
| The two reasons that come alone still do; the others come first; at most 10 faults, then "and N more" | yes | code, tests |
| A check that does not work lets the file pass and says why | yes | tests, fault 13 |
| Hook after `Write` and `Edit`, exit codes 0, 1 and 2 | yes | tests, faults 14 and 15, own trial of `dist/bridge.js` |
| Each text of the yellow box is a fault, recognised by its colours, border and form | yes | tests, faults 2 and 3 |
| Lines are those of the file, also with Windows line ends | yes | tests, fault 4 |
| Only closed fences at the top level | yes | tests, fault 5 |
| Strategy, registry, two adapters; only `claudeCode/editHook.ts` and `claudeHook.ts` know the hook | yes | code |
| Worker with a silent console, 10 s, 30 s, 1 GB, check of the version | yes | tests, faults 6 to 9 |
| Included files: folder of the file, or the nearest folder with `.git` | yes | code, tests |
| Engine, emoji and licence are copied before the bridge; a damaged one again | yes, but the order has no test (F3) | code, faults 10 and 11 |
| Every other character of the settings stays; links, 3 tries, unusable files | yes | code, tests, faults 16 to 19 |
| Dialog as decided on 2027-01-02 | yes | code, tests |
| Number of the question file on the page "Work" | yes | tests, faults 20 and 21 |
| Licence text of `jsonc-parser` in the package | in `dist/editor.LICENSE.txt`, yes; in the package not seen | test |
| Hook measured at 0.15 s without and 0.5 s with a diagram | 0.5 to 0.9 s with a diagram, while other tests ran | own trial |
| User guide: version, removal, privacy | yes | read |
| List of changed files (§2) | not exact (F6) | compared |

**Bug class.** The backlog entry "`hand_over` lets a diagram with a warning or an error through" has the rule `Bridge.DiagramsChecked` as its check. Without the repair, 8 of its tests are red (fault 12). The other repairs on the way concern tests and a text, not a bug of the product.

**Manual check.** It ran, and task 11 is ticked.

- Step 1 (dialog and installation): the user said "ok" to the new text. Claude saw the two other entries unchanged. The message after the installation was not seen by Claude.
- Step 2 (Claude gets the message): seen by Claude with a real Claude Code 2.1. The user started the script, could not tell what it showed, and decided that it is enough that Claude saw it.

## Findings

### F1 (medium, fixed): The hook calls correct diagrams wrong when they use a library of PlantUML

The engine has no library and no network. In the formatted view this is a known limit (`docs/user-guide.md:219`). But the hook runs in every project, also where another program draws the diagrams, and there these are correct. `src/bridge/diagrams/plantUml.ts:68` refuses every library apart from the emoji, and the refusal becomes a fault of the diagram with exit code 2.

Tried with the built `dist/bridge.js check-edit`:

| Diagram | Exit code | Claude gets |
|---|---|---|
| `!include <C4/C4_Container>` | 2 | `Line 3: cannot include <C4/C4_Container>` |
| `!include <awslib/AWSCommon>`, `<office/...>`, `<tupadr3/...>` | 2 | the same form |
| `!includeurl https://.../C4_Context.puml` | 2 | the same form |
| `!theme amiga from https://...` | 2 | `Line 3: Cannot load theme amiga in https://...` |
| `@startditaa` | 2 | `Line 2: Unsupported diagram type` |
| `@startdot` | 2 | `Line 2: Diagram not supported by this release of PlantUML` |
| a mind map that is 162,000 pixels high | 2 | `Line 2: Diagram too large for browser rendering: ...` |

**What goes wrong:** Claude edits one word in such a file, gets "The check of the PlantUML diagrams", and "repairs" a correct diagram, for example by removing C4. It comes back after each edit of the file. `spec.md` §4 does not name this risk, and the section "The check of diagrams" of the user guide does not either.

**Possible repair:** the hook treats what this engine cannot do as "not checked", and says nothing about it; `hand_over` goes on refusing, because the user sees the file in Graspmark. A missing file of the project stays a fault. The cheap alternative is a sentence in the message ("Graspmark cannot draw this; other programs may") and one in the user guide.

### F2 (medium, fixed): 122 red page tests without a cause are not recorded

One run of `npm test` had 122 red page tests, and the next one was green. `todo.md` does not name it. `dev-workflow` says that a green rerun is not an explanation: the cause has to be found, or the user accepts the risk as a **Decision (user)**. The two older tests over their time limit ("Seen after task 8") also have "the cause is not proven" and no decision. The one in `CodeBlock.LanguageGuessed` has one.

**What this review can add:** the run here was green. Two projects that build the editor at the same time are not the cause: Vitest runs the global setups one after another, before the tests. Not excluded, and not proven: another command that changed `dist/` during the run. `CLAUDE.md` warns of this for `npm run package`, and that command was needed for the manual check on the same day.

**Possible repair:** write the run into `todo.md` with what is known, and let the user decide. If its output still exists, the first error message of the red tests tells whether `dist/` was missing.

### F3 (low, fixed): No test notices when the bridge is copied before its engine

`src/bridgeCopy.ts:36` copies the engine first, so that an interrupted copy never leaves a new bridge without an engine (`spec.md` §4). With the loop moved behind the bridge, all tests of `Bridge.OwnCopyKept` stay green (fault 11). The scenario "The copying is interrupted" looks only at the version of the bridge.

**Effect if it breaks:** until the next start of VS Code, diagrams are not checked. It repairs itself.

**Possible repair:** the scenario also checks that the new bridge is not there while a file beside it is missing.

### F4 (low, fixed): The user cannot leave out the check of diagrams

`docs/user-guide.md:377` says about Claude Code before 2.1.139: "With an older one, do not add the check: each edit would give an error." But the dialog has only "Set up" for everything (`src/setUpClaude.ts:163`). A user with an older version can connect only together with the hook, and then has to remove the entry by hand. The same holds for a user who does not want the check.

**Possible repair:** the guide says "update Claude Code first", or how to remove the entry. A button of its own would also do it, but makes the dialog longer.

### F5 (low, fixed): The check accepts a diagram that the formatted view cannot show

A label with a control character, such as U+0008: PlantUML makes a drawing, no browser can show it, and the view says "The drawing cannot be shown." (`test/features/Diagram.feature`, "The browser cannot show the drawing"). The check ends with 0, tried with U+0001 and U+0008, because `src/bridge/diagrams/plantUml.ts:93` looks only for the error and the warnings in the drawing. So the user sees this fault first. It is rare.

**Possible repair:** the checker gives `NOT_SHOWN` if the drawing holds a character that XML does not allow.

### F6 (low, fixed): `spec.md` and `manual-check.md` are behind the last decisions

- `spec.md` §3, "Installing the hook": the dialog "names it as a step of its own". Two paragraphs below, and in the decision of 2027-01-02, it is one line after "Also:". §5, "Manual check", says "shows the new step".
- `spec.md` §2 names `src/vsCodeBridge.ts` and `test/window/` as changed; neither is in the diff. Missing are `src/bridge/diagrams/diagramLines.ts`, `src/bridge/git.ts`, `src/questionRound.ts`, `scripts/editorBuild.ts`, `scripts/licences.ts` and `NOTES.md`. Task 10 is ticked with a check of this list.
- `manual-check.md:14` expects that the third step names the check of diagrams. Now the third one is the page "Work".

### F7 (low, fixed): The skill has two new rules that no spec or decision names, and one contradicts its neighbour

- `SKILL.md:130` says in which folder a block with "Run" runs, and then: "Write the paths in it in full, because you cannot be sure in which folder it runs." Both cannot be true. Committed in `86d453c`.
- `SKILL.md:73` asks where a result appears and how long it takes. It is useful, and comes from the manual check, but is not committed and not recorded. The sentence is now hard to read: the part "also a step that you have checked" stands far from what it belongs to.

`spec.md` §2 allows one sentence in this file.

**Possible repair:** give the real reason for full paths (for a file outside the opened project it is another folder), split the sentence in line 73, and add a decision to `todo.md`.

### F8 (low, fixed): A new backlog entry has taken over the list "Next"

In `.doc/plans-issues.md:76` the entry "The name of the connected harness" stands between `## Ideas` and the list "**Next (chosen by the user, 2026-12-30), in this order:**" (line 80). So the list now belongs to this entry. Two more entries came to the same place while this review ran (not reviewed). Move all three below the list.

### F9 (low, fixed): The hook still reports some correct diagrams that only Graspmark cannot draw

The decision of F1 is: the hook says nothing about a diagram that only Graspmark cannot draw. `src/bridge/diagrams/plantUml.ts:35-45` marks libraries, web addresses and some kinds, but not these. Each was tried with `plantUml.check` and the engine in `dist/`, and has no `onlyHere`, so `editHook.ts:33` reports it with exit code 2.

| Input | Claude gets | Why another program can draw it |
|---|---|---|
| `sprite $x icon.svg`, and the file is there | `Cannot read: icon.svg` | this engine reads no sprite file |
| `!include ../outside.puml` or an absolute path, and the file is there | `cannot include ...` | only the guard in `src/includeFiles.ts` refuses it. Without a `.git` folder above, `../style.puml` is already outside |
| a comment line before `@startditaa` | `Unsupported diagram type` | `KIND_ELSEWHERE` (`plantUml.ts:39`) looks only at the first line with text |

**What goes wrong:** as in F1, Claude can "repair" a correct diagram. All three are rare. The user guide line 379 says "Claude hears nothing about a diagram that only Graspmark cannot draw", which is more than the code does.

**Possible repair:** accept it and narrow the sentence in the guide ("with a library or a web address"), or mark these cases too.

### F10 (low, fixed): The hook is silent about some diagrams that no program can draw

Tried in the same way, each gets `onlyHere`:

- `!include <C44/C4_Container>` (a wrong name of a library), and `!include <missing.puml>`.
- `!import nope.zip` when the archive is not there (`Cannot import`, `plantUml.ts:36`).
- A diagram with `!include <C4/...>` and a syntax error below it: PlantUML stops at the include, so the error is not seen.

**What goes wrong:** Claude gets no message. `hand_over` still refuses such a file. The first and the last case cannot be told apart without the libraries, so this is the price of F1, but `spec.md` §4 names another price only.

**Possible repair:** one sentence in `spec.md` §4, or the user accepts it.

### F11 (low, fixed): The guide and the spec do not name all limits of the hook

- **Location:** `docs/user-guide.md`, the two points "Claude hears nothing about" and "Claude still gets a message in three rare cases"; `spec.md` §4, "What only this engine cannot draw". Against `src/bridge/diagrams/plantUml.ts:36` and `src/includeFiles.ts:60` and `:92`.
- **Silent, but not named:** a drawing that is too large for this engine (`Diagram too large for browser rendering`), also in the guide the missing archive of `!import`.
- **Reported, but not one of the "three rare cases"** (found by reading, not tried): `!include C:/...` with an absolute path that has a drive letter, also inside the project, because `placeOf` refuses every colon; and an included file of more than 1 MB. Another program draws both.
- **Possible repair:** name these in the two texts, or drop the word "three" and say "in some rare cases, for example".
- **Repaired** by the main session (task 18), and compared with the two places in the code.

## Faults put in on purpose

On a copy outside the repository, one at a time, each with the tests of its area only. Run without a fault first: green.

| No. | Task | Fault | Noticed |
|---|---|---|---|
| 1 | 4 | the stand-in lacks a function | yes, 28 tests |
| 2 | 2 | only the first warning counts | yes |
| 3 | 2 | the box is not recognised by its colours | yes |
| 4 | 3 | line ends of Windows are not handled | yes |
| 5 | 3 | a fence without an end counts | yes |
| 6 | 5 | no time limit for a diagram | yes |
| 7 | 5 | the engine writes to the console of the bridge | yes |
| 8 | 5 | no check of the version | yes |
| 9 | 5 | no time limit for the file | yes |
| 10 | 6 | a current bridge without an engine stays so | yes |
| 11 | 6 | the bridge is copied before the engine | **no (F3)** |
| 12 | 7 | `hand_over` ignores the faults | yes, 8 tests |
| 13 | 7 | a broken check blocks the question | yes |
| 14 | 8 | exit code 1 for a fault | yes |
| 15 | 8 | a text for a correct file | yes |
| 16 | 9 | the settings are written in a new form | yes |
| 17 | 9 | a link is replaced | yes |
| 18 | 9 | a write that failed counts as done | yes |
| 19 | 9 | unusable settings stop the other steps | yes |
| 20 | 1 | no number | yes |
| 21 | 1 | a work with only a stage gets a number | yes |

Only read, not tried: the memory limit, the limit for included files, the byte order mark, the access rights of the new settings file, and the form of the dialog.

## Checked and fine

- **The user's answers are safe during the check.** `hand_over` can now wait up to 30 s. If the user saves meanwhile, `writeStateLine` compares the file with what was read, and the loop begins again.
- **Ends of the worker:** each way out clears both clocks, stops the worker and gives every diagram a result. Nothing can count twice.
- **Settings of Claude Code:** a comment, `null`, a doubled `hooks`, other bytes than UTF-8, an empty file and a link to a missing file all end as decided. No message quotes the settings.
- **Privacy:** no message quotes the input of the hook. A fault can quote a diagram, and goes only to Claude.
- **Licence file:** `scripts/editorBuild.ts` does not see a new import in the host code as a reason to build again. The package is not affected, because it always builds the editor.

**Not checked:** the installed package in VS Code, the slow tests, Node 18, other systems than Windows, and two windows that copy the engine at the same moment.

## Re-review of the follow-ups (2027-01-02)

Scope: the uncommitted changes (tasks 12 to 14) and the code that calls them. **Verdict: the follow-ups work and break nothing.** F1 to F6 and F8 are `fixed`. F7 stays `open` for one small point. F9 and F10 are new and small.

| Finding | Seen how |
|---|---|
| F1 | The hook leaves out a library, a web address, a theme from there, ditaa, dot and a too high drawing; `hand_over` refuses them as before. Tests and an own probe. The rest is F9 and F10. |
| F2 | `todo.md` records it as **Decision (user)**. |
| F3 | With the copy of the engine moved behind the bridge, "And the engine of Graspmark 0.5.10 is beside it already" is red. |
| F4 | The user guide names the removal of the entry, and the link leads to the heading. |
| F5 | Without the new line, "a fault: a control character" is red. |
| F6 | `spec.md` §3 and §5, its list of files and `manual-check.md` step 1 agree with the code. |
| F7 | See below. |
| F8 | The list "Next" stands below `## Ideas` again, and the entries are behind it. |

**F7, why it is still open.** The contradiction about full paths is gone, and the long sentence is split. But no decision in `todo.md` and no line of `spec.md` names the two new rules of the skill, and `spec.md` §2 still says "one sentence". One line in `todo.md` ends it.

**Faults put in for task 14,** on a copy outside the repository, each with `Bridge.steps` and `plantUml.check` (102 tests green without a fault):

| Fault | Red tests |
|---|---|
| the hook does not leave out `onlyHere` | 2 |
| every fault is marked `onlyHere` | 11 |
| every unknown kind is marked `onlyHere` | 1 |

**Other consumers.** `hand_over` takes all faults; the new field does not change its lines. The hook counts "and N more" after the filter, and ends with 1 when only "not checked" is left.

| Check | Result |
|---|---|
| `npm test` | green, 9445 passed, 753 skipped, 0 known failures, 108 s |
| `npm run lint` | green |

**Not checked:** `npm run test:skill`, the type check of the tests, the slow tests and the package. The built `dist/bridge.js` was not tried by hand; the tests of the hook build and start it themselves. The two new rules of the skill were only read.

## Diagrams of what was built

The parts agree with the diagram of `spec.md` §6. Different: `hand_over` and the hook both write their lines through `diagramLines.ts`, and the worker is the same file as the bridge. `checkFile.ts` is on both sides of the thread.

```plantuml
@startuml
!include ../style.puml
left to right direction
rectangle "hand_over\n(handOver.ts)" as H
rectangle "Hook of Claude Code\n(editHook.ts)" as K
rectangle "Check of a file, with the limits\n(checkFile.ts)" as C
rectangle "Find the diagrams\n(findDiagrams.ts)" as F
rectangle "Lines for Claude, at most 10\n(diagramLines.ts)" as L
rectangle "Worker thread: the same bridge.js" {
  rectangle "Table: language to checker\n(checkers.ts)" as R
  rectangle "PlantUML checker\n(plantUml.ts)" as P
  rectangle "Stand-in for the browser\n(browserStandIn.ts)" as B
}
H --> C
K --> C
C --> F
C --> R : diagrams, version
R --> P
P --> B
H --> L
K --> L
@enduml
```

What happens with the answer of the engine.

```plantuml
@startuml
!include ../style.puml
start
if (Is the engine there, and of this version?) then (no)
  :not checked;
elseif (Does the stand-in lack a function?) then (yes)
  :not checked;
elseif (Does PlantUML refuse the diagram?) then (yes)
  if (Does only this engine lack something?\nA library, a web address, a kind.) then (yes)
    :fault for hand_over,
    nothing from the hook;
  else (no)
    :fault with its line;
  endif
elseif (Can the view show the drawing?) then (no)
  :fault;
elseif (Warning in the drawing?) then (yes)
  :fault with its line;
else (no)
  :correct, no text;
endif
stop
@enduml
```

## Recommended follow-ups

1. F1: decide what the hook does with a diagram that only this engine cannot draw.
2. F2: record the red run, and let the user decide about the risk.
3. F3 to F8 in one small task, or into the backlog. F6 to F8 are only texts.
4. Before the PR is ready for review: `npm run test:all`, 4 to 5 minutes, because host code has changed since the last slow run.
5. At the closing: the fault in `codeReader.js` goes into the backlog, as decided, and the entry "`hand_over` lets a diagram with a warning or an error through" is ticked.
