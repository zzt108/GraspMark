# DRY and SOLID analysis: PlantUML diagrams in the formatted view (Milestone 2a)

Done on 2026-12-28 on the branch `milestone-2a`: the production code (`src/`, `scripts/`) in `git diff origin/main`, with the uncommitted follow-ups of the QA review, plus the code that it calls or duplicates. Read only: nothing was built, run or changed.

DRY means Don't Repeat Yourself. SOLID stands for five principles: Single Responsibility (SRP), Open/Closed (OCP), Liskov Substitution (LSP), Interface Segregation (ISP) and Dependency Inversion (DIP). Each finding is weighed against YAGNI (You Aren't Gonna Need It): no structure for a need that is not there yet.

## 1. Summary and verdict

**The structure is good. Nothing has to change before the merge.** There is 1 finding of medium and 5 of low severity.

- The parts have clear borders. The view knows the engine only as a function from source and theme to a result, and the guard of the disk knows neither VS Code nor the page.
- The medium finding concerns the very next step: the emoji file is a special case in every layer, and the icon libraries would need the same path again. Turn it into the general case at the start of that step, not before.
- Three findings are about names and rules of PlantUML in parts that Mermaid will share. They are better done together with Mermaid, because only then is it known what the two languages really share.
- One trap for Mermaid: it should run in the same frame as PlantUML, not in a second one (section 4).

| # | Finding | Principle | Severity | Recommendation |
| --- | --- | --- | --- | --- |
| 1 | The emoji file is a special case in every layer | OCP, DRY | medium | with the icon libraries |
| 2 | What identifies a drawing is written out in five places | DRY | low | with Mermaid |
| 3 | Reading PlantUML and wording for every language are in one file | SRP | low | with Mermaid |
| 4 | The limit of 10 seconds stands in a number and in a text | DRY | low | with Mermaid |
| 5 | Four places make a button that leaves the focus in the text | DRY | low | with the backlog entry about diagrams without a mouse |
| 6 | The mouse on diagrams takes two helpers from the mouse on tables | SRP | low | now, optional |

## 2. Findings

### Medium

**1. The emoji file is a special case in every layer.** OCP and DRY.

Evidence, each place knows the emoji file by name:

| Place | What it knows |
| --- | --- |
| `src/messages.ts:4` | the type `EnginePart` |
| `src/markdownEditor.ts:27` | which file belongs to it |
| `src/editor/diagramFrame.js:59`, `:134`, `:159-161` | one flag: has the page asked for it? |
| `src/editor/diagramFrame.js:145-147` | two conditions for its answer |
| `src/editor/diagramWorker.js:23-34`, `:46` | one variable for the open question, one message type, the refusal of every other name |
| `scripts/editorBuild.ts:18`, `:80` and `.vscodeignore:12` | building and packing it |
| `test/browser/editorPage.ts:348` | a copy of the table of `src/markdownEditor.ts:27` |

PlantUML asks for the icon libraries through the same function, `PLANTUML_STDLIB_LOADER` (`facts.md`, "Second trial inside VS Code"). A second library written in the same way needs a second flag, a second variable, a second message type and more conditions. The one variable `emojiArrived` (`diagramWorker.js:23`) also holds only one open question, so two libraries in one diagram do not fit into it.

- **Refactoring:** "a file that the engine asks for by its name". The worker keeps the open questions in a `Map` by name, as it does for included files (`diagramWorker.js:37`). The frame keeps a `Set` of the names that it has asked for. One message carries the name. The host has the only list of allowed names with their files, in a module without VS Code, so that the test page can use it instead of its copy. The engine itself stays apart: it is needed always and first.
- **The host has to check the name against its list.** Today the worker refuses other names, and the frame can only ask for the emoji file. With a name in the message, a source that takes over the frame could send any name.
- **Cost:** `messages.ts`, `markdownEditor.ts`, `diagramFrame.js`, `diagramWorker.js`, one small new module and the test page. The examples about emoji and logs cover today's behaviour; the check of the name needs a new test.
- **Benefit:** another library is one line in the list, plus its file in the build and the package. Finding 7 of `review.md` (a missing emoji file is kept after "Check") can be solved in the same place, for all files at once.
- **Recommendation: with the icon libraries,** as their first task. Not now: with one file the general form has one user. Their Phase 1 also has to decide where the files come from and how large they are, and that can change the form.

### Low

**2. What identifies a drawing is written out in five places.** DRY. All in `src/editor/diagrams.js`.

