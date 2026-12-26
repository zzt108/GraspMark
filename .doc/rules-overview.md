# Rules overview

Generated from the feature files. Do not edit by hand: run the tests with UPDATE_RULES_OVERVIEW=1 to regenerate.

✅ 48 · ◐ 1 · ❌ 0 · ⛔ 0 · 🐞 0

## File

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| File.OpenCloseUnchanged | If the user opens a document in the formatted view and closes it without an edit, every byte of the file stays the same, and VS Code does not mark the document as changed. So looking at a file never changes it. | ✅ | 3 | 5 |  | File.feature |
| File.EditReachesFile | Every edit that the user makes in the formatted view gets into the document, also if the user types quickly. If the user saves so quickly that the last letters are not in the document yet, these letters stay in the view, and the next save writes them into the file. What happens if VS Code refuses an edit is in `File.RefusedEditReported`. | ✅ | 12 | 16 |  | File.feature |
| File.OnlyEditChanged | An edit in the formatted view changes only what the user edits. Typing changes only the text at the cursor or the selected text. A button or a key for formatting changes only the text of the paragraph, list or other block on which the user uses it. We decided on one exception: a command that adds, removes or moves an item of a numbered list also corrects the numbers of the items after it. | ✅ | 6 | 7 |  | File.feature |
| File.UndoRestores | Undo (Ctrl+Z) takes back the last step of the user in the formatted view and gives back exactly what this step had changed. Letters that were typed one after the other without a pause are one step. A change from outside is not a step of the user, so it stays. Redo brings the step back. | ✅ | 5 | 5 |  | File.feature |
| File.RefusedEditReported | If VS Code refuses to write an edit into the document, the text stays in the formatted view, and the user sees an error message that says what to do. So the user can still save the text, for example by copying it. The message names neither the text nor the path of the document. The message does not come again until an edit has succeeded. It does not come at all if the user has typed more in the meantime and VS Code accepts that edit, because each edit holds the whole text of the view. | ✅ | 2 | 6 |  | File.feature |
| File.NewerTextKept | A formatted view that opens shows the text that the document has now, not an older one that it knew before. So opening a view again never replaces newer text with older text. | ✅ | 2 | 2 |  | File.feature |
| File.OutsideChangeKept | If a change from outside gets into the document while the user types in the formatted view, the document keeps both: what came from outside and what the user typed. The view joins the two texts line by line, and the user can go on typing. What happens if both changed the same line is in `File.ConflictShowsBoth`. | ✅ | 9 | 13 |  | File.feature |
| File.ConflictShowsBoth | If the user changes a line, and a change from outside to the same line arrives before the text of the user is in the document, the document keeps both lines: first the line from outside, and below it the line of the user. So no text gets lost, and the user can delete the line that is not needed. There is no conflict, and only one line stays, in three cases. If both lines are the same, it stays once. If one side deleted the line and the other changed it, the changed line stays. If one side changed only the spaces at the end of the line, the line of the other side stays. | ✅ | 10 | 17 |  | File.feature |
| File.NothingWrittenBeforeLoading | Until the text of the document has arrived in the formatted view, the user cannot type there, and the view sends nothing to the document. So a view that is still empty never replaces the text of the document. | ✅ | 1 | 1 |  | File.feature |
| File.LineBreakKept | Inside a paragraph, a line of the file can end in two ways, and an edit in the formatted view keeps each of them as it is. A line break means that the finished text begins a new line there too. Shift+Enter writes one, as two spaces before the line end. A line wrap only keeps the lines of the file short, and the finished text goes on in the same line. | ✅ | 3 | 5 |  | File.feature |
| File.LineEndingsKept | If all lines of a file end in the same way, with LF or with CRLF, they still do so after an edit in the formatted view and a save, and new lines get the same ending. So Git does not show the whole file as changed after an edit of one line. | ✅ | 1 | 2 |  | File.feature |

