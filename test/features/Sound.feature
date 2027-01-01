Feature: Sound
  # - Question file: an AI writes questions into a Markdown file, and the user answers in the same file.
  # - Signal: the sound that says "look here".
  # - Wake-up sound: a short sound before the signal, for a Bluetooth speaker that sleeps and would miss the first
  #   sound.
  #
  # No example plays a sound: a false player notes what the user would hear. It refuses the same files as the player
  # of Windows. A sound without a folder is one of Windows, such as "Ring01.wav".

  Rule: Sound.Chosen
    The settings say whether new questions give one sound, two sounds or none, and which files are played. If a file cannot be used, the usual sound is played, so that no question is missed.

    # A file whose name reads like a command is played, and nothing in its name runs.
    Scenario Outline: A file in the place of the signal
      Given the user has set the file "<file>" as the signal
      When the signal is played
      Then the user hears "<heard>"

      Examples:
        | file                       | heard                 |
        | csengő ő.wav               | csengő ő.wav          |
        | $(Add-Note ran)'.wav       | $(Add-Note ran)'.wav  |
        | a file that does not exist | Ring01.wav            |
        | a file that is no sound    | Ring01.wav            |

    # Each of these files exists and could be played, apart from the last two.
    Scenario Outline: A file that must not be used is not even opened
      Given the user has set the file "<file>" as the signal
      When the signal is played
      Then the user hears "Ring01.wav"
      And no other sound was opened

      Examples:
        | file              |
        | ring.mp3          |
        | sounds/ring.wav   |
        | //server/ring.wav |
        | a path with a zero sign |

    Scenario: Each sound has a file of its own
      Given the user has set the file "question wake.WAV" as the wake-up sound
      And the user has set the file "question.wav" as the signal
      When the wake-up sound is played
      And the signal is played
      Then the user hears "question wake.WAV, question.wav"

    Scenario Outline: A computer where no sound is played
      Given VS Code runs "<where>"
      When the wake-up sound is played
      And the signal is played
      Then the user hears "nothing"

      Examples:
        | where                  |
        | on Linux               |
        | on macOS               |
        | in a remote window     |

    # "signal" is set to "soundFile". "12 seconds" is measured on a false clock, from the end of the first sound.
    Scenario Outline: The setting says how many sounds a new question has
      Given the setting "sound" is "<sound>"
      When a new question file is written with an empty done box
      Then the user hears the sounds of Windows "<heard>"

      Examples:
        | sound  | heard                                           |
        | once   | Ring01.wav                                      |
        | twice  | chimes.wav, 12 seconds after its end, Ring01.wav |
        | off    | nothing                                         |
        | loud   | Ring01.wav                                      |

  Rule: Sound.NameSpoken
    If a question file has new questions, a sound is played, and then a voice says the name of the project and the number of the file, so that the user knows which project waits. With settings, the user can choose how loud the voice is, or have only the sound played.

    # A false voice notes what it would say. A name that reads like a command is spoken, and nothing in it runs.
    Scenario Outline: What the voice says
      Given the question file is "<file>"
      When the signal for its questions is given
      Then the user hears "<heard>"

      Examples:
        | file                         | heard                                 |
        | GraspMark-dialogue-2.md      | Ring01.wav, voice: GraspMark 2        |
        | GraspMark-dialogue.md        | Ring01.wav, voice: GraspMark 1        |
        | dev-wf-cli-dialogue.md       | Ring01.wav, voice: dev wf cli 1       |
        | my_shop.v2-dialogue-3.md     | Ring01.wav, voice: my shop v2 3       |
        | Csengő ő-dialogue.md         | Ring01.wav, voice: Csengő ő 1         |
        | $(Add-Note ran)'-dialogue.md | Ring01.wav, voice: $(Add Note ran)' 1 |

    Scenario: A long name is cut after 60 letters
      Given the question file has a name of 70 letters "a"
      When the signal for its questions is given
      Then the voice says 60 letters "a" and the number 1

    Scenario: The voice cannot speak
      Given the question file is "Shop-dialogue.md"
      And the user has set the file "ring.wav" as the signal
      And no voice can speak
      When the signal for its questions is given
      Then the user hears "ring.wav"

    # 100 is as loud as the volume of Windows allows. The sound before the voice does not change.
    Scenario Outline: How loud the voice is
      Given the question file is "Shop-dialogue.md"
      And the setting "voiceVolume" is "<volume>"
      When the signal for its questions is given
      Then the user hears "<heard>"

      Examples:
        | volume | heard                                   |
        | 100    | Ring01.wav, voice: Shop 1               |
        | 40     | Ring01.wav, voice at 40 percent: Shop 1 |
        | 0      | Ring01.wav, voice at 0 percent: Shop 1  |
        | 250    | Ring01.wav, voice: Shop 1               |
        | loud   | Ring01.wav, voice: Shop 1               |

    Scenario Outline: The settings
      Given the setting "sound" is "<sound>"
      And the setting "signal" is "<user>" for the user and "<project>" for the project
      When a new question file is written with an empty done box
      Then the user hears the sounds of Windows "<heard>"

      Examples:
        | sound | user      | project   | heard                                                           |
        | once  | -         | -         | Ring01.wav, voice: Shop 1                                       |
        | once  | soundFile | -         | Ring01.wav                                                      |
        | once  | spoken    | soundFile | Ring01.wav, voice: Shop 1                                       |
        | once  | loud      | -         | Ring01.wav, voice: Shop 1                                       |
        | twice | spoken    | -         | chimes.wav, 12 seconds after its end, Ring01.wav, voice: Shop 1 |
        | off   | spoken    | -         | nothing                                                         |

  Rule: Sound.NewQuestions
    Graspmark gives a sound once for each new round of questions that waits in a question file, so that the user does not have to look whether an AI waits for them. The AI only writes the file. If the user answers before the signal, the signal is left out.

    # The two slow examples run in VS Code with the installed package, without an open file. "sound" is "off" there, so
    # nothing is heard: the examples look into the memory of the extension.
    @slow
    Scenario: A file that Git ignores, written while VS Code runs
      Given VS Code runs with the installed package
      When a program writes a question file that Git ignores
      Then the round of that file is in the memory

    @slow
    # Git ignores the file too, and its name has capital letters.
    Scenario: A file that waits in a hidden folder
      Given a question file waits in a folder that "files.exclude" hides
      When VS Code starts with the installed package
      Then the round of the hidden file is in the memory

    # The setting is "twice" where nothing else is said.
    Scenario Outline: What happens in the question file
      Given the setting "sound" is "twice"
      When "<what>"
      Then the user hears "<heard>"

      Examples:
        | what                                                                                  | heard                                        |
        | a new question file is written with an empty done box                                 | wake-up sound, signal                        |
        | another round is written into the file                                                | wake-up sound, signal, wake-up sound, signal |
        | the user answers after the wake-up sound                                              | wake-up sound                                |
        | the user answers after the wake-up sound, then empties the done box                   | wake-up sound                                |
        | after the signal, the user changes an answer and saves                                | wake-up sound, signal                        |
        | after the signal, the user answers, then empties the done box                         | wake-up sound, signal                        |
        | after the signal, only the first line changes                                         | wake-up sound, signal                        |
        | after the signal, the user answers, then pauses in Graspmark                          | wake-up sound, signal                        |
        | another round is written between the wake-up sound and the signal                     | wake-up sound, wake-up sound, signal         |
        | the file is deleted after the wake-up sound                                           | wake-up sound                                |
        | the file is written in two steps, and the done box comes last                         | wake-up sound, signal                        |
        | after an answered round, a program writes a new heading, and empties the box later    | wake-up sound, signal                        |
        | between the two sounds, the user changes an answer and saves                          | wake-up sound, signal                        |
        | between the two sounds, only the first line changes                                   | wake-up sound, signal                        |
        | after the signal, the user changes the heading                                        | wake-up sound, signal, wake-up sound, signal |
        | the user deletes the line of the done box after the wake-up sound                     | wake-up sound                                |
        | the file has Windows line ends and a code block before the done box                   | wake-up sound, signal                        |
        | the heading is the first line of the file                                             | wake-up sound, signal                        |
        | a file without a done box is written                                                  | nothing                                      |
        | a file without a heading is written                                                   | nothing                                      |
        | the user answers in the last second, before the change is reported                    | wake-up sound                                |
        | another round is written in the last second, before the change is reported            | wake-up sound, wake-up sound, signal         |
        | another program holds the file when it is written                                     | wake-up sound, signal                        |
        | the file is empty for a moment when the signal is due                                 | wake-up sound, signal                        |
        | after the signal, a space is added behind the heading                                 | wake-up sound, signal                        |
        | VS Code starts with an answered round, and the user empties the done box              | nothing                                      |

    Scenario: An earlier heading comes back
      Given the setting "sound" is "once"
      When a heading comes back after another round
      Then the user hears "signal, signal, signal"

    Scenario: Another program holds the file at the moment of the signal
      Given the setting "sound" is "twice"
      And a new question file is written with an empty done box
      When another program holds the file at the moment of the signal, and lets it go 3 seconds later
      Then the user hears "wake-up sound, signal"
      And the signal came after the file was let go

    Scenario Outline: VS Code starts
      Given the setting "sound" is "twice"
      And "<before>"
      When VS Code starts
      Then the user hears "<heard>"

      Examples:
        | before                                       | heard                 |
        | a round without a sound waits                | wake-up sound, signal |
        | the waiting round had its signal before      | nothing               |
        | the round is already answered                | nothing               |

    Scenario: The window is loaded again before the signal
      Given the setting "sound" is "twice"
      And a new question file is written with an empty done box
      When the window is loaded again after the wake-up sound
      Then the user hears "wake-up sound, wake-up sound, signal"

    Scenario Outline: Two windows show the same file
      Given the setting "sound" is "twice"
      And two windows that have opened its folder with "<letters>" letters
      When a new question file is written with an empty done box
      Then the user hears the signal once

      Examples:
        | letters  |
        | the same |
        | other    |

    Scenario: The sound is switched on later
      Given the setting "sound" is "off"
      And a new question file is written with an empty done box
      When the user sets "sound" to "once" and changes an answer
      Then the user hears "nothing"

    Scenario: The memory cannot be written
      Given the setting "sound" is "twice"
      And the memory cannot be written
      When "after the signal, the user changes an answer and saves"
      Then the user hears "wake-up sound, signal"

    Scenario: The project turns the sound off
      Given the setting "sound" is "twice" for the user and "off" for the project
      When a new question file is written with an empty done box
      Then the user hears "nothing"

    Scenario Outline: The name of the file
      Given the setting "sound" is "once"
      When "<name>" with an empty done box is written
      Then the user hears "<heard>"

      Examples:
        | name                        | heard   |
        | Shop-dialogue.md            | signal  |
        | Shop-dialogue-2.md          | signal  |
        | Shop-dialogue-old.md        | nothing |
        | dialogue.md                 | nothing |
        | notes.md                    | nothing |
        | node_modules/a-dialogue.md  | nothing |

  Rule: Sound.WatchedFiles
    Graspmark gives the sound for a question file in an opened folder, on a tab, in a project of Claude Code, or one that it has seen before, so that no question of another project is missed.

    # The slow examples run in VS Code with the installed package, with "sound" off: they look
    # which files the extension remembers, because with "off" a round of a file outside stays out of the memory.
    @slow
    Scenario: A question file of another folder is on a tab
      Given VS Code runs with a question file of another folder on a tab
      Then the file on the tab is remembered

    @slow
    Scenario: VS Code restores the tab and does not load it
      Given VS Code starts again, and a question file is on a tab that is not loaded
      Then the file of the restored tab is remembered

    @slow
    Scenario: A project of Claude Code that VS Code does not have open
      Given VS Code runs, and a question file waits in a project of Claude Code
      Then the file of the listed project is remembered

    # The setting is "once" where nothing else is said.
    Scenario Outline: Where the question file is
      When a question waits "<where>"
      Then the user of several projects hears "<heard>"

      Examples:
        | where                                                                                    | heard                 |
        | outside the opened folders, on a tab                                                     | signal                |
        | outside, not on a tab, seen before                                                       | signal                |
        | outside, never seen, in a project of Claude Code                                         | signal                |
        | outside, never seen, in no project of Claude Code                                        | nothing               |
        | in an opened folder, on a tab and in a project of Claude Code                            | signal                |
        | a project of Claude Code on a network share                                              | nothing               |
        | a project that the user has not trusted in Claude Code                                   | nothing               |
        | the list of Claude Code is broken, the file is on a tab                                  | signal                |
        | a seen file whose folder is gone                                                         | nothing                |
        | outside, the sound is off for the user                                                   | nothing               |
        | a project joins the list while VS Code runs, then its first question comes               | signal                |
        | the .doc folder comes later, together with the first question                            | signal                |
        | the list of Claude Code breaks while VS Code runs, then a listed project gets a question | signal                |
        | a project stands in the list twice, with other letters                                   | signal                |
        | in the folder that the user has set, in a listed project                                 | signal                |
        | an answered file is found later, then the user empties the done box                      | nothing               |
        | the user has off, the project twice, and a second window is open                         | wake-up sound, signal |
