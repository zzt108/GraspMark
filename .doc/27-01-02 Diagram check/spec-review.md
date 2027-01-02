# Spec review: Diagram check

Reviewed: `spec.md` of 2027-01-02, against the code of `main` (900c3b3). Nothing was built, and no test suite was run. The trials used small Node scripts with the real engine (`dist/diagramEngine.js`) and a stand-in for the browser, on Node 24 and Windows.

## Summary and verdict

**Verdict: needs changes.** The basic design works: the engine runs in a worker thread, gives the right messages and lines, and can be stopped. No finding asks for another design.

Before Phase 2, the spec must settle three things:

1. how Graspmark writes the settings of Claude Code without harm (F1),
2. which folder counts for included files (F2): today's text refuses correct diagrams in a linked working tree,
3. which warnings count as old syntax, and how the check recognises them (F3).

The other findings close gaps that would otherwise appear during the implementation.

## Findings

### F1 (high, fixed): Writing settings.json can break a link, changes its form, and can silently write nothing

§3 says "writes the file with `replaceWhole`", and §5 says "Everything else in these settings stays as it was". Three cases go wrong:

- **Link.** `replaceWhole` renames a temporary file over the path (`src/wholeFile.ts:30`). Trial: `claude/settings.json` is a symbolic link to `real/settings.json`. Afterwards it is a plain file, and the real file still has the old text. Users who keep their settings in a dotfiles repository lose the connection.
- **Form.** Trial with `JSON.parse` and `JSON.stringify`: a file of 6 lines with inline lists and CRLF became 36 lines with LF. The indentation stayed, the rest did not. A file with a byte order mark fails in `JSON.parse`, so it would count as "no valid JSON".
- **Nothing written.** If `isWanted` is false just before the renaming, `replaceWhole` writes nothing and returns nothing (`src/wholeFile.ts:26-30`). "If the file changed, it reads again" (§4) cannot be built on it as it is. Claude Code writes this file too.

Proposal: insert the entry into the text instead of writing the whole object again. `jsonc-parser` does this: in the trial it changed only the line beside the new entry. It is in `node_modules` only as an indirect dependency, so it needs an entry in `package.json` and a licence text.

The spec must also say how Graspmark recognises its entry. Proposal: a hook under `PostToolUse` that names the path of the bridge and `check-edit`.

### F2 (high, fixed): The main folder of the project is the wrong limit for included files

§3 takes "the main folder of the project" for `readInclude`. `Project.main` is the main working tree, also for a file in a linked one (`src/bridge/git.ts:58`). `readInclude` expects a folder that holds the document (`src/includeFiles.ts:12`, `:57`). Trials with a document in a linked working tree:

| Document in | Included file | Result |
|---|---|---|
| tree beside the main tree | `../style.puml`, in both trees | text of the **main** tree, not of its own |
| tree beside the main tree | `../new.puml`, only on the branch | refused |
| tree one level deeper than the main tree | `../style.puml`, in both trees | refused |
| tree beside the main tree, own tree as the limit | `../new.puml` | found |

"Refused" gives "cannot include", so `hand_over` refuses a correct file, and Claude cannot repair it.

Proposal: take the nearest folder above the file that has `.git` (a folder or a file). This needs no Git process; one `git rev-parse` costs about 80 ms. Without such a folder, only the folder of the document counts.

### F3 (high, fixed): "Old syntax" is not defined, and a search for the words finds the wrong texts

The engine has more warnings than the one in the spec. It draws all of them in the same yellow box. Trials:

| Source | Warning of PlantUML | Found by `/syntax\s+is\s+deprecated/i` |
|---|---|---|
| `#FFE08A:text;` | This syntax is deprecated and the color is ignored | yes |
| `skinparam handwritten true` | 'skinparam handwritten' is deprecated | **no** |
| `!foo = "a"` | variable 'foo' declared without '$', which is deprecated | **no** |
| `end group` in an activity diagram | 'end group' is deprecated | **no** |
| `A -> B: this old syntax is deprecated` | none, the diagram is correct | **yes, wrongly** |

The expression is the one in `test/support/ownDiagrams.check.ts:51`.

Proposal: each text in the warning box counts. In seven trials (five with the box, two without), the texts of the box had `x="10"`, `font-size="10"` and `font-family="monospace"`, and normal text did not, not even text in `""..""`. One test should compare this with the real engine, so that a new engine cannot switch the check off unnoticed.

**To decide (user):** do all these warnings count as an error, or only the lost colour? Recommendation: all, because the user sees the same box above the diagram.

Two more gaps:

