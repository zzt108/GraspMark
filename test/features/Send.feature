Feature: Send
  # - Question file: Claude writes questions into a Markdown file. The user answers in the same file, in the
  #   formatted view of Graspmark.
  # - Done box: the tick box with which the user says "I have finished". Its line holds a hidden sign, and only
  #   this sign makes it a done box. If a file has several, only the last one counts. "Empty" means not ticked.
  #   To "tick" a box means to put the check mark into it, and this mark is the "tick".
  # - Bar: the strip below the text. It says whether the answers are sent. Its button is "Send", "Undo" (stops the
  #   sending) or "Save", or there is none.
  # - To send: Graspmark ticks the done box and saves the file. Claude notices it and reads the answers.
  # - Document: the text as it is open in VS Code. File: what is saved on the disk.
  # - "Another editor" changes the document, for example the plain-text view. "Another program", for example Claude,
  #   changes the file.
  #
  # In the texts "\n" stands for a line end and "SIGN" for the sign of the done box,
  # `<!-- graspmark:send -->`. "The question file" holds "question\n\n- [ ] done SIGN\n".

  Rule: Send.BarShown
    Only a file with a done box has the bar below the text, with which the user sends the answers. The sign of the done box is shown only while the cursor is in it.

    Scenario: A question file has the bar
      Given the question file is open
      Then the bar says "Not sent yet" with the button "Send"

    Scenario Outline: A file without a done box has no bar
      Given a file with "<text>" is open
      Then there is no bar

      Examples:
        | text                             |
        | - [ ] done                       |
        | question SIGN                    |
        | ```\n- [ ] done SIGN\n```        |
        | - [ ] done\n\nquestion SIGN      |

    Scenario: Of two done boxes the last one counts
      Given a file with "- [ ] one SIGN\n- [ ] two SIGN" is open
      When "Send" is pressed and 5 seconds pass
      Then the file holds "- [ ] one SIGN\n- [x] two SIGN"

    Scenario: The sign shows only at the cursor
      Given the question file is open
      When the cursor is in the first line
      Then the view does not show the sign
      When the cursor is in the sign
      Then the view shows the sign

  Rule: Send.CountdownFirst
    A click on "Send" changes nothing in the file for 5 seconds, so that the user can still stop it. The button "Undo", the Escape key or a change of the text stops the countdown, but moving the cursor or opening another file does not.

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
      Then the bar says "Not sent yet" with the button "Send"
      And the done box is empty in the file

      Examples:
        | what     |
        | Undo     |
        | Escape   |
        | a letter |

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
      Then the bar says "Not sent yet" with the button "Send"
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

    Scenario: A letter typed after a click on "Send", but before the box is ticked, stops the sending
      Given the question file is open
      And VS Code does not react yet
      When "a" is typed at the start
      And "Send" is pressed and 5 seconds pass
      And "b" is typed
      And VS Code reacts again
      Then the bar says "Not sent yet" with the button "Send"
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
      Then the bar says "Not saved yet" with the button "Save"
      When "Save" is pressed
      Then the bar says "Sent" and shows no button
      And the file holds "question\n\n- [x] done SIGN\n"

    Scenario: A file that was sent before
      Given a file with "question\n\n- [x] done SIGN\n" is open
      Then the bar says "Sent" and shows no button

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
      Then the bar says "Not saved yet" with the button "Save"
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
      Then the bar says "Not sent yet" with the button "Send"

    Scenario: Two views of one file
      Given the question file is open in two views
      When "Send" is pressed in both and 5 seconds pass in the first
      Then both bars say "Sent"

  Rule: Send.UnsavedExplained
    If the done box is ticked but the answers are not saved, the bar says so and what the user can do. If another program has written newer text into the file, "Save" would fail, so the bar says how to see the new text, and has no button.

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
    If new questions arrive from another program or another editor while the user is sending, nothing is sent, so that the user can read the new questions first. The countdown stops, and the bar says "The file has changed. Not sent.". One case is different: if the user has unsaved answers and another program writes the file, the countdown goes on because VS Code does not tell Graspmark about the new file. The new questions then stay in the file, the answers stay in the editor, and the bar says that the file has newer text. A click on "Undo" or "Save" at the moment of the change sends nothing either.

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
      Then the bar says "Not saved yet" with the button "Save"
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
      Then the bar says "Not sent yet" with the button "Send"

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