- "The same source and the same theme" stands in `keyOf` (`:36`), in the queue with its effect `redraw` (`:72-75`), in `isSame` (`:253`), in `isArrived` (`:254`) and in the question to the cache (`:258`).
- With Mermaid the language is a third part. Whoever forgets it in one place gives a block the result of the other language, if both have the same source. That happens, for example, when the user corrects only the word behind the fence.
- **Refactoring:** each block gets one `key`, made once in `blocksOf` from language, source and theme. The cache, `redraw`, `isSame` and `isArrived` compare only the key.
- **Cost:** one file, about ten changed lines. The present examples cover it. **Benefit:** the language is added in one place.
- **Recommendation: with Mermaid.** With two parts and one file, today's form is easy to read.

**3. Reading PlantUML and wording for every language are in one file.** SRP. `src/editor/diagramResult.js`.

- Only for PlantUML: the reading of its error pictures (`:6-56`) and `failed`, which removes a Java name (`:59`).
- For every language: `NOT_SHOWN`, `NO_ENGINE` and `shownMessage` (`:62`, `:66`, `:68`).
- In between: `TOO_LONG` and `copiedText` would serve both, but name PlantUML (`:63`, `:76`).
- So the file has two reasons to change: a new version of PlantUML, and new wording in the view. `diagrams.js:8` needs only the second half.
- **Refactoring:** the reading of PlantUML goes into a file of its own. What stays gets the name of the language as an argument.
- **Cost:** one new file, imports in `diagramFrame.js` and in `test/support/diagramResult.test.ts`. **Benefit:** the Mermaid reader stands beside the PlantUML reader, and neither knows the other.
- **Recommendation: with Mermaid.** The file has 77 lines and is easy to follow today.

**4. The limit of 10 seconds stands in a number and in a text.** DRY. `src/editor/diagramFrame.js:9` (`LIMIT_MS = 10_000`) and `src/editor/diagramResult.js:63` ("PlantUML did not finish in 10 seconds.").

- Whoever changes the number leaves a false message behind. The examples in `Diagram.feature` name both, so a test would most likely notice it.
- **Refactoring:** make the text from the number, next to the number.
- **Cost:** two lines in two files. `TOO_LONG` has to stay one object, because `diagramFrame.js:79` compares it by identity. **Benefit:** small.
- **Recommendation: with Mermaid,** in the same step as finding 3: the text then has to name the language anyway.

**5. Four places make a button that leaves the focus in the text.** DRY.

- `src/editor/toolbar.js:56-65`, `src/editor/sendBar.js:106-113`, `src/editor/images.js:171-186` and, new, `src/editor/diagrams.js:178-189` with `:203`. Each sets the type and stops `mousedown`.
- They have already drifted apart. The diagrams stop `mousedown` on the whole line instead of on the buttons, so the message cannot be selected. Images and diagrams set `tabIndex = -1`, so the keyboard does not reach their buttons. The other two do not set it. Both effects of the diagrams are in the backlog.
- **Refactoring:** one small function that makes a button with these two properties. `button` in `toolbar.js` builds on it and adds its icon class and its label. The look stays with each user.
- **Cost:** four files and one new function. **Benefit:** the answer to "can the keyboard reach it?" is given in one place.
- **Recommendation: with the backlog entry "Diagrams without a mouse or with a screen reader".** That entry decides how such a button behaves. Mermaid adds no new button, so it is no reason to do this.

**6. The mouse on diagrams takes two helpers from the mouse on tables.** SRP. `src/editor/diagramMouse.js:8` imports `lineToMouse` and `stop` from `src/editor/tableMouse.js:106` and `:114`.

- Neither helper knows anything about tables. But through this import the diagrams depend on the tables, while everything else that both share was moved into `drawnBlocks.js` and `mouse.js`.
- **Refactoring:** move both to `mouse.js`, together with the small `within` (`tableMouse.js:16`) that `lineToMouse` needs.
- **Cost:** three files, about 15 moved lines, no changed behaviour. **Benefit:** small. Tables and diagrams no longer know each other.
- **Recommendation: now, optional.** Mermaid does not touch this place, so waiting for it brings nothing. Leaving it does no harm.

## 3. Looked at, and not a finding

- **The two handlers of the mouse** (`tableMouse.js:123-162`, `:224-236`, `diagramMouse.js:10-68`) look alike: a press before all others, a taken click, a line that goes to the mouse after the release. The meaning differs: a table keeps a place for the double click and lets the user select letters, a diagram only opens. Mermaid drawings are diagrams too, so no third user comes. A common base would be harder to read than both.
- **The walk over the blocks at the top level** (`tables.js:211-218`, `diagrams.js:244-250`) is the same few lines twice. Mermaid goes into the walk of the diagrams. Worth sharing only if drawings inside lists and quotes come, because both walks change then.
- **`diagrams.js` has 334 lines** with the queue, the cache, the finding of blocks and two widgets. All of it answers one question, what a block shows, and the parts use the same field. Splitting it would add imports in both directions.
- **Three lists of open questions with numbers** (`editor.js:122-130`, `diagramFrame.js:61-62`, `diagramWorker.js:37-38`). The worker can share no code, the frame only passes numbers on, and only the first one waits with a promise.
- **`HostDocument` has 3 functions that have nothing to do with saving** (`openDocument.ts:17-22`), so two test helpers fill in functions that they do not need. ISP would ask for two interfaces. There is one class that uses them and one that provides them, and the check for closed pages needs them there. The price is three short lines in each helper.
- **Paths of images and of included files** (`imageAddress.ts`, `includeFiles.ts`) share the rule that `/` at the start means the workspace. One makes an address for a browser, the other guards the disk. A common function would tie the guard to the needs of the browser.
- **The height of 32 pixels** in `diagrams.js:171` and in `styles.css`: the comments on both sides name each other. That is enough for one number.
- **LSP and DIP:** no breach. `IncludeDisk` has two real implementations and one for tests, `Clipboard` and the function `draw` one each and one for tests.

