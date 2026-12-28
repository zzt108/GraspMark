# QA review: opening links from the formatted view

Phase 4, 2026-12-28. Reviewed: everything that differs from `main` on `feature/open-links`, with the colour of the line of arrival, against `spec.md` and the decisions in `todo.md`. "Seen" below means tried in this review, "read" means found in the code only.

## Summary and verdict

**Good, with small repairs.** No finding of high severity. No address was found that starts a program, runs a command or asks a server, apart from the limits that the spec names. Nothing changes the text, and nothing of a link gets into a log line of Graspmark.

One finding of medium severity: on Windows, a link that spells the path with other large and small letters can open the file, but not go to the heading. Six findings are low.

| No. | Severity | Finding |
| --- | --- | --- |
| 1 | medium | The jump to a heading is lost if the link spells the path in another way than VS Code |
| 2 | low | A jump whose view never came stays, and moves the cursor at a later opening |
| 3 | low | The hint of a long web address can show another website than the one that opens |
| 4 | low | A second jump to the same line within two seconds gets hardly any colour |
| 5 | low | Three faults that no test notices |
| 6 | low | Typing in a document with many links in tables takes about twice as long |
| 7 | low | Gaps in the texts |

## Results of the runs

| Run | Result |
| --- | --- |
| `npm run webpack` | built, no error |
| `npm test` | 3958 passed, 611 skipped (the `@slow` ones), 62 files, 59 seconds, no known failure |
| `npm run lint` | no message |
| `npm --prefix test run typecheck` | no message |
| `npm run check:page` | no message |
| `npm run test:skill` | 196 passed |
| `npm run test:all` | not run here. The last full run (4761 passed) was on the commit before the colour |

## Checklist of the spec

| Part | State |
| --- | --- |
| Ctrl+click opens, a plain click edits; Mac, Alt, Shift, double click, release beside the link | done, tests seen red with faults |
| Hint with the real address, the same in text and tables | done; finding 3 for long addresses |
| Meaning of an address, the steps in their order, refused addresses | done; every row of the tables is a unit test |
| The host decides again and does not trust the page | done: `openLink` and `noHeading` check that they get a text |
| Messages and hints only through `shownAddress` | done, both messages that name an address or a heading |
| File: tab in front, its group, plain text, folder, hidden folder, missing file | done; slow tests read, not run |
| Large and small letters make no difference on Windows | **partly**, finding 1 |
| Headings: names, numbers, front matter, `#L20`, `#` | done |
| `goTo` waits for `initialized` and for the first text | done; finding 2 |
| Colour for two seconds, text unchanged | done; findings 4 and 5. The colour is full for 1.2 seconds, then it fades |
| Nothing in the logs | done: one fixed line without an address |
| Texts, skill, backlog | done; finding 7 |

Decisions against the spec: no contradiction found. The decisions about the plain text (near the top), the hidden folder and the two groups are in the spec.

**Manual check:** it ran on 2026-12-28 with the user, all seven steps as expected, also `%26` in the real browser. Its one finding, that the user did not see where the link had led, became the colour of the line. Step 4 was repeated with the repaired package: "now easy to follow".

## Medium

### 1. The jump to a heading is lost if the link spells the path in another way than VS Code

**Repaired.** One rest of low severity: finding 8.

`src/formattedViews.ts:48` compares the address of the file letter by letter. `src/openLink.ts:103-104` gives it the spelling of the link or of the tab. But VS Code gives the extension the document with the spelling in which it saw the file **first** since its start, on a system without a difference between large and small letters.

**Input, on Windows:** `b.md` was open in this window before and is closed now. Ctrl+click on `[a](B.md#two)`. The same happens the other way round: `[a](B.md)` was opened and closed once, and from then on the correctly written `b.md#two` fails too, also while the tab of `b.md` is open. A folder with another spelling, `Notes/b.md` for `notes/b.md`, does the same.

**What happens:** the file opens at its start. No jump, no colour, no message.

