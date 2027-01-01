# The page "Work": the design options and the critic

Facts: [facts.md](facts.md). Result: [spec.md](spec.md).

## The sketches

The user picked E on 2027-01-01, and two additions in round 2.

| Sketch | Idea | Outcome |
| --- | --- | --- |
| A | a panel in the side bar of Graspmark, turned off by default, filled by `dwf` | not picked |
| B | an extension of its own beside `dwf` | not picked |
| C | a panel in Graspmark that any program can fill, through a public format | not picked |
| D | only one line in the status bar | not picked as the whole solution, but its text opens the page (round 2) |
| E | a Markdown page that Graspmark shows | **picked** |

Claude had recommended A, B and C for the critics. The user picked only E, so only E was examined.

Decisions that came with it: Graspmark does not use `dwf`. Claude tells the stage and the file with the tasks, and Graspmark counts the tasks.

## The critic (one round, a fresh subagent)

No fatal flaw. Each finding was checked against the code.

| Severity | Finding | Result |
| --- | --- | --- |
| serious | A work without a question can never be ended | `progress` gets `done`, which deletes its record. `finish` deletes it too |
| serious | The list of quiet works grows for ever | a work without a sign for 30 days is not shown |
| serious | Claude can forget to call `progress`, and then the page shows an old stage | the page shows when the stage was told. The answers of `take` and `place` remind Claude. A change of the file with the tasks counts as a sign. The risk that remains is in `spec.md` §4 |
| serious | The name of the project is only there as a hash | does not hold: the name of the question file begins with the name of the project (`src/bridge/project.ts`) |
| serious | `readOnly` in the page means today that the first text has not arrived | the page gets a state of its own for it |
| minor | One record of a newer form can empty the whole page | each record is read on its own |
| minor | The looks `new`, `due`, `written` and `over` have no place on the page | table in `spec.md` §3 |
| minor | The 7 days pass without any change of a file | the age is computed again at each look |
| minor | The file with the tasks can lie in a linked working tree | allowed |
| minor | Two sessions use the same name | the last one wins |
| minor | Work that runs with the scripts is never shown as "Claude's turn" | stays, named in `spec.md` §4 |
| minor | Looking every 3 seconds costs time | only changed files are read |

The second critic round of `bs-shortlist`, on the repairs alone, did not run. The spec review (Phase 1b) is mandatory here and covers the repairs.

## The test readers (2027-01-01)

The user did not understand the name "Quiet" in the question file, so the section is now called "No progress for more than 7 days". Subagents without any knowledge of the project read the brief (two rounds) and the rules (two rounds). They had to guess what a work is, what counts as activity, from when the 30 days count, and what happens to finished works. The texts say this now.
