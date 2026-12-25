Feature: Privacy

  Rule: Privacy.NoDocumentTextInLogs
    Neither the text nor the path of a document appears in a log.

    # The page and VS Code have separate logs; both are searched.
    @slow
    Scenario Outline: Working in the formatted view logs no document text
      Given a document with the text "secret-4711"
      When the user does "<action>" in the formatted view
      Then a harmless log line was captured on both sides
      And no log line contains the text "secret-4711"

      Examples:
        | action |
        | open   |
        | edit   |
        | save   |
        | scroll |

    # The error that each part gets holds the text, as a real one could.
    Scenario Outline: A part of the view that fails logs no document text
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

  Rule: Privacy.NoNetworkRequests
    Opening a document sends no request to the network.

    Scenario Outline: Opening a document asks for nothing outside the page
      Given a document that holds "<content>"
      When it is shown in the formatted view
      Then no request left the page
      And the view posted no change

      Examples:
        | content                                          |
        | plain text                                       |
        | ![web](https://example.com/picture.png)          |
        | ![web](https://main.vscode-cdn.net/picture.png)  |
        | ![in the text](data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==) |

  Rule: Privacy.WebImagesAfterClick
    Images from the web load only after a click. One click loads all of the document, until the view is closed.

    Scenario: One click loads every image
      Given a document that holds "![a](https://example.com/a.png)\n\n![b](https://example.org/b.png)"
      When it is shown in the formatted view
      Then no request left the page
      And boxes name the servers "example.com, example.org"
      When the first box is clicked
      Then the page asked for "https://example.com/a.png, https://example.org/b.png"
      And the view posted no change
      And no request named the page it came from

    Scenario: An image that could not be loaded is asked for again after another click
      Given a document that holds "![a](https://example.com/a.png)"
      When it is shown in the formatted view
      And the first box is clicked
      Then the page asked for "https://example.com/a.png"
      And a box says "Could not be loaded. Click to try again"
      When the first box is clicked
      Then the page asked for "https://example.com/a.png, https://example.com/a.png"

    Scenario: The box names the server that it asks after another program changed the address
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
