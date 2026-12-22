Feature: File

  Rule: File.OpenCloseUnchanged
    Opening a document in the formatted view and closing it without editing leaves the file byte for byte the same.

    # A write-back would damage "html-comment".
    Scenario Outline: Opening and closing leaves the file alone
      Given the sample "<sample>" with "<line endings>" line endings
      When it is opened in the formatted view and closed without editing
      Then the document was not marked as changed
      And the file has the same bytes as before

      Examples:
        | sample       | line endings |
        | plain        | LF           |
        | plain        | CRLF         |
        | html-comment | LF           |

  @defect
  Rule: File.EditReachesFile
    Every edit made in the formatted view reaches the document.

    Scenario Outline: A keystroke in the formatted view is posted at once
      Given the formatted view shows "alpha" <with or without> final newline
      And after <saves> saves the view has received the same text again
      When "x" is typed in the formatted view
      Then the page posts the text "alphax" with this keystroke

      Examples:
        | with or without | saves |
        | with            | 0     |
        | with            | 1     |
        | without         | 1     |

    Scenario: A text posted by the page ends up in the document
      Given the document "alpha" with "LF" line endings
      When the page posts the text "alphax"
      Then the document has the line "alphax"

    # The editor does this when one keystroke also formats, for example the last "*" of "**b**".
    Scenario: The last of two texts posted together ends up in the document
      Given the document "alpha" with "LF" line endings
      When the page posts "alphax" and "alphaxy" directly after each other
      Then the document holds the last text "alphaxy"

    Scenario: Typing goes on at the cursor after a save
      Given the formatted view shows "alpha" with final newline
      And "x" was typed after "al" and the saved text has arrived
      When "y" is typed in the formatted view
      Then the page posts the text "alxypha" with this keystroke

  Rule: File.LineEndingsKept
    An edit in the formatted view keeps the line endings of the document.

    # Quoted document texts are paragraphs, separated by commas.
    Scenario Outline: An added line gets the line endings of the document
      Given the document "first, second" with "<line endings>" line endings
      When the page posts its text with the added line "added line" and the document is saved
      Then the file holds "first, second, added line" with "<line endings>" line endings
      And the page received only "LF" line endings

      Examples:
        | line endings |
        | LF           |
        | CRLF         |