- Two old colours in one diagram give two warnings. The spec speaks of "the warning".
- The quoted code can stand earlier in the diagram as normal text, for example in a note. Then the line is wrong. Proposal: take the first line that **begins** with the quoted code after its spaces, else the first line with it, else the first line of the block.

### F4 (medium, fixed): "Set up Claude Code" has no place for the third step

The flow of `src/setUpClaude.ts` knows two parts. These cases are not described:

- **Already connected, hook missing** (every user of today). Line 128 says "Claude Code is set up already", and line 143 returns before the terminal. A hook step behind it would never run.
- **Connected, skill changed by the user, hook missing.** Line 139 offers only "Replace the skill". The user could not add the hook without losing the own changes.
- **Settings not readable.** §5 says "unchanged, and the user gets a warning", but not whether the other two steps still run. Proposal: they do.
- **Existing users after the update.** Nothing tells them about the new step. Proposal: a sentence in the user guide and in the release text, no message in VS Code.
- **Removal.** The guide tells the user to delete `~/.graspmark` (`docs/user-guide.md`, "Remove it from Claude Code"). With the hook still there, Node does not find the program, and each edit gives an error. The guide needs the step "remove the entry from `settings.json`".

### F5 (medium, fixed): A damaged or missing engine is never repaired

`keepBridgeCopy` returns at once if `bridge.js` is the wanted one (`src/bridgeCopy.ts:27-31`). It does not look at other files. So if the engine is missing or damaged beside a current bridge, it stays so until the next version, and the check stays off.

Copying the engine first does not cover every case: after an interrupted copy, an old bridge has a new engine. The spec should say that this is allowed.

§2 and §4 name only "the engine". The copy also needs `diagramEmoji.js` if the stand-in loads it, and `diagramEngine.LICENSE.txt`.

§5 lists `Bridge.OwnCopyKept` as changed, but gives no new text and no example. The rules of this project are approved with the spec, so both are needed here.

### F6 (medium, fixed): After an update, a running bridge starts the worker of another version

The MCP server runs for the whole session from memory. After an update of Graspmark, `bridge.js` on the disk is newer. A worker started from this path then runs the new code with the old main program. If the messages between them have changed, the result is undefined.

Proposal: the main program gives its version to the worker. If it differs, the result is "not checked: start a new Claude Code session".

Two conditions for a worker from the same file belong into the plan: `main.ts` must ask `isMainThread` first, because without a command it starts the MCP server (`src/bridge/main.ts:24`). And the worker needs the options `stdout: true` and `stderr: true`. The trial without them showed texts of the engine on the standard error of the main process.

### F7 (medium, fixed): "(JavaScript)" does not always mean the stand-in, and some results are undefined

- Trial: a loop that doubles a variable ends after 6.3 s with "(JavaScript) RangeError: Invalid string length". This is a fault of the diagram, but by §4 the file passes.
- Trial: with a memory limit, the worker ends with `ERR_WORKER_OUT_OF_MEMORY`, and the main process lives on. Without a limit, one diagram took 1.16 GB. The spec names no limit and no result.
- Trial: a diagram with a sprite asks for `createImageData`, which the trial stand-in lacked. The one test with the real engine uses only the diagrams of the repository, so it would not find this.
- One diagram is not checked and another one is wrong: the spec does not say what `hand_over` answers.

Proposal: `RangeError` and a full memory are faults of the diagram, a `TypeError` or `ReferenceError` is one of the stand-in. Real faults always refuse the file, and the answer then also names the diagrams that were not checked. Add a small list of kinds to the test: sprite, `<math>`, JSON, YAML, mind map, WBS, Gantt, timing, `!theme`.

### F8 (medium, fixed): The time limit holds for each diagram, not for the file

The limit is 10 seconds for a diagram, and only a timeout stops the check. A file with 20 diagrams of 5 seconds takes 100 seconds. The hook blocks Claude meanwhile, and the default timeout of a hook is 600 seconds.

Proposal: 30 seconds for the whole file. The rest is "not checked". Give the entry in `settings.json` a `timeout` of 60 seconds, as a second safety. The limits must be parameters, so that the test of "never ends" does not wait 10 real seconds.

### F9 (medium, fixed): The list of changed tests and files is not complete

§5 says that scenarios show `Shop-1: …`. That is not the whole change:

- **Not always 1.** In `Work.feature`, files named `Shop-dialogue-2.md` and later become `Shop-2: …` and so on. `Chess: …` changes too.
- **Extent.** 58 lines of `Work.feature` in 14 rules name a work in this form. Works with only a stage stay as they are, so each line needs a look.
- **Steps with a fixed text.** `Work.steps.ts:215`, `:216`, `:478`, `:482` and `:516` build `Shop: ${…}` themselves.
- **`setUpClaude.test.ts`.** Lines 97, 119, 128, 134, 147-148 and 173 expect two parts and fixed buttons.
- **Packages without an engine.** `writePackage` in `setUpClaude.test.ts:28` writes none, so `keepBridgeCopy` would fail there if it reads the engine as it reads the licences today (`src/bridgeCopy.ts:26`). Check `writeBridge` in `test/support/bridgeProgram.ts` too.

