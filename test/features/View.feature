Feature: View

  @slow
  Rule: View.Opens
    A Markdown file can be opened in the formatted view in a real VS Code.

    Scenario: The formatted view opens and its page reports ready
      Given the sample "plain" with "LF" line endings
      When it is opened in the formatted view
      Then the tab of the formatted view is open
      And the page has reported ready

    Scenario: The installed package shows the document and writes an edit into the file
      Given a document with the line "alpha", opened with the installed package
      When "x" is typed at its end and saved
      Then the formatted view showed the text "alpha"
      And the toolbar had its styles
      And the file holds the line "alphax"

  @slow
  Rule: View.SwitchCommands
    The switch opens the other view of the same document.

    Scenario Outline: Switching the view of a document
      Given the active view of a document is "<from>"
      When the user switches with "<with>"
      Then the active view of the same document is "<to>"

      Examples:
        | from           | with         | to             |
        | plain text     | button       | formatted view |
        | formatted view | button       | plain text     |
        | plain text     | Ctrl+Shift+E | formatted view |
        | formatted view | Ctrl+Shift+E | plain text     |

  @slow
  Rule: View.PlainTextByDefault
    A Markdown file opens in the plain-text editor unless the user chooses the formatted view.

    Scenario: A file opened from the Explorer
      When "a.md" is opened from the Explorer
      Then it opens in the view "plain text"

  @defect
  Rule: View.OutsideChangeShown
    A change made to the document outside the formatted view appears in the formatted view.

    @slow
    Scenario: A line added outside reaches the page
      Given a document with the line "first", open in the formatted view
      When the line "added outside" is added to the document without saving
      Then the page receives the new text within one second

    # Quoted texts are paragraphs, separated by commas. The cursor is at the end before the change.
    Scenario Outline: The page shows a changed text
      Given the formatted view shows the paragraphs "<before>"
      When it receives the changed paragraphs "<after>"
      Then it shows the paragraphs "<after>"

      Examples:
        | before          | after           |
        | one, two        | one, new, two   |
        | one, two, three | one             |

  Rule: View.ShortcutsWork
    Each keyboard shortcut of the formatted view does what it is for.

    # Texts are Markdown; how many spaces separate the words does not count. The cursor is at the end of the last line.
    Scenario Outline: A shortcut changes the block at the cursor
      Given the formatted view holds the Markdown "<before>"
      When the shortcut "<key>" is pressed
      Then the editor holds the Markdown "<after>"

      Examples:
        | key              | before           | after            |
        | Ctrl+1           | ab               | # ab             |
        | Ctrl+2           | ab               | ## ab            |
        | Ctrl+3           | ab               | ### ab           |
        | Ctrl+4           | ab               | #### ab          |
        | Ctrl+5           | ab               | ##### ab         |
        | Ctrl+6           | ab               | ###### ab        |
        | Ctrl+Shift+1     | # ab             | ab               |
        | Ctrl+Shift+Alt+C | ab               | ```\nab\n```     |
        | Ctrl+Shift+Alt+B | ab               | > ab             |
        | Ctrl+Shift+B     | ab               | * ab             |
        | Ctrl+Shift+N     | ab               | 1. ab            |
        | Tab              | * one\n* two     | * one\n    * two |
        | Shift+Tab        | * one\n    * two | * one\n* two     |

    Scenario Outline: A shortcut formats the selected text
      Given the formatted view holds the Markdown "ab"
      And the text "ab" is selected
      When the shortcut "<key>" is pressed
      Then the editor holds the Markdown "<after>"

      Examples:
        | key          | after  |
        | Ctrl+B       | **ab** |
        | Ctrl+Q       | **ab** |
        | Ctrl+I       | *ab*   |
        | Ctrl+Shift+C | `ab`   |

    Scenario: The shortcut for plain paste asks the host to paste
      Given the formatted view holds the Markdown "ab"
      When the shortcut "Ctrl+Shift+V" is pressed
      Then the editor holds the Markdown "ab"
      And the page has asked the host for a "plainPaste"

  Rule: View.LogoVisible
    CKEditor's logo, which its free licence key asks for, is visible while the user writes and does not cover the end of the document.

    Scenario: The logo is visible while the cursor is in the text
      Given the formatted view holds the Markdown "ab"
      When the cursor is placed in the text
      Then the logo is visible

    Scenario Outline: The logo does not cover the last line of a long document
      Given the formatted view holds 100 paragraphs
      When the user goes to the end of the document by "<way>"
      Then the logo is visible
      And the logo is below the last line

      Examples:
        | way       |
        | scrolling |
        | typing    |
        | Enter     |
