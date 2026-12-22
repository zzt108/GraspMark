# Review: Test safety net (Milestone 0a)

Phase 4, 2026-12-22. Scope: `git diff main..HEAD` (5 commits, up to `4cd1425`) against `spec.md`.

## 1. Summary and verdict

**After the follow-ups (section 6): R1, R2, R4 and R5 are fixed, R3 is in the backlog. The rest of this section describes the state before them.**

**Good to close after two small fixes (R1, R2).** The safety net does what the specification asks: it is green on today's program, it reproduces the old baseline exactly, and it notices a broken program. No major finding.

The weak spot is one kind of breakage: when edits no longer reach the document at all, the run is red, but only with a time limit message that names no rule (R1).

| Check run in this review | Result |
| --- | --- |
| `npm test` (builds the extension and the probe) | Exit code 0, 237 of 237 passed, 35 known failures, 27 s for the tests. Same as recorded in `todo.md` |
| `npm run test-compile` (original build) | Works |
| Files under `src/`, `ckeditor5-build-markdown/`, the 25 old samples and `roundtrip-baseline.json` | No change on the branch |
| The 25 original samples against `roundtrip-baseline.json`, exact text | 25 of 25 equal |
| Sample files, examples in `RoundTrip.feature`, entries in `editor-text.json` | 36 each, same names |
| Byte order mark in the VS Code half | Not sent to the page, kept in the file |
| Working tree after the runs | Clean, no temporary folder and no VS Code process left |

Three trials in copies outside the repository, `rules` project, copies deleted afterwards:

| Trial | Result |
| --- | --- |
| `applyEdit` skipped, harness as committed | Red, but no test ran: "VS Code did not finish within 120000 ms" (R1) |
| The page posts its text right after opening (`suppressNextDataChangeEvent` off) | Red as it should be: `File.OpenCloseUnchanged`, and `File.EditReachesFile` reports "Repaired" |
| A record entry without an example, and a sample without an example | The entry turned the run red. The sample was not noticed (R2) |

Guided manual check: none, as agreed in `spec.md` section 5, because the program does not change.

## 2. Spec compliance

- [x] One command, `npm test`, checks the 8 rules and gives one result
- [x] Today's failures are recorded and keep the run green only while they stay the same; one unit test per line of the table
- [x] No file of the program is touched
- [x] Separate npm package with exact versions; `engines.node` is `>=24.5 <25`
- [x] Project `meta` starts neither VS Code nor a browser
- [x] Browser half: committed editor, unchanged init script, real keyboard, full log values
- [x] VS Code half: unchanged provider, real window for opening and closing, stand-in panels disposed
- [x] Old observations and the old probe are deleted first; a harness error is never judged or recorded
- [x] Recording order, one place that writes, both files unchanged after an error (by reading the code; not run again here)
- [x] Entries and `@defect` rules match, checked by a unit test
- [x] 11 new samples; `no-final-newline` moved to `RoundTrip.StyleKept`
- [x] Two runs in a row give the same result
- [ ] Sabotage check: skipping `applyEdit` turns rules red only with a shortened time limit, which is not the committed state (R1)
- [ ] `spec.md` describes the result (R4)

Not checked: a clean checkout with `npm ci` in both folders and a fresh browser and VS Code download.

## 3. Findings

### R1 (medium): when no edit reaches the document, the run names no rule

- Where: `CHANGE_LIMIT_MS = 10000` in `test/probe/hostCode.ts`, `RUN_LIMIT_MS = 120000` in `test/support/runProbe.ts`.
- 39 edits go through the host code one after the other. If none arrives, each waits 10 s, about 390 s together, but VS Code is stopped after 120 s. No observation is written and no test runs.
- Seen in the trial above. `todo.md` task 11 says openly that the limit was shortened for its own trial.
- Why it matters: this is the breakage Milestones 0b and 1 are most likely to cause, and the message points to VS Code instead of the rule.
- Fix: a limit of 2 s per edit keeps all waits together at about 80 s. Repeat the sabotage with the committed values.

### R2 (minor): a sample without an example is ignored

