# Check of diagrams without a skill

## 1. Context & Goal

Claude writes PlantUML with errors or with old syntax when it does not load the `plantuml` skill, and the user sees it first. A program now checks the diagrams. Claude gets a text only if something is wrong, so a correct diagram costs no tokens.

Agreed (user, 2027-01-02):

- `hand_over` checks the diagrams of a question file, and refuses the file if one is wrong.
- A hook of Claude Code checks each Markdown file after `Write` and `Edit`. "Graspmark: Set up Claude Code" installs it.
- Old syntax counts as an error: every text in the yellow warning box of PlantUML, not only the lost colour.
- No separate MCP tool.
- Strategy, registry and adapter as patterns, so that Mermaid can follow.
- The page "Work" shows the number of the question file behind the name of the project.

Found in a trial (2027-01-02, Node 24, engine 1.2026.10): the engine in `dist/diagramEngine.js` runs without a browser, with about 50 lines in the place of the browser. Loading takes 0.14 s, and all 54 diagrams of the repository take 1.1 s. It found a syntax error, old syntax, a missing include and broken JSON. It also draws `salt`, `mindmap`, `gantt` and emoji.

Not part of this feature: a check of Mermaid, a check whether a drawing is readable, and the dashboard (backlog).

## 2. Affected Files

New:

- `src/bridge/diagrams/findDiagrams.ts`: the diagram blocks of a Markdown text
- `src/bridge/diagrams/checkers.ts`: the registry and the type of a checker
- `src/bridge/diagrams/plantUml.ts`: the checker for PlantUML
- `src/bridge/diagrams/browserStandIn.ts`: what the engine needs of a browser
- `src/bridge/diagrams/checkFile.ts`: checks a file in a worker thread, with the time limit
- `src/bridge/diagrams/diagramLines.ts`: the lines that Claude gets, for `hand_over` and the hook
- `src/bridge/claudeCode/editHook.ts`: the adapter for the hook
- `src/claudeHook.ts`: puts the hook into the settings of Claude Code
- `src/questionNumber.ts`: the number in the name of a question file, in the place of the two copies in `src/bridge/project.ts` and `src/spokenSignal.ts`
- `src/diagramResult.ts`: reads the answers of PlantUML. It moves here from `src/editor/diagramResult.js`, because the editor and the bridge share it.

Changed:

- `src/bridge/main.ts` (command `check-edit`, start of the worker), `src/bridge/handOver.ts`, `src/bridge/answers.ts`, the description of `hand_over` in `src/bridge/server.ts`
- `src/bridgeCopy.ts` (engine, emoji and licence go into `~/.graspmark/bridge`), `src/wholeFile.ts` (tells whether it has written), `src/setUpClaude.ts`
- `src/bridge/git.ts` (the nearest folder with `.git`), `src/questionRound.ts` (the reasons that come alone)
- `scripts/editorBuild.ts`, `scripts/licences.ts`, `NOTES.md` (the moved file, and the licence of `jsonc-parser`)
- `src/editor/diagrams.js` and the other users of `diagramResult.js`, `test/support/ownDiagrams.check.ts` (uses the same functions), `test/support/diagramResult.test.ts`
- `package.json`, `package-lock.json`: `jsonc-parser` 3.3.1 (MIT), with its licence text in the package
- `src/works.ts`, `src/workPage.ts`, `src/workPicture.ts` (the number)
- `docs/user-guide.md`, `claude-plugin/skills/graspmark/SKILL.md` (Graspmark checks the diagrams; a step of a manual check names the window or panel with the result; why a path in a "Run" block is written in full)
- `test/features/Bridge.feature`, `Setup.feature`, `Work.feature`, their steps, unit tests in `test/support/` (among them `setUpClaude.test.ts`, `bridgeProgram.ts`), `.doc/rules-overview.md` (generated)
- `CLAUDE.md` (the layout; not in Git)

## 3. Architecture & Data Flow

