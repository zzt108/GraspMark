Feature: Work
  # - Work: one job that Claude does in a project, such as "Export to PDF".
  # - Card: the part of the dashboard that shows one work.
  # - Bridge: the small program through which Claude reaches Graspmark. Claude asks, reads answers and tells the stage
  #   through it.
  # - Round: a set of questions that Claude asks at once.
  # - Look: Graspmark checks all works and brings the dashboard up to date.
  # - Stage: one line in which Claude tells where a work stands.
  # - Record and memory: what the bridge keeps of a work on the disk. The record holds the stage, the reports, the pull
  #   request and the file with the tasks. The memory holds the rounds.
  # - Done box: the last box of a question file. "Send" ticks it. While it is empty, the answers are not sent.
  # - Script: the older way, without the bridge, in which Claude asks in a question file.
  #
  # Claude is the AI that works. If an example does not name its harness, it runs in the desktop app of Claude Code.
  # If an example names no work, it is about "Export to PDF" in the project "Shop", and the folder of "Shop" is opened in
  # VS Code. The clock begins on 2027-03-01 at 09:00. "Shop/a.md" is the file "a.md" in the folder of the project "Shop".
  # "\n" stands for a line end.

  Rule: Work.WaitingShown
    A work is one job that a harness does in a project, for example "Export to PDF". The Work Dashboard shows the works of all projects on this computer. If a question waits for the user, the card of the work stands under "Waiting for you", with a link to the file with the questions. It stays there until the user sends the answers. The works of the folder that is opened in VS Code come first, then those with the latest activity.

    Scenario Outline: A question waits, whether its project is opened or not
      Given the folder of "<opened>" is opened in VS Code
      And Claude has read the answers of round 1
      When Claude asks about "the page size"
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card says "Round 2: the page size.", with the link "Open the questions" to "Shop/.doc/Shop-dialogue.md"

      Examples:
        | opened |
        | Shop   |
        | Chess  |
        | none   |

    Scenario: The user empties the done box after sending, before Claude has read the answers
      Given Claude has asked about "the page size"
      And the user has sent the answers
      When the user empties the done box
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"

    # The window of VS Code writes the pause into the first line.
    Scenario Outline: The user pauses
      Given Claude has asked about "the page size"
      And the user has sent the answers
      And Claude has read the answers, "<read>"
      When the user empties the done box, and the first line says that the user pauses
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card says "Paused. Press Send when you have finished.", with the link "Open the questions" to "Shop/.doc/Shop-dialogue.md"

      Examples:
        | read |
        | yes  |
        | no   |

    Scenario: The user has changed the heading of a round that waits
      Given Claude has asked about "the page size"
      When the user changes the heading to "My notes"
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card says "My notes.", with the link "Open the questions" to "Shop/.doc/Shop-dialogue.md"

    Scenario: A script writes a round into a file that the bridge knows
      Given Claude has read the answers of round 1
      When a script writes the round "Colours, round 7: the theme" into the same file, with "⏳" in the first line
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card says "Colours, round 7: the theme.", with the link "Open the questions" to "Shop/.doc/Shop-dialogue.md"

    Scenario: Claude needs the user in another place
      Given Claude has read the answers of round 1
      When Claude needs the user in "the *new* terminal" to "start `npm test`"
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card says "WAITING FOR YOU ELSEWHERE: the *new* terminal. One task: start `npm test`.", with the link "Open the questions" to "Shop/.doc/Shop-dialogue.md"

    Scenario: The user corrects an answer while Claude waits in another place
      Given Claude has read the answers of round 1
      And Claude needs the user in "the terminal" to "start the trial"
      When the user corrects an answer and sends it
      Then the dashboard shows "Shop-1: Export to PDF" under "In progress"

    Scenario: A question file of the scripts waits
      Given the bridge was used before
      When a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "⏳" in the first line
      Then the dashboard shows "Shop-2: PR 7, round 2: the theme" under "Waiting for you"
      And the only link of the card is "Open the questions", to "Shop/Shop-dialogue-2.md"

    Scenario: A question file of the scripts waits before Claude has used the bridge for the first time
      Given the bridge was never used
      And a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "⏳" in the first line
      When the user opens the dashboard
      And Graspmark looks again
      Then the open dashboard shows "Shop-2: PR 7, round 2: the theme" under "Waiting for you"

    Scenario: A question file of the scripts does not wait any more
      Given the bridge was used before
      When a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "✅" in the first line
      Then the dashboard shows no work

    Scenario: A script asks in the file of a finished work
      Given Claude has finished the work
      When a script writes the round "Colours, round 7: the theme" into the same file, with "⏳" in the first line
      Then the dashboard shows "Shop-1: Colours, round 7: the theme" under "Waiting for you"

    Scenario: The question file is deleted
      Given Claude has asked about "the page size"
      When the user deletes the question file
      Then the dashboard shows no work

    Scenario Outline: No work of the opened folder is known
      Given the folder of "<opened>" is opened in VS Code
      When Claude asks about "the page size"
      Then the dashboard says "No work of the opened folder is known.": <line>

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
      Then the dashboard shows the works "<works>" in this order

      Examples:
        | opened | works                                |
        | Chess  | Chess-1: Opening book, Shop-1: Icons |
        | none   | Shop-1: Icons, Chess-1: Opening book |

    # "Work 10" has the later activity. A report must not move it in front of "Work 2".
    Scenario: The works in progress are in the order of their names
      Given Claude has told the stage "Planning" of the work "Work 2" of "Shop"
      When an hour later Claude has told the stage "Planning" of the work "Work 10" of "Shop"
      Then the dashboard shows the works "Shop: Work 2, Shop: Work 10" in this order

  Rule: Work.WaitingTime
    A card under "Waiting for you" says for how long the work has been waiting for the user. If Graspmark does not know it, for example after a pause, the card leaves it out. The time does not change the order of the cards.

    Scenario Outline: The time passes
      Given the clock shows "09:20"
      And Claude has asked about "the page size"
      When <minutes> minutes pass
      Then the card says how long the work waits: "<waiting>"

      Examples:
        | minutes | waiting                        |
        | 0       | Waiting for less than a minute |
        | 25      | Waiting for 25 minutes         |
        | 130     | Waiting for 2 hours            |

    Scenario: Claude hands the same questions over again
      Given Claude has asked about "the page size"
      And 25 minutes pass
      When Claude hands the same questions over again
      Then the card says how long the work waits: "Waiting for 25 minutes"

    Scenario: Claude needs the user in another place
      Given Claude has read the answers of round 1
      And 60 minutes pass
      And Claude needs the user in "the terminal" to "start the trial"
      When 25 minutes pass
      Then the card says how long the work waits: "Waiting for 25 minutes"

    Scenario: The user pauses after sending
      Given Claude has read the answers of round 1
      When the user empties the done box
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card says how long the work waits: "nothing"

    Scenario: A question file of the scripts waits
      Given the bridge was used before
      When a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "⏳" in the first line
      Then the card says how long the work waits: "nothing"

    # An old bridge keeps the time of the round before.
    Scenario: An old bridge asks the next round
      Given Claude has read the answers of round 1
      When an old bridge asks about "the margins"
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card says how long the work waits: "nothing"

    # Both works wait for the user in question files. The first one has waited longer.
    Scenario: A work that has waited longer stays below
      Given the folder of "none" is opened in VS Code
      And Claude has asked in the work "Opening book" of "Chess"
      When an hour later Claude asks in the work "Icons" of "Shop"
      Then the dashboard shows the works "Shop-1: Icons, Chess-1: Opening book" in this order

  Rule: Work.InProgressShown
    If no question waits for the user in a work, its card stands under "In progress". It also shows the time of the last activity: the harness asked, read answers or told something, the user sent answers, or the file with the tasks changed. The works of the opened folder come first, then the order is by project and name, so that a report does not move a card.

    Scenario: The user has sent the answers
      Given Claude has asked about "the page size"
      When the user sends the answers at "11:40"
      Then the dashboard shows "Shop-1: Export to PDF" under "In progress"
      And the card says "You have sent your answers. Claude Code has not read them yet."
      And the last activity on the card is "11:40"

    Scenario: Claude has read the answers
      Given Claude has asked about "the page size"
      And the user has sent the answers
      When Claude reads the answers at "11:40"
      Then the dashboard shows "Shop-1: Export to PDF" under "In progress"
      And the card says "Claude Code has read your answers."
      And the last activity on the card is "11:40"

    Scenario: Claude has written the next round and not handed it over
      Given Claude has read the answers of round 1
      When Claude writes questions about "the margins", but does not hand them over
      Then the dashboard shows "Shop-1: Export to PDF" under "In progress"
      And the card says "Claude Code writes new questions."
      And the last activity on the card is "09:00"

    Scenario: Claude has only told a stage
      When Claude tells the stage "Planning" at "09:05"
      Then the dashboard shows "Shop: Export to PDF" under "In progress"
      And the last activity on the card is "09:05"

    Scenario: The work is finished
      Given Claude has told the stage "Planning"
      When Claude finishes the work
      Then the dashboard shows no work

    Scenario: An old bridge finishes the work and leaves its stage behind
      Given Claude has told the stage "Planning"
      When an old bridge finishes the work, which does not know the stage
      Then the dashboard shows no work
      When Claude tells the stage "More work" at "12:00"
      Then the dashboard shows "Shop: Export to PDF" under "In progress"

    Scenario: Claude has only asked for a place for its questions
      When Claude asks the bridge for a place for its questions
      Then the dashboard shows no work

    Scenario: The file with the tasks was changed last
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      When the file "todo.md" is changed at "11:40"
      And the last activity on the card is "11:40"

    # Graspmark gives a file the time 1990-01-01 for a moment while VS Code saves it.
    Scenario: VS Code saves the file with the tasks
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      And the file "todo.md" is changed 20 days later
      And Graspmark has looked
      When the file "todo.md" has the time 1990-01-01 for a moment
      Then the dashboard shows "Shop: Export to PDF" under "In progress"
      And the last activity on the card is "09:00"

  Rule: Work.HarnessShown
    A harness is the program in which the AI runs, such as Claude Code, OpenCode or Codex. Each card names the harness that does the work. If several harnesses have worked on it, the card names the last one. If Graspmark does not know the harness, the card says "The agent".

    Scenario Outline: The harness tells the bridge its name
      Given the harness "<client>" with the title "<title>" calls the bridge
      When Claude has read the answers of round 1
      Then the card names the harness "<shown>"
      And the card says "<shown> has read your answers."

      Examples:
        | client           | title                                                        | shown                                   |
        | claude-code      |                                                              | Claude Code                             |
        | opencode         |                                                              | OpenCode                                |
        | codex-mcp-client |                                                              | Codex                                   |
        | my-agent         | My Agent                                                     | My Agent                                |
        | my-agent         | 123456789\n123456789 123456789 123456789 123456789 123456789 | 123456789 123456789 123456789 123456789 |

    Scenario: Another harness goes on with the work
      Given Claude works in "Claude Code"
      And Claude has read the answers of round 1
      When Claude works in "OpenCode"
      And Claude tells the stage "Planning"
      Then the card names the harness "OpenCode"

    Scenario: An old bridge has made the work
      Given Claude works in "a harness that tells no name"
      When Claude has read the answers of round 1
      Then the card names the harness "The agent"
      And the card says "The agent has read your answers."

    Scenario: A question file of the scripts waits
      Given the bridge was used before
      When a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "⏳" in the first line
      Then the card names the harness "The agent"

    Scenario: The name of the harness has a wrong form in the record
      Given Claude tells the report "Task 1 is done" at "09:05"
      When the record names the harness 5
      Then the card names the harness "The agent"
      And the card has the reports "09:05 Task 1 is done"

  Rule: Work.SessionOpened
    A session is one conversation with a harness. If Graspmark knows the session that does the work, the card has a link that opens this session in the desktop app of the harness. This works for Claude Code, if it runs in its desktop app, for OpenCode and for Codex. All other cards have no such link.

    Scenario Outline: The user switches to the session
      Given Claude works in "<harness>"
      And Claude has told the stage "Planning"
      When the user clicks at the link "Switch to <harness>"
      Then this opens: <address>

      Examples:
        | harness     | address                                                                   |
        | Claude Code | claude://code/continue?session=local_1b2c3d4e-0a1b-4c2d-8e3f-0123456789ab |
        | OpenCode    | opencode://session/ses_d2887252bffeJiAj1ahSsdBx3n                         |
        | Codex       | codex://threads/1b2c3d4e-0a1b-4c2d-8e3f-0123456789ab                      |

    Scenario Outline: The session is not known, or has no app
      Given Claude works in "<harness>"
      When Claude tells the stage "Planning"
      Then the links of the card are "Open the folder"

      Examples:
        | harness                                    |
        | Claude Code in a terminal                  |
        | Claude Code with the session id x&y        |
        | OpenCode with the session id x&y           |
        | OpenCode, started by Claude Code           |
        | an unknown harness, started by Claude Code |

  Rule: Work.StartShown
    Each card shows when the work began: the time at which a harness told Graspmark of it for the first time. If this time is not known, the card leaves it out.

    Scenario: Claude tells of the work first, and asks later
      Given Claude tells the stage "Planning" at "09:00"
      When the clock shows "09:20"
      And Claude asks about "the page size"
      Then the card shows the start "Started 09:00"

    Scenario: The work began on another day
      Given Claude tells the stage "Planning" at "09:00"
      When 1 days pass
      Then the card shows the start "Started 2027-03-01 09:00"

    Scenario: The work is older than this line
      Given an old bridge has told the stage "Planning"
      Then the card shows the start "nothing"
      When Claude tells the stage "Building"
      Then the card still shows the start "nothing"

    Scenario: The question file is deleted, and Claude asks again
      Given Claude has asked about "the page size"
      And Claude has told the stage "Planning"
      And the user deletes the question file
      When the clock shows "09:20"
      And Claude asks about "the margins"
      Then the card shows the start "Started 09:00"

  Rule: Work.StageShown
    A harness can tell in one line where a work stands, for example "Phase 3, implementation". The card shows this line and the time when the harness told it. The harness can forget to tell a new line, and the time shows the user that the line can be out of date.

    Scenario: The stage is older than the last activity
      Given Claude has asked about "the page size"
      And the user has sent the answers
      And Claude tells the stage "Phase 3, implementation" at "09:05"
      When Claude reads the answers at "11:40"
      And the card says "Claude Code has read your answers."
      And the last activity on the card is "11:40"
      And the card shows the stage "Phase 3, implementation (told 09:05)"

    Scenario: No stage was told
      When Claude has asked about "the page size"
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card shows the stage "nothing"

  Rule: Work.Reports
    A report is one line in which the harness says what it has finished or does now. Each card lists the reports since the user first answered the latest round of questions, with their times. If the user corrects these answers and sends them again, the list goes on. If the user answers the next round, the list starts again. The card shows the last 3 reports, and the button "Show earlier reports" shows the others.

    Scenario: The user answers, and Claude goes on
      Given Claude has asked about "the page size"
      And Claude tells the report "Task 1 is done" at "09:05"
      And Claude tells the report "Task 2 is done" at "09:10"
      Then the card has the reports "09:05 Task 1 is done / 09:10 Task 2 is done"
      When the user sends the answers at "09:20"
      Then the card has the reports "none"
      When Claude reads the answers at "09:25"
      And Claude tells the report "Task 3 runs" at "09:30"
      Then the card has the reports "09:30 Task 3 runs"

    Scenario: The user corrects an answer
      Given Claude has read the answers of round 1
      And Claude tells the report "Task 3 runs" at "09:30"
      When the clock shows "09:40"
      And the user corrects an answer and sends it
      Then the card has the reports "09:30 Task 3 runs"
      When Claude reads the answers at "09:45"
      Then the card still has the reports "09:30 Task 3 runs"

    Scenario: Claude asks the next round, and the user answers it
      Given Claude has read the answers of round 1
      And Claude tells the report "Task 3 runs" at "09:30"
      When Claude asks about "the margins"
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the card has the reports "09:30 Task 3 runs"
      When the user sends the answers at "09:50"
      Then the card has the reports "none"

    Scenario: Claude reports before it reads the answers
      Given Claude has asked about "the page size"
      And the user sends the answers at "10:00"
      When Claude tells the report "Task 1 is done" at "10:02"
      And Claude reads the answers at "10:05"
      Then the card has the reports "10:02 Task 1 is done"

    # An old bridge does not keep the time at which the user has sent the answers.
    Scenario: The answers are read through an old bridge
      Given Claude has asked about "the page size"
      And Claude tells the report "Task 1 is done" at "09:05"
      When an old bridge reads the answers at "09:20"
      Then the card has the reports "none"
      When Claude tells the report "Task 2 runs" at "09:30"
      Then the card has the reports "09:30 Task 2 runs"

    Scenario: The question file is deleted
      Given Claude has asked about "the page size"
      And Claude tells the report "Task 1 is done" at "09:05"
      And the user sends the answers at "09:10"
      And Claude reads the answers at "09:15"
      And Claude tells the report "Task 2 runs" at "09:20"
      When the user deletes the question file
      Then the card has the reports "09:20 Task 2 runs"

    Scenario: A report is of another day
      Given Claude tells the report "Task 1 is done" at "09:05"
      When 1 days pass
      Then the card has the reports "2027-03-01 09:05 Task 1 is done"

    Scenario: The work has 5 reports
      Given Claude tells the reports "Task 1" to "Task 5"
      When the user looks at the dashboard
      Then the user sees the reports "Task 3, Task 4, Task 5"
      When the user clicks at the button "Show earlier reports"
      Then the user sees the reports "Task 1, Task 2, Task 3, Task 4, Task 5"

    Scenario: The work has 3 reports
      Given Claude tells the reports "Task 1" to "Task 3"
      When the user looks at the dashboard
      Then the user sees the reports "Task 1, Task 2, Task 3"
      And there is no button "Show earlier reports"

  Rule: Work.EstimatedEnd
    Each card of a work in progress says at what time the harness expects to end. When that time has passed, the card says that the work is overdue. While the work waits for the user, or the harness has not read the answers yet, the card says instead how long the harness needs. In all cases, the card says "No estimate" if the harness has not told one.

    Scenario Outline: Claude says how long it needs after the answers
      Given Claude asks at "13:50", and needs <minutes> minutes after the answers
      Then the card shows the estimate "Claude Code needs about <text> after your answers"
      When the user sends the answers at "13:55"
      Then the card shows the estimate "Claude Code needs about <text>"
      When Claude reads the answers at "14:00"
      Then the card shows the estimate "Estimated end: <end>"

      Examples:
        | minutes | text              | end   |
        | 40      | 40 minutes        | 14:40 |
        | 90      | 1 hour 30 minutes | 15:30 |

    Scenario Outline: The time of the estimate passes
      Given Claude tells 20 minutes left at "<told>"
      When the clock shows "<now>"
      Then the card shows the estimate "<estimate>"

      Examples:
        | told  | now   | estimate                        |
        | 14:10 | 14:10 | Estimated end: 14:30            |
        | 14:10 | 14:31 | Estimated end: 14:30, Overdue   |
        | 23:50 | 23:50 | Estimated end: 2027-03-02 00:10 |

    Scenario: Claude tells no estimate
      Given Claude has asked about "the page size"
      Then the card shows the estimate "No estimate"
      When the user sends the answers at "14:00"
      Then the card still shows the estimate "No estimate"

    Scenario: Claude has read the answers and tells no estimate
      Given Claude has read the answers of round 1
      Then the card shows the estimate "No estimate"

    Scenario: Claude corrects the estimate, and the user corrects an answer
      Given Claude asks at "13:50", and needs 40 minutes after the answers
      And the user sends the answers at "13:55"
      And Claude reads the answers at "14:00"
      When Claude tells 60 minutes left at "14:10"
      Then the card shows the estimate "Estimated end: 15:10"
      When the user corrects an answer and sends it
      And Claude reads the answers at "14:20"
      Then the card shows the estimate "Estimated end: 15:00"

    Scenario: Claude needs the user in another place
      Given Claude has read the answers of round 1
      When Claude needs the user in another place, and then 30 minutes
      Then the card shows the estimate "Claude Code needs about 30 minutes after your answers"
      When Claude reads the answers at "15:30"
      Then the card shows the estimate "Estimated end: 16:00"

    Scenario: The estimate was told for the round before
      Given Claude asks at "13:50", and needs 40 minutes after the answers
      And the user sends the answers at "13:55"
      And Claude reads the answers at "14:00"
      When Claude asks about "the margins"
      Then the card shows the estimate "No estimate"

  Rule: Work.Silence
    If a work in progress shows no activity for 7 minutes, its card says how long there has been no news.

    Scenario Outline: Claude says nothing
      Given Claude tells the stage "Planning" at "09:00"
      When the clock shows "<now>"
      Then the card says how long there was no news: "<news>"

      Examples:
        | now   | news                   |
        | 09:06 | nothing                |
        | 09:07 | No news for 7 minutes  |
        | 09:59 | No news for 59 minutes |
        | 10:00 | No news for 1 hour     |

    Scenario Outline: Claude says nothing for days
      Given Claude tells the stage "Planning" at "09:00"
      When <days> days pass
      Then the dashboard shows "Shop: Export to PDF" under "<section>"
      And the card says how long there was no news: "<news>"

      Examples:
        | days | section                          | news               |
        | 3    | In progress                      | No news for 3 days |
        | 8    | No progress for more than 7 days | nothing            |

  Rule: Work.PullRequestLinked
    A card shows the number of the pull request that the harness has told. If the project comes from github.com, the number is a link to the pull request. Graspmark builds the address from the address of the repository in the settings of Git, and asks nobody on the network.

    Scenario Outline: The project comes from github.com
      Given the settings of Git name the address "<address>"
      And Claude has told the pull request 7
      When the user clicks at the link "Pull request 7"
      Then this opens: https://github.com/a/b/pull/7

      Examples:
        | address                          |
        | https://github.com/a/b.git       |
        | git@github.com:a/b.git           |
        | ssh://git@github.com/a/b         |
        | https://me:secret@github.com/a/b |

    Scenario Outline: The address leads to another place
      Given the settings of Git name the address "<address>"
      When Claude has told the pull request 7
      Then the card shows "Pull request 7" without a link

      Examples:
        | address                        |
        | https://gitlab.com/a/b.git     |
        | https://github.com/a/b/../../x |

    Scenario: The project lies on a server
      Given Claude has told the pull request 7
      When the record names the project "//server/Shop"
      Then the card shows "Pull request 7" without a link
      And the server is not asked

  Rule: Work.FolderOpened
    If Graspmark knows the folder of the project, the card has a link that opens it. The user can name a program for it in a setting, and it must be an .exe file on this computer. Without the setting, the file manager of the system opens the folder, such as the Explorer. If the program is something else, if the folder is missing, or if one of them is on a network path, such as \\server\share, Graspmark opens nothing and says so.

    # "file manager" stands for the one of the system.
    Scenario Outline: The folder opens
      Given the setting names the program "<program>"
      And Claude has told the stage "Planning"
      When the user clicks at the link "Open the folder"
      Then this opens: <opens>

      Examples:
        | program               | opens                            |
        |                       | file manager Shop                |
        | C:\Tools\x.exe        | C:/Tools/x.exe Shop              |
        | C:\Tools\TOTALCMD.EXE | C:/Tools/TOTALCMD.EXE /O /T Shop |

    Scenario Outline: The setting names something else than a program on this computer
      Given the setting names the program "<program>"
      And Claude has told the stage "Planning"
      When the user clicks at the link "Open the folder"
      Then nothing opens, and a message says: the setting "graspmark.work.folderProgram" has to be the full path of an .exe file on this computer

      Examples:
        | program        |
        | x.exe          |
        | C:\x.cmd       |
        | \\server\x.exe |

    Scenario Outline: There is no folder to open
      Given Claude has told the stage "Planning" of the work "Icons" of "Chess"
      When something happens to the folder of "Chess": <what>
      And the user clicks at the link "Open the folder"
      Then nothing opens, and a message says: <message>

      Examples:
        | what                   | message                                             |
        | it is deleted          | there is no folder at Chess                         |
        | a file is in its place | there is no folder at Chess                         |
        | it is on a server      | it is not a folder on this computer: //server/Chess |

    Scenario: The program does not start
      Given the setting names the program "C:\Tools\x.exe"
      And this program does not start
      And Claude has told the stage "Planning"
      When the user clicks at the link "Open the folder"
      Then nothing opens, and a message says: this program did not start: C:/Tools/x.exe

    Scenario: The project is not known
      Given the bridge was used before
      When a script writes the round "PR 7, round 2: the theme" into "Shop/Shop-dialogue-2.md", with "⏳" in the first line
      Then the links of the card are "Open the questions"

  Rule: Work.LinksOpened
    A click on a link of the dashboard opens it, without Ctrl. If the work has left the dashboard since then, the click opens nothing.

    Scenario Outline: The user clicks at the next task
      Given the file "<file>" of "Shop" has the text "one\n\n- [ ] two"
      And Claude has told the tasks "<file>"
      And the user looks at the dashboard
      When the user clicks at "two" without Ctrl
      Then this opens: Shop/<file>#L3

      Examples:
        | file                           |
        | todo.md                        |
        | a b#1 (x) & [y]/50%25 &amp;.md |

    Scenario: The user clicks at the link to the questions
      Given Claude has asked about "the page size"
      And the user looks at the dashboard
      When the user clicks at "Open the questions" without Ctrl
      Then this opens: Shop/.doc/Shop-dialogue.md

    # The page has the new data a moment later.
    Scenario: The work has left the dashboard
      Given Claude has told the stage "Planning"
      And the user looks at the dashboard
      When Claude finishes the work
      And Graspmark looks again
      And the user clicks at "Open the folder" without Ctrl
      Then nothing opens

    Scenario Outline: The page asks for something that it does not know from Graspmark
      Given Claude has told the stage "Planning"
      And the dashboard is open
      When the page sends the key "<key>" and the kind "<kind>"
      Then nothing opens

      Examples:
        | key               | kind              |
        | C:/a.md           | folder            |
        | https://a.example | session           |
        | that of the work  | https://a.example |
        | that of the work  | task              |
        | that of the work  | pullRequest       |

    Scenario: Two projects have the same name, and a work with the same name
      Given Claude has told the stage "Planning" of the work "Icons" of "a/Shop"
      And Claude has told the stage "Building" of the work "Icons" of "b/Shop"
      When the user clicks at the link "Open the folder" on the card with the stage "Building"
      Then this opens: file manager b/Shop

    # The task is in line 150 of its file.
    @slow
    Scenario: The user opens the next task in the real VS Code
      Given the real dashboard is open
      When the user clicks at the next task on the real dashboard
      Then VS Code shows the file with the tasks at line 150, and the dashboard stays open

  Rule: Work.OneWorkOneEntry
    The dashboard shows each work once. Two names in one project are the same work if they differ only in capital letters, or if they have the same pull request. If a harness has told two pull requests for a work, the later one counts. If a stage fits two question files, the one with its pull request gets it, and the name counts only after that.

    Scenario: Claude writes the name of the work in two ways
      Given Claude has asked in the work "Guided tests" of "Shop"
      When Claude tells the stage "Planning" of the work "guided tests" of "Shop"
      Then the dashboard shows the works "Shop-1: Guided tests" in this order
      And the card shows the stage "Planning (told 09:00)"

    Scenario: The pull request shows that two names are one work
      Given Claude has asked in the work "Guided tests" of "Shop", with the pull request 25
      When Claude tells the stage "Planning" of the work "Test guide" of "Shop", with the pull request 25
      Then the dashboard shows the works "Shop-1: Guided tests" in this order
      And the card shows the stage "Planning (told 09:00)"
      And the card has the pull request 25

    # The bridge has made the two records before it knew that the works are one.
    Scenario: Two stages are known for one pull request
      Given Claude has told the stage "Planning" of the work "Guided tests" of "Shop"
      And an hour later Claude has told the stage "Building" of the work "Test guide" of "Shop"
      When both get the pull request 25
      Then the dashboard shows the works "Shop: Test guide" in this order

    Scenario Outline: Claude has told two pull requests, and the later one counts
      Given Claude has asked in the work "Guided tests" of "Shop", with the pull request <asked>
      When an hour later Claude tells the pull request <told> of this work
      Then the card has the pull request <told>

      Examples:
        | asked | told |
        | 25    | 26   |
        | 26    | 25   |

    Scenario Outline: Claude asks with another pull request than the one it has told, and the later one counts
      Given Claude has told the pull request <told> of the work "Guided tests" of "Shop"
      When an hour later Claude asks in the work "Guided tests" of "Shop", with the pull request <asked>
      Then the card has the pull request <asked>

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
      Then the dashboard shows the works "Shop: Icons, Chess: Icons" in this order

  Rule: Work.NoProgressShown
    If the last activity of a work in progress is more than 7 days old, the dashboard shows the work in one line under "No progress for more than 7 days", without a card. If it is more than 30 days old, the dashboard does not show the work. A work under "Waiting for you" stays there, however old it is, until the user sends the answers or deletes the file with the questions.

    Scenario Outline: Claude has not gone on for some days
      Given Claude has told the stage "Planning"
      When <days> days pass
      Then the dashboard shows "Shop: Export to PDF" under "<section>"

      Examples:
        | days | section                          |
        | 6    | In progress                      |
        | 8    | No progress for more than 7 days |
        | 29   | No progress for more than 7 days |
        | 31   | nothing                          |

    Scenario: A work without progress has one line
      Given Claude has told the stage "Planning"
      When 8 days pass
      Then the dashboard has the line "Shop: Export to PDF. Last activity: 2027-03-01 09:00"

    Scenario: Claude goes on after 31 days
      Given Claude has told the stage "Planning"
      When 31 days pass
      And Claude tells the stage "Building"
      Then the dashboard shows "Shop: Export to PDF" under "In progress"

    Scenario: The user answers after 40 days
      Given Claude has asked about "the page size"
      When 40 days pass
      Then the dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      When the user sends the answers now
      Then the dashboard shows "Shop-1: Export to PDF" under "In progress"
      And the card says "You have sent your answers. Claude Code has not read them yet."
      And the last activity on the card is "09:00"

    Scenario: The dashboard is open while the 7 days pass
      Given Claude has told the stage "Planning"
      And the dashboard is open
      When 8 days pass without any change of a file
      And Graspmark looks again
      Then the open dashboard shows "Shop: Export to PDF" under "No progress for more than 7 days"

  Rule: Work.TasksCounted
    A harness can name a Markdown file with a list of tasks for a work. The dashboard then shows how many tasks are ticked and how many there are, for example "4 of 11", and the first task without a tick, with a link to its line. Only a tick box at the beginning of a line counts, and none in a code block.

    Scenario: Some tasks are ticked
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      When Claude tells the tasks "todo.md"
      Then the card shows the tasks "4 of 11, next: Task 5, line 5"

    Scenario Outline: The bar is as long as the share of the ticked tasks
      Given the file "todo.md" of "Shop" has <ticked> ticked and <open> open tasks
      And Claude has told the tasks "todo.md"
      When the user looks at the dashboard
      Then the bar of the tasks is filled to <percent> percent

      Examples:
        | ticked | open | percent |
        | 0      | 4    | 0       |
        | 1      | 3    | 25      |
        | 4      | 0    | 100     |

    Scenario: All tasks are ticked
      Given the file "todo.md" of "Shop" has 11 ticked and 0 open tasks
      When Claude tells the tasks "todo.md"
      Then the card shows the tasks "11 of 11"

    Scenario: One task of many is open
      Given the file "todo.md" of "Shop" has 10 ticked and 1 open tasks
      When Claude tells the tasks "todo.md"
      Then the card shows the tasks "10 of 11, next: Task 11, line 11"

    # "~~~" is the beginning and the end of a code block.
    Scenario Outline: Only tasks at the beginning of a line count
      Given the file "todo.md" of "Shop" has the text "<text>"
      When Claude tells the tasks "todo.md"
      Then the card shows the tasks "<tasks>"

      Examples:
        | text                                                                      | tasks                       |
        | # Plan\n\n- [x] one\n* [X] two\n+ [ ] three                               | 2 of 3, next: three, line 5 |
        | ~~~\n- [ ] code\n~~~\n\n- [x] one\n- [ ] two                              | 1 of 2, next: two, line 6   |
        | - [x] one\n  - [ ] indented\n- [ ] two                                    | 1 of 2, next: two, line 3   |
        | - [x] one\n\n- [ ] **Wait** / **Sent** <!-- graspmark:send -->            | 1 of 1                      |
        | - [x] one\r\n\r\n~~~\r\n- [ ] code\r\n~~~\r\n\r\n- [ ] two\r\n- [ ] three | 1 of 3, next: two, line 7   |
        | # Plan\n\n- one\n- [link]                                                 | nothing                     |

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
      Then the dashboard shows "Shop: Export to PDF" under "In progress"
      And the card shows the tasks "The file with the tasks cannot be read."

      Examples:
        | change                |
        | is deleted            |
        | gets larger than 1 MB |

  Rule: Work.OverviewDrawn
    At the top of the dashboard, a picture shows which works wait for the user and which are in progress, with the stage, the pull request and the ticked tasks of each work. A click on a work goes to its card. Of the works without progress, the picture shows only the number. It shows at most 12 works by name. If no work waits or is in progress, there is no picture.

    Scenario: Works are in every list
      Given Claude has told the stage "Planning" of the work "Old 1" of "Shop"
      And Claude has told the stage "Planning" of the work "Old 2" of "Shop"
      And Claude has told the stage "Planning" of the work "Old 3" of "Shop"
      And 8 days pass
      And Claude has asked in the work "Board" of "Chess"
      And Claude has told the stage "Review" of the work "Clock" of "Chess"
      And an hour later Claude asks in the work "Icons" of "Shop"
      When the user looks at the dashboard
      Then the picture shows "Waiting for you: 2" with "Shop-1: Icons; Chess-1: Board"
      And the picture shows "In progress: 1" with "Chess: Clock / Review"
      And the picture shows "No progress: 3" with ""

    # " / " stands for a new line in the box.
    Scenario: Everything is known about a work
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      And Claude tells the stage "Implementation" of the work "Export to PDF" of "Shop", with the pull request 7
      When the user looks at the dashboard
      Then the picture shows "In progress: 1" with "Shop: Export to PDF / Implementation, PR 7 / 4 of 11"

    # The rocket is one sign, but takes the room of two in the memory.
    Scenario Outline: A name or a stage is long
      Given Claude tells this text as the name of a work and as its stage: <text>
      When the user looks at the dashboard
      Then the picture has one work with this name and this stage: <shown>

      Examples:
        | text                                      | shown                                     |
        | 1234567890123456789012345678901234567890  | 1234567890123456789012345678901234567890  |
        | 12345678901234567890123456789012345678901 | 1234567890123456789012345678901234567890… |
        | 123456789012345678901234567890123456789🚀1 | 123456789012345678901234567890123456789🚀… |

    Scenario: No work waits or is in progress
      Given Claude has told the stage "Planning"
      And 8 days pass
      When the user looks at the dashboard
      Then the dashboard shows "Shop: Export to PDF" under "No progress for more than 7 days"
      And the dashboard has no picture

    Scenario: No work is known, so there is nothing to draw
      Given the bridge was used before
      When the user looks at the dashboard
      Then the dashboard shows no work
      And the dashboard has no picture

    Scenario: More than 12 works are known
      Given Claude has told the stage "Planning" of the work "Clock" of "Chess"
      And scripts write rounds into 13 question files of "Shop", with "⏳" in the first line
      When the user looks at the dashboard
      Then the picture shows "Waiting for you: 13" with 12 works
      And the picture shows "In progress: 1" with ""
      And the picture says "and 2 more"

    Scenario: The user clicks at a work in the picture
      Given the works "1" to "12" of the project have a stage
      And the user looks at the dashboard
      When the user clicks at "Shop: Work 9" in the picture
      Then the card of "Work 9" is in view

    # The mark is gone if the picture is drawn again.
    Scenario: Only the time of the last activity changes
      Given Claude has told the stage "Planning"
      And the user looks at the dashboard
      And the picture is marked
      When an hour later Claude has told the stage "Planning" of the work "Export to PDF" of "Shop"
      And the open dashboard shows it
      Then the picture was not drawn again

  Rule: Work.FileNumbered
    The dashboard shows the number of the question file behind the name of the project. So the user knows which file belongs to a work. The first file has no number in its name and counts as 1.

    Scenario Outline: A work has a question file
      Given the work "Export to PDF" has the question file "<question file>"
      Then the card and the picture show "<shown>"

      Examples:
        | question file      | shown                 |
        | Shop-dialogue.md   | Shop-1: Export to PDF |
        | Shop-dialogue-2.md | Shop-2: Export to PDF |
        | none, only a stage | Shop: Export to PDF   |

    Scenario: A work without progress for a week keeps its number
      Given Claude has read the answers of round 1
      When 8 days pass
      Then the dashboard has the line "Shop-1: Export to PDF. Last activity: 2027-03-01 09:00"

  Rule: Work.PageUpToDate
    While the dashboard is open, Graspmark checks every 3 seconds whether a work has changed, and shows the change. The card that the user reads stays in its place, and reports that the user has unfolded stay unfolded. After a restart of VS Code the dashboard comes back. There is never more than one in a window.

    Scenario: Claude asks while the dashboard is open
      Given the dashboard is open
      When Claude asks about "the page size"
      And Graspmark looks again
      Then the open dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And Graspmark has waited 3 seconds before each new look

    Scenario: A task is ticked while the dashboard is open
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      And the dashboard is open
      When the file "todo.md" gets 5 ticked and 6 open tasks
      And Graspmark looks again
      Then the open dashboard shows the tasks "5 of 11", and next "Task 6"

    # The four files: the memory of the question, the record of the stage, the question file and the file with the tasks.
    Scenario: Nothing has changed
      Given the file "todo.md" of "Shop" has 4 ticked and 7 open tasks
      And Claude has told the tasks "todo.md"
      And Claude has asked about "the page size"
      And the dashboard is open
      Then Graspmark has read 4 files
      When Graspmark looks again
      Then Graspmark has read 0 files since then
      And the page has got its data once

    Scenario: A look fails
      Given the dashboard is open
      When Claude asks about "the page size"
      And the next look fails
      And Graspmark looks again
      Then the open dashboard shows "Shop-1: Export to PDF" under "Waiting for you"

    Scenario Outline: A program saves the question file
      Given Claude has asked about "the page size"
      And the dashboard is open
      When the question file is <state> for a moment
      And Graspmark looks again
      Then the open dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the page has got its data once

      Examples:
        | state   |
        | empty   |
        | missing |

    Scenario: A work above the card that the user reads gets a report
      Given the works "1" to "12" of the project have a stage
      And the user looks at the dashboard
      And the user has scrolled to the card of "Work 6"
      When the work "Work 1" gets the report "Task 1 is done"
      And the open dashboard shows it
      Then the card of "Work 6" is where it was

    Scenario: The user hides the dashboard and shows it again
      Given Claude tells the reports "Task 1" to "Task 5"
      And the user looks at the dashboard
      And the user clicks at the button "Show earlier reports"
      When the user goes to another tab and comes back
      Then the user sees the reports "Task 1, Task 2, Task 3, Task 4, Task 5"

    # VS Code throws a hidden page away, and builds it again when it is shown.
    Scenario: The dashboard is shown again, and nothing has changed
      Given Claude has told the stage "Planning"
      And the dashboard is open
      When the page is built again
      Then the page has got its data twice

    Scenario: The dashboard is opened before the first look has ended
      When the page is there, and Graspmark still looks
      Then the user sees "Looking for works..."

    Scenario: The question file is deleted while the dashboard is open
      Given Claude has asked about "the page size"
      And the dashboard is open
      When the user deletes the question file
      And Graspmark looks two more times
      Then the open dashboard shows no work

    Scenario: VS Code has started again, and the dashboard is in front
      Given Claude has told the stage "Planning"
      And VS Code has started again, with the dashboard in front
      When VS Code loads the page
      Then the open dashboard shows "Shop: Export to PDF" under "In progress"
      And the window has one tab for the dashboard, in group 2

    # VS Code loads the page of such a tab only when the user goes to it.
    Scenario: VS Code has started again, and the dashboard is behind another tab
      Given Claude has told the stage "Planning"
      And the text in the status bar is turned off
      When VS Code has started again, with the dashboard behind another tab
      Then Graspmark has not looked
      When the user opens the dashboard
      Then the open dashboard shows "Shop: Export to PDF" under "In progress"
      And the window has one tab for the dashboard, in group 2

    Scenario: The user opens the dashboard twice
      Given the dashboard is open
      And another tab is in front
      When the user opens the dashboard
      Then the window has one tab for the dashboard, in group 1
      And the dashboard is in front

    Scenario: VS Code loads the page of an old tab while the dashboard is open
      Given the dashboard is open
      When VS Code loads the page of another tab of the dashboard
      Then the window has one tab for the dashboard, in group 1

    # Earlier versions showed the works in a text with the name "Work.md".
    Scenario Outline: A tab of an earlier version is there
      Given the page "Work.md" of an earlier version is <place>
      When VS Code starts
      Then the page "Work.md" has no tab any more
      And the window has <dashboards>

      Examples:
        | place              | dashboards                            |
        | in front           | one tab for the dashboard, in group 2 |
        | behind another tab | no tab for the dashboard              |

    # In a real VS Code with the installed Graspmark. A real bridge tells "Planning" and then "Implementation".
    @slow
    Scenario: Claude tells a stage while the dashboard is open in the real VS Code
      Given the real dashboard is open
      When Claude tells the next stage through the real bridge
      Then the real dashboard shows the next stage

    @slow
    Scenario: VS Code is closed and started again while the dashboard is open
      Given the real dashboard is open
      When VS Code is closed and started again
      Then the real dashboard shows the works again, in one tab

    # A tab with the address of the old page is there before Graspmark starts.
    @slow
    Scenario: A tab of an earlier version is there in the real VS Code
      Given the real window has the page "Work.md" of an earlier version in front
      When Graspmark starts in the real window
      Then the real window has the dashboard in the place of "Work.md"

    @slow
    Scenario: The user searches for a text in the real VS Code
      Given the real dashboard is open
      When the user presses Ctrl+F on the real dashboard and types "Two"
      Then VS Code has found the text on the real dashboard

  Rule: Work.TextShownAsWritten
    The dashboard shows the names of works, the reports, the headings of questions and the titles of tasks letter by letter, also if they contain Markdown or HTML, such as a link. It leaves out only invisible signs that could change how the text around them looks. So a project that the user does not trust cannot put a link or an image of its own on the dashboard.

    Scenario Outline: The name of a work and its stage hold Markdown, HTML or other signs
      Given Claude tells this text as the name of a work and as its stage: <text>
      When the user looks at the dashboard
      Then the card and the picture show this name and this stage: <text>
      And the dashboard has no link, no image and no element of this text

      Examples:
        | text                                         |
        | [free](http://example.com)                   |
        | http://example.com and www.example.com       |
        | me@example.com, mailto:me@example.com        |
        | <b>bold</b> &lt; <http://example.com>        |
        | **a** __b__ ~~c~~ H~2~O x^2^ `d` :smile:     |
        | C:\*new* \\server\[x] and a # at the end #   |
        | ![a](b.png) [x] [^1] <!-- graspmark:send --> |
        | a" <<info>> as b [c] {d} (e)                 |
        | <b>f</b> <img:a.png> <color:red>             |
        | [[http://example.com a]]                     |
        | %getenv("PATH") %date() $x                   |
        | !include a.puml                              |
        | &#60; &lt; <U+0041> <&key> <:key:>           |
        | ~a ~~b~~ **c** //d// ""e"" __f__             |
        | a\nb \l \t C:\\new                           |
        | 🚀 👩‍💻 ⏳ 🛠️ ``` #red; 'g' é Ű 漢字              |

    Scenario: A report holds HTML
      Given Claude tells the report "<img src=x> [free](http://example.com)" at "09:00"
      When the user looks at the dashboard
      Then the user sees the reports "<img src=x> [free](http://example.com)"
      And the dashboard has no link, no image and no element of this text

    Scenario Outline: The heading of a question holds Markdown or HTML
      Given Claude has asked in the work "Icons" of "Shop"
      And the user changes the heading to "<heading>"
      When the user looks at the dashboard
      Then the user sees "<heading>"
      And the dashboard has no link, no image and no element of this text

      Examples:
        | heading       |
        | 1. What size? |
        | > three?      |
        | ![a](b.png)?  |
        | <b>four</b>?  |

    Scenario: The title of a task holds Markdown
      Given the file "todo.md" of "Shop" has the text "- [ ] # a](http://example.com) ![b](c.png)"
      And Claude has told the tasks "todo.md"
      When the user looks at the dashboard
      Then the user sees "# a](http://example.com) ![b](c.png)"
      And the dashboard has no link, no image and no element of this text

    # "\u202E" stands for the sign with this number. It turns the direction of the text behind it. "\u0001" is a control
    # sign.
    Scenario Outline: A name and a stage have a sign that changes how the text looks
      Given Claude has told the stage "Planning"
      And the record has the name and the stage "<text>"
      When the user looks at the dashboard
      Then the card and the picture show this name and this stage: <shown>

      Examples:
        | text        | shown      |
        | a\u202Eb    | ab         |
        | a\u2066b    | ab         |
        | a\u0001b    | a b        |
        | one\n# Free | one # Free |

  Rule: Work.RestShown
    If Graspmark cannot read the data of a work, or if the data comes from a newer Graspmark, the dashboard still shows all other works. One line says how many are left out. It never opens a file on a server in the network.

    Scenario Outline: One file cannot be used
      Given Claude has told the stage "Planning" of the work "Icons" of "Shop"
      And Claude has asked in the work "Opening book" of "Chess"
      When the <file> of "<project>" is <state>
      And Graspmark has looked
      Then the dashboard shows the works "<works>" in this order
      And the dashboard says "The data of 1 work cannot be read and is left out. An update of Graspmark can help.": yes

      Examples:
        | file   | project | state                 | works                 |
        | record | Shop    | from a newer version  | Chess-1: Opening book |
        | record | Shop    | broken                | Chess-1: Opening book |
        | record | Shop    | broken in its reports | Chess-1: Opening book |
        | memory | Chess   | from a newer version  | Shop: Icons           |
        | memory | Chess   | broken                | Shop: Icons           |
        | memory | Chess   | whole but has no file | Shop: Icons           |

    Scenario: A file is broken for one look
      Given Claude has told the stage "Planning"
      And Graspmark has looked
      When the record of "Shop" is broken
      Then the dashboard shows "Shop: Export to PDF" under "In progress"
      And the dashboard says nothing about works that are left out

    Scenario: Other files lie in the two folders
      Given Claude has told the stage "Planning"
      When other files lie in the folders of the memories and the records
      And Graspmark has looked
      Then the dashboard shows "Shop: Export to PDF" under "In progress"
      And the dashboard says nothing about works that are left out

    Scenario: The file with the tasks lies on a server
      Given Claude has told the stage "Planning"
      When the record names the tasks "//server/a.md"
      Then the dashboard shows "Shop: Export to PDF" under "In progress"
      And the card shows the tasks "The file with the tasks cannot be read."
      And the server is not asked

    Scenario: The question file lies on a server
      Given Claude has asked about "the page size"
      And Claude has told the stage "Planning"
      When the memory names the question file "//server/Shop-dialogue.md"
      Then the dashboard shows no work
      And the dashboard says "The data of 1 work cannot be read and is left out. An update of Graspmark can help.": yes
      And the server is not asked

  Rule: Work.PageReadable
    The dashboard shows its two lists side by side if its tab is at least 800 pixels wide, else below each other. Its text has the size that the user has set for the formatted view of Graspmark, and Ctrl with the mouse wheel changes this size. Its colours are those of the VS Code theme, and with the themes of VS Code every text is easy to read.

    Scenario Outline: The tab is wide or narrow
      Given the tab of the dashboard is <width> pixels wide
      When the user looks at works that wait and works in progress
      Then the two lists stand <place>

      Examples:
        | width | place            |
        | 800   | side by side     |
        | 799   | below each other |

    # "[markdown]" is the part of the settings that counts only for Markdown files. "graspmark.view.fontSize" counts only if
    # the user has chosen it for the formatted view.
    Scenario Outline: The user has set a text size
      Given the setting <setting> is 18
      And Claude has told the stage "Planning"
      When the user looks at the dashboard
      Then the text of the dashboard has 18 pixels

      Examples:
        | setting                         |
        | editor.fontSize                 |
        | editor.fontSize in "[markdown]" |
        | graspmark.view.fontSize         |

    Scenario Outline: The user turns the wheel with Ctrl
      Given the setting <setting> is 18
      And Claude has told the stage "Planning"
      And the user looks at the dashboard
      When the user turns the wheel one step <direction> with Ctrl
      Then the setting is <size> now
      And the text of the dashboard has <size> pixels

      Examples:
        | setting                         | direction | size |
        | editor.fontSize                 | up        | 19   |
        | editor.fontSize                 | down      | 17   |
        | editor.fontSize in "[markdown]" | up        | 19   |

    Scenario: The user turns the wheel without Ctrl
      Given the setting editor.fontSize is 18
      And the works "1" to "12" of the project have a stage
      And the user looks at the dashboard
      When the user turns the wheel one step down without Ctrl
      Then the dashboard has scrolled
      And the setting is 18 now

    Scenario: The user changes the setting while the dashboard is open
      Given the setting editor.fontSize is 18
      And Claude has told the stage "Planning"
      And the user looks at the dashboard
      When the setting editor.fontSize changes to 20
      Then the text of the dashboard has 20 pixels

    Scenario: The text gets larger while the user reads
      Given the works "1" to "12" of the project have a stage
      And the user looks at the dashboard
      And the user has scrolled to the card of "Work 6"
      When the user turns the wheel one step up with Ctrl
      Then the card of "Work 6" is where it was

    Scenario Outline: The user has chosen a theme
      Given the theme of VS Code is "<theme>"
      When the user looks at works that wait and works in progress
      Then every text has a contrast of at least 4.5 to 1

      Examples:
        | theme                       |
        | Dark Modern                 |
        | Dark 2026                   |
        | Dark+                       |
        | Abyss                       |
        | Kimbie Dark                 |
        | Monokai                     |
        | Monokai Dimmed              |
        | Red                         |
        | Solarized Dark              |
        | Tomorrow Night Blue         |
        | Light Modern                |
        | Light 2026                  |
        | Light+                      |
        | Quiet Light                 |
        | Solarized Light             |
        | Default High Contrast       |
        | Default High Contrast Light |

  Rule: Work.StatusBarText
    A text in the status bar of VS Code shows how many works wait for the user, and a click on it opens the dashboard. If none waits, the text is "Work Dashboard". The user can turn this text off, and a command still opens the dashboard. The text appears only after a harness has used the bridge of Graspmark for the first time on this computer.

    Scenario: Two works wait for the user
      Given Claude has asked in the work "Icons" of "Shop"
      And Claude has asked in the work "Opening book" of "Chess"
      And Claude has told the stage "Planning" of the work "Colours" of "Shop"
      When VS Code starts
      Then the text in the status bar is "Waiting for you: 2"

    Scenario: No work waits for the user
      Given Claude has told the stage "Planning"
      When VS Code starts
      Then the text in the status bar is "Work Dashboard"

    Scenario: No work is known
      Given the bridge was used before
      When VS Code starts
      Then the text in the status bar is "Work Dashboard"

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
      When VS Code starts, and the dashboard is <dashboard>
      Then the status bar has no text of Graspmark

      Examples:
        | dashboard |
        | closed    |
        | open      |

    Scenario: The text is turned off
      Given Claude has asked about "the page size"
      And the text in the status bar is turned off
      And VS Code starts
      When the user opens the dashboard
      Then the open dashboard shows "Shop-1: Export to PDF" under "Waiting for you"
      And the status bar has no text of Graspmark

    Scenario: The user turns the text off and on while VS Code runs
      Given Claude has asked about "the page size"
      And VS Code starts
      When the user turns the text in the status bar off
      Then the status bar has no text of Graspmark
      And Graspmark does not look any more
      When the user turns the text in the status bar on
      Then the text in the status bar is "Waiting for you: 1"

    Scenario: The user closes the dashboard while the text is turned off
      Given the text in the status bar is turned off
      And VS Code starts
      And the user opens the dashboard
      When the user closes the dashboard
      Then Graspmark does not look any more

    @slow
    Scenario: The user clicks at the text in the real VS Code
      Given the status bar had no text of Graspmark before Claude used the real bridge
      When the user clicks at the text in the status bar
      Then the real dashboard is open and shows the stage of the work

    @slow
    Scenario: A question file of the scripts lies in the opened folder in the real VS Code
      Given the real dashboard is open
      When a script writes a question file into the real folder
      Then the real dashboard shows its question under "Waiting for you", also after VS Code was started again

    @slow
    Scenario: The user opens the dashboard with the command
      Given the real dashboard is open, and another tab is in front
      When the user chooses the command "Graspmark: Show Work Dashboard"
      Then the real dashboard is in front, and VS Code has only one tab for it
