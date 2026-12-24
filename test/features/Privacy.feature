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
