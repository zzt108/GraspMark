Feature: Bridge
  # - Bridge: the small program through which Claude reaches Graspmark.
  # - Question file: Claude writes questions into a Markdown file, and the user answers in the same file.
  # - Round: a set of questions that Claude asks at once. The heading names it.
  # - State line: the first line of the file. It says whose turn it is.
  # - Done box: the last tick box of the file. The user sends the answers with it.
  # - Step: in a manual check, one thing for the user to try out, with the boxes "OK" and "Something else".

  Rule: Bridge.FileChecked
    Before a file opens, the bridge checks that the user can answer and send it, for example that it has an empty done box. If not, the file does not open, and Claude learns the reason.

    # The bridge expects a heading that begins with "# PR 25, round 3: ". "A correct file" has a state line, the
    # heading "# PR 25, round 3: the manual check", two steps with headings of their own, and an empty done box as its
    # last line. Claude has carried out the first step. "Its text" is all that Claude has written.
    Scenario Outline: The user can answer the file
      Given Claude has written "<file>"
      When Claude hands the file to the bridge
      Then the bridge accepts the file
      And the file has a new state line, "<place>"

      Examples:
        | file                                                | place                       |
        | a correct file                                      | in the place of the old one |
        | a correct file without a state line                 | in front of its text        |
        | a correct file with another quote as its first line | in front of its text        |
        | a correct file with Hungarian steps                 | in the place of the old one |
        | a correct file without steps                        | in the place of the old one |

    # The first two reasons come alone, so that Claude does not write over the answers.
    Scenario Outline: The user cannot answer the file
      Given Claude has written "<file>"
      When Claude hands the file to the bridge
      Then the bridge refuses the file, and its only reason says "<reason>"

      Examples:
        | file                                                        | reason                                                         |
        | a round that was already answered                           | The answers of this round were already read                    |
        | a file with a ticked done box                               | The user has already answered. Call "take"                     |
        | a file without a heading                                    | no heading. It has to begin with "# PR 25, round 3: "          |
        | a file with the heading "# PR 25: approval"                 | not name this round. It has to begin with "# PR 25, round 3: " |
        | a file without a done box                                   | no done box                                                    |
        | a file with text behind the done box                        | text behind the done box                                       |
        | a step without "Something else"                             | "2. The button" has no task with the sign graspmark:other      |
        | a step without the sign "expect"                            | "2. The button" does not say what the user sees                |
        | a step with two signs "expect"                              | "2. The button" has the sign graspmark:expect more than once   |
        | a step with the sign "expect" behind a label without a text | "2. The button" does not say what the user sees                |
        | a step checked by Claude without the sign "expect"          | "1. The sound" does not say what the user sees                 |

  Rule: Bridge.PlaceKept
    A dialogue is the questions and answers of one piece of work, such as a pull request. It stays in one question file until the work is finished. If several dialogues run in a project, each has a file with a number of its own. A new dialogue gets the free file with the lowest number.

    # The project "Shop" has a folder ".doc". There, file 1 is "Shop-dialogue.md", and file 2 is "Shop-dialogue-2.md".
    # "Runs in file 1" means: Claude has asked for the file, and has written and handed over a round there.
    Scenario: The first work of a project gets file 1
      When Claude asks for the file of the work "Guided tests"
      Then the bridge gives file 1

    Scenario: A second work gets a file of its own
      Given the work "Guided tests" runs in file 1
      When Claude asks for the file of the new work "Icons"
      Then the bridge gives file 2
      And the answer says that file 1 belongs to the work "Guided tests"

    Scenario Outline: The same work stays in its file, also in a new session
      Given the work "Icons" runs in file 1
      And pull request 25 of the work "Guided tests" runs in file 2
      And the user has answered in file 2, and Claude has read it
      When a new session asks for the file of the work "<name>", pull request "<pr>"
      Then the bridge gives file 2

      Examples:
        | name          | pr   |
        | Guided tests  | none |
        | guided tests  | none |
        | The bridge    | 25   |

    Scenario: A finished work frees its file, and the other work stays where it is
      Given the work "Guided tests" runs in file 1
      And the work "Icons" runs in file 2
      And the user has answered in file 2, and Claude has read it
      When the work in file 1 is finished
      And Claude asks for the file of the work "Icons"
      Then the bridge gives file 2
      When Claude asks for the file of the new work "Sounds"
      Then the bridge gives file 1

    # Two real processes, in several projects one after the other.
    Scenario: Two bridges ask at the same moment
      When two bridges ask at the same moment, each for the file of a new work of its own
      Then one bridge gets file 1, and the other one gets file 2

    # The file comes from the scripts of the skill, so the bridge does not know it.
    Scenario Outline: File 1 does not come from the bridge
      Given file 1 has the state "<state>" and a done box that is "<box>", and was changed <hours> hours ago
      When Claude asks for the file of the work "Guided tests"
      Then the bridge gives file <number>

      Examples:
        | state | box      | hours | number |
        | ✅    | empty    | 48    | 2      |
        | ⏳    | ticked   | 48    | 2      |
        | ✅    | ticked   | 23    | 2      |
        | ✅    | ticked   | 25    | 1      |

    Scenario: The bridge does not guess when it does not know the name
      Given pull request 25 of the work "Guided tests" runs in file 1
      When Claude asks for the file of the work "The bridge"
      Then the bridge gives no file, and names pull request 25 of the work "Guided tests" with round 1
      When Claude asks for the file of the new work "The bridge"
      Then the bridge gives file 2

    # Else two sessions would write their questions into the same file.
    Scenario Outline: A file was given and is not written yet
      Given Claude has asked for the file of the work "Guided tests" <minutes> minutes ago, and has written nothing
      When Claude asks for the file of the new work "Icons"
      Then the bridge gives file <number>

      Examples:
        | minutes | number |
        | 59      | 2      |
        | 61      | 1      |

    Scenario: The user has written into the closing page
      Given the work "Guided tests" runs in file 1
      And the work in file 1 is finished
      And the user has added a line to file 1
      When Claude asks for the file of the work "Icons"
      Then the bridge gives file 2
      And the answer says that file 1 has a remark of the user

    Scenario: The user has deleted the file
      Given the work "Guided tests" runs in file 1
      And the user has deleted file 1
      When Claude asks for the file of the work "Icons"
      Then the bridge gives file 1

    Scenario Outline: The project names a folder for its question files
      Given the settings of the project name the folder "<folder>"
      When Claude asks for the file of the work "Guided tests"
      Then the bridge gives the file "<file>"

      Examples:
        | folder   | file                  |
        | docs     | docs/Shop-dialogue.md |
        | ../other | .doc/Shop-dialogue.md |

    Scenario: The project has neither Git nor a folder ".doc"
      Given the project has no folder ".doc"
      When Claude asks for the file of the work "Guided tests"
      Then the bridge gives the file "Shop-dialogue.md"

    Scenario: Git does not see the question files
      Given the project has Git
      When Claude asks for the file of the work "Guided tests"
      And Claude asks for the file of the work "Guided tests"
      Then the bridge gives file 1
      And Git sees neither file 1, nor file 2, nor an image of a question file
      And one line was added to "info/exclude"

    Scenario: Git tracks file 1
      Given the project has Git
      And Git tracks file 1
      When Claude asks for the file of the work "Guided tests"
      Then the bridge gives file 2

    Scenario: The session works in a linked working tree
      Given the project has Git
      And the session works in a linked working tree of the project
      When Claude asks for the file of the work "Guided tests"
      Then the bridge gives file 1

  Rule: Bridge.RoundCounted
    A round is a set of questions that Claude asks at once. The bridge counts the rounds of each pull request, beginning with 1, and refuses a file whose title has another number.

    # "Round 6 is over" means: rounds 1 to 6 were handed over, the user has sent them, and Claude has read the answers.
    # Pull request "none": the work has no pull request yet. The heading follows the pattern "{work}, round {n}", if an
    # example names no other one.
    Scenario Outline: The next round of a work
      Given round <over> of the work "<work>", pull request "<before>", is over
      When Claude asks for the next round of the work "<work>", pull request "<pr>"
      Then the heading of the round has to begin with "<heading>"

      Examples:
        | over | work         | before | pr   | heading                  |
        | 0    | Guided tests | none   | 25   | # PR 25, round 1:        |
        | 1    | Guided tests | 25     | 25   | # PR 25, round 2:        |
        | 6    | Guided tests | none   | none | # Guided tests, round 7: |
        | 6    | Guided tests | none   | 25   | # PR 25, round 7:        |
        | 6    | Guided tests | 25     | 26   | # PR 26, round 1:        |
        | 0    | Milestone 3  | none   | none | # Milestone 3, round 1:  |

    Scenario: The count goes on after the work was finished
      Given round 7 of the work "Guided tests", pull request "25", is over
      And the work in file 1 is finished
      When Claude asks for the next round of the work "Guided tests", pull request "25"
      Then the heading of the round has to begin with "# PR 25, round 8:"

    Scenario: The number stays the same until Claude has written the round
      Given round 2 of the work "Guided tests", pull request "25", is over
      When Claude asks for the next round of the work "Guided tests", pull request "25"
      And Claude asks for the next round of the work "Guided tests", pull request "25"
      Then the heading of the round has to begin with "# PR 25, round 3:"

    Scenario: Claude hands the same round over again
      Given round 3 of the work "Guided tests", pull request "25", waits for the user
      When Claude hands the round over again
      Then the bridge accepts the round
      When Claude asks for the next round of the work "Guided tests", pull request "25"
      Then the bridge says that round 3 is "waiting", and that Claude needs "wait" now

    # Else a new session would write its questions over answers that nobody has read.
    Scenario Outline: A round that is not over gets no new number
      Given round 3 of the work "Guided tests", pull request "25", waits for the user
      And the user "<does>"
      When a new session asks for the next round of the work "Guided tests", pull request "25"
      Then the bridge says that round 3 is "<state>", and that Claude needs "<step>" now

      Examples:
        | does                                                | state    | step |
        | has ticked an answer and not sent it                | waiting  | wait |
        | has sent the answers                                | answered | take |
        | has corrected and sent an answer after Claude's take | answered | take |
        | has emptied the done box after Claude's take        | paused   | wait |

    Scenario: The pull request is opened while a round waits
      Given round 6 of the work "Guided tests", pull request "none", waits for the user
      When Claude asks for the next round of the work "Guided tests", pull request "25"
      Then the bridge says that round 6 is "waiting", and that Claude needs "wait" now
      When Claude hands the round over again
      Then the bridge accepts the round
      When the user has answered in file 1, and Claude has read it
      And Claude asks for the next round of the work "Guided tests", pull request "25"
      Then the heading of the round has to begin with "# PR 25, round 7:"

    Scenario: The heading has the word order of the user's language
      Given round 2 of the work "Guided tests", pull request "25", is over
      When Claude asks for the next round with the pattern "{work}, {n}. kör"
      Then the heading of the round has to begin with "# PR 25, 3. kör:"

    Scenario Outline: The heading does not have the number of the round
      Given round 2 of the work "<work>", pull request "<pr>", is over
      And Claude has asked for the next round of the work "<work>", pull request "<pr>"
      When Claude hands over a file with the heading "<heading>"
      Then the bridge refuses the round, and the reason names "<beginning>"

      Examples:
        | work         | pr   | heading                               | beginning               |
        | Guided tests | 25   | # PR 25, round 4: the 3 open points   | # PR 25, round 3:       |
        | Milestone 3  | none | # Milestone 3: approval of the commit | # Milestone 3, round 3: |
