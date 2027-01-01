# Facts: a panel with the state of the workflow

Collected on 2027-01-01 by reading the code and by running `dwf` 0.1.6 on Windows. Nothing here is a decision unless it says so.

## Requirement

Backlog, 2026-12-29, high priority (user): "A panel shows the phase, the progress, the next task and the question that waits. It only shows what another program finds out, and has no logic of its own." Graspmark is a public product, and `dev-workflow` is the user's own process. So the panel can be turned off, or is an extension of its own.

## What `dwf status --json` gives

- One object: `feature` (`name`, `path`), `phase` (`possible`: a list, `text`: an English sentence), `tasks` (`done`, `total`, `next`: `title` and `line`, or `null`; the whole entry is `null` without a countable `todo.md`), `findings` (`file`, `open`, `null` if they cannot be counted), `pullRequest` (`result`, `number`, `state`), `skill`, `notes`, `notDone`. The comment in its source says: "The keys are fixed: other programs read them."
- Without an active feature: `{ "command": "status", "error": { "message", "features" } }`.
- Exit code 0: all done. Exit code 2: an error, **or** a good report with something in `notDone`. So the code alone does not say if the output can be used.
- It has no version number of its format in the JSON.
- It works on the current branch of one folder. It knows nothing of question files.
- It starts `git`, and `gh` (network, time limit 5 seconds) when the branch changed the feature folder.
- Times measured: 0.8 to 0.9 s without an active feature, 1.4 to 1.5 s with one and with `gh`.
- 14 other projects of the user tried: 3 gave a feature (Civ7, Flux, Unciv), 1 "More than one feature folder fits", 10 "No active feature".
- It is private, not published on npm, and tried only on Windows. On Windows it is `dwf.cmd` in the npm folder of the user. Node starts a `.cmd` file only through a shell.

## What Graspmark already has

- It knows the question files: of the opened folders (a watcher), on tabs, remembered ones, and those in the trusted projects of Claude Code (looked at every 3 seconds, only on Windows and only for the sound): `src/vsCodeQuestions.ts`, `src/questionPlaces.ts`.
- `src/stateLine.ts` reads the first line of a question file: `⏳` waits for the user, `✅` Claude works or has finished. The text behind the sign can be in any language. `src/questionRound.ts` finds the heading of the round.
- `src/questionBell.ts` knows whether a round is answered (the done box).
- It starts programs without a shell already: `git` in `src/bridge/git.ts`, sounds in `src/questionSound.ts`.
- It has no view in the side bar today. Every setting is under `graspmark.questions` or `graspmark.view`.
- Rule of the project: never write document text to a log.

## What the user does

- The user works on several projects in one VS Code window and opens only the question files (specification of 2026-12-31).
- 7 projects have question files now. None of them waits at the moment of the count.

## Plans that touch this

- The Marketplace rests until the user comes back to it. Graspmark will then be installed by people who have no `dwf`.
- In the long run Graspmark must not depend on Claude Code (user, 2026-12-31).
- `dev-wf-cli` has the same entry in its backlog: "In Graspmark it can be turned off, or it is an extension of its own."

## Answers of round 1 (user, 2027-01-01)

- A Markdown page that Graspmark shows, not a panel in the side bar. The other sketches are out.
- "Leave `dwf` out completely, unless we merge it in. Graspmark should collect the information." This replaces the sentence "has no logic of its own" of the backlog entry.
- Question of the user: does it make sense to merge `dwf` into Graspmark?
- The page shows the opened folder, and every other project where a question waits or work is running.
- It shows the waiting questions also without `dwf`.
- The feature gets rules with examples (Example Mapping).

## What the bridge already records

`~/.graspmark/rounds/` holds one JSON file for each piece of work of the bridge (`src/bridge/dialogue.ts`): `file`, `work`, `pr` as soon as Claude gives it, `state` (`new`, `waiting`, `read`, `finished`), `changed` (time), the heading and the number of the round. It covers all projects. It knows no phase and no tasks. Question files written with the scripts of the skill are not there, only their first line says the state.

## What a merge of `dwf` would mean

