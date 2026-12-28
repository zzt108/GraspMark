Feature: Diagram
  # - PlantUML: a language that describes diagrams as text.
  # - Source: this text in the code block. Drawing: the picture that is made from it.
  # - View, "formatted view": the part of Graspmark that shows a Markdown file nearly as the finished text looks.
  #
  # In the texts "\n" stands for a line end and "~~~" for three backticks, which begin and end a code block.

  Rule: Diagram.Drawn
    The formatted view shows a code block with the language `plantuml` or `puml` as a drawing, so that the user sees the diagram and not its source. The drawing has the colours of the light or dark theme of VS Code, and changes with it. Drawing changes nothing in the file.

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