**Evidence:** the part of VS Code is read in the program files of 1.151.1: the view gets its document through `asCanonicalUri`, which returns the first spelling. The part of Graspmark is seen: `FormattedViews` with a view of `b.md` and `goTo` for `B.md` sends nothing. It was not tried in a running VS Code. No test covers it: the slow example with `B.md` has no heading and uses plain text, and `openLink.test.ts` ends at the call of `goTo`.

**Proposal:** compare the paths in `formattedViews.ts` as `tabOf` does in `openLink.ts`, without regard to large and small letters on Windows. Add a unit test, and a slow example that opens `b.md`, closes it and then opens `B.md#two`.

## Low

### 2. A jump whose view never came stays, and moves the cursor at a later opening

**Repaired.**

`src/formattedViews.ts:22` and `:41`: `wanted` ends only when a view of this file in this group appears, or when another link asks for a place.

**Input:** a link to `b.md#two`, and the tab is closed before VS Code tells the extension of its view. Later the user opens `b.md` by hand in the same group. **What happens:** the view jumps to "Two" and colours it. Seen with `FormattedViews` alone; in VS Code the first step has to happen within a few milliseconds. The case of finding 1 leaves `wanted` behind too.

**Proposal:** forget `wanted` after a few seconds.

### 3. The hint of a long web address can show another website than the one that opens

**Repaired.**

`src/shownAddress.ts:22` cuts the end after 200 letters.

**Input:** `[a](https://good.example%2Faaa…aaa@other.example/)` with about 180 times `a`. Everything before the `@` is a user name, so the browser opens `other.example`. **What happens:** the hint shows `https://good.example%2Faaa…` and not the real website. Seen in Chromium. VS Code asks before it opens a website, which is a second lock.

**Proposal:** cut long addresses in the middle, so that their end shows too. A test with this address.

### 4. A second jump to the same line within two seconds gets hardly any colour

**Repaired.**

`src/editor/arrival.js:17`: the line keeps its class, so the animation of `styles.css` does not begin again. Only the timer does.

**Input:** a jump to "Two", and 1.5 seconds later a second jump to "Two". **What happens:** at the second jump the colour is almost gone (8 % instead of 33 %), and after 0.6 seconds nothing is left. Seen in Chromium. The spec says two seconds.

### 5. Three faults that no test notices

**Repaired.**

- `test/features/steps/Link.steps.ts:216` looks for messages of the type `edited`. There is no such message, the page sends `webviewChanged` (`src/messages.ts:12`). So this half of "the text of the document is unchanged" is always green. Seen: a jump that types a letter and deletes it again stays green. With the right name of the message the same fault turns the test red. The other half, which compares the text, works.
- `src/editor/arrival.js:31`: without `clearTimeout`, all tests stay green (tried). Then the timer of a first jump ends the colour of a second one too early, for example after half a second. The scenario "A second jump colours only the new line" does not look at how long the colour stays.
- `src/editor/links.js:64`: if footnotes count as links, all tests stay green (tried with the tests of the links, of the view, of the formats and of the tables). A footnote whose text is one word, `[^1]: note`, is a definition for the parser. An example in "Ctrl+click on something else opens nothing" is missing. The code is right.

### 6. Typing in a document with many links in tables takes about twice as long

**In the backlog** (`.doc/plans-issues.md`), decided by the user.

`src/editor/tables.js` draws all tables of a document again after each letter. It did so before, but now each link in them also gets its address and hint.

**Input:** 100 tables with 2000 rows and 6000 links, 100 KB. **What happens:** one letter takes 34 to 36 ms, on `main` 15 ms (middle of 30 letters, two runs each, Chromium). Text without tables shows no difference worth a repair: 3000 lines with links take 3 to 4 ms on both, five paragraphs with 600 links each 11 to 12 instead of 6 to 7 ms. Such a document is rare. No repair needed now.

### 7. Gaps in the texts

**Repaired.**

