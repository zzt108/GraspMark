Feature: Send
  # - Question file: Claude writes questions into a Markdown file. The user answers in the same file, in the
  #   formatted view of Graspmark.
  # - Done box: the tick box with which the user says "I have finished". Its line holds a hidden sign, and only
  #   this sign makes it a done box. If a file has several, only the last one counts. "Empty" means not ticked.
  #   To "tick" a box means to put the check mark into it, and this mark is the "tick".
  # - Button "Send": it is at the right end of the toolbar, or floats over the text if the toolbar is hidden.
  # - Bar: the strip below the text. It is there only when it has something to say about the sending. Its button is
  #   "Send", "Undo" (stops the sending) or "Save", or there is none.
  # - To send: Graspmark ticks the done box and saves the file. Claude notices it and reads the answers.
  # - Document: the text as it is open in VS Code. File: what is saved on the disk.
  # - "Another editor" changes the document, for example the plain-text view. "Another program", for example Claude,
  #   changes the file.
  #
  # In the texts "\n" stands for a line end and "SIGN" for the sign of the done box,
  # `<!-- graspmark:send -->`. "The question file" holds "question\n\n- [ ] done SIGN\n".

  Rule: Send.ButtonShown
    A file with a done box has the button "Send" as long as the answers are not sent. The button is at the right end of the toolbar. If the toolbar is hidden, the button floats over the text in the lower right corner, and the last line can be scrolled above it. While the bar below the text is in view, this button is away, because the bar has the button that is needed.

    Scenario: The button is on the toolbar
      Given the question file is open
      Then "Send" is at the right end of the toolbar
      And there is no bar

    Scenario: The button floats while the toolbar is hidden
      Given the question file is open, and the toolbar is hidden
      Then "Send" floats directly left of "Show toolbar"
      And there is no bar

    Scenario Outline: A file without a done box has no "Send"
      Given a file with "<text>" is open
      Then there is no button "Send"
      And there is no bar

      Examples:
        | text                             |
        | - [ ] done                       |
        | question SIGN                    |
        | ```\n- [ ] done SIGN\n```        |
        | - [ ] done\n\nquestion SIGN      |

    Scenario: A file that was sent has no "Send"
      Given a file with "question\n\n- [x] done SIGN\n" is open
      Then there is no button "Send"

    Scenario: The button comes and goes with the done box
      Given a file with "question" is open
      When another editor changes the text to "question\n\n- [ ] done SIGN\n"
      Then the button "Send" is in view, and there is no bar
      When another editor changes the text to "question"
      Then there is no button "Send"

    Scenario: The last line is above the floating button
      Given a question file with 100 lines is open, and the toolbar is "hidden"
      When the cursor moves to the last line
      Then the last line is above the button "Send"

    Scenario: The other buttons of the toolbar stay in their places during the countdown
      Given the question file is open
      When "Send" is pressed and 1 seconds pass
      Then only the bar has a button, and the other buttons of the toolbar are where they were

    Scenario: The toolbar is hidden during the countdown
      Given the question file is open
      When "Send" is pressed and 2 seconds pass
      And the button "Hide toolbar" is clicked
      Then the bar says "Sending in 3" with the button "Undo"
      And only the bar has a button for the sending
      When 3 seconds pass
      Then the bar says "Sent" and shows no button

  Rule: Send.BarShown
    The bar below the text appears only during the sending, or if the user has to do something so that the answers are sent, for example save them. It does not cover the line of the cursor. After a successful sending it says "Sent" for 3 seconds and then disappears, so that it does not take room from the text.

    Scenario: The bar comes with the countdown
      Given the question file is open
      When "Send" is pressed
      Then the bar says "Sending in 5" with the button "Undo"

    Scenario: The bar goes after "Undo"
      Given the question file is open
      When "Send" is pressed and 1 seconds pass
      And "Undo" is pressed
      Then the button "Send" is in view, and there is no bar

    Scenario: "Sent" goes after 3 seconds
      Given the question file was sent
      When 2 seconds pass
      Then the bar says "Sent" and shows no button
      When 1 seconds pass
      Then there is no bar
      And there is no button "Send"

    Scenario: A file that was sent before is opened
      Given a file with "question\n\n- [x] done SIGN\n" is open
      Then there was no bar at any moment

    Scenario: Another program changes a file that was sent, and the box stays ticked
      Given the question file was sent
      And 4 seconds pass
      When another program writes "read\n\n- [x] done SIGN\n"
      Then there was no bar at any moment after the change

    Scenario: The same while the bar says "Sent"
      Given the question file was sent
      When another program writes "read\n\n- [x] done SIGN\n"
      Then the bar said nothing but "Sent" after the change
      When 3 seconds pass
      Then there is no bar

    Scenario: Another editor changes a file that was sent, and does not save
      Given the question file was sent
      And 4 seconds pass
      When another editor changes the text to "read\n\n- [x] done SIGN\n"
      And 0.6 seconds pass
      Then the bar says "Ticked, but not saved. Save to send your answers." with the button "Save"

    Scenario: Two views, and one of them sends
      Given the question file is open in two views
      When "Send" is pressed in the first and 5 seconds pass there
      Then the bar says "Sent" and shows no button
      And the second view has no bar and no button "Send"

    Scenario: Two views, one of them sends, and the save takes long
      Given the question file is open in two views
      And VS Code does not react yet
      When "Send" is pressed in the first and 5 seconds pass there
      And VS Code ticks the box and starts to save
      And 1 seconds pass in the second view
      Then the second view says "Ticked, but not saved. Save to send your answers." with the button "Save"
      When VS Code reacts again
      Then the bar says "Sent" and shows no button
      And the second view has no bar, and its bar did not say "Sent"

    Scenario: Another editor ticks the box, changes the text again and saves
      Given the question file is open
      When another editor changes the text to "question\n\n- [x] done SIGN\n"
      And another editor changes the text to "new question\n\n- [x] done SIGN\n"
      And 1 seconds pass
      Then the bar says "Ticked, but not saved. Save to send your answers." with the button "Save"
      When another editor saves the file
      Then there is no button "Send" and no bar
      And the bar did not say "Sent"

    Scenario: Two views, and "Send" is pressed in both
      Given the question file is open in two views
      When "Send" is pressed in both and 5 seconds pass in the first
      Then the bar says "Sent" and shows no button
      And the second view has no bar and no button "Send"

    Scenario Outline: The line of the cursor stays in view when the bar comes
      Given a question file with 100 lines is open, and the toolbar is "<toolbar>"
      And the cursor is in the lowest line in view
      When "Send" is pressed
      Then the line of the cursor is still in view, above the bar

      Examples:
        | toolbar |
        | shown   |
        | hidden  |

    Scenario: The done box stays in view when the bar comes
      Given a question file with 100 lines is open, and the toolbar is "shown"
      And the cursor is in the first line and the view shows the end of the text
      When "Send" is pressed
      Then the done box is still in view, above the bar

    Scenario: The text does not move for a cursor that was not in view
      Given a question file with 100 lines is open, and the toolbar is "shown"
      And the cursor is in the first line and the view shows the middle of the text
      When "Send" is pressed
      Then the bar says "Sending in 5" with the button "Undo"
      And the text has not moved

    Scenario: A screen reader hears each state once
      Given the question file is open
      When "Send" is pressed and 1 seconds pass
      And 1 seconds pass
      And 3 seconds pass
      Then the bar says "Sent" and shows no button
      When 4 seconds pass
      Then there is no bar
      And a screen reader has heard "Sending in 5", "Sending" and "Sent", each once

    Scenario Outline: The text gets the focus when the pressed button goes away
      Given the question file is open
      When the buttons "<buttons>" of the sending are pressed with the Enter key
      And the keyboard types "y"
      Then the text has the "y"

      Examples:
        | buttons           |
        | Send              |
        | Send and Undo     |
        | the box and Save  |

  Rule: Send.SignHidden
    The sign of the done box is shown only while the cursor is in it.

    Scenario: The sign shows only at the cursor
      Given the question file is open
      When the cursor is in the first line
      Then the view does not show the sign
      When the cursor is in the sign
      Then the view shows the sign

  Rule: Send.CountdownFirst
    A click on "Send" changes nothing in the file for 5 seconds, so that the user can still stop it. The button "Undo", the Escape key or a change of the text stops the countdown, but moving the cursor or opening another file does not. In the first half second a click on "Undo" does nothing, because a double click on "Send" may have hit it. The Escape key works from the start.

    Scenario: Nothing happens before the end of the countdown
      Given the question file is open
      When "Send" is pressed and 4 seconds pass
      Then the bar says "Sending in 1" with the button "Undo"
      And the file is as before

    Scenario Outline: The countdown is stopped
      Given the question file is open
      When "Send" is pressed and 2 seconds pass
      And the user stops it with "<what>"
      And 6 seconds pass
      Then the button "Send" is in view, and there is no bar
      And the done box is empty in the file

      Examples:
        | what     |
        | Undo     |
        | Escape   |
        | a letter |

    Scenario: "Undo" does nothing in the first half second
      Given the question file is open
      When "Send" is pressed and "Undo" is clicked 0.3 seconds later
      Then the countdown goes on

    Scenario: "Undo" stops the countdown after the first half second
      Given the question file is open
      When "Send" is pressed and "Undo" is clicked 1 seconds later
      Then the button "Send" is in view, and there is no bar

    Scenario: The Escape key stops the countdown from the start
      Given the question file is open
      When "Send" is pressed and the Escape key 0.3 seconds later
      Then the button "Send" is in view, and there is no bar

    Scenario: The countdown goes on while the cursor moves
      Given the question file is open
      When "Send" is pressed and 2 seconds pass
      And the cursor moves
      And 3 seconds pass
      Then the bar says "Sent" and shows no button

    Scenario: A double click on "Send" is one click
      Given the question file is open
      When "Send" is clicked twice at once and 5 seconds pass
      Then the bar says "Sent" and shows no button

    Scenario: A double click on "Undo" is one click
      Given the question file is open
      When "Send" is pressed and 2 seconds pass
      And "Undo" is clicked twice at once and 6 seconds pass
      Then the button "Send" is in view, and there is no bar
      And the done box is empty in the file

    @slow
    Scenario: The countdown goes on while another file is shown
      Given a question file in VS Code, opened with one click
      When "Send" is pressed and another file is opened
      Then the file on the disk has the ticked box

  Rule: Send.TicksAndSaves
    After the 5 seconds of the countdown, Graspmark ticks the done box and saves the file with all answers. Graspmark changes nothing else in it. If the user types after the 5 seconds but before the box is ticked, nothing is sent, so that Claude does not get an unfinished answer.

    Scenario: The answers and the tick are saved
      Given the question file is open
      When "yes" is typed at the start
      And "Send" is pressed and 5 seconds pass
      Then the file holds "yesquestion\n\n- [x] done SIGN\n"
      And the bar says "Sent" and shows no button

    Scenario: Of two done boxes the last one counts
      Given a file with "- [ ] one SIGN\n- [ ] two SIGN" is open
      When "Send" is pressed and 5 seconds pass
      Then the file holds "- [ ] one SIGN\n- [x] two SIGN"

    Scenario: A letter typed after a click on "Send", but before the box is ticked, stops the sending
      Given the question file is open
      And VS Code does not react yet
      When "a" is typed at the start
      And "Send" is pressed and 5 seconds pass
      And "b" is typed
      And VS Code reacts again
      Then the button "Send" is in view, and there is no bar
      And the done box is empty in the file

    @slow
    Scenario: Sending in VS Code changes only the answer and the box
      Given a question file in VS Code with "CRLF" line endings
      When an answer is typed and "Send" is pressed
      Then the file on the disk differs only by the answer and the tick
      And the bar in VS Code said "Sent"

  Rule: Send.StateTrue
    The bar says "Sent" only when the file on the disk holds the ticked done box and everything that the user sees in the text. So "Sent" means that Claude can read all answers.

    Scenario: A box ticked by hand still has to be saved
      Given the question file is open
      When the done box is clicked
      Then the bar says "Ticked, but not saved. Save to send your answers." with the button "Save"
      When "Save" is pressed
      Then the bar says "Sent" and shows no button
      And the file holds "question\n\n- [x] done SIGN\n"

    Scenario: The bar waits for the end of the save
      Given the question file is open
      When VS Code stops reacting
      And "Send" is pressed and 5 seconds pass
      Then the bar says "Sending" and shows no button
      When VS Code reacts again
      Then the bar says "Sent" and shows no button

    Scenario: "Save" also saves a tick that VS Code refused at first
      Given the question file is open
      When VS Code refuses every change
      And the done box is clicked
      And VS Code accepts changes again
      And "Save" is pressed
      Then the file holds "question\n\n- [x] done SIGN\n"
      And the bar says "Sent" and shows no button

    Scenario: VS Code refuses the tick
      Given the question file is open
      When VS Code refuses every change
      And "Send" is pressed and 5 seconds pass
      Then the bar says "Could not be sent." with the button "Send"

    Scenario: A letter typed while the box is saved
      Given the question file is open
      When the done box is clicked
      And VS Code stops reacting
      And "Save" is pressed
      And another editor adds "x" while the save runs
      And VS Code reacts again
      Then the bar says "Ticked, but not saved. Save to send your answers." with the button "Save"
      When "Save" is pressed
      Then the bar says "Sent" and shows no button

    @slow
    Scenario: VS Code calls a file saved that is not
      Given a question file in VS Code
      When a letter is typed while its ticked box is saved
      Then VS Code shows no unsaved changes, but Graspmark says "not saved"

    Scenario: Text behind the sign
      Given the question file is open
      When "remark" is typed behind the sign
      Then the button "Send" is in view, and there is no bar

  Rule: Send.UnsavedExplained
    If the done box is ticked but the answers are not saved, the bar says so and what the user can do. If another program has written newer text into the file, "Save" would fail, so the bar says how to see the new text, and has no button.

    Scenario: The done box is ticked by hand
      Given the question file is open
      When the done box is clicked
      And 0.5 seconds pass
      Then the bar says "Ticked, but not saved. Save to send your answers." with the button "Save"

    Scenario: VS Code refuses the save, and the file has no newer text
      Given the question file is open
      When VS Code refuses every save
      And "Send" is pressed and 5 seconds pass
      Then the bar says "VS Code could not save the file. Its message says why." with the button "Save"
      When "Save" is pressed, and VS Code refuses again
      Then the bar has not changed at any moment
      When VS Code accepts saves again
      And "Save" is pressed
      Then the bar says "Sent" and shows no button

    Scenario: The done box is emptied after a refused save
      Given the question file is open
      When VS Code refuses every save
      And "Send" is pressed and 5 seconds pass
      Then the bar says "VS Code could not save the file. Its message says why." with the button "Save"
      When the done box is clicked
      Then the button "Send" is in view, and there is no bar
      When 1 seconds pass
      And the done box is clicked
      And 0.6 seconds pass
      Then the bar says "Ticked, but not saved. Save to send your answers." with the button "Save"

    Scenario: The document was unsaved before the view was opened, and VS Code refuses the save
      Given a question file with an unsaved answer is open, and another program has written the file
      When "Send" is pressed and 5 seconds pass
      Then the bar says "VS Code could not save the file. Its message says why." with the button "Save"

    Scenario: The save was refused, and VS Code loads a file with a ticked done box
      Given a question file with an unsaved answer is open, and another program has written the file
      When "Send" is pressed and 5 seconds pass
      Then the bar says "VS Code could not save the file. Its message says why." with the button "Save"
      When another program writes "new\n\n- [x] done SIGN\n"
      And VS Code loads the file again
      Then the document holds "new\n\n- [x] done SIGN\n"
      And there is no button "Send" and no bar
      And the bar did not say "Sent"

    Scenario Outline: The bar stays while the file has newer text
      Given the bar says that the file has newer text
      When the user does this: "<what>"
      And 1 seconds pass
      Then the bar has not changed at any moment
      And there is no button "Send"
      And the document holds "<document>"

      Examples:
        | what                                | document                              |
        | types a letter                      | xyesquestion\n\n- [x] done SIGN\n    |
        | clicks the done box                 | yesquestion\n\n- [ ] done SIGN\n     |
        | clicks the done box, types a letter | xyesquestion\n\n- [ ] done SIGN\n    |

    Scenario: The first press on "Save" finds the newer text
      Given the question file is open
      When the done box is clicked
      And 1 seconds pass
      And another program writes "new\n\n- [ ] done SIGN\n"
      And "Save" is pressed
      Then the bar says that the file has newer text, and shows no button

    Scenario: Two views of a file with newer text
      Given the question file is open in two views
      When "yes" is typed at the start
      And another program writes "new\n\n- [ ] done SIGN\n"
      And "Send" is pressed and 5 seconds pass
      Then both views say that the file has newer text, without a button

    Scenario: The newer text of the file is loaded
      Given the bar says that the file has newer text
      When "x" is typed at the start
      And another program writes "new\n\n- [ ] done SIGN\n"
      And VS Code loads the file again
      Then the document holds "new\n\n- [ ] done SIGN\n"
      And the button "Send" is in view, and there is no bar

    Scenario: The newer text is loaded, and its done box is ticked
      Given the bar says that the file has newer text
      When "x" is typed at the start
      And another program writes "new\n\n- [x] done SIGN\n"
      And VS Code loads the file again
      Then the document holds "new\n\n- [x] done SIGN\n"
      And there is no button "Send" and no bar
      And the bar did not say "Sent"

    @slow
    Scenario: "File: Revert File" shows the newer text of the file
      Given a question file in VS Code
      When an answer is typed, "Send" is pressed and another program writes the file
      And the command "File: Revert File" is run after the countdown
      Then the formatted view shows the text of the other program
      And VS Code shows no unsaved changes
      And the formatted view has the button "Send"
      And the formatted view has no bar

  Rule: Send.UnreadNotSent
    If new questions arrive from another program or another editor while the user is sending, nothing is sent, so that the user can read the new questions first. The countdown stops, and the bar says "The file has changed. Not sent.". One case is different: if the user has unsaved answers and another program writes the file, the countdown goes on because VS Code does not tell Graspmark about the new file. At its end nothing is sent: the new questions stay in the file, the answers stay in the editor, and the bar says that the file has newer text. The bar says so even if the newer text is as long as the old one, or if the time of the last change of the file is older. A click on "Undo" or "Save" at the moment of the change sends nothing either.

    Scenario: New questions during the countdown
      Given the question file is open
      When "Send" is pressed and 2 seconds pass
      And another program writes "new\n\n- [ ] done SIGN\n"
      Then the bar says "The file has changed. Not sent." with the button "Send"
      When 6 seconds pass
      Then the file holds "new\n\n- [ ] done SIGN\n"

    Scenario Outline: New questions just before a click on the old button
      Given the question file is open
      When "<before>"
      And another editor changes the text to "new\n\n- [ ] done SIGN\n" and the button is clicked at once
      And 6 seconds pass
      Then the done box is empty in the file
      When "Send" is pressed and 1 seconds pass
      Then the bar says "Sending in 4" with the button "Undo"

      Examples:
        | before              |
        | the countdown runs  |
        | the box is ticked   |

    Scenario: New questions while the sending is on its way
      Given the question file is open
      And VS Code does not react yet
      When "a" is typed at the start
      And "Send" is pressed and 5 seconds pass
      And another editor changes the text to "new\n\n- [ ] done SIGN\n"
      And VS Code reacts again
      Then the bar says "The file has changed. Not sent." with the button "Send"
      And the done box is empty in the document

    @slow
    Scenario: New questions during the countdown over unsaved answers
      Given a question file in VS Code
      When an answer is typed, "Send" is pressed and another program writes the file
      Then the file on the disk is the one of the other program
      And the answer is still in the editor, not saved
      And the bar in VS Code has no button and says 'Not sent: the file has newer text from another program. Copy your answers, then run "File: Revert File" to see it. A later version will merge the two.'

    # VS Code would save here, and overwrite the file without a message.
    @slow
    Scenario Outline: Newer text that VS Code does not notice
      Given a question file with an unsaved answer in VS Code
      When another program writes newer text with the "<how>" and "Send" is pressed
      Then the file on the disk still has the newer text
      And the unsaved answer is still in the editor
      And the bar in VS Code says that the file has newer text

      Examples:
        | how         |
        | same length |
        | older time  |

    Scenario: "Send" over newer text that VS Code does not notice
      Given the question file is open
      When "a" is typed at the start
      And another program writes "new\n\n- [ ] done SIGN\n" and VS Code does not notice it
      And "Send" is pressed and 6 seconds pass
      Then the file holds "new\n\n- [ ] done SIGN\n"
      And the document still starts with "aquestion"
      And the bar says that the file has newer text, without a button

    # "Save" is there only while the box is ticked and the text is not saved.
    Scenario: "Save" over newer text that VS Code does not notice
      Given a question file with a ticked box and unsaved changes is open
      When another program writes "new\n\n- [ ] done SIGN\n" and VS Code does not notice it
      And "Save" is pressed and 1 seconds pass
      Then the file holds "new\n\n- [ ] done SIGN\n"
      And the bar says that the file has newer text, without a button

    Scenario: Sending twice when VS Code changes the text while it saves
      Given the question file is open
      And VS Code trims the spaces at the ends of lines when it saves
      When another editor changes the text to "a··\n\n- [ ] done SIGN\n"
      And "Send" is pressed and 6 seconds pass
      Then the file holds "a\n\n- [x] done SIGN\n"
      When "b" is typed at the start
      And "Send" is pressed and 7 seconds pass
      Then the file holds "ba\n\n- [x] done SIGN\n"
      And the bar never said that the file has newer text

  Rule: Send.ChangeAfterSending
    If the user changes the text in the formatted view after sending, Graspmark empties the done box, so that Claude does not read a half-changed answer. The box stays empty, also after Ctrl+Z, until the user sends again or ticks it.

    Scenario: A letter after sending empties the box
      Given the question file was sent
      When "x" is typed at the start
      Then the bar says "Changed after sending" with the button "Send"
      And the document holds "xquestion\n\n- [ ] done SIGN\n"
      And VS Code got the letter and the empty box as one change

    Scenario: Ctrl+Z takes back the letter, but the box stays empty
      Given the question file was sent
      When "x" is typed at the start
      And Ctrl+Z is pressed
      Then the document holds "question\n\n- [ ] done SIGN\n"

    Scenario: Ctrl+Z twice leaves the done box empty
      Given the question file is open
      When the done box is clicked
      And "Save" is pressed
      And "x" is typed at the start
      And Ctrl+Z is pressed twice
      Then the document holds "question\n\n- [ ] done SIGN\n"

    Scenario: A letter while the save runs
      Given the question file is open
      When VS Code stops reacting
      And "Send" is pressed and 5 seconds pass
      And VS Code ticks the box and starts to save
      And "x" is typed at the start
      And VS Code reacts again
      Then the bar says "Changed after sending" with the button "Send"
      And the document holds "xquestion\n\n- [ ] done SIGN\n"

    Scenario: A letter just after "Save"
      Given the question file is open
      When the done box is clicked
      And VS Code stops reacting
      And "Save" is pressed
      And "x" is typed at the start
      And VS Code reacts again
      Then the bar says "Changed after sending" with the button "Send"
      And the document holds "xquestion\n\n- [ ] done SIGN\n"

    Scenario: A box ticked by hand after a letter while the save ran
      Given the question file is open
      When VS Code stops reacting
      And "Send" is pressed and 5 seconds pass
      And VS Code ticks the box and starts to save
      And "x" is typed at the start
      And VS Code reacts again
      And the done box is clicked
      And "y" is typed at the start
      Then the bar says "Ticked, but not saved. Save to send your answers." with the button "Save"
      And the document holds "yxquestion\n\n- [x] done SIGN\n"

    Scenario: Two quick letters in the line of the done box
      Given the question file was sent
      When "ab" is typed in the line of the done box
      Then the document holds "question\n\n- [ ] abdone SIGN\n"

    Scenario: Sending again
      Given the question file was sent
      When "x" is typed at the start
      And "Send" is pressed and 5 seconds pass
      Then the file holds "xquestion\n\n- [x] done SIGN\n"
      And the bar says "Sent" and shows no button

    Scenario: The next questions after a change
      Given the question file was sent
      When "x" is typed at the start
      And another editor changes the text to "new\n\n- [ ] done SIGN\n"
      Then the button "Send" is in view, and there is no bar

    Scenario: A change by another program keeps the box
      Given the question file was sent
      When another program writes "read\n\n- [x] done SIGN\n"
      Then the bar says "Sent" and shows no button

    Scenario: The user ticks the box by hand and types a letter before saving, and the box stays ticked
      Given the question file is open
      When the done box is clicked
      And "x" is typed at the start
      Then the document holds "xquestion\n\n- [x] done SIGN\n"

    @slow
    Scenario: Sending again in VS Code
      Given a question file in VS Code with "CRLF" line endings
      When it was sent, another answer is typed and "Send" is pressed again
      Then the file on the disk has both answers and the ticked box