## Meta

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Meta.FeatureStructure | The tests fail if a feature file is not valid Gherkin (the language of these files) or if a scenario does not belong to a rule. The error names the file and the line. So no scenario is left out of the overview without anybody noticing. | ✅ | 4 | 4 |  | Meta.feature |
| Meta.FeatureRuleIds | Every rule has an ID in the form `<Area>.<RuleName>`, and no two rules have the same one, also not in two files. If this is not so, the tests fail, and the error names the file and the line of each place. So an ID in a commit or in a document always means exactly one rule. | ✅ | 3 | 3 |  | Meta.feature |
| Meta.RuleStatusDerived | The overview shows for each rule whether it is tested. ✅ means that the rule has a scenario, ❌ that it has none. Three tags above a rule change this. `@partial` gives ◐: only a part is tested, so the rule needs a scenario and a line `Gaps:` that says what is not tested. `@deprecated` gives ⛔: the rule is no longer valid and must not have a scenario. `@defect` adds 🐞: Graspmark has a known bug here. | ✅ | 9 | 9 |  | Meta.feature |
| Meta.OverviewCurrent | The overview in the repository always fits the feature files. If it does not, the tests fail until the developer has made it again with `npm --prefix test run rules:overview`, which runs the tests with `UPDATE_RULES_OVERVIEW=1`. A difference only in the line endings does not count. | ◐ | 3 | 3 | three things are checked by hand only: making the overview again, the error for an old or missing overview, and that line endings do not count. | Meta.feature |

## Package

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Package.OnlyNeededFiles | The package holds exactly the files that VS Code needs to install and run Graspmark, with its licence and its readme. So no test, note or private file of the author gets to the users. | ✅ | 1 | 1 |  | Package.feature |
| Package.VersionFromPr | The last number of the version of Graspmark is the highest pull request number in the folder `.version/`, so that a package with a newer pull request has a higher version. If a name in the folder or the version in `package.json` does not have the expected form, no package is built, and the error names what is wrong. | ✅ | 2 | 14 |  | Package.feature |
| Package.CarriesVersion | The package that was built has the version number that comes from the highest pull request number in `.version/`, so that VS Code shows which version is installed. Building it does not change `package.json`. | ✅ | 1 | 1 |  | Package.feature |
| Package.EditorUpToDate | The build for trying out Graspmark (`npm run webpack`) makes the editor file only if it is missing, if its last build was interrupted, or if anything that it is made from has changed. So the developer does not try out an old editor, and does not wait for a build that is not needed. If the editor file has to be made and an installed editor library is not the version that `package.json` names, the build stops, and the error names the command `npm ci`, which installs the right one. | ✅ | 2 | 11 |  | Package.feature |
| Package.PageScriptChecked | The commands `npm run webpack` and `npm run package` first check the messages that the page's script sends to the host. If the host does not know one of them, the build stops. So a mistyped name of a message in this script is found before the package reaches a user. | ✅ | 2 | 3 |  | Package.feature |

## Privacy

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Privacy.NoDocumentTextInLogs | Graspmark writes neither the text nor the path of a document into a log, also not if something fails. So the user can pass a log on without showing what they wrote. | ✅ | 2 | 9 |  | Privacy.feature |
| Privacy.NoNetworkRequests | Graspmark sends nothing to the network when the user opens a document, also if the document holds images from the web. So no server learns that the document was opened. | ✅ | 1 | 4 |  | Privacy.feature |
| Privacy.WebImagesAfterClick | Graspmark loads images from the web only after the user has clicked on the box of one of them, because the server of an image can see who loads it. One click loads the images of all boxes in the document, and also every image from the web that is added later, by the user or by another program, until the user closes the view. | ✅ | 10 | 21 |  | Privacy.feature |

