Feature: File
  # - Document: the text as it is open in VS Code. File: what is saved on the disk.
  # - View: the formatted view, in which the user types. It is a web page inside VS Code, so it is also called
  #   "the page". The part of Graspmark that writes into the document is "the host".
  # - To post: after every change of the user the view sends its whole text to the host. The posts of a view are
  #   numbered: "edit 1", "edit 2". "Edit 0" means that none is in the document yet. The host tells the view the number
  #   of the last edit that is in the document. It sends a text only when the view opens and after a change from
  #   outside, and this number with it.
  # - From outside: a change that this view did not make. It comes from another program, another editor or a second
  #   view of the same document.
  # - Editor: the part of the view that holds the Markdown text. "The view shows" and "the editor holds" mean the same
  #   text, seen in two ways: formatted, or as Markdown with all its signs.
  # - Mixed document: a text of the tests that holds every kind of block, for example a list, a table and code.
  # - Sample: a Markdown file of the tests. "LF" and "CRLF" are the two ways to end a line.
  # - "Opened with the installed package" means that the test uses a real window of VS Code.
  #
  # In the texts "\n" stands for a line end, "·" for a space and "^" for the cursor.

  Rule: File.OpenCloseUnchanged
    If the user opens a document in the formatted view and closes it without an edit, every byte of the file stays the same, and VS Code does not mark the document as changed. So looking at a file never changes it.

    # "html-comment" holds a comment that the view does not show as formatted text. An editor that writes the text back
    # without need can easily lose it.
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
    Every edit that the user makes in the formatted view gets into the document, also if the user types quickly. If the user saves so quickly that the last letters are not in the document yet, these letters stay in the view, and the next save writes them into the file. What happens if VS Code refuses an edit is in `File.RefusedEditReported`.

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
      When it receives the text "alphax" of edit 1
      Then the view still shows "alphaxy"

    # Ignoring the old text must not swallow the next change.
    Scenario: Typing goes on after a text from before the last edit
      Given the formatted view shows "alpha" with final newline
      And "xy" was typed
      When it receives the text "alphax" of edit 1
      And "z" is typed in the formatted view
      Then the page posts the text "alphaxyz" with this keystroke

    Scenario: A view that was loaded again goes on from the number of its first text
      Given the formatted view was loaded again and received "alpha" of edit 5
      And "x" was typed
      When it receives the text "alpha" of edit 5
      Then the view still shows "alphax"

    # The page compares this number with its own count, see the two scenarios above.
    @slow
    Scenario Outline: A change from outside carries the number of the last edit in it
      Given a document whose changes VS Code answers with "<answers>"
      When the page posts a text for each answer "one after the other"
      And the line "outside" is added outside
      Then the view receives the text of edit <edit> with this line and this number

      Examples:
        | answers            | edit |
        | accepted           | 1    |
        | accepted, accepted | 2    |
        | accepted, refused  | 1    |

    @slow
    Scenario: A view that is loaded again during a change gets only the new text
      Given the page posted "alphax" as edit 1 and was loaded again at once
      When the line "new" is added outside before the page has its text
      Then the view receives only the text "alphax\nnew" of edit 1

    Scenario: Typing goes on at the cursor after a save
      Given the formatted view shows "alpha" with final newline
      And "x" was typed after "al" and the saved text has arrived
      When "y" is typed in the formatted view
      Then the page posts the text "alxypha" with this keystroke

  Rule: File.OnlyEditChanged
    An edit in the formatted view changes only what the user edits. Typing changes only the text at the cursor or the selected text. A button or a key for formatting changes only the text of the paragraph, list or other block on which the user uses it. We decided on one exception: a command that adds, removes or moves an item of a numbered list also corrects the numbers of the items after it.

    # Known bugs, see "Toolbar and Enter in the formatted view" in `.doc/plans-issues.md`: a few buttons can change how
    # the lines next to the block are shown, but not the text of these lines.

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
    Undo (Ctrl+Z) takes back the last step of the user in the formatted view and gives back exactly what this step had changed. Letters that were typed one after the other without a pause are one step. A change from outside is not a step of the user, so it stays. Redo brings the step back.

    # Two limits: the tick of the done box is not a step. After a conflict in the same line (`File.ConflictShowsBoth`)
    # the steps from before it can no longer be undone.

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
    If VS Code refuses to write an edit into the document, the text stays in the formatted view, and the user sees an error message that says what to do. So the user can still save the text, for example by copying it. The message does not come again until an edit has succeeded. It does not come at all if the user has typed more in the meantime and VS Code accepts that edit, because each edit holds the whole text of the view.

    # "out of date": the document has a change from outside that the view does not know yet. This is no error: the view
    # takes the change in and posts its text again.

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
        | out of date                | one after the other      | 0        |

    Scenario: The text of a refused edit stays in the view
      Given the formatted view shows "alpha" with final newline
      And "x" was typed
      When it receives the text "alpha" of edit 0
      Then the view still shows "alphax"

  Rule: File.NewerTextKept
    A formatted view that opens shows the text that the document has now, not an older one that it knew before. So opening a view again never replaces newer text with older text.

    Scenario: A remembered older text does not come back
      Given the view remembers "old" and the document holds "new"
      Then the view still shows "new"
      And nothing was posted

    # The first text already holds this change.
    Scenario: A change from outside does not reach a view before its first text
      Given the formatted view has not received a text yet
      When the text "newer" arrives as a change from outside
      Then the view is still empty
      When it receives the first text "newest"
      Then the view still shows "newest"
      And nothing was posted

  Rule: File.OutsideChangeKept
    Typing in the formatted view never takes an outside change out of the document.

    @slow
    Scenario Outline: A letter typed after another program wrote the file keeps its line
      Given the document "first" with "<line endings>" line endings, open in the formatted view
      When another program adds the line "added outside" to the file
      And "x" is typed at the start of the text and saved
      Then the file holds the lines "xfirst\nadded outside" with "<line endings>" line endings

      Examples:
        | line endings |
        | LF           |
        | CRLF         |

    @slow
    Scenario: A letter typed in the window after another program wrote the file
      Given "alpha" was opened with the installed package
      When another program added the line "added outside", and "x" was typed and saved
      Then the saved file holds "alphax\nadded outside"

    @slow
    Scenario: Letters typed in two views side by side are both kept
      Given "alpha" was opened with the installed package
      When "L" was typed in the first of two views, then "R" in the second, and saved
      Then the first view shows "alphaLR" and the file holds it

    @slow
    Scenario: A text made without knowing the outside change is not written
      Given a document with the line "first" to which the line "added outside" was added
      When a page that does not know this line posts "firstx"
      Then the document still holds the lines "first\nadded outside"
      And no error message is shown

    @slow
    Scenario: A document opened again after its views were closed still shows outside changes
      Given a document with the line "first", whose 2 views were closed and which was opened again
      When the line "added outside" is added to it from outside
      Then the new view receives the lines "first\nadded outside"

    # The host does not write what crosses an outside change; the page joins both and posts again.
    # The cursor is at "^", "\n" is a line end and "·" a space.
    Scenario Outline: Typing that crosses an outside change is kept together with it
      Given the formatted view holds the lines "<before>"
      When the cursor is placed at "<at>"
      And "<keys>" is typed in the formatted view
      And the lines "<outside>" arrive from outside before that is written
      Then the view and its last post hold the lines "<joined>"

      Examples:
        | before | at | keys | outside        | joined            |
        | a\nb   | a^ | x    | a\nb\nnew      | ax\nb\nnew        |
        | a\nb   | b^ | x    | new\na\nb      | new\na\nbx        |
        | a\nb   | a^ | xyz  | a\nc           | axyz\nc           |
        | a\nb   | a^ | x    | a\nnew\nb      | ax\nnew\nb        |

    Scenario: Two outside changes before the typing is written are both kept
      Given the formatted view holds the lines "a\nb"
      When the cursor is placed at "a^"
      And "x" is typed in the formatted view
      And the lines "one\na\nb" arrive from outside before that is written
      And the lines "one\na\nb\ntwo" arrive from outside before that is written
      Then the view and its last post hold the lines "one\nax\nb\ntwo"

    # The host has refused the first post as out of date, although the text is the old one again.
    Scenario: Typing is posted again after an outside change that was taken back
      Given the formatted view holds the lines "a\nb"
      When the cursor is placed at "a^"
      And "x" is typed in the formatted view
      And the lines "a\nb" arrive from outside before that is written
      Then the view and its last post hold the lines "ax\nb"

    Scenario: Typing goes on after an edit was written and an outside change came
      Given the formatted view holds the lines "a\nb"
      When the cursor is placed at "a^"
      And "x" is typed in the formatted view
      And the host reports that it is written
      And the lines "ax\nnew\nb" arrive from outside after that
      And "y" is typed in the formatted view
      Then the view and its last post hold the lines "axy\nnew\nb"

  Rule: File.ConflictShowsBoth
    If the user and an outside change change the text of the same line at the same moment, the document holds both texts, the outside one first. A deleted line and spaces at the end of a line are not a text of their own.

    Scenario Outline: A line changed on both sides
      Given the formatted view holds the lines "<before>"
      When the cursor is placed at "<at>"
      And "<keys>" is typed in the formatted view
      And the lines "<outside>" arrive from outside before that is written
      Then the view and its last post hold the lines "<joined>"

      Examples:
        | before     | at   | keys | outside    | joined           |
        | cat        | cat^ | s    | cow        | cow\ncats        |
        | a\ncat\nb  | cat^ | s    | a\nb       | a\ncats\nb       |
        | cat        | cat^ | s    | cats       | cats             |
        | a··        | a··^ | b    | a          | a··b             |
        | a\nb       | a^   | x    | c\nd       | c\nax\nd         |

    Scenario: A number replaced on both sides
      Given the formatted view holds the lines "10"
      And its first 1 characters are selected
      When "2" is typed in the formatted view
      And the lines "12" arrive from outside before that is written
      Then the view and its last post hold the lines "12\n20"

    Scenario: A line that the user deleted and the outside change rewrote
      Given the formatted view holds the lines "cat\nb"
      And its first 4 characters are selected
      When "Delete" is pressed
      And the lines "cow\nb" arrive from outside before that is written
      Then the view and its last post hold the lines "cow\nb"

    Scenario: A line without line end is not changed by a line added below it
      Given the formatted view shows "beta" without final newline
      And "x" was typed
      When the lines "beta\nnew" arrive from outside before that is written
      Then the view and its last post hold the lines "betax\nnew"

    Scenario: Typing goes on in the user's line
      Given the formatted view holds the lines "cat"
      When the cursor is placed at "cat^"
      And "s" is typed in the formatted view
      And the lines "cow" arrive from outside before that is written
      And "!" is typed in the formatted view
      Then the view and its last post hold the lines "cow\ncats!"

    Scenario Outline: Undo leaves only the outside version, also when it is pressed again
      Given the formatted view holds the lines "cat"
      When the cursor is placed at "cat^"
      And "s" is typed in the formatted view
      And the lines "cow" arrive from outside before that is written
      And undo is pressed <times> times
      Then the view and its last post hold the lines "cow"

      Examples:
        | times |
        | 1     |
        | 2     |

    Scenario Outline: Undo after a conflict does not put a replaced letter into the outside version
      Given the formatted view holds the lines "10"
      And its first 1 characters are selected
      When "2" is typed in the formatted view
      And the lines "12" arrive from outside before that is written
      And undo is pressed <times> times
      Then the view and its last post hold the lines "12"

      Examples:
        | times |
        | 1     |
        | 2     |

    Scenario Outline: Undo after a conflict does not put a deleted letter into the line below
      Given the formatted view holds the lines "cat\nend"
      When the cursor is placed at "cat^"
      And "Backspace" is pressed
      And the lines "cow\nend" arrive from outside before that is written
      And undo is pressed <times> times
      Then the view and its last post hold the lines "cow\nend"

      Examples:
        | times |
        | 1     |
        | 2     |

    Scenario: One undo takes out the user's lines of two conflicts
      Given the formatted view holds the lines "cat\nk\ndog"
      When the cursor is placed at "cat^"
      And "s" is typed in the formatted view
      When the cursor is placed at "dog^"
      And "!" is typed in the formatted view
      And the lines "cow\nk\nfox" arrive from outside before that is written
      Then the view and its last post hold the lines "cow\ncats\nk\nfox\ndog!"
      When undo is pressed
      Then the view and its last post hold the lines "cow\nk\nfox"

    Scenario: The first undo after a conflict takes out only what was typed since
      Given the formatted view holds the lines "cat"
      When the cursor is placed at "cat^"
      And "s" is typed in the formatted view
      And the lines "cow" arrive from outside before that is written
      And "!" is typed in the formatted view
      And "Ctrl+Z" is pressed
      Then the view and its last post hold the lines "cow\ncats"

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
