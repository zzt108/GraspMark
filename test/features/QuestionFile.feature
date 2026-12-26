Feature: QuestionFile
  # Every example runs with both scripts of the skill, `question-file.sh` in Git's bash and
  # `question-file.ps1` in Windows PowerShell 5.1, at the same time and each with files of its own. In the
  # texts "\n" stands for a line end and "SIGN" for `<!-- graspmark:send -->`. "The question file" holds
  # "> waiting\n\n# Round 1\n\n- [ ] yes\n\n- [ ] done SIGN\n". "Watching" is looked at for 2.5 seconds
  # when it should go on; the scripts look once a second.

  Rule: QuestionFile.SameDoneBox
    The scripts and Graspmark agree on which box is the done box and whether it is ticked.

    Scenario: The examples of Graspmark's own done box
      Given both scripts
      Then they find the same done box as Graspmark in every example of `doneBoxExamples.ts`

  Rule: QuestionFile.OnlyNewAnswers
    Watching ends only when the done box is ticked and the text differs from what was written or read last.

    Scenario Outline: Before the answers are read
      Given both scripts
      And the question file was written
      When the user "<does>"
      Then watching "<result>"

      Examples:
        | does                                    | result                |
        | ticks the done box                      | ends with answered    |
        | ticks an answer only                    | goes on               |
        | changes the first line only             | goes on               |

    Scenario Outline: After the answers were read
      Given both scripts
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      When the user "<does>"
      Then watching "<result>"

      Examples:
        | does                 | result             |
        | does nothing         | goes on            |
        | ticks an answer only | ends with answered |

    Scenario Outline: Something happens while the script watches
      Given both scripts
      And the question file was written
      And the scripts watch
      When "<what>"
      Then watching "<result>"

      Examples:
        | what                                                     | result              |
        | the file is missing for 2 seconds and comes back ticked  | ends with answered  |
        | another round is written and ticked                      | ends with replaced  |

    Scenario: The answers to another round are not read
      Given both scripts
      And the question file was written
      And "another round is written and ticked"
      When the answers are read
      Then the scripts say that the round was replaced, and the file is unchanged

  Rule: QuestionFile.TextKept
    Reading the answers changes only the first line of the file.

    Scenario Outline: Every byte behind the first line stays
      Given both scripts
      And a question file with "<text>"
      When the answers are read
      Then only the first line is new and the scripts have printed the old text

      Examples:
        | text                            |
        | accents and an emoji            |
        | Windows line ends               |
        | a byte order mark               |
        | no line end at the end          |
        | three line ends at the end      |

  Rule: QuestionFile.SettingsRead
    Claude gets the settings that the user or the project has set on VS Code's settings screen.

    # A value without quotation marks stands for the line `"graspmark.questions.<name>": "<value>",`; "-" for
    # a settings file without this setting.
    Scenario Outline: The project comes before the user, and a wrong value counts as the default
      Given both scripts
      And "<name>" is set to "<user>" by the user and to "<project>" by the project
      Then the scripts say "<said>" for it

      Examples:
        | name      | user   | project         | said                         |
        | askInFile | always | -               | (user): always               |
        | askInFile | -      | onlyWhenAsked   | (project): onlyWhenAsked     |
        | diagrams  | none   | images          | (project): images            |
        | diagrams  | none   | pictures        | (default): plantuml          |
        | folder    | -      | docs/kérdések   | (project): docs/kérdések     |
        | folder    | -      | docs\\questions | (project): docs/questions    |
        | folder    | -      | ../other        | (default):                   |
        | folder    | -      | /etc            | (default):                   |
        | folder    | -      | C:/Users        | (default):                   |
        | folder    | -      | ~/notes         | (default):                   |

    Scenario Outline: Without a setting the defaults hold
      Given both scripts
      And there are "<files>"
      Then the scripts say the three defaults

      Examples:
        | files                                  |
        | no settings files                      |
        | settings files with other settings     |
        | settings files with commented settings |
