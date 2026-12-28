Feature: CodeBlock
  # - Code block: the lines between two lines of three or more backticks. These two lines are its fences. The word behind
  #   the first fence is its language.
  # - Script: the text of a code block whose language is PowerShell, Bash or cmd. These are programs that carry out typed
  #   commands.
  # - Terminal: the part of the VS Code window in which such a program runs and shows its output.
  # - Project: the folder that is open in VS Code.
  # - Invisible sign: a character that does not show, or that looks like a normal space and is not one.
  #
  # In the examples without `@slow` a test stands in for VS Code. There, "project" is the project. "(U+200B)" stands for
  # the invisible sign with this number.

  Rule: CodeBlock.ScriptRuns
    Graspmark opens a new terminal for each run, in the project folder, and runs the whole script there. If the document is not in the project, the script runs in the folder of the document. The terminal stays open, so that the user can read the output. What runs is the text in the formatted view, also if it is not saved, and Graspmark does not save the document for it.

    Scenario Outline: The script runs in the main folder of the project, or in the folder of a document outside of it
      When the user runs a "cmd" script in the document "<document>"
      Then a new terminal opens in the folder "<folder>"

      Examples:
        | document          | folder  |
        | project/a.md      | project |
        | project/.doc/a.md | project |
        | notes/a.md        | notes   |

    Scenario: The profile of the user goes to another folder, and the script still runs in the project folder
      Given a profile of Bash that goes to the folder "elsewhere"
      When the user runs a "bash" script in the document "project/a.md", which writes the file "here.txt"
      Then "here.txt" is in the folder "project"
      And the folder "elsewhere" is empty

    Scenario Outline: The program is missing
      Given a computer without PowerShell, Bash and cmd
      When the user runs a "<language>" script in the document "project/a.md"
      Then the message is "<message>"
      And there is no terminal and no script file

      Examples:
        | language   | message                            |
        | powershell | Graspmark did not find PowerShell. |
        | bash       | Graspmark did not find Git Bash.   |
        | cmd        | Graspmark did not find cmd.        |

    Scenario: cmd cannot run in a network folder
      When the user runs a "cmd" script in a document in a network folder
      Then the message is "cmd cannot run in a network folder."
      And there is no terminal and no script file

    # The formatted view offers no "Run" here. But what it sends could be wrong, so Graspmark checks it again.
    Scenario Outline: Graspmark runs nothing that must not run
      Given the user has "<trust>" the project
      When the formatted view asks to run "<text>" with the language "<language>"
      Then there is no terminal and no script file
      And there is no message

      Examples:
        | trust       | language | text           |
        | trusted     | json     | echo a         |
        | trusted     | bash     | echo a(U+200B) |
        | not trusted | bash     | echo a         |

    Scenario: The script file is gone when the terminal closes
      When the user runs a "bash" script in the document "project/a.md"
      Then there is a script file
      When the terminal closes
      Then the script file is gone