Files missing in §2: `package.json` (if F1 is accepted), `src/wholeFile.ts`, `src/bridge/outside.ts`, `test/window/realVsCode.ts` with `observations.ts`, and the layout in `CLAUDE.md`.

The number itself is computed in two places already: `src/bridge/project.ts:37` and `src/spokenSignal.ts:11`. Use one shared function instead of a third copy.

### F10 (low, fixed): The bridge cannot import diagramResult.js as it is

§2 keeps the shared code in `src/editor/diagramResult.js`. Trial: a `.ts` file that imports it fails in the type check with TS7016, "implicitly has an 'any' type". Proposal: move the part without a page to `src/diagramResult.ts`, as with the other files that the editor and the host share.

### F11 (low, fixed): A search by lines finds blocks that the view does not draw

§3 says "closed fences at the top level", which is right for the view (`src/editor/diagrams.js:226-251`). The search in `ownDiagrams.check.ts` works by lines and differs. Trials: a block in a list item, in an HTML comment, or directly behind `<details>` is found by the search, but not drawn by the view. Over the 53 diagrams of the repository there is no difference.

Proposal: use `@lezer/markdown`, which `src/headings.ts:6` and `src/taskList.ts:2` use already. Also say that the word behind the fence ignores case, as in the view.

### F12 (low, fixed): The form of a reason does not fit faults without a line

§3 fixes `Line 42: <message>`. The example "never ends" in §5 has no line. A JSON error has no line of its own either, and the example gives it line 11. With two diagrams, Claude does not learn which one never ends. Proposal: each fault has a line. Without a better one it is the first line of source in the block.

### F13 (low, fixed): The hook can start without a shell

The command line of §3 goes through a shell. This costs about 67 ms for each edit in Git Bash, and a home folder with `$` or a backtick in its name breaks it. `src/bridge/command.ts` already refuses such paths for the command `wait`.

Simpler, if Claude Code supports it: `"command": "node"` with `"args": ["<path>", "check-edit"]`. Check first which version of Claude Code introduced `args`. If the form with a shell stays, use `pathForShells`, and say what happens when it gives nothing.

## Proposed changes to the spec

For F1, F2, F3, F6, F8, F11 and F12, in §3:

```diff
-- **Blocks.** Closed fences at the top level of the file. A block inside a longer fence is an example and is not checked.
-- **Lines.** A fault names the line in the file, not in the block. The warning about old syntax has no line. Its text quotes the old code, so the line is that of the quote, else the first line of the block.
-- **Included files.** `readInclude` of `src/includeFiles.ts` decides, with the folder of the Markdown file and the main folder of the project. So the check can read no more than the formatted view.
+- **Blocks.** Closed fences at the top level of the file, found with the Markdown parser of the formatted view. The word behind the fence ignores case. A block inside a longer fence, a list, a quote or HTML is not checked, because the view does not draw it.
+- **Old syntax.** Each text in the yellow warning box of PlantUML is a fault. The box is recognised by the form of its text, not by the word "deprecated", which can stand in a correct diagram.
+- **Lines.** Each fault names a line in the file, not in the block. A warning has no line. If it quotes the old code, the line is the first one that begins with the quote, else the first one that has it. A fault without any line gets the first line of source in the block.
+- **Included files.** `readInclude` of `src/includeFiles.ts` decides, with the folder of the Markdown file and the working tree that holds it: the nearest folder above with `.git`. Without one, only the folder of the file counts.
```

```diff
-The worker starts only if the file has a diagram.
-- **Time limit.** If a diagram takes more than 10 seconds, the worker is stopped. This diagram gets the fault "PlantUML did not finish in 10 seconds", as in the formatted view. The diagrams behind it are not checked.
+The worker starts only if the file has a diagram. It gets the version of the main program. If its own differs, the diagrams are not checked, and the answer asks for a new session.
+- **Limits.** If a diagram takes more than 10 seconds, the worker is stopped. This diagram gets the fault "PlantUML did not finish in 10 seconds", as in the formatted view. The diagrams behind it are not checked. The whole file gets at most 30 seconds. The worker has a limit for its memory. A diagram that exceeds it has a fault.
```

