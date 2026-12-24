Feature: File

  Rule: File.OpenCloseUnchanged
    Opening a document in the formatted view and closing it without editing leaves the file byte for byte the same.

    # A write-back would damage "html-comment".
    @slow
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

    @slow
    Scenario: A posted text equal to the document changes nothing
      Given the document "alpha" with "LF" line endings
      When the page posts a text equal to it
      Then the document is not marked as changed

    Scenario: Undo directly after opening changes nothing
      Given the formatted view shows "alpha" with final newline
      When undo is pressed
      Then the view still shows "alpha"
      And nothing was posted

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

    # The document holds every kind of block, with no room between some of them.
    Scenario: Letters typed at any place arrive there
      Given the mixed document
      When two letters are typed at each of its places
      Then each time the text and the post hold them at that place, in this order

    @slow
    Scenario: A text posted by the page ends up in the document
      Given the document "alpha" with "LF" line endings
      When the page posts the text "alphax"
      Then the document has the line "alphax"

    # The editor does this when one keystroke also formats, for example the last "*" of "**b**".
    @slow
    Scenario: The last of two texts posted together ends up in the document
      Given the document "alpha" with "LF" line endings
      When the page posts "alphax" and "alphaxy" directly after each other
      Then the document holds the last text "alphaxy"

    @slow
    Scenario: Letters typed without a pause directly after opening are in the file
      Given "alpha" was opened with the installed package
      When "xyz" was typed at once and saved after a second
      Then the saved file holds "alphaxyz"

    @slow
    Scenario: Saving while the last letters are on their way loses nothing
      Given "alpha" was opened with the installed package
      When "xyz" was typed and saved at once
      Then the view of the window shows "alphaxyz"
      And after a second save the file holds "alphaxyz"

    Scenario: A text from before the last edit does not replace the view
      Given the formatted view shows "alpha" with final newline
      And "xy" was typed
      When it receives the text "alpha" of edit 1
      Then the view still shows "alphaxy"

    # Ignoring the old text must not swallow the next change.
    Scenario: Typing goes on after a text from before the last edit
      Given the formatted view shows "alpha" with final newline
      And "xy" was typed
      When it receives the text "alpha" of edit 1
      And "z" is typed in the formatted view
      Then the page posts the text "alphaxyz" with this keystroke

    Scenario: A view that was loaded again goes on from the number of its first text
      Given the formatted view was loaded again and received "alpha" of edit 5
      And "x" was typed
      When it receives the text "alpha" of edit 5
      Then the view still shows "alphax"

    # The page compares this number with its own count, see the two scenarios above.
    @slow
    Scenario Outline: A text sent after a save carries the number of the last edit in it
      Given a document whose changes VS Code answers with "<answers>"
      When the page posts a text for each answer "one after the other"
      And the document is saved
      Then the view receives the text of edit <edit> with this number

      Examples:
        | answers            | edit |
        | accepted           | 1    |
        | accepted, accepted | 2    |
        | accepted, refused  | 1    |

    @slow
    Scenario: A view that is loaded again during a change gets only the new text
      Given the page posted "alphax" as edit 1 and was loaded again at once
      When another document is saved before the edit is in the document
      Then the view receives only the text "alphax" of edit 1

    Scenario: Typing goes on at the cursor after a save
      Given the formatted view shows "alpha" with final newline
      And "x" was typed after "al" and the saved text has arrived
      When "y" is typed in the formatted view
      Then the page posts the text "alxypha" with this keystroke

  # One exception is decided: a command that adds, removes or moves an item of a numbered list
  # also numbers the items after it.
  Rule: File.OnlyEditChanged
    An edit in the formatted view changes only the text the user edited.

    Scenario: No button or key loses text, and one undo takes its change back
      Given the mixed document
      When every button and key is used at every line
      Then no letter or digit is lost
      And every other block of the document stays what it was
      And one undo gives the old text back

    @slow
    Scenario Outline: A letter typed into a list changes only that letter
      Given the list "a, b, c" with "*" signs and "<line endings>" line endings
      When the page posts its text with "x" behind "b" and the document is saved
      Then the file holds the same list with "x" behind "b"
      And VS Code reported a change of only "x"

      Examples:
        | line endings |
        | LF           |
        | CRLF         |

    Scenario: A letter typed into a paragraph of a long document changes one line
      Given the formatted view shows the sample "long-document"
      When "x" is typed behind "measures soil moisture"
      Then exactly 1 line differs from the sample

    Scenario: A letter typed below the front matter leaves it as it is
      Given the formatted view holds the lines "---\ntitle:·Garden·guide\nstatus:·draft\n---\n\na\n\n---\n\nb"
      When "x" is pressed at the end of the text
      Then the editor holds the lines "---\ntitle:·Garden·guide\nstatus:·draft\n---\n\na\n\n---\n\nbx"

    Scenario: A clicked checkbox changes only the letter between its brackets
      Given the formatted view holds the lines "-·[·]·one\n-·[·]·two"
      When the first checkbox is clicked
      Then the editor holds the lines "-·[x]·one\n-·[·]·two"

    Scenario: A letter typed into a cell of a table changes only that cell
      Given the formatted view holds the lines "|·a··|·b·|\n|---|---|\n|·1··|·2·|"
      When the cell "1" is clicked
      And "0" is typed in the formatted view
      Then the editor holds the lines "|·a··|·b·|\n|---|---|\n|·10··|·2·|"

  Rule: File.UndoRestores
    Undo takes back the user's last step and restores the exact text.

    @slow
    Scenario: Undo after quick typing restores the file
      Given "alpha" was opened with the installed package
      When "xyz" was typed at once, undone and saved
      Then the saved file holds "alpha"
      And no error message was shown in the window

    @slow
    Scenario: Undo takes back only the last burst of typing
      Given "alpha" was opened with the installed package
      When "x" and after a pause "yz" were typed, undone and saved
      Then the view of the window shows "alphax"
      And the saved file holds "alphax"
      And no error message was shown in the window

    @slow
    Scenario: Redo brings the undone typing back
      Given "alpha" was opened with the installed package
      When "x" and after a pause "yz" were typed, undone, redone and saved
      Then the view of the window shows "alphaxyz"
      And the saved file holds "alphaxyz"
      And no error message was shown in the window

    Scenario: A list made with the button is undone to the original text
      Given the formatted view holds the lines "a\nb"
      When the button "Bullet list" is clicked
      Then the editor holds the lines "- a\n··b"
      When undo is pressed
      Then the editor holds the lines "a\nb"

    Scenario: Undo after a text from the document takes back only the typing
      Given the formatted view shows "alpha" with final newline
      And "x" was typed
      And the saved text arrives with the added line "added"
      When undo is pressed
      Then the editor holds the lines "alpha\nadded"

  Rule: File.RefusedEditReported
    If an edit cannot be written into the document, the user sees an error message and the text stays in the view.

    @slow
    Scenario Outline: A refused edit is reported once until an edit succeeds
      Given a document whose changes VS Code answers with "<answers>"
      When the page posts a text for each answer "<timing>"
      Then the user sees <messages> error messages
      And no error message names the text or the path of the document

      Examples:
        | answers                    | timing                   | messages |
        | refused                    | one after the other      | 1        |
        | refused, accepted          | while the first one runs | 0        |
        | refused, refused, refused  | one after the other      | 1        |
        | refused, accepted, refused | one after the other      | 2        |

    Scenario: The text of a refused edit stays in the view
      Given the formatted view shows "alpha" with final newline
      And "x" was typed
      When it receives the text "alpha" of edit 0
      Then the view still shows "alphax"

  Rule: File.NewerTextKept
    A formatted view that is opened again never replaces newer text with an older one.

    Scenario: A remembered older text does not come back
      Given the view remembers "old" and the document holds "new"
      Then the view still shows "new"
      And nothing was posted

  Rule: File.NothingWrittenBeforeLoading
    The formatted view does not change the document before the document's text has arrived.

    Scenario: Typing into the still empty view posts nothing
      Given the formatted view has not received a text yet
      When "x" is typed into it
      Then nothing was posted
      And after "alpha" arrives, typing "x" posts "alphax"

  Rule: File.LineBreakKept
    A line break that the user typed and a line wrap in the file stay what they are.

    # In these texts "\n" is a line end and "·" a space: two spaces before a line end are a typed line break.
    Scenario: A line break typed with Shift+Enter is written with two spaces
      Given the formatted view holds the lines "ab"
      When "Shift+Enter" is pressed at the end of the text
      And "c" is typed in the formatted view
      Then the editor holds the lines "ab··\nc"

    Scenario Outline: A letter typed into a block changes none of its line breaks
      Given the formatted view holds the lines "<before>"
      When "x" is pressed at the end of the text
      Then the editor holds the lines "<after>"

      Examples:
        | before          | after            |
        | a\nb··\nc       | a\nb··\ncx       |
        | *·a\n··b··\n··c | *·a\n··b··\n··cx |
        | >·a\n>·b··\n>·c | >·a\n>·b··\n>·cx |

    # Each line break counts as one character. In a code block both kinds are the same.
    Scenario: The lines of a paragraph that became a code block can be moved in and out
      Given the formatted view holds the lines "a\nb··\nc"
      And its first 7 characters are selected
      When "Ctrl+Shift+Alt+C" is pressed
      And "Tab" is pressed
      Then the editor holds the lines "```\n→a\n→b··\n→c\n```"
      When "Shift+Tab" is pressed
      Then the editor holds the lines "```\na\nb··\nc\n```"

  @slow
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