- Where: `test/support/samples.ts` reads the folder, `RoundTrip.feature` lists the examples by hand; nothing compares them.
- A new file in `test/samples/roundtrip/` that is missing from the feature file gives a green run, as if it were tested. Today all 36 are listed.
- Fix: one unit test in `meta`: sample files, examples and entries of `editor-text.json` have the same names.

### R3 (minor): nothing checks the types of the test code

- Vitest removes the types without checking them, only `test/probe/` is compiled, and `npm run lint` is broken in the original. A wrong type in the steps or the support code stays unnoticed.
- Fix: TypeScript as a dependency of `test/`, a `tsconfig.json` and a `typecheck` script. This is a new package, and it fits Milestone 0b, which repairs the build and the lint.

### R4 (minor): `spec.md` is behind the result

- Section 5 still says "Nothing has been run against these rules yet" and "today's result not known yet" for the 11 samples. `no-final-newline` is not in the table of `RoundTrip.StyleKept`.
- Section 2 does not list `probe/hostCode.ts`, `realWindow.ts`, `logCapture.ts`, `wait.ts`, nor `support/allScenarios.ts`, `editorTexts.ts`, `knownFailureReporter.ts`, `observed.ts`, `paths.ts`, `records.ts`, `samples.ts`.
- The split itself is fine: each file has one job.

### R5 (nit): a VS Code that fails to start gives no reason

- `startVsCode` uses `stdio: 'ignore'`, so only the exit code is reported.
- Fix: keep the error output and add its end to the message.

### Looked at, no finding

- **Leaks:** pages, browser, panels, listeners and the temporary folder are released, also after an error. Only a VS Code process started by a run that is interrupted by hand can stay behind (by reading the code).
- **"Nothing happens" checks:** the fixed waits of 1 s are the two that the specification accepts.
- **Privacy:** failures of the log rule do not print the captured lines, and the probe keeps document text out of the logs of the test copy.

## 4. Recommended follow-ups

| Finding | Proposal |
| --- | --- |
| R1, R2 | Fix now: small, and both protect the next milestone |
| R4 | Fix now, together with them: text only |
| R3 | Backlog, Milestone 0b |
| R5 | With R1, same file |

## 5. As built

### Parts

```plantuml
@startuml
package "Judge (Vitest)" {
  [Steps]
  [Known failure check] as Check
  [Reporter]
}
package "Browser half" {
  [Editor page] as Page
}
package "VS Code half" {
  [Probe starter] as Starter
  [Probe]
  [Original host code] as Host
}
database "test/records" as Records
file "observations.json" as Seen

Starter --> Probe : starts VS Code once
Probe --> Host : real documents
Probe --> Seen
Steps --> Page : real keyboard
Steps --> Seen
Steps --> Check
Check --> Records : reads
Reporter --> Records : writes, only when recording
note right of Reporter : Not in the spec by name:\nthe one place that writes and counts
@enduml
```

### When edits no longer reach the document (R1)

```plantuml
@startuml
participant "Probe starter" as Starter
participant "Probe" as Probe
participant "Host code" as Host
participant "Rules" as Rules

Starter -> Probe : start, limit 120 s
loop 39 edits
  Probe -> Host : posted text
  Probe -> Probe : wait up to 10 s
end
Starter -> Probe : stopped after 120 s
note over Starter, Rules : Deviation: the run is red,\nbut no rule is checked or named
@enduml
```

## 6. Re-review after the follow-ups (2026-12-22)

Scope: the uncommitted changes for `todo.md` tasks 13 to 16. No file of the program changed.

| Finding | Status | Checked by |
| --- | --- | --- |
| R1 | Fixed | `applyEdit` skipped in a copy, committed limits: VS Code ended by itself after 100 s (limit now 180 s), 87 of 164 steps red, five rules named |
| R2 | Fixed | An additional sample in a copy turned both new unit tests red |
| R3 | Backlog, Milestone 0b | |
| R4 | Fixed | Counts in `spec.md` agree with `known-failures.json`: 25 of 31 and 5 of 5 |
| R5 | Fixed | A missing probe file in a copy: the message now holds "Cannot find module" with the path |

`npm test`: exit code 0, 239 of 239 passed (2 new unit tests), 35 known failures as before. No new finding.
