Feature: Setup
  # - Skill: the text that teaches Claude to ask the user in a Markdown file, with two scripts. Claude Code reads it from
  #   a folder of its own. `SKILL.md` is the file by which Claude Code finds a skill.
  # - Bridge: the small program through which Claude reaches Graspmark.
  # - The command: "Graspmark: Set up Claude Code". It connects Claude Code to the bridge, installs the skill and adds the hook.
  # - Hook: an entry in the settings of Claude Code. After Claude has written a file, Claude Code runs the command of the
  #   entry. The hook of Graspmark checks the diagrams of a Markdown file.
  # - Plugin: another way to install the skill, from inside Claude Code.
  # - "Copied by hand": the user has put the skill into the folder without the command, so Graspmark knows nothing of it.
  # - "The user has agreed": the user has once used the command and pressed "Set up".

  Rule: Setup.SkillInstalled
    The skill is the text that teaches Claude to ask the user in a file. Graspmark installs it only after the user has agreed. From then on, an update of Graspmark updates the skill too. If the user has changed the skill, Graspmark asks before it replaces it.

    # Here the user has never used the command.
    Scenario Outline: VS Code starts, and the user has not agreed
      Given the user has copied "<skill>" by hand
      When VS Code starts with Graspmark 0.5.10
      Then Claude Code has "<skill>"
      And Graspmark has asked nothing

      Examples:
        | skill                                            |
        | no skill                                         |
        | the skill of 0.5.9                               |
        | the skill of 0.5.9, changed by the user          |

    Scenario Outline: VS Code starts after the user has agreed
      Given the user has agreed, and Claude Code has "<skill>"
      When VS Code starts with Graspmark 0.5.10
      Then Claude Code has "<then>"
      And Graspmark has asked nothing

      Examples:
        | skill                                            | then                                      |
        | the skill of 0.5.9                               | the skill of 0.5.10                       |
        | the skill of 0.5.9 with Windows line ends        | the skill of 0.5.10                       |
        | the skill of 0.5.10                              | the skill of 0.5.10                       |
        | the skill of 0.5.10, changed by the user         | the skill of 0.5.10, changed by the user  |
        | the skill of 0.5.11                              | the skill of 0.5.11                       |
        | the skill of 0.6.0                               | the skill of 0.6.0                        |
        | no skill, because the user has deleted it        | no skill                                  |

    Scenario Outline: An update finds a skill that the user has changed
      Given the user has agreed, and Claude Code has "the skill of 0.5.9, changed by the user"
      And the user will answer "<answer>"
      When VS Code starts with Graspmark 0.5.10
      And VS Code starts again with Graspmark 0.5.10
      Then Graspmark has asked "<times>" whether it may replace the skill
      And Claude Code has "<then>"

      Examples:
        | answer            | times   | then                                    |
        | Replace the skill | 1 time  | the skill of 0.5.10                     |
        | Keep my skill     | 1 time  | the skill of 0.5.9, changed by the user |
        | nothing           | 2 times | the skill of 0.5.9, changed by the user |

    Scenario: The next update asks again
      Given the user has agreed, and Claude Code has "the skill of 0.5.9, changed by the user"
      And the user will answer "Keep my skill"
      When VS Code starts with Graspmark 0.5.10
      And VS Code starts with Graspmark 0.5.11
      Then Graspmark has asked "2 times" whether it may replace the skill
      And Claude Code has "the skill of 0.5.9, changed by the user"

    Scenario Outline: The user runs the command
      Given the user has copied "<skill>" by hand
      And the user will answer "<answer>"
      When the user runs the command of Graspmark 0.5.10
      Then Graspmark has shown the folder of the skill and asked 1 time
      And Claude Code has "<then>"

      Examples:
        | skill                                   | answer                    | then                                    |
        | no skill                                | Set up                    | the skill of 0.5.10                     |
        | no skill                                | nothing                   | no skill                                |
        | the skill of 0.5.10                     | Set up                    | the skill of 0.5.10                     |
        | the skill of 0.5.9                      | Set up, replace the skill | the skill of 0.5.10                     |
        | the skill of 0.5.9                      | Set up, keep my skill     | the skill of 0.5.9                      |
        | the skill of 0.5.9                      | nothing                   | the skill of 0.5.9                      |
        | the skill of 0.5.9, changed by the user | Set up, keep my skill     | the skill of 0.5.9, changed by the user |

    Scenario: A skill that was copied by hand is updated after the user has agreed
      Given the user has copied "the skill of 0.5.10" by hand
      And the user will answer "Set up"
      When the user runs the command of Graspmark 0.5.10
      And VS Code starts with Graspmark 0.5.11
      Then Claude Code has "the skill of 0.5.11"

    # Claude Code notes its plugins in its settings. With two skills of the same name, Claude would read both.
    Scenario Outline: The user may have the skill as a plugin
      Given the user has copied "no skill" by hand
      And in Claude Code the plugin of Graspmark is "<plugin>"
      And the user will answer "Set up"
      When the user runs the command of Graspmark 0.5.10
      Then the dialog says "<said>"
      And Claude Code has "<then>"

      Examples:
        | plugin         | said                                                                | then                |
        | turned on      | Graspmark does not install it a second time                         | no skill            |
        | turned off     | It installs a skill (instructions for Claude) into this folder      | the skill of 0.5.10 |
        | not installed  | It installs a skill (instructions for Claude) into this folder      | the skill of 0.5.10 |
        | not readable   | it does not know whether you have the skill as a plugin too         | the skill of 0.5.10 |

    # As when the computer is switched off. Each run stops one step later than the one before, until nothing is left to stop.
    Scenario: The copying is interrupted at any step
      Given the user has agreed, and Claude Code has "the skill of 0.5.9"
      When VS Code starts with Graspmark 0.5.10, and the copying stops at any step
      Then Claude Code never finds half a skill
      And after the next start Claude Code always has "the skill of 0.5.10"

    Scenario: Two windows start at the same moment
      Given the user has agreed, and Claude Code has "the skill of 0.5.9"
      When two windows of VS Code start at once with Graspmark 0.5.10
      Then Claude Code never finds half a skill
      And Claude Code has "the skill of 0.5.10"
      And no other files are left beside the skill

    # While Claude waits for an answer, a script of the skill can run for hours. Windows then does not let a program replace it.
    Scenario: A script of the skill runs during the update
      Given the user has agreed, and Claude Code has "the skill of 0.5.9"
      And the script of the skill runs in Git Bash
      When VS Code starts with Graspmark 0.5.10
      Then Claude Code has "the skill of 0.5.10"
      And the script goes on as the one of 0.5.9

    # In a real VS Code with the installed Graspmark. In the tests, another folder stands for the one of Claude Code.
    @slow
    Scenario: The command of the installed Graspmark
      When the user runs the command in a test copy of VS Code and agrees
      Then the folder of Claude Code of the test copy has the skill of the repository
      And there was no skill before the user agreed
      And the skill in the home folder of the user is as it was

  Rule: Setup.HookInstalled
    "Graspmark: Set up Claude Code" adds the hook that checks diagrams to the settings of Claude Code, after the user has agreed. Everything else in these settings stays as it was. If Graspmark cannot read the settings, it changes nothing and tells the user.

    # Here Claude Code has neither the connection nor the skill, so the dialog has other steps too.
    Scenario Outline: The user presses "Set up"
      Given the settings of Claude Code are "<settings of Claude Code>"
      And the user will answer "Set up"
      When the user runs the command of Graspmark 0.5.10
      Then the settings are "<then>"

      Examples:
        | settings of Claude Code            | then                                       |
        | no file                            | a file with the hook                       |
        | other settings, no hooks           | the same settings and the hook             |
        | another hook for the same event    | both hooks                                 |
        | the hook is there                  | unchanged, and the dialog does not name it |
        | an empty file                      | a file with the hook                       |
        | no valid JSON                      | unchanged, and the user gets a warning     |
        | a link to a file in another folder | the link stays, the other file has the hook |

    Scenario: Only the hook is missing
      Given Claude Code is connected, and has "the skill of 0.5.10"
      And the settings of Claude Code are "other settings, no hooks"
      And the user will answer "Set up"
      When the user runs the command of Graspmark 0.5.10
      Then the dialog names only the hook, and no terminal opens
      And the settings are "the same settings and the hook"

    Scenario: The user has changed the skill, and the hook is missing
      Given Claude Code is connected, and has "the skill of 0.5.9, changed by the user"
      And the settings of Claude Code are "other settings, no hooks"
      And the user will answer "Set up, keep my skill"
      When the user runs the command of Graspmark 0.5.10
      Then the settings are "the same settings and the hook"
      And Claude Code has "the skill of 0.5.9, changed by the user"

    Scenario: The user presses "Cancel"
      Given the settings of Claude Code are "other settings, no hooks"
      And the user will answer "nothing"
      When the user runs the command of Graspmark 0.5.10
      Then the settings are "unchanged"