## QuestionFile

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| QuestionFile.SameDoneBox | The scripts find the same done box in a file as Graspmark does, and agree with it whether the box is ticked. Otherwise Graspmark could say "Sent" while Claude still waits. | ✅ | 1 | 1 |  | QuestionFile.feature |
| QuestionFile.OnlyNewAnswers | The script waits until the done box is ticked and something below the first line is new since Claude last wrote or read the file. If the file holds another round, the script tells Claude so and does not read its answers, because they belong to other questions. | ✅ | 5 | 16 |  | QuestionFile.feature |
| QuestionFile.TextKept | While the script reads the answers for Claude, it replaces only the first line of the file, which says whose turn it is. Every other character stays the same, also the line ends, so nothing that the user wrote is changed. | ✅ | 1 | 5 |  | QuestionFile.feature |
| QuestionFile.SettingsRead | The settings of VS Code say when Claude asks in a file, in which folder and with which diagrams: the value of the project holds, else the value of the user, else the default. A wrong value in the project counts as the default, so that a project from a stranger cannot name a folder outside the project or hide a command in the name. | ✅ | 2 | 26 |  | QuestionFile.feature |

## RoundTrip

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| RoundTrip.BytesKept | Graspmark changes only what the user edits in a document. After saving, every other byte of the file is the same as before, also in Markdown that Graspmark cannot show as formatted text. The line endings stay the same too, if all lines of the file end in the same way. | ✅ | 2 | 42 |  | RoundTrip.feature |

## Send

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Send.BarShown | Only a file with a done box has the bar below the text, with which the user sends the answers. The sign of the done box is shown only while the cursor is in it. | ✅ | 4 | 7 |  | Send.feature |
| Send.CountdownFirst | A click on "Send" changes nothing in the file for 5 seconds, so that the user can still stop it. The button "Undo", the Escape key or a change of the text stops the countdown, but moving the cursor or opening another file does not. | ✅ | 6 | 8 |  | Send.feature |
| Send.TicksAndSaves | After the 5 seconds of the countdown, Graspmark ticks the done box and saves the file with all answers. Graspmark changes nothing else in it. If the user types after the 5 seconds but before the box is ticked, nothing is sent, so that Claude does not get an unfinished answer. | ✅ | 3 | 3 |  | Send.feature |
| Send.StateTrue | The bar says "Sent" only when the file on the disk holds the ticked done box and everything that the user sees in the text. So "Sent" means that Claude can read all answers. | ✅ | 9 | 9 |  | Send.feature |
| Send.UnsavedExplained | If the done box is ticked but the answers are not saved, the bar says so and what the user can do. If another program has written newer text into the file, "Save" would fail, so the bar says how to see the new text, and has no button. | ✅ | 1 | 1 |  | Send.feature |
| Send.UnreadNotSent | If new questions arrive from another program or another editor while the user is sending, nothing is sent, so that the user can read the new questions first. The countdown stops, and the bar says "The file has changed. Not sent.". One case is different: if the user has unsaved answers and another program writes the file, the countdown goes on because VS Code does not tell Graspmark about the new file. The new questions then stay in the file, the answers stay in the editor, and the bar says that the file has newer text. A click on "Undo" or "Save" at the moment of the change sends nothing either. | ✅ | 4 | 5 |  | Send.feature |
| Send.ChangeAfterSending | If the user changes the text in the formatted view after sending, Graspmark empties the done box, so that Claude does not read a half-changed answer. The box stays empty, also after Ctrl+Z, until the user sends again or ticks it. | ✅ | 12 | 12 |  | Send.feature |

