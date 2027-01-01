# Specification: guided tests, the bridge, and the spoken signal

## 1. Context & Goal

Today the user carries out a manual check from a table and answers in words. Claude watches the question file with a script, and the user opens a new file by hand. The [facts](facts.md) and the [design options with their critics](roast.md) are in this folder.

**The goal:** the user gets a manual check as a page with buttons. The page opens by itself, and the answer goes back to Claude after "Send".

The feature has three parts, built in this order. Each part works without the next one.

1. **Spoken signal:** the sound for a new question says the name of the project and the number of the question file.
2. **Bridge:** a small program of our own, through which Claude hands a page to Graspmark and waits for the answer. MCP is the protocol through which Claude gets tools from such a program.
3. **Guided steps:** the steps of a manual check have buttons in the formatted view.

Decided by the user (2026-12-30 and 2026-12-31):

- The bridge talks to the extension directly, over `127.0.0.1` with a random port and a token (option C).
- The bridge also waits for "Send". The script stays as a reserve.
- The first version opens a page, waits, checks a question file, and writes the state line and asks for the sound.
- The bridge also carries question files.
- Claude carries out in advance the steps that it can. The user can repeat them.
- "Something else" does not send. The user writes a remark and presses "Send" at any step.
- "Finished" must not stand in the file while a decision is open, for example the merge.
- A finished file says clearly how the work ended. It holds no old questions.
- A dialogue stays in the file of its work until the work is finished. There is no main file.
- Every task that a program can do in a fixed way belongs to the bridge or the extension, not to Claude. They also tell Claude how to use them, so Claude depends less on reading the skill correctly.
- A page never interrupts the user's typing: it opens beside the page in which the user writes.
- The signal for a new question is spoken by default, and a setting changes that. It says the number of the question file, not that of the round.
- The question file shows the number of the pull request and of the round. The rounds of each pull request begin with 1.
- The steps of a manual check are a round in the question file, and hidden signs mark the buttons.

Not part of this feature: comments, suggestions, unsaved text for Claude, Claude Desktop, the output of a script, screenshots in a remark.

## 2. Affected Files

| File | Change |
| --- | --- |
| `src/spokenSignal.ts` | new: the text that is spoken for a question file. Knows no VS Code |
| `src/questionSound.ts`, `src/questionBell.ts`, `src/vsCodeQuestions.ts` | the signal can be spoken |
| `src/bridge/` | new: the program of the bridge: the tools, the place of a dialogue, the search for a window, the waiting, the memory of rounds |
| `src/bridgeMessages.ts` | new: the requests and answers between bridge and extension, and the number of the protocol. Both sides use it |
| `src/bridgeServer.ts` | new: the listener in the extension: token, checks, answers. Knows no VS Code |
| `src/bridgeWindow.ts`, `src/pageOpening.ts` | new: what a window does for the bridge, and where the page opens |
| `src/vsCodeBridge.ts` | new: opens the page, tells the folders and the last focus, copies the bridge, updates the skill, the command "Set up Claude Code" |
| `src/setUpClaude.ts`, `src/skillCopy.ts`, `src/wholeFile.ts` | new: the steps of the command, the installed skill, and what it shares with `src/bridgeCopy.ts`. They know no VS Code |
| `src/stateLine.ts` | new: the state line, also during a pause, for the bridge, the host and the page |
| `src/questionRound.ts` | new: heading and checks of a question file. The bell keeps its own, weaker condition: a heading and an empty done box |
| `src/guidedSteps.ts` | new: finds the steps in a text. Shared by the page and the bridge |
| `src/editor/guidedSteps.js`, `src/editor/editor.js`, `src/editor/styles.css` | the buttons of the steps |
| `src/editor/preview.js` | hides the signs of the steps, and leaves the tick boxes that become buttons to the steps |
| `src/markdownEditor.ts`, `src/vsCodeLinks.ts` | show a formatted view for the bridge |
| `src/extension.ts`, `package.json`, `package-lock.json` | the MCP SDK, the start of the listener, the command, the settings `graspmark.questions.signal` and `graspmark.questions.voiceVolume` |
| `webpack.config.js`, `scripts/` (also `editorBuild.ts` for `src/guidedSteps.ts`, and `licences.ts`), `.vscodeignore`, `tsconfig.json`, `eslint.config.mjs` | the bridge as a bundled file `dist/bridge.js`, with its licences. The skill goes into the package from `claude-plugin/` |
| `claude-plugin/skills/graspmark/SKILL.md` | shorter: how to write questions and steps, and the scripts as the reserve. What the bridge does and says moves out |
| `test/features/Bridge.feature`, `test/features/GuidedStep.feature`, `test/features/Setup.feature` and their steps | new |
| `test/features/Sound.feature`, `test/features/Package.feature`, `test/features/QuestionFile.feature`, `test/features/Privacy.feature` and their steps | new and changed rules |
| `test/support/questionScripts.ts`, `test/features/steps/Sound.steps.ts` | the bridge as a third runner; the false player also replaces the speech, so that no test speaks on the user's computer |
| `test/vitest.config.ts`, `.doc/rules-overview.md` | the tests that start the bridge; generated again |
| `test/support/portableVsCode.ts` | a bridge folder of its own for each test copy |
| `docs/user-guide.md`, `README.md`, `NOTES.md`, `CLAUDE.md` | how to connect, what Graspmark stores, the layout, and one question file for each piece of work instead of one for each project |

The `dev-workflow` skill lies in another repository. Its text about the manual check changes there, after this feature.

## 3. Architecture & Data Flow

### Spoken signal

