Feature: Send
  # - Question file: Claude writes questions into a Markdown file. The user answers in the same file, in the
  #   formatted view of Graspmark.
  # - Done box: the tick box with which the user says "I have finished". Its line holds a hidden sign, and only
  #   this sign makes it a done box. If a file has several, only the last one counts. "Empty" means not ticked.
  #   To "tick" a box means to put the check mark into it, and this mark is the "tick".
  # - Button "Send": it is at the right end of the toolbar, or floats over the text if the toolbar is hidden.
  # - Bar: the strip below the text. It is there only when it has something to say about the sending, or about newer
  #   text of the file. Its button is "Send", "Undo" (stops the sending), "Save" or "Merge", or there is none. "Merge"
  #   is explained in `File.MergeOffered`.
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
    The bar below the text appears only during the sending, if the user has to do something so that the answers are sent, for example save them, if a pause could not be saved, or if the file has newer text that Graspmark cannot join by itself. It does not cover the line of the cursor. After a successful sending it says "Sent" for 3 seconds and then disappears, so that it does not take room from the text.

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

    Scenario: Another program writes over unsaved changes in a file without a done box
      Given a file with "one\ntwo\n" is open
      When "x" is typed at the start
      And another program writes "one\nnew two\n"
      Then there was no bar at any moment after the change
      And the document holds "xone\nnew two\n"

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

  Rule: Send.LabelShown
    If the line of the done box has two labels, the view shows the first one while the box is empty, and the second one while it is ticked. So the user sees whether the answers count as finished.

    # Only the exact form counts, "**first** / **second**", so nothing that the user types there is hidden.
    Scenario Outline: The label belongs to the state of the box
      Given a file with "question\n\n- [ ] <text>\n" is open
      Then the line of the done box shows "<empty>"
      When the done box is clicked
      Then the line of the done box shows "<ticked>"
      And the document holds "question\n\n- [x] <text>\n"

      Examples:
        | text                               | empty                   | ticked                  |
        | **Paused** / **Go** SIGN           | Paused                  | Go                      |
        | **Go** SIGN                        | Go                      | Go                      |
        | **Paused** / **Go** my remark SIGN | Paused / Go my remark   | Paused / Go my remark   |

    Scenario Outline: Both labels show while the cursor is in one of them, but the sign does not
      Given a file with "question\n\n- <box> **Paused** / **Go** SIGN\n" is open
      When the cursor is in "<shown>"
      Then the line of the done box shows "<line>"
      When the cursor is in the first line
      Then the line of the done box shows "<shown>"

      Examples:
        | box | shown  | line            |
        | [ ] | Paused | **Paused** / Go |
        | [x] | Go     | Paused / **Go** |

    Scenario Outline: A task without the sign of the done box shows both
      Given a file with "- <box> **A** / **B**\n- [ ] done SIGN\n" is open
      Then the first line shows "A / B"

      Examples:
        | box |
        | [ ] |
        | [x] |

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
    If the done box is ticked but the answers are not saved, the bar says so and what the user can do. If VS Code refuses the save, the bar points to the message of VS Code, which gives the reason.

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

    Scenario: The save was refused, and VS Code loads a file with a ticked done box
      Given the question file is open
      When VS Code refuses every save
      And "Send" is pressed and 5 seconds pass
      Then the bar says "VS Code could not save the file. Its message says why." with the button "Save"
      When another program writes "new\n\n- [x] done SIGN\n"
      And VS Code loads the file again
      Then the document holds "new\n\n- [x] done SIGN\n"
      And there is no button "Send" and no bar
      And the bar did not say "Sent"

  Rule: Send.UnreadNotSent
    If new questions arrive from another program or another editor before the answers are sent, nothing is sent, so that the user can read the new questions first. A countdown stops, a ticked done box becomes empty, and the bar says "The file has changed. Not sent.". The answers stay, also if they were not saved yet. A click on "Undo" or "Save" at the moment of the change sends nothing either.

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

    # The other program writes "new question" over "question", or "QUESTION" with "same length".
    @slow
    Scenario Outline: New questions during the countdown over unsaved answers in real VS Code
      Given a question file in VS Code
      When an answer is typed, "Send" is pressed and another program writes the file with "<how>"
      Then the formatted view shows the new question and the answer below it, not saved
      And the bar in VS Code says "The file has changed. Not sent." with the button "Send"
      And the file on the disk is the one of the other program, with an empty done box

      Examples:
        | how            |
        | another length |
        | same length    |
        | older time     |

    Scenario: New questions during the countdown over an unsaved answer
      Given the question file is open
      When "a" is typed at the start
      And "Send" is pressed and 2 seconds pass
      And another program writes "new question\n\n- [ ] done SIGN\n"
      Then the bar says "The file has changed. Not sent." with the button "Send"
      And the document holds "new question\naquestion\n\n- [ ] done SIGN\n"
      When 6 seconds pass
      Then the file holds "new question\n\n- [ ] done SIGN\n"
      When "Send" is pressed and 6 seconds pass
      Then the file holds "new question\naquestion\n\n- [x] done SIGN\n"

    Scenario: New questions right before the end of the countdown
      Given the question file is open
      And nothing tells Graspmark that the file has changed
      When "a" is typed at the start
      And "Send" is pressed and 4 seconds pass
      And another program writes "new question\n\n- [ ] done SIGN\n"
      And 2 seconds pass
      Then the bar says "The file has changed. Not sent." with the button "Send"
      And the document holds "new question\naquestion\n\n- [ ] done SIGN\n"
      And the file holds "new question\n\n- [ ] done SIGN\n"

    Scenario: New questions after the done box was ticked by hand
      Given the question file is open
      When "a" is typed at the start
      And the done box is clicked and its tick is in the document
      And another program writes "new question\n\n- [ ] done SIGN\n"
      Then the bar says "The file has changed. Not sent." with the button "Send"
      And the document holds "new question\naquestion\n\n- [ ] done SIGN\n"
      When 1 seconds pass
      And "Send" is pressed and 6 seconds pass
      Then the file holds "new question\naquestion\n\n- [x] done SIGN\n"

    Scenario: New questions before the tick is in the document
      Given the question file is open
      And VS Code does not react yet
      When the done box is clicked
      And another program writes "new question\n\n- [ ] done SIGN\n"
      And VS Code reacts again
      Then the bar says "The file has changed. Not sent." with the button "Send"
      And the document holds "new question\n\n- [ ] done SIGN\n"

    Scenario: New questions and Ctrl+S at the same moment
      Given the question file is open
      When "a" is typed at the start
      And the done box is clicked and its tick is in the document
      And another program writes "new question\n\n- [ ] done SIGN\n" at the moment of Ctrl+S
      Then the file holds "new question\naquestion\n\n- [ ] done SIGN\n"
      And the bar says "The file has changed. Not sent." with the button "Send"

    # "Save" is there only while the box is ticked and the text is not saved.
    Scenario: "Save" over newer text that nobody has noticed
      Given a question file with a ticked box and unsaved changes is open
      And nothing tells Graspmark that the file has changed
      When another program writes "QUESTION\n\n- [ ] done SIGN\n"
      And "Save" is pressed and 1 seconds pass
      Then the file holds "QUESTION\n\n- [ ] done SIGN\n"
      And the document holds "QUESTION\naquestion\n\n- [ ] done SIGN\n"
      And the bar says "The file has changed. Not sent." with the button "Send"

    Scenario: Sending twice when VS Code changes the text while it saves
      Given the question file is open
      And VS Code trims the spaces at the ends of lines when it saves
      When another editor changes the text to "a··\n\n- [ ] done SIGN\n"
      And "Send" is pressed and 6 seconds pass
      Then the file holds "a\n\n- [x] done SIGN\n"
      When "b" is typed at the start
      And "Send" is pressed and 7 seconds pass
      Then the file holds "ba\n\n- [x] done SIGN\n"
      And the bar never said that the file has changed

  Rule: Send.ChangeAfterSending
    If the user changes the text in the formatted view after sending, Graspmark empties the done box, so that Claude does not read a half-changed answer. If the user takes the change back and the text is exactly the one that was sent, Graspmark puts the tick back and saves. It sends nothing again, because these answers were sent already. If one letter differs, or if the user emptied the box, the box stays empty until the user sends again or ticks it. Ctrl+Z also takes back a tick that the user has set with a click.

    Scenario: A letter after sending empties the box
      Given the question file was sent
      When "x" is typed at the start
      Then the bar says "Changed after sending" with the button "Send"
      And the document holds "xquestion\n\n- [ ] done SIGN\n"
      And VS Code got the letter and the empty box as one change

    Scenario Outline: A letter is taken back, and nothing is sent a second time
      Given the question file was sent
      When "x" is typed at the start
      Then the bar says "Changed after sending" with the button "Send"
      And the file holds "xquestion\n\n- [ ] done SIGN\n"
      When the letter is taken back with "<key>"
      Then the file holds "question\n\n- [x] done SIGN\n"
      And there is no button "Send" and no bar
      And the bar said nothing since the letter was taken back

      Examples:
        | key       |
        | Ctrl+Z    |
        | Backspace |

    Scenario: VS Code refuses to save after the letter was taken back
      Given the question file was sent
      When "x" is typed at the start
      Then the file holds "xquestion\n\n- [ ] done SIGN\n"
      When VS Code refuses every save
      And Ctrl+Z is pressed
      Then the bar says "VS Code could not save the file. Its message says why." with the button "Save"
      When VS Code accepts saves again
      And "Save" is pressed
      Then the file holds "question\n\n- [x] done SIGN\n"
      And there is no button "Send" and no bar

    # The first one takes back the letter, the second one the tick.
    Scenario: Ctrl+Z twice after a box that was ticked by a click
      Given the question file is open
      When the done box is clicked
      And "Save" is pressed
      And "x" is typed at the start
      And Ctrl+Z is pressed twice
      Then the document holds "question\n\n- [ ] done SIGN\n"
      And the done box is empty in the file

    Scenario: Ctrl+Z takes back the tick of a click, and then the text
      Given the question file is open
      When "x" is typed at the start
      And the done box is clicked
      And Ctrl+Z is pressed
      Then the document holds "xquestion\n\n- [ ] done SIGN\n"
      And the button "Send" is in view, and there is no bar
      And VS Code has saved the file 0 times since then
      When Ctrl+Z is pressed
      Then the document holds "question\n\n- [ ] done SIGN\n"

    Scenario: Ctrl+Y ticks the box again, and only "Save" sends it
      Given the question file is open
      When the done box is clicked
      And Ctrl+Z is pressed
      And Ctrl+Y is pressed
      Then the document holds "question\n\n- [x] done SIGN\n"
      And the bar says "Ticked, but not saved. Save to send your answers." with the button "Save"
      And VS Code has saved the file 0 times since then

    Scenario: Ctrl+Y does not tick the next questions
      Given the question file is open
      When the done box is clicked
      And Ctrl+Z is pressed
      And another editor changes the text to "new\n\n- [ ] done SIGN\n"
      And Ctrl+Y is pressed
      Then the document holds "new\n\n- [ ] done SIGN\n"

    # A click that empties the box is no step, so the tick before it has nothing to take back either.
    Scenario: The user ticks and empties the box, and Ctrl+Z takes back the letter from before
      Given the question file is open
      When "x" is typed at the start
      And the done box is clicked twice
      And Ctrl+Z is pressed
      Then the document holds "question\n\n- [ ] done SIGN\n"

    Scenario: One letter still differs
      Given the question file was sent
      When "xy" is typed at the start
      And "the last letter" is deleted
      Then the document holds "xquestion\n\n- [ ] done SIGN\n"
      And the bar says "Changed after sending" with the button "Send"

    Scenario: The user empties the box, types a letter and takes it back
      Given the question file was sent
      When the done box is clicked
      And "x" is typed at the start
      And Ctrl+Z is pressed
      Then the document holds "question\n\n- [ ] done SIGN\n"
      And the done box is empty in the file

    Scenario: The user types a letter, clicks the box twice and takes the letter back
      Given the question file was sent
      When "x" is typed at the start
      And the done box is clicked twice
      And Ctrl+Z is pressed
      Then the document holds "question\n\n- [ ] done SIGN\n"
      And the done box is empty in the file

    Scenario: The user deletes the line of the done box and brings it back
      Given the question file was sent
      When the line of the done box is deleted
      Then the file holds "question\n\n"
      When Ctrl+Z is pressed
      Then the file holds "question\n\n- [x] done SIGN\n"
      And there is no button "Send" and no bar

    Scenario: The line of the done box comes back, but the user has changed something before
      Given the question file is open
      When the line of the done box is deleted
      And Ctrl+Z is pressed
      Then the document holds "question\n\n- [ ] done SIGN\n"

    Scenario: A letter taken back while the save runs
      Given the question file is open
      When VS Code stops reacting
      And "Send" is pressed and 5 seconds pass
      And VS Code ticks the box and starts to save
      And "x" is typed at the start
      And Ctrl+Z is pressed
      And VS Code reacts again
      Then the file holds "question\n\n- [x] done SIGN\n"
      And the bar says "Sent" and shows no button

    Scenario: A letter is taken back twice before VS Code has saved
      Given the question file was sent
      When "x" is typed at the start
      Then the file holds "xquestion\n\n- [ ] done SIGN\n"
      When VS Code stops reacting
      And Ctrl+Z is pressed
      And "y" is typed at the start
      And the letter is taken back with "Ctrl+Z"
      And VS Code reacts again
      Then the file holds "question\n\n- [x] done SIGN\n"
      And there is no button "Send" and no bar
      And the bar said nothing since the letter was taken back

    Scenario: The user empties the box in the second view while the first one has taken a letter back
      Given the question file is open in two views
      When "Send" is pressed in the first and 5 seconds pass there
      And the done box is clicked in the second view
      And "x" is typed at the start
      And Ctrl+Z is pressed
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

  Rule: Send.PauseSaved
    If the user empties the done box in the formatted view after sending, deletes its line, or changes the text so that Graspmark empties the box, Graspmark saves the file at once. So Claude can notice that the user is not finished. If the file cannot be saved, the bar says so.

    Scenario: The done box is emptied after sending
      Given the question file was sent
      When the done box is clicked
      Then the file holds "question\n\n- [ ] done SIGN\n"
      And there is no bar

    Scenario: Two letters after sending cause one save
      Given the question file was sent
      When "xy" is typed at the start
      Then the done box is empty in the file
      And VS Code has saved the file 1 times since then
      And the bar says "Changed after sending" with the button "Send"

    Scenario: A box that was ticked by hand and not saved is emptied
      Given the question file is open
      When the done box is clicked
      And 1 seconds pass
      And the done box is clicked
      Then the file is as before
      And VS Code has saved the file 0 times since then

    Scenario: A letter while the save of "Send" runs
      Given the question file is open
      When VS Code stops reacting
      And "Send" is pressed and 5 seconds pass
      And VS Code ticks the box and starts to save
      And "x" is typed at the start
      And VS Code reacts again
      Then the file holds "xquestion\n\n- [ ] done SIGN\n"

    Scenario: The line of the done box is deleted
      Given the question file was sent
      When the line of the done box is deleted
      Then the file holds "question\n\n"

    Scenario: New questions that the view does not show yet
      Given the question file was sent
      And VS Code takes half a second to load a file
      When another program writes "new\n\n- [ ] done SIGN\n"
      And the done box is clicked
      And 1 seconds pass
      Then the file holds "new\n\n- [ ] done SIGN\n"
      And VS Code has saved the file 0 times since then

    Scenario: Claude changes the first line at the same moment
      Given the question file was sent
      And VS Code takes half a second to load a file
      When another program writes "read\n\nquestion\n\n- [x] done SIGN\n"
      And the done box is clicked
      Then the file holds "read\n\nquestion\n\n- [ ] done SIGN\n"

    Scenario: VS Code refuses to save the empty box
      Given the question file was sent
      When VS Code refuses every save
      And the done box is clicked
      Then the bar says "Not saved, so Claude does not know that you paused." with the button "Save"
      When VS Code accepts saves again
      And "Save" is pressed
      Then the file holds "question\n\n- [ ] done SIGN\n"
      And the button "Send" is in view, and there is no bar

    Scenario: VS Code refuses to save a changed answer
      Given the question file was sent
      When VS Code refuses every save
      And "x" is typed at the start
      Then the bar says "Not saved, so Claude does not know that you paused." with the button "Save"
      When VS Code accepts saves again
      And "Save" is pressed
      Then the bar says "Changed after sending" with the button "Send"
      And the file holds "xquestion\n\n- [ ] done SIGN\n"

    Scenario: VS Code refuses to save the deleted line
      Given the question file was sent
      When VS Code refuses every save
      And the line of the done box is deleted
      Then the bar says "Not saved, so Claude does not know that you paused." with the button "Save"
      When VS Code accepts saves again
      And "Save" is pressed
      Then the file holds "question\n\n"
      And there is no button "Send" and no bar

    Scenario: The box is ticked again after a refused save
      Given the question file was sent
      When VS Code refuses every save
      And the done box is clicked
      Then the bar says "Not saved, so Claude does not know that you paused." with the button "Save"
      When the done box is clicked
      Then there is no button "Send" and no bar

    Scenario: Another program empties the box in the file after a refused save
      Given the question file was sent
      When VS Code refuses every save
      And the done box is clicked
      Then the bar says "Not saved, so Claude does not know that you paused." with the button "Save"
      When another program writes "new\n\n- [ ] done SIGN\n"
      Then the button "Send" is in view, and there is no bar

  Rule: Send.PauseShown
    The first line of a question file says whose turn it is. If it says that Claude has the answers, and the user changes the text or takes the tick away, Graspmark writes "PAUSED" there and saves it together with the empty done box. After the next Send, the line is as before. So the file never says that Claude works while Claude waits.

    # In the examples, READ is "> ✅ **ANSWERS READ.** Claude works on them.", PAUSED is
    # "> ⏳ **PAUSED.** Press Send again when you have finished." and WAITING is
    # "> ⏳ **WAITING FOR YOU.** Press Send when you have finished."
    Scenario Outline: The user changes something after Claude has read the answers
      Given a sent file with "<first line>\n\nquestion\n\n- [x] done SIGN\n" is open
      When the user "<does>"
      Then the file holds "<text>"
      And VS Code has saved the file 1 times since then
      And VS Code got the whole change at once

      Examples:
        | first line                 | does                             | text                                                 |
        | READ                       | types a letter in the question   | PAUSED\n\nqxuestion\n\n- [ ] done SIGN\n            |
        | READ                       | clicks the done box              | PAUSED\n\nquestion\n\n- [ ] done SIGN\n             |
        | READ                       | deletes the line of the done box | PAUSED\n\nquestion\n\n                             |
        | READ                       | types a letter at the start      | xPAUSED\n\nquestion\n\n- [ ] done SIGN\n            |
        | READ                       | types a letter in the first line | PAUSEDx\n\nquestion\n\n- [ ] done SIGN\n            |
        | READ                       | deletes the first line           | \nquestion\n\n- [ ] done SIGN\n                     |
        | > ✅ **Elolvastam.** Megy. | types a letter in the question   | PAUSED\n\nqxuestion\n\n- [ ] done SIGN\n            |
        | WAITING                    | types a letter in the question   | WAITING\n\nqxuestion\n\n- [ ] done SIGN\n           |
        | no state line              | types a letter in the question   | no state line\n\nqxuestion\n\n- [ ] done SIGN\n     |

    Scenario Outline: The pause ends
      Given a sent file with "READ\n\nquestion\n\n- [x] done SIGN\n" is open
      When the user "types a letter in the question"
      And the user "<does>"
      Then the file holds "<text>"

      Examples:
        | does                                  | text                                     |
        | sends again                           | READ\n\nqxuestion\n\n- [x] done SIGN\n   |
        | ticks the done box and saves          | READ\n\nqxuestion\n\n- [x] done SIGN\n   |
        | sends again and clicks the done box   | PAUSED\n\nqxuestion\n\n- [ ] done SIGN\n |
        | presses Ctrl+Z                        | READ\n\nquestion\n\n- [x] done SIGN\n    |
        | ticks the done box and presses Ctrl+Z | PAUSED\n\nqxuestion\n\n- [ ] done SIGN\n |

    Scenario: The user deletes a part of the first line and takes it back
      Given a sent file with "READ\n\nquestion\n\n- [x] done SIGN\n" is open
      When the user "deletes a letter of the first line"
      And the user "presses Ctrl+Z"
      Then the file holds "READ\n\nquestion\n\n- [x] done SIGN\n"

    # Nobody knows the line from before any more. Claude writes its own one when it reads the answers.
    Scenario: The file was closed during the pause
      Given a file with "PAUSED\n\nquestion\n\n- [ ] done SIGN\n" is open
      When "Send" is pressed and 5 seconds pass
      Then the file holds "WAITING\n\nquestion\n\n- [x] done SIGN\n"

    Scenario: The pause is in one view and "Send" in the other
      Given a sent file with "READ\n\nquestion\n\n- [x] done SIGN\n" is open in two views
      When the user "types a letter in the question"
      And the done box is clicked in the second view and saved there
      Then the file holds "READ\n\nqxuestion\n\n- [x] done SIGN\n"

    Scenario: Claude writes the first line at the moment of the change
      Given a sent file with "WAITING\n\nquestion\n\n- [x] done SIGN\n" is open
      And VS Code takes half a second to load a file
      When another program writes "READ\n\nquestion\n\n- [x] done SIGN\n"
      And the user "types a letter in the question"
      Then the file holds "PAUSED\n\nqxuestion\n\n- [ ] done SIGN\n"
      When the user "sends again"
      Then the file holds "READ\n\nqxuestion\n\n- [x] done SIGN\n"

    Scenario: The next questions of Claude stay
      Given a sent file with "READ\n\nquestion\n\n- [x] done SIGN\n" is open
      When the user "types a letter in the question"
      And another program writes "WAITING\n\nnew\n\n- [ ] done SIGN\n"
      Then the document holds "WAITING\n\nnew\n\n- [ ] done SIGN\n"