```diff
-- **Installing the hook.** The dialog of "Set up Claude Code" names it as a step of its own. Graspmark adds its entry, keeps all others, and writes the file with `replaceWhole`. If the entry is there, it does nothing.
+- **Installing the hook.** The dialog of "Set up Claude Code" names it as a step of its own, also when the other two parts are there. Graspmark inserts its entry into the text of the file, so every other character stays. It follows a link to the real file. If the file changed meanwhile, it reads again, at most 3 times, and then tells the user. It recognises its entry by the path of the bridge and `check-edit`. If the entry is there, it does nothing.
+- **The dialog with a changed skill.** If the hook or the connection is missing, the user can choose to keep the skill.
```

For F1, F4, F5 and F7, in §4:

```diff
-If the file changed between reading and writing, it reads again. The indentation stays as it was.
+If the file changed between reading and writing, it reads again. Indentation, line ends and a byte order mark stay as they were. If the settings cannot be used, the other steps still run.
-An error with `(JavaScript)` in the text is one of the stand-in, not of the diagram.
+An error with `(JavaScript)` and `TypeError` or `ReferenceError` is one of the stand-in. Any other one is a fault of the diagram. If one diagram has a fault and another was not checked, the file is refused, and the answer names both.
-- **Two windows or an interrupted copy:** the engine is copied before the bridge, so a new bridge always finds its engine.
+- **Two windows or an interrupted copy:** the engine, its emoji and its licence are copied before the bridge, so a new bridge always finds its engine. An old bridge can have a newer engine for a short time. If a file is missing or differs beside a current bridge, Graspmark copies it again.
+- **Removal:** the user guide says how to remove the entry from `settings.json`, before the user deletes `~/.graspmark`.
```

For F3, F5 and F7, in §5 (wording only proposed):

```diff
+      | @startuml\nskinparam handwritten true\nA -> B\n@enduml | refused: Line 12: 'skinparam handwritten' is deprecated            |
+      | @startuml\nA -> B: this syntax is deprecated\n@enduml  | accepted                                                            |
-      | a diagram that never ends                          | refused: PlantUML did not finish in 10 seconds                          |
+      | a diagram that never ends                          | refused: Line 11: PlantUML did not finish in 10 seconds                 |
```

```diff
+  Scenario: One diagram is wrong, and another one cannot be checked
+    Then the bridge refuses the file, and says which diagram was not checked
+
+Rule: Bridge.OwnCopyKept
+  Graspmark puts a copy of the bridge into the user's home folder, with the engine that checks the diagrams. (The rest of the rule stays.)
+
+  # New rows for "VS Code starts"
+      | a copy of version 0.5.10 without the engine | the bridge of Graspmark 0.5.10, with the engine |
+      | a copy of version 0.5.11 without the engine | a copy of version 0.5.11 without the engine     |
```

```diff
+      | a link to a file in another folder | the link stays, and the other file has the hook |
+      | the hook is missing, the rest is there | the hook is added, and no terminal opens    |
+
+  Scenario: The user has changed the skill, and the hook is missing
+    When the user chooses to keep the skill
+    Then the settings have the hook, and the skill is as it was
```

```diff
-- **Expected values that change:** in `Work.feature`, the scenarios in which a work has a question file show `Shop-1: …` instead of `Shop: …`. Only the number is added. The approval of this spec covers it.
+- **Expected values that change:** in `Work.feature`, each work with a question file shows the number of its file: `Shop-1: …`, `Shop-2: …`, `Chess-1: …`. Works with only a stage stay. Only the number is added. In `setUpClaude.test.ts`, the dialog has up to three steps. The approval of this spec covers both.
```

## Checked and fine

- The messages and lines in the examples of §5 are those of the real engine, also with CRLF and with empty lines before `@startuml`.
- An endless diagram can be stopped: the worker was gone 4 to 6 ms after the limit, and the main process went on.
- Worker, engine and one diagram took 0.18 to 0.25 s. This fits the expected 0.5 s for the whole hook.
- The order of the reasons in `reasonsAgainst` allows further reasons behind the present ones.
- The package already contains the engine, the emoji and the licence of the engine, so `.vscodeignore` needs no change.
- The slow tests give Claude Code a configuration folder of their own (`test/support/portableVsCode.ts:47`), so they do not touch the user's settings.
- The order of the works does not depend on the number.

## Not checked

- Node 18, macOS and Linux.
- The worker inside the real bundle `dist/bridge.js`, and over a real MCP connection.
- The hook in a real Claude Code, and since which version it knows `args`.
- Whether webpack reports TS7016 as well. Only `tsc` was tried.
- The blocks of F11 in a real formatted view. The comparison used its parser with a copy of its conditions.
- `writeBridge` and the files in `test/window/` were not tried with an engine, only read.