- The new setting `graspmark.questions.signal` has the values `spoken` (default) and `soundFile`. Only the user's value counts, not that of a project.
- With `spoken`, the signal is the sound (the user's sound file, else `Ring01.wav`), and right after it a voice says the name of the project and the number of the question file, for example "GraspMark 2" for `GraspMark-dialogue-2.md`. The first file, without a number in its name, counts as number 1.
- `graspmark.questions.sound` stays as it is. With `once` the signal comes alone: the sound, then the voice. With `twice` the wake-up sound comes first, and the signal about 12 seconds later. With `off` nothing is heard.
- The signs `-`, `_` and `.` in the name are spoken as a space. The name is cut after 60 letters.
- The speech of Windows speaks (`System.Speech` through PowerShell), without a network. The text goes to PowerShell in an environment variable, never as a part of the command. If the speech fails, only the sound is heard.
- The new setting `graspmark.questions.voiceVolume` (0 to 100, default 100) says how loud the voice is. 100 is as loud as the volume of Windows allows. The sounds do not change. Only the user's value counts, and any other value counts as 100.
- When the bridge finishes the work, the sound comes first too, and the voice says: "GraspMark finished", for a second file "GraspMark 2 finished". So finished work sounds different from a question. With `soundFile` it is only the sound.
- The script's sounds for finished work and for a new session do not change: they are sound files.

### Bridge

**Protocol.** The bridge uses the official MCP SDK, with a pinned version that Phase 2 chooses. It is 1.32.3. The installed TypeScript 4.5.4 cannot read its types, so the whole project gets a newer TypeScript first (user, 2026-12-31).

**Setup.** The bridge is one bundled Node.js script in the package of the extension. At its start the extension copies it to `~/.graspmark/bridge/bridge.js`, if the content differs and the version there is not newer. Each window writes a temporary file with a name of its own first and then renames it. The first line of the copy holds its version; a copy without a readable version is replaced. If the copying fails, the extension starts all the same. The command "Graspmark: Set up Claude Code" shows the line `claude mcp add --scope user graspmark -- node <path>` and the folder of the skill. After the user agrees, it installs the skill and runs the line in a terminal that the user sees. This is needed once. If one half is done, the command names only the other one. If both are done, it says so and changes nothing.

**The installed skill.** The package holds `claude-plugin/skills/graspmark/`. The command copies it to `skills/graspmark/` in the folder of Claude Code: `~/.claude`, or the one in `CLAUDE_CONFIG_DIR`. The file `~/.graspmark/skill.json` holds the version of Graspmark that wrote the skill and a checksum of each file. It exists only after the user has agreed once, so without it Graspmark changes nothing when VS Code starts.

| What is in the folder | VS Code starts | The command |
| --- | --- | --- |
| no skill, the user has never agreed | nothing | installs it after the yes |
| the files of `skill.json`, from an older Graspmark | updated without a question | updates it after the yes |
| the files of this package | nothing | says that it is up to date. Without a `skill.json`, the yes makes Graspmark keep it up to date |
| other files, and the user has agreed once | if this package has a newer skill: one question at each start, until the user has answered it for this skill | asks with "replace" and "keep" |
| other files, without a `skill.json` | nothing | the same |
| a skill from a newer Graspmark | nothing | says so, keeps it |
| no skill, but a `skill.json`: the user has deleted the skill | nothing | installs it after the yes |
| the skill is turned on as a plugin | nothing | says so, installs no second one |

- **Changed or not:** a file counts as unchanged if its checksum is the one in `skill.json` or the one of the package. Line ends do not count, and Graspmark always writes `\n`, because Git Bash needs it. Files that the user has added to the folder stay and do not count.
- **The plugin:** Claude Code writes `"graspmark@<marketplace>": true` into `enabledPlugins` of its `settings.json`. If this file cannot be read, the dialog says that Graspmark does not know it. A plugin that is installed for one project only is not seen.
- **Never half a skill:** Claude Code finds a skill by its `SKILL.md`. Graspmark writes all files under other names first, notes in `skill.json` that it is at work, takes `SKILL.md` away, puts the scripts in their places, and `SKILL.md` last. If this is interrupted, Claude sees no skill until the next start of VS Code, which finishes the work.
- **A script that runs:** Git Bash keeps the script open while Claude waits for an answer. Windows then refuses to replace the file, but lets Graspmark delete it and put the new one there. The running script goes on with its old text.

**Finding the window.** Each window of VS Code listens on `127.0.0.1` with a random port. It writes a small file into `~/.graspmark/windows/` with port, token and process id, first under a temporary name and then renamed, and deletes it when it closes. The token is random and new at each start. Only the user can read the folder and the file: on Linux and macOS through their mode (`0700`, `0600`), on Windows through the rights of the home folder. The bridge asks every window for its folders and the time of its last focus. A window that does not answer within one second is left out. Its file is deleted only if the system says that there is no such process. "Access denied" means that it lives: a window of an administrator gives this answer. A file that cannot be read as a whole is skipped and stays. Paths are compared as `src/questionPlaces.ts` does it, so `C:/Git/Shop` and `c:\Git\Shop` are the same folder, and `C:\Git\Shop2` is not inside `C:\Git\Shop`. The window with the longest matching folder gets the page, among equals the one with the last focus. For a file outside all folders the window with the last focus gets it.

**Requests.** `hello` (folders, last focus, number of the protocol), `open` (path), `unsaved` (path), `finished` (path, for the sound of finished work), `signal` (path, for the same signal as for a new question). Each is one short HTTP request with the token. No connection stays open. The extension refuses a request without the token, with an `Origin` header, or with a `Host` other than its own address.

**Tools for Claude.** They have the same meaning as the commands of the script, and the scenarios of the script also run against the bridge (section 5). The differences: the bridge remembers a checksum instead of the text, its memory has another place, it knows the heading by itself, the texts of the state line are fixed, and a window plays the sound.

| Tool | Does | Answer |
| --- | --- | --- |
| `settings(folder)` | reads the settings for questions | `askInFile` and `diagrams` |
| `place(folder, work, pr, isNew, headingPattern)` | finds or takes the question file of this work, counts the round | `free` with the path and the beginning of the heading. Or the state of a round that is not over: `waiting`, `answered` or `paused`. Or `unknown` with the list of the dialogues that run |
| `hand_over(file)` | checks the file, writes the state line "waiting", remembers the round, opens the page | at once: `opened`, or why not |
| command `wait "<memory of the dialogue>"`, in the background | waits for the user | `answered`, `paused`, `replaced` or `finished` |
| `take(file)` | writes the state line "in progress", remembers that the answers were read | `taken` with the text that the user has sent and the list of the steps; `paused` or `replaced` without a text |
| `elsewhere(file, where, task)` | writes into the state line that Claude waits for the user in another place, asks for the signal | `written`, `paused`, `replaced`, or `answered` if the file holds an answer that Claude has not read |
| `finish(file, outcome, stillOpen)` | replaces the text with the closing page, asks for the sound, frees the file | `finished`, `paused`, `replaced`, or `answered` if the file holds an answer that Claude has not read. A refusal if `stillOpen` names something |

Each answer also says what Claude does next, for example "Start this command in the background now". The descriptions of the tools and the instructions of the MCP server explain the rest. The skill keeps only how to write good questions, and the scripts as the reserve. The instructions of the server stay below 4,096 characters, because Claude Code cuts the rest. `take` declares a higher limit for its answer (`anthropic/maxResultSizeChars`), because Claude Code moves long answers into a file.

**The place of a dialogue.** A dialogue belongs to a piece of work, named by `work` and, once it exists, by the number of its pull request. `place` does what the skill describes today: it finds the main folder of the project, the folder from the settings and the name of the file, and keeps the file out of Git.

- A dialogue stays in its file until `finish`, also when another session goes on with the same work.
- A new dialogue gets the free file with the lowest number: `GraspMark-dialogue.md` is number 1, then `-2`, `-3`.
- **Which dialogue:** if `pr` belongs to a running dialogue, that is the dialogue, whatever `work` says. Else the names are compared, without large and small letters and without spaces at the ends. If other dialogues run in the project and none has this name, `place` takes no file and answers `unknown`, with their names, pull requests and rounds. Claude repeats the call with one of these names, or says with `isNew` that it is another piece of work.
- **A round that is not over:** `place` looks into the file first, with the same checks as `take`. If the round still waits, or holds an answer that nobody has read, it gives its state and the next step (`wait` or `take`) instead of a new number.
- `finish` frees the file. The closing page stays there until the next dialogue needs the file. If the same work asks again later, this is a new dialogue, but its rounds go on counting.
- The bridge remembers the checksum of the closing page. If the user has written into the page, `place` leaves this file alone, takes the next number, and says in its answer which file has a remark.
- If `place` gives a number above 1, its answer names the works that hold the lower numbers, with the time of their last change. Claude tells the user in the chat, and that deleting a file frees it.
- No file is the main one. If two dialogues run, each goes on in its own file.
- Two bridges can ask at the same moment: a file in `~/.graspmark/rounds/` that only one of them can create decides.
- A file that the bridge does not know, for example from the scripts, counts as taken if its done box is empty, if its state line has the sign ⏳, or if it was changed in the last 24 hours. Deleting a question file frees it. A file that `place` has given and that was never handed over does not count as deleted: it stays taken for one hour.
- **Git:** the main folder's Git has to ignore the file, its images and the files with other numbers. If not, `place` adds one line to `info/exclude`. A file that Git already tracks counts as taken.
- **The folder** from the settings holds only if `folderInProject` in `src/questionPlaces.ts` accepts it. Else the usual place counts: `.doc`, or the main folder.

**The state line.** The bridge writes it: the sign, the bold type and the text. The four lines are always in English, also in a file in another language (user, 2026-12-31), and the bridge holds their fixed words: `> ⏳ **WAITING FOR YOU.** Press Send when you have finished.`, `> ✅ **ANSWERS READ.** Claude works on them.`, `> ⏳ **WAITING FOR YOU ELSEWHERE: the terminal.** One task: start the trial.` and `> ✅ **FINISHED.**`. The questions, the heading and the closing page stay in the user's language. Claude writes the file from the heading on. A state line is a first line that begins with `> ` and one of the signs ⏳ and ✅. If the first line is none, `hand_over` and `take` put one in front. Graspmark itself writes one more line, `> ⏳ **PAUSED.** Press Send again when you have finished.`, see "The pause in the state line".

**The steps in the answer of `take`.** For each step: its heading, and `ok`, `other`, `checked` or `open`, or `both` if both boxes are ticked. The remark is the text below the boxes.

**Writing the state line.** Only the first line changes, or `hand_over` or `take` puts it in front. Only `finish` replaces the whole text. The byte order mark, the line end of the first line and every other byte stay. Just before writing, the bridge reads the file again. If it has changed, the bridge starts over with the new text, also with the checks for `paused` and `replaced`. It writes into the file itself and does not replace it by renaming.

**The pause in the state line.** Since 2027-01-01 (user). While Claude waits after a pause, the first line must not say that Claude works.

- **When:** the user changes the text in the formatted view after sending, empties the done box or deletes its line, and the first line is a state line with the sign ✅. This sign says that Claude has the answers, or has finished. The text behind the sign does not matter, because Claude chooses it when it uses the scripts.
- **What:** Graspmark writes `> ⏳ **PAUSED.** Press Send again when you have finished.` in the place of this line. It belongs to the same change and the same save as the empty done box. Every other byte stays. If the user has typed something into the line, these letters stay beside the new text. If the user has deleted the sign of the line, there is no state line any more, and Graspmark writes none.
- **What stays as it is:** a file without a state line gets none. A line with ⏳ stays, because it already says that the file waits for the user, or where else Claude needs the user.
- **After the next "Send",** or when the user ticks the box in the formatted view, Claude's line from before the pause is there again. Graspmark keeps it in memory only. If the document was closed in between, it is not known any more, and the file gets `> ⏳ **WAITING FOR YOU.** Press Send when you have finished.`, the line that also stands there after the first "Send" of a round, until Claude reads the answers. `take` then writes its own line, as always.
- **If Claude writes the first line at the same moment,** the line of Claude counts for the time after the pause, and the file says "PAUSED" until then. So the file never holds two state lines.
- **The bridge and the scripts** need no change: they leave the state line out when they compare texts, and they see the pause in the done box. The sign ⏳ and the empty done box both say that the file is not free, also when the line of the done box is deleted. The heading stays, so the bell gives no signal.
- **In the plain text** nothing changes by itself. If the user ticks the box there and saves, "PAUSED" stands there until Claude reads the answers.

**A change taken back.** Since 2027-01-01 (user). If the user takes the change after sending back, with Ctrl+Z or by typing, and the text is the same to the letter as the text that was sent, the tick and Claude's line come back at once, and Graspmark saves the file, because the pause can be in it already. Nothing is sent a second time: there is no countdown, and the bar says neither "Sending" nor "Sent". If the file cannot be saved, the bar says so, as always. The program that waits says `answered`, or has not noticed anything.

- The done box does not count in this comparison, and of the state line only what Graspmark has written there. If one letter differs, it stays a pause.
- If the sending still runs at the change, the bar says "Sent" once, at its end.
- If the user has emptied the done box, it stays a pause, also after Ctrl+Z of other changes.
- If the user has deleted the line of the done box and brings it back, this is a change taken back like any other. If another letter differs then, the box comes back empty. The same holds whenever Ctrl+Z brings back an old tick.
- The text that was sent is kept in the memory of the page only. After the view was closed and opened again, it is not known any more, and it stays a pause.

**A tick by a click, taken back.** Since 2027-01-01 (user). Ctrl+Z takes back the tick that the user has set with a click on the done box, or with Ctrl+Enter in its line. It is a step of its own: the Ctrl+Z before it took back what was typed after the click, and the next one goes on with the text from before the click.

- Ctrl+Z does the same as a click that empties the box. If the answers were sent already, this is a pause: the first line says "PAUSED", and Graspmark saves.
- Ctrl+Y ticks the box again, like a click: the bar offers "Save", and nothing is sent before it. It does so only if the text is the one that the user ticked, so it never ticks questions that came in the meantime.
- A tick by "Send" and a click that empties the box are no steps.
- If the box is empty already, or Ctrl+Y may not tick it, the key goes on with the step behind.

**Waiting.** The bridge reads the file from the disk once a second. The file is the only truth: a failed save leaves the box empty, so the bridge goes on waiting. No window has to be open. The bridge remembers a round in `~/.graspmark/rounds/`: a number for the form of the memory, the path of the question file, the work, the pull request, the number of the round, the heading, whether the box was ticked, and a checksum of the text without its state line. It stores no other text.

**One writer.** Only the tools of the server write the memory of a round, under a temporary name that is then renamed. If the rename is refused, they try again for up to 2 seconds. `wait` only reads it. If it cannot read the memory as a whole, it looks again a second later. After `paused`, the next step names the command with `--after-pause`: this `wait` does not say `paused` again, and ends with `answered` as soon as the box is ticked.

**How Claude learns of the end.** `wait` is not a tool. The bridge program does it as a command, `node "<bridge.js>" wait "<memory of the dialogue>"`, which Claude starts in the background, as the script today. The memory is a file in the `rounds` folder that the server uses, and it names the question file. So the command needs no variable of the server, and the name of the project never gets into a shell. Both paths are complete and written with `/`. The name of a memory consists of letters from a to z, digits and `-`. Each answer whose next step is to wait returns the exact command, also that of `place`. The output ends with one line that begins with `answered`, `paused`, `replaced` or `finished` and says the next step. Any other end is no answer: Claude starts the command once more, and if that fails too, says so in the chat. If the path of the home folder holds `$`, a backtick or a quotation mark, there is no command: the answer says that Claude has to use the chat to learn of the answer. **Why:** the trial of 2026-12-31 showed that a waiting tool holds Claude in the desktop app, so that Claude could not notice a correction while it works. A background command does not hold it, in the terminal and in the desktop app.

**When Claude needs the user elsewhere.** `elsewhere(file, where, task)` writes the state line: where Claude waits, such as the chat or a terminal, and the task in one sentence. The description of the tool asks Claude for `where` and `task` in simple English. The bridge asks a window for the same signal as for a new question, as the setting `sound` says. Without a window there is no signal, and the answer says so. Claude writes the task into the chat too. `elsewhere` works only after `take`. It can be repeated with another task. `take`, `hand_over` or `finish` ends this state. An empty `where` or `task`, or one with a line break, is refused. No state line says that there is nothing to do, unless that is true until the next round.

**The heading of a round.** It names the pull request, the round and the topic, for example `# PR 25, round 3: approval of the commit`. The rounds of each pull request begin with 1. While the work has no pull request yet, its name stands there instead, for example `# Guided tests, round 3: the specification`, and the count goes on when the pull request is opened. Claude gives the word order once with `place`, in the user's language, as a pattern such as `{work}, round {n}` or `{work}, {n}. kör`. The bridge fills it in: `{work}` becomes `PR 25` or the name of the work. `place` returns the whole beginning, for example `# PR 25, 3. kör: `, and `hand_over` accepts only a heading that begins exactly like that.

The number goes up only when the answers of the last round were read and the text has not changed since. Until then `place` can be repeated and gives the same round. When the pull request is opened, Claude calls `place` with the same `work` and the new number `pr`. The count goes on, and the new number `pr` stands in the heading from the next round on. Another `pr` begins with 1. The count is kept per piece of work, apart from the file.

**The signal and the page.** The signal does not need the bridge: it comes about a second after Claude has written the file, usually some seconds before the page. If `hand_over` then refuses the file, Claude corrects it. This gives a second signal only if the heading changes. The user accepted that the signal can come before the page (2026-12-31).

**Checks of `hand_over`.** The file is refused, with the reason, if the heading does not begin as `place` said, if the answers of this round were already read, or if it has no done box as its last line, a ticked done box, or a damaged step. As long as the answers were not read, `hand_over` can be repeated for the same round. If the box is ticked, the reason says that the user has already answered, and that `take` reads the answers. `take` works without a `hand_over`, and `wait` then says that `hand_over` is missing. The reason for a wrong heading names the right beginning. `take` can be repeated: it returns the text again as long as the box is ticked. So a new session gets answers that the old one has read but not worked on.

**The closing page.** A finished file holds no old questions. `finish` replaces the whole text with a short page: the state line "finished", a heading with the pull request or the name of the work, and `outcome`. Claude writes `outcome` in the user's language: how the work ended, what was decided, and links to the results. An empty `outcome` is refused. The page has no done box, so it gives no signal and no "Send" button. Before that, the decisions have to stand in the files of the project. If the text differs from the one that `take` has returned, `finish` changes nothing, so no answer of the user is lost.

Before `finish` writes, the bridge asks each window with the request `unsaved` whether the file has unsaved changes there. If so, it waits up to 5 seconds for them and then answers `paused`. Without a window nothing is unsaved.

`finish` also works for a round that was handed over and never sent, if its text is still as `hand_over` left it. The user has answered in the chat then, or the work was dropped, and `outcome` says so. If the user has changed anything, the answer is `paused`. If Claude hands the same round over again, the text of the first time counts, so a change of the user in between is not taken for a text of Claude.

With the scripts as the reserve, Claude runs `finish`, stops the script that watches, reads the file once more, and only then writes the same page itself. The skill says that a file is free only if it has no done box, or if its state line says "finished".

**"Finished".** `stillOpen` is a required list: everything that the user still has to decide, such as a commit, a push or a merge. If it is not empty, `finish` changes nothing and tells Claude to ask in a new round. The bridge cannot notice something that Claude leaves out of the list. The skill says the same for the script.

### Guided steps

Each step says what to do and what the user sees when it has worked, also a step that Claude has checked, because the user can repeat it. The line with the second part has the hidden sign `<!-- graspmark:expect -->`. `hand_over` refuses a file with a step in which this sign is missing or stands twice, or in which its line holds nothing else but bold text. It also refuses a step that has lost both buttons, if the sign `expect` or a sign outside of a tick box shows that it is a step. A sign in a code block does not count. The view shows the buttons all the same, and hides this sign too. What comes next is said only where it is not the next step.

The steps of a manual check are a round in the question file. So the place, the sound and "Send" are the same as for questions. Afterwards Claude writes the outcome into `manual-check.md`, as today.

```markdown
## 1. The sound comes once

**Do:** save a new round of questions.

**You should see:** nothing new. You hear one sound. <!-- graspmark:expect -->

- [x] Checked by Claude: `sound` is `once`, one sound started. <!-- graspmark:checked -->
- [ ] OK <!-- graspmark:ok -->
- [ ] Something else <!-- graspmark:other -->

Remark:

## 2. The button "Send" is easy to see

**Do:** switch to a dark theme and look at the button.

**You should see:** the text is easy to read. <!-- graspmark:expect -->

- [ ] OK <!-- graspmark:ok -->
- [ ] Something else <!-- graspmark:other -->

Remark:
```

- The hidden signs work like that of the done box. So the text of a button can be in any language. The view hides the signs while the cursor is elsewhere.
- A step belongs to the nearest heading above its signs, and ends before the next heading of any level. It is a step if it holds the signs `ok` and `other` exactly once each, each in a task outside of code blocks. If it holds only one of the signs, one of them twice, or `checked` without the other two, it is damaged: the view shows plain tasks, and `hand_over` refuses the file.
- The view draws the two tasks as two buttons side by side. A click ticks one and empties the other. A click on the ticked one empties it. Then the document is saved. If the file has changed at the same moment, both texts are joined, and the result is saved too.
- After "OK" the view brings the next step without an answer into sight. A step that Claude has checked is skipped. After "Something else" the cursor goes to the end of the last line of the step that is not empty.
- A step that Claude has checked shows the finding and the button "Repeat". A click on it shows the two buttons. It changes nothing in the file. If the step already has an answer of the user, both buttons show at once, also after the view was closed. Without an answer it does not count as open.
- The remark is plain text below the buttons. There is no field of its own.
- Without Graspmark the file shows plain tasks, and a tick there counts the same.

## 4. Edge Cases & Risks

**Bridge**

- **No window:** `hand_over` says so at once. Claude names the file in the chat, and `wait` works all the same.
- **A `wait` of an older round:** `hand_over` of the new round ends it with `replaced` at once, and the answer names the new round as Claude's own, so Claude does nothing. Without a `hand_over`, `wait` says `replaced` only when the other heading has stayed for 10 seconds. Claude hands a file over at once after writing it.
- **A `wait` when the work is finished:** `finish` ends it with `finished`, and Claude does nothing.
- **The order of the checks:** `wait` looks at the heading first. As long as another heading stands there, it says nothing for 10 seconds, also not `paused`. It reads the memory of the round once a second too, so that it notices a `hand_over` or a `finish` of another bridge.
- **`finish` without a window:** the state line is written, there is no sound, and the answer says so. The window answers the request `finished` before it plays.
- **Not in Claude Code, or the bridge is not connected:** the skill uses the scripts, as today.
- **A window closes or reloads while Claude waits:** nothing happens, because only the file counts.
- **The bridge stops:** the memory is on the disk. A new session calls `place` and gets the command.
- **A second `wait` for the same dialogue:** each `wait` writes a random number into a small file of its own beside the memory. A `wait` that finds another number there ends with `replaced`, and the next step says that a newer one waits, so Claude does nothing.
- **Two sessions wait for the same file:** the one that has begun last gets `answered`. This happens only if two sessions work on the same piece of work.
- **Bridge and extension have different protocol numbers:** the answer of `hand_over` names the one to update. A running session keeps its old bridge until it ends.
- **After an update an old server and a new `wait` read the same memory:** if `wait` finds a number for the form that it does not know, it says so and names the way out, a new Claude session. A newer bridge reads the older forms, or says the same.
- **A strange file in `~/.graspmark/windows/`:** a program of the same user can write there, and it can also read the question files already. The bridge sends a window only the path, never text.
- **The path:** the extension opens only an existing `.md` file on a drive of the computer, no network address.
- **Restricted Mode:** the extension does not run there, so the window does not listen.
- **VS Code runs as administrator** (the user's own does): the small file has to be readable for Claude's process. The trial checks it.
- **The user types while the page opens:** the page never takes the keyboard. If the user is in a formatted view or a text of this window, the page opens beside it, in the group next to it if there is one, also during a countdown. Else, or if the window does not have the focus, it opens in the full width. If the file is already open as a formatted view, that tab is shown. If this tab would cover the page in which the user is, the file opens a second time beside it. A tab with the plain text stays as it is, and the formatted view gets a tab of its own.
- **The skill is there twice,** as a plugin and in the folder: Graspmark leaves both. The user guide says to use one way.
- **The user closes the question about a changed skill without an answer:** the skill stays, and the question comes again at the next start, until the user has answered it. The command can still replace the skill.
- **`node` is missing, or `claude` is not found:** the terminal shows the error. The user guide says what to do.
- **Test copies:** the variable `GRASPMARK_HOME` moves the folder `~/.graspmark`, so a test copy changes neither the user's bridge nor gets the user's pages.
- **Logs:** no text of a document, also not when a request fails. An error can name a path.

**Guided steps**

- **A click after "Send":** the done box becomes empty and the pause is saved, as for each change today.
- **Claude changes the file during a click:** the joining of Milestone 1d holds. If the same line was changed on both sides, the existing rules for that decide.
- **The save is refused:** the click stays in the document, and the bar says "not saved" when the user sends.
- **Both boxes ticked by hand:** both buttons show as ticked, `take` says `both`, and Claude asks.
- **Steps without an answer at "Send":** allowed. Claude sees them as open.

**Spoken signal**

- **The name is spoken with the voice of Windows,** on the user's computer an English one. Hungarian names can sound odd.
- **After the update** the user hears speech after the sound, until the setting says `soundFile`.
- **Not on Windows:** silence, as today.

**Risk:** the change listens on a port, writes files from several programs and depends on the order of events. So the spec review (Phase 1b) follows.

## 5. Verification Strategy — Rules & Examples

All rules in the block are new. Existing rules that change: `Package.OnlyNeededFiles` (more files: `dist/bridge.js`, its licence file, and the files of the skill), `Package.EditorUpToDate` (`src/guidedSteps.ts` as a source of the editor), `Package.LicencesIncluded` (the licences of the bridge), `Privacy.NoDocumentTextInLogs` (an example for the bridge: a request fails → its error output holds the full error with the path, but no text of the document; user, 2026-12-31), and `QuestionFile.FinishedTold`, whose first sentence becomes: "After the work for an answer is finished, Claude writes this into the first line of the question file, and the user hears the sound file that is set as the signal." `Sound.Chosen` keeps its examples for sound files, now with `signal` `soundFile`. `Send.ChangeAfterSending` becomes: "If the user changes the text in the formatted view after sending, Graspmark empties the done box, so that Claude does not read a half-changed answer. If the user takes the change back and the text is exactly the one that was sent, Graspmark puts the tick back and saves. It sends nothing again, because these answers were sent already. If one letter differs, or if the user emptied the box, the box stays empty until the user sends again or ticks it. Ctrl+Z also takes back a tick that the user has set with a click."

```gherkin
Rule: Sound.NameSpoken
    If a question file has new questions, a sound is played, and then a voice says the name of the project and the number of the file, so that the user knows which project waits. With settings, the user can choose how loud the voice is, or have only the sound played.

Rule: Bridge.PageOpened
    The bridge is the small program through which Claude reaches Graspmark. When Claude hands a file to it, the file opens in the VS Code window that has the project of the file open, else in the window that the user used last. If no window is open, Claude learns that at once.

Rule: Bridge.OnlyKeyAccepted
    Each VS Code window has a secret key, which the bridge reads from a file in the user's home folder. Graspmark opens a file only for a request from this computer with this key. So no web page and no other computer can open a file.

Rule: Bridge.AnswerNoticed
    The bridge tells Claude that the user has sent the answers when the file on the disk has a ticked done box and a text that Claude has not read yet. It also tells Claude when the user has emptied the box after sending, or when the file holds other questions.

Rule: Bridge.PlaceKept
    A dialogue is the questions and answers of one piece of work, such as a pull request. It stays in one question file until the work is finished. If several dialogues run in a project, each has a file with a number of its own. A new dialogue gets the free file with the lowest number.

Rule: Bridge.RoundCounted
    A round is a set of questions that Claude asks at once. The bridge counts the rounds of each pull request, beginning with 1, and refuses a file whose title has another number.

Rule: Bridge.FileChecked
    Before a file opens, the bridge checks that the user can answer and send it, for example that it has an empty done box. If not, the file does not open, and Claude learns the reason.

Rule: Bridge.FinishedOnlyAtEnd
    Before the bridge writes "finished" into the first line of a file, Claude has to list what the user still has to decide, for example a merge. If the list is not empty, the bridge writes nothing.

Rule: Bridge.OutcomeShown
    After the work is finished, the question file shows how it ended, and no old questions. If the user has changed an answer that Claude has not read yet, the file stays as it is.

Rule: Bridge.OwnCopyKept
    Graspmark puts a copy of the bridge into the user's home folder. An older Graspmark never replaces a newer copy, and if the copying is interrupted, the old copy still works.

Rule: Setup.SkillInstalled
    The skill is the text that teaches Claude to ask the user in a file. Graspmark installs it only after the user has agreed. From then on, an update of Graspmark updates the skill too. If the user has changed the skill, Graspmark asks before it replaces it.

Rule: Bridge.OtherPlaceTold
    If Claude tells the bridge that it needs the user outside of the question file, for example in the chat or in a terminal, the first line of the file says where and what to do, and the user hears the signal. Otherwise the user would read there that Claude is working.

Rule: Send.PauseShown
    The first line of a question file says whose turn it is. If it says that Claude has the answers, and the user changes the text or takes the tick away, Graspmark writes "PAUSED" there and saves it together with the empty done box. After the next Send, the line is as before. So the file never says that Claude works while Claude waits.

Rule: GuidedStep.ButtonsShown
    In a manual check, the user tries out the program step by step. Each step has two buttons, for "OK" and for "Something else". If Claude has already carried out the step, the buttons appear only after the user clicks on "Repeat".

Rule: GuidedStep.AnswerKept
    A click on a button of a step is saved in the file at once and changes nothing else in the steps. So no answer is lost when VS Code or Claude stops.
```

| Rule ID | Examples (input → expected) | Feature file |
| --- | --- | --- |
| `Sound.NameSpoken` | `GraspMark-dialogue-2.md` → the sound, then "GraspMark 2"; `GraspMark-dialogue.md` → "GraspMark 1"; `dev-wf-cli-dialogue.md` → "dev wf cli 1"; signal `soundFile` → only the sound; the speech fails → only the sound; `twice` → wake-up sound, sound, speech; volume 40 → the speech at 40 percent; volume 250 or `loud` → at 100; `off` → nothing; a name that reads like a command → spoken, nothing runs; the project sets `soundFile`, the user `spoken` → spoken | `Sound.feature` |
| `Bridge.PageOpened` | one window with the project → opened there; two windows, one with a longer folder → the longer one; two equal windows → the last focus; a file outside all folders → the last focus; the page is already on a tab → that tab comes to the front; no window → "no window", at once; a window that is gone → left out, its file deleted; a window that does not answer, its process lives → left out, its file stays; no window, then the same file again with a window → opened; the user types in another page → opened beside it, and the next letter goes to the page of the user; two question files on tabs of one group, the user types in the second, a round comes in the first → shown beside it; `C:/Git/Shop/a.md` with the folder `c:\Git\Shop` → opened there; `C:\Git\Shop2\a.md` with the folder `C:\Git\Shop` → not taken for this folder; another protocol number → the answer names the one to update | `Bridge.feature` |
| `Bridge.OnlyKeyAccepted` | no token → refused; wrong token → refused; the file with the token → only the user can read it (Linux and macOS); right token with `Origin` → refused; another `Host` → refused; right token, `.txt` file → refused; a network path → refused; right token, `.md` file → accepted | `Bridge.feature` |
| `Bridge.AnswerNoticed` | ticked and saved → `answered`; ticked, the save fails → goes on waiting; answers read, nothing new → goes on waiting; box emptied after the answer → `paused`; sent again → `answered`; another heading → `replaced`; the bridge starts again in between → the same results; only the first line changes → goes on waiting; ticked before `hand_over`, then `take` → `taken`; ticked before `hand_over`, no state line → `take` puts one in front, the heading stays; the first line is another quote → it stays; `take` twice → the same text; a new round is written, `hand_over` comes 5 seconds later → no `paused`; `finish` while a `wait` runs → `finished`; the user changes the file right after `take` → the answer still holds the text that was sent; three steps with "OK", "Something else" and nothing → `ok`, `other` with its remark, `open`; `hand_over` of a new round → the old wait ends with `replaced` at once; the server has a `GRASPMARK_HOME` of its own, the command is started without it → `answered`; a home folder with a space → the command runs in Git Bash and in PowerShell; the project is in `C:\Git\$hop` → `answered`; `wait` after a pause, nothing new → goes on waiting; then the box is ticked again, nothing else is new → `answered`; the memory is half written at a look → goes on waiting; a second `wait` starts → the first ends with `replaced`, and one `answered` comes; a memory with an unknown number for its form → no answer, the output names a new Claude session | `Bridge.feature` |
| `Bridge.PlaceKept` | no file → number 1; number 1 belongs to another work → number 2; the same work again, also from a new session → the same file; work 1 finished, work 2 still runs → work 2 stays in file 2, and a new work gets file 1; two bridges ask at once → two files; an unknown file with an empty done box → taken; an unknown file, sent two days ago and still ⏳ → taken; the same `pr`, another name → the same file; `guided tests` after `Guided tests` → the same file; an unknown name while a dialogue runs → the list, and no file is taken; the same call with `isNew` → number 2; number 1 was given and is not written yet, another work asks → number 2; the user has added a line to the closing page → the next dialogue gets another file, and the answer names this one; the setting names `docs` → there; the setting names `../other` → the usual place; Git does not ignore the file → one line in `info/exclude`, also after a second call; Git already tracks number 1 → number 2; no Git → the folder of the project; the file was deleted → free; a session in a linked worktree → the file of the main folder | `Bridge.feature` |
| `Bridge.RoundCounted` | first round → 1; answers read, next round → 2; `hand_over` repeated → the same number; the pull request is opened after round 6 → 7; another pull request → 1; round 3 was sent and not read, a new session calls `place` → `answered`, no new number; an answer was corrected after `take` → `answered`; `place` twice before the writing → the same number; the pull request is opened while round 6 waits → round 6 stays valid; PR 25 finished after round 7, then one more question → 8; pattern `{work}, {n}. kör` → `# PR 25, 3. kör: `; round 3 is due, `# PR 25, round 4: the 3 open points` → refused, the reason names the right beginning; the work is called "Milestone 3" → its number is not taken for the round | `Bridge.feature` |
| `Bridge.FileChecked` | a correct file → accepted; no state line → accepted, and the bridge puts one in front; no heading, `# PR 25: approval`, a round that was already answered, no done box, text behind the done box, a ticked done box, a step without "Something else", a step without the sign `expect`, a step with two of them, the sign behind a bold label without a text, a step checked by Claude without the sign, a section with only the sign `expect`, a section with its signs outside of tick boxes → each refused with its reason; a Hungarian step with the sign → accepted | `Bridge.feature` |
| `Bridge.FinishedOnlyAtEnd` | nothing open → "finished" and the sound, and the file is free; the merge is open → refused, the file stays as it is, no sound; the user has paused → `paused`, the file stays as it is; no window → "finished", no sound, and the answer says so | `Bridge.feature` |
| `Bridge.OutcomeShown` | finished with an outcome → state line, heading and outcome, no question and no done box; an empty outcome → refused; an answer changed after `take` and sent again → `answered`, the file stays as it is; a correction that is not saved yet → `paused`, the file stays as it is; handed over, never sent, unchanged → `finished`; handed over, never sent, one box ticked → `paused`, the file stays as it is; the same after the round was handed over twice → `paused`; the user saves while `finish` works → the text of the save is kept; the closing page → no signal | `Bridge.feature` |
| `Bridge.OwnCopyKept` | no copy → copied; an older copy → replaced; the same version with other content → replaced; a newer copy → kept; the copying is interrupted → the old copy works; two windows copy at once → one whole copy; a copy without a readable version → replaced | `Bridge.feature` |
| `Setup.SkillInstalled` | VS Code starts, and the user has never agreed: no skill → none; an older skill, copied by hand → kept. The user has agreed: an older skill → updated; one with Windows line ends → updated; the skill of this version → kept; a skill from a newer Graspmark → kept; the user has deleted it → none; the user has changed an older one → a question, and "Replace" → replaced, "Keep" → kept, no question at the next start, one again for the next newer skill; no answer → kept, and the question comes again at the next start; changed, but this Graspmark has no newer skill → no question. The command: no skill → installed after the yes, nothing after "Cancel"; the same skill, copied by hand → stays, and the next update comes by itself; another skill, copied by hand → asks, "keep" → kept; the plugin is on → no second skill; the plugin is turned off → installed; the settings of Claude Code cannot be read → the dialog says so; the copying stops at any step → no `SKILL.md`, or a whole skill, and the next start finishes; two windows start at once → each look finds a whole skill or none; Claude waits with the script in Git Bash → updated, and the script goes on | `Setup.feature` |
| `Bridge.OtherPlaceTold` | answers read, Claude needs the user in the terminal → the first line names the terminal and the task, one signal; a Hungarian file → the line is in English all the same; then `take` → the first line says that the answers were read; a second task → the first line names the second one; then `finish` → the closing page; an empty task → refused; the answers were not read → refused, the file stays as it is; an answer was corrected and sent after `take` → `answered`, the file stays as it is; the done box was emptied → `paused`, the file stays as it is; a `wait` runs → it goes on waiting; no window → `written`, no signal, and the answer says so; `sound` is `off` → `written`, nothing is heard | `Bridge.feature` |
| `Send.PauseShown` | `> ✅ **ANSWERS READ.** Claude works on them.`, a letter typed → `> ⏳ **PAUSED.** Press Send again when you have finished.`, one change and one save; a line that Claude wrote with a script → the same; the box emptied by a click → the same; its line deleted → the same; the letter typed in front of the first line → the letter stays, "PAUSED" behind it; the user deletes the first line → no state line; no state line → none; a line with ⏳ → it stays; "Send" again → the line from before; the view closed and opened in between → `> ⏳ **WAITING FOR YOU.** Press Send when you have finished.`; the box ticked by a click → the line from before, emptied again → "PAUSED"; Claude writes the first line at the same moment → "PAUSED", and after "Send" the line of Claude; Windows line ends and a byte order mark → they stay | `Send.feature` |
| `Send.ChangeAfterSending` | a letter and Ctrl+Z → the tick is back and saved, the file as before, and the bar says nothing; a letter typed and deleted → the same; a letter and Ctrl+Z while VS Code refuses to save → the bar says it; a letter in an answer and Ctrl+Z of only a part → the box stays empty; the box emptied by a click, a letter, Ctrl+Z → it stays empty; the box ticked by a click and saved, a letter, Ctrl+Z twice → a pause, because the second one takes back the tick; a letter, a click on the box, Ctrl+Z → empty and nothing saved, once more → the letter is gone; a click, Ctrl+Z, Ctrl+Y → ticked, and the bar offers "Save"; a click, Ctrl+Z, new questions, Ctrl+Y → the box stays empty; a letter, two clicks on the box, Ctrl+Z → the letter is gone; the line of the done box deleted, Ctrl+Z → the tick is back and saved; a part of the first line deleted, Ctrl+Z → the same, the line as before; a letter and Ctrl+Z while the save runs → sent, and the bar says "Sent" | `Send.feature` |
| `GuidedStep.ButtonsShown` | both signs → two buttons with the texts of the file; Hungarian texts → the same; `ok` or `other` missing → plain tasks; the sign `expect` missing → two buttons; a title above two steps → two steps, each with its own buttons; two pairs under one heading → plain tasks; signs in a code block → no buttons; checked by Claude → "Repeat" only, after a click both buttons; checked by Claude and answered by the user, view opened again → both buttons; a finding comes in while the page is open, or the user takes the answer back → "Repeat", and a click on it gives no answer | `GuidedStep.feature` |
| `GuidedStep.AnswerKept` | "OK" → ticked and saved; "Something else" after "OK" → only the second one is ticked; a click on the ticked button → both empty; every other byte is the same, also with Windows line ends; after "Send" → the done box is empty again; "OK" on step 1 → step 2 comes into sight, and step 3 if Claude has checked step 2; "Something else" with a remark of two lines → the cursor is at its end; the file changes at the moment of the click → both are in the file | `GuidedStep.feature` |

**Slow examples** (`@slow`, with the installed package): a real bridge opens a page in a real window; a click on "OK" is in the file; the bridge is copied into the folder of the test copy; the command installs the skill into the folder of Claude Code of the test copy, and the one of the user stays as it is. The scenarios of `QuestionFile.OnlyNewAnswers`, `QuestionFile.PauseNoticed` and `QuestionFile.TextKept` also run against the bridge, beside bash and PowerShell. The outline "The heading tells one round from another" is left out, because the bridge knows the heading by itself. Two examples of `Bridge.AnswerNoticed` stand for it: spaces behind the heading → the same round; a line `# Code` in a code block above the heading → `hand_over` refuses the file. All others run with the fast tests: with a false window and a false player, with real files in a temporary folder, and with the page in Chromium.

**Trial at the start of part 2:** done on 2026-12-31, see `facts.md`.

**Guided manual check:** the last task, and the first use of the feature itself. The page is handed over by the bridge to the test copy of VS Code. For it, a new Claude session in a terminal gets the bridge of the test copy with `claude --mcp-config <file>` and `GRASPMARK_HOME` set, and the test copy has `sound` on. So the user's Claude Code settings do not change. The check proves what no test can show:

1. The page opens by itself, and the spoken name can be understood on the Bluetooth speaker.
2. The buttons are easy to see in a light and in a dark theme.
3. "Something else" with a remark and "Send" reach Claude, and Claude goes on by itself.
4. A pause after "Send" reaches Claude.
5. In Restricted Mode the page does not open.

## 6. Diagrams

A round, from the page to the answer:

```plantuml
@startuml
!include ../style.puml
actor User
participant "Graspmark\n(VS Code)" as G
participant "File on the disk" as F
participant Bridge as B
participant Claude as C
C -> B : place
B -> C : file and number of the round
C -> F : write the round
F -> G : seen after a second
G -> User : signal
C -> B : hand_over
B -> F : check
B -> G : open (with the token)
G -> User : page
B -> C : opened
C -> B : wait, in the background
User -> G : OK / Something else, Send
G -> F : answers and tick
B -> F : read once a second
B -> C : answered
C -> B : take
B -> F : state line "in progress"
B -> C : the answers
@enduml
```

The state line of a round:

```plantuml
@startuml
!include ../style.puml
[*] --> Waiting : hand_over
Waiting --> InProgress : Send, take
Waiting --> Finished : never sent, unchanged:\nfinish
Waiting --> Paused : Send, then the box is emptied\nbefore take
InProgress --> Paused : the user empties the box
Paused --> InProgress : Send, take, or\nthe change is taken back
InProgress --> Elsewhere : Claude needs the user\nin another place
Elsewhere --> InProgress : done, take
Elsewhere --> Paused : the user empties the box
Elsewhere --> Waiting : a new round
Elsewhere --> Finished : nothing is open:\nfinish, closing page
InProgress --> Waiting : something is open:\na new round
InProgress --> Finished : nothing is open:\nfinish, closing page
@enduml
```
