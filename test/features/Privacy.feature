Feature: Privacy
  # - Log: a text in which a program notes what it does and which errors it had. The formatted view and VS Code have
  #   a log each. A user may send a log to somebody who looks for a mistake.
  # - Box: stands in the place of an image from the web that is not loaded. It names the server of the image. An image whose
  #   address begins with `http:` gets no box, because Graspmark never loads it. Only `https:` counts.
  # - "No request left the page": the formatted view asked no server for anything.
  # - In a table of examples, `¦` stands for the sign `|`, and `~~~` for three backticks.

  Rule: Privacy.NoDocumentTextInLogs
    Graspmark writes neither the text nor the path of a document into a log, also not if something fails. Only an error of the bridge between Claude and Graspmark can name a path, so that its cause can be found. So the user can pass a log on without showing what they wrote.

    # The page and VS Code have separate logs; both are searched. The harmless log line is written by the test. It
    # proves that the test really reads the log.
    @slow
    Scenario Outline: Working in the formatted view writes no document text into a log
      Given a document with the text "secret-4711"
      When the user does "<action>" in the formatted view
      Then a harmless log line was found in both logs
      And no log line contains the text "secret-4711"

      Examples:
        | action |
        | open   |
        | edit   |
        | save   |
        | scroll |

    # The text stands in every script, and also in the name of a document. VS Code itself writes the path of the script file
    # of cmd into a log. That line does not count.
    @slow
    Scenario: Running a script writes neither its text nor the path of its file into a log
      Given scripts with the text "secret-4711" that have run in VS Code
      Then a harmless line was found in the console of the window and in the log files of VS Code
      And no line in them contains the text "secret-4711"
      And no line in them contains the path of a script file

    # The error that each part gets holds the text, as a real one could.
    Scenario Outline: A part of the view that fails writes no document text into a log
      Given a document with "secret-4711" in every kind of block
      When the view shows it while <part> fails
      Then the page logged "Graspmark: <line>"
      And no log line contains the text "secret-4711"

      Examples:
        | part                    | line                             |
        | drawing a table element | a table could not be drawn       |
        | drawing the table rows  | a table could not be drawn       |
        | drawing a list item     | part of the text could not be drawn |
        | drawing the whole text  | the text could not be drawn      |
        | posting a typed change  | the editor failed                |
        | reading the code of a block | the colours of the code blocks failed |
        | loading a grammar       | the grammar json could not be loaded |

    # The bridge is the small program through which Claude opens a page. The error that each part of the window gets holds
    # the text and the path of the document, as a real one could. The bridge can pass the answer of the window on, so
    # the answer counts as a log line here.
    Scenario Outline: A request of the bridge that fails writes nothing of the document into a log
      Given a document "secret-4711.md" with the text "secret-4711"
      When the bridge sends the request "<request>" for it, and <failure>
      Then the window answers "<answer>"
      And a harmless line was found in the log
      And no log line contains the text "secret-4711"
      And no log line contains the key of the window

      Examples:
        | request  | failure                     | answer  |
        | open     | the page does not come      | failed  |
        | unsaved  | the window makes a mistake  | failed  |
        | finished | the sound cannot be played  | asked   |
        | signal   | the sound cannot be played  | asked   |
        | open     | the request is not whole    | request |
        | open     | the request has a wrong key | key     |
        | open     | the document is deleted     | missing |

    # Claude Code keeps what the bridge prints as an error, and the answer of a tool that has failed. So both count as log
    # lines here. An error is given in full, so it can name the path, but never the text.
    Scenario Outline: If the bridge itself fails, it writes nothing of the document into a log
      Given a question file with the text "secret-4711" that Claude has written
      When Claude calls the tool "<tool>" of the bridge for it, and <failure>
      Then the bridge says "<line>"
      And a harmless line of the bridge was found in the log
      And no log line contains the text "secret-4711"

      Examples:
        | tool      | failure                        | line                                                   |
        | hand_over | the system refuses the writing | The bridge has failed: EPERM: operation not permitted  |
        | take      | the system refuses the writing | The bridge has failed: EPERM: operation not permitted  |
        | take      | the program makes a mistake    | The bridge has stopped, because it has made a mistake: |

    # The Work Dashboard shows where each work of Claude stands. For it, Graspmark reads the question files and the files with
    # tasks. The error that the system gives holds the text, as a real one could.
    Scenario Outline: The Work Dashboard cannot read something, and writes nothing of it into a log
      Given a question file and a file with tasks, both with the text "secret-4711"
      When Graspmark looks at them for the Work Dashboard, and the system refuses to read <what>
      Then the Work Dashboard says "<line>"
      And a harmless line was found in the log
      And no log line contains the text "secret-4711"

      Examples:
        | what        | line                                     |
        | these files | The file with the tasks cannot be read.  |
        | the folders | nothing                                  |

    # PlantUML and the browser log names of their own accord, for example of a library that is missing.
    Scenario Outline: A diagram with a mistake writes nothing of the document into a log
      Given a document with a diagram that has <mistake>, with the source "<source>"
      When the view shows an error message for the diagram
      Then a harmless log line of the browser was found
      And no log line contains the text "secret-4711"

      Examples:
        | mistake                       | source                                              |
        | a line that means nothing     | @startuml\nsecret-4711 is no plantuml\n@enduml      |
        | a file that does not exist    | @startuml\n!include secret-4711.puml\n@enduml       |
        | a library that does not exist | @startuml\n!include <secret-4711/x>\n@enduml        |
        | a theme that does not exist   | @startuml\n!theme secret-4711\nA -> B: Hi\n@enduml |

  Rule: Privacy.NoNetworkRequests
    Graspmark sends nothing to the network when the user opens a document, also if the document holds images from the web. So no server learns that the document was opened.

    Scenario Outline: Opening a document asks for nothing outside the page
      Given a document that holds "<content>"
      When it is shown in the formatted view
      Then no request left the page
      And the view did not change the document

      Examples:
        | content                                          |
        | plain text                                       |
        | ![web](https://example.com/picture.png)          |
        | ![web](https://main.vscode-cdn.net/picture.png)  |
        | ![in the text](data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==) |
        | ~~~plantuml\nAlice -> Bob: Hi\n~~~              |

  Rule: Privacy.WebImagesAfterClick
    Graspmark loads images from the web only after the user has clicked on the box of one of them, because the server of an image can see who loads it. One click loads the images of all boxes in the document, and also every image from the web that is added later, by the user or by another program, until the user closes the view.

    Scenario: One click loads every image
      Given a document that holds "![a](https://example.com/a.png)\n\n![b](https://example.org/b.png)"
      When it is shown in the formatted view
      Then no request left the page
      And boxes name the servers "example.com, example.org"
      When the first box is clicked
      Then the page asked for "https://example.com/a.png, https://example.org/b.png"
      And the view did not change the document
      And no request named the page it came from

    Scenario: An image that could not be loaded is asked for again after another click
      Given a document that holds "![a](https://example.com/a.png)"
      When it is shown in the formatted view
      And the first box is clicked
      Then the page asked for "https://example.com/a.png"
      And a box says "Could not be loaded. Click to try again"
      When the first box is clicked
      Then the page asked for "https://example.com/a.png, https://example.com/a.png"

    Scenario: If another program changes the address, the box names the new server
      Given a document that holds "![a](https://example.com/a.png)"
      When it is shown in the formatted view
      Then boxes name the servers "example.com"
      When another program changes the document to "![a](https://other.org/a.png)"
      Then the box names "other.org" now
      When the first box is clicked
      Then the page asked for "https://other.org/a.png"

    Scenario: A changed image file does not ask the web again
      Given a document that holds "![a](https://example.com/a.png)"
      When it is shown in the formatted view
      And the first box is clicked
      Then the page asked for "https://example.com/a.png"
      When the image files change
      Then the page asked for nothing more than "https://example.com/a.png"

    Scenario: An address is read as Markdown means it
      Given a document that holds "![a](https://example.com/a.png?x=1&amp;y=2&#38;z=\&amp;)"
      When it is shown in the formatted view
      And the first box is clicked
      Then the page asked for "https://example.com/a.png?x=1&y=2&z=&amp;"

    @slow
    Scenario: VS Code shows a box for an image from the web
      Given a document with an image from "example.com", opened with the installed package
      Then the window shows a box that names "example.com"

    Scenario: An image typed after the click loads
      Given a document that holds "![a](https://example.com/a.png)\n\nend"
      When it is shown in the formatted view
      And the first box is clicked
      And "\n![b](https://example.org/b.png)\n" is typed at its end
      Then the page asked for "https://example.com/a.png, https://example.org/b.png"

    Scenario: An image typed without a click does not load
      Given a document that holds "end"
      When it is shown in the formatted view
      And "\n![b](https://example.org/b.png)\n" is typed at its end
      Then boxes name the servers "example.org"
      And no request left the page

    Scenario: A document that is opened again asks again
      Given a document that holds "![a](https://example.com/a.png)"
      When it is shown in the formatted view
      And the first box is clicked
      And it is closed and shown again
      Then boxes name the servers "example.com"
      And no request left the page

    # The last row is an image from the computer. Only its description looks like an address.
    Scenario Outline: An image from the web is not loaded wherever it stands
      Given a document that holds "<content>"
      When it is shown in the formatted view
      Then no request left the page

      Examples:
        | content                                                          |
        | [![a](https://example.com/a.png)](https://example.com)           |
        | - ![a](https://example.com/a.png)                                |
        | > ![a](https://example.com/a.png)                                |
        | ¦a¦b¦\n¦-¦-¦\n¦![a](https://example.com/a.png)¦c¦                |
        | ![a][ref]\n\n[ref]: https://example.com/a.png                    |
        | <img src='https://example.com/a.png'>                            |
        | a <img src='https://example.com/a.png'> b                        |
        | ![a](//example.com/a.png)                                        |
        | ![a](/\\example.com/a.png)                                       |
        | ![a](HTTPS://example.com/a.png)                                  |
        | ![a](http://example.com/a.png)                                   |
        | ![https://example.com/b.png](/images/40x20.png)                  |
