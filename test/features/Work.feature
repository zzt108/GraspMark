Feature: Work
  # - Work: one job that Claude does in a project, such as "Export to PDF".
  # - Bridge: the small program through which Claude reaches Graspmark. Claude asks, reads answers and tells the stage
  #   through it.
  # - Round: a set of questions that Claude asks at once.
  # - Look: Graspmark checks all works and makes the page again.
  # - Stage: one line in which Claude tells where a work stands.
  # - Record and memory: what the bridge keeps of a work on the disk. The record holds the stage, the pull request and the
  #   file with the tasks. The memory holds the rounds.
  # - Done box: the last box of a question file. "Send" ticks it. While it is empty, the answers are not sent.
  # - Script: the older way, without the bridge, in which Claude asks in a question file.
  #
  # If an example names no work, it is about "Export to PDF" in the project "Shop", and the folder of "Shop" is opened in
  # VS Code. The clock begins on 2027-03-01 at 09:00. The tests write links without their long beginning:
  # "[Open](Shop/a.md)" leads to the file "a.md" of the project "Shop". "\n" stands for a line end, and "¦" for the sign "|".

  Rule: Work.WaitingShown
    A work is one job that Claude does in a project, for example "Export to PDF". The page "Work" lists the works of all projects on this computer. If a question of Claude waits for the user, the page shows the work under "Waiting for you", with a link to the file with the questions. It waits until the user sends the answers. So the user does not have to look for this file. The works of the folder that is opened in VS Code come first. Under "Claude's turn" the other order is by project and name, so that a report does not move a work. In the other lists, those with the latest activity come first.

    Scenario Outline: A question waits, whether its project is opened or not
      Given the folder of "<opened>" is opened in VS Code
      And Claude has read the answers of round 1
      When Claude asks about "the page size"
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the page says "Round 2: the page size. [Open the questions](Shop/.doc/Shop-dialogue.md)"

      Examples:
        | opened |
        | Shop   |
        | Chess  |
        | none   |

    Scenario: The user empties the done box after sending, before Claude has read the answers
      Given Claude has asked about "the page size"
      And the user has sent the answers
      When the user empties the done box
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"

    # The window of VS Code writes the pause into the first line.
    Scenario Outline: The user pauses
      Given Claude has asked about "the page size"
      And the user has sent the answers
      And Claude has read the answers, "<read>"
      When the user empties the done box, and the first line says that the user pauses
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the page says "Paused. Press Send when you have finished. [Open the questions](Shop/.doc/Shop-dialogue.md)"

      Examples:
        | read |
        | yes  |
        | no   |

    Scenario: The user has changed the heading of a round that waits
      Given Claude has asked about "the page size"
      When the user changes the heading to "My notes"
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the page says "My notes. [Open the questions](Shop/.doc/Shop-dialogue.md)"

    Scenario: A script writes a round into a file that the bridge knows
      Given Claude has read the answers of round 1
      When a script writes the round "Colours, round 7: the theme" into the same file, with "⏳" in the first line
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the page says "Colours, round 7: the theme. [Open the questions](Shop/.doc/Shop-dialogue.md)"

    Scenario: Claude needs the user in another place
      Given Claude has read the answers of round 1
      When Claude needs the user in "the *new* terminal" to "start `npm test`"
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the page says "WAITING FOR YOU ELSEWHERE: the \*new\* terminal. One task: start \`npm test\`. [Open the questions](Shop/.doc/Shop-dialogue.md)"

    Scenario: The user corrects an answer while Claude waits in another place
      Given Claude has read the answers of round 1
      And Claude needs the user in "the terminal" to "start the trial"
      When the user corrects an answer and sends it
      Then the page shows "Shop-1: Export to PDF" under "Claude's turn"

    Scenario: A question file of the scripts waits
      Given the bridge was used before
      When a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "⏳" in the first line
      Then the page shows "Shop-2: PR 7, round 2: the theme" under "Waiting for you"
      And the page says "[Open the questions](Shop/Shop-dialogue-2.md)"

    Scenario: A question file of the scripts waits before Claude has used the bridge for the first time
      Given the bridge was never used
      And a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "⏳" in the first line
      When the user opens the page
      And Graspmark looks again
      Then the open page shows "Shop-2: PR 7, round 2: the theme" under "Waiting for you"

    Scenario: A question file of the scripts does not wait any more
      Given the bridge was used before
      When a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "✅" in the first line
      Then the page shows no work

    Scenario: A script asks in the file of a finished work
      Given Claude has finished the work
      When a script writes the round "Colours, round 7: the theme" into the same file, with "⏳" in the first line
      Then the page shows "Shop-1: Colours, round 7: the theme" under "Waiting for you"

    Scenario: The question file is deleted
      Given Claude has asked about "the page size"
      When the user deletes the question file
      Then the page shows no work

    Scenario Outline: No work of the opened folder is known
      Given the folder of "<opened>" is opened in VS Code
      When Claude asks about "the page size"
      Then the page has the line "No work of the opened folder is known.": <line>

      Examples:
        | opened    | line |
        | Chess     | yes  |
        | Shop      | no   |
        | Shop/.doc | no   |
        | none      | no   |

    Scenario Outline: The work of the opened folder comes first, then the latest activity
      Given the folder of "<opened>" is opened in VS Code
      And Claude has asked in the work "Opening book" of "Chess"
      When an hour later Claude asks in the work "Icons" of "Shop"
      Then the page shows the works "<works>" in this order

      Examples:
        | opened | works                            |
        | Chess  | Chess-1: Opening book, Shop-1: Icons |
        | none   | Shop-1: Icons, Chess-1: Opening book |

    # "Work 10" has the later activity. A report must not move it in front of "Work 2".
    Scenario: The works of Claude are in the order of their names
      Given Claude has told the stage "Planning" of the work "Work 2" of "Shop"
      When an hour later Claude has told the stage "Planning" of the work "Work 10" of "Shop"
      Then the page shows the works "Shop: Work 2, Shop: Work 10" in this order

  Rule: Work.ClaudeTurnShown
    If Claude has no open question to the user in a work, the page shows the work under "Claude's turn". It also shows the time of the last activity. The latest of these counts: Claude asked, read answers or told something about the work, the user sent answers that Claude has not read yet, or the file with its tasks changed. So the user notices a work that does not go on.

    Scenario: The user has sent the answers
      Given Claude has asked about "the page size"
      When the user sends the answers at "11:40"
      Then the page shows "Shop-1: Export to PDF" under "Claude's turn"
      And the page says "You have sent your answers. Claude has not read them yet. Last activity: 2027-03-01 11:40."

    Scenario: Claude has read the answers
      Given Claude has asked about "the page size"
      And the user has sent the answers
      When Claude reads the answers at "11:40"
      Then the page shows "Shop-1: Export to PDF" under "Claude's turn"
      And the page says "Claude has read your answers. Last activity: 2027-03-01 11:40."

    Scenario: Claude has written the next round and not handed it over
      Given Claude has read the answers of round 1
      When Claude writes questions about "the margins", but does not hand them over
      Then the page shows "Shop-1: Export to PDF" under "Claude's turn"
      And the page says "Claude writes new questions. Last activity: 2027-03-01 09:00."

    Scenario: Claude has only told a stage
      When Claude tells the stage "Planning" at "09:05"
      Then the page shows "Shop: Export to PDF" under "Claude's turn"
      And the page says "Last activity: 2027-03-01 09:05."

    Scenario: The work is finished
      Given Claude has told the stage "Planning"
      When Claude finishes the work
      Then the page shows no work

    Scenario: An old bridge finishes the work and leaves its stage behind
      Given Claude has told the stage "Planning"
      When an old bridge finishes the work, which does not know the stage
      Then the page shows no work
      When Claude tells the stage "More work" at "12:00"
      Then the page shows "Shop: Export to PDF" under "Claude's turn"

    Scenario: Claude has only asked for a place for its questions
      When Claude asks the bridge for a place for its questions
      Then the page shows no work

    Scenario: The file with the tasks was changed last
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      When the file "todo.md" is changed at "11:40"
      Then the page says "Last activity: 2027-03-01 11:40."

    # Graspmark gives a file the time 1990-01-01 for a moment while VS Code saves it.
    Scenario: VS Code saves the file with the tasks
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      And the file "todo.md" is changed 20 days later
      And Graspmark has looked
      When the file "todo.md" has the time 1990-01-01 for a moment
      Then the page shows "Shop: Export to PDF" under "Claude's turn"
      And the page says "Last activity: 2027-03-21 09:00."

  Rule: Work.StageShown
    Claude can tell in one line where a work stands, for example "Phase 3, implementation". The page shows this line and the time when Claude told it. Claude can forget to tell a new line, and the time shows the user that the line can be out of date.

    Scenario: The stage is older than the last activity
      Given Claude has asked about "the page size"
      And the user has sent the answers
      And Claude tells the stage "Phase 3, implementation" at "09:05"
      When Claude reads the answers at "11:40"
      Then the page says "Claude has read your answers. Last activity: 2027-03-01 11:40."
      And the details are "- **Stage:** Phase 3, implementation (told 2027-03-01 09:05)"

    Scenario: No stage was told
      When Claude has asked about "the page size"
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the details are "none"

  Rule: Work.Reports
    While it is Claude's turn, the page lists all that Claude has reported about the work, with the time of each report. The list ends with the work.

    Scenario: Claude reports twice
      Given Claude tells the report "Task 1 is done" at "09:05"
      When Claude tells the report "Task 2 runs" at "09:10"
      Then the work has the reports "09:05 Task 1 is done / 09:10 Task 2 runs"

    Scenario: A report is of another day
      Given Claude tells the report "Task 1 is done" at "09:05"
      When 1 days pass
      Then the work has the reports "2027-03-01 09:05 Task 1 is done"

    Scenario: The work is finished
      Given Claude tells the report "Task 1 is done" at "09:05"
      When Claude finishes the work
      Then the page shows no work

    Scenario: It is the turn of the user
      Given Claude tells the report "Task 1 is done" at "09:05"
      When Claude asks about "the page size"
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the work has the reports "none"

  Rule: Work.EstimatedEnd
    While it is Claude's turn, the page shows when Claude expects to be done. When that time has passed, the page says that the work is overdue. An estimate from before Claude last read the user's answers does not count any more.

    Scenario Outline: The time of the estimate passes
      Given Claude tells 20 minutes left at "<told>"
      When the clock shows "<now>"
      Then the work has the news "<news>"

      Examples:
        | told  | now   | news                                                        |
        | 14:10 | 14:10 | Estimated end: 14:30.                                       |
        | 14:10 | 14:31 | Estimated end: 14:30. Overdue. No news for 21 minutes.      |
        | 23:50 | 23:50 | Estimated end: 2027-03-02 00:10.                            |

    Scenario: The work waits for the user
      Given Claude has asked about "the page size"
      When Claude tells 20 minutes left at "14:10"
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the work has the news "none"

    Scenario: The user has sent answers that Claude has not read
      Given Claude has asked about "the page size"
      And Claude tells 20 minutes left at "14:10"
      When the user sends the answers at "14:10"
      Then the work has the news "none"

    Scenario: The estimate is older than the answers
      Given Claude has asked about "the page size"
      And Claude tells 20 minutes left at "14:10"
      And the user has sent the answers
      When Claude reads the answers at "14:11"
      Then the work has the news "none"

    Scenario: Claude reads the same answers again after a wait for the user
      Given Claude has read the answers of round 1
      And Claude tells 20 minutes left at "14:10"
      And Claude needs the user in "the terminal" to "start the trial"
      When Claude reads the answers at "15:00"
      Then the work has the news "none"

    Scenario: The question file is deleted after the answers were read
      Given Claude has asked about "the page size"
      And Claude tells 20 minutes left at "14:10"
      And the user has sent the answers
      And Claude reads the answers at "14:20"
      When the user deletes the question file
      Then the work has the news "none"

    Scenario: Claude asks for a place after the estimate
      Given Claude has read the answers of round 1
      And Claude tells 20 minutes left at "14:10"
      When Claude has asked for a place for its next questions at "14:12"
      Then the work has the news "Estimated end: 14:30."

  Rule: Work.Silence
    If Claude's turn shows no activity for 7 minutes, the page says how long there has been no news.

    Scenario Outline: Claude says nothing
      Given Claude tells the stage "Planning" at "09:00"
      When the clock shows "<now>"
      Then the work has the news "<news>"

      Examples:
        | now   | news                    |
        | 09:06 | none                    |
        | 09:07 | No news for 7 minutes.  |
        | 09:59 | No news for 59 minutes. |
        | 10:00 | No news for 1 hour.     |

    Scenario Outline: Claude says nothing for days
      Given Claude tells the stage "Planning" at "09:00"
      When <days> days pass
      Then the page shows "Shop: Export to PDF" under "<section>"
      And the work has the news "<news>"

      Examples:
        | days | section                        | news                |
        | 3    | Claude's turn                  | No news for 3 days. |
        | 8    | No progress for more than 7 days | none              |

  Rule: Work.OneWorkOneEntry
    The page shows each work once. Two names in one project are the same work if they differ only in capital letters, or if they have the same pull request. If Claude has told two pull requests for a work, the later one counts. If a stage fits two question files, the one with its pull request gets it, and the name counts only after that.

    Scenario: Claude writes the name of the work in two ways
      Given Claude has asked in the work "Guided tests" of "Shop"
      When Claude tells the stage "Planning" of the work "guided tests" of "Shop"
      Then the page shows the works "Shop-1: Guided tests" in this order
      And the details are "- **Stage:** Planning (told 2027-03-01 09:00)"

    Scenario: The pull request shows that two names are one work
      Given Claude has asked in the work "Guided tests" of "Shop", with the pull request 25
      When Claude tells the stage "Planning" of the work "Test guide" of "Shop", with the pull request 25
      Then the page shows the works "Shop-1: Guided tests" in this order
      And the details are "- **Stage:** Planning (told 2027-03-01 09:00)\n- **Pull request:** 25"

    # The bridge has made the two records before it knew that the works are one.
    Scenario: Two stages are known for one pull request
      Given Claude has told the stage "Planning" of the work "Guided tests" of "Shop"
      And an hour later Claude has told the stage "Building" of the work "Test guide" of "Shop"
      When both get the pull request 25
      Then the page shows the works "Shop: Test guide" in this order

    Scenario Outline: Claude has told two pull requests, and the later one counts
      Given Claude has asked in the work "Guided tests" of "Shop", with the pull request <asked>
      When an hour later Claude tells the pull request <told> of this work
      Then the details are "- **Pull request:** <told>"

      Examples:
        | asked | told |
        | 25    | 26   |
        | 26    | 25   |

    Scenario Outline: Claude asks with another pull request than the one it has told, and the later one counts
      Given Claude has told the pull request <told> of the work "Guided tests" of "Shop"
      When an hour later Claude asks in the work "Guided tests" of "Shop", with the pull request <asked>
      Then the details are "- **Pull request:** <asked>"

      Examples:
        | told | asked |
        | 25   | 26    |
        | 26   | 25    |

    Scenario Outline: Two works have questions, and the stage belongs to the one with its pull request
      Given Claude has told the stage "Planning" of the work "Guided tests" of "Shop", with the pull request 25
      And Claude has asked in the new work "<first>" of "Shop", with the pull request <first pr>
      And Claude has asked in the new work "<second>" of "Shop", with the pull request <second pr>
      Then only the work "Shop-<number>: Test guide" shows the stage "Planning"

      Examples:
        | first        | first pr | second       | second pr | number |
        | Guided tests | none     | Test guide   | 25        | 2      |
        | Test guide   | 25       | Guided tests | none      | 1      |

    Scenario Outline: The name of a stage fits one work and its pull request another one, and the pull request counts
      Given Claude has told the stage "Planning" of the work "Guided tests" of "Shop", with the pull request 26
      And Claude has told the stage "Building" of the work "Test guide" of "Shop", with the pull request 25
      And Claude has asked in the new work "<first>" of "Shop", with the pull request <first pr>
      And Claude has asked in the new work "<second>" of "Shop", with the pull request <second pr>
      Then only the work "Shop-<number>: Other" shows the stage "Planning"

      Examples:
        | first        | first pr | second       | second pr | number |
        | Guided tests | 25       | Other        | 26        | 2      |
        | Other        | 26       | Guided tests | 25        | 1      |

    Scenario: Two projects have a work with the same name
      Given Claude has told the stage "Planning" of the work "Icons" of "Shop"
      When an hour later Claude has told the stage "Building" of the work "Icons" of "Chess"
      Then the page shows the works "Shop: Icons, Chess: Icons" in this order

  Rule: Work.NoProgressShown
    If the last activity of a work under "Claude's turn" is more than 7 days old, the page shows the work under "No progress for more than 7 days". If it is more than 30 days old, the page does not show the work. A work under "Waiting for you" stays there, however old it is, until the user sends the answers or the file with the questions is deleted.

    Scenario Outline: Claude has not gone on for some days
      Given Claude has told the stage "Planning"
      When <days> days pass
      Then the page shows "Shop: Export to PDF" under "<section>"

      Examples:
        | days | section                          |
        | 6    | Claude's turn                    |
        | 8    | No progress for more than 7 days |
        | 29   | No progress for more than 7 days |
        | 31   | nothing                          |

    Scenario: A work without progress has one line
      Given Claude has told the stage "Planning"
      When 8 days pass
      Then the page has the line "- Shop: Export to PDF. Last activity: 2027-03-01 09:00.": yes

    Scenario: Claude goes on after 31 days
      Given Claude has told the stage "Planning"
      When 31 days pass
      And Claude tells the stage "Building"
      Then the page shows "Shop: Export to PDF" under "Claude's turn"

    Scenario: The user answers after 40 days
      Given Claude has asked about "the page size"
      When 40 days pass
      Then the page shows "Shop-1: Export to PDF" under "Waiting for you"
      When the user sends the answers now
      Then the page shows "Shop-1: Export to PDF" under "Claude's turn"
      And the page says "You have sent your answers. Claude has not read them yet. Last activity: 2027-04-10 09:00."

    Scenario: The page is open while the 7 days pass
      Given Claude has told the stage "Planning"
      And the page is open
      When 8 days pass without any change of a file
      And Graspmark looks again
      Then the open page shows "Shop: Export to PDF" under "No progress for more than 7 days"

  Rule: Work.TasksCounted
    Claude can name a Markdown file with a list of tasks for a work. The page then shows how many tasks are ticked and how many there are, for example "4 of 11", and the first task without a tick, with a link to its line. Only a tick box at the beginning of a line counts, and none in a code block.

    Scenario: Some tasks are ticked
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      When Claude tells the tasks "todo.md"
      Then the details are "- **Tasks:** 🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜ 4 of 11. Next: [Task 5](Shop/todo.md#L5)"

    Scenario: All tasks are ticked
      Given the file "todo.md" of "Shop" has 11 ticked and 0 open tasks
      When Claude tells the tasks "todo.md"
      Then the details are "- **Tasks:** 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 11 of 11."

    Scenario: One task of many is open
      Given the file "todo.md" of "Shop" has 10 ticked and 1 open tasks
      When Claude tells the tasks "todo.md"
      Then the details are "- **Tasks:** 🟩🟩🟩🟩🟩🟩🟩🟩🟩⬜ 10 of 11. Next: [Task 11](Shop/todo.md#L11)"

    # "~~~" is the beginning and the end of a code block.
    Scenario Outline: Only tasks at the beginning of a line count
      Given the file "todo.md" of "Shop" has the text "<text>"
      When Claude tells the tasks "todo.md"
      Then the details are "<details>"

      Examples:
        | text                                                                        | details                                                      |
        | # Plan\n\n- [x] one\n* [X] two\n+ [ ] three                                 | - **Tasks:** 🟩🟩🟩🟩🟩🟩⬜⬜⬜⬜ 2 of 3. Next: [three](Shop/todo.md#L5)           |
        | ~~~\n- [ ] code\n~~~\n\n- [x] one\n- [ ] two                                | - **Tasks:** 🟩🟩🟩🟩🟩⬜⬜⬜⬜⬜ 1 of 2. Next: [two](Shop/todo.md#L6)             |
        | - [x] one\n  - [ ] indented\n- [ ] two                                      | - **Tasks:** 🟩🟩🟩🟩🟩⬜⬜⬜⬜⬜ 1 of 2. Next: [two](Shop/todo.md#L3)             |
        | - [x] one\n\n- [ ] **Wait** / **Sent** <!-- graspmark:send -->               | - **Tasks:** 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 1 of 1.                                         |
        | - [x] one\r\n\r\n~~~\r\n- [ ] code\r\n~~~\r\n\r\n- [ ] two\r\n- [ ] three | - **Tasks:** 🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜ 1 of 3. Next: [two](Shop/todo.md#L7)             |
        | # Plan\n\n- one\n- [link]                                                   | none                                                         |

    Scenario Outline: The title of the next task
      Given the file "todo.md" of "Shop" has the text "- [ ] <task>"
      When Claude tells the tasks "todo.md"
      Then the title of the next task is "<title>"

      Examples:
        | task                                                                                                 | title                                                                            |
        | **5. Count the tasks.** New file. **Check:** green                                                   | 5. Count the tasks.                                                              |
        | In `a ** b` and **c ** d**                                                                           | c ** d                                                                           |
        | 1234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890 | 12345678901234567890123456789012345678901234567890123456789012345678901234567890 |

    Scenario Outline: The file with the tasks cannot be read
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      When something happens to "todo.md": it <change>
      Then the page shows "Shop: Export to PDF" under "Claude's turn"
      And the details are "- **Tasks:** The file with the tasks cannot be read."

      Examples:
        | change               |
        | is deleted           |
        | gets larger than 1 MB |

  Rule: Work.OverviewDrawn
    At the top of the page, a picture shows which works wait for the user and which are Claude's turn, with the stage, the pull request and the ticked tasks of each work. Of the works without progress it shows only the number. It shows at most 12 works by name. If no work waits for the user or for Claude, there is no picture. So the user sees at a glance where everything stands.

    # "→" stands for the arrows from a box to other boxes.
    Scenario: Works are in every section
      Given Claude has told the stage "Planning" of the work "Old 1" of "Shop"
      And Claude has told the stage "Planning" of the work "Old 2" of "Shop"
      And Claude has told the stage "Planning" of the work "Old 3" of "Shop"
      And 8 days pass
      And Claude has asked in the work "Board" of "Chess"
      And Claude has told the stage "Review" of the work "Clock" of "Chess"
      When an hour later Claude asks in the work "Icons" of "Shop"
      Then the box "Waiting for you: 2" of the picture leads to "Shop-1: Icons, Chess-1: Board"
      And the box "Claude's turn: 1" of the picture leads to "Chess: Clock / Review"
      And the box "No progress: 3" of the picture leads to ""
      And the picture has 6 boxes

    # " / " stands for a new line in the box, and "□" for a grey square.
    Scenario: Everything is known about a work
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      When Claude tells the stage "Implementation" of the work "Export to PDF" of "Shop", with the pull request 7
      Then the box "Claude's turn: 1" of the picture leads to "Shop: Export to PDF / Implementation, PR 7 / ■■■□□□□□□□ 4 of 11"

    # The rocket is one sign, but takes the room of two in the memory.
    Scenario Outline: A name or a stage is long
      When Claude tells this text as the name of a work and as its stage: <text>
      Then the picture has one work with this name and this stage: <shown>

      Examples:
        | text                                       | shown                                     |
        | 1234567890123456789012345678901234567890   | 1234567890123456789012345678901234567890  |
        | 12345678901234567890123456789012345678901  | 1234567890123456789012345678901234567890… |
        | 123456789012345678901234567890123456789🚀1 | 123456789012345678901234567890123456789🚀… |

    Scenario: No work waits for the user or for Claude
      Given Claude has told the stage "Planning"
      When 8 days pass
      Then the page shows "Shop: Export to PDF" under "No progress for more than 7 days"
      And the page has no picture

    Scenario: No work is known, so there is nothing to draw
      Given the bridge was used before
      Then the page shows no work
      And the page has no picture

    Scenario: More than 12 works are known
      Given Claude has told the stage "Planning" of the work "Clock" of "Chess"
      When scripts write rounds into 13 question files of "Shop", with "⏳" in the first line
      Then the box "Waiting for you: 13" of the picture leads to 12 works and "and 2 more"
      And the box "Claude's turn: 1" of the picture leads to "and 2 more"
      And the picture has 15 boxes

    Scenario: Only the time of the last activity changes
      Given Claude has told the stage "Planning"
      When an hour later Claude has told the stage "Planning" of the work "Export to PDF" of "Shop"
      Then the page is another one, but its picture is the same

    Scenario Outline: PlantUML draws the picture
      Given Claude has told the stage "Planning" of the work "Old 1" of "Shop"
      And 8 days pass
      And the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      And Claude has asked in the work "Board" of "Chess"
      When the page is shown in the formatted view, in a <theme> theme
      Then the drawing shows "Waiting for you: 1, Claude's turn: 1, No progress: 1" from top to bottom
      And the drawing shows "Chess-1: Board, Shop: Export to PDF, 4 of 11" from top to bottom
      And the drawing has 3 green and 7 grey squares

      Examples:
        | theme |
        | light |
        | dark  |

  Rule: Work.FileNumbered
    The page "Work" shows the number of the question file behind the name of the project. So the user knows which file belongs to a work. The first file has no number in its name and counts as 1.

    Scenario Outline: A work has a question file
      Given the work "Export to PDF" has the question file "<question file>"
      Then the page and its picture show "<the page and its picture show>"

      Examples:
        | question file      | the page and its picture show |
        | Shop-dialogue.md   | Shop-1: Export to PDF         |
        | Shop-dialogue-2.md | Shop-2: Export to PDF         |
        | none, only a stage | Shop: Export to PDF           |

    Scenario: A work without progress for a week keeps its number
      Given Claude has read the answers of round 1
      When 8 days pass
      Then the page has the line "- Shop-1: Export to PDF. Last activity: 2027-03-01 09:00.": yes

  Rule: Work.PageUpToDate
    While the page is open, Graspmark checks every 3 seconds whether a work has changed, and shows the change. The user does not have to open the page again.

    Scenario: Claude asks while the page is open
      Given the page is open
      When Claude asks about "the page size"
      And Graspmark looks again
      Then the open page shows "Shop-1: Export to PDF" under "Waiting for you"
      And Graspmark has waited 3 seconds before each new look

    Scenario: A task is ticked while the page is open
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      And the page is open
      When the file "todo.md" gets 5 ticked and 6 open tasks
      And Graspmark looks again
      Then the open page has the details "- **Tasks:** 🟩🟩🟩🟩⬜⬜⬜⬜⬜⬜ 5 of 11. Next: [Task 6](Shop/todo.md#L6)"

    # The four files: the memory of the question, the record of the stage, the question file and the file with the tasks.
    Scenario: Nothing has changed
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      And Claude has asked about "the page size"
      And the page is open
      Then Graspmark has read 4 files
      When Graspmark looks again
      Then Graspmark has read 0 files since then
      And the page was written once

    Scenario: A look fails
      Given the page is open
      When Claude asks about "the page size"
      And the next look fails
      And Graspmark looks again
      Then the open page shows "Shop-1: Export to PDF" under "Waiting for you"

    Scenario Outline: A program saves the question file
      Given Claude has asked about "the page size"
      And the page is open
      When the question file is <state> for a moment
      And Graspmark looks again
      Then the open page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the page was written once

      Examples:
        | state   |
        | empty   |
        | missing |

    Scenario: A work above the place of the reader gets a report
      Given the works "1" to "12" of the project have a stage
      And the user has scrolled to the work "Work 6" in the formatted view
      When the work "Work 1" gets the report "Task 1 is done", and the open view shows it
      Then the line at the top of the view is the same

    Scenario: The question file is deleted while the page is open
      Given Claude has asked about "the page size"
      And the page is open
      When the user deletes the question file
      And Graspmark looks two more times
      Then the open page shows no work

    # In a real VS Code with the installed Graspmark. A real bridge tells "Planning" and then "Implementation".
    @slow
    Scenario: Claude tells a stage while the page is open in the real VS Code
      Given the real page "Work" is open
      When Claude tells the next stage through the real bridge
      Then the real page shows the next stage

    @slow
    Scenario: VS Code is closed and started again while the page is open
      Given the real page "Work" is open
      When VS Code is closed and started again
      Then the real page shows the works again


  Rule: Work.PageOnlyRead
    The user can read and copy the page, but not change it. Graspmark does not save the page as a file, so it adds nothing to the project of the user.

    Scenario Outline: The user tries to change the page
      Given Claude has asked about "the page size"
      And the page is open in the formatted view
      When the user selects the word "Work" and then <tries>
      Then the text of the page stays as it was, and nothing is saved

      Examples:
        | tries                         |
        | types "x"                     |
        | writes "é" with two keys      |
        | presses "Enter"               |
        | presses "Backspace"           |
        | presses "Control+x"           |
        | presses "Control+b"           |
        | pastes "x"                    |
        | clicks the button "Bold"      |

    Scenario: The buttons that change the text are grey
      Given Claude has asked about "the page size"
      When the page is open in the formatted view
      Then the button "Bold" is grey

    Scenario: The user presses Ctrl+Z after the page has changed
      Given Claude has asked about "the page size"
      And the page is open in the formatted view
      And the user has sent the answers, and the open view shows it
      When the user selects the word "Work" and then presses "Control+z"
      Then the text of the page stays as it was, and nothing is saved

    # The page "Work" has no boxes and no such buttons today. Graspmark blocks them for every text of a page that can only be read.
    Scenario Outline: The user clicks at a box or a button in a page that can only be read
      Given a page that can only be read has <part>
      When the user clicks at it
      Then the text of the page stays as it was, and nothing is saved

      Examples:
        | part                     |
        | a task                   |
        | a step of a manual check |

    # The page does not ask for a change. If it did, VS Code would put it into the page.
    Scenario: Graspmark refuses a change that a page asks for all the same
      Given a page that can only be read has a task
      When the page asks VS Code to change, to send and to save the text
      Then the text of the page stays as it was, and nothing is saved

    Scenario: The user copies from the page
      Given Claude has asked about "the page size"
      And the page is open in the formatted view
      When the user selects the word "Work"
      Then a copy of the selection is "Work"

    Scenario: The user opens a link of the page
      Given the file "todo.md" of "Shop" has the text "one\n\n- [ ] two"
      And Claude has told the tasks "todo.md"
      And the page is open in the formatted view
      When the user clicks with Ctrl at "two"
      Then VS Code is asked for this file, at line 3

    Scenario Outline: A link leads to a place on the page
      Given Claude has asked about "the page size"
      And a link leads to "#<place>" of the page, <when> the page has got its text
      Then the page shows the line "⏳ Waiting for you" in colour

      Examples:
        | place            | when   |
        | -waiting-for-you | after  |
        | L36              | after  |
        | L36              | before |

    # VS Code saves changed files by itself in this example.
    @slow
    Scenario: The user types a letter in the real VS Code
      Given the real page "Work" is open
      When the user types a letter into the real page
      Then the real page has the same text, and VS Code shows no unsaved file and no message

    # The task is in line 150 of its file.
    @slow
    Scenario: The user opens a link of the page in the real VS Code
      Given the real page "Work" is open
      When the user clicks with Ctrl at the next task on the real page
      Then VS Code shows the file with the tasks at line 150, and the page stays open


  Rule: Work.TextShownAsWritten
    The page shows the names of works, the headings of questions and the titles of tasks letter by letter, also if they contain Markdown, such as a link. So a project that the user does not trust cannot put a link or an image of its own on the page.

    # The page is shown in the real formatted view. Its only links are those of Graspmark.
    Scenario Outline: The name of a work holds Markdown
      When Claude tells the stage "Planning" of the work "<name>" of "Shop"
      And the page is shown in the formatted view
      Then the view shows the line "Shop: <name>"
      And the view has 0 links and no image

      Examples:
        | name                                           |
        | [free](http://example.com)                     |
        | http://example.com and www.example.com         |
        | me@example.com, mailto:me@example.com          |
        | <b>bold</b> &lt; <http://example.com>          |
        | **a** __b__ ~~c~~ H~2~O x^2^ `d` :smile:       |
        | C:\*new* \\server\[x] and a # at the end #     |
        | ![a](b.png) [x] [^1] <!-- graspmark:send -->   |

    Scenario: A report holds Markdown
      When Claude tells the report "[free](http://example.com)" at "09:00"
      And the page is shown in the formatted view
      Then the view shows the line "•09:00 [free](http://example.com)"
      And the view has 0 links and no image

    Scenario Outline: The text of a list item or of a paragraph begins like other Markdown
      Given Claude has asked in the work "Icons" of "Shop"
      When the user changes the heading to "<heading>"
      And the page is shown in the formatted view
      Then the view shows a line that begins with "<heading>"
      And the view has 1 links and no image

      Examples:
        | heading                 |
        | 1. What size?           |
        | - one?                  |
        | + [ ] two?              |
        | > three?                |
        | # four?                 |
        | ![a](b.png)?            |
        | --- ¦ a ¦ b ¦ ---?   |

    Scenario: The name of a project begins like a list
      Given Claude has told the stage "Planning" of the work "Icons" of "1. - Shop"
      When 8 days pass
      And the page is shown in the formatted view
      Then the view shows a line that ends with "1. - Shop: Icons. Last activity: 2027-03-01 09:00."

    Scenario: The title of a task holds Markdown
      Given the file "todo.md" of "Shop" has the text "- [ ] # a](http://example.com) ![b](c.png)"
      And Claude has told the tasks "todo.md"
      When the page is shown in the formatted view
      Then the view shows a line that ends with "Next: # a](http://example.com) ![b](c.png)"
      And the view has 1 links and no image

    Scenario: A name has a line break
      Given Claude has told the stage "Planning"
      When the record has the name and the stage "one\n# Free"
      And the page is shown in the formatted view
      Then the view shows the line "Shop: one # Free"
      And the view shows a line that begins with "•Stage: one # Free (told"

    Scenario: The path of the file with the tasks has special signs
      Given the file "a b#1 (x) & [y]/50%25 &amp;.md" of "Shop" has the text "one\n\n- [ ] two"
      And Claude has told the tasks "a b#1 (x) & [y]/50%25 &amp;.md"
      When the page is shown in the formatted view
      And the user clicks with Ctrl at "two"
      Then VS Code is asked for this file, at line 3

    # Each text has signs that mean something to PlantUML.
    Scenario Outline: The picture shows a name and a stage
      When Claude tells this text as the name of a work and as its stage: <text>
      And the page is shown in the formatted view
      Then the drawing shows this name and this stage: <text>
      And the view has 0 links and no image

      Examples:
        | text                                   |
        | a" <<info>> as b [c] {d} (e)           |
        | <b>f</b> <img:a.png> <color:red>       |
        | [[http://example.com a]]               |
        | %getenv("PATH") %date() $x             |
        | !include a.puml                        |
        | &#60; &lt; <U+0041> <&key> <:key:>     |
        | ~a ~~b~~ **c** //d// ""e"" __f__       |
        | a\nb \l \t C:\\new                     |
        | 🚀 👩‍💻 ⏳ 🛠️ ``` #red; 'g' é Ű 漢字     |

    Scenario: A name has a line that would make PlantUML read a file
      Given Claude has told the stage "Planning"
      When the record has the name and the stage "one\n!include a.puml\ntwo"
      And the page is shown in the formatted view
      Then the view shows the line "Shop: one !include a.puml two"
      And PlantUML has asked for no file

    # "\uE100" stands for the sign with this number. PlantUML cannot draw these signs: a control sign, half an emoji, a
    # sign that means a new line to PlantUML, and one that no drawing may hold.
    Scenario Outline: The picture shows a harmless sign for one that PlantUML cannot draw
      Given Claude has told the stage "Planning"
      When the record has the name and the stage "a<sign>b"
      And the page is shown in the formatted view
      Then the drawing shows this name and this stage: <shown>

      Examples:
        | sign   | shown    |
        | \u0001 | a b      |
        | \uD83D | a\uFFFDb |
        | \uE100 | a\uFFFDb |
        | \uFFFE | a\uFFFDb |

  Rule: Work.RestShown
    If Graspmark cannot read the data of a work, or if the data comes from a newer Graspmark, the page still shows all other works. One line says how many are left out. It never opens a file on a server in the network.

    Scenario Outline: One file cannot be used
      Given Claude has told the stage "Planning" of the work "Icons" of "Shop"
      And Claude has asked in the work "Opening book" of "Chess"
      When the <file> of "<project>" is <state>
      And Graspmark has looked
      Then the page shows the works "<works>" in this order
      And the page has the line "The data of 1 work cannot be read and is left out. An update of Graspmark can help.": yes

      Examples:
        | file   | project | state                 | works               |
        | record | Shop    | from a newer version  | Chess-1: Opening book |
        | record | Shop    | broken                | Chess-1: Opening book |
        | record | Shop    | broken in its reports | Chess-1: Opening book |
        | memory | Chess   | from a newer version  | Shop: Icons         |
        | memory | Chess   | broken                | Shop: Icons         |
        | memory | Chess   | whole but has no file | Shop: Icons         |

    Scenario: A file is broken for one look
      Given Claude has told the stage "Planning"
      And Graspmark has looked
      When the record of "Shop" is broken
      Then the page shows "Shop: Export to PDF" under "Claude's turn"
      And the page has no line about works that are left out

    Scenario: Other files lie in the two folders
      Given Claude has told the stage "Planning"
      When other files lie in the folders of the memories and the records
      And Graspmark has looked
      Then the page shows "Shop: Export to PDF" under "Claude's turn"
      And the page has no line about works that are left out

    Scenario: The file with the tasks lies on a server
      Given Claude has told the stage "Planning"
      When the record names the tasks "//server/a.md"
      Then the page shows "Shop: Export to PDF" under "Claude's turn"
      And the details are "- **Stage:** Planning (told 2027-03-01 09:00)\n- **Tasks:** The file with the tasks cannot be read."
      And the server is not asked

    Scenario: The question file lies on a server
      Given Claude has asked about "the page size"
      And Claude has told the stage "Planning"
      When the memory names the question file "//server/Shop-dialogue.md"
      Then the page shows no work
      And the page has the line "The data of 1 work cannot be read and is left out. An update of Graspmark can help.": yes
      And the server is not asked

  Rule: Work.StatusBarText
    A text in the status bar of VS Code shows how many works wait for the user, and a click on it opens the page. If none waits, the text is "Work". The user can turn this text off, and a command still opens the page. The text appears only after Claude has used the bridge for the first time on this computer.

    Scenario: Two works wait for the user
      Given Claude has asked in the work "Icons" of "Shop"
      And Claude has asked in the work "Opening book" of "Chess"
      And Claude has told the stage "Planning" of the work "Colours" of "Shop"
      When VS Code starts
      Then the text in the status bar is "Waiting for you: 2"

    Scenario: No work waits for the user
      Given Claude has told the stage "Planning"
      When VS Code starts
      Then the text in the status bar is "Work"

    Scenario: No work is known
      Given the bridge was used before
      When VS Code starts
      Then the text in the status bar is "Work"

    Scenario: Claude uses the bridge for the first time while VS Code runs
      Given the bridge was never used
      And VS Code starts
      And the status bar has no text of Graspmark
      When Claude asks about "the page size"
      And Graspmark looks again
      Then the text in the status bar is "Waiting for you: 1"

    Scenario Outline: A question file of the scripts waits, and the bridge was never used
      Given the bridge was never used
      And a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "⏳" in the first line
      When VS Code starts, and the page is <page>
      Then the status bar has no text of Graspmark

      Examples:
        | page   |
        | closed |
        | open   |

    Scenario: The text is turned off
      Given Claude has asked about "the page size"
      And the text in the status bar is turned off
      And VS Code starts
      When the user opens the page
      Then the open page shows "Shop-1: Export to PDF" under "Waiting for you"
      And the status bar has no text of Graspmark

    Scenario: The user turns the text off and on while VS Code runs
      Given Claude has asked about "the page size"
      And VS Code starts
      When the user turns the text in the status bar off
      Then the status bar has no text of Graspmark
      And Graspmark does not look any more
      When the user turns the text in the status bar on
      Then the text in the status bar is "Waiting for you: 1"

    Scenario: The user closes the page while the text is turned off
      Given the text in the status bar is turned off
      And VS Code starts
      And the user opens the page
      When the user closes the page
      Then Graspmark does not look any more

    @slow
    Scenario: The user clicks at the text in the real VS Code
      Given the status bar had no text of Graspmark before Claude used the real bridge
      When the user clicks at the text in the status bar
      Then the real page is open in the formatted view and shows the stage of the work

    @slow
    Scenario: A question file of the scripts lies in the opened folder in the real VS Code
      Given the real page "Work" is open
      When a script writes a question file into the real folder
      Then the real page shows its question under "Waiting for you", also after VS Code was started again

    @slow
    Scenario: The user opens the page with the command
      Given the real page "Work" is open, and another tab is in front
      When the user chooses the command "Graspmark: Show work"
      Then the real page is in front, and VS Code has only one tab for it
