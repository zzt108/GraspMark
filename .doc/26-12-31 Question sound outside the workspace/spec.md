# Specification: a sound for question files outside the opened folders

## 1. Context & Goal

The user works on several projects in one VS Code window and opens only the question files. Graspmark watches only the question files of the opened folders, so these stay silent ([request and cause](<001 No sound for another project.md>)).

**The goal:** a new round gives its sound wherever the question file lies.

Decided by the user on 2026-12-31:

- Graspmark also watches every question file that is on a tab.
- The extension keeps the list of question files, not the AI. The `graspmark` skill and its scripts do not change. This replaces an earlier decision of the same day (the skill keeps the list).
- Graspmark also reads the project list of Claude Code, so that the first question of a new project rings.
- In the long run Graspmark must not depend on Claude Code. That is an entry in the backlog, not part of this work.
- For a file outside the opened folders, only the user's value of `sound` counts.
- Graspmark does not watch folders outside the opened ones. It looks into them every few seconds (spec review F4).
- The `graspmark` skill keeps its sentence that the sound comes when VS Code has the project open, although it is narrower than the truth after this change.
- The spoken project name is a second feature with its own folder and PR, after this one.

## 2. Affected Files

| File | Change |
| --- | --- |
| `src/questionPlaces.ts` | new: the remembered files and the projects of Claude Code. Knows no VS Code |
| `src/questionBell.ts` | a window can leave a silent round out of the shared memory |
| `test/support/questionPlaces.test.ts` | new: the fast tests of `questionPlaces.ts` |
| `src/vsCodeQuestions.ts` | watches the opened folders, the tabs, the remembered files and the projects |
| `docs/user-guide.md`, `NOTES.md` | what rings, what Graspmark reads and stores |
| `package.json` | the text of the setting `sound` |
| `test/features/Sound.feature` and its steps | the rule of section 5 |
| `test/support/portableVsCode.ts`, `test/window/` | the test copies use a Claude Code folder of their own |
| `.doc/plans-issues.md`, `.doc/rules-overview.md`, `CLAUDE.md` | backlog entry (done), overview, layout |

## 3. Architecture & Data Flow

`vsCodeQuestions.ts` keeps one bell per file, as today. A file gets to its bell from four sources:

1. **Opened folders:** as today.
2. **Tabs:** every editor tab whose file is a question file (`window.tabGroups`), also a restored tab that is not loaded yet.
3. **Remembered files:** every question file that had a bell before. One small file per question file in a folder of its own in the extension's global storage (not `questions`), with the full path as content. All windows share it. An entry that cannot be used is written again.
4. **Projects of Claude Code:** the folders in `.claude.json` with `hasTrustDialogAccepted`. The file lies in `CLAUDE_CONFIG_DIR` when VS Code has that variable, else in the home folder. Graspmark looks at the root of each project, at `.doc/`, and at the user's `graspmark.questions.folder`, without subfolders. A value of `folder` that the skill refuses does not count, and the value is read at each look. The list is read at the start and again when the file changes. If a read fails, the last good list holds, and Graspmark reads again. A project that leaves the list stays until the window closes.

Outside the opened folders Graspmark looks every 3 seconds: which question files are there, and whether their time or size has changed. It does not watch these folders, because a watcher on `.doc` stops Windows from renaming the project. The first find of a file counts as "at the start", whenever it happens. Only a changed file counts as a change.

A remembered file is forgotten at the start when its folder does not exist any more. A remembered file that cannot be read is tried again each second, as any question file (backlog).

Every path gets the same form before it is compared or remembered: that of `Uri.file(path).fsPath`, compared in small letters.

When the window closes, the looking and the listening to tabs end, and nothing starts any more.

The memory of rounds does not change, so a round gives one signal, also with several windows.

**The setting `sound`:** for a file in an opened folder as today. For a file outside, the user's value only, because VS Code would give the value of the window's own project. If that value is `off`, the window does not write the round into the shared memory, so that it cannot silence a window that has the project open.

## 4. Edge Cases & Risks