- The whole program: about 6060 lines of source and 8230 lines of tests. The part for `dwf status` alone: about 1240 lines in `src/core`, without the code that asks Git and GitHub. `dwf lint` and `dwf close` use the same rules, so a copy of this part would have to be kept in step by hand.
- No dependencies at run time, so it is technically easy to bundle.
- `zzt108/dev-wf-cli` is private and has no licence. Graspmark is public under the GPLv3: code inside the package has to be public too. Publishing cannot be undone.
- The phase rules belong to the skill `dev-workflow` and change with it. `dwf` compares itself with the installed skill. In Graspmark each such change would need a release of the extension.
- `dwf` is meant to work on the command line, without VS Code.
- What speaks for it: one installation, and `dwf commit` already reads the question files of Graspmark.

## Answers of round 2 (user, 2027-01-01)

- `dwf` stays apart, and the page does not use it. The idea of a merge goes into the backlog with its reasons.
- Claude tells the phase and the file with the tasks. Graspmark counts the tasks itself.
- A small text in the status bar of VS Code opens the page.

## Code that the design has to fit

- `Dialogue.round` changes only with `hand_over` and `take`. After the user's yes to a plan, Claude calls `take` and then works for hours without any call, until the next `place`. So a phase that only `place` carries would be out of date during the whole implementation.
- The name of a memory in `rounds/` is `<hash of the project>-<hash of the file>-<number>`. The project itself is only there as a hash. `readMemory` throws for a newer `form`, and `glanceAtMemory` looks once (`src/bridge/memory.ts`).
- `lookAt` in `src/bridge/dialogue.ts` already decides from memory and file: `waiting`, `answered`, `paused`, `due`, `over`. It does not read the first line, so it cannot tell "elsewhere".
- A finished page of the bridge has no done box. A question file of the scripts has no sign that tells "Claude works" from "finished", because its texts can be in any language. `⏳` always means that the user has the turn.
- `watchQuestionFiles` (`src/vsCodeQuestions.ts`) knows all question files: opened folders, tabs, remembered ones, Claude projects. Outside the opened folders it looks only on Windows.
- The page knows a read-only state (`EditorState.readOnly`), today only until the first text arrives (`src/editor/editor.js:204`). The commands respect it.
- `OpenDocument`, `FileSync` and `watchFile` work with any scheme that VS Code can read through `workspace.fs`. A document that only a `TextDocumentContentProvider` gives cannot be read there; one of a `FileSystemProvider` can, and that can be read-only.
- Links with a full path (`C:/...` or `file:///...`) open from any document (`src/linkTarget.ts`). `#L20` leads to a line, in the formatted and in the plain view.
- The instructions of the bridge are cut behind 4,096 signs.
- Texts of Graspmark's own surface are in English.


## Answers of rounds 3 and 4 (user, 2027-01-01)

- The specification is approved, with its rules.
- A work that is Claude's turn moves to a list of its own after 7 days without activity, and is not shown after 30 days.
- The name "Quiet" was not clear. It is now "No progress for more than 7 days", in Hungarian "7 napja áll".
- Test readers for the brief and for the rules: yes, done.

## Trial: a file in memory (2027-01-01)

A throwaway extension gave the read-only file `graspmark-work:/Work.md`. It ran beside the real package in VS Code 1.151.1, in a portable copy on the hidden desktop.

1. **Open:** yes. `vscode.openWith` with `graspmark.formattedView` opens the page and shows its text. The tab has a lock.
2. **Restart:** yes, the page comes back and fills itself with the new text, if the extension has the activation `onFileSystem:graspmark-work`. With only `onStartupFinished`, the tab shows "The editor could not be opened due to an unexpected error" and the button "Try Again". It was still empty after more than 10 seconds.
3. **Change:** the open page shows the new text after the event of the provider, before and after a restart. VS Code asks and warns nothing. The time of the file (`mtime`) was newer at each change.
4. **Typing today:** the letters get into the page and into the document, and a click on a tick box does too. The document is not marked as unsaved, and there is no message. Ctrl+S does nothing that can be seen, `document.save()` returns `false`, and the provider gets no write. The next change of the file replaces the typed text without a question. If the tab is closed, the typed text is gone, also without a question.
5. **Plain text:** the button switches to it and back. There, typing changes nothing, and VS Code says "Editor is read-only because the file system of the file is read-only."
6. **Link:** a click with Ctrl on `file:///C:/...md#L201` opens the file in the formatted view, with line 201 at the top.

Not tried: the same with the provider inside Graspmark itself, and `files.autoSave`.