- **Strategy.** `DiagramChecker` has one method: it takes the source and a reader for included files, and gives `ok`, a fault (`line?`, `text`) or `notChecked` (`reason`). PlantUML is the first one. No base class.
- **Registry.** One table from the word behind the fence to its checker: `plantuml`, `puml`. A block with another word is not checked.
- **Adapter for the browser.** `browserStandIn.ts` offers only the functions that the engine calls. Sizes of texts are estimates, because only the errors count, not the drawing.
- **Adapter for Claude Code.** `editHook.ts` reads the JSON of the hook from the standard input, takes `tool_input.file_path`, and writes the faults for Claude. The checker knows nothing of Claude Code. Everything that is special to it is here and in `claudeHook.ts`.
- **Blocks.** Closed fences at the top level of the file, found with the Markdown parser of the formatted view (`@lezer/markdown`). The word behind the fence ignores case. A block inside a longer fence, a list, a quote or HTML is not checked, because the view does not draw it.
- **Old syntax.** Each text in the yellow warning box is a part of a fault; several warnings are several faults. The box is recognised by its two colours, its border and the form of its text (`x="10"`, size 10, monospace), not by the word "deprecated", which can stand in a correct diagram.
- **Lines.** Each fault names a line in the file, not in the block. A warning has no line. If it quotes the old code, the line is the first one that begins with the quote, else the first one that has it. A fault without any line gets the first line of source in the block, and so does a warning that quotes only a sign such as `{`.
- **Included files.** `readInclude` of `src/includeFiles.ts` decides, with the folder of the Markdown file and the working tree that holds it: the nearest folder above with `.git`. Without one, only the folder of the file counts.
- **Worker thread.** The engine changes global names, writes names of files to the console, and can run without end. It runs in a worker thread whose console is silent, because the standard output of the bridge belongs to the protocol. It starts with `stdout` and `stderr` of its own, which nobody reads. `main.ts` asks first whether it runs as a worker. The worker starts only if the file has a diagram. It gets the version of the main program. If its own differs, because Graspmark was updated during the session, the diagrams are not checked, and the answer asks for a new session.
- **Limits.** If a diagram takes more than 10 seconds, the worker is stopped. This diagram gets the fault "PlantUML did not finish in 10 seconds", as in the formatted view. The diagrams behind it are not checked. The whole file gets at most 30 seconds; what is left then is not checked. The worker has a limit of 1 GB for its memory; a diagram that exceeds it has a fault. The limits are parameters, so that a test does not wait for them.
- **`hand_over`.** The faults are further reasons of `refused`, in the form `Line 42: <message of PlantUML>`. At most 10, then `and 3 more`. The other reasons come first, and two of them still come alone. If one diagram is wrong and another was not checked, the file is refused, and the answer names both.
- **The hook.** An entry under `hooks.PostToolUse` in `settings.json` of Claude Code, with the matcher `Write|Edit` and the command `node` with the `args` `<home>/.graspmark/bridge/bridge.js` and `check-edit`, so no shell runs. Claude Code knows `args` since version 2.1.139. Its `timeout` is 60 seconds. Exit code 2 and the faults on the standard error: Claude Code gives them to Claude. Exit code 0 without a text: nothing to say. Exit code 1: the check did not run.
- **Installing the hook.** The dialog of "Set up Claude Code" names it in one line, also when the connection and the skill are there. `jsonc-parser` inserts the entry into the text of the file, so every other character stays. Graspmark follows a link to the real file. If the file changed meanwhile, it reads again, at most 3 times, and then tells the user. It recognises its entry by the path of the bridge and `check-edit`. If the entry is there, it does nothing.
- **The dialog with a changed skill.** If the hook or the connection is missing, the user can choose to keep the skill.
- **Text of the dialog (user, 2027-01-02, manual check).** Two setup steps (connection, skill), then as third what the user gets: the page "Work". The check of diagrams is one line after "Also:". The text about the page names no harness, because others than Claude Code can connect.
- **Number of the question file.** `GraspMark-dialogue.md` is 1, `GraspMark-dialogue-2.md` is 2. The page, its picture and the list of works without progress show `GraspMark-1: Diagram check`. A work without a question file has no number. The order of the works stays.

## 4. Edge Cases & Risks

