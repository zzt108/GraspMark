Feature: QuestionFile
  # - Question file: Claude writes questions into a Markdown file, and the user answers in the same file.
  # - Script: a small program that watches the question file for Claude and gives Claude the answers. There are two,
  #   one for bash and one for PowerShell, and both do the same.
  # - Done box: the tick box with which the user says "I have finished". Its line holds a hidden sign, and only
  #   this sign makes it a done box. If a file has several, only the last one counts.
  #   To "tick" a box means to put the check mark into it, and this mark is the "tick".
  # - Round: one set of questions with a heading of its own. The next round takes the place of the old one in the
  #   same file. The script knows a round by its heading.
  # - First line: says whose turn it is, for example "waiting for you". Claude changes it, so a change there is no
  #   answer.
  # - Watching "ends with answered" when there are answers for Claude, and "ends with replaced" when the file holds
  #   another round. It "ends with paused" when the user has taken the tick away.
  # - Signal: the sound that says "look here".
  # - Wake-up sound: a short sound before the signal, for a Bluetooth speaker that sleeps and would miss the first
  #   sound. After its end comes a delay of about 12 seconds, then the signal.
  # - Handoff: the work goes on in a new session of Claude, and the user has to start it. It has a signal and a
  #   wake-up sound of its own.
  # - The answers "are read" when the script gives Claude the text of the file and changes the first line.
  #
  # Every example runs with both scripts of the skill, `question-file.sh` in Git's bash and
  # `question-file.ps1` in Windows PowerShell 5.1, at the same time and each with files of its own. In the
  # texts "\n" stands for a line end and "SIGN" for `<!-- graspmark:send -->`. "The question file" holds
  # "> waiting\n\n# Round 1\n\n- [ ] yes\n\n- [ ] done SIGN\n". Watching "goes on"
  # when a script has looked at the file as it is now, and has not ended.
  #
  # No example plays a sound: a false player notes what the user would hear. It refuses the same files as the player
  # of Windows. A sound without a folder is one of Windows, such as "Ring01.wav".

  Rule: QuestionFile.SameDoneBox
    The scripts find the same done box in a file as Graspmark does, and agree with it whether the box is ticked. Otherwise Graspmark could say "Sent" while Claude still waits.

    Scenario: The examples of Graspmark's own done box
      Given both scripts
      Then for every text in the list `doneBoxExamples.ts` they say the same as Graspmark: no done box, an empty one or a ticked one

  Rule: QuestionFile.OnlyNewAnswers
    The script waits until the done box is ticked and something below the first line is new since Claude last wrote or read the file, or until the user pauses (`QuestionFile.PauseNoticed`). If the file holds another round, the script tells Claude so and does not read its answers, because they belong to other questions.

    Scenario Outline: Before the answers are read
      Given both scripts
      And the question file was written
      When the user "<does>"
      Then watching "<result>"

      Examples:
        | does                                    | result                |
        | ticks the done box                      | ends with answered    |
        | ticks an answer only                    | goes on               |

    Scenario Outline: After the answers were read
      Given both scripts
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      When the user "<does>"
      Then watching "<result>"

      Examples:
        | does                                | result             |
        | does nothing                        | goes on            |
        | changes the first line only         | goes on            |
        | ticks an answer only                | ends with answered |
        | adds an invisible sign to an answer | ends with answered |

    Scenario Outline: Something happens while the script watches
      Given both scripts
      And the question file was written
      And the scripts watch
      When "<what>"
      Then watching "<result>"

      Examples:
        | what                                                     | result              |
        | the file is missing for a moment and comes back ticked   | ends with answered  |
        | the file is empty for a moment and comes back ticked     | ends with answered  |
        | another round is written                                 | ends with replaced  |
        | another round is written and ticked                      | ends with replaced  |

    # The heading is the first line that begins with "# ". "\u00e9" is an e with an accent as one letter,
    # "e\u0301" the same as two: for the scripts these are different texts.
    Scenario Outline: The heading tells one round from another
      Given both scripts
      And the question file was written with "<lines>" in the place of its heading
      And the scripts watch for the heading "<heading>"
      When the user "ticks the done box"
      Then watching "<result>"

      Examples:
        | lines                       | heading      | result             |
        | # Round 1\u0020\u0020       | # Round 1    | ends with answered |
        | ## Part\n# Round 1          | # Round 1    | ends with answered |
        | # Round 1\n# Part           | # Round 1    | ends with answered |
        | ```\n# Code\n```\n# Round 1 | # Code       | ends with answered |
        | # Round \u00e9              | # Round e\u0301 | ends with replaced |

    Scenario: The answers to another round are not read
      Given both scripts
      And the question file was written
      And "another round is written and ticked"
      When the answers are read
      Then the scripts say that the round was replaced, and the file is unchanged

  Rule: QuestionFile.PauseNoticed
    If the user empties or deletes the done box after sending, the script tells Claude so, also when Claude has not read the answers yet. Claude then stops and waits for the next "Send", so that it does not work with answers that the user is changing.

    Scenario Outline: After the answers were read
      Given both scripts
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      When the user "<does>"
      Then watching "ends with paused"

      Examples:
        | does                              |
        | empties the done box              |
        | deletes the line of the done box  |

    Scenario Outline: Before the answers are read
      Given both scripts
      And the question file was written
      And the user "ticks the done box"
      And the user "<does>"
      When the answers are read
      Then the scripts say only "paused", and the file is unchanged

      Examples:
        | does                              |
        | empties the done box              |
        | deletes the line of the done box  |

    Scenario Outline: The user goes on after a pause
      Given both scripts
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      And the user "empties the done box"
      And the scripts have said "paused"
      When the user "<does>"
      Then watching "<result>"

      Examples:
        | does                 | result             |
        | ticks the done box   | ends with answered |
        | ticks an answer only | goes on            |

    Scenario: The file is empty for a moment and comes back as it was
      Given both scripts
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      When a script looks once while the file is empty, and then the file comes back as it was
      Then watching "goes on"

    Scenario Outline: New questions whose done box was never ticked
      Given both scripts
      And the question file was written
      When the user "<does>"
      Then watching "goes on"

      Examples:
        | does                              |
        | does nothing                      |
        | deletes the line of the done box  |

    Scenario: Another round after the answers were read
      Given both scripts
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      When "another round is written"
      Then watching "ends with replaced"

  Rule: QuestionFile.TextKept
    While the script reads the answers for Claude, it replaces only the first line of the file, which says whose turn it is. Every other character stays the same, also the line ends, so nothing that the user wrote is changed.

    Scenario Outline: Everything below the first line stays the same
      Given both scripts
      And a question file with "<text>"
      When the answers are read
      Then only the first line has changed, and Claude got the text as it was before

      Examples:
        | text                            |
        | accents and an emoji            |
        | Windows line ends               |
        | a byte order mark               |
        | no line end at the end          |
        | three line ends at the end      |

  Rule: QuestionFile.SettingsRead
    The settings of VS Code say when Claude asks in a file, in which folder, with which diagrams and with how many sounds: the value of the project holds, else the value of the user, else the default. A wrong value in the project counts as the default, so that a project from a stranger cannot name a folder outside the project or hide a command in the name.

    # The folder goes into a command of a shell, so a sign that a shell reads makes it wrong.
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
        | sound     | twice  | off             | (project): off               |
        | sound     | twice  | loud            | (default): once              |
        | folder    | -      | docs/kérdések   | (project): docs/kérdések     |
        | folder    | -      | docs\\questions | (project): docs/questions    |
        | folder    | -      | my docs/a_b-c.d | (project): my docs/a_b-c.d   |
        | folder    | -      | é/x             | (project): é/x               |
        | folder    | -      | 質問/files      | (project): 質問/files        |
        | folder    | docs   |                 | (project):                   |
        | folder    | docs   | the number 5    | (default):                   |
        | folder    | docs   | a$(whoami)      | (default):                   |
        | folder    | docs   | a`whoami`       | (default):                   |
        | folder    | docs   | a$HOME          | (default):                   |
        | folder    | docs   | a;whoami        | (default):                   |
        | folder    | docs   | a&whoami        | (default):                   |
        | folder    | docs   | a'b             | (default):                   |
        | folder    | docs   | a”b             | (default):                   |
        | folder    | docs   | a\u0024b        | (default):                   |
        | folder    | -      | ../other        | (default):                   |
        | folder    | -      | /etc            | (default):                   |
        | folder    | -      | C:/Users        | (default):                   |
        | folder    | -      | ~/notes         | (default):                   |

    Scenario Outline: Without a setting the defaults hold
      Given both scripts
      And there are "<files>"
      Then the scripts say the four defaults

      Examples:
        | files                                  |
        | no settings files                      |
        | settings files with other settings     |
        | settings files with commented settings |

    # With a default instead, Claude could write the questions into the wrong folder.
    Scenario Outline: Another program holds a settings file while Claude asks for the settings
      Given both scripts
      And "folder" is set to "docs" by the user and to "notes" by the project
      And another program holds the settings file of the "<who>"
      Then the scripts end with an error instead of the settings

      Examples:
        | who     |
        | user    |
        | project |

  Rule: QuestionFile.SoundForQuestions
    The user hears a sound once for each new round of questions, so that they do not have to look whether Claude waits for them. There is no sound if no new question waits. If the user answers before the signal, the signal is left out.

    # When the watching starts again before the signal, the wake-up sound comes again too.
    Scenario: The user does nothing
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      When the scripts watch for a long time
      Then the user hears "chimes.wav, a delay after its end, Ring01.wav"

    Scenario: The user answers after the wake-up sound
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the scripts watch, and have played the wake-up sound
      When the user "ticks the done box"
      Then watching "ends with answered"
      And the user hears "chimes.wav"

    Scenario: The user answers before the watching starts
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      When the user "ticks the done box"
      Then watching "ends with answered"
      And the user hears "nothing"

    Scenario: The watching starts again after the signal
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the scripts watch for a long time
      And the user hears "chimes.wav, a delay after its end, Ring01.wav"
      And Claude stops the watching
      When the scripts watch for a long time
      Then the user hears "chimes.wav, a delay after its end, Ring01.wav"

    Scenario: The watching starts again before the signal
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the scripts watch, and have played the wake-up sound
      And Claude stops the watching
      When the scripts watch for a long time
      Then the user hears "chimes.wav, chimes.wav, a delay after its end, Ring01.wav"

    Scenario: The answers were read
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      When the scripts watch for a long time
      Then the user hears "nothing"

    Scenario: The user pauses after the answers were read
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      And the user "empties the done box"
      And the scripts have said "paused"
      When the scripts watch for a long time
      Then the user hears "nothing"

    Scenario: The user pauses before the answers are read
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the user "empties the done box"
      And the answers are read
      And the scripts say only "paused", and the file is unchanged
      When the scripts watch for a long time
      Then the user hears "nothing"

    Scenario: Another round after the answers were read
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      And Claude has written another round
      When the scripts watch for a long time
      Then the user hears "chimes.wav, a delay after its end, Ring01.wav"

    Scenario: Another round after one that had its signal
      Given both scripts
      And "sound" is set to "once" by the user and to "-" by the project
      And the question file was written
      And the scripts watch for a long time
      And Claude stops the watching
      And the user "ticks the done box"
      And the answers were read
      And Claude has written another round
      When the scripts watch for a long time
      Then the user hears "Ring01.wav, a delay after its end, Ring01.wav"

    Scenario: The user switches the sound on after the watching has begun
      Given both scripts
      And "sound" is set to "off" by the user and to "-" by the project
      And the question file was written
      And the scripts watch for a long time
      And Claude stops the watching
      And "sound" is set to "once" by the user and to "-" by the project
      When the scripts watch for a long time
      Then the user hears "nothing"

    Scenario: Another round is written while the scripts still watch the old one
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And Claude writes another round between two looks of the scripts, and the watching "ends with replaced"
      When the scripts watch for a long time
      Then the user hears "chimes.wav, chimes.wav, a delay after its end, Ring01.wav"

    Scenario: Two scripts watch the same round
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      When each script watches twice at the same time, for a long time
      Then the user hears the signal "Ring01.wav" once

    # One signal in all, during the first or the second watching.
    Scenario Outline: Another program keeps the scripts from deleting their sign for the new round
      Given both scripts
      And "sound" is set to "<sound>" by the user and to "-" by the project
      And the question file was written
      And another program keeps the scripts from deleting their sign for the new round
      And the scripts watch for a long time
      And Claude stops the watching
      And the other program ends
      When the scripts watch for a long time
      And the user "ticks the done box"
      Then watching "ends with answered"
      And the user hears "<heard>"

      Examples:
        | sound | heard      |
        | once  | Ring01.wav |
        | off   | nothing    |

  Rule: QuestionFile.FinishedTold
    After the work for an answer is finished, Claude writes this into the first line of the question file, and the user hears the same sound as for a question. If the user has paused or the file holds another round, the file stays as it is and there is no sound.

    Scenario: The work is finished
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      When Claude says that the work is finished
      Then only the first line has changed again
      And the user hears "chimes.wav, a delay after its end, Ring01.wav"

    Scenario: The user has changed an answer that Claude has not read
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      And the user "ticks an answer only"
      When Claude says that the work is finished
      Then only the first line has changed again
      And the user hears "chimes.wav, a delay after its end, Ring01.wav"
      And watching "ends with answered"

    Scenario Outline: The user has paused
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      And the user "<does>"
      When Claude says that the work is finished
      Then the scripts say only "paused", and the file is unchanged
      And the user hears "nothing"

      Examples:
        | does                              |
        | empties the done box              |
        | deletes the line of the done box  |

    Scenario: Another round is in the file
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      And "another round is written and ticked"
      When Claude says that the work is finished
      Then the scripts say that the round was replaced, and the file is unchanged
      And the user hears "nothing"

  Rule: QuestionFile.SoundChosen
    The settings say whether the user hears one sound, two sounds or none, and which files are played. Only the user can name a file, so that a project from a stranger cannot choose what the computer opens. If a file cannot be used, the usual sound is played, so that no question is missed. If a settings file cannot be read, its settings do not count, and the scripts go on.

    Scenario Outline: The setting says how many sounds a handoff has
      Given both scripts
      And "sound" is set to "<sound>" by the user and to "-" by the project
      When Claude hands the work over to a new session
      Then the user hears "<heard>"

      Examples:
        | sound | heard                                          |
        | once  | Alarm01.wav                                    |
        | twice | chord.wav, a delay after its end, Alarm01.wav  |
        | off   | nothing                                        |
        | -     | Alarm01.wav                                    |
        | loud  | Alarm01.wav                                    |

    Scenario Outline: The setting says how many sounds a question has
      Given both scripts
      And "sound" is set to "<sound>" by the user and to "-" by the project
      And the question file was written
      When the scripts watch for a long time
      Then the user hears "<heard>"

      Examples:
        | sound | heard                                          |
        | once  | Ring01.wav                                     |
        | twice | chimes.wav, a delay after its end, Ring01.wav  |
        | off   | nothing                                        |
        | -     | Ring01.wav                                     |
        | loud  | Ring01.wav                                     |

    Scenario Outline: Another program holds a settings file while the scripts watch
      Given both scripts
      And "sound" is set to "<user>" by the user and to "<project>" by the project
      And the question file was written
      And another program holds the settings file of the "<who>"
      When the scripts watch for a long time
      And the user "ticks the done box"
      Then watching "ends with answered"
      And the user hears "<heard>"

      Examples:
        | user  | project | who     | heard                                          |
        | twice | -       | user    | Ring01.wav                                     |
        | off   | twice   | user    | chimes.wav, a delay after its end, Ring01.wav  |
        | twice | off     | project | chimes.wav, a delay after its end, Ring01.wav  |

    Scenario: Another program holds a settings file when the work is finished
      Given both scripts
      And "sound" is set to "twice" by the user and to "-" by the project
      And the question file was written
      And the user "ticks the done box"
      And the answers were read
      And another program holds the settings file of the "user"
      When Claude says that the work is finished
      Then only the first line has changed again
      And the user hears "Ring01.wav"

    Scenario Outline: A file in the place of the signal
      Given both scripts
      And "handoffSoundFile" is set to the file "<file>" by the "user"
      When Claude hands the work over to a new session
      Then the user hears "<heard>"

      Examples:
        | file                       | heard         |
        | csengő ő.wav               | csengő ő.wav  |
        | a file that does not exist | Alarm01.wav   |
        | a file that is no sound    | Alarm01.wav   |

    # Each of these files exists and could be played, apart from the one of the server.
    Scenario Outline: A file that must not be used is not even opened
      Given both scripts
      And "handoffSoundFile" is set to the file "<file>" by the "<who>"
      When Claude hands the work over to a new session
      Then the user hears "Alarm01.wav"
      And the scripts have opened no other sound

      Examples:
        | who     | file              |
        | project | csengő ő.wav      |
        | user    | ring.mp3          |
        | user    | sounds/ring.wav   |
        | user    | //server/ring.wav |

    Scenario: Every sound has a file of its own
      Given both scripts
      And "sound" is set to "twice", and each of the four sounds to a file of its own
      When Claude hands the work over to a new session
      Then the user hears "handoff wake.WAV, a delay after its end, handoff.wav"

    Scenario Outline: A file in the place of the signal of a question
      Given both scripts
      And "soundFile" is set to the file "<file>" by the "<who>"
      And the question file was written
      When the scripts watch for a long time
      Then the user hears "<heard>"

      Examples:
        | who     | file                       | heard         |
        | user    | csengő ő.wav               | csengő ő.wav  |
        | project | csengő ő.wav               | Ring01.wav    |
        | user    | a file that does not exist | Ring01.wav    |
        | user    | a file that is no sound    | Ring01.wav    |
        | user    | ring.mp3                   | Ring01.wav    |
        | user    | sounds/ring.wav            | Ring01.wav    |
        | user    | //server/ring.wav          | Ring01.wav    |

    Scenario: Every sound of a question has a file of its own
      Given both scripts
      And "sound" is set to "twice", and each of the four sounds to a file of its own
      And the question file was written
      When the scripts watch for a long time
      Then the user hears "question wake.wav, a delay after its end, question.wav"
