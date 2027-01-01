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

    # Two limits: the letter in the done box is not a step, see `Send.ChangeAfterSending`. After a conflict in the same line (`File.ConflictShowsBoth`)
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
    If VS Code refuses to write an edit into the document, the text stays in the formatted view, and the user sees an error message that says what to do. So the user can still save the text, for example by copying it. The message names neither the text nor the path of the document. The message does not come again until an edit has succeeded. It does not come at all if the user has typed more in the meantime and VS Code accepts that edit, because each edit holds the whole text of the view.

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
    If a change from outside gets into the document while the user types in the formatted view, the document keeps both: what came from outside and what the user typed. The view joins the two texts line by line, and the user can go on typing. What happens if both changed the same line is in `File.ConflictShowsBoth`.

    # This is about the document, not about the file. While the document has unsaved edits, VS Code does not take a
    # change of the file into it. `File.UnsavedJoined` is about that case.
    # Accepted limit: if the user closes the view in the few milliseconds in which it joins the texts, the last letters
    # are lost.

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

    # The user types, and before this text is in the document, a change from outside arrives. The host then does not
    # write the text of the user, because the change from outside is missing in it. The view joins both and posts again.
    # The cursor is at "^", "\n" is a line end and "·" a space.
    Scenario Outline: Text typed just before a change from outside arrives is joined with it
      Given the formatted view holds the lines "<before>"
      When the cursor is placed at "<at>"
      And "<keys>" is typed in the formatted view
      And the text "<outside>" arrives from outside before this edit is in the document
      Then the view holds this text and posted it last: "<joined>"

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
      And the text "one\na\nb" arrives from outside before this edit is in the document
      And the text "one\na\nb\ntwo" arrives from outside before this edit is in the document
      Then the view holds this text and posted it last: "one\nax\nb\ntwo"

    # The document changed outside and then changed back, so its text is the old one again. The host still did not write
    # the first post, because the view had not yet known of the change when it sent this post.
    Scenario: Typing is posted again after an outside change that was taken back
      Given the formatted view holds the lines "a\nb"
      When the cursor is placed at "a^"
      And "x" is typed in the formatted view
      And the text "a\nb" arrives from outside before this edit is in the document
      Then the view holds this text and posted it last: "ax\nb"

    Scenario: Typing goes on after an edit was written and an outside change came
      Given the formatted view holds the lines "a\nb"
      When the cursor is placed at "a^"
      And "x" is typed in the formatted view
      And the host reports that this edit is in the document
      And the text "ax\nnew\nb" arrives from outside after that
      And "y" is typed in the formatted view
      Then the view holds this text and posted it last: "axy\nnew\nb"

  Rule: File.ConflictShowsBoth
    If the user changes a line, and a change from outside to the same line arrives before the text of the user is in the document, the document keeps both lines: first the line from outside, and below it the line of the user. So no text gets lost, and the user can delete the line that is not needed. There is no conflict, and only one line stays, in three cases. If both lines are the same, it stays once. If one side deleted the line and the other changed it, the changed line stays. If one side changed only the spaces at the end of the line, the line of the other side stays.

    # Undo directly after such a conflict takes the lines of the user out again and leaves those from outside.

    Scenario Outline: The user and a change from outside change the same line
      Given the formatted view holds the lines "<before>"
      When the cursor is placed at "<at>"
      And "<keys>" is typed in the formatted view
      And the text "<outside>" arrives from outside before this edit is in the document
      Then the view holds this text and posted it last: "<joined>"

      Examples:
        | before     | at   | keys | outside    | joined           |
        | cat        | cat^ | s    | cow        | cow\ncats        |
        | a\ncat\nb  | cat^ | s    | a\nb       | a\ncats\nb       |
        | cat        | cat^ | s    | cats       | cats             |
        | a··        | a··^ | b    | a          | a··b             |
        | a\nb       | a^   | x    | c\nd       | c\nax\nd         |

    Scenario: The user and a change from outside each replace another digit of the same number
      Given the formatted view holds the lines "10"
      And its first 1 characters are selected
      When "2" is typed in the formatted view
      And the text "12" arrives from outside before this edit is in the document
      Then the view holds this text and posted it last: "12\n20"

    Scenario: A line that the user deleted stays if a change from outside rewrote it
      Given the formatted view holds the lines "cat\nb"
      And its first 4 characters are selected
      When "Delete" is pressed
      And the text "cow\nb" arrives from outside before this edit is in the document
      Then the view holds this text and posted it last: "cow\nb"

    Scenario: A line without line end is not changed by a line added below it
      Given the formatted view shows "beta" without final newline
      And "x" was typed
      When the text "beta\nnew" arrives from outside before this edit is in the document
      Then the view holds this text and posted it last: "betax\nnew"

    Scenario: Typing goes on in the user's line
      Given the formatted view holds the lines "cat"
      When the cursor is placed at "cat^"
      And "s" is typed in the formatted view
      And the text "cow" arrives from outside before this edit is in the document
      And "!" is typed in the formatted view
      Then the view holds this text and posted it last: "cow\ncats!"

    Scenario Outline: Undo leaves only the outside version, also when it is pressed again
      Given the formatted view holds the lines "cat"
      When the cursor is placed at "cat^"
      And "s" is typed in the formatted view
      And the text "cow" arrives from outside before this edit is in the document
      And undo is pressed <times> times
      Then the view holds this text and posted it last: "cow"

      Examples:
        | times |
        | 1     |
        | 2     |

    Scenario Outline: Undo after a conflict does not put a replaced letter into the outside version
      Given the formatted view holds the lines "10"
      And its first 1 characters are selected
      When "2" is typed in the formatted view
      And the text "12" arrives from outside before this edit is in the document
      And undo is pressed <times> times
      Then the view holds this text and posted it last: "12"

      Examples:
        | times |
        | 1     |
        | 2     |

    Scenario Outline: Undo after a conflict does not put a deleted letter into the line below
      Given the formatted view holds the lines "cat\nend"
      When the cursor is placed at "cat^"
      And "Backspace" is pressed
      And the text "cow\nend" arrives from outside before this edit is in the document
      And undo is pressed <times> times
      Then the view holds this text and posted it last: "cow\nend"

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
      And the text "cow\nk\nfox" arrives from outside before this edit is in the document
      Then the view holds this text and posted it last: "cow\ncats\nk\nfox\ndog!"
      When undo is pressed
      Then the view holds this text and posted it last: "cow\nk\nfox"

    Scenario: The first undo after a conflict takes out only what was typed since
      Given the formatted view holds the lines "cat"
      When the cursor is placed at "cat^"
      And "s" is typed in the formatted view
      And the text "cow" arrives from outside before this edit is in the document
      And "!" is typed in the formatted view
      And "Ctrl+Z" is pressed
      Then the view holds this text and posted it last: "cow\ncats"

  Rule: File.UnsavedJoined
    If another program writes the file while the user has unsaved changes, its text appears in the formatted view by itself, and the user's changes stay. If both have changed the same line, the line of the other program stands first and the user's line below it. The file stays unsaved until the user or automatic saving saves it.

    @slow
    Scenario: The new text appears in real VS Code
      Given "one\ntwo\nthree" was opened with the installed package, and "x" was typed behind "one"
      When another program changed the file to "one\ntwo\nnew three"
      Then the view of the window shows "onex\ntwo\nnew three" with the mark for unsaved changes
      And the file still has the text of the other program

    # In these examples the last line of the file has a line end, which the texts leave out.
    Scenario Outline: The new text appears next to the unsaved change
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "<line>" in the view
      And another program writes "<written>"
      Then the view shows "<joined>", not saved
      And the file still holds "<written>"

      Examples:
        | line | written             | joined                     |
        | one  | one\ntwo\nnew three | onex\ntwo\nnew three       |
        | two  | one\nTWO!\nthree    | one\nTWO!\ntwox\nthree     |

    Scenario: The other program writes twice
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "one" in the view
      And another program writes "one\ntwo\nfirst"
      And 1 second later another program writes "one\ntwo\nsecond time"
      Then the view shows "onex\ntwo\nsecond time", not saved

    Scenario: The user types while the text arrives
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "abcdefghij" is typed slowly behind "one" while another program writes "zero\none\ntwo\nnew three"
      Then the view shows "zero\noneabcdefghij\ntwo\nnew three", not saved
      When "!" is typed without moving the cursor
      Then the view shows "zero\noneabcdefghij!\ntwo\nnew three", not saved

    Scenario: Two views of the file
      Given the file "one\ntwo\nthree" is open in two formatted views
      When "x" is typed behind "one" in the view
      And another program writes "one\ntwo\nnew three"
      Then both views show "onex\ntwo\nnew three"

    # A join with the empty file would take all lines for deleted, and the line of the user would lose its place.
    Scenario: The other program empties the file before it writes
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "two" in the view
      And another program empties the file and writes "one\ntwo\nnew three" 0.2 seconds later
      Then the view shows "one\ntwox\nnew three", not saved

    Scenario Outline: Ctrl+Z takes back only what the user has typed
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "two" in the view
      And another program writes "<written>"
      Then the view shows "<joined>", not saved
      When "Ctrl+Z" is pressed in the view
      Then the view shows "<undone>"

      Examples:
        | written             | joined                 | undone                |
        | one\ntwo\nnew three | one\ntwox\nnew three   | one\ntwo\nnew three   |
        | one\nTWO!\nthree    | one\nTWO!\ntwox\nthree | one\nTWO!\ntwo\nthree |

    # VS Code does not load the file any more once the document has unsaved changes.
    Scenario: The user types before VS Code has loaded the new text
      Given the file "one\ntwo\nthree" is open in the formatted view
      And VS Code takes half a second to load a file
      When another program writes "one\ntwo\nnew three"
      And "x" is typed behind "one" in the view
      Then the view shows "onex\ntwo\nnew three", not saved

  Rule: File.SaveKeepsNewerText
    If another program has written into a file that is open in the formatted view, Ctrl+S, automatic saving and "Save" in the question at closing a tab keep that text: Graspmark first puts it into the document, so the saved file holds the text of both. "File: Save without Formatting" and closing the window are not protected.

    # Without Graspmark VS Code refuses the save if the newer text has another length and a newer time. Otherwise it
    # overwrites the text without a message.
    @slow
    Scenario Outline: The text of both is saved in real VS Code
      Given "one\ntwo\nthree" was opened with the installed package, and "x" was typed behind "one"
      When another program changed the file to "<written>" with "<how>"
      And the file was saved with '<save>'
      Then the saved file holds "<saved>"
      And no message was shown in the window

      Examples:
        | written             | how            | save                      | saved                |
        | one\ntwo\nnew three | another length | Ctrl+S later              | onex\ntwo\nnew three |
        | one\ntwo\nTHREE     | same length    | Ctrl+S at once            | onex\ntwo\nTHREE     |
        | one\ntwo\nnew three | older time     | Ctrl+S at once            | onex\ntwo\nnew three |
        | one\ntwo\nnew three | another length | automatic saving          | onex\ntwo\nnew three |
        | one\ntwo\nTHREE     | same length    | "Save" at closing the tab | onex\ntwo\nTHREE     |

    # Before a save Graspmark sets an old time, which nobody would take back after VS Code is closed.
    @slow
    Scenario: VS Code is closed right after a refused save
      Given "one\ntwo\nthree" was opened with the installed package, and "x" was typed behind "one"
      When another program wrote "one\ntwo\nnew three" and held the file, so that VS Code refused a save
      And VS Code was closed at once
      Then the file holds the text of the other program with its real time

    Scenario: The user types while VS Code waits for Graspmark
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "one" in the view
      And another program writes "one\ntwo\nTHREE" with the same length
      And Ctrl+S is pressed, and "y" is typed behind "two" before VS Code saves
      Then the file holds "onex\ntwoy\nTHREE"

    # VS Code drops an edit of an extension if the text changes at the same moment, but it saves anyway.
    Scenario: The user types while Graspmark writes the joined text
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "one" in the view
      And another program writes "one\ntwo\nTHREE" with the same length just before Ctrl+S
      And the text changes to "onex\ntwoy\nthree" in the plain-text editor before Graspmark has written the joined text
      Then the file holds "onex\ntwoy\nTHREE"

    Scenario: The other program writes again before Graspmark has looked at the file a second time
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "one" in the view
      And another program writes "one\ntwo\nTHREE" with the same length just before Ctrl+S
      And it writes "one\nTWO\nthree" with the same length before Graspmark has written the joined text
      Then the file holds "onex\nTWO\nthree"

    # VS Code notices this text by itself, because it is longer.
    Scenario: A program writes after Graspmark has looked at the file a second time
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "one" in the view
      And another program writes "one\ntwo\nTHREE" with the same length just before Ctrl+S
      And another program writes "one\ntwo\nTHREE\nfour" when VS Code begins to write
      Then VS Code refuses the save
      And the view shows "onex\ntwo\nTHREE\nfour", not saved
      And the file still holds "one\ntwo\nTHREE\nfour"

    # Before a save Graspmark sets an old time, so that VS Code accepts the newer text.
    Scenario: VS Code refuses the save for another reason
      Given the file "one\ntwo\nthree" is open in the formatted view
      When "x" is typed behind "one" in the view
      And another program writes "one\ntwo\nnew three"
      And Ctrl+S is pressed, but VS Code cannot save
      Then the file still holds "one\ntwo\nnew three"
      And the file has its real time again 5 seconds later

    Scenario: A formatter changes the text at the save, and nobody else writes
      Given the file "one\ntwo\nthree" is open in the formatted view
      And VS Code removes spaces at the ends of the lines when it saves
      When "x··" is typed behind "one" in the view
      And Ctrl+S is pressed
      Then the file holds "onex\ntwo\nthree"
      And the view shows "onex\ntwo\nthree", saved

  Rule: File.MergeOffered
    If the file had unsaved changes before the formatted view was opened, Graspmark does not know what the other program has changed. If the file then gets other text, or VS Code does not finish a save within 2 seconds, the bar offers the button "Merge" in every Markdown file. "Merge" keeps all lines of both texts, so a changed line can stand there twice and a deleted line can come back. If the file has got other text and is saved before the click, Graspmark merges by itself. If the text of the file cannot be read, there is no button, and the bar tells how to see it.

    @slow
    Scenario: "Merge" in real VS Code
      Given the line "user" was added to "one\ntwo\nthree" before the formatted view was opened in the window
      When another program changed the file to "zero\none\ntwo\nthree" with "another length"
      Then the bar of the window said 'The file has other text than this view. "Merge" keeps the lines of both.' with "Merge"
      When the file was saved with '"Merge" and Ctrl+S'
      Then the saved file holds "zero\none\ntwo\nthree\nuser"
      And the view of the window shows the saved text, without a bar
      And no message was shown in the window

    # The user has changed the document before the formatted view is opened.
    Scenario: Both have added a line
      Given the document "one\ntwo\nuser" of the file "one\ntwo" is open in the formatted view
      When another program writes "zero\none\ntwo"
      Then the bar offers "Merge"
      When "Merge" is pressed in the bar
      Then the view shows "zero\none\ntwo\nuser", not saved
      And the view has no bar

    # Where the two texts differ, the lines of the other program stand first.
    Scenario: A changed line stands there twice after "Merge"
      Given the document "- [x] A" of the file "- [ ] A" is open in the formatted view
      When another program writes "- [ ] A\n- [ ] B"
      Then the bar offers "Merge"
      When "Merge" is pressed in the bar
      Then the view shows "- [ ] A\n- [ ] B\n- [x] A", not saved

    Scenario: The done box is there once after "Merge", and empty
      Given the document "yes\n\n- [x] done SIGN" of the file "question\n\n- [ ] done SIGN" is open in the formatted view
      When another program writes "question\nnew\n\n- [ ] done SIGN"
      Then the bar offers "Merge"
      When "Merge" is pressed in the bar
      Then the view shows "question\nnew\nyes\n\n- [ ] done SIGN", not saved

    # Nobody can tell this text from a change by the user, so the bar comes only after the refused save.
    Scenario: The other program has written before the view was opened
      Given the document "one\ntwo\nuser" of the file "one\ntwo" is open in the formatted view after another program wrote "zero\none\ntwo"
      Then the view has no bar
      When Ctrl+S is pressed
      Then the bar offers "Merge"
      And the file still holds "zero\none\ntwo"

    Scenario Outline: The user saves without a click on "Merge"
      Given the document "one\ntwo\nuser" of the file "one\ntwo" is open in the formatted view
      When another program writes "<written>" just before Ctrl+S
      Then the file holds "<saved>"
      And the view has no bar

      Examples:
        | written        | saved                 |
        | zero\none\ntwo | zero\none\ntwo\nuser |
        | ONE\ntwo       | ONE\none\ntwo\nuser  |

    Scenario: Nobody else writes
      Given the document "one\ntwo\nuser" of the file "one\ntwo" is open in the formatted view
      When "x" is typed behind "one" in the view
      And 1 second passes
      Then the view has no bar
      When Ctrl+S is pressed
      Then the file holds "onex\ntwo\nuser"
      And the view has no bar

    Scenario Outline: The newer text cannot be read in the encoding of the document
      Given the document "<document>" of the file "one\ntwo" is open in the formatted view
      When "x" is typed behind "one" in the view
      And another program writes "one\n??" in an encoding that the document cannot read
      Then the bar says that the newer text cannot be read, without a button
      And the document has nothing of it

      Examples:
        | document       |
        | one\ntwo       |
        | one\ntwo\nuser |

    @slow
    Scenario: The user follows the bar and reverts the file in real VS Code
      Given "one\ntwo\nthree" was opened with the installed package, and "x" was typed behind "one"
      When another program wrote a text that UTF-8 cannot read
      Then the bar of the window said that the newer text cannot be read, without a button
      When "File: Revert File" was chosen in the command palette
      Then the view of the window shows the text of the file, without unsaved changes and without a bar

  Rule: File.NothingWrittenBeforeLoading
    Until the text of the document has arrived in the formatted view, the user cannot type there, and the view sends nothing to the document. So a view that is still empty never replaces the text of the document.

    Scenario: Typing into the still empty view posts nothing
      Given the formatted view has not received a text yet
      When "x" is typed into it
      Then nothing was posted
      And after "alpha" arrives, typing "x" posts "alphax"

  Rule: File.LineBreakKept
    Inside a paragraph, a line of the file can end in two ways, and an edit in the formatted view keeps each of them as it is. A line break means that the finished text begins a new line there too. Shift+Enter writes one, as two spaces before the line end. A line wrap only keeps the lines of the file short, and the finished text goes on in the same line.

    # So "b··\n" is a line break and "a\n" is a line wrap. "→" is a tab.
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
    If all lines of a file end in the same way, with LF or with CRLF, they still do so after an edit in the formatted view and a save, and new lines get the same ending. So Git does not show the whole file as changed after an edit of one line.

    # The view itself works only with LF. The host puts the line endings of the document back.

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