- **The settings of Claude Code are the user's file.** If it is no valid JSON (also because of a comment), or `hooks` has an unknown form, Graspmark changes nothing and says so. It fills an empty file. Indentation, line ends and a byte order mark stay as they were. If the settings cannot be used, the other steps still run.
- **The check fails** (the engine is missing, or asks the stand-in for a function that it does not have): the file passes. `hand_over` says in its answer that the diagrams were not checked, and why. The hook ends with 1, which Claude Code shows to the user, not to Claude. An error with `(JavaScript)` and `TypeError` or `ReferenceError` is one of the stand-in. Any other one is a fault of the diagram.
- **A new version of the engine** can need more of the browser. A test checks all diagrams of the repository with the stand-in and compares the result with that of the formatted view. It also has a sprite, `<math>`, JSON, YAML, a mind map, WBS, Gantt, a timing diagram and a `!theme`, and one old form of each kind that PlantUML warns about in the examples.
- **What only this engine cannot draw (user, 2027-01-02).** The engine has no library of PlantUML and no network, it lacks some kinds of diagrams, such as ditaa, and it refuses a very large drawing. The hook also runs in projects where another program draws the diagrams, and there Claude would "repair" a correct one. So the checker marks such a fault, and the hook leaves it out. `hand_over` still refuses the file, because the user reads it in Graspmark. The price: if the user reads another file in Graspmark, Claude does not learn that such a diagram shows only as source there. The hook also stays silent about a wrong name of a library, a missing archive of `!import`, and an error behind the include of a library, because without the libraries it cannot tell them from a correct diagram. It still reports some rare correct ones: a sprite from an SVG file, a comment in front of `@startditaa`, and an included file that is outside of the working tree, larger than 1 MB or named with its drive.
- **An old fault in a file:** the hook reports it after each edit of the file, also when Claude has changed something else.
- **Files written by a shell command** do not start the hook. A question file is still checked by `hand_over`.
- **The hook runs for all projects,** because it is in the settings of the user. Measured start of the bridge: about 0.15 s for each edited Markdown file. Expected with a diagram: 0.5 s. For other files it ends after reading the path, which costs the same start.
- **Two windows or an interrupted copy:** the engine, its emoji and its licence are copied before the bridge, so a new bridge always finds its engine. An old bridge can have a newer engine for a short time. If a file is missing or has other content beside a current bridge, Graspmark copies it again. A newer copy stays as it is. The folder grows by about 5.5 MB.
- **Claude Code before 2.1.139** ignores `args`, and the hook would fail. The user guide names the version.
- **Users of today** learn of the new step from the user guide and the text of the release. No message in VS Code.
- **Removal:** the user guide says how to remove the entry from `settings.json` before the user deletes `~/.graspmark`.
- **Privacy:** a fault can quote a piece of the diagram. It goes only to Claude, which has just written the text. Graspmark writes it into no log. Claude Code can keep the output of a hook in its own transcript.
- **Names:** two works of one project can have the same number only if one of them has ended.
- **Licence:** the engine is in the package already. The open point about EPL in the backlog also holds for the copy.
- **Node 18:** the bridge is built for it. The engine was tried only with Node 24.

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Feature file |
|---|---|---|
| Bridge.DiagramsChecked | New | `Bridge.feature` |
| Bridge.EditChecked | New | `Bridge.feature` |
| Bridge.OwnCopyKept | Changed: the copy has the engine too | `Bridge.feature` |
| Setup.HookInstalled | New | `Setup.feature` |
| Work.FileNumbered | New | `Work.feature` |

No open questions.

```gherkin
Rule: Bridge.DiagramsChecked
  Before a question file opens, the bridge checks its PlantUML diagrams. If a diagram has an error or uses old syntax, the file does not open, and Claude learns the line and the message of PlantUML. So Claude repairs the diagram before the user sees it. If the check itself does not work, for example because its engine is missing, the file opens, and Claude learns that nothing was checked.

  # The diagram begins in line 10 of the file, so its first line of source is line 11.
  Scenario Outline: The file has a diagram
    Examples:
      | diagram                                            | answer                                                                  |
      | @startuml\nA -> B: Hi\n@enduml                     | accepted                                                                |
      | @startuml\nA -> B: Hi\nthis is no plantuml\n@enduml | refused: Line 13: Syntax Error? (Assumed diagram type: sequence)        |
      | @startuml\nstart\n#FFE08A:text;\nstop\n@enduml      | refused: Line 13: This syntax is deprecated and the color is ignored    |
      | @startuml\nskinparam handwritten true\nA -> B\n@enduml | refused: Line 12: 'skinparam handwritten' is deprecated            |
      | @startuml\nA -> B: this syntax is deprecated\n@enduml | accepted                                                              |
      | @startuml\n!include missing.puml\nA -> B\n@enduml   | refused: Line 12: cannot include missing.puml                           |
      | @startuml\n!include <C4/C4_Container>\nA -> B\n@enduml | refused: Line 12: cannot include <C4/C4_Container>                 |
      | @startjson\n{ "name": \n@endjson                   | refused: Line 11: Your data does not sound like JSON data               |
      | a wrong diagram inside a longer code block         | accepted                                                                |
      | a wrong block with the language mermaid            | accepted                                                                |
      | a diagram that never ends                          | refused: Line 11: PlantUML did not finish in 10 seconds                 |

  Scenario: Two diagrams are wrong
    Then the bridge refuses the file with two reasons, one for each diagram

  Scenario: One diagram is wrong, and another one cannot be checked
    Then the bridge refuses the file, and says which diagram was not checked

  Scenario: The engine is missing
    Then the bridge accepts the file, and says that the diagrams were not checked

Rule: Bridge.EditChecked
  After Claude has written a Markdown file, the hook of Graspmark checks the PlantUML diagrams of the file. Claude gets a message only if a diagram is wrong, so a correct diagram costs no tokens. A diagram that only Graspmark cannot draw, for example with a library of PlantUML, counts as correct here, because the project may use another program for its diagrams.

  Scenario Outline: Claude Code has written a file
    Examples:
      | file                               | Claude gets                                                        |
      | spec.md with a correct diagram     | nothing                                                            |
      | spec.md with a wrong diagram       | the path, the line and the message                                 |
      | spec.md with old syntax            | the path, the line and the message, with the new form of the code  |
      | spec.md with the library C4        | nothing                                                            |
      | spec.md with C4, then a wrong one  | the path, the line and the message                                 |
      | spec.md with a web address         | nothing                                                            |
      | spec.md with a missing file        | the path, the line and the message                                 |
      | spec.md without a diagram          | nothing                                                            |
      | main.ts with a wrong diagram       | nothing                                                            |
      | spec.md that was deleted meanwhile | nothing                                                            |

Rule: Bridge.OwnCopyKept
  Graspmark puts a copy of the bridge into the user's home folder, with the engine that checks the diagrams. An older Graspmark never replaces a newer copy, and if the copying is interrupted, the old copy still works.

  # New rows. The other examples stay.
  Scenario Outline: VS Code starts
    Examples:
      | copy                                        | then                                            |
      | a copy of version 0.5.10 without the engine | the bridge of Graspmark 0.5.10, with the engine |
      | a copy of version 0.5.11 without the engine | a copy of version 0.5.11 without the engine     |

Rule: Setup.HookInstalled
  "Graspmark: Set up Claude Code" adds the hook that checks diagrams to the settings of Claude Code, after the user has agreed. Everything else in these settings stays as it was. If Graspmark cannot read the settings, it changes nothing and tells the user.

  Scenario Outline: The user presses "Set up"
    Examples:
      | settings of Claude Code            | then                                       |
      | no file                            | a file with the hook                       |
      | other settings, no hooks           | the same settings and the hook             |
      | another hook for the same event    | both hooks                                 |
      | the hook is there                  | unchanged, and the dialog does not name it |
      | an empty file                      | a file with the hook                       |
      | no valid JSON                      | unchanged, and the user gets a warning     |
      | a link to a file in another folder | the link stays, the other file has the hook |

  Scenario: Only the hook is missing
    Then the dialog names only the hook, and no terminal opens

  Scenario: The user has changed the skill, and the hook is missing
    When the user chooses to keep the skill
    Then the settings have the hook, and the skill is as it was

  Scenario: The user presses "Cancel"
    Then the settings are unchanged

Rule: Work.FileNumbered
  The page "Work" shows the number of the question file behind the name of the project. So the user knows which file belongs to a work. The first file has no number in its name and counts as 1.

  Scenario Outline: A work has a question file
    Examples:
      | question file          | the page and its picture show |
      | Shop-dialogue.md       | Shop-1: Export to PDF         |
      | Shop-dialogue-2.md     | Shop-2: Export to PDF         |
      | none, only a stage     | Shop: Export to PDF           |
```