## View

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| View.Opens | The user can open a Markdown file in the formatted view, read it there, edit it and save it. | ✅ | 2 | 2 |  | View.feature |
| View.SwitchCommands | The button above the text and the keys Shift+Alt+V switch the Markdown file of the active tab from the plain-text editor to the formatted view, and back. The keys also work if the focus is outside the text, for example in the Explorer. If the active tab is not a Markdown file, the keys change nothing. If the file has unsaved changes, VS Code asks whether to save them. After "Cancel" the view does not change and the changes stay. | ✅ | 6 | 10 |  | View.feature |
| View.PlainTextByDefault | A Markdown file opens in the plain-text editor of VS Code, as it does without Graspmark, unless the user chooses the formatted view. So installing Graspmark does not change how files open. | ✅ | 1 | 1 |  | View.feature |
| View.OutsideChangeShown | If the document is changed outside the formatted view, the view shows the new text within one second. The cursor and the selection stay at the same words, if these words are still there, so that the user can go on typing. | ✅ | 9 | 12 |  | View.feature |
| View.MarksAtCursor | The formatted view hides the signs of a formatting and shows the text as it is meant, for example bold. The signs appear only where the cursor or the selection is, so that the user can change them: those of a bold word while the cursor is in it or directly beside it, the `#` of a heading while it is in this line, those of a code block while it is in the block. If the focus is outside the text, these signs do not appear. | ✅ | 6 | 25 |  | View.feature |
| View.TableDrawn | The formatted view draws a table with rows and columns, so that the user can read it easily. While the cursor or the selection is in the table and the view has the focus, the view shows the Markdown of the table instead, so that the user can edit it. After the user leaves the table, the view draws it again with the new content. | ✅ | 13 | 17 |  | View.feature |
| View.TableClicked | A click on a letter in a drawn table puts the cursor at exactly this letter, although the view then shows the Markdown of the table instead of the drawing. In the same way the user can drag the mouse to select text, select a word with a double click, and select a line with a triple click. The table stays drawn while the mouse button is down, so that the text does not move away under the mouse. | ✅ | 27 | 47 |  | View.feature |
| View.ImageDrawn | The formatted view shows an image as a picture if its file is in the workspace or if the picture itself is written into the text. While the cursor is in the image and the view has the focus, the view shows the Markdown of the image instead, so that the user can edit it. If the picture cannot be loaded, its Markdown stays, so that the user sees which address is wrong. | ✅ | 13 | 40 |  | View.feature |
| View.ImageFollowsFile | If the file of a shown image changes on the disk, the formatted view shows the new picture within one second, and the user does not have to open the document again. The text that the user is reading does not move while the new picture is loading. | ✅ | 5 | 9 |  | View.feature |
| View.EnterWorks | Enter starts a new paragraph, and in a list the next item. Shift+Enter starts a new line in the same paragraph or item. In headings Shift+Enter, and in code blocks, HTML, front matter and tables both keys, only start a new line. Backspace directly behind the sign of a list item or a quote removes the sign. Tab moves a list item one level in, below the item above it, and Shift+Tab moves it back out. | ✅ | 4 | 49 |  | View.feature |
| View.ToolbarWorks | Each button of the toolbar changes the Markdown at the cursor or of the selected text, so that the user does not have to know the signs. A second click directly after the first one takes the signs away again, except for headings and for the buttons that insert an image, a table or a line. In front matter, HTML and code blocks the buttons do nothing, because there the signs would only be text. The one exception is the button for code blocks, which also removes a code block. The buttons for bold, italic, struck, link and image also do nothing if the cursor or an end of the selection is inside inline code. The button for links still takes away a link whose text is the code. | ✅ | 14 | 87 |  | View.feature |
| View.SettingsButton | A click on the gear on the toolbar opens the settings screen of VS Code, and it shows only the settings of Graspmark. So the user does not have to search for them. The document does not change. | ✅ | 2 | 2 |  | View.feature |
| View.ShortcutsWork | The user can format text with the keyboard: each shortcut in the example tables of this rule in `View.feature` makes the change that stands beside it. While the focus is in the text, these keys belong to the formatted view and not to VS Code. For example, Ctrl+B makes the text bold and does not hide the side bar. Ctrl+Shift+V pastes only the text from the clipboard, without its formatting. | ✅ | 6 | 26 |  | View.feature |
| View.ThemeColours | The formatted view uses the colours of the VS Code theme for the text, the cursor, the selection and the buttons of the toolbar. So these stay visible in a light and in a dark theme. | ✅ | 2 | 5 |  | View.feature |