- **VS Code is closed:** no sound, as today.
- **The first start after the update:** each waiting round in any of these places gives one sound. On the user's computer these are three files today, so sounds can overlap once.
- **Several windows:** all watch the same places. One signal; with `twice` every window can play the wake-up sound.
- **`.claude.json` is missing or has another form:** source 4 gives nothing, silently. The others work.
- **`.claude.json` cannot be read for a moment:** the last good list holds.
- **The project and the user have different values of `sound`, in two windows:** the window that sees the round first decides. With `off` in the project the round is usually silent everywhere. With `twice` in the project and `once` for the user, the signal of the other window can come first, and the 12 seconds are lost.
- **A drive that is not connected at the start:** its files stay remembered.
- **Not on Windows, or in a remote window:** Graspmark does not look outside the opened folders, because no sound can come there.
- **`.claude.json` changes often:** only the set of project folders is compared.
- **A path that begins with two slashes or backslashes**, in either list: ignored. A question file there rings while it is on a tab, and is not remembered. A network drive with a letter cannot be told from another drive.
- **A project without a `.doc` folder yet:** the folder can come later, with its first question.
- **A custom `folder` setting of one project** (not of the user): found only by sources 1 to 3.
- **A linked worktree, or a subfolder of a repository:** the question file lies in the main working tree. Source 4 finds it when Claude Code has that folder in its list too, else sources 1 to 3.
- **`CLAUDE_CONFIG_DIR` is set only in a shell:** VS Code does not see it, so source 4 reads the file in the home folder.
- **A file reached through a junction or a `subst` drive** counts as another file and can ring once more.
- **A sound outside the opened folders** can come about 3 seconds later than one inside.
- **Privacy:** of `.claude.json` only the project paths are used. It holds account data: nothing of it is stored or logged. No text of a question file is stored.
- **Restricted Mode** of the window: the extension does not run.

The change touches files on disk and the order of events, so the spec review (Phase 1b) follows.

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Examples (input → expected) | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `Sound.WatchedFiles` | New | below | none | `Sound.feature` |

```gherkin
Rule: Sound.WatchedFiles
    Graspmark gives the sound for a question file in an opened folder, on a tab, in a project of Claude Code, or one
    that it has seen before, so that no question of another project is missed.
```

| Where the question file is | Expected |
| --- | --- |
| outside the opened folders, on a tab | sound |
| outside, not on a tab, seen before | sound |
| outside, never seen, in a project of Claude Code | sound |
| outside, never seen, in no project of Claude Code | no sound |
| in an opened folder, on a tab and in a project of Claude Code | one sound |
| VS Code starts, on a tab that is not loaded yet, a round waits | sound |
| a project of Claude Code on a network share | no sound |
| a project that the user has not trusted in Claude Code | no sound |
| `.claude.json` is broken, the file is on a tab | sound |
| a seen file whose folder is gone | no sound, it is forgotten |
| outside, `sound` is `off` for the user | no sound |
| a project joins the list while VS Code runs, then its first question comes | sound |
| `.doc` comes later, together with the first question | sound |
| `.claude.json` breaks while VS Code runs, then a listed project gets a question | sound |
| a project stands in the list twice, with other letters | one sound |
| in the user's `folder` of a listed project | sound |
| an answered file is found later, then the user empties the done box | no sound |
| the user has `off`, the project `twice`, and a second window is open | the window with the project gives the signal |

The choice of files, the "found before" and the choice of the `sound` value are functions without VS Code. They run with the fast tests and the false player; the home folder and the environment are arguments, so no fast test reads the real `.claude.json`. Three rows are `@slow`, with `sound` `off` and a look at the remembered files (with `off` a round of a file outside is not written into the memory): a tab outside, a restored tab, and a listed project.

**Guided manual check:** in the test copy of VS Code with one folder open, with a test `.claude.json`. (1) A round in a question file of another folder, on a tab: the signal comes. (2) A first round in a listed project, the file not open: the signal comes.

## 6. Diagrams

```plantuml
@startuml
!include ../style.puml
rectangle "Opened folders (today)" as F
rectangle "Tabs (new)" as T
rectangle "Files seen before (new)" as S
rectangle "Projects of Claude Code (new)" as C
rectangle "One bell per question file (unchanged)" as B
rectangle "One signal per round" as O
F --> B
T --> B
S --> B
C --> B
B --> O
B ..> S : remember
@enduml
```
