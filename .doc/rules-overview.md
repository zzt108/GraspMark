# Rules overview

Generated from the feature files. Do not edit by hand: run the tests with UPDATE_RULES_OVERVIEW=1 to regenerate.

✅ 47 · ◐ 1 · ❌ 0 · ⛔ 0 · 🐞 0

## File

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| File.OpenCloseUnchanged | Opening a document in the formatted view and closing it without editing leaves the file byte for byte the same. | ✅ | 3 | 5 |  | File.feature |
| File.EditReachesFile | Every edit made in the formatted view reaches the document. | ✅ | 12 | 16 |  | File.feature |
| File.OnlyEditChanged | An edit in the formatted view changes only the text the user edited. | ✅ | 6 | 7 |  | File.feature |
| File.UndoRestores | Undo takes back the user's last step and restores the exact text. | ✅ | 5 | 5 |  | File.feature |
| File.RefusedEditReported | If an edit cannot be written into the document, the user sees an error message and the text stays in the view. | ✅ | 2 | 6 |  | File.feature |
| File.NewerTextKept | A formatted view that is opened again never replaces newer text with an older one. | ✅ | 2 | 2 |  | File.feature |
| File.OutsideChangeKept | Typing in the formatted view never takes an outside change out of the document. | ✅ | 9 | 13 |  | File.feature |
| File.ConflictShowsBoth | If the user and an outside change change the text of the same line at the same moment, the document holds both texts, the outside one first. A deleted line and spaces at the end of a line are not a text of their own. | ✅ | 10 | 17 |  | File.feature |
| File.NothingWrittenBeforeLoading | The formatted view does not change the document before the document's text has arrived. | ✅ | 1 | 1 |  | File.feature |
| File.LineBreakKept | A line break that the user typed and a line wrap in the file stay what they are. | ✅ | 3 | 5 |  | File.feature |
| File.LineEndingsKept | An edit in the formatted view keeps the line endings of the document. | ✅ | 1 | 2 |  | File.feature |

## Meta

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Meta.FeatureStructure | Every feature file parses, and every scenario is inside a `Rule:`. | ✅ | 4 | 4 |  | Meta.feature |
| Meta.FeatureRuleIds | Every `Rule:` in the feature files is titled with an ID `<Area>.<RuleName>`, unique across all feature files. | ✅ | 3 | 3 |  | Meta.feature |
| Meta.RuleStatusDerived | A rule with scenarios is ✅, one without is ❌; `@partial` makes it ◐ and requires at least one scenario and a `Gaps:` line; `@deprecated` makes it ⛔ and allows no scenarios; `@defect` adds 🐞. | ✅ | 9 | 9 |  | Meta.feature |
| Meta.OverviewCurrent | `.doc/rules-overview.md` equals the overview rendered from the feature files (line endings ignored); `UPDATE_RULES_OVERVIEW=1` rewrites it. | ◐ | 3 | 3 | the UPDATE_RULES_OVERVIEW rewrite, the stale or missing file message and the line-ending normalisation are checked by hand only. | Meta.feature |

## Package

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Package.OnlyNeededFiles | The package contains exactly the files the extension needs. | ✅ | 1 | 1 |  | Package.feature |
| Package.VersionFromPr | The last number of the package version is the highest pull request number in `.version/`. | ✅ | 2 | 14 |  | Package.feature |
| Package.CarriesVersion | The built package carries that version, and building it does not change `package.json`. | ✅ | 1 | 1 |  | Package.feature |
| Package.EditorUpToDate | The editor file is built from its source whenever it is missing or out of date. | ✅ | 2 | 11 |  | Package.feature |
| Package.PageScriptChecked | The build stops when the page's script does not fit the messages. | ✅ | 2 | 3 |  | Package.feature |

## Privacy

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Privacy.NoDocumentTextInLogs | Neither the text nor the path of a document appears in a log. | ✅ | 2 | 9 |  | Privacy.feature |
| Privacy.NoNetworkRequests | Opening a document sends no request to the network. | ✅ | 1 | 4 |  | Privacy.feature |
| Privacy.WebImagesAfterClick | Images from the web load only after a click. One click loads all of the document, until the view is closed. | ✅ | 10 | 21 |  | Privacy.feature |

