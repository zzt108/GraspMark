Feature: Diagram
  # - PlantUML: a language that describes diagrams as text.
  # - Source: this text in the code block. Drawing: the picture that is made from it.
  # - View, "formatted view": the part of Graspmark that shows a Markdown file nearly as the finished text looks.
  # - Include: a line in a source that brings in the text of another file. Workspace: the folder that is open in VS Code.
  # - Message: the text that says why PlantUML could not draw a source.
  #
  # In the texts "\n" stands for a line end and "~~~" for three backticks, which begin and end a code block.

  Rule: Diagram.Drawn
    The formatted view shows a code block with the language `plantuml` or `puml` as a drawing, so that the user sees the diagram and not its source. The drawing has the colours of the light or dark theme of VS Code, and changes with it. After a change of the source the old drawing stays until the new one is there, and no drawing changes while the user holds the mouse button down. Drawing changes nothing in the file.

    Scenario Outline: Each kind of diagram is drawn
      Given the formatted view holds a diagram of the kind <kind> with the source "<source>"
      Then the view shows a drawing with the text "<text>"
      And the view does not show the text "<text>" as source

      Examples:
        | kind      | source                                            | text  |
        | sequence  | @startuml\nAlice -> Bob: Hi\n@enduml              | Hi    |
        | class     | @startuml\nclass Order\n@enduml                   | Order |
        | activity  | @startuml\nstart\n:Pay;\nstop\n@enduml            | Pay   |
        | component | @startuml\n[Shop] --> [Bank]\n@enduml             | Shop  |
        | state     | @startuml\n[*] --> Open\n@enduml                  | Open  |
        | JSON      | @startjson\n{ "name": "Ada" }\n@endjson           | Ada   |
        | mind map  | @startmindmap\n* Root\n** Leaf\n@endmindmap       | Leaf  |

    Scenario Outline: The language is written in another way
      Given the formatted view holds a block with the language <language> and the source "@startuml\nAlice -> Bob: Hi\n@enduml"
      Then the view shows a drawing with the text "Hi"

      Examples:
        | language           |
        | puml               |
        | PlantUML           |
        | plantuml title="x" |

    Scenario: A source without its first and last line
      Given the formatted view holds a block with the language plantuml and the source "Alice -> Bob: Hi"
      Then the view shows a drawing with the text "Hi"
      And the text of the file has not changed

    Scenario Outline: Any other block stays source
      Given the formatted view holds a block <block>, written as "<markdown>"
      Then PlantUML is not loaded
      And the view shows no drawing
      And the view shows the text "Alice -> Bob: Hi" as source

      Examples:
        | block                   | markdown                                                         |
        | with another language   | ~~~text\n@startuml\nAlice -> Bob: Hi\n@enduml\n~~~               |
        | in a list               | - ~~~plantuml\n  @startuml\n  Alice -> Bob: Hi\n  @enduml\n  ~~~ |
        | in a quote              | > ~~~plantuml\n> @startuml\n> Alice -> Bob: Hi\n> @enduml\n> ~~~ |
        | without a closing fence | ~~~plantuml\n@startuml\nAlice -> Bob: Hi\n@enduml                |

    Scenario: Of two diagrams in one block the first is drawn
      Given the formatted view holds a block with the language plantuml and the source "@startuml\nAlice -> Bob: First\n@enduml\n@startuml\nAlice -> Bob: Second\n@enduml"
      Then the view shows a drawing with the text "First"
      And no drawing holds the text "Second"

    # PlantUML needs a file of its own for the pictures of codes such as `<:sunny:>`.
    Scenario Outline: A source with an emoji
      Given the formatted view holds a block with the language plantuml and the source "Alice -> Bob: Hi <emoji>"
      Then the view shows a drawing with the text "Hi"

      Examples:
        | emoji     |
        | ✅        |
        | <:sunny:> |

    Scenario: A drawing that is wider than the text becomes as wide as the text
      Given the formatted view holds a diagram that is 3 times as wide as the text
      Then the drawing is as wide as the text
      And the drawing has kept its shape

    Scenario Outline: The theme of VS Code changes
      Given the formatted view shows a drawing in the theme "<before>"
      When the theme changes to "<after>"
      Then the lines of the drawing are <lines>

      Examples:
        | before | after               | lines |
        | light  | dark                | light |
        | light  | high contrast       | light |
        | dark   | high contrast light | dark  |

    # The examples with `@slow` run in VS Code with the installed package. All others use only the page, without VS Code.
    @slow
    Scenario: A class diagram in the window of VS Code
      Given a document with the diagram "@startuml\nclass Order\n@enduml", opened with the installed package
      Then the window shows a drawing with the text "Order"

    # PlantUML itself draws nothing that is higher than 8192 pixels, unless it is told to.
    Scenario: A very long diagram
      Given the formatted view holds a diagram with 700 messages
      Then the view shows a drawing with the text "message 700"
      And the drawing is higher than 15000 pixels

    Scenario: Another program changes the source
      Given the formatted view holds a block with the language plantuml and the source "Alice -> Bob: Hi"
      And the view shows a drawing with the text "Hi"
      When another program changes "Hi" to "Hello"
      Then the view shows a drawing with the text "Hello"

    # VS Code never delivers the file, so the new drawing is never there.
    Scenario: The new drawing is not ready
      Given the workspace holds the file "docs/never.puml", which VS Code never delivers
      And the formatted view holds a diagram with the source "Alice -> Bob: Hi"
      Then the view shows a drawing with the text "Hi"
      When another program adds the line "!include never.puml" to the source
      Then the view still shows the drawing with the text "Hi"

    # The view draws one after another. When it asks for the file of the second diagram, the first one is ready.
    Scenario: The new drawing is ready while the mouse button is down
      Given the workspace holds the file "docs/never.puml", which VS Code never delivers
      And the formatted view holds the line "Above" and a diagram with the source "Alice -> Bob: Hi"
      Then the view shows a drawing with the text "Hi"
      When the user holds the mouse button down on "Above"
      And another program changes "Hi" to "Hello", and adds a diagram that includes "never.puml"
      Then the view still shows the drawing with the text "Hi"
      When the user releases the mouse button
      Then the view shows a drawing with the text "Hello"

  Rule: Diagram.SourceEdited
    While the cursor is in a diagram and the formatted view has the focus, the view shows the source, so that the user can edit it. As soon as the cursor leaves the diagram or the user goes to another window, the view draws the diagram from the present source.

    Scenario: A click on the drawing
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi\nBob -> Alice: Yes"
      When the user clicks on the drawing
      Then the view shows the source
      And the cursor is directly before "Alice -> Bob: Hi"

    Scenario: The source is changed and the cursor leaves
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user clicks on the drawing
      And the user changes "Hi" to "Hello"
      And the user puts the cursor before "Above"
      Then the view shows a drawing with the text "Hello"

    Scenario Outline: An arrow key goes into the diagram
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi\nBob -> Alice: Yes"
      And the cursor is before "<line>"
      When the user presses "<key>"
      Then the view shows the source
      And the cursor is directly before "<source line>"

      Examples:
        | line  | key       | source line       |
        | Above | ArrowDown | Alice -> Bob: Hi  |
        | Below | ArrowUp   | Bob -> Alice: Yes |

    Scenario: A table follows directly after the diagram
      Given the formatted view shows a drawing between the lines "Above" and "| a | b |\n| - | - |\n| c | d |", with the source "Alice -> Bob: Hi"
      And the cursor is before "Above"
      When the user presses "ArrowDown"
      Then the view shows the source
      And the cursor is directly before "Alice -> Bob: Hi"

    Scenario: The whole document is selected
      Given the formatted view shows 2 drawings, one at the start and one at the end of the document
      When the user selects the whole document
      Then the view still shows both drawings

    Scenario: A selection ends inside the diagram
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user selects the text from "Above" to "Bob"
      Then the view shows the source

    Scenario: A selection reaches over the diagram
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user selects the text from "Above" to "Below"
      Then the view still shows the drawing

    Scenario: The view loses the focus
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user clicks on the drawing
      Then the view shows the source
      When the view loses the focus
      Then the view shows a drawing with the text "Hi"

    Scenario: The change is undone after the cursor has left
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user clicks on the drawing
      And the user changes "Hi" to "Hello"
      And the user puts the cursor before "Above"
      And the user presses "Control+z"
      Then the view shows the source
      And the text of the file is as at the start
      And the cursor is in the source

    Scenario: A letter is typed directly above the drawing
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user puts the cursor behind "Above"
      And the user types "x"
      Then the text of the file begins with "Abovex"

    Scenario: A letter is typed at the end of the block, directly above the button "Check"
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user clicks on the drawing
      And the user presses "ArrowDown"
      And the user presses "End"
      And the user types "x"
      Then the text of the file ends with the lines "~~~x" and "Below"

  Rule: Diagram.ErrorShown
    If PlantUML cannot draw a source, the view shows the source instead of a drawing, and below it the message of PlantUML, so that the user can find the mistake. The message appears when the document is opened or the cursor leaves the diagram, not while the user types. It names the line, counted from the first line of the source.

    # PlantUML does not name a line for every mistake. The last line of the table is such a message.
    Scenario Outline: The source has a mistake when the document is opened
      Given the formatted view holds a block with the language plantuml and the source "<source>"
      Then the view shows the source, and below it the message "<message>"

      Examples:
        | source                                                     | message                                                 |
        | @startuml\nAlice -> Bob: Hi\nthis is no plantuml\n@enduml  | Line 3: Syntax Error? (Assumed diagram type: sequence)  |
        | Alice -> Bob: Hi\nthis is no plantuml                      | Line 2: Syntax Error? (Assumed diagram type: sequence)  |
        | @startjson\n{ "name": \n@endjson                           | Your data does not sound like JSON data                 |

    Scenario: The block is empty
      Given the formatted view holds a plantuml block without any source
      Then the view shows the message "Line 1: Empty description (Assumed diagram type: sequence)"

    Scenario: The user makes a mistake and corrects it
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user clicks on the drawing
      And the user changes "Alice" to "no plantuml"
      Then the view shows no message
      When the user puts the cursor before "Above"
      Then the view shows the source, and below it the message "Line 1: Syntax Error? (Assumed diagram type: sequence)"
      And the view shows only the source, no drawing
      When the user changes "no plantuml" to "Alice"
      And the user puts the cursor before "Above"
      Then the view shows a drawing with the text "Hi"
      And the view shows no message

    Scenario: The drawing would be larger than 32768 pixels
      Given the formatted view holds a diagram that is 30 times as wide as the text
      Then the view shows a message that begins with "Diagram too large for browser rendering"
      And the view shows only the source, no drawing

    # PlantUML makes a drawing with this character, but no browser can show it.
    Scenario: The browser cannot show the drawing
      Given the formatted view holds a diagram with the character U+0008 in a label
      Then the view shows a message that begins with "The drawing cannot be shown."
      And the view shows only the source, no drawing

    Scenario: The source holds the words of an error message
      Given the formatted view holds a block with the language plantuml and the source "Alice -> Bob: Hi\nnote left: [From textarea (line 3) ]"
      Then the view shows a drawing with the text "Hi"
      And the view shows no message

    Scenario: The mistake is in an included file
      Given the workspace holds the file "docs/common/bad.puml" with the text "Alice -> Bob: Hi\nthis is no plantuml"
      When the user opens a document with a diagram that includes "common/bad.puml"
      Then the view shows the message "Line 2: common/bad.puml, line 2: Syntax Error? (Assumed diagram type: sequence)"

    Scenario: An included file includes a file that does not exist
      Given the workspace holds the file "docs/outer.puml" with the text "Alice -> Bob: Hi\n!include gone.puml"
      When the user opens a document with a diagram that includes "outer.puml"
      Then the view shows the message "Line 2: outer.puml, line 2: cannot include gone.puml"

    Scenario Outline: PlantUML itself is missing
      Given the file with PlantUML <problem>
      When the user opens a document with a diagram
      Then the view shows a message that begins with "The diagram engine could not be loaded."
      And no button stands beside the message
      And the view shows only the source, no drawing

      Examples:
        | problem           |
        | cannot be read    |
        | holds other code  |

  Rule: Diagram.SourceChecked
    While the user edits a diagram, the button "Check" stands below the source. After a click on it the view says below the source whether PlantUML can draw it. The cursor stays in its place, so that the user can go on typing.

    Scenario: The source is right
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi\nBob -> Alice: Yes"
      When the user clicks on the drawing
      And the user clicks "Check"
      Then below the source stands "No error found."
      And the view still shows the source
      And the cursor is directly before "Alice -> Bob: Hi"

    Scenario: The source has a mistake
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user clicks on the drawing
      And the user changes "Alice" to "no plantuml"
      And the user clicks "Check"
      Then below the source stands "Line 1: Syntax Error? (Assumed diagram type: sequence)"
      And the view still shows the source

    Scenario: The user goes on typing after the check
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user clicks on the drawing
      And the user changes "Alice" to "no plantuml"
      And the user clicks "Check"
      Then below the source stands "Line 1: Syntax Error? (Assumed diagram type: sequence)"
      When the user types "x"
      Then the first line of the source is "no plantumlx -> Bob: Hi"
      And the view shows no message

    # The source stays as it is, so only "Check" can tell that the message is out of date.
    Scenario: The mistake in an included file is corrected
      Given the workspace holds the file "docs/style.puml" with the text "this is no plantuml"
      When the user opens a document with a diagram that includes "style.puml"
      Then the view shows the message "Line 2: style.puml, line 1: Syntax Error? (Assumed diagram type: sequence)"
      When the file "docs/style.puml" gets the text "participant Ada"
      And the user puts the cursor before "@startuml"
      And the user clicks "Check"
      Then below the source stands "No error found."

    Scenario Outline: PlantUML was missing and is there again
      Given the file with PlantUML <problem>
      When the user opens a document with a diagram
      Then the view shows the message "The diagram engine could not be loaded."
      When PlantUML works again
      And the user puts the cursor before "Alice"
      And the user clicks "Check"
      Then below the source stands "No error found."

      Examples:
        | problem           |
        | cannot be read    |
        | holds other code  |

    Scenario: PlantUML did not finish and works again
      Given PlantUML never finishes a diagram
      When the user opens a document with a diagram
      And PlantUML works on it for 10 seconds
      Then the view shows the message "PlantUML did not finish in 10 seconds."
      When PlantUML works again
      And the user puts the cursor before "Alice"
      And the user clicks "Check"
      Then below the source stands "No error found."

    Scenario: PlantUML did not finish, works again, and the user takes a change back
      Given PlantUML never finishes a diagram
      When the user opens a document with a diagram
      And PlantUML works on it for 10 seconds
      Then the view shows the message "PlantUML did not finish in 10 seconds."
      When PlantUML works again
      And the user types "x" into the source, deletes it and leaves the diagram
      Then the view shows a drawing with the text "Hi"

    Scenario: The cursor is outside of the diagram
      Given the formatted view shows a drawing between the lines "Above" and "Below", with the source "Alice -> Bob: Hi"
      When the user clicks on the drawing
      Then the button "Check" stands below the source
      When the user puts the cursor before "Above"
      Then no button "Check" is there

  Rule: Diagram.ErrorCopied
    Beside each error message of PlantUML stands the button "Copy error and source". It puts the message and the whole source of the diagram on the clipboard, so that the user can paste both into an AI chat. Then the button says whether the text is really there.

    Scenario: The source of a diagram has a mistake
      Given the formatted view holds a block with the language plantuml and the source "@startuml\nAlice -> Bob: ok\nthis is no plantuml\n@enduml"
      When the user clicks "Copy error and source"
      Then the clipboard holds "PlantUML error in line 3: Syntax Error? (Assumed diagram type: sequence)\n\n~~~plantuml\n@startuml\nAlice -> Bob: ok\nthis is no plantuml\n@enduml\n~~~\n"

    # With a fence of three, the chat would take the line in the source for the end of the block.
    Scenario: The source holds three backticks
      Given the formatted view holds a block that begins and ends with four backticks, with the source "this is no plantuml\n~~~"
      When the user clicks "Copy error and source"
      Then the clipboard holds "PlantUML error in line 1: Syntax Error? (Assumed diagram type: sequence)\n\n~~~`plantuml\nthis is no plantuml\n~~~\n~~~`\n"

    Scenario: The message names no line
      Given the formatted view holds a block with the language plantuml and the source "@startjson\n{ \n@endjson"
      When the user clicks "Copy error and source"
      Then the clipboard holds "PlantUML error: Your data does not sound like JSON data\n\n~~~plantuml\n@startjson\n{ \n@endjson\n~~~\n"

    # The message repeats the name of the file from the source.
    Scenario: The message holds three backticks and a line break
      Given the formatted view holds a diagram that includes a missing file with three backticks and a line break in its name
      When the user clicks "Copy error and source"
      Then the clipboard begins with the line "PlantUML error in line 1: cannot include a ''' b"

    Scenario: The button says that the text is copied
      Given the formatted view holds a block with the language plantuml and the source "this is no plantuml"
      When the user clicks "Copy error and source"
      Then the name of the button is "Copied"
      When 1.5 seconds pass
      Then the name of the button is still "Copied"
      When 0.6 seconds pass
      Then the name of the button is "Copy error and source"

    # Another program can hold the clipboard, and then Windows takes no text.
    Scenario: The clipboard does not take the text
      Given the formatted view holds a block with the language plantuml and the source "this is no plantuml"
      And the clipboard takes no text
      When the user clicks "Copy error and source"
      Then the name of the button is "Not copied"
      When 2.1 seconds pass
      Then the name of the button is "Copy error and source"

    @slow
    Scenario: The text is on the clipboard of Windows
      Given a document with the diagram "@startuml\nAlice -> Bob: ok\nthis is no plantuml\n@enduml", opened with the installed package
      When the user clicks "Copy error and source" in the window
      Then the clipboard of Windows holds "PlantUML error in line 3: Syntax Error? (Assumed diagram type: sequence)\n\n~~~plantuml\n@startuml\nAlice -> Bob: ok\nthis is no plantuml\n@enduml\n~~~\n"

    @slow
    Scenario: Another program holds the clipboard for a moment
      Given a document with the diagram "@startuml\nAlice -> Bob: ok\nthis is no plantuml\n@enduml", opened with the installed package
      And another program holds the clipboard of Windows for half a second
      When the user clicks "Copy error and source" in the window
      Then the clipboard of Windows holds "PlantUML error in line 3: Syntax Error? (Assumed diagram type: sequence)\n\n~~~plantuml\n@startuml\nAlice -> Bob: ok\nthis is no plantuml\n@enduml\n~~~\n"

  Rule: Diagram.IncludeRead
    A diagram can include files from the folder of the document, from the workspace, and from the folders inside them. If it includes any other file, Graspmark does not read it, and the user sees an error message instead of the drawing. The reason: somebody else may have written the diagram.

    # In this rule the document is in the folder "docs" of the workspace.

    Scenario Outline: A file in the workspace
      Given the workspace holds the file "<file>" with the text "participant Ada"
      When the user opens a document with a diagram that includes "<path>"
      Then the view shows a drawing with the text "Ada"

      Examples:
        | file            | path          |
        | docs/style.puml | style.puml    |
        | style.puml      | ../style.puml |
        | style.puml      | /style.puml   |

    Scenario: The included file includes another one, which is beside it
      Given the workspace holds the file "docs/common/style.puml" with the text "!include colours.puml\nparticipant Ada"
      And the workspace holds the file "docs/common/colours.puml" with the text "participant Eve"
      When the user opens a document with a diagram that includes "common/style.puml"
      Then the view shows a drawing with the text "Ada"
      And the drawing also holds the text "Eve"

    # Without a workspace, only the folder of the document counts.
    Scenario: A file outside of both folders
      Given the file "style.puml" is in the folder above the document, and no workspace is open
      When the user opens a document with a diagram that includes "../style.puml"
      Then the view shows the message "Line 2: cannot include ../style.puml"

    # Only asking Windows for a file on a server sends a request to that server.
    Scenario Outline: A path that names a server, a drive or a hidden part of a file
      Given the disk holds a file for every path
      When the user opens a document with a diagram that includes "<path>"
      Then the view shows the message "Line 2: cannot include <path>"
      And the disk was not asked

      Examples:
        | path                      |
        | \\server\share\a.puml     |
        | //server/share/a.puml     |
        | C:\a.puml                 |
        | C:a.puml                  |
        | style.puml:other          |

    Scenario: The workspace is opened through a link
      Given the folder of the workspace is a link to "/real", which holds the file "docs/style.puml" with the text "participant Ada"
      When the user opens a document with a diagram that includes "style.puml"
      Then the view shows a drawing with the text "Ada"

    # The second folder only has a name that begins in the same way.
    Scenario Outline: A link leads out of the workspace
      Given "docs/other" is a link to "<folder>", which holds the file "a.puml"
      When the user opens a document with a diagram that includes "other/a.puml"
      Then the view shows the message "Line 2: cannot include other/a.puml"

      Examples:
        | folder            |
        | /elsewhere        |
        | /workspace-secret |

    Scenario: The file does not exist
      When the user opens a document with a diagram that includes "gone.puml"
      Then the view shows the message "Line 2: cannot include gone.puml"

    # PlantUML leaves out the second one.
    Scenario: The file includes itself
      Given the workspace holds the file "docs/loop.puml" with the text "participant Ada\n!include loop.puml"
      When the user opens a document with a diagram that includes "loop.puml"
      Then the view shows a drawing with the text "Ada"

    Scenario: The file is larger than 1 MB
      Given the workspace holds the file "docs/big.puml" with more than 1 MB of text
      When the user opens a document with a diagram that includes "big.puml"
      Then the view shows the message "Line 2: cannot include big.puml"

    # The second one is a library of PlantUML, which Graspmark does not have.
    Scenario Outline: A file from the web
      When the user opens a document with a diagram that includes "<path>"
      Then the view shows the message "Line 2: cannot include <path>"
      And no request has left the page

      Examples:
        | path                       |
        | https://example.com/a.puml |
        | <C4/C4_Container>          |

    Scenario: The included file changes, and the document is opened again
      Given the workspace holds the file "docs/style.puml" with the text "participant Ada"
      When the user opens a document with a diagram that includes "style.puml"
      Then the view shows a drawing with the text "Ada"
      When the file "docs/style.puml" gets the text "participant Eve"
      And the user closes the document and opens it again
      Then the view shows a drawing with the text "Eve"

    # The source is the same as before, but the old drawing must not come back.
    Scenario: The included file changes, and the user changes the source and takes the change back
      Given the workspace holds the file "docs/style.puml" with the text "participant Ada"
      When the user opens a document with a diagram that includes "style.puml"
      Then the view shows a drawing with the text "Ada"
      When the file "docs/style.puml" gets the text "participant Eve"
      And the user types "x" into the source, deletes it and leaves the diagram
      Then the view shows a drawing with the text "Eve"

    @slow
    Scenario: A file beside the document in the window of VS Code
      Given a document, and beside it the file "style.puml" with the text "participant Ada"
      When the document with the diagram "@startuml\n!include style.puml\n@enduml" is opened with the installed package
      Then the window shows a drawing with the text "Ada"

  Rule: Diagram.NothingRuns
    The user can safely open a file with diagrams from somebody else. A diagram cannot run a program, load anything from the network, or read the text around it. A click on a link in a drawing opens no page. It shows the source, like any other click on a drawing.

    Scenario: The text of a message holds a program
      Given the formatted view holds a block with the language plantuml and the source "Alice -> Bob: Hi <script>window.hasRun = true</script>"
      Then the view shows a drawing with the text "Hi"
      And the program has not run

    Scenario: The user clicks on a link in the drawing
      Given the formatted view holds a block with the language plantuml and the source "@startuml\n:[[https://example.com link]];\n@enduml"
      Then the view shows a drawing with the text "link"
      When the user clicks on the drawing
      Then the view shows the link as source, "[[https://example.com link]]"
      And no page has opened

    Scenario: The source names an image from the web
      Given the formatted view holds a block with the language plantuml and the source "Alice -> Bob: Hi <img:https://example.com/a.png>"
      Then the view shows a drawing with the text "Hi"
      And no request has left the page

    Scenario: The drawing that is checked for its colours holds more than shapes and texts
      Given a drawing with a style sheet, a reload, a script and an image from the web
      When its colours are checked
      Then only shapes and texts were put into the page, and they are gone again

    # The next two examples take the worst case: somebody has found a way to run a program where PlantUML runs.
    Scenario: A program beside PlantUML looks for a way out
      Given the formatted view holds a block with the language plantuml and the source "Alice -> Bob: Hi"
      Then the view shows a drawing with the text "Hi"
      When a program runs beside PlantUML
      Then it can neither read the text of the view nor send messages to VS Code
      And it cannot load an image from the web

    Scenario: A program beside PlantUML pretends to be VS Code
      Given the formatted view holds a block with the language plantuml and the source "Alice -> Bob: Hi"
      Then the view shows a drawing with the text "Hi"
      When a program beside PlantUML, and one in a frame inside, tell the view that the text of the file is now "changed"
      Then the text of the file has not changed

  Rule: Diagram.TextReadable
    Every text of a drawing contrasts at least 4.5 to 1 with the plain colour behind it. Text that already does so keeps its colour. If Graspmark cannot check a drawing, it shows it as PlantUML drew it.

    Scenario Outline: A text gets a colour that can be read
      Given the theme is "<theme>", and the formatted view holds a diagram with the source "<source>"
      Then the text "<text>" of the drawing has the colour "<colour>"

      Examples:
        | theme | source                                                                                              | text   | colour  |
        | dark  | rectangle "Import" as a #FFD9D9                                                                     | Import | #000000 |
        | light | rectangle "Import" as a #225588                                                                     | Import | #ffffff |
        | dark  | @startgantt\n[Design] lasts 5 days\n[Design] is colored in #FFD9D9\n@endgantt                        | Design | #000000 |
        | light | rectangle "Import" as a #transparent                                                                | Import | #000000 |
        | dark  | rectangle "Import" as a #FFD9D9;text:111111                                                         | Import | #111111 |
        | dark  | rectangle "Import" as a #FFD9D9;text:FFFF00                                                         | Import | #000000 |

    # Nothing in a covered view has a size, so Graspmark could not find the box behind the text. PlantUML draws the text white.
    Scenario Outline: The diagram arrives while another tab covers the view
      Given the theme is "dark", and another tab covers the formatted view so that nothing in it has a size
      When another program writes a diagram with the source "<source>" into the file
      And the user looks at the view again
      Then the text "Import" of the drawing has the colour "<colour>"

      Examples:
        | source                                      | colour  |
        | rectangle "Import" as a #FFD9D9             | #000000 |
        | rectangle "Import" as a #FFD9D9;text:111111 | #111111 |

    Scenario: Another tab covers the view before PlantUML has drawn the diagram
      Given the theme is "dark", and PlantUML is still loading for a diagram that has the text "Import" in a light red box
      When another tab covers the view so that nothing in it has a size, and PlantUML arrives
      And the user looks at the view again
      Then the text "Import" of the drawing has the colour "#000000"

    Scenario: Another tab covers the view only while Graspmark checks the colours
      Given the theme is "dark", and PlantUML is still loading for a diagram that has the text "Import" in a light red box
      When PlantUML arrives, and another tab covers the view until the colours are checked
      Then the text "Import" of the drawing has the colour "#000000"

    Scenario: An error of PlantUML stays an error in a dark theme
      Given the theme is "dark", and the formatted view holds a diagram with the source "@startuml\nAlice -> Bob: Hi\nfoo bar baz\n@enduml"
      Then the view shows the source, and below it the message "Line 3: Syntax Error? (Assumed diagram type: sequence)"

  Rule: Diagram.TypingGoesOn
    The user can read and type while the view draws diagrams. The view draws one after another, and first those in the window. Typed letters do not wait for the last drawing, and a drawing above the window does not move the text in it. If PlantUML does not finish a diagram in 10 seconds, the view stops it, shows an error message, and draws the next one.

    # VS Code never delivers a file for the last one, so the view is still drawing when the test ends.
    Scenario: The user types while the view draws ten diagrams
      Given the workspace holds the file "docs/never.puml", which VS Code never delivers
      When the user opens a document with the line "Above" and ten diagrams, and the last one includes "never.puml"
      And the user types "abc" behind "Above" as soon as the first drawing is there
      Then the text of the file begins with "Aboveabc"
      And the view shows the last diagram as source

    # With the diagram at the start first, the view would wait for its file and not draw the other one.
    Scenario: One diagram is above the window and one is in it
      Given the workspace holds the file "docs/never.puml", which VS Code never delivers
      And the formatted view shows the end of a document with 200 lines
      When another program adds a diagram that includes "never.puml" at the start, and one with the text "second" before the line "line 195"
      Then the view shows a drawing with the text "second"

    Scenario: The view draws diagrams above the window
      Given the workspace holds the file "docs/never.puml", which VS Code never delivers
      And the formatted view shows the end of a document with 200 lines
      When another program adds eight diagrams at the start, and a ninth that includes "never.puml"
      And the view has drawn the first eight
      Then the text in the window has not moved

    # Every change of an included file must be read again, so no drawing with one is kept for later. If the view drew
    # this diagram again, it could not hide it.
    Scenario: A letter outside of the diagrams
      Given the workspace holds the file "docs/style.puml" with the text "participant Ada"
      When the user opens a document with a diagram that includes "style.puml"
      Then the view shows a drawing with the text "Ada"
      And PlantUML is watched from now on
      When the user types "x" behind "Above"
      And the user adds a second diagram
      Then PlantUML has drawn only the second diagram since then

    # The answer that never comes stands for anything that keeps PlantUML from its end.
    Scenario: PlantUML does not finish
      Given the workspace holds the file "docs/never.puml", which VS Code never delivers
      When the user opens a document with a diagram that includes "never.puml", and with a second diagram
      And 10 seconds pass
      Then the first diagram has the message "PlantUML did not finish in 10 seconds."
      And the view shows a drawing with the text "second"

    # VS Code runs PlantUML for all views in one process. As long as one view has it loaded, no other view can stop it.
    # Loading it again takes almost a second, so a view that the user sees keeps it for a while.
    Scenario: The view draws nothing for a while
      Given the formatted view holds a diagram of the kind class with the source "class Order"
      Then the view shows a drawing with the text "Order"
      When 28 more seconds pass
      Then PlantUML is still loaded
      When 3 more seconds pass
      Then PlantUML is no longer loaded
      When another program changes "Order" to "Invoice"
      Then the view shows a drawing with the text "Invoice"

    Scenario: A new drawing begins just before that time is over
      Given the workspace holds the file "docs/never.puml", which VS Code never delivers
      And the formatted view holds a diagram with the source "class Order"
      Then the view shows a drawing with the text "Order"
      When 28 more seconds pass
      And another program adds a diagram that includes "never.puml"
      And 5 more seconds pass
      Then PlantUML is still loaded

    Scenario: Another tab covers the view
      Given the formatted view holds a diagram of the kind class with the source "class Order"
      Then the view shows a drawing with the text "Order"
      When another tab covers the view
      And 2 more seconds pass
      Then PlantUML is no longer loaded

    Scenario: Another tab covers the view for a moment
      Given the formatted view holds a diagram of the kind class with the source "class Order"
      Then the view shows a drawing with the text "Order"
      When another tab covers the view
      And the view is in front again
      And 2 more seconds pass
      Then PlantUML is still loaded

    Scenario: Another tab covers the view while it still draws
      Given the workspace holds the file "docs/never.puml", which VS Code never delivers
      When the user opens a document with three diagrams, and the second one includes "never.puml"
      And another tab covers the view
      And 9 more seconds pass
      Then PlantUML is still loaded
      When 2 more seconds pass
      Then the second diagram has the message "PlantUML did not finish in 10 seconds."
      And the view shows the first and the third drawing
      When 3 more seconds pass
      Then PlantUML is no longer loaded

    # Only VS Code runs PlantUML beside the page. In the browser of the other examples this source stops the page too.
    @slow
    Scenario: The source of the first of two diagrams keeps PlantUML busy for years
      Given a document whose first diagram has functions that call themselves again and again, opened with the installed package
      And a tab behind it with another document that shows diagrams
      When the user types one letter after another behind the first line until the diagram has a message
      Then each letter was there within one second
      And the second diagram was not drawn before the message
      And the message came after 10 seconds and says "PlantUML did not finish in 10 seconds."
      And then the window shows a drawing with the text "second"

  Rule: Diagram.FollowsTextSize
    A diagram grows and shrinks with the text, and is never wider than the window.

    Scenario Outline: A diagram has the size of the text
      Given the formatted view holds a diagram of the kind sequence with the source "Alice -> Bob: hi"
      And the width of the drawing is noted
      When the host tells the text size "<size>" to the diagram view
      Then the drawing is "<factor>" times as wide as noted

      Examples:
        | size | factor |
        | 14   | 1      |
        | 21   | 1.5    |
        | 7    | 0.5    |

    Scenario: A wide diagram stays inside the window
      Given the formatted view holds a diagram that is 2 times as wide as the text
      When the host tells the text size "30" to the diagram view
      Then the drawing is as wide as the text