## 4. What fits a second language

```plantuml
@startuml
!include ../style.puml
title What Mermaid can use, and what has to change
rectangle "drawnBlocks.js, mouse.js, diagramMouse.js\nsource or drawing, keys, mouse" <<complete>> as Shared
rectangle "diagrams.js\nqueue, cache, message, buttons" <<planning>> as View
rectangle "diagramFrame.js\nclosed frame, limit, rest" <<planning>> as Frame
rectangle "diagramResult.js\nwording for every language" <<planning>> as Words
rectangle "Reader for PlantUML" <<planning>> as Plant
rectangle "Reader for Mermaid" <<planning>> as Mer
rectangle "diagramWorker.js\nruns the engines" <<planning>> as Worker
rectangle "messages.ts, openDocument.ts, markdownEditor.ts\nengine as text" <<complete>> as Host
View --> Shared
View --> Frame : language, source, theme
View --> Words
Frame --> Plant
Frame --> Mer
Frame --> Worker : one frame for both
Frame --> Host : engine, please
note bottom of Host : only one more engine\nin the type and in the table
@enduml
```

Green parts stay as they are, blue parts change or are new.

**Fits already**

- `src/editor/drawnBlocks.js`, `mouse.js` and `diagramMouse.js`, and the order, the cache, "Check" and the message line in `diagrams.js`.
- The form of a result: a drawing with address and size, or an error with a text and perhaps a line. Mermaid reports an error as an exception with the line (`facts.md`), which fits.
- `canChange`, the theme as light or dark, and showing the drawing as an image.
- The frame with its policy, its limit and its rest. Mermaid works under the policy of the page (`facts.md`); the stricter one of the frame was not tried with it.
- The way of the engine from the host to the frame. `EnginePart` and the table in `markdownEditor.ts:27` get one more entry, and the type check notices a missing one.

**Has to change with Mermaid**

| Place | Change |
| --- | --- |
| `diagrams.js:12`, `:224-232` | the block has to say which language it is, not only that it is a diagram |
| `diagrams.js:36`, `:72-75`, `:253-258` | finding 2 |
| `diagrams.js:46`, `:94` and `editor.js:131-134` | `draw` gets the language |
| `diagramResult.js` | findings 3 and 4 |
| `diagramFrame.js:92-93` | which reader, chosen by the language |
| `diagramFrame.js:47-48`, `:108-109`, `:148` | one promise for each engine, loaded only when its language is needed. Today the start of the frame always asks for PlantUML |
| `diagramFrame.js:50`, `:73` | a missing engine of one language must not count for the other |
| `diagramWorker.js:54-62` | which engine draws |
| `scripts/editorBuild.ts:14-20`, `:130`, `.vscodeignore` | the new files. The check of the installed versions knows only names with `@codemirror`, `@lezer` and `@plantuml`. The package `mermaid` has no such name, so the check would pass over it without a word |

**One frame for both languages.** Two frames, one for each language, look simpler, because `DiagramFrame` could stay almost as it is. But VS Code runs the frames of all views in one process, and removing a frame ends an endless program only if no other view has a frame (`spec.md`, section 4). A second frame in the same view would most likely break the limit of 10 seconds in the same way. This is a conclusion from that observation, not a trial.

**Better decided with Mermaid than now:** a common description of a language (its names, its engine, its reader). With PlantUML alone it would have one user, and its form would be a guess.

## 5. Recommended order

1. **Before the merge:** nothing is needed. Finding 6 if wanted.
2. **First task of the icon libraries:** finding 1.
3. **First tasks of Mermaid:** findings 2, 3 and 4, without a change that the user sees, then the second language.
4. **With its backlog entry:** finding 5.

**Not checked:** nothing was run, so all costs are estimates from reading. The size of a Mermaid drawing as an image was not looked at: `diagramFrame.js:31` takes the natural size, and `images.js:83-97` shows that a drawing without a size of its own needs more care.