- `docs/user-guide.md:142`: the table and the list do not name mail addresses. **Input:** Ctrl+click on `me@a.example` opens the mail program, and VS Code does not ask. "Privacy" (line 307) names only websites.
- `docs/user-guide.md:142`: nothing says that a link may lead to a file outside of the workspace, or that `[a](/notes/plan.md)` does not open without one. The message then says "Graspmark does not open this kind of link".
- `NOTES.md:36`: the list of the editor files does not name `links.js`, `linkMouse.js` and `arrival.js`. The new shared files `src/headings.ts` and `src/shownAddress.ts` are missing, although `src/textChange.ts` is named as shared.

`README.md` and section 6 of the skill match the code.

## Faults that were tried

On a copy outside of the repository, one at a time, with the fast tests of the links:

- **20 of 23 turned a test red.** The press reaches the editor; the second click of a double click opens again; a release beside the link opens; a click loads the web image; Alt opens; the colour never ends, stays for too long or has no style; an old line stays coloured; a jump before the first text is lost; the heading is not at the top; the last definition wins; the address comes from the text of the link; a table keeps old links; an address is decoded twice; the place is sent before `initialized`; large and small letters count in the search for a tab; a message shows the raw address; signs that turn the direction of the text show; the joint of an emoji stays in the name of a heading.
- **3 of 23 stayed green:** see finding 5.

Only read, because they need VS Code: the named group of `vscode.openWith`, `run.cmd`, the hidden folder, the Explorer, the message without a link. `todo.md` says for three faults how they were seen red.

## Not checked

- Nothing was tried in a running VS Code. The slow tests were read, and no full run exists yet with the colour. The rules of the project want one before the PR is marked ready.
- No server and no website was contacted. That refused addresses do not reach the disk follows from the unit tests.
- Mac and Linux, network drives, a drive letter that stands for a network folder, high contrast themes.
- Screen readers.

## Recommended follow-ups

1. Finding 1 with its two tests. It is the only one that a normal user can meet without a sign of what went wrong.
2. In the same place finding 2, a few lines.
3. Findings 3, 4 and 5: small, each with a test.
4. Finding 7: a few sentences.
5. Finding 6: into the backlog, or leave it.
6. `npm run test:all` after the repairs.

## The design as built

What happens after Ctrl+click:

```plantuml
@startuml
!include ../style.puml
actor User
participant "Formatted view" as Page
participant "openLink.ts\n(host)" as Host
participant "VS Code" as Code
participant "formattedViews.ts\n(host)" as Views
participant "Formatted view\nof the other file" as Other
User -> Page : Ctrl+click on a link
alt address begins with #
  Page -> Page : go there, colour the line
  Page -> Host : noHeading, if there is none
else any other address
  Page -> Host : openLink (address)
  Host -> Host : linkTarget: what does it mean?
  alt website or mail
    Host -> Code : openExternal (as text)
  else refused
    Host -> User : message
  else a path
    Host -> Code : is it there, file or folder?
    alt Markdown, no tab or a formatted one
      Host -> Code : openWith, in the group of the tab
      Code -> Views : a new view
      Host -> Views : goTo (file, group, heading)
      Other -> Views : initialized
      Views -> Other : goTo (heading)
      Other -> Other : waits for the first text,\ngoes there, colours the line
      Other -> Host : noHeading, if there is none
    else Markdown, open as plain text
      Host -> Code : show the tab, select the line
    else another file
      Host -> Code : open, with a group and a line
    else folder of the workspace
      Host -> Code : show it in the Explorer
    else nothing there, hidden or outside
      Host -> User : message
    end
  end
end
@enduml
```

Compared with the diagram of the spec: the order is the same. The spec draws one way for all files; as built, plain text, other files and folders have ways of their own, as its text says. The part between "openWith" and the page, `formattedViews.ts`, is not in the diagram of the spec. Findings 1 and 2 are in this part:

