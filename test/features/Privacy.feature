Feature: Privacy

  @slow
  Rule: Privacy.NoDocumentTextInLogs
    Neither the text nor the path of a document appears in a log.

    # The page and VS Code have separate logs; both are searched.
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