## QuestionFile

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| QuestionFile.SameDoneBox | The scripts and Graspmark agree on which box is the done box and whether it is ticked. | ✅ | 1 | 1 |  | QuestionFile.feature |
| QuestionFile.OnlyNewAnswers | Watching ends only when the user has sent something new, or when the file holds the round of another session. | ✅ | 5 | 16 |  | QuestionFile.feature |
| QuestionFile.TextKept | Reading the answers changes only the first line of the file. | ✅ | 1 | 5 |  | QuestionFile.feature |
| QuestionFile.SettingsRead | Claude gets the settings that the user or the project has set on VS Code's settings screen. | ✅ | 2 | 26 |  | QuestionFile.feature |

## RoundTrip

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| RoundTrip.BytesKept | A document that went through the formatted view has the same bytes, apart from the user's edit. | ✅ | 2 | 42 |  | RoundTrip.feature |

## Send

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Send.BarShown | A file with a done box has a bar with the button "Send" below the text. Every other file looks as before. | ✅ | 4 | 7 |  | Send.feature |
| Send.CountdownFirst | "Send" changes nothing for 5 seconds. Until then it can be taken back, and every change of the text takes it back. | ✅ | 6 | 8 |  | Send.feature |
| Send.TicksAndSaves | After the countdown the done box is ticked and the file is saved with every answer. | ✅ | 3 | 3 |  | Send.feature |
| Send.StateTrue | The bar says "Sent" only when the file on the disk has the ticked box and all changes. | ✅ | 9 | 9 |  | Send.feature |
| Send.UnreadNotSent | Questions that arrived from outside are never sent by a countdown that began before. | ✅ | 4 | 5 |  | Send.feature |
| Send.ChangeAfterSending | A change after sending makes the file unsent again, until "Send" is pressed anew. | ✅ | 12 | 12 |  | Send.feature |

## View

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| View.Opens | A Markdown file can be opened in the formatted view in a real VS Code. | ✅ | 2 | 2 |  | View.feature |
| View.SwitchCommands | The switch opens the other view of the same document, also when the focus is outside the text. | ✅ | 5 | 8 |  | View.feature |
| View.PlainTextByDefault | A Markdown file opens in the plain-text editor unless the user chooses the formatted view. | ✅ | 1 | 1 |  | View.feature |
| View.OutsideChangeShown | A change made to the document outside the formatted view appears in the formatted view within one second. | ✅ | 9 | 12 |  | View.feature |
| View.MarksAtCursor | The signs of a formatting are visible only where the cursor is. | ✅ | 6 | 25 |  | View.feature |
| View.TableDrawn | A table shows as a table, as source while it is edited, and as a table again afterwards. | ✅ | 13 | 17 |  | View.feature |
| View.TableClicked | A click in a drawn table puts the cursor at the clicked letter, and dragging selects from there. | ✅ | 27 | 47 |  | View.feature |
| View.ImageDrawn | An image from the computer or embedded in the text shows as a picture, and as its Markdown while the cursor is in it. | ✅ | 13 | 40 |  | View.feature |
| View.ImageFollowsFile | A picture whose file changes shows the new content within one second. | ✅ | 5 | 9 |  | View.feature |
| View.EnterWorks | Enter and Shift+Enter write what fits the place of the cursor. | ✅ | 4 | 49 |  | View.feature |
| View.ToolbarWorks | Every button of the toolbar writes its Markdown, and the formatting buttons take it away again. | ✅ | 11 | 63 |  | View.feature |
| View.SettingsButton | The gear on the toolbar opens VS Code's settings with those of Graspmark. | ✅ | 2 | 2 |  | View.feature |
| View.ShortcutsWork | Each keyboard shortcut of the formatted view does what it is for. | ✅ | 6 | 26 |  | View.feature |
| View.ThemeColours | The formatted view takes its colours from VS Code's theme. | ✅ | 2 | 5 |  | View.feature |
