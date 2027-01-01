Feature: GuidedStep
  # - Manual check: the user tries out the program. Claude writes the steps of the check into a question file, and the
  #   user answers them in the formatted view of Graspmark.
  # - Step: it begins at its heading and ends before the next one. It has two tick boxes, for "OK" and for "Something
  #   else", with a hidden sign behind each. Only the signs count, so the texts can be in any language.
  # - Button: the view draws it in the place of a tick box. It is "pressed" while its box is ticked.
  # - Finding: a ticked box with a sign of its own. It says what Claude found out when it carried out the step.
  # - Done box: the last tick box of the file. The user sends the answers with it, or with the button "Send".
  #
  # In the texts "\n" stands for a line end. The hidden signs are "OK-SIGN", "OTHER-SIGN", "CHECKED-SIGN" for the
  # finding, "SEEN-SIGN" for the line that says what the user sees, and "SEND-SIGN" for the done box.
  #
  # "NO-ANSWER", "ANSWER-OK" and "ANSWER-OTHER" stand for the two lines "- [ ] OK OK-SIGN\n- [ ] Something else
  # OTHER-SIGN", with no tick, a tick in the first box, and a tick in the second one. "FINDING" stands for the line
  # "- [x] It works CHECKED-SIGN".

  Rule: GuidedStep.ButtonsShown
    In a manual check, the user tries out the program step by step. Each step has two buttons, for "OK" and for "Something else". If Claude has already carried out the step, the buttons appear only after the user clicks on "Repeat".

    Scenario Outline: A step has two buttons
      Given a file with "<text>" is open
      Then the steps have the buttons "<buttons>"
      And the view shows no sign and no tick box

      Examples:
        | text                                                                                                             | buttons                                     |
        | ## One\n\nIt is red. SEEN-SIGN\n\nNO-ANSWER\n                                                                    | One: OK, Something else                     |
        | ## Egy\n\nPiros. SEEN-SIGN\n\n- [ ] Rendben OK-SIGN\n- [ ] Valami **más** OTHER-SIGN\n                           | Egy: Rendben, Valami más                    |
        | ## One\n\nIt is red.\n\nNO-ANSWER\n                                                                              | One: OK, Something else                     |
        | ## One\n\n- [x] OK OK-SIGN\n- [x] Something else OTHER-SIGN\n                                                    | One: OK (pressed), Something else (pressed) |
        | # Group\n\n## One\n\n- [ ] A OK-SIGN\n- [x] B OTHER-SIGN\n\n## Two\n\n- [x] C OK-SIGN\n- [ ] D OTHER-SIGN\n      | One: A, B (pressed); Two: C (pressed), D    |

    Scenario Outline: Plain tick boxes stay when it is not clear which ones belong to the step
      Given a file with "<text>" is open
      Then no step has a button
      And the view shows <boxes> tick boxes

      Examples:
        | text                                        | boxes |
        | ## One\n\n- [ ] OK OK-SIGN\n                | 1     |
        | ## One\n\n- [ ] Something else OTHER-SIGN\n | 1     |
        | ## One\n\nNO-ANSWER\n\nText\n\nNO-ANSWER\n  | 4     |
        | ## One\n\n```\nNO-ANSWER\n```\n             | 0     |

    Scenario: Claude has carried out the step
      Given a file with "## One\n\nFINDING\nNO-ANSWER\n" is open
      Then the steps have the buttons "One: Repeat"
      And the view shows "It works"
      When the button "Repeat" of the step "One" is clicked
      Then the steps have the buttons "One: OK, Something else"
      And the view still shows "It works"
      And nothing was saved, and the document holds "## One\n\nFINDING\nNO-ANSWER\n"

    Scenario: A double click on "Repeat" gives no answer
      Given a file with "## One\n\nFINDING\nNO-ANSWER\n" is open
      When the button "Repeat" of the step "One" is clicked twice at once
      Then the steps have the buttons "One: OK, Something else"
      And nothing was saved, and the document holds "## One\n\nFINDING\nNO-ANSWER\n"

    Scenario: The user has answered a step that Claude had carried out, and opens the view again
      Given a file with "## One\n\nFINDING\nNO-ANSWER\n" is open
      When the button "Repeat" of the step "One" is clicked
      And the button "OK" of the step "One" is clicked
      And the view is closed and opened again
      Then the steps have the buttons "One: OK (pressed), Something else"

    # Claude writes into the file while the user has the page open.
    Scenario Outline: The buttons of a step become "Repeat" while the page is open
      Given a file with "## One\n\n<before>\n" is open
      When another program writes "## One\n\n<after>\n" into the file
      Then the steps have the buttons "One: Repeat"
      When the button "Repeat" of the step "One" is clicked
      Then the steps have the buttons "One: OK, Something else"
      And nothing was saved, and the document holds "## One\n\n<after>\n"

      Examples:
        | before    | after              |
        | NO-ANSWER | FINDING\nNO-ANSWER |
        | ANSWER-OK | FINDING\nNO-ANSWER |

    Scenario: The user takes back the answer of a step that Claude had carried out
      Given a file with "## One\n\nFINDING\nANSWER-OK\n" is open
      When the button "OK" of the step "One" is clicked
      Then the steps have the buttons "One: Repeat"
      When the button "Repeat" of the step "One" is clicked
      Then the steps have the buttons "One: OK, Something else"
      And the file holds "## One\n\nFINDING\nNO-ANSWER\n"

    Scenario: The lines of the buttons show as text while the cursor is in them
      Given a file with "## One\n\nNO-ANSWER\n\nRemark:\n" is open
      When the cursor moves to "Something"
      Then no step has a button
      When the cursor moves to "Remark"
      Then the steps have the buttons "One: OK, Something else"

    # The colours are those of the themes "Light Modern" and "Dark Modern" of VS Code.
    Scenario Outline: The buttons are easy to read in a light and in a dark theme
      Given a file with "## One\n\nANSWER-OK\n" is open
      When the theme changes to "<theme>"
      Then the text of each button has a contrast of at least 4.5 to 1 with the button
      And the edge of each button has a contrast of at least 3 to 1 with the page

      Examples:
        | theme |
        | light |
        | dark  |

  Rule: GuidedStep.AnswerKept
    A click on a button of a step is saved in the file at once and changes nothing else in the steps. So no answer is lost when VS Code or Claude stops.

    # There are two spaces behind "Remark:".
    Scenario Outline: A click is saved
      Given a file with "## One\n\n<before>\n\nRemark:  \n\n## Two\n\nNO-ANSWER\n\n- [ ] done SEND-SIGN\n" is open
      When the button "<button>" of the step "One" is clicked
      Then the file holds "## One\n\n<after>\n\nRemark:  \n\n## Two\n\nNO-ANSWER\n\n- [ ] done SEND-SIGN\n"

      Examples:
        | before                                       | button         | after                                        |
        | NO-ANSWER                                    | OK             | ANSWER-OK                                    |
        | NO-ANSWER                                    | Something else | ANSWER-OTHER                                 |
        | ANSWER-OK                                    | Something else | ANSWER-OTHER                                 |
        | ANSWER-OTHER                                 | OK             | ANSWER-OK                                    |
        | ANSWER-OK                                    | OK             | NO-ANSWER                                    |
        | * [X] No OTHER-SIGN\n\nor\n\n* [ ] OK OK-SIGN | OK             | * [ ] No OTHER-SIGN\n\nor\n\n* [x] OK OK-SIGN |

    Scenario: A click answers only its own step
      Given a file with "## One\n\nNO-ANSWER\n\n## Two\n\nNO-ANSWER\n\n## Three\n\nANSWER-OTHER\n" is open
      When the button "OK" of the step "Two" is clicked
      Then the file holds "## One\n\nNO-ANSWER\n\n## Two\n\nANSWER-OK\n\n## Three\n\nANSWER-OTHER\n"

    Scenario: A click also saves what the user has typed before
      Given a file with "## One\n\nNO-ANSWER\n\nRemark:\n" is open
      When the cursor moves to "Remark"
      And the keyboard types "My "
      And the button "OK" of the step "One" is clicked
      Then the file holds "## One\n\nANSWER-OK\n\nMy Remark:\n"

    Scenario: The second click of a double click does not take the answer back
      Given a file with "## One\n\nNO-ANSWER\n" is open
      When the button "OK" of the step "One" is clicked twice at once
      Then the file holds "## One\n\nANSWER-OK\n"

    Scenario: The keyboard presses a button
      Given a file with "## One\n\nNO-ANSWER\n" is open
      When the button "OK" has the focus and the "Enter" key is pressed
      Then the file holds "## One\n\nANSWER-OK\n"
      When the button "OK" has the focus and the "Space" key is pressed
      Then the file holds "## One\n\nNO-ANSWER\n"

    # READ and PAUSED stand for the first lines "> ✅ **ANSWERS READ.**" and
    # "> ⏳ **PAUSED.** Press Send again when you have finished."
    Scenario: A click after sending is a pause, and the same click again ends it
      Given a file with "READ\n\n## One\n\nNO-ANSWER\n\n- [x] done SEND-SIGN\n" is open
      When the button "OK" of the step "One" is clicked
      Then the file holds "PAUSED\n\n## One\n\nANSWER-OK\n\n- [ ] done SEND-SIGN\n"
      When the button "OK" of the step "One" is clicked again
      Then the file holds "READ\n\n## One\n\nNO-ANSWER\n\n- [x] done SEND-SIGN\n"

    Scenario: A click does not send the answers when the done box is ticked and not saved
      Given a file with "## One\n\nNO-ANSWER\n\n- [ ] done SEND-SIGN\n" is open
      When the done box is clicked
      And the button "OK" of the step "One" is clicked
      Then the bar says "Ticked, but not saved. Save to send your answers."
      And nothing was saved, and the document holds "## One\n\nANSWER-OK\n\n- [x] done SEND-SIGN\n"

    Scenario: A click during the countdown of "Send" stops the sending
      Given a file with "## One\n\nNO-ANSWER\n\n- [ ] done SEND-SIGN\n" is open
      When "Send" is pressed
      And the button "OK" of the step "One" is clicked
      And 5 seconds pass
      Then the file holds "## One\n\nANSWER-OK\n\n- [ ] done SEND-SIGN\n"

    Scenario: Ctrl+Z takes a click back
      Given a file with "## One\n\nANSWER-OTHER\n" is open
      When the button "OK" of the step "One" is clicked
      Then the file holds "## One\n\nANSWER-OK\n"
      When Ctrl+Z is pressed
      Then the document holds "## One\n\nANSWER-OTHER\n"

    # Each step is higher than the window.
    Scenario Outline: "OK" brings the next step without an answer into view
      Given a file with the long steps "<steps>" is open
      When the button "<button>" of the step "One" is clicked
      Then of the headings only "<heading>" is in view

      Examples:
        | steps                               | button         | heading |
        | One, Two, Three                     | OK             | Two     |
        | One, Two checked by Claude, Three   | OK             | Three   |
        | One, Two answered, Three            | OK             | Three   |
        | One answered, Two                   | OK             | One     |

    Scenario Outline: After "Something else" the user can type the remark at once
      Given a file with "## One\n\nNO-ANSWER\n\n<remark>\n\n<behind it>\n" is open
      When the button "Something else" of the step "One" is clicked
      And the keyboard types "!"
      Then the document holds "## One\n\nANSWER-OTHER\n\n<remark>!\n\n<behind it>\n"

      Examples:
        | remark                     | behind it             |
        | Remark:                    | ## Two\n\nNO-ANSWER   |
        | Remark: first\n\nsecond    | ## Two\n\nNO-ANSWER   |
        | Remark: first\nsecond      | - [ ] done SEND-SIGN  |

    Scenario Outline: The text changes at the moment of the click
      Given a file with "Text\n\n## One\n\nNO-ANSWER\n" is open
      When "<who>" changes "Text" to "New text" at the moment of a click on "OK"
      Then the file holds "New text\n\n## One\n\nANSWER-OK\n"

      Examples:
        | who                                        |
        | another editor                             |
        | another program                            |
        | another program, not noticed by VS Code yet |

    @slow
    Scenario: A click in VS Code on a file with Windows line ends
      Given a manual check with "CRLF" line ends in VS Code
      When "OK" is clicked in its first step
      Then the file on the disk has the tick, and every other byte is as before
      And VS Code shows no unsaved changes