```plantuml
@startuml
!include ../style.puml
state "Wanted\n(no view known yet)" as Wanted
state "Place belongs to a view\n(its page does not listen yet)" as Waiting
state "Sent to the page" as Sent
[*] --> Wanted : a link has opened the file
Wanted --> Waiting : view with the same file\nand the same group
Wanted --> Wanted : another spelling of the path:\nno match (finding 1),\nno end (finding 2)
Waiting --> Sent : initialized
Waiting --> [*] : view closed
Sent --> [*]
@enduml
```

## Re-review

2026-12-28, of tasks 15 to 20: only the repairs and the code that calls them.

**Verdict: good.** Findings 1, 2, 3, 4, 5 and 7 are repaired, finding 3 by the decision of the user. Finding 6 is in the backlog. Three new findings, all low; none blocks the merge.

| Run | Result |
| --- | --- |
| `npm run webpack` | built, no error |
| `npm test` | 3974 passed, 614 skipped (the `@slow` ones), 62 files, 74 seconds, no known failure |
| `npm run lint` | no message |
| `npm --prefix test run typecheck` | no message |
| `npm run test:all` | not run here. The main session reports 4791 passed in 73 files on this code |

**Tried,** on a copy outside of the repository:

- Seven faults, one at a time, each turned a test red: the animation is not set back; no `clearTimeout`; names compared letter by letter; no limit of five seconds; the old cut at the end; a footnote counts as a link; a jump types a letter and deletes it.
- The new tests are free of chance as far as seen: six runs of `Link.HeadingReached` side by side, all green.
- `shownAddress` with 200,000 made-up texts with brackets, emoji, single halves of emoji, line breaks and signs that turn the direction: nothing unsafe shows, no code and no emoji is cut, and the start and the end are the real ones.

**Only read:**

- The slow example with `B.md#two`, and that it was red on the old code.
- The limit of five seconds. It begins when `vscode.openWith` has ended, so the start of VS Code before that does not count. A page that loads slowly does not count either: from the moment when VS Code tells of the view, the place belongs to the view.
- The changed texts. They match the code. `spec.md` does not name the five seconds.

### New findings

**8. Low: the jump can go to another file whose name holds a code.** `src/vsCodeLinks.ts:60` and `src/markdownEditor.ts:118`: `toString(true)` writes `#` as `%23`, but leaves a `%` as it is. So `a#.md` and `a%23.md` get the same text. **Input:** both files are open in one group, `a%23.md` first, and a link leads to `a%23.md#two`, which means the file `a#.md`. **What happens:** `a#.md` comes to the front without a jump, and the hidden view of `a%23.md` gets it. Seen with `FormattedViews` and the rule of `toString(true)` as read in VS Code 1.151.1, not in a running VS Code. The code before the repair told the two apart. **Proposal:** compare `scheme` and `path` of the address instead of its text.

**9. Low: no test notices when the colour shows for too short or too long.** `test/browser/editorPage.ts:549` measures how long the line has its class, not its colour, and `test/features/steps/Link.steps.ts:224` has no upper limit. **Input:** `1s` instead of `2s` in `src/editor/styles.css:40`, or 3.5 seconds there and in `arrival.js`. **What happens:** all examples of `Link.HeadingReached` stay green (tried). The code is right.

**10. Low: a very long address makes typing slower.** `src/shownAddress.ts:18` now goes through the whole address; before, it stopped after 200 letters. **Input:** `[a](data:image/png;base64,…)` with 1.4 million letters, and a letter typed in the same view. **What happens:** about 220 ms for each letter instead of 130 ms; with 100,000 letters about 20 instead of 14 ms (Chromium, middle of 12 letters, two runs each). Pictures, `![a](data:…)`, do not go through this function. Such a link is rare, and Graspmark does not open it. No repair needed now.

**After the re-review,** the main session repaired 8, 9 and 10 (task 23 in `todo.md`). Finding 9 only in one direction: a colour that shows for too long is still not noticed.
