Feature: Bridge
  # - Bridge: the small program through which Claude reaches Graspmark.
  # - Question file: Claude writes questions into a Markdown file, and the user answers in the same file.
  # - Round: a set of questions that Claude asks at once. The heading names it.
  # - State line: the first line of the file. It says whose turn it is.
  # - Done box: the last tick box of the file. The user sends the answers with it.
  # - Engine: the part of PlantUML that reads and draws a diagram. Graspmark brings its own copy of it.
  # - Hook: an entry in the settings of Claude Code. After Claude has written a file, Claude Code starts the program of
  #   the entry. The program of Graspmark checks the diagrams of a Markdown file.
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
        | a step with only the sign "expect"                          | "2. The button" has no buttons                                 |
        | a step with its signs outside of tick boxes                 | "2. The button" has no buttons                                 |

  Rule: Bridge.DiagramsChecked
    Before a question file opens, the bridge checks its PlantUML diagrams. If a diagram has an error or uses old syntax, the file does not open, and Claude learns the line and the message of PlantUML. So Claude repairs the diagram before the user sees it. If the check itself does not work, for example because its engine is missing, the file opens, and Claude learns that nothing was checked.

    # The diagram begins in line 10 of the file, so its first line of source is line 11. A message of PlantUML can be
    # longer than in this table. The user reads a question file in Graspmark, so the bridge also refuses a diagram that
    # only Graspmark cannot draw, such as one with the library C4.
    Scenario Outline: The file has a diagram
      Given Claude has written a question file with "<diagram>"
      When Claude hands the file to the bridge
      Then the answer of the bridge is "<answer>"

      Examples:
        | diagram                                                | answer                                                               |
        | @startuml\nA -> B: Hi\n@enduml                         | accepted                                                             |
        | @startuml\nA -> B: Hi\nthis is no plantuml\n@enduml    | refused: Line 13: Syntax Error? (Assumed diagram type: sequence)     |
        | @startuml\nstart\n#FFE08A:text;\nstop\n@enduml         | refused: Line 13: This syntax is deprecated and the color is ignored |
        | @startuml\nskinparam handwritten true\nA -> B\n@enduml | refused: Line 12: 'skinparam handwritten' is deprecated              |
        | @startuml\nA -> B: this syntax is deprecated\n@enduml  | accepted                                                             |
        | @startuml\n!include missing.puml\nA -> B\n@enduml      | refused: Line 12: cannot include missing.puml                        |
        | @startuml\n!include <C4/C4_Container>\nA -> B\n@enduml  | refused: Line 12: cannot include <C4/C4_Container>                   |
        | @startjson\n{ "name": \n@endjson                       | refused: Line 11: Your data does not sound like JSON data            |
        | a wrong diagram inside a longer code block             | accepted                                                             |
        | a wrong block with the language mermaid                | accepted                                                             |
        | a diagram that never ends                              | refused: Line 11: PlantUML did not finish in 10 seconds              |

    Scenario: Two diagrams are wrong
      Given Claude has written a question file with "two wrong diagrams"
      When Claude hands the file to the bridge
      Then the bridge refuses the file with two reasons, one for each diagram

    # The check stops at a diagram that never ends.
    Scenario: One diagram is wrong, and another one cannot be checked
      Given Claude has written a question file with "a diagram that never ends, and another one"
      When Claude hands the file to the bridge
      Then the bridge refuses the file, and says which diagram was not checked

    Scenario: The engine is missing
      Given Claude has written a question file with "a wrong diagram"
      And the engine that checks the diagrams is missing
      When Claude hands the file to the bridge
      Then the bridge accepts the file, and says that the diagrams were not checked

  Rule: Bridge.EditChecked
    After Claude has written a Markdown file, the hook of Graspmark checks the PlantUML diagrams of the file. Claude gets a message only if a diagram is wrong, so a correct diagram costs no tokens. A diagram that only Graspmark cannot draw, for example with a library of PlantUML, counts as correct here, because the project may use another program for its diagrams.

    # Claude Code starts the check as a program of its own. Only its exit code 2 lets Claude see the message.
    Scenario Outline: Claude Code has written a file
      Given the project has "<file>"
      When Claude Code starts the check for this file
      Then Claude gets "<message>"

      Examples:
        | file                               | message                                                           |
        | spec.md with a correct diagram     | nothing                                                           |
        | spec.md with a wrong diagram       | the path, the line and the message                                |
        | spec.md with old syntax            | the path, the line and the message, with the new form of the code |
        | spec.md with the library C4        | nothing                                                           |
        | spec.md with C4, then a wrong one  | the path, the line and the message                                |
        | spec.md with a web address         | nothing                                                           |
        | spec.md with a missing file        | the path, the line and the message                                |
        | spec.md without a diagram          | nothing                                                           |
        | main.ts with a wrong diagram       | nothing                                                           |
        | spec.md that was deleted meanwhile | nothing                                                           |

  Rule: Bridge.PageOpened
    The bridge is the small program through which Claude reaches Graspmark. When Claude hands a file to it, the file opens in the VS Code window that has the project of the file open, else in the window that the user used last. If no window is open, Claude learns that at once.

    # The windows of the examples really listen, and the bridge really looks for them, but they only note which file they
    # have to open. The folder "C:\Git" stands for a new folder of each example. The question file of a project is in its
    # folder ".doc".
    Scenario: The only window has the project open
      Given Claude has written a round for the project "C:\Git\Shop"
      And window 1 has the folder "C:\Git\Shop" open
      When Claude hands the round to the bridge
      Then the file opens in window 1, and in no other one
      And Claude gets the command with which it waits for the user

    # First the longest folder decides, then the last use. "C:\Git\Shop2" is not inside "C:\Git\Shop".
    Scenario Outline: Two windows are open
      Given Claude has written a round for the project "<project>"
      And window 1 has the folder "<one>" open
      And window 2 has the folder "<two>" open
      And the user has used window <last> last
      When Claude hands the round to the bridge
      Then the file opens in window <window>, and in no other one

      Examples:
        | project      | one          | two           | last | window |
        | C:\Git\Shop  | C:\Git\Shop  | C:\Git\Icons  | 2    | 1      |
        | C:\Git\Shop  | C:\Git       | C:\Git\Shop   | 1    | 2      |
        | C:\Git\Shop  | C:\Git\Shop  | C:\Git\Shop   | 1    | 1      |
        | C:\Git\Shop  | C:\Git\Shop  | C:\Git\Shop   | 2    | 2      |
        | C:\Git\Shop  | C:\Git\Icons | C:\Git\Sounds | 1    | 1      |
        | C:\Git\Shop  | C:\Git\Icons | C:\Git\Sounds | 2    | 2      |
        | C:\Git\Shop  | c:\Git\Shop  | C:\Git\Icons  | 2    | 1      |
        | C:\Git\Shop  | C:/git/shop/ | C:\Git\Icons  | 2    | 1      |
        | C:\Git\Shop2 | C:\Git\Shop  | C:\Git\Icons  | 2    | 2      |

    Scenario: No window is open, and later there is one
      Given Claude has written a round for the project "C:\Git\Shop"
      When Claude hands the round to the bridge
      Then the bridge says at once that no window is open
      And Claude gets the command with which it waits for the user
      When window 1 opens with the folder "C:\Git\Shop"
      And Claude hands the round to the bridge
      Then the file opens in window 1, and in no other one

    # Each window writes a small file, so that the bridge finds it. The file of a window that still runs has to stay,
    # because the window writes it only at its start. Windows does not let the bridge look at a process of an administrator.
    Scenario Outline: A window does not answer
      Given Claude has written a round for the project "C:\Git\Shop"
      And a window does not answer, and its process "<process>"
      When Claude hands the round to the bridge
      Then the bridge says that no window is open
      And the small file of this window "<file>"

      Examples:
        | process                              | file       |
        | has ended                            | is deleted |
        | runs                                 | stays      |
        | runs and belongs to an administrator | stays      |

    Scenario: One window does not answer, and another one does
      Given Claude has written a round for the project "C:\Git\Shop"
      And a window does not answer, and its process "runs"
      And window 1 has the folder "C:\Git\Icons" open
      When Claude hands the round to the bridge
      Then the file opens in window 1, and in no other one

    # The protocol is the way in which the bridge and a window talk. It has a number, so that both notice an old version.
    Scenario Outline: The bridge and the window have different versions
      Given Claude has written a round for the project "C:\Git\Shop"
      And a window has a protocol with a "<number>" number than the bridge
      When Claude hands the round to the bridge
      Then the file does not open, and the bridge says that "<old>" needs an update
      And Claude gets the command with which it waits for the user

      Examples:
        | number | old       |
        | higher | bridge    |
        | lower  | Graspmark |

    # In a real VS Code with the installed Graspmark. The test asks the window in the same way as the bridge does. VS Code
    # can show two groups of tabs side by side. The tab in brackets is the one in front. The question file is
    # "questions.md". The user types without a pause and without another click until the page is there, and then goes on.
    @slow
    Scenario Outline: The user types in another page of the window
      Given the left group has the tabs "<left>", and the right group has "<right>"
      And the user types in "<file>"
      When Claude hands "questions.md" to the bridge
      Then the left group has the tabs "<left then>", and the right group has "<right then>"
      And every letter is in "<file>", and Ctrl+S saves this file

      Examples:
        | file           | left                           | right                    | left then                      | right then               |
        | notes.md       | [notes.md]                     | nothing                  | [notes.md]                     | [questions.md]           |
        | notes.txt      | [notes.txt]                    | nothing                  | [notes.txt]                    | [questions.md]           |
        | questions-2.md | questions.md, [questions-2.md] | nothing                  | questions.md, [questions-2.md] | [questions.md]           |
        | notes.md       | other.md, [notes.md]           | [other.md], questions.md | other.md, [notes.md]           | other.md, [questions.md] |
        | notes.txt      | other.md, [notes.txt]          | [other.md]               | other.md, [notes.txt]          | other.md, [questions.md] |
        | notes.md       | [other.md]                     | other.md, [notes.md]     | other.md, [questions.md]       | other.md, [notes.md]     |

    # The bridge is the copy that the installed Graspmark has made, and it runs as Claude Code starts it.
    @slow
    Scenario: The real bridge reaches a real window
      Given a project is open in VS Code with the installed Graspmark
      When Claude hands a round to the copy of the bridge
      Then the question file is on the tab in front, as a page with the button "Send"

  Rule: Bridge.AnswerNoticed
    The bridge tells Claude that the user has sent the answers when the file on the disk has a ticked done box and a text that Claude has not read yet. It also tells Claude when the user has emptied the box after sending, or when the file holds other questions.

    # Claude learns it from a command, "the command", which runs in the background and ends with one line. The first word
    # of this line says what has happened. The command looks at the file at its start and then once a second. In the
    # examples the clock of the command stands still until the example lets a second pass.
    # "The user sends the answers" means: the user ticks an answer and the done box, and the file is saved.
    # Pull request 25 of the work "Guided tests" runs in file 1, and its first round is there.
    Scenario Outline: The user answers while Claude waits
      Given Claude has handed a round over and has started the command
      When "<what>"
      Then after <seconds> seconds the command "<state>"

      Examples:
        | what                                                                  | seconds | state                   |
        | the user sends the answers                                            | 1       | has ended with answered |
        | the user ticks the done box, and the file cannot be saved             | 15      | still waits             |
        | the user ticks an answer and not the done box                         | 15      | still waits             |
        | the user adds spaces at the end of the heading, and sends the answers | 1       | has ended with answered |
        | the file is empty for 2 seconds, and then the user sends the answers  | 1       | has ended with answered |

    Scenario Outline: Something happens after Claude has read the answers
      Given Claude has read the answers and has started the command again
      When "<what>"
      Then after <seconds> seconds the command "<state>"

      Examples:
        | what                                                | seconds | state                   |
        | nothing new                                         | 15      | still waits             |
        | only the first line changes                         | 15      | still waits             |
        | the user corrects an answer and sends it            | 1       | has ended with answered |
        | the user empties the done box                       | 2       | has ended with paused   |
        | the user pauses in Graspmark                        | 2       | has ended with paused   |
        | the file is empty for 1 second and comes back       | 15      | still waits             |
        | Claude writes a new round and does not hand it over | 10      | still waits             |
        | Claude writes a new round and does not hand it over | 11      | has ended with replaced |
        | Claude finishes the work                            | 1       | has ended with finished |

    # The empty done box of the new round is no pause.
    Scenario: Claude hands a new round over some seconds after it was written
      Given Claude has read the answers and has started the command again
      When "Claude writes a new round and does not hand it over"
      Then after 5 seconds the command "still waits"
      When Claude hands the new round over
      Then after 1 second the command "has ended with replaced"

    Scenario Outline: The user goes on after a pause
      Given Claude has read the answers and has started the command again
      And the user has emptied the done box, and the command has ended with "paused"
      And Claude has started the command that this end names
      When "<what>"
      Then after <seconds> seconds the command "<state>"

      Examples:
        | what                                                  | seconds | state                   |
        | nothing new                                           | 15      | still waits             |
        | the user ticks the done box again and changes nothing | 1       | has ended with answered |

    # The bridge keeps everything that it needs on the disk.
    Scenario Outline: The command was stopped, and Claude starts it again
      Given Claude has read the answers and has started the command again
      And the command was stopped
      When "<what>"
      And Claude starts the same command again
      Then after <seconds> seconds the command "<state>"

      Examples:
        | what                                     | seconds | state                   |
        | nothing new                              | 15      | still waits             |
        | the user corrects an answer and sends it | 0       | has ended with answered |
        | the user empties the done box            | 1       | has ended with paused   |

    # Else Claude would get each answer twice.
    Scenario: Claude starts the command twice
      Given Claude has handed a round over and has started the command
      When Claude starts the same command again
      And "the user sends the answers"
      Then after 1 second the command "has ended with answered"
      And the first command has ended with "replaced"

    # The memory is a small file in which the bridge notes what it has written and read, without the text.
    Scenario Outline: The command cannot read the memory of the bridge for a moment
      Given Claude has handed a round over and has started the command
      When the memory of the bridge is "<state>" for 3 seconds
      Then after 15 seconds the command "still waits"
      When "the user sends the answers"
      Then after 1 second the command "has ended with answered"

      Examples:
        | state        |
        | half written |
        | not there    |

    Scenario: A newer bridge has written the memory
      Given Claude has handed a round over and has started the command
      When the memory of the bridge has a form that the command does not know
      Then the command ends without an answer, and names a new Claude session

    # Real shells and a real process. The command does not know in which folder the bridge keeps its memory, and a shell
    # would read a part of the name "$hop" as a variable.
    Scenario Outline: The command runs in a shell
      Given the home folder "<home>" and the project "<project>"
      And Claude has handed a round over, and the user has sent the answers
      When Claude starts the command in "<shell>"
      Then its last line begins with "answered"

      Examples:
        | home       | project | shell      |
        | John Smith | Shop    | Git Bash   |
        | John Smith | Shop    | PowerShell |
        | John       | $hop    | Git Bash   |
        | John       | $hop    | PowerShell |

    # A state line is a first line with ">" and one of the signs ⏳ and ✅.
    Scenario Outline: The user answers before Claude has handed the round over
      Given Claude has written a round with "<first>" as its first line, and has not handed it over
      And the user has sent the answers
      When Claude reads the answers
      Then Claude gets the text that the user has sent
      And the file says in a new first line that the answers were read, "<place>"

      Examples:
        | first         | place                       |
        | a state line  | in the place of the old one |
        | the heading   | in front of its text        |
        | another quote | in front of its text        |

    Scenario: Claude reads the same answers twice
      Given Claude has handed a round over, and the user has sent the answers
      When Claude reads the answers
      And Claude reads the answers
      Then Claude gets the text that the user has sent, only with another first line

    Scenario: The user corrects an answer right after Claude has read it
      Given Claude has handed a round over, and the user has sent the answers
      When Claude reads the answers
      And "the user corrects an answer and sends it"
      Then Claude gets the text that the user has sent
      When Claude starts the command that the bridge names
      Then after 0 seconds the command "has ended with answered"

    Scenario: The bridge tells what the user has answered at each step
      Given Claude has handed over a manual check with three steps
      And the user has clicked "OK" at step 1, and "Something else" with the remark "It was red." at step 2
      When Claude reads the answers
      Then the bridge says "ok" for step 1, "other" with the remark "It was red." for step 2, and "open" for step 3

    # The first line that begins with "# " counts as the heading, also in a code block.
    Scenario: Another line stands where the bridge looks for the heading
      Given Claude has asked for the next round of the work "Guided tests", pull request "25"
      When Claude hands over a file with the line "# Code" in a code block above its heading
      Then the bridge refuses the round, and the reason names "# PR 25, round 1:"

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

    Scenario: The pull request fits one file and the name another one, and the pull request counts
      Given pull request 25 of the work "Test guide" runs in file 1
      And the work "Guided tests" runs in file 2
      And the user has answered in file 1, and Claude has read it
      And the user has answered in file 2, and Claude has read it
      When a new session asks for the file of the work "Guided tests", pull request "25"
      Then the bridge gives file 1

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
        | ⏳    | empty    | 48    | 2      |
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

  Rule: Bridge.FinishedOnlyAtEnd
    Before the bridge writes "finished" into the first line of a file, Claude has to list what the user still has to decide, for example a merge. If the list is not empty, the bridge writes nothing.

    # Pull request 25 of the work "Guided tests" runs in file 1. "The answers were read" means: the user has sent the
    # answers of round 1, and Claude has read them. A window of VS Code is open, if an example says nothing else. The
    # sound is the one of finished work, and the window plays it.
    Scenario: The user has nothing to decide any more
      Given the answers were read
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "finished", and the first line of file 1 is "> ✅ **FINISHED.**"
      And the window is asked for the sound 1 time
      When Claude asks for the file of the new work "Icons"
      Then the bridge gives file 1

    Scenario: The user still has to decide something
      Given the answers were read
      When Claude finishes the work, and "the merge" is open
      Then the bridge refuses it, and the reason names "the merge"
      And file 1 is as it was, and nobody is asked for the sound

    Scenario: The user has paused
      Given the answers were read
      And "the user empties the done box"
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "paused", and that Claude needs "wait" now
      And file 1 is as it was, and nobody is asked for the sound

    Scenario: No window is open
      Given the answers were read
      And no window is open
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "finished", and the first line of file 1 is "> ✅ **FINISHED.**"
      And the bridge says that no window has played the sound

  Rule: Bridge.OutcomeShown
    After the work is finished, the question file shows how it ended, and no old questions. If the user has changed an answer that Claude has not read yet, the file stays as it is.

    # The outcome is a text of Claude. It says how the work ended, and has links to the results.
    Scenario Outline: The file shows the outcome
      Given round 2 of the work "Guided tests", pull request "<pr>", is over
      When Claude finishes the work with the outcome "Merged, see [the notes](notes.md)."
      Then file 1 holds only the state line "> ✅ **FINISHED.**", the heading "<heading>" and the outcome

      Examples:
        | pr   | heading        |
        | 25   | # PR 25        |
        | none | # Guided tests |

    Scenario Outline: The outcome is empty
      Given the answers were read
      When Claude finishes the work with the outcome "<outcome>"
      Then the bridge refuses it, and the reason names "outcome"
      And file 1 is as it was, and nobody is asked for the sound

      Examples:
        | outcome |
        |         |
        | \n      |

    Scenario Outline: The user goes on after Claude has read the answers
      Given the answers were read
      And "<what>"
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "<answer>", and that Claude needs "<step>" now
      And file 1 is as it was, and nobody is asked for the sound

      Examples:
        | what                                       | answer   | step  |
        | the user corrects an answer and sends it   | answered | take  |
        | the user empties the done box              | paused   | wait  |
        | the user deletes the line of the done box  | paused   | wait  |
        | another program writes a round of its own  | replaced | place |

    # The clock of the bridge goes on only while the bridge waits.
    Scenario: The user has not saved a correction
      Given the answers were read
      And a window has a correction that is not saved
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "paused", and that Claude needs "wait" now
      And the bridge has waited 5 seconds for the correction
      And file 1 is as it was, and nobody is asked for the sound
      When Claude starts the command that the bridge names
      Then after 5 seconds the command "still waits"
      When "the user empties the done box"
      Then after 2 seconds the command "has ended with paused"

    Scenario: The user saves the correction while the bridge waits for it
      Given the answers were read
      And a window has a correction, which the user saves and sends after 3 seconds
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "answered", and that Claude needs "take" now
      And file 1 holds the correction, and nobody is asked for the sound

    # The user has answered in the chat, or the work was dropped.
    Scenario Outline: The user has never sent the round
      Given round 1 of the work "Guided tests", pull request "25", waits for the user
      And "<what>"
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "<answer>"

      Examples:
        | what                                          | answer   |
        | nothing new                                   | finished |
        | the user ticks an answer and not the done box | paused   |
        | the user sends the answers                    | answered |

    # Claude can hand a round over twice, for example because the page did not open the first time.
    Scenario Outline: Claude hands the round over twice, and the user has not sent it
      Given round 1 of the work "Guided tests", pull request "25", waits for the user
      And "<what>"
      When Claude hands the round over again
      And Claude finishes the work, and "nothing" is open
      Then the bridge says "<answer>"

      Examples:
        | what                                          | answer   |
        | nothing new                                   | finished |
        | the user ticks an answer and not the done box | paused   |

    # The save comes between the last question of the bridge and its writing.
    Scenario Outline: The user saves while the bridge finishes the work
      Given the answers were read
      And in the moment before the bridge writes, "<what>"
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "<answer>"
      And file 1 holds what was saved in this moment, and nobody is asked for the sound

      Examples:
        | what                                     | answer   |
        | the user corrects an answer and sends it | answered |
        | the user empties the done box            | paused   |

    Scenario: The closing page gives no signal
      Given Graspmark gives the signal for new questions in file 1
      And round 1 of the work "Guided tests", pull request "25", waits for the user
      And the user has heard the signal 1 time
      When Claude finishes the work, and "nothing" is open
      Then the user has heard the signal 1 time

  Rule: Bridge.OwnCopyKept
    Graspmark puts a copy of the bridge into the user's home folder, with the engine that checks the diagrams. An older Graspmark never replaces a newer copy, and if the copying is interrupted, the old copy still works.

    # Claude Code starts the copy, so it needs the path only once. Graspmark looks at the copy each time VS Code starts.
    # The first line of the copy names its version.
    Scenario Outline: VS Code starts
      Given the home folder has "<copy>"
      When VS Code starts with Graspmark 0.5.10
      Then the home folder has "<then>"

      Examples:
        | copy                                        | then                                            |
        | no copy                                     | the bridge of Graspmark 0.5.10                  |
        | a copy of version 0.5.9                     | the bridge of Graspmark 0.5.10                  |
        | a copy of version 0.5.10 with other bytes   | the bridge of Graspmark 0.5.10                  |
        | a copy of version 0.5.11                    | a copy of version 0.5.11                        |
        | a copy of version 0.6.0                     | a copy of version 0.6.0                         |
        | a copy of version 1.0.0                     | a copy of version 1.0.0                         |
        | a copy without a readable version           | the bridge of Graspmark 0.5.10                  |
        | a copy of version 0.5.10 without the engine | the bridge of Graspmark 0.5.10, with the engine |
        | a copy of version 0.5.11 without the engine | a copy of version 0.5.11 without the engine     |

    # As when the computer is switched off while the new copy is being written.
    Scenario: The copying is interrupted
      Given the home folder has "a copy of version 0.5.9"
      When VS Code starts with Graspmark 0.5.10, and the copying stops in the middle of the bridge
      Then the copy still runs, and it is version 0.5.9
      And the engine of Graspmark 0.5.10 is beside it already
      When VS Code starts with Graspmark 0.5.10
      Then the home folder has "the bridge of Graspmark 0.5.10"

    Scenario: Two windows start at the same moment
      Given the home folder has "a copy of version 0.5.9"
      When two windows of VS Code start at once with Graspmark 0.5.10
      Then every look at the copy meanwhile finds a whole one
      And the home folder has "the bridge of Graspmark 0.5.10"
      And no other files are left beside the copy

    # In a real VS Code with the installed Graspmark. In the tests, another folder stands for the one in the home folder.
    @slow
    Scenario: The installed Graspmark starts
      When a test copy of VS Code starts
      Then its own folder has the bridge of the installed Graspmark, with the licences
      And the copy in the home folder of the user is as it was

  Rule: Bridge.OtherPlaceTold
    If Claude tells the bridge that it needs the user outside of the question file, for example in the chat or in a terminal, the first line of the file says where and what to do, and the user hears the signal. Otherwise the user would read there that Claude is working.

    # Pull request 25 of the work "Guided tests" runs in file 1. "The answers were read" means: the user has sent the
    # answers of round 1, and Claude has read them. A window of VS Code is open, if an example says nothing else. The bridge
    # asks it for the signal of a new question, and the settings of the user say what the window plays then.
    Scenario: Claude needs the user in the terminal
      Given the answers were read
      When Claude needs the user in "the terminal" for the task "start the trial"
      Then the bridge says "written", and the first line of file 1 is "> ⏳ **WAITING FOR YOU ELSEWHERE: the terminal.** One task: start the trial."
      And nothing else in file 1 has changed
      And the window is asked for the signal 1 time

    # The window plays what it would play for a new question in this file, and nothing when the user has turned the sounds
    # off. For finished work the voice says so, because the user does not have to come then. A false player notes the sounds
    # of Windows, and "12 seconds" is measured on a false clock.
    Scenario Outline: What the window plays when Claude asks for a sound
      Given the setting "sound" is "<sound>", and the setting "signal" is "<signal>"
      When Claude asks the window for the "<asked>" sound for "<file>"
      Then the window plays "<played>"

      Examples:
        | sound | signal    | asked         | file               | played                                                                   |
        | once  | spoken    | signal        | Shop-dialogue-2.md | Ring01.wav, voice: Shop 2                                                |
        | once  | soundFile | signal        | Shop-dialogue-2.md | Ring01.wav                                                               |
        | twice | spoken    | signal        | Shop-dialogue-2.md | chimes.wav, 12 seconds after its end, Ring01.wav, voice: Shop 2          |
        | off   | spoken    | signal        | Shop-dialogue-2.md | nothing                                                                  |
        | once  | spoken    | finished work | Shop-dialogue.md   | Ring01.wav, voice: Shop finished                                         |
        | once  | spoken    | finished work | Shop-dialogue-2.md | Ring01.wav, voice: Shop 2 finished                                       |
        | once  | soundFile | finished work | Shop-dialogue-2.md | Ring01.wav                                                               |
        | twice | spoken    | finished work | Shop-dialogue-2.md | chimes.wav, 12 seconds after its end, Ring01.wav, voice: Shop 2 finished |
        | off   | spoken    | finished work | Shop-dialogue-2.md | nothing                                                                  |

    Scenario: The question file is in Hungarian
      Given the answers of a Hungarian round were read
      When Claude needs the user in "the chat" for the task "approve the commit"
      Then the bridge says "written", and the first line of file 1 is "> ⏳ **WAITING FOR YOU ELSEWHERE: the chat.** One task: approve the commit."
      And nothing else in file 1 has changed

    Scenario: The user has a second task
      Given the answers were read
      And Claude needs the user in "the terminal" for the task "start the trial"
      When Claude needs the user in "the chat" for the task "say what you have seen"
      Then the bridge says "written", and the first line of file 1 is "> ⏳ **WAITING FOR YOU ELSEWHERE: the chat.** One task: say what you have seen."
      And nothing else in file 1 has changed
      And the window is asked for the signal 2 times

    Scenario Outline: Claude does not need the user in the other place any more
      Given the answers were read
      And Claude needs the user in "the terminal" for the task "start the trial"
      When "<what>"
      Then the first line of file 1 is "<line>"

      Examples:
        | what                             | line                                                         |
        | Claude reads the answers again   | > ✅ **ANSWERS READ.** Claude works on them.                 |
        | Claude hands over the next round | > ⏳ **WAITING FOR YOU.** Press Send when you have finished. |
        | Claude finishes the work         | > ✅ **FINISHED.**                                           |

    # A line break stands as "\n" in the examples.
    Scenario Outline: The bridge cannot write such a line
      Given the answers were read
      When Claude needs the user in "<where>" for the task "<task>"
      Then the bridge refuses it, and the reason names "<named>"
      And file 1 is as it was, and nobody is asked for the signal

      Examples:
        | where        | task                          | named |
        | the terminal |                               | task  |
        | the terminal | .                             | task  |
        | the terminal | start the trial\nand stop it  | task  |
        | the terminal | <!-- graspmark:send --> start | task  |
        |              | start the trial               | where |
        | the\nchat    | start the trial               | where |

    # Else the user would not learn from the file that Claude waits for the answers there.
    Scenario: The user has not answered yet
      Given round 1 of the work "Guided tests", pull request "25", waits for the user
      When Claude needs the user in "the terminal" for the task "start the trial"
      Then the bridge refuses it, and the reason names "has not read the answers"
      And file 1 is as it was, and nobody is asked for the signal

    Scenario: The user has sent the answers, and Claude has not read them
      Given round 1 of the work "Guided tests", pull request "25", waits for the user
      And "the user sends the answers"
      When Claude needs the user in "the terminal" for the task "start the trial"
      Then the bridge says "answered", and that Claude needs "take" now
      And file 1 is as it was, and nobody is asked for the signal

    Scenario Outline: The user goes on after Claude has read the answers
      Given the answers were read
      And "<what>"
      When Claude needs the user in "the terminal" for the task "start the trial"
      Then the bridge says "<answer>", and that Claude needs "<step>" now
      And file 1 is as it was, and nobody is asked for the signal

      Examples:
        | what                                      | answer   | step  |
        | the user corrects an answer and sends it  | answered | take  |
        | the user empties the done box             | paused   | wait  |
        | the user deletes the line of the done box | paused   | wait  |
        | another program writes a round of its own | replaced | place |

    Scenario Outline: The command that waits for a correction goes on
      Given Claude has read the answers and has started the command again
      When Claude needs the user in "the terminal" for the task "start the trial"
      Then after 5 seconds the command "still waits"
      When "<what>"
      Then after 2 seconds the command "<state>"

      Examples:
        | what                                     | state                   |
        | the user corrects an answer and sends it | has ended with answered |
        | the user empties the done box            | has ended with paused   |

    Scenario: No window is open
      Given the answers were read
      And no window is open
      When Claude needs the user in "the terminal" for the task "start the trial"
      Then the bridge says "written", and the first line of file 1 is "> ⏳ **WAITING FOR YOU ELSEWHERE: the terminal.** One task: start the trial."
      And the bridge says that no window has given the signal

    # "The bell" is the part of Graspmark that watches the question file. It must not take the new first line for a new
    # question, because the signal that the bridge asks for would then come twice.
    Scenario Outline: The new first line gives no signal by itself
      Given the setting for the sound is "<sound>"
      And the bell has rung <times> times for the questions in file 1
      When Claude needs the user in "the terminal" for the task "start the trial"
      Then the bridge says "written"
      And the bell has still rung <times> times

      Examples:
        | sound | times |
        | once  | 1     |
        | off   | 0     |

  Rule: Bridge.ProgressKept
    The bridge is the small program through which Claude reaches Graspmark. Through it, Claude can tell where a work stands, its pull request, its file with tasks, a report and the minutes that are left. If Claude tells only one of these, the bridge keeps the others as they were. The bridge keeps all reports. If Claude says that the work has ended, the bridge deletes all of this, and the Work Dashboard does not show the work any more. If a question of this work still waits for the user, the dashboard goes on showing the work until Claude finishes it, or until the file with the question is deleted.

    # A record is what the bridge keeps of one work: its stage, its reports, its expected end, its pull request and its
    # file with tasks. The Work Dashboard shows the records. If an example names no work, it is about "Guided tests". The project "Shop" has a file "todo.md"
    # with tasks.
    Scenario: The pull request comes later
      Given Claude has told the stage "Planning"
      When Claude tells the pull request 25
      Then the record has the stage "Planning", the pull request "25" and the tasks "none"

    Scenario Outline: Claude tells only one thing
      Given Claude has told the stage "Planning", the pull request 25 and the tasks "todo.md"
      When Claude tells only the <what> "<value>"
      Then the record has the stage "<stage>", the pull request "<pr>" and the tasks "<tasks>"

      Examples:
        | what         | value         | stage    | pr | tasks         |
        | stage        | Building      | Building | 25 | todo.md       |
        | pull request | 26            | Planning | 26 | todo.md       |
        | tasks        | docs/tasks.md | Planning | 25 | docs/tasks.md |

    Scenario: Claude reports twice
      Given Claude has told the report "Task 1 is done" and 30 minutes left
      When Claude tells only the report "Task 2 runs"
      Then the record has the reports "Task 1 is done, Task 2 runs"
      And the record expects the end in 30 minutes

    Scenario: Claude tells only a stage after a report
      Given Claude has told the report "Task 1 is done" and 30 minutes left
      When Claude tells only the stage "Building"
      Then the record has the reports "Task 1 is done"
      And the record expects the end in 30 minutes

    Scenario: A second estimate replaces the first
      Given Claude has told the report "Task 1 is done" and 30 minutes left
      When Claude tells only the minutes "45"
      Then the record has the reports "Task 1 is done"
      And the record expects the end in 45 minutes

    # The report in the first example has 101 characters.
    Scenario Outline: The bridge cannot record a report or an estimate
      Given Claude has told the report "Task 1 is done" and 30 minutes left
      When Claude tells only the <what> "<value>"
      Then the bridge refuses it, and the reason names "<reason>"
      And the record has the reports "Task 1 is done"
      And the record expects the end in 30 minutes

      Examples:
        | what    | value                                                                                                 | reason       |
        | report  | Task 2 runs: the bridge, its tests, the page, the picture, the status bar, the guide and the overview | only 100     |
        | report  | Task 2 runs\nTask 3 waits                                                                             | in one line  |
        | report  |                                                                                                       | in one line  |
        | minutes | 0                                                                                                     | whole number |
        | minutes | 1441                                                                                                  | whole number |
        | minutes | 2.5                                                                                                   | whole number |

    Scenario: No window of VS Code is open
      Given no window is open
      When Claude tells the stage "Planning"
      Then the record has the stage "Planning", the pull request "none" and the tasks "none"

    # The stage in the first example has 61 characters.
    Scenario Outline: The bridge cannot record what Claude tells
      Given Claude has told the stage "Planning", the pull request 25 and the tasks "todo.md"
      When Claude tells only the <what> "<value>"
      Then the bridge refuses it, and the reason names "<reason>"
      And the record has the stage "Planning", the pull request "25" and the tasks "todo.md"

      Examples:
        | what  | value                                                         | reason                     |
        | stage | Building the page, the command, the status bar and its tests. | only 60                    |
        | stage | Building\nand testing                                         | in one line                |
        | stage |                                                               | in one line                |
        | tasks | ../Other/todo.md                                              | neither in the main folder |
        | tasks | missing.md                                                    | does not exist             |
        | tasks | todo.txt                                                      | does not end with          |

    Scenario: The file with the tasks lies in a linked working tree
      Given the project has Git
      And the session works in a linked working tree of the project
      When Claude tells the tasks "todo.md" of this working tree
      Then the record has the tasks "todo.md" of this working tree

    Scenario: The session moves from the main folder to a linked working tree
      Given Claude has told the stage "Planning"
      And the project has Git
      And the session works in a linked working tree of the project
      When Claude tells the pull request 25
      Then the record has the stage "Planning", the pull request "25" and the tasks "none"

    Scenario: Claude uses a second name for the same work
      Given Claude has told the stage "Planning"
      When Claude tells the stage "Building" of the work "Test guide"
      Then the answer names the other work "Guided tests"

    Scenario: The pull request shows that a second name is the same work
      Given Claude has told the stage "Planning" and the pull request 25
      When Claude tells the stage "Building" and the pull request 25 of the work "Test guide"
      Then the record has the stage "Building", the pull request "25" and the tasks "none"
      And the record has the name "Guided tests"

    Scenario: The work has ended
      Given Claude has told the stage "Planning", the pull request 25 and the tasks "todo.md"
      When Claude tells that the work has ended
      Then there is no record
      When Claude tells it a second time
      Then the bridge accepts it, and there is no record

    Scenario: The work has ended, and a question still waits
      Given the work "Guided tests" runs in file 1
      And Claude has told the stage "Planning"
      When Claude tells that the work has ended
      Then there is no record
      And the question in file 1 still waits for the user

    Scenario Outline: The work has ended, and its question file is not finished
      Given the answers were read
      And Claude has told the stage "Planning"
      And since then, <what>
      When Claude tells that the work has ended
      Then the bridge refuses it, and the reason names "finish"
      And the record has the stage "Planning", the pull request "none" and the tasks "none"

      Examples:
        | what                                                     |
        | nothing has happened                                     |
        | the user has sent other answers                          |
        | Claude has written the next round and not handed it over |

    Scenario: The work has ended, and Claude needs the user in another place
      Given the answers were read
      And Claude has told the stage "Planning"
      And Claude needs the user in "the terminal" for the task "start the trial"
      When Claude tells that the work has ended
      Then there is no record

    Scenario: The work has ended, and only one of its two question files waits for the user
      Given Claude has read the answers of a round without a pull request
      And pull request 25 of the work "Test guide" runs in file 2
      And Claude has told the stage "Planning" and the pull request 25
      When Claude tells that the work has ended
      Then the bridge refuses it, and the reason names "finish"
      And the number of records is 1

    # The record got its name from "Guided tests", and its pull request belongs to "Other".
    Scenario: The work has ended, and its record has the name of another work that goes on
      Given Claude has told the stage "Planning" and the pull request 26
      And pull request 25 of the work "Guided tests" runs in file 1
      And the user has answered in file 1, and Claude has read it
      And pull request 26 of the work "Other" runs in file 2
      When Claude tells that the work "Other" with the pull request 26 has ended
      Then there is no record

    Scenario: The work has ended, and the user has deleted its question file
      Given the answers were read
      And Claude has told the stage "Planning"
      And the user has deleted file 1
      When Claude finishes the work without its file
      Then the bridge refuses it, and the reason names "progress"
      When Claude tells that the work has ended
      Then there is no record

    Scenario Outline: Claude finishes the work in its question file
      Given the answers were read
      And Claude has told the stage "Planning"
      When Claude finishes the work, and "<open>" is open
      Then the number of records is <number>

      Examples:
        | open      | number |
        | nothing   | 0      |
        | the merge | 1      |

    # Two sessions have written at the same moment, so there are two records of one work.
    Scenario: The work has ended, and a second record has its pull request
      Given Claude has told the stage "Planning"
      And there is a second record "Test guide", and both have the pull request 25
      When Claude tells that the work has ended
      Then there is no record
      And the answer names no other work

    Scenario: Claude finishes the work, and a second record has its pull request
      Given Claude has read the answers of a round without a pull request
      And Claude has told the stage "Planning"
      And there is a second record "Test guide", and both have the pull request 25
      When Claude finishes the work, and "nothing" is open
      Then there is no record

    Scenario: The work has ended, and another program has written into its question file
      Given the answers were read
      And Claude has told the stage "Planning"
      And "another program writes a round of its own"
      When Claude finishes the work, and "nothing" is open
      Then the bridge says "replaced", and how Claude can end the work with "progress"
      And the number of records is 1
      When the user has deleted file 1
      And Claude tells that the work has ended
      Then there is no record

    Scenario: Claude tells a stage and finishes the work at the same moment
      Given the answers were read
      And Claude has told the stage "Planning"
      When Claude tells the stage "Merging" and finishes the work at the same moment
      Then there is no record

  Rule: Bridge.ReportsRequested
    Graspmark asks Claude to report about every 5 minutes, with the minutes that are left.

    Scenario Outline: An answer after which it is the turn of Claude, or of the user
      When Claude gets the answer "<answer>"
      Then the answer asks for a report about every 5 minutes: <asks>

      Examples:
        | answer   | asks |
        | free     | yes  |
        | taken    | yes  |
        | recorded | yes  |
        | waiting  | no   |
        | paused   | no   |

  Rule: Bridge.OnlyKeyAccepted
    Each VS Code window has a secret key, which the bridge reads from a file in the user's home folder. Graspmark opens a file only for a request from this computer with this key. So no web page and no other computer can open a file.

    # "The window" is the part of Graspmark that listens for the bridge. The requests in the examples are real ones.
    # "questions.md" and "notes.txt" are in a folder of this computer. "missing.md" is not there. The path that begins with
    # "//server" leads to another computer.
    # An "Origin" header says that a request comes from a web page. The "Host" header names the address that a request
    # was sent to. A web page can give this computer a name of its own, and then the name stands there.
    Scenario: A request with the key opens the file
      Given a window of VS Code is open
      When a program with the key asks the window to open "questions.md"
      Then the window opens the file

    Scenario Outline: The window refuses every other request
      Given a window of VS Code is open
      When a program with <sender> asks the window to open "<file>"
      Then the window refuses it because of "<reason>"

      Examples:
        | sender                                 | file                        | reason  |
        | no key                                 | questions.md                | key     |
        | a wrong key                            | questions.md                | key     |
        | the key without its last sign          | questions.md                | key     |
        | the key and the "Origin" of a web page | questions.md                | origin  |
        | the key and an empty "Origin"          | questions.md                | origin  |
        | the key and the "Host" "example.com"   | questions.md                | host    |
        | the key and the "Host" "localhost"     | questions.md                | host    |
        | the key                                | notes.txt                   | path    |
        | the key                                | //server/share/questions.md | path    |
        | the key                                | missing.md                  | missing |

    # Else a stranger would learn the names of the projects, or could make the computer speak.
    Scenario Outline: Every other request needs the key too
      Given a window of VS Code is open
      When a program with no key sends the request "<request>"
      Then the window refuses it because of "key"

      Examples:
        | request  |
        | hello    |
        | unsaved  |
        | finished |
        | signal   |

    Scenario: The key is new at each start
      Given a window of VS Code is open
      When the window closes and starts again
      Then the file of the window holds another key
      When the old key comes with a request to open "questions.md"
      Then the window refuses it because of "key"

    Scenario: The file with the key goes away with the window
      Given a window of VS Code is open
      Then the file of the window holds the port, the key and the process
      When the window closes
      Then the file of the window is gone, and nobody listens any more

    # Windows does not know such rights for a file; there, the rights of the home folder count. The tests run on Windows for
    # now, so there this example shows only what Graspmark asks the system for. On Linux and macOS it also reads the rights.
    Scenario: Only the user can read the file with the key
      When a window of VS Code opens
      Then only the user may read the file of the window and its folder
