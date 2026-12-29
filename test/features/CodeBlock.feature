Feature: CodeBlock
  # - Code block: the lines between two lines of three or more backticks. These two lines are its fences. The word behind
  #   the first fence is its language.
  # - Script: the text of a code block whose language is PowerShell, Bash or cmd. These are programs that carry out typed
  #   commands.
  # - Terminal: the part of the VS Code window in which such a program runs and shows its output.
  # - Project: the folder that is open in VS Code.
  # - Invisible sign: a character that does not show, or that looks like a normal space and is not one.
  # - Role: what a part of the code is, for example a keyword, a text in quotation marks (string), a number or a comment.
  #   Each role has a colour. Graspmark takes it from the colours that the VS Code theme has for the terminal.
  # - Contrast: how much two colours differ in brightness, from 1 to 1 (not at all) to 21 to 1 (black and white). 4.5 to 1
  #   is the usual limit for texts that are easy to read.
  # - Plain: the whole code has the colour of the normal text.
  #
  # In the examples without `@slow` a test stands in for VS Code. There, "project" is the project. "(U+200B)" stands for
  # the invisible sign with this number.
  #
  # "\n" stands for a line end, "~" for a backtick and "·" for a space. "Copy, Run" are the buttons of one code block, from
  # left to right. "return: keyword, 1: number" are all parts of the shown text that have a role, from top to bottom, each
  # with its role. A part ends at the end of its line.

  Rule: CodeBlock.Copied
    Each code block that is not empty has the button "Copy". It puts the code on the clipboard, without the fences. In a quote or a list, it also leaves out the `>` or the indent at the start of each line. For two seconds the button then says "Copied", or "Not copied" if the clipboard did not take the text.

    Scenario Outline: The clipboard gets the code as it is meant, in a text, a quote or a list
      Given the formatted view holds the Markdown "<markdown>"
      When the button "Copy" is clicked
      Then the clipboard holds "<code>"

      Examples:
        | markdown                                                    | code       |
        | ~~~\na\n\n··b\n~~~                                          | a\n\n··b   |
        | >·~~~\n>·a\n>\n>···b\n>·~~~                                | a\n\n··b   |
        | -·~~~\n··a\n\n····b\n··~~~                                 | a\n\n··b   |
        | -·a\n\n··~~~\n··a\n\n····b\n··~~~                         | a\n\n··b   |
        | >·-·~~~\n>···a\n>\n>·····b\n>···~~~                       | a\n\n··b   |
        | ~~~~\na\n~~~\nb\n~~~~                                     | a\n~~~\nb |

    Scenario Outline: The spaces in front of the fence are not part of the code
      Given the formatted view holds the Markdown "<markdown>"
      When the button "Copy" is clicked
      Then the clipboard holds "<code>"

      Examples:
        | markdown                                       | code     |
        | ··~~~\n··a\n\n····b\n··~~~                    | a\n\n··b |
        | -·a\n\n····~~~\n····a\n\n······b\n····~~~    | a\n\n··b |
        | ··~~~\n\n··a\n··~~~                           | \na      |
        | ··~~~\n·a\n···b\n··~~~                        | a\n·b    |

    Scenario Outline: Which code blocks have the button
      Given the formatted view holds the Markdown "<markdown>"
      Then the view shows the buttons "<buttons>"

      Examples:
        | markdown         | buttons |
        | ~~~json\na\n~~~  | Copy    |
        | ~~~\na\n~~~      | Copy    |
        | ~~~\na           | Copy    |
        | ~~~\n~~~         |         |
        | a\n\n····b       |         |

    Scenario: The last line of the file does not end the code of a block without a closing fence
      Given the formatted view holds the Markdown "~~~\na"
      When the button "Copy" is clicked
      Then the clipboard holds "a"

    Scenario: A drawn diagram has no button until its source shows
      Given the formatted view holds the Markdown "~~~plantuml\nAlice -> Bob: Hi\n~~~"
      Then the view shows a drawing with the text "Hi"
      And the view shows the buttons ""
      When the user clicks on the drawing
      Then the view shows the buttons "Copy"

    Scenario: The button says for two seconds that the code is copied, and the cursor stays
      Given the formatted view holds the Markdown "a\n\n~~~\nb\n~~~"
      And the cursor is placed at "a^"
      When the button "Copy" is clicked
      Then the view shows the buttons "Copied"
      When 1.9 seconds pass
      Then the view still shows the buttons "Copied"
      When 0.2 seconds pass
      Then the view shows the buttons "Copy"
      When "x" is typed
      Then the document holds the Markdown "ax\n\n~~~\nb\n~~~"

    Scenario: The clipboard does not take the code
      Given the formatted view holds the Markdown "~~~\na\n~~~"
      And the clipboard takes no text
      When the button "Copy" is clicked
      Then the view shows the buttons "Not copied"

  Rule: CodeBlock.RunOffered
    A code block has the button "Run" only if its language is PowerShell, Bash or cmd. If the script holds an invisible sign, a message with the number of its line stands in place of "Run". The first line of the script has the number 1. The reason: such a script can do something else than the user sees.

    Scenario Outline: The language of the block says whether it has "Run"
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "<markdown>"
      Then the view shows the buttons "<buttons>"

      Examples:
        | markdown                         | buttons   |
        | ~~~powershell\necho a\n~~~       | Copy, Run |
        | ~~~pwsh\necho a\n~~~             | Copy, Run |
        | ~~~ps1\necho a\n~~~              | Copy, Run |
        | ~~~bash\necho a\n~~~             | Copy, Run |
        | ~~~sh\necho a\n~~~               | Copy, Run |
        | ~~~cmd\necho a\n~~~              | Copy, Run |
        | ~~~bat\necho a\n~~~              | Copy, Run |
        | ~~~PowerShell\necho a\n~~~       | Copy, Run |
        | ~~~bash·title=a\necho a\n~~~     | Copy, Run |
        | >·-·~~~bash\n>···echo a\n>···~~~ | Copy, Run |
        | ~~~json\necho a\n~~~             | Copy      |
        | ~~~console\necho a\n~~~          | Copy      |
        | ~~~text\necho a\n~~~             | Copy      |
        | ~~~shellscript\necho a\n~~~      | Copy      |
        | ~~~\necho a\n~~~                 | Copy      |

    Scenario Outline: Which scripts have no "Run" although their language is right
      Given a computer with "<shells>"
      And the formatted view holds the Markdown "<markdown>"
      Then the view shows the buttons "Copy"

      Examples:
        | shells                    | markdown              |
        | PowerShell, Bash          | ~~~cmd\necho a\n~~~   |
        | PowerShell, Git Bash, cmd | ~~~bash\necho a       |
        | PowerShell, Git Bash, cmd | ~~~bash\n\n··\n\n~~~ |

    Scenario: There is no "Run" until Graspmark knows with which programs and in which folder a script runs
      Given the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      Then the view shows the buttons "Copy"
      When the page learns that the computer has "Git Bash"
      Then the view shows the buttons "Copy, Run"

    Scenario Outline: A script with an invisible sign cannot run
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n\necho <text>b\n~~~"
      Then the view shows the buttons "Copy"
      And the code block says "Cannot run: invisible sign in line 3"

      Examples:
        | text      |
        | (U+200B)  |
        | (U+202E)  |
        | (U+00A0)  |
        | (U+001B)  |
        | (U+2800)  |
        | 1(U+FE0F) |

    # U+0009 is a tab. U+26A0 with U+FE0F behind it is a yellow warning sign, an emoji.
    Scenario Outline: These signs do not keep a script from running
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho <text>\n~~~"
      Then the view shows the buttons "Copy, Run"

      Examples:
        | text             |
        | (U+0009)a        |
        | árvíztűrő        |
        | (U+26A0)(U+FE0F) |

    Scenario Outline: The hint names the program and the folder
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~<language>\necho a\n~~~"
      When the mouse rests on the button "Run"
      Then the hint is "<hint>"

      Examples:
        | language | hint                                     |
        | pwsh     | Runs with PowerShell in C:\Git\GraspMark |
        | sh       | Runs with Git Bash in C:\Git\GraspMark   |

    Scenario: The hint names the new folder after another one was opened
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the folder of the project becomes "C:\Git\Other"
      And the mouse rests on the button "Run"
      Then the hint is "Runs with Git Bash in C:\Git\Other"

  Rule: CodeBlock.RunAsksBack
    The first click on "Run" runs nothing. The button then asks "Run now?", or "Run 48 lines?" if the script has more than one line. Only a second click runs the script, and only from half a second to three seconds after the first one. So a click or a double click by mistake runs nothing.

    Scenario: A second click after one second runs the script
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown ">·~~~bash·title=a\n>·echo a\n>·~~~"
      When the button "Run" is clicked
      Then the view shows the buttons "Copy, Run now?"
      And nothing has run
      When 1 seconds pass
      And the button "Run now?" is clicked
      Then the "bash" script "echo a" has run once
      And the view shows the buttons "Copy, Run"

    Scenario: The question goes away after three seconds
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the button "Run" is clicked
      And 2.9 seconds pass
      Then the view shows the buttons "Copy, Run now?"
      When 0.2 seconds pass
      Then the view shows the buttons "Copy, Run"
      When the button "Run" is clicked again
      Then the view shows the buttons "Copy, Run now?" again
      And nothing has run

    Scenario: The three seconds begin again with each question
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the button "Run" is clicked
      And 1 seconds pass
      And the button "Run now?" is clicked
      And the button "Run" is clicked again
      And 2.9 seconds pass
      Then the view shows the buttons "Copy, Run now?"

    Scenario Outline: Fast clicks count as one
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the button "Run" is clicked <count> times as fast as in a double click
      Then the view shows the buttons "Copy, Run now?"
      And nothing has run

      Examples:
        | count |
        | 2     |
        | 3     |

    Scenario Outline: A second click less than half a second after the first one does not count
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the button "Run" is clicked
      And <time> seconds pass
      And the button "Run now?" is clicked
      Then the view shows the buttons "Copy, Run now?"
      And nothing has run
      When 0.4 seconds pass
      And the button "Run now?" is clicked again
      Then the "bash" script "echo a" has run once

      Examples:
        | time |
        | 0.2  |
        | 0.4  |

    Scenario: What counts is when the clicks happen, not when a busy page gets them
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the button "Run" is clicked
      And 0.9 seconds pass
      And the page gets a click on the button "Run now?" that is 0.7 seconds old
      Then the view shows the buttons "Copy, Run now?"
      And nothing has run

    Scenario: A double click on the question runs the script once
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the button "Run" is clicked
      And 1 seconds pass
      And the button "Run now?" is clicked 2 times as fast as in a double click
      Then the "bash" script "echo a" has run once
      And the view shows the buttons "Copy, Run"

    Scenario: The question names the number of lines
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds a "bash" script with 48 lines
      When the button "Run" is clicked
      Then the view shows the buttons "Copy, Run 48 lines?"

    Scenario Outline: A change of the block between the clicks takes the question away
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the button "Run" is clicked
      And the document becomes "<changed>"
      Then the view shows the buttons "Copy, Run"
      When the document becomes "~~~bash\necho a\n~~~" again
      Then the view still shows the buttons "Copy, Run"
      And nothing has run

      Examples:
        | changed                |
        | ~~~bash\necho b\n~~~   |
        | ~~~bash\necho a·\n~~~  |
        | ~~~pwsh\necho a\n~~~   |

    Scenario Outline: A change of the text above the block does not take the question away
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "a\n\n~~~bash\necho a\n~~~"
      When the button "Run" is clicked
      And the document becomes "<changed>"
      Then the view shows the buttons "<buttons>"
      When 1 seconds pass
      And the button "Run now?" is clicked
      Then the "bash" script "echo a" has run once

      Examples:
        | changed                                                  | buttons                    |
        | new·line\n\na\n\n~~~bash\necho a\n~~~                   | Copy, Run now?             |
        | a\n\nnew·line\n~~~bash\necho a\n~~~                     | Copy, Run now?             |
        | ~~~bash\necho b\n~~~\n\na\n\n~~~bash\necho a\n~~~       | Copy, Run / Copy, Run now? |

    Scenario: Only one block asks at a time
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~\n\n~~~cmd\necho b\n~~~"
      When the button "Run" is clicked
      Then the view shows the buttons "Copy, Run now? / Copy, Run"
      When the button "Run" of the second block is clicked
      Then the view shows the buttons "Copy, Run / Copy, Run now?"
      And nothing has run
      When 1 seconds pass
      And the button "Run now?" is clicked
      Then the "cmd" script "echo b" has run once

    Scenario: The question goes away if the script would run in another folder
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "~~~bash\necho a\n~~~"
      When the button "Run" is clicked
      Then the view shows the buttons "Copy, Run now?"
      When the folder of the project becomes "C:\Git\Other"
      Then the view shows the buttons "Copy, Run"

    Scenario: A click on "Run" moves neither the cursor nor the focus, and changes nothing in the document
      Given a computer with "PowerShell, Git Bash, cmd"
      And the formatted view holds the Markdown "a\n\n~~~bash\necho a\n~~~"
      And the cursor is placed at "a^"
      When the button "Run" is clicked
      And 1 seconds pass
      And the button "Run now?" is clicked
      And "x" is typed
      Then the document holds the Markdown "ax\n\n~~~bash\necho a\n~~~"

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

    # The script writes the word into a file that has the word in its name too. The empty line would end the "if" if the
    # lines were typed into the terminal one by one.
    @slow
    Scenario Outline: VS Code runs the whole script, also with an empty line in an "if" and with accents
      Given a project that is open in VS Code
      When the user runs a "<language>" script of several lines, which writes the word "tűrő" into a file
      Then the file with the word is in the main folder of the project
      And a terminal "Graspmark: <language>" is open

      Examples:
        | language   |
        | powershell |
        | bash       |
        | cmd        |

    @slow
    Scenario Outline: The terminal is still open after a script that ends with "exit 3"
      Given a project that is open in VS Code
      When a "<language>" script has ended with "exit 3"
      Then the terminal "Graspmark: <language>" is still open
      And it carries out the next line that the user types

      Examples:
        | language   |
        | powershell |
        | bash       |
        | cmd        |

    # The script file of cmd begins with the command "chcp".
    @slow
    Scenario: A file "chcp.cmd" in the project does not run in place of the script
      Given a project that is open in VS Code, with a file "chcp.cmd" in its main folder
      When the user runs a "cmd" script
      Then the script has run
      And "chcp.cmd" has not run

    @slow
    Scenario: A script does not run a second time when VS Code is closed and started again
      Given a "cmd" script that has run once in VS Code, and its terminal is open
      When VS Code is closed and started again
      Then the script has still run once
      And the terminal "Graspmark: cmd" is gone

    @slow
    Scenario: The unsaved text runs, and the document stays unsaved
      Given a document in VS Code, in which the user has typed "x" at the end of a script
      When the user runs the script
      Then what has run is the text with the "x"
      And the document is still unsaved

    # The scenario above has a stand-in for the terminal, this one uses the terminals of VS Code.
    @slow
    Scenario: The script files are gone when the terminals of VS Code close
      Given a project that is open in VS Code
      When the user has run 4 scripts and closes all terminals
      Then no script file is left

    # Windows PowerShell 5 does not start in such a folder, but in its own one.
    @slow
    Scenario: Windows PowerShell runs a script in a project whose folder has a pair of brackets in its name
      Given a computer that has Windows PowerShell 5 only, and the project "a [b]"
      When the user runs a "powershell" script, which writes the version of PowerShell into a file
      Then the file is in the folder "a [b]" and holds the version 5

  Rule: CodeBlock.Coloured
    If Graspmark knows the word behind the first fence as a language, it shows the code in colours by role, also while the user writes in it. Only the view has the colours, and the file stays the same.

    Scenario Outline: The parts of a code have the roles that they have in its language
      Given the formatted view holds the Markdown "~~~<language>\n<code>\n~~~"
      Then the code has the roles "<roles>"

      Examples:
        | language   | code                         | roles                                                             |
        | csharp     | return·"a"·+·12;·//·b        | return: keyword, "a": string, 12: number, //·b: comment           |
        | typescript | return·"a"·+·12;·//·b        | return: keyword, "a": string, 12: number, //·b: comment           |
        | python     | return·"a"·+·12·#·b          | return: keyword, "a": string, 12: number, #·b: comment            |
        | kotlin     | return·"a"·+·12·//·b         | return: keyword, "a": string, 12: number, //·b: comment           |
        | json       | {·"a":·12,·"b":·"c"·}        | "a": property, 12: number, "b": property, "c": string             |
        | bash       | if·true;·then·echo·"a";·fi   | if: keyword, true: function, then: keyword, echo: function, "a": string, fi: keyword |
        | powershell | if·($a·-eq·12)·{·Get-Item·}  | if: keyword, -eq: keyword, 12: number, Get-Item: function         |
        | yaml       | a:·12·#·b                    | a: property, 12: number, #·b: comment                             |
        | cmd        | if·exist·"a"·echo·b          | if: keyword, exist: keyword, "a": string, echo: keyword           |
        | glsl       | float·a·=·1.0;·//·b          | float: keyword, 1.0: number, //·b: comment                        |
        | diff       | +a\n-b\n·c                   | +a: inserted, -b: deleted                                         |

    Scenario Outline: The language can have other names, in small or capital letters
      Given the formatted view holds the Markdown "~~~<language>\nreturn·1;\n~~~"
      Then the code has the roles "return: keyword, 1: number"

      Examples:
        | language |
        | CSharp   |
        | cs       |
        | C#       |

    # A role with bold letters has no colour of its own.
    Scenario Outline: The colour of a role comes from the theme
      Given the formatted view holds the Markdown "~~~<language>\n<code>\n~~~"
      And the theme has the text colour "#FFFFFF", and the background "#000000" for code
      When the terminal colour "<name>" of the theme becomes "#EBBBFF"
      Then "<part>" has the colour "#EBBBFF"

      Examples:
        | language | code     | part   | name          |
        | csharp   | return;  | return | ansiMagenta   |
        | csharp   | a·=·"b"; | "b"    | ansiGreen     |
        | csharp   | a·=·12;  | 12     | ansiCyan      |
        | json     | {"a":1}  | "a"    | ansiCyan      |
        | csharp   | Run();   | Run    | ansiBlue      |
        | xml      | <a>b</a> | a      | ansiYellow    |
        | diff     | -a       | -a     | ansiRed       |
        | diff     | +a       | +a     | ansiGreen     |

    Scenario Outline: Only the code has colours, not the signs of a quote, the indent of a list or the fences
      Given the formatted view holds the Markdown "<markdown>"
      And the cursor is placed at "<cursor>"
      Then the code has the roles "/*: comment, ··a·*/: comment, 1: number"
      And the view did not change the document

      Examples:
        | markdown                                           | cursor         |
        | ~~~csharp\n/*\n··a·*/·1\n~~~                      | */·1^          |
        | a\n\n~~~csharp\n/*\n··a·*/·1\n~~~                 | a^\n           |
        | >·~~~csharp\n>·/*\n>···a·*/·1\n>·~~~              | */·1^          |
        | -·b\n\n··~~~csharp\n··/*\n····a·*/·1\n··~~~       | */·1^          |
        | >·-·~~~csharp\n>···/*\n>·····a·*/·1\n>···~~~      | */·1^          |
        | ··~~~csharp\n··/*\n····a·*/·1\n··~~~              | */·1^          |

    Scenario Outline: The colours follow the writing
      Given the formatted view holds the Markdown "<markdown>"
      And the cursor is placed at "<cursor>"
      When "<keys>" is typed
      Then the code has the roles "<roles>"

      Examples:
        | markdown                                   | cursor | keys | roles                                                        |
        | ~~~csharp\nx·=·a·b";\nreturn;\n~~~         | =·^a   | "    | "a·b": string, return: keyword                               |
        | ~~~csharp\n·a\nint·b;\n*/\nreturn;\n~~~    | ^·a    | /*   | /*·a: comment, int·b;: comment, */: comment, return: keyword |

    Scenario: After a change of the language the old colours are gone
      Given the formatted view holds the Markdown "~~~yaml\nreturn:·12\n~~~"
      Then the code has the roles "return: property, 12: number"
      When the document becomes "~~~text\nreturn:·12\n~~~"
      Then the code is plain
      When the document becomes "~~~csharp\nreturn:·12\n~~~"
      Then the code has the roles "return: keyword, 12: number"

    # The blocks must not change each other: both use the grammar of JSON.
    Scenario Outline: A "markdown" block shows its own colours, and a code block inside of it stays plain
      Given the formatted view holds the Markdown "<markdown>"
      And the cursor is placed at "c^"
      Then the code has the roles "<roles>"
      And the words "·a, b" in the code are bold
      When "x" is typed
      Then the code still has the roles "<roles>"

      Examples:
        | markdown                                                                      | roles                                                                                                  |
        | ~~~json\n[1]\n~~~\n\n~~~~markdown\n#·a\n**b**\nc\n~~~json\n[2]\n~~~\n~~~~ | 1: number, #: sign, ·a: heading, **: sign, b: bold, **: sign, ~~~json: sign, ~~~: sign                 |
        | ~~~~markdown\n#·a\n**b**\nc\n~~~json\n[2]\n~~~\n~~~~\n\n~~~json\n[1]\n~~~ | #: sign, ·a: heading, **: sign, b: bold, **: sign, ~~~json: sign, ~~~: sign, 1: number                 |

    Scenario Outline: Some words ask for plain text, or name a language that Graspmark cannot read
      Given the formatted view holds the Markdown "~~~<word>\nreturn·12;\n~~~"
      Then the code is plain
      And the page has asked for the grammars ""

      Examples:
        | word      |
        | text      |
        | plaintext |
        | txt       |
        | csv       |
        | mermaid   |
        | puml      |
        | kusto     |
        | kql       |

    Scenario Outline: What is no fenced code block stays plain
      Given the formatted view holds the Markdown "<markdown>"
      Then the code is plain

      Examples:
        | markdown                                             |
        | a·~return·12;~                                       |
        | a\n\n····return·12;                                  |
        | ---\na:·1\n~~~json\n[1]\n~~~\n---\n\nb                |

    # Such a line would hold up the view for too long.
    Scenario Outline: A line with more than 5000 signs stays plain, and the lines around it do not
      Given the formatted view holds a "csharp" block with the lines "int·a;", "int·b;" and "int·c;", and spaces fill the second line up to <signs> signs
      Then the code has the roles "<roles>"

      Examples:
        | signs | roles                                    |
        | 5000  | int: keyword, int: keyword, int: keyword |
        | 5001  | int: keyword, int: keyword               |

    Scenario: Two blocks with the same language need its grammar once
      Given the formatted view holds the Markdown "~~~json\n[1]\n~~~\n\n~~~json\n[2]\n~~~"
      Then the code has the roles "1: number, 2: number"
      And the page has asked for the grammars "json"

    # Bold letters can be wider, and the text would move under the mouse.
    Scenario: Colours that come while the user holds the mouse button down wait for its release
      Given the grammars arrive late
      And the formatted view holds the Markdown "a\n\n~~~json\n[1]\n~~~"
      When the user holds the mouse button down on "a"
      And the grammars arrive
      Then the code is plain
      When the user releases the mouse button
      Then the code has the roles "1: number"

    Scenario: The grammar of a block cannot be loaded
      Given the grammar "json" cannot be loaded
      And the formatted view holds the Markdown "~~~json\n[1]\n~~~\n\n~~~csharp\nreturn;\n~~~"
      Then the code has the roles "return: keyword"
      And the console names the grammar "json"
      When "x" is typed
      Then the document holds the Markdown "~~~json\n[1]\n~~~\n\n~~~csharp\nreturn;\n~~~x"

    @slow
    Scenario: The installed package shows the colours
      Given a document in VS Code, with "return;" in a "csharp" block
      Then the window shows "return" in the colour of a keyword, which is not the colour of the normal text

  Rule: CodeBlock.ColoursReadable
    Each colour of the code has a contrast of at least 4.5 to 1 with the background of the code block, so that it is easy to read. If a colour has less, Graspmark moves it towards the colour of the normal text, only as far as needed. If the normal text of the theme has less than 4.5 to 1 itself, 80 % of the contrast of that text is enough.

    Scenario Outline: A colour that is easy to read stays as it is
      Given the formatted view holds the Markdown "~~~csharp\nreturn;\n~~~"
      And the theme has the text colour "<text>", and the background "<background>" for code
      When the terminal colour "ansiMagenta" of the theme becomes "<colour>"
      Then "return" has the colour "<colour>"

      # In the last row the text has only 3.8 to 1, and the colour 3.1.
      Examples:
        | text    | background | colour  |
        | #FFFFFF | #002451    | #EBBBFF |
        | #000000 | #FFFFFF    | #767676 |
        | #828282 | #FFFFFF    | #919191 |

    Scenario Outline: A colour that is hard to read moves towards the colour of the text, only as far as needed
      Given the formatted view holds the Markdown "~~~csharp\nreturn;\n~~~"
      And the theme has the text colour "<text>", and the background "<background>" for code
      When the terminal colour "ansiMagenta" of the theme becomes "<colour>"
      Then "return" has a colour between "<colour>" and "<text>", with a contrast of <least> to <most> with "<seen background>"

      # In the last row the text has only 3.8 to 1, and the colour 2.7.
      Examples:
        | text    | background | seen background | colour  | least | most |
        | #FFFFFF | #1E1E1E    | #1E1E1E         | #00008B | 4.5   | 4.7  |
        | #000000 | #FFFFFF    | #FFFFFF         | #FFFFA0 | 4.5   | 4.7  |
        | #828282 | #FFFFFF    | #FFFFFF         | #9E9E9E | 3.0   | 3.2  |

    # On black, this blue would be readable. The background that the user sees is a mix with the white one of the editor.
    Scenario: The background of the code is half transparent
      Given the formatted view holds the Markdown "~~~csharp\nreturn;\n~~~"
      And the background of the editor is "#FFFFFF"
      And the theme has the text colour "#000000", and the background "#00000080" for code
      When the terminal colour "ansiMagenta" of the theme becomes "#6060FF"
      Then "return" has a colour between "#6060FF" and "#000000", with a contrast of 4.5 to 4.7 with "#7F7F7F"

    Scenario: A theme without a colour for the terminal
      Given the formatted view holds the Markdown "~~~csharp\nreturn;\n~~~"
      And the theme has the text colour "#123456", and the background "#FFFFFF" for code
      Then "return" has the colour "#123456"

    Scenario: The theme changes from one dark theme to another
      Given the formatted view holds the Markdown "~~~csharp\nreturn;\n~~~"
      And the theme changes to "dark"
      And the theme has the text colour "#FFFFFF", and the background "#000000" for code
      When the terminal colour "ansiMagenta" of the theme becomes "#EBBBFF"
      Then "return" has the colour "#EBBBFF"
      When the terminal colour "ansiMagenta" of the theme becomes "#FFBBEB"
      Then "return" has the colour "#FFBBEB"

    # The theme has no orange for the terminal, so Graspmark has two of its own.
    Scenario Outline: The sign of a list has an orange that is easy to read in each kind of theme
      Given the formatted view holds the Markdown "~~~markdown\n-·a\n~~~"
      And the theme has the text colour "<text>", and the background "<background>" for code
      When the theme changes to "<theme>"
      Then "-" has the colour "<colour>"

      Examples:
        | theme               | text    | background | colour  |
        | light               | #000000 | #FFFFFF    | #A84B00 |
        | dark                | #FFFFFF | #1E1E1E    | #FF9F1A |
        | high contrast       | #FFFFFF | #000000    | #FF9F1A |
        | high contrast light | #000000 | #FFFFFF    | #A84B00 |
