Feature: Privacy

  @defect
  Rule: Privacy.NoDocumentTextInLogs
    The text of a document never appears in a log.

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