- **Expected values that change:** in `Work.feature`, each work with a question file shows the number of its file: `Shop-1: …`, `Shop-2: …`, `Chess-1: …`. Works with only a stage stay. Only the number is added. In `setUpClaude.test.ts`, the dialog has up to three steps and the line about the check, and "set up already" also needs the hook. The approval of this spec covers both.
- **Unit tests:** `findDiagrams` (line ends, fences, line numbers), the entry in the settings (indentation, a file that changes meanwhile).
- **One test for the real engine:** all diagrams of the repository, without the worker. Fault that it finds: a new engine needs more than the stand-in offers.
- **Runs:** `npm test`, `npm run test:skill`, `npm run lint`. Before the PR is ready: `npm run test:all`.
- **Manual check:** two steps in the test copy. "Set up Claude Code" names the check. Then Claude Code writes a file with an old colour, and Claude gets the message. Claude Code runs with a configuration folder of its own, so the user's settings stay as they are. If this needs a sign-in, the user decides how to go on.

## 6. Diagrams

```plantuml
@startuml
!include ../style.puml
left to right direction
rectangle "hand_over" as H
rectangle "Hook of Claude Code\n(adapter)" as K
rectangle "Find the diagrams\nin the file" as F
rectangle "Table: language to checker\n(registry)" as R
rectangle "Worker thread, 10 s" {
  rectangle "PlantUML checker\n(strategy)" <<complete>> as P
  rectangle "Stand-in for the browser\n(adapter)" as B
}
rectangle "Mermaid checker, later\n(strategy)" <<planning>> as M
H --> F
K --> F
F --> R
R --> P
R --> M
P --> B
@enduml
```

```plantuml
@startuml
!include ../style.puml
actor Claude
participant "Claude Code" as CC
participant "Graspmark check" as G
participant "PlantUML" as P
Claude -> CC : writes spec.md
CC -> G : hook, with the path
alt no diagram
  G --> CC : nothing
else
  G -> P : each diagram
  alt all correct
    G --> CC : nothing
  else a fault
    G --> CC : line and message
    CC --> Claude : line and message
    Claude -> CC : repairs the diagram
  end
end
@enduml
```
