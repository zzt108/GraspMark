Feature: View
  # - Formatted view: the part of Graspmark that shows a Markdown file nearly as the finished text looks, and in which
  #   the user can edit it. It is a web page inside VS Code, so it is also called "the page".
  # - Plain-text editor, "plain text": the normal editor of VS Code, which shows the Markdown as it is in the file.
  # - Document: the text as it is open in VS Code. File: what is saved on the disk.
  # - Sign: a character that says how the text looks, for example the `**` around bold text or the `#` of a heading.
  # - Editor: the part of the view that holds the Markdown text. "The editor holds" is this text with all its signs.
  #   "The view shows" is what the user sees of it.
  # - Focus: the part of the window that gets the keys which the user presses.
  # - "Opened with the installed package" means that the test uses a real window of VS Code.
  #
  # In the texts "\n" stands for a line end, "·" for a space, "¦" for the sign "|", and "^" for the
  # place of the cursor.

  @slow
  Rule: View.Opens
    The user can open a Markdown file in the formatted view, read it there, edit it and save it.

    # These examples run in a real VS Code. Most of the others use only the page, without VS Code.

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
    The button above the text and the keys Shift+Alt+V switch the Markdown file of the active tab from the plain-text editor to the formatted view, and back. The keys also work if the focus is outside the text, for example in the Explorer. If the active tab is not a Markdown file, the keys change nothing. If the file has unsaved changes, VS Code asks whether to save them. After "Cancel" the view does not change and the changes stay. Only a tab of the switched file is replaced. The other view opens in the same tab group, also if that tab was the only one there. If the active tab is not a formatted view, the command "Open plain text" changes nothing, and a message says why.

    Scenario Outline: Switching the view of a document
      Given the active view of a document is "<from>"
      When the user switches with "<with>"
      Then the active view of the same document is "<to>"

      Examples:
        | from           | with         | to             |
        | plain text     | button       | formatted view |
        | formatted view | button       | plain text     |
        | plain text     | Shift+Alt+V  | formatted view |
        | formatted view | Shift+Alt+V  | plain text     |

    # VS Code has languages of its own for some `.md` files.
    Scenario: A file that VS Code does not call Markdown
      Given "SKILL.md" in the plain-text editor, with the language "Skill"
      When the user presses "Shift+Alt+V" twice
      Then "SKILL.md" is shown first in the "formatted view" and then in the "plain text"

    # Ctrl+Shift+E belongs to VS Code. A file outside the opened folder is not selected in the Explorer.
    Scenario: The focus is in the Explorer
      Given "SKILL.md" outside the opened folder, in the plain-text editor
      When the user presses "Ctrl+Shift+E" and then "Shift+Alt+V", twice
      Then "Ctrl+Shift+E" goes to the Explorer both times and does not switch the view
      And the views after "Shift+Alt+V" are "formatted view" and "plain text"

    # VS Code counts the Output panel as a text editor too.
    Scenario: The focus is in the Output panel
      Given "a.md" is the active tab and the focus is in the "Output panel"
      When the user presses "Shift+Alt+V" there
      Then the view after it is "formatted view"

    # The cell has the language Markdown, but it is not a file.
    Scenario: The focus is in a Markdown cell of a notebook
      Given "cells.ipynb" is the active tab and the focus is in the "Markdown cell"
      When the user presses "Shift+Alt+V" there
      Then "cells.ipynb" is still the only tab

    Scenario Outline: "Cancel" at the question whether to save
      Given "x" was typed behind the line "alpha" in the "<view>" and not saved
      When the user switches with "<with>" and answers "Cancel"
      Then the only tab still shows "alphax" in the "<view>"
      And the changes are still unsaved

      Examples:
        | view           | with        |
        | plain text     | button      |
        | formatted view | Shift+Alt+V |

    Scenario: "Open plain text" while another file is the active tab
      Given "palette.md" is open in the formatted view, and the plain text of "a.md" is the active tab
      When the command "Open plain text" is chosen in the command palette
      Then both tabs are still there and "a.md" is the active one
      And a message says "The active tab is not a formatted view."

    # VS Code can show the buttons of a tab group that is not active too.
    Scenario Outline: The button of the right one of two tab groups
      Given two tab groups with one tab each: the "<left>" of one file and the "<right>" of another
      And the "<active>" group is active
      When the button in the right group is clicked
      Then the button was "<button>"
      And the only tab of the right group is the same file in the "<after>"
      And the left group is as it was

      Examples:
        | left           | right          | active | button              | after          |
        | plain text     | plain text     | right  | Open formatted view | formatted view |
        | plain text     | formatted view | right  | Open plain text     | plain text     |
        | plain text     | plain text     | left   | Open formatted view | formatted view |
        | formatted view | plain text     | left   | Open formatted view | formatted view |

    Scenario Outline: The only tab of a group has unsaved changes
      Given two tab groups, and "x" was typed behind the line "alpha" in the only tab of the right one
      When the button in the right group is clicked and the answer is "<answer>"
      Then the only tab of the right group shows "<text>" in the "<after>"
      And its unsaved changes are "<changes>" and the file holds "<file>"
      And the left group is as it was

      # With "Don't Save" the left file has unsaved changes too, and its group is active.
      Examples:
        | answer     | after          | text   | changes | file   |
        | Cancel     | plain text     | alphax | there   | alpha  |
        | Save       | plain text     | alphax | gone    | alphax |
        | Don't Save | formatted view | alpha  | gone    | alpha  |

  @slow
  Rule: View.PlainTextByDefault
    A Markdown file opens in the plain-text editor of VS Code, as it does without Graspmark, unless the user chooses the formatted view. So installing Graspmark does not change how files open.

    Scenario: A file opened from the Explorer
      When "a.md" is opened from the Explorer
      Then it opens in the view "plain text"

  Rule: View.OutsideChangeShown
    If the document is changed outside the formatted view, the view shows the new text within one second. The cursor and the selection stay at the same words, if these words are still there, so that the user can go on typing.

    @slow
    Scenario: A line added outside reaches the page
      Given a document with the line "first", open in the formatted view
      When the line "added outside" is added to the document without saving
      Then the page receives the new text within one second

    @slow
    Scenario: A letter typed in one view reaches a second view of the same document
      Given two formatted views of a document with the line "alpha"
      When "L" is typed behind it in the first view
      Then the second page receives the line "alphaL" within one second

    @slow
    Scenario: A file written by another program shows its new text in the window
      Given "alpha" was opened with the installed package
      When another program adds the line "added outside" to the file
      Then the view of the window shows "alpha\nadded outside"

    @slow
    Scenario: A letter typed in one of two views side by side appears in the other
      Given "alpha" was opened with the installed package, in two views side by side
      When "L" is typed behind it in the first one
      Then the second one shows "alphaL"

    @slow
    Scenario: Saving sends nothing to the page
      Given a document with the line "first", open in the formatted view
      When this document and another one are saved
      Then the page receives nothing

    # A save that trims spaces changes several places at once. "\n" is a line end, "·" a space.
    Scenario: A text that changes above and below the cursor leaves it in its place
      Given the formatted view holds the Markdown "a··\nmiddle\nb··"
      When the cursor is placed at "middle^"
      And "XY" is typed
      And the view receives the Markdown "a\nmiddleXY\nb"
      And "Q" is typed
      Then the editor holds the Markdown "a\nmiddleXYQ\nb"
      When "Control+z" is pressed twice
      Then the editor holds the Markdown "a\nmiddle\nb"

    Scenario Outline: New lines at the place of the cursor leave it in its own line
      Given the formatted view holds the Markdown "<before>"
      When the cursor is placed at "<at>"
      And the view receives the Markdown "<after>"
      And "x" is typed
      Then the editor holds exactly "<typed>"

      Examples:
        | before | at   | after     | typed        |
        | a\nb   | ^b   | a\nnew\nb | a\nnew\nxb\n |
        | a      | a\n^ | a\nnew    | a\nnew\nx    |
        | a\nb   | ^b   | new\na\nb | new\na\nxb\n |

    Scenario: Selected text stays selected when a line is added above it
      Given the formatted view holds the Markdown "ab"
      And the text "ab" is selected
      When the view receives the Markdown "new\nab"
      And "x" is typed
      Then the editor holds exactly "new\nx\n"

    # Quoted texts are paragraphs, separated by commas. The cursor is at the end before the change.
    Scenario Outline: The page shows a changed text
      Given the formatted view shows the paragraphs "<before>"
      When it receives the changed paragraphs "<after>"
      Then it shows the paragraphs "<after>"

      Examples:
        | before          | after           |
        | one, two        | one, new, two   |
        | one, two, three | one             |

  Rule: View.MarksAtCursor
    The formatted view hides the signs of a formatting and shows the text as it is meant, for example bold. It also hides a backslash that makes the next sign an ordinary one, as in "\*". The signs appear only where the cursor or the selection is, so that the user can change them: those of a bold word while the cursor is in it or directly beside it, a backslash while the cursor is directly beside it or its sign, the `#` of a heading while it is in this line, those of a code block while it is in the block. If the focus is outside the text, these signs do not appear.

    # The sign of a list item is drawn as a bullet, a number or a tick box. It shows as source only while the cursor is
    # inside the sign itself.

    # In the texts "\n" is a line end. "^" in "at" marks the place of the cursor.
    Scenario Outline: The signs show where the cursor is
      Given the formatted view holds the Markdown "<text>"
      When the cursor is placed at "<at>"
      Then the view shows "<shown>"

      Examples:
        | text                  | at      | shown                 |
        | a **b** c             | ^a     | a b c                 |
        | a **b** c             | **^b   | a **b** c             |
        | a *b* c               | ^a     | a b c                 |
        | a *b* c               | *^b    | a *b* c               |
        | a `b` c               | ^a     | a b c                 |
        | a `b` c               | `^b    | a `b` c               |
        | a ~~b~~ c             | ^a     | a b c                 |
        | a ~~b~~ c             | ~~^b   | a ~~b~~ c             |
        | a [b](u) c            | ^a     | a b c                 |
        | a [b](u) c            | [^b    | a [b](u) c            |
        | # h\n\ntext           | ^text   | h\n\ntext             |
        | # h\n\ntext           | # ^h    | # h\n\ntext           |
        | > q\n\ntext           | ^text   | q\n\ntext             |
        | > q\n\ntext           | > ^q    | > q\n\ntext           |
        | ```\ncode\n```\n\ntext | ^text   | \ncode\n\n\ntext       |
        | ```\ncode\n```\n\ntext | ^code   | ```\ncode\n```\n\ntext |

    # A backslash in code or before a letter is an ordinary sign. One at the end of a line makes a line break.
    Scenario Outline: The backslash of an escaped sign shows where the cursor is
      Given the formatted view holds the Markdown "<text>"
      When the cursor is placed at "<at>"
      Then the view shows "<shown>"

      Examples:
        | text             | at     | shown           |
        | a \* b           | ^a     | a * b           |
        | a \* b           | a ^\*  | a \* b          |
        | a \* b           | a \^*  | a \* b          |
        | a \* b           | a \*^  | a \* b          |
        | a \* b           | ^b     | a * b           |
        | a \*\*b\*\*      | ^a     | a **b**         |
        | a \*\*b\*\*      | \*^b   | a *\*b**        |
        | a **b\*c**       | ^a     | a b*c           |
        | a **b\*c**       | **^b   | a **b*c**       |
        | a [b\]c](u)      | ^a     | a b]c           |
        | # h\*i\n\ntext   | # ^h   | # h*i\n\ntext   |
        | a `b\*c`         | ^a     | a b\*c          |
        | ```\nb\*c\n```\n\na | ^a  | \nb\*c\n\n\na   |
        | a b\c            | ^a     | a b\c           |
        | a·\\nb           | ^a     | a·\\nb          |

    Scenario: A drawn table shows an escaped sign without its backslash
      Given the formatted view holds the Markdown "| a\*b | **c\_d** |\n| --- | --- |\n| `e\*f` | g\h [i\_j] |"
      Then the view shows a table with the cells "a*b, c_d, e\*f, g\h [i_j]"

    # The hidden signs of a list show while the cursor is inside them. "·" is a space.
    Scenario Outline: Text typed inside a hidden list sign keeps its order
      Given the formatted view holds the Markdown "<before>"
      When the cursor is placed at "<at>"
      And "ArrowLeft" is pressed once
      And "Quick" is typed
      Then the editor holds the Markdown "<after>"

      Examples:
        | before | at | after |
        | -·item | ^item | -Quick·item |
        | 1.·item | ^item | 1.Quick·item |
        | -·[·]·item | ^item | -·[·]Quick·item |
        | -·a\n··b | ^b | -·a\n·Quick·b |

    Scenario: Text typed over a selection that ends inside a hidden list sign keeps its order
      Given the formatted view holds the Markdown "-·item"
      When the cursor is placed at "^item"
      And "ArrowLeft" is pressed once
      And "Shift+Home" is pressed once
      And "Quick" is typed
      Then the editor holds the Markdown "Quick·item"

    Scenario: A view without the focus shows no signs
      Given the formatted view holds the Markdown "**b** and `c`"
      Then the view shows "b and c"

    Scenario: A click that moves the mouse by one pixel selects nothing
      Given the formatted view holds the Markdown "a **bold** c"
      When "bold" is clicked while the mouse moves one pixel
      Then nothing is selected
      And the view shows "a **bold** c"

    Scenario Outline: Text in square brackets without an address is no link
      Given the formatted view holds the Markdown "<text>"
      Then the view shows no link

      Examples:
        | text      |
        | > [!NOTE] |
        | [[page]]  |

  Rule: View.TableDrawn
    The formatted view draws a table with rows and columns, so that the user can read it easily. While the cursor or the selection is in the table and the view has the focus, the view shows the Markdown of the table instead, so that the user can edit it. After the user leaves the table, the view draws it again with the new content. If the whole text is selected, every table stays drawn.

    # A table in a list or in a quote is not drawn: it always shows as Markdown.
    # "Source" in the titles is the Markdown of the table.

    Scenario: An opened document shows its table as a table
      Given the formatted view holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter"
      Then the view shows a table with the cells "a, b, 1, 2"

    Scenario: A click on a cell shows the source with the cursor in that cell
      Given the formatted view holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter"
      When the cell "2" is clicked
      Then the view shows no table
      When "0" is typed
      Then the editor holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 20 |\n\nafter"

    Scenario Outline: A table shows the new value after the cursor has left it
      Given the formatted view holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter"
      When the cell "2" is clicked
      And "0" is typed
      And the table is left by "<way>"
      Then the view shows a table with the cells "a, b, 1, 20"

      Examples:
        | way        |
        | click      |
        | arrow down |
        | arrow up   |

    Scenario: Undo of a change in a table shows its source with the cursor in it
      Given the formatted view holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter"
      When the cell "2" is clicked
      And "0" is typed
      And the table is left by "click"
      And the shortcut "Ctrl+Z" is pressed
      Then the view shows no table
      And the editor holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter"
      When the table is left by "click"
      Then the view shows a table with the cells "a, b, 1, 2"

    # Drawn again on the press, the table would move the text away under the mouse.
    Scenario: A click that leaves a table selects nothing, also when the mouse moves
      Given the formatted view holds the Markdown "| a | b |\n| --- | --- |\n| 1 | 2 |\n| r0 | s0 |\n| r1 | s1 |\n| r2 | s2 |\n| r3 | s3 |\n| r4 | s4 |\n| r5 | s5 |\n| r6 | s6 |\n| r7 | s7 |\n| r8 | s8 |\n| r9 | s9 |\n| r10 | s10 |\n\none\n\ntwo\n\nthree\n\nfour"
      When the cell "2" is clicked
      And "two" is clicked while the mouse moves one pixel
      Then nothing is selected
      And the view shows a table with the cells "a, b, 1, 2, r0, s0, r1, s1, r2, s2, r3, s3, r4, s4, r5, s5, r6, s6, r7, s7, r8, s8, r9, s9, r10, s10"

    Scenario: The view draws again after text was dragged
      Given the formatted view holds the Markdown "ab cd"
      And the text "ab" is selected
      When the selected text "ab" is dragged behind "cd"
      And the cursor is placed at the end and " **new** z" is typed
      Then the view shows " cdab new z"

    Scenario Outline: Text typed directly above a table stays
      Given the formatted view holds the Markdown "<before>"
      When the cursor is placed at "<at>"
      And "QRS" is typed
      Then the editor holds the Markdown "<after>"

      Examples:
        | before | at | after |
        | \n¦·a·¦\n¦·-·¦ | ^ | QRS\n¦·a·¦\n¦·-·¦ |
        | x\n\n¦·a·¦\n¦·-·¦ | x\n^ | x\nQRS\n¦·a·¦\n¦·-·¦ |
        | #·h\n¦·a·¦\n¦·-·¦ | h^ | #·hQRS\n¦·a·¦\n¦·-·¦ |

    Scenario: The view draws again after text was dropped on another line
      Given the formatted view holds the Markdown "moved\nmiddle\nlast"
      And the text "moved" is selected
      When the selected text "moved" is dragged behind "middle"
      And the cursor is placed at the end and " **new** z" is typed
      Then the view shows "\nmiddlemoved\nlast new z"

    Scenario: An arrow key goes into a table instead of over it
      Given the formatted view holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter"
      When the cursor is placed at "before^"
      And "ArrowDown" is pressed twice
      Then the view shows no table

    Scenario: Selecting the whole text leaves a table at its start and one at its end drawn
      Given the formatted view holds the Markdown "| a |\n| - |\n| 1 |\n\nbetween\n\n| b |\n| - |\n| 2 |", without a line break at the end
      When the cell "1" is clicked
      Then the view shows a table with the cells "b, 2"
      When the shortcut "Ctrl+A" is pressed
      Then the view shows a table with the cells "a, 1, b, 2"

    Scenario: A new table is drawn after the cursor has left it
      Given the formatted view holds the Markdown "after"
      When the cursor is placed at "after^"
      And the lines "\n\n| c |\n| - |\n| 3 |" are inserted
      And the table is left by "arrow up"
      Then the view shows a table with the cells "c, 3"

    Scenario: A table that cannot be drawn stays source and keeps what was typed
      Given the formatted view holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter"
      And tables cannot be drawn
      When the cursor is placed at "| 2^"
      And "0" is typed
      And the table is left by "click"
      Then the view shows no table
      And the editor holds the Markdown "before\n\n| a | b |\n| --- | --- |\n| 1 | 20 |\n\nafter"

    Scenario: The columns are aligned as the line under the header says
      Given the formatted view holds the Markdown "| a | b |\n| :-- | --: |\n| 1 | 2 |"
      Then the columns of the table are aligned "left, right"

    Scenario: HTML in a cell shows as text
      Given the formatted view holds the Markdown "| <b>x</b> |\n| --- |"
      Then the view shows a table with the cells "<b>x</b>"

  Rule: View.TableClicked
    A click on a letter in a drawn table puts the cursor at exactly this letter, although the view then shows the Markdown of the table instead of the drawing. In the same way the user can drag the mouse to select text, select a word with a double click, and select a line with a triple click. The table stays drawn while the mouse button is down, so that the text does not move away under the mouse.

    # "Press" is the moment when the mouse button goes down, "release" the moment when it goes up.
    # A key pressed while the button is down also ends the drawing.

    Scenario Outline: A letter typed after a click lands where the mouse was
      Given the formatted view holds the Markdown "<table>"
      When the mouse clicks at "<at>"
      And "X" is typed
      Then the editor holds the Markdown "<after>"

      Examples:
        | table                                    | at      | after                                     |
        | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ quick ¦ 2 ¦     | qui^ck  | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ quiXck ¦ 2 ¦     |
        | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ quick ¦ 2 ¦     | ^quick  | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ Xquick ¦ 2 ¦     |
        | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ is **bold** ¦ ¦ | bo^ld   | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ is **boXld** ¦ ¦ |
        | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ one\¦two ¦ 2 ¦  | one¦t^wo | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ one\¦tXwo ¦ 2 ¦  |
        | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ qu\*ick ¦ 2 ¦   | qu*i^ck | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ qu\*iXck ¦ 2 ¦   |

    Scenario Outline: A click into a cell without text puts the cursor into that cell
      Given the formatted view holds the Markdown "<table>"
      When the mouse clicks into the cell <column> of row <row>
      And "X" is typed
      Then the editor holds the Markdown "<after>"

      Examples:
        | table                                    | row | column | after                                     |
        | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ 1 ¦ ¦           | 2   | 2      | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ 1 ¦ X¦           |
        | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ 1 ¦\n¦ 3 ¦ 4 ¦  | 2   | 2      | ¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ 1 ¦X\n¦ 3 ¦ 4 ¦  |

    Scenario Outline: A click with Ctrl, a right click and a tap put the cursor at the same letter
      Given the formatted view holds the Markdown "before\n\n| a |\n| - |\n| quick |"
      When the mouse <press> at "qui^ck"
      And "X" is typed
      Then the editor holds the Markdown "before\n\n| a |\n| - |\n| quiXck |"

      Examples:
        | press                   |
        | clicks with Ctrl        |
        | clicks the right button |
        | is a finger that taps   |

    Scenario: Two taps after each other
      Given the formatted view holds the Markdown "before\n\n| a |\n| - |\n| quick |"
      When the mouse is a finger that taps at "bef^ore"
      And the mouse is a finger that taps at "qui^ck"
      And "X" is typed
      Then the editor holds the Markdown "before\n\n| a |\n| - |\n| quiXck |"

    Scenario: A click beside a table does nothing
      Given the formatted view holds the Markdown "before\n\n| a |\n| - |\n| quick |"
      When the mouse is moved beside the table, to the height of "quick"
      And the button is pressed and released
      Then the view shows a table with the cells "a, quick"
      And the selected Markdown is ""

    Scenario: A key pressed while the button is down
      Given the formatted view holds the Markdown "| a |\n| - |\n| quick |\n\nafter"
      When the button is pressed at "qui^ck"
      And "X" is typed
      And the button is released
      Then the editor holds the Markdown "| a |\n| - |\n| quiXck |\n\nafter"

    Scenario Outline: A drag selects from the letter of the press to that of the release
      Given the formatted view holds the Markdown "above\n\n| a | b |\n| - | - |\n| quick | brown |\n\nbelow"
      When the mouse drags from "<from>" to "<to>"
      Then the selected Markdown is "<selected>"
      And the view shows no table

      Examples:
        | from   | to     | selected                                                     |
        | q^uick | qui^ck | ui                                                           |
        | qui^ck | q^uick | ui                                                           |
        | qui^ck | br^own | ck ¦ br                                                      |
        | ab^ove | qui^ck | ove\n\n¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ qui                           |
        | bel^ow | qui^ck | ck ¦ brown ¦\n\nbel                                          |
        | qui^ck | bel^ow | ck ¦ brown ¦\n\nbel                                          |
        | qui^ck | ab^ove | ove\n\n¦ a ¦ b ¦\n¦ - ¦ - ¦\n¦ qui                           |

    Scenario: A drag past the right side of the table ends at the end of that row
      Given the formatted view holds the Markdown "| a | b |\n| - | - |\n| quick | brown |\n| 3 | 4 |"
      When the button is pressed at "qui^ck"
      And the mouse is moved beside the table, to the height of "quick"
      And the button is released
      Then the selected Markdown is "ck | brown"

    Scenario: Shift and a click extend the selection to the letter
      Given the formatted view holds the Markdown "above\n\n| a |\n| - |\n| quick |"
      When the mouse clicks at "ab^ove"
      And the mouse clicks with Shift at "qui^ck"
      Then the selected Markdown is "ove\n\n| a |\n| - |\n| qui"

    Scenario: A change from outside above the table while the button is down
      Given the formatted view holds the Markdown "above\n\n| a |\n| - |\n| quick |"
      When the button is pressed at "q^uick"
      And the view receives the Markdown "new\nabove\n\n| a |\n| - |\n| quick |"
      And the mouse is moved to "qui^ck"
      And the button is released
      Then the selected Markdown is "ui"

    Scenario: A click into a selection of a view without focus
      Given the formatted view holds the Markdown "above\n\n| a |\n| - |\n| quick |"
      When the mouse clicks at "ab^ove"
      And all of the text is selected
      And the view loses its focus
      And the mouse clicks at "qui^ck"
      And "X" is typed
      Then the editor holds the Markdown "above\n\n| a |\n| - |\n| quiXck |"

    Scenario: A click behind a wrapped line keeps the cursor on that line
      Given a paragraph that wraps, above a table
      When the mouse clicks behind the first line of the paragraph
      Then the cursor is at the height of the mouse

    Scenario Outline: The table stays drawn while the button is down, with the selected letters coloured
      Given the formatted view holds the Markdown "above\n\n| a | b |\n| - | - |\n| quick | one\|two |\n\nbelow"
      When the button is pressed at "<from>"
      And the mouse is moved to "<to>"
      Then the view shows a table with the cells "a, b, quick, one|two"
      And the coloured letters of the table are "<coloured>"
      When the button is released
      Then the view shows no table
      And the coloured letters of the table are ""

      Examples:
        | from   | to       | coloured |
        | q^uick | qui^ck   | ui       |
        | qui^ck | one¦t^wo | ckone¦t  |
        | ab^ove | q^uick   | abq      |
        | bel^ow | one^¦two | ¦two     |

    Scenario Outline: The clicked line stays under the mouse
      Given a table of 200 rows with long links, between paragraphs
      And the row "<row>" of the table is in the middle of the window
      When the mouse clicks at "<at>"
      Then the view shows no table
      And the text "<row>" is within 2 pixels of the height of the mouse

      Examples:
        | row     | at       |
        | word20  | wor^d20  |
        | word120 | wor^d120 |
        | word190 | wor^d190 |

    Scenario Outline: Two and three clicks select where the first one was
      Given the formatted view holds the Markdown "one two\n\n| a | b |\n| - | - |\n| [long](https://example.com/a/very/long/address/that/goes/on) and | quick brown |"
      When the mouse clicks <clicks> times at "<at>"
      Then the selected Markdown is "<selected>"

      Examples:
        | clicks | at      | selected                                                                              |
        | 2      | qui^ck  | quick                                                                                 |
        | 3      | qui^ck  | ¦ [long](https://example.com/a/very/long/address/that/goes/on) and ¦ quick brown ¦ |
        | 2      | t^wo    | two                                                                                   |

    Scenario: A double click in a paragraph right after a click into the table
      Given the formatted view holds the Markdown "one two\n\n| a |\n| - |\n| quick |"
      When the mouse clicks at "qui^ck"
      And the mouse clicks 2 times at "t^wo"
      Then the selected Markdown is "two"

    Scenario Outline: A double click selects the word in the table, also if something else is under the mouse at the second click
      Given the formatted view holds the Markdown "| a | b |\n| - | - |\n| ab0 | c |\n| ab1 | c |\n| ab2 | c |\n| ab3 | c |\n| ab4 | c |\n| ab5 | c |\n\n<list>"
      When the mouse clicks 2 times at "a^b5"
      Then the selected Markdown is "ab5"
      And the editor holds the Markdown "| a | b |\n| - | - |\n| ab0 | c |\n| ab1 | c |\n| ab2 | c |\n| ab3 | c |\n| ab4 | c |\n| ab5 | c |\n\n<list>"

      Examples:
        | list                                   |
        | - [ ] one\n- [ ] two\n- [ ] three      |
        | - one\n- two\n- three\n- four\n- five |

    Scenario: The mouse shakes a little during a double click
      Given the formatted view holds the Markdown "one two\n\n| a | b |\n| - | - |\n| [long](https://example.com/a/very/long/address/that/goes/on) and | quick brown |"
      When the mouse clicks at "qui^ck"
      And the button is pressed for the second time, moved by 3 pixels and released
      Then the selected Markdown is "quick"

    Scenario: After such a double click a button can still be pressed with the keyboard
      Given the formatted view holds the Markdown "| a | b |\n| - | - |\n| ab0 | c |\n| ab1 | c |\n| ab2 | c |\n| ab3 | c |\n| ab4 | c |\n| ab5 | c |\n\n- [ ] one\n- [ ] two\n- [ ] three"
      When the mouse clicks 2 times at "a^b5"
      And Enter is pressed on the button "Bold"
      Then the editor holds the Markdown "| a | b |\n| - | - |\n| ab0 | c |\n| ab1 | c |\n| ab2 | c |\n| ab3 | c |\n| ab4 | c |\n| **ab5** | c |\n\n- [ ] one\n- [ ] two\n- [ ] three"

    Scenario: A drag after a double click selects whole words
      Given the formatted view holds the Markdown "above\n\n| a |\n| - |\n| one two three |"
      When the mouse clicks at "o^ne"
      And the button is pressed for the second time and the mouse moved to "tw^o"
      And the button is released
      Then the selected Markdown is "one two"

    Scenario: A change from outside between the two clicks
      Given the formatted view holds the Markdown "| a |\n| - |\n| quick |"
      When the mouse clicks at "qui^ck"
      And the view receives the Markdown "some fresh words"
      And the second click of a double click lands at "fre^sh"
      Then the selected Markdown is "fresh"

    Scenario: A change from outside makes the text shorter while the button is down
      Given the formatted view holds the Markdown "| a |\n| - |\n| quick |\n| last |"
      When the button is pressed at "q^uick"
      And the view receives the Markdown "| a |\n| - |\n| quick |"
      And the mouse is moved to "las^t"
      And the button is released
      Then the selected Markdown is "uick |\n"

    Scenario: The clicked line stays under the mouse when lines come from outside while the button is down
      Given a table of 200 rows with long links, between paragraphs
      And the row "word120" of the table is in the middle of the window
      When the button is pressed at "wor^d120"
      And 100 lines come from outside above the table
      And the button is released
      Then the text "word120" is within 2 pixels of the height of the mouse

    Scenario: A drag in a selection of a view without focus
      Given the formatted view holds the Markdown "above\n\n| a |\n| - |\n| quick |"
      When the mouse clicks at "ab^ove"
      And all of the text is selected
      And the view loses its focus
      And the mouse drags from "q^uick" to "qui^ck"
      Then the selected Markdown is "ui"

    Scenario: A drag into a table that was far away at the press
      Given a table of three rows far below the first line
      When the button is pressed at "fir^st"
      And the wheel is turned until "quick" is shown
      And the mouse is moved to "qui^ck"
      And the button is released
      Then the selected Markdown ends with "| - |\n| qui"

    Scenario: The browser colours no letters of a table while the button is down, and all of them without the focus
      Given the formatted view holds the Markdown "above\n\n| a |\n| - |\n| quick |\n\nbelow"
      When the theme gives "--vscode-editor-selectionBackground" a colour of its own
      And the button is pressed at "ab^ove"
      And the mouse is moved to "qui^ck"
      Then the browser gives selected letters of the table no colour
      When the mouse is moved to "bel^ow"
      And the button is released
      And the view loses its focus
      Then the text of a table, by the browser has that colour

    @slow
    Scenario: A click and a drag in the window of VS Code
      Given a document with the text "alpha\n\n| a | b |\n| - | - |\n| quick | brown |", opened in the window
      When "X" is typed after a click in the middle of "quick"
      And "Y" is typed after a drag over "row" in "brown"
      Then the table was drawn until each release
      And the saved text is "alpha\n\n| a | b |\n| - | - |\n| quiXck | bYn |"

  Rule: View.ImageDrawn
    The formatted view shows an image as a picture if its file is in the workspace or if the picture itself is written into the text. While the cursor is in the image and the view has the focus, the view shows the Markdown of the image instead, so that the user can edit it. If the picture cannot be loaded, its Markdown stays, so that the user sees which address is wrong.

    # Images from the web are in `Privacy.WebImagesAfterClick`.
    # Only the form ![text](address) on one line becomes a picture, and not in a table. Other forms stay Markdown.
    # If the document is in no workspace, the file has to be in the folder of the document or below it.
    # An address that begins with "/" starts at the folder of the workspace, any other at the folder of the document.

    # EMBEDDED stands for the address of a picture in the text. The document is in the folder "docs"
    # of the workspace; the folder "images" of the workspace holds the pictures.
    Scenario Outline: What the view shows for each kind of image address
      Given the formatted view holds the Markdown "<markdown>"
      Then the view shows <pictures> pictures
      And the view shows "<shown>"
      And opening it has not changed the text "<markdown>"

      Examples:
        | markdown                                      | pictures | shown |
        | ![a](EMBEDDED)                                | 1        |       |
        | a ![b](EMBEDDED "title") c                    | 1        | a ·c  |
        | ![a](../images/40x20.png)                     | 1        |       |
        | ![a](/images/40x20.png)                       | 1        |       |
        | ![a](<../images/képem 40x20.png>)             | 1        |       |
        | ![a](../images/my%20own%2040x20.png)          | 1        |       |
        | ![a](../images/a\_b%2040x20.png)              | 1        |       |
        | [![a](/images/40x20.png)](https://example.com) | 1       |       |
        | # ![a](/images/40x20.png)                     | 1        |       |
        | ![a](/images/40x20.png) ![b](/images/20x40.png) | 2      | ·     |
        | ![a](images/missing.png)                      | 0        | ![a](images/missing.png) |
        | ![a][ref]\n\n[ref]: /images/40x20.png         | 0        | ![a][ref]\n\n[ref]: /images/40x20.png |
        | a <img src='/images/40x20.png'> b             | 0        | a <img src='/images/40x20.png'> b |
        | ![a](http://example.com/40x20.png)            | 0        | ![a](http://example.com/40x20.png) |
        | ![a](file:///c:/40x20.png)                    | 0        | ![a](file:///c:/40x20.png) |
        | ![a](\n/images/40x20.png)                     | 0        | ![a](\n/images/40x20.png) |
        | ![a]()                                        | 0        | ![a]() |
        | ![https://example.com/b.png](/images/40x20.png) | 1      |       |

    @slow
    Scenario Outline: What VS Code shows for an image file
      Given a document in the folder "docs" of the workspace, opened with the installed package
      Then the window shows the image "<address>" as "<shown>"

      Examples:
        | address                 | shown    |
        | near.png                | picture  |
        | ../up.png               | picture  |
        | /images/root.png        | picture  |
        | <../images/képem 1.png> | picture  |
        | later.png               | Markdown |
        | ../../outside.png       | Markdown |

    Scenario Outline: A picture stands in a list and in a quote
      Given the formatted view holds the Markdown "<markdown>"
      Then the view shows 1 pictures

      Examples:
        | markdown                    |
        | - ![a](/images/40x20.png)   |
        | > ![a](/images/40x20.png)   |

    Scenario: The cursor in an image shows its Markdown
      Given the formatted view holds the Markdown "![a](/images/40x20.png)\n\nend"
      When the cursor is placed at "![a^]"
      Then the view shows "![a](/images/40x20.png)\n\nend"
      When the cursor is placed at "en^d"
      Then the view shows 1 pictures

    Scenario: A click on a picture puts the cursor there
      Given the formatted view holds the Markdown "one\n\n![a](/images/40x20.png)\n\nend"
      When the picture is clicked
      Then the view shows "one\n\n![a](/images/40x20.png)\n\nend"

    Scenario: A click below a picture that has loaded reaches the line under the mouse
      Given the formatted view holds the Markdown "![a](/images/40x300.png)\n\none\n\ntwo\n\nthree"
      Then the view shows 1 pictures
      When the end of the line "two" is clicked
      And "x" is typed
      Then the editor holds the Markdown "![a](/images/40x300.png)\n\none\n\ntwox\n\nthree"

    # The second picture is wider than the text, so it is drawn smaller than it is.
    Scenario Outline: A click below a picture that is drawn again reaches the line under the mouse
      Given the formatted view holds the Markdown "![a](/images/<picture>.png)\n\none\n\ntwo\n\nthree\n\nfour"
      Then the view shows 1 pictures
      When the picture is clicked
      Then the view shows 0 pictures
      When the end of the line "one" is clicked
      Then the picture is there again
      When the end of the line "two" is clicked
      And "x" is typed
      Then the editor holds the Markdown "![a](/images/<picture>.png)\n\none\n\ntwox\n\nthree\n\nfour"

      Examples:
        | picture  |
        | 40x300   |
        | 3000x900 |

    Scenario: A picture wider than the text keeps its shape
      Given the formatted view holds the Markdown "![a](/images/3000x900.png)\n\nend"
      Then the view shows 1 pictures
      And the picture is as wide as the text
      And the picture is 10 to 3 in shape

    # DRAWING stands for the address of an SVG in the text that names no width and no height.
    Scenario: A drawing without a size of its own is as wide as the text
      Given the formatted view holds the Markdown "![a](DRAWING)\n\nend"
      Then the view shows 1 pictures
      And the picture is as wide as the text

    Scenario: A drawing without a size of its own follows the window from narrow to wide
      Given a window of 250 by 600 pixels shows the Markdown "![a](/images/100x20.svg)\n\nend"
      Then the view shows 1 pictures
      And the picture is as wide as the text
      When the window is made 1000 by 600 pixels
      Then the picture is still as wide as the text

    Scenario Outline: A picture that arrives while the view is hidden has its own size
      Given the view is hidden while the Markdown "![a](/images/<picture>)\n\none\n\ntwo\n\nthree" arrives
      When the view is shown again
      Then the picture is <width> by <height> pixels
      When the end of the line "two" is clicked
      And "x" is typed
      Then the editor holds the Markdown "![a](/images/<picture>)\n\none\n\ntwox\n\nthree"

      Examples:
        | picture    | width | height |
        | 40x300.png | 40    | 300    |
        | 100x20.svg | 1272  | 254.4  |

    Scenario: A click below a tall drawing that is drawn again reaches the line under the mouse
      Given a window of 400 by 4000 pixels shows the Markdown "![a](/images/100x800.svg)\n\none\n\ntwo\n\nthree\n\nfour"
      Then the view shows 1 pictures
      When the picture is clicked
      Then the view shows 0 pictures
      When the end of the line "one" is clicked
      Then the picture is there again
      When the end of the line "two" is clicked
      And "x" is typed
      Then the editor holds the Markdown "![a](/images/100x800.svg)\n\none\n\ntwox\n\nthree\n\nfour"

    Scenario Outline: Pictures directly side by side are not loaded again and again
      Given the formatted view holds the Markdown "<markdown>"
      Then the view shows <pictures> pictures
      And no picture is loaded again

      Examples:
        | markdown | pictures |
        | ![a](/images/40x20.png)![a](/images/40x20.png)![a](/images/40x20.png) | 3 |
        | ![a](EMBEDDED)![a](EMBEDDED)![a](EMBEDDED) | 3 |
        | ![a](/images/40x20.png)![b](/images/20x40.png)![a](/images/40x20.png)![b](/images/20x40.png)![a](/images/40x20.png) | 5 |

  Rule: View.ImageFollowsFile
    If the file of a shown image changes on the disk, the formatted view shows the new picture within one second, and the user does not have to open the document again. The text that the user is reading does not move while the new picture is loading.

    # This also works for a file that was missing when the document was opened.
    # If the document is in no workspace, Graspmark watches only its folder and the folders that were directly in it
    # when the view was opened.

    Scenario: The text keeps its place when an image file changes
      Given the formatted view holds six pictures, each below a line of text
      When the line "line 4" is scrolled to the top
      Then the line "line 4" does not move when an image file changes

    # At the end of the document: when the text gets shorter for a moment there, the view scrolls up.
    Scenario Outline: The end of a long text keeps its place when an image file changes
      Given a window of 600 by 500 pixels shows 30 long paragraphs above the Markdown "![a](/images/<picture>)\n\nend"
      When the view is scrolled to its end
      Then the line "end" does not move when an image file changes

      Examples:
        | picture      |
        | 1600x900.png |
        | 3000x100.png |
        | 100x20.svg   |

    Scenario Outline: The new picture has another size
      Given the formatted view holds the Markdown "![a](</images/<before> to <after>.png>)\n\nend"
      Then the view shows a picture of "<before>" pixels
      When the image files change
      Then the picture is <width> by <height> pixels

      Examples:
        | before  | after  | width | height |
        | 40x300  | 80x100 | 80    | 100    |
        | 200x100 | 40x300 | 40    | 300    |

    Scenario: An embedded picture stays when an image file changes
      Given the formatted view holds the Markdown "![a](EMBEDDED)\n\nend"
      Then the view shows 1 pictures
      When the image files change
      Then the picture is still there

    @slow
    Scenario Outline: Another program writes the file of an image
      Given a document in the folder "docs" of the workspace, opened with the installed package
      And the window shows the image "<address>" as "<before>"
      When another program writes a new picture into the file of "<address>"
      Then the window shows the new picture of "<address>" within one second

      Examples:
        | address   | before   |
        | near.png  | picture  |
        | later.png | Markdown |

  Rule: View.EnterWorks
    Enter starts a new paragraph, and in a list the next item. Shift+Enter starts a new line in the same paragraph or item. In headings Shift+Enter, and in code blocks, HTML, front matter and tables both keys, only start a new line. Backspace directly behind the sign of a list item or a quote removes the sign. Tab moves a list item one level in, below the item above it, and Shift+Tab moves it back out.

    # Enter in an empty list item ends the list, or goes one level out if the item is inside another one.
    # At the end of a heading that is underlined with "===" or "---", Shift+Enter does the same as Enter.
    # On an empty line both keys add one line. But Enter on the empty last line of a quote ends the quote.
    # If a new item comes into a numbered list, the items below it get new numbers, but not if the list has two or more items and all have the same number.
    # Tab does nothing if there is no item above on the same level.
    # In code blocks, HTML, front matter and tables Backspace removes one character, as usual.
    # Front matter is the block between two lines "---" at the start of a file.

    # In the texts "\n" is a line end, "·" a space and "^" the place of the cursor. "b" is typed after the key.
    Scenario Outline: Enter and Shift+Enter at different places of the text
      Given the formatted view holds the Markdown "<before>"
      When the cursor is placed at "<at>"
      And the key "<key>" is pressed and undone
      Then the editor holds the Markdown "<before>"
      When "<key>" is pressed and "b" is typed
      Then the editor holds the Markdown "<after>"

      Examples:
        | before | at | key | after |
        | a | a^ | Enter | a\n\nb |
        | a | a^ | Shift+Enter | a··\nb |
        | #·h | h^ | Enter | #·h\n\nb |
        | #·h | h^ | Shift+Enter | #·h\nb |
        | Title\n=== | Title^ | Enter | Title\n===\n\nb |
        | Title\n=== | Title^ | Shift+Enter | Title\n===\n\nb |
        | a\n\nc | a\n^ | Enter | a\n\nb\nc |
        | a\n\nc | a\n^ | Shift+Enter | a\n\nb\nc |
        | -·a | a^ | Enter | -·a\n-·b |
        | -·a | a^ | Shift+Enter | -·a··\n··b |
        | *·[x]·a | a^ | Enter | *·[x]·a\n*·[·]·b |
        | -·[x]·a | a^ | Shift+Enter | -·[x]·a··\n··b |
        | -·a\n\n-·c | a^ | Enter | -·a\n\n-·b\n\n-·c |
        | -·a\n··-· | ··-·^ | Enter | -·a\n-·b |
        | -·a\n··-· | ··-·^ | Shift+Enter | -·a\n··-·\nb |
        | -·a\n-· | a\n-·^ | Enter | -·a\n\nb |
        | >·a | a^ | Enter | >·a\n>\n>·b |
        | >·a | a^ | Shift+Enter | >·a··\n>·b |
        | >·a\n>\n>· | \n>\n>·^ | Enter | >·a\n>\nb |
        | >·a\n>\n>· | \n>\n>·^ | Shift+Enter | >·a\n>\n>·\n>·b |
        | 1.·a\n2.·b\n3.·c | a^ | Enter | 1.·a\n2.·b\n3.·b\n4.·c |
        | 1.·a\n1.·c | a^ | Enter | 1.·a\n1.·b\n1.·c |
        | 1.·a\n2.·c | a^ | Shift+Enter | 1.·a··\n···b\n2.·c |
        | ```\n··x\n``` | x^ | Enter | ```\n··x\n··b\n``` |
        | -·a\n\n··```\n··x\n··``` | x^ | Shift+Enter | -·a\n\n··```\n··x\n··b\n··``` |
        | 8.·a\n9.·x\n···-·child | a^ | Enter | 8.·a\n9.·b\n10.·x\n····-·child |
        | 8.·a\n9.·x\n···-·child | x^ | Enter | 8.·a\n9.·x\n10.·b\n····-·child |
        | >·3.·a\n>·4.·b\n\n>·1.·c | b^ | Enter | >·3.·a\n>·4.·b\n>·5.·b\n\n>·1.·c |
        | -·two | ^-·two | Enter | -·\n-·btwo |
        | 1.·two | ^1.·two | Enter | 1.·\n2.·btwo |
        | -·[x]·two | ^-·[x] | Enter | -·[·]·\n-·[x]·btwo |
        | >·one | ^>·one | Enter | >·\n>\n>·bone |
        | 8.·a\n9.·x\n···>·q | a^ | Enter | 8.·a\n9.·b\n10.·x\n····>·q |
        | 8.·a\n9.·x\n···>·q\n10.·y | x^ | Enter | 8.·a\n9.·x\n10.·b\n····>·q\n11.·y |
        | ¦·a·¦\n¦·-·¦\n¦·1·¦ | 1^ | Enter | ¦·a·¦\n¦·-·¦\n¦·1\nb·¦ |
        | ---\nt:·a\n--- | a^ | Enter | ---\nt:·a\nb\n--- |
        | <div>\n··x\n</div> | x^ | Enter | <div>\n··x\n··b\n</div> |
        | ¦·a·¦\n¦·-·¦\n¦·1·¦ | 1^ | Shift+Enter | ¦·a·¦\n¦·-·¦\n¦·1\nb·¦ |
        | ---\nt:·a\n--- | a^ | Shift+Enter | ---\nt:·a\nb\n--- |
        | <div>\n··x\n</div> | x^ | Shift+Enter | <div>\n··x\n··b\n</div> |

    Scenario Outline: Backspace behind a sign removes the sign
      Given the formatted view holds the Markdown "<before>"
      When the cursor is placed at "<at>"
      And "Backspace" is pressed once
      Then the editor holds the Markdown "<after>"

      Examples:
        | before | at | after |
        | -·a    | -·^ | a    |
        | -·[·]·a | ]·^ | a   |
        | >·a    | >·^ | a    |
        | 8.·a\n9.·b\n10.·c\n\t-·child | 9.·^ | 8.·a\nb\n9.·c\n\t-·child |

    # Inside these blocks a sign is text like any other.
    Scenario Outline: Backspace removes one character in code and front matter
      Given the formatted view holds the Markdown "<before>"
      When the cursor is placed at "-·^"
      And "Backspace" is pressed once
      Then the editor holds the Markdown "<after>"

      Examples:
        | before | after |
        | ```\n-·x\n``` | ```\n-x\n``` |
        | ---\n-·x\n--- | ---\n-x\n--- |

    Scenario Outline: Tab indents under the item above, and Shift+Tab takes it back
      Given the formatted view holds the Markdown "<before>"
      When the cursor is placed at "<at>"
      And "Tab" is pressed once
      Then the editor holds the Markdown "<after>"
      When "Shift+Tab" is pressed once
      Then the editor holds the Markdown "<before>"

      Examples:
        | before | at | after |
        | -·a\n-·b | b^ | -·a\n··-·b |
        | 1.·a\n2.·b\n3.·c | b^ | 1.·a\n···1.·b\n2.·c |
        | ab | a^ | ab |

  Rule: View.ToolbarWorks
    Each button of the toolbar changes the Markdown at the cursor or of the selected text, so that the user does not have to know the signs. A second click directly after the first one takes the signs away again, except for headings and for the buttons that insert an image, a table or a line. In front matter, HTML and code blocks the buttons do nothing, because there the signs would only be text. The one exception is the button for code blocks, which also removes a code block. The buttons for bold, italic, struck, link and image also do nothing if the cursor or an end of the selection is inside inline code. The button for links still takes away a link whose text is the code.

    # The sign of a heading goes away with "Paragraph" in the menu of the heading button, not with a second click.
    # In a table the buttons for headings, lists, quotes, code blocks, tables and lines do nothing.
    # The gear on the toolbar has a rule of its own: `View.SettingsButton`.
    # "A-" and "A+" change the size of the text, not the Markdown: `View.TextSizeStep`.

    # In the texts "\n" is a line end, "·" a space and "^" the place of the cursor.
    Scenario Outline: A button writes its Markdown and takes it away again
      Given the formatted view holds the Markdown "<before>"
      And the text "<selected>" is selected
      When the button "<button>" is clicked
      Then the editor holds the Markdown "<after>"
      When the button "<button>" is clicked again
      Then the editor holds the Markdown "<before>"

      Examples:
        | button | before | selected | after |
        | Bold | ab | ab | **ab** |
        | Italic | ab | ab | *ab* |
        | Struck | ab | ab | ~~ab~~ |
        | Code | ab | ab | `ab` |
        | Link | ab | ab | [ab]() |
        | Bullet·list | a\nb | a | -·a\n··b |
        | Numbered·list | a | a | 1.·a |
        | Task·list | a | a | -·[·]·a |
        | Quote | a | a | >·a |
        | Code·block | ab | ab | ```\nab\n``` |

    Scenario Outline: A button changes the text at the cursor
      Given the formatted view holds the Markdown "<before>"
      When the cursor is placed at "<at>"
      And the button "<button>" is clicked
      Then the editor holds the Markdown "<after>"

      Examples:
        | button | before | at | after |
        | Heading·2 | a\nb | b^ | a\n##·b |
        | Paragraph | #·ab | ab^ | ab |
        | Image | ab | ab^ | ab![]() |
        | Line | ab | ab^ | ab\n\n--- |
        | Bold | a | a^ | a**** |
        | Numbered·list | 1.·a\n\nb | b^ | 1.·a\n\n2.·b |
        | Numbered·list | -·a\n··```\n··x\n··```\n-·b | a^ | 1.·a\n···```\n···x\n···```\n-·b |
        | Numbered·list | -·a\n\n··¦·t·¦\n··¦·-·¦ | a^ | 1.·a\n\n···¦·t·¦\n···¦·-·¦ |
        | Bullet·list | 1.·a\n\n···```\n···x\n···``` | a^ | -·a\n\n··```\n··x\n··``` |

    # In front of the signs of a line a button would end the list, the heading, the quote or the table.
    Scenario Outline: With the cursor in front of the signs of a line, a button writes behind them
      Given the formatted view holds the Markdown "<before>"
      When the cursor or the selection is at "<place>"
      And the button "<button>" is clicked
      And "x" is typed
      Then the editor holds the Markdown "<after>"

      Examples:
        | button | before | place | after |
        | Bold | -·c\n\n··d | ^-·c\n\n··d | -·**x**c\n\n··d |
        | Struck | -·c\n\n··d | ^-·c\n\n··d | -·~~x~~c\n\n··d |
        | Italic | #·Title | ^#·Title | #·*x*Title |
        | Code | >·quoted | ^>·quoted | >·`x`quoted |
        | Bold | -·>·a | ^-·>·a | -·>·**x**a |
        | Bold | -·[·]·a | ^-·[·]·a | -·[·]·**x**a |
        | Link | -·c\n\n··d | ^-·c\n\n··d | -·[x]()c\n\n··d |
        | Image | -·c\n\n··d | ^-·c\n\n··d | -·![](x)c\n\n··d |
        | Bold | -·a\n-\n-·c | -·a\n^-\n-·c | -·a\n-·**x**\n-·c |
        | Struck | -·a\n-\n-·c | -·a\n-^\n-·c | -·a\n-·~~x~~\n-·c |
        | Link | # | ^# | #·[x]() |
        | Image | # | ^# | #·![](x) |

    # Such a line begins like an item of a list, but it is none.
    Scenario Outline: In front of signs that are only text, a button writes at the cursor
      Given the formatted view holds the Markdown "<before>"
      When the cursor or the selection is at "<place>"
      And the button "Bold" is clicked
      And "x" is typed
      Then the editor holds the Markdown "<after>"

      Examples:
        | before | place | after |
        | foo\n2.·bar | foo\n^2.·bar | foo\n**x**2.·bar |
        | born·in\n1986.·That | born·in\n^1986.·That | born·in\n**x**1986.·That |

    Scenario: With the cursor in front of a table, a button writes into the first cell
      Given the formatted view holds the Markdown "¦·a·¦·b·¦\n¦·-·¦·-·¦"
      When the cursor or the selection is at "^¦·a·¦·b·¦\n¦·-·¦·-·¦"
      And the button "Bold" is clicked
      And "x" is typed
      Then the editor holds the Markdown "¦·**x**a·¦·b·¦\n¦·-·¦·-·¦"

    Scenario Outline: In front of code or HTML in an item or a quote, a button does nothing
      Given the formatted view holds the Markdown "<text>"
      When the cursor or the selection is at "<place>"
      And the button "Bold" is clicked
      Then the editor holds the Markdown "<text>"

      Examples:
        | text | place |
        | -·```\n··x\n··``` | ^-·```\n··x\n··``` |
        | -·```\n··x\n··``` | -·^```\n··x\n··``` |
        | >·<div> | >·^<div> |
        | ····x | ^····x |

    Scenario Outline: A button works in an empty document
      Given the formatted view holds the Markdown ""
      When the button "<button>" is clicked
      Then the editor holds the Markdown "<after>"

      Examples:
        | button | after |
        | Bold | **** |
        | Bullet·list | -· |
        | Quote | >· |
        | Code·block | ```\n\n``` |

    # The selection starts in the first paragraph and ends behind the last one.
    Scenario Outline: A button leaves the code and the table of a selection alone
      Given the formatted view holds the Markdown "a\n\n```\n··x\n```\n\n|·t·|\n|·-·|\n\nb"
      And all of the text is selected
      When the button "<button>" is clicked
      Then the editor holds the Markdown "<first>\n\n```\n··x\n```\n\n|·t·|\n|·-·|\n\n<last>"

      Examples:
        | button | first | last |
        | Bold | **a** | **b** |
        | Bullet·list | -·a | -·b |
        | Heading·2 | ##·a | ##·b |
        | Quote | >·a | >·b |
        | Code·block | a | b |
        | Link | a | b |
        | Table | a | b |

    Scenario Outline: A button does nothing in front matter, HTML or code
      Given the formatted view holds the Markdown "<text>"
      When the cursor is placed at "x^"
      And the button "<button>" is clicked
      Then the editor holds the Markdown "<text>"

      Examples:
        | text | button |
        | ---\nt:·x\n--- | Bold |
        | ---\nt:·x\n--- | Bullet·list |
        | ---\nt:·x\n--- | Heading·2 |
        | ---\nt:·x\n--- | Quote |
        | ---\nt:·x\n--- | Link |
        | ---\nt:·x\n--- | Image |
        | ---\nt:·x\n--- | Table |
        | ---\nt:·x\n--- | Line |
        | <div>\nx\n</div> | Bold |
        | <div>\nx\n</div> | Bullet·list |
        | <div>\nx\n</div> | Heading·2 |
        | <div>\nx\n</div> | Quote |
        | <div>\nx\n</div> | Link |
        | <div>\nx\n</div> | Image |
        | <div>\nx\n</div> | Table |
        | <div>\nx\n</div> | Line |
        | ```\nx\n``` | Bold |
        | ```\nx\n``` | Bullet·list |
        | ```\nx\n``` | Heading·2 |
        | ```\nx\n``` | Quote |
        | ```\nx\n``` | Link |
        | ```\nx\n``` | Image |
        | ```\nx\n``` | Table |
        | ```\nx\n``` | Line |

    # One "^" is the place of the cursor. The text between two of them is selected.
    Scenario Outline: A button does nothing inside inline code
      Given the formatted view holds the Markdown "<text>"
      When the cursor or the selection is at "<place>"
      And the button "<button>" is clicked
      Then the editor holds the Markdown "<text>"

      Examples:
        | button | text | place |
        | Bold | `ab` | `a^b` |
        | Italic | `ab` | `a^b` |
        | Struck | `ab` | `a^b` |
        | Link | `ab` | `a^b` |
        | Image | `ab` | `a^b` |
        | Bold | `ab` | `^ab^` |
        | Italic | `ab` | `^ab^` |
        | Struck | `ab` | `^ab^` |
        | Link | `ab` | `^ab^` |
        | Image | `ab` | `^ab^` |
        | Bold | x·`ab` | ^x·`a^b` |
        | Italic | x·`ab` | ^x·`a^b` |
        | Struck | x·`ab` | ^x·`a^b` |
        | Link | x·`ab` | ^x·`a^b` |
        | Image | x·`ab` | ^x·`a^b` |
        | Image | [`ab`](u) | [`a^b`](u) |

    Scenario Outline: A button works beside inline code and on all of it
      Given the formatted view holds the Markdown "<before>"
      When the cursor or the selection is at "<place>"
      And the button "<button>" is clicked
      Then the editor holds the Markdown "<after>"

      Examples:
        | button | before | place | after |
        | Bold | `ab` | `ab`^ | `ab`**** |
        | Bold | `ab` | ^`ab`^ | **`ab`** |
        | Bold | **`ab`** | **^`ab`^** | `ab` |
        | Italic | `ab` | ^`ab`^ | *`ab`* |
        | Struck | `ab` | ^`ab`^ | ~~`ab`~~ |
        | Link | `ab` | `ab`^ | `ab`[]() |
        | Link | `ab` | ^`ab`^ | [`ab`]() |
        | Image | `ab` | `ab`^ | `ab`![]() |

    Scenario: The button for links takes away a link whose text is inline code
      Given the formatted view holds the Markdown "[`ab`](u)"
      When the cursor or the selection is at "[`a^b`](u)"
      And the button "Link" is clicked
      Then the editor holds the Markdown "`ab`"

    Scenario Outline: A button that inserts keeps the selected text
      Given the formatted view holds the Markdown "ab"
      And the text "ab" is selected
      When the button "<button>" is clicked
      Then the editor holds the Markdown "<after>"

      Examples:
        | button | after |
        | Image | ![ab]() |
        | Line | ab\n\n--- |
        | Table | ab\n\n¦··¦··¦\n¦·---·¦·---·¦\n¦··¦··¦ |

    Scenario: The table button writes an empty table with the cursor in its first cell
      Given the formatted view holds the Markdown "ab"
      When the cursor is placed at "ab^"
      And the button "Table" is clicked
      And "x" is typed
      Then the editor holds the Markdown "ab\n\n| x |  |\n| --- | --- |\n|  |  |"

    Scenario: A block button does nothing in a table
      Given the formatted view holds the Markdown "| a |\n| - |\n| 1 |"
      When the cursor is placed at "| 1^"
      And the button "Bullet list" is clicked
      Then the editor holds the Markdown "| a |\n| - |\n| 1 |"

    Scenario: Each paragraph of a selection is formatted on its own
      Given the formatted view holds the Markdown "ab\n\ncd"
      And the text "ab\n\ncd" is selected
      When the button "Struck" is clicked
      Then the editor holds the Markdown "~~ab~~\n\n~~cd~~"

    Scenario: Spaces at the edges stay outside the signs
      Given the formatted view holds the Markdown "ab cd"
      And the text "ab " is selected
      When the button "Bold" is clicked
      Then the editor holds the Markdown "**ab** cd"

    Scenario: The focus stays in the text after a button
      Given the formatted view holds the Markdown "a"
      When the cursor is placed at "a^"
      And the button "Italic" is clicked
      And the keyboard types "x"
      Then the editor holds the Markdown "a*x*"

    Scenario: The names in the heading menu do not touch its edge
      Given the formatted view holds the Markdown "a"
      When the button "Heading" is clicked
      Then each name in the heading menu has 12 pixels of room at both sides

  Rule: View.QuoteLinesMarked
    Each line that begins with the `>` of a quote has a bar at its left instead of the `>`, also if the line belongs to a table, HTML or a comment. So the user sees which lines belong to the quote. In the lines with the cursor or the selection, the `>` shows beside the bar.

    # In the texts "\n" is a line end, "·" a space and "¦" the sign "|". "┃" stands for the bar.
    Scenario Outline: Each line of a quote has one bar, whatever the line holds
      Given the formatted view holds the Markdown "<text>"
      When the cursor is placed at "end^"
      Then the lines of the view are "<shown>"

      Examples:
        | text | shown |
        | >·¦·a·¦\n>·¦·-·¦\n>·¦·1·¦\n\nend | ┃¦·a·¦\n┃¦·-·¦\n┃¦·1·¦\n\nend\n |
        | >·<div>\n>·x\n>·</div>\n\nend | ┃<div>\n┃x\n┃</div>\n\nend\n |
        | >·<!--·x\n>·y·-->\n\nend | ┃<!--·x\n┃y·-->\n\nend\n |
        | >·![a\n>·b](c.png)\n\nend | ┃![a\n┃b](c.png)\n\nend\n |
        | >·[a]:\n>·b.md\n\nend | ┃[a]:\n┃b.md\n\nend\n |
        | >·>·¦·a·¦\n>·>·¦·-·¦\n>·>·¦·1·¦\n\nend | ┃¦·a·¦\n┃¦·-·¦\n┃¦·1·¦\n\nend\n |

    Scenario Outline: The sign of the quote shows in the lines with the cursor or the selection
      Given the formatted view holds the Markdown ">·¦·a·¦\n>·¦·-·¦\n>·¦·1·¦"
      When the cursor or the selection is at "<place>"
      Then the lines of the view are "<shown>"

      Examples:
        | place | shown |
        | >·¦·a·¦\n>·¦·-^·¦\n>·¦·1·¦ | ┃¦·a·¦\n┃>·¦·-·¦\n┃¦·1·¦\n |
        | >·¦·^a·¦\n>·¦·-^·¦\n>·¦·1·¦ | ┃>·¦·a·¦\n┃>·¦·-·¦\n┃¦·1·¦\n |

  Rule: View.TableSourceFont
    A table that shows as Markdown, also in a quote or in a list, has letters of equal width, so that columns which are aligned in the Markdown also line up in the view.

    Scenario Outline: The letters of a table that shows as Markdown are equally wide
      Given the formatted view holds the Markdown "<text>"
      When the cursor is placed at "<at>"
      Then the letters "i" and "W" are equally wide

      Examples:
        | text | at |
        | ¦·i·¦·W·¦\n¦·-·¦·-·¦\n\nend | ¦·i^ |
        | >·¦·i·¦·W·¦\n>·¦·-·¦·-·¦\n\nend | end^ |
        | -·x\n\n··¦·i·¦·W·¦\n··¦·-·¦·-·¦\n\nend | end^ |

  Rule: View.StruckAtLineStart
    If the cursor is at the start of a line and nothing is selected, the button "Struck" writes `~~ ~~` with the space selected, and the next typed letter takes the place of the space. Markdown would read `~~~~` there as the start of a code block and show the text below as code. So if the user deletes all text between the signs, the signs go too. Elsewhere in a line the button writes no space.

    # In the texts "\n" is a line end and "·" a space. One "^" is the place of the cursor. The text between two of
    # them is selected.
    Scenario Outline: The space keeps the text below as it is, and the first letter replaces it
      Given the formatted view holds the Markdown "<text>"
      When the cursor or the selection is at "<before>"
      And the user does "<does>"
      Then the editor holds "<after>" with the cursor or the selection there

      Examples:
        | text | before | does | after |
        | \n\nb | ^\n\nb | Struck | ~~^·^~~\n\nb |
        | \n\nb | ^\n\nb | Struck, a | ~~a^~~\n\nb |
        | word | ^word | Struck, a | ~~a^~~word |
        | >· | >·^ | Struck, a | >·~~a^~~ |
        | -· | -·^ | Struck, a | -·~~a^~~ |
        | a\n1.· | a\n1.·^ | Struck, a | a\n1.·~~a^~~ |
        | a\n1.· | a\n1.·^ | Struck | a\n1.·~~^·^~~ |
        | -·>·c | -·>·^c | Struck, a | -·>·~~a^~~c |
        | a·b | a·^b | Struck | a·~~^~~b |
        | ~~b~~·c | ^~~b~~·c | Struck, Struck | ^~~b~~·c |

    Scenario Outline: A second click takes the signs away, and the other buttons keep the space
      Given the formatted view holds the Markdown "\n\nb"
      When the cursor or the selection is at "^\n\nb"
      And the user does "<does>"
      Then the editor holds "<after>" with the cursor or the selection there

      Examples:
        | does | after |
        | Struck, Struck | ^\n\nb |
        | Struck, Ctrl+z | ^\n\nb |
        | Struck, Bold, a | ~~**a^**~~\n\nb |
        | Struck, Bold, Bold, a | ~~a^~~\n\nb |
        | Struck, Bold, Italic, a | ~~***a^***~~\n\nb |
        | Struck, Bold, Struck | **^**\n\nb |

    Scenario Outline: Without text between them, the signs go too
      Given the formatted view holds the Markdown "\n\nb"
      When the cursor or the selection is at "^\n\nb"
      And the user does "<does>"
      Then the editor holds "<after>" with the cursor or the selection there

      Examples:
        | does | after |
        | Struck, Backspace | ^\n\nb |
        | Struck, Delete | ^\n\nb |
        | Struck, a, Backspace | ^\n\nb |
        | Struck, Ctrl+x | ^\n\nb |
        | Struck, ArrowRight, Backspace | ^\n\nb |
        | Struck, ab, Ctrl+Backspace | ^\n\nb |
        | Struck, a, Backspace, Ctrl+z | ~~a^~~\n\nb |

    Scenario: The space between two struck words stays
      Given the formatted view holds the Markdown "~~a~~·~~b~~"
      When the cursor or the selection is at "~~a~~^·^~~b~~"
      And the user does "Struck"
      Then the editor holds "~~a~~^·^~~b~~" with the cursor or the selection there

    Scenario Outline: The signs also go in a table without outer lines and in front of other struck text
      Given the formatted view holds the Markdown "<text>"
      When the cursor or the selection is at "<before>"
      And the user does "Struck, x, Backspace"
      Then the editor holds "<before>" with the cursor or the selection there

      Examples:
        | text | before |
        | a·¦·b\n---·¦·---\nc·¦·d\n\nend | a·¦·b\n---·¦·---\n^c·¦·d\n\nend |
        | ~~b~~·c\n\nend | ^~~b~~·c\n\nend |

    Scenario Outline: Struck text that is dragged away takes no letter with it
      Given the formatted view holds the Markdown "~~word~~·bcd"
      When the cursor or the selection is at "~~^word^~~·bcd"
      And the selected text is dragged from "wo^rd" to "<to>"
      Then the editor holds the Markdown "<after>"

      Examples:
        | to | after |
        | bc^d | ·bcwordd |
        | ~^~ | ~word~~~·bcd |

    # In a code block these signs are text, and in the middle of a line they start no code block.
    Scenario Outline: Elsewhere a deletion takes nothing else away
      Given the formatted view holds the Markdown "<text>"
      When the cursor or the selection is at "<before>"
      And the user does "Backspace"
      Then the editor holds "<after>" with the cursor or the selection there

      Examples:
        | text | before | after |
        | ```\n~~a~~\n``` | ```\n~~a^~~\n``` | ```\n~~^~~\n``` |
        | c·~~a~~ | c·~~a^~~ | c·~~^~~ |
        | <div>\n~~a~~\n</div> | <div>\n~~a^~~\n</div> | <div>\n~~^~~\n</div> |
        | ---\n~~a~~\n--- | ---\n~~a^~~\n--- | ---\n~~^~~\n--- |

    Scenario: Undo gives back signs without text
      Given the formatted view holds the Markdown "~~~~\n\nb"
      When the cursor or the selection is at "~~^~~\n\nb"
      And the user does "a, Ctrl+z"
      Then the editor holds "~~^~~\n\nb" with the cursor or the selection there

    # Such as for Japanese: it writes letters, and can take them back for a moment before it writes the next ones.
    Scenario: The signs stay while an input method composes a word
      Given the formatted view holds the Markdown "~~~~\n\nb"
      When the cursor or the selection is at "~~^~~\n\nb"
      And an input method writes "か" and takes it back
      Then the editor holds the Markdown "~~~~\n\nb"

    Scenario: The signs without text stay if they come from outside
      Given the formatted view holds the Markdown "~~a~~\n\nb"
      When the view receives the Markdown "~~~~\n\nb"
      Then the editor holds the Markdown "~~~~\n\nb"

  Rule: View.SettingsButton
    A click on the gear on the toolbar opens the settings screen of VS Code, and it shows only the settings of Graspmark. So the user does not have to search for them. The document does not change.

    Scenario: A click on the gear asks VS Code for the settings
      Given the formatted view holds the Markdown "a"
      When the button "Settings" is clicked
      Then the page asks for the settings once
      And the editor holds the Markdown "a"

    @slow
    Scenario: The settings screen shows the settings of Graspmark only
      When the gear is clicked with the installed package
      Then the settings screen shows these settings and no other
        | setting                                         |
        | Graspmark › Questions: Ask In File              |
        | Graspmark › Questions: Folder                   |
        | Graspmark › Questions: Diagrams                 |
        | Graspmark › Questions: Sound                    |
        | Graspmark › Questions: Signal                   |
        | Graspmark › Questions: Voice Volume             |
        | Graspmark › Questions: Sound File               |
        | Graspmark › Questions: Wake Sound File          |
        | Graspmark › Questions: Handoff Sound File       |
        | Graspmark › Questions: Handoff Wake Sound File  |
        | Graspmark › View: Toolbar                       |
        | Graspmark › View: Font Size Source              |
        | Graspmark › View: Font Size                     |
        | Graspmark › View: Keyword Style                 |
        | Graspmark › Work: Status Bar                    |

  Rule: View.ToolbarHidden
    The user can hide the toolbar of the formatted view with the button "Hide toolbar" at its right end. Then a small button "Show toolbar" floats over the text in the lower right corner and brings the toolbar back. The command "Show or hide the toolbar" does the same. VS Code keeps the choice in a setting, and it holds for all files, also after a restart.

    # In these examples the test takes the place of VS Code: it answers a click with the new value of the setting.
    # "^" marks the place of the cursor.

    Scenario: The toolbar is in view when nothing was set
      Given the formatted view holds the Markdown "a"
      Then the toolbar is in view
      And no button floats over the text

    Scenario: "Hide toolbar" takes the toolbar away
      Given the formatted view holds the Markdown "one\ntwo"
      When the cursor is placed at "tw^o"
      Then the button "Hide toolbar" is at the right end of the toolbar
      When the button "Hide toolbar" is clicked
      Then the toolbar is not in view
      And only "Show toolbar" floats over the text, 12 pixels from the lower right corner
      When "x" is typed
      Then the editor holds the Markdown "one\ntwxo"

    Scenario: "Show toolbar" brings the toolbar back
      Given the toolbar is hidden and the view holds the Markdown "one\ntwo"
      When the cursor is placed at "tw^o"
      And the button "Show toolbar" is clicked
      Then the toolbar is in view
      And no button floats over the text
      When "x" is typed
      Then the editor holds the Markdown "one\ntwxo"

    Scenario: The line of the cursor stays in view when the toolbar comes back
      Given the toolbar is hidden and the view holds 100 lines, with a scroll bar of 20 pixels
      And the cursor is in the lowest line of the view
      When the button "Show toolbar" is clicked
      Then the toolbar is in view
      And the line of the cursor is still in view

    Scenario: A view that opens with the toolbar hidden never shows it
      Given the toolbar is hidden and the view holds the Markdown "a"
      Then no toolbar was in the page at any moment
      And only "Show toolbar" floats over the text, 12 pixels from the lower right corner

    Scenario: The button is above the bar while the countdown runs
      Given the toolbar is hidden and a question file is open
      When the button "Send" is clicked
      Then the bar counts down
      And only "Show toolbar" floats over the text, 12 pixels above the bar

    Scenario: The button is left of the scroll bar, and the last line is above the button
      Given the toolbar is hidden and the view holds 100 lines, with a scroll bar of 20 pixels
      When the cursor is placed at the end of the text
      Then the last line is above the button "Show toolbar"
      And only "Go to top" and "Show toolbar" float over the text, 12 pixels from the lower right corner

    Scenario Outline: The text gets the focus when the pressed button goes away
      Given the formatted view holds the Markdown "a"
      When the buttons "<buttons>" are pressed with the Enter key
      And the keyboard types "x"
      Then the editor holds the Markdown "xa"

      Examples:
        | buttons                       |
        | Hide toolbar                  |
        | Hide toolbar and Show toolbar |

    Scenario: The pressed button goes away while the focus is outside the view
      Given the formatted view holds the Markdown "a"
      When the button "Hide toolbar" has the focus, and the focus goes to the command palette
      And the toolbar is hidden from there
      And the focus comes back to the view
      And the keyboard types "x"
      Then the editor holds the Markdown "xa"

    # The next three examples run in a real VS Code, with two views of one document side by side.

    @slow
    Scenario: "Hide toolbar" takes the toolbar away in all views
      Given two views of one document, opened with the installed package
      When "Hide toolbar" is clicked in one of them
      Then neither view has the toolbar, and each has the button "Show toolbar"
      And the setting of the toolbar is false

    @slow
    Scenario: The command brings the toolbar back in all views
      Given two views of one document in VS Code, with the toolbar hidden
      When the command "Graspmark: Show or hide the toolbar" is run
      Then both views have the toolbar, and neither has the button "Show toolbar"

    @slow
    Scenario: The setting cannot be written
      Given two views of one document in VS Code, and a settings file with a syntax error
      When "Hide toolbar" is clicked in one of them
      Then both views have the toolbar, and neither has the button "Show toolbar"
      And VS Code shows a message that says 'the setting "graspmark.view.toolbar" could not be written'

  Rule: View.ShortcutsWork
    The user can format text with the keyboard: each shortcut in the example tables of this rule in `View.feature` makes the change that stands beside it. While the focus is in the text, these keys belong to the formatted view and not to VS Code. For example, Ctrl+B makes the text bold and does not hide the side bar. Ctrl+Shift+V pastes only the text from the clipboard, without its formatting.

    # Texts are Markdown. The cursor is at the end of the last line with text.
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
        | Ctrl+Shift+B     | ab               | - ab             |
        | Ctrl+Shift+N     | ab               | 1. ab            |
        | Tab              | * one\n* two     | * one\n  * two   |
        | Shift+Tab        | * one\n  * two   | * one\n* two     |
        | Ctrl+Enter       | - [ ] ab         | - [x] ab         |
        | Ctrl+Enter       | - [x] ab         | - [ ] ab         |
        | Ctrl+2           | cd\nab           | cd\n## ab        |
        | Ctrl+1           | Title\n===       | # Title          |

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
        | Ctrl+Shift+X | ~~ab~~ |

    @slow
    Scenario: Ctrl+B in VS Code makes the text bold and leaves the side bar
      Given a document with the line "alpha", opened with the installed package
      When all of its line is selected and "Ctrl+B" is pressed
      Then the file holds the line "**alpha**"
      And the side bar of VS Code is still there

    Scenario: The shortcut for plain paste asks the host to paste
      Given the formatted view holds the Markdown "ab"
      When the shortcut "Ctrl+Shift+V" is pressed
      Then the editor holds the Markdown "ab"
      And the page has asked the host for a "plainPaste"

    @slow
    Scenario: Ctrl+Shift+V in VS Code pastes only the text
      Given a text with formatting on the clipboard: "bold text" from "<b>bold</b> <i>text</i>"
      When "Ctrl+Shift+V" is pressed at the end of "alpha" in VS Code, and the document is saved
      Then the pasted file holds the line "alphabold text"

  Rule: View.VsCodeShortcuts
    Some shortcuts of VS Code have two parts and begin with Ctrl+K, for example Ctrl+K, then Z for Zen Mode. They also work in the formatted view: the key after Ctrl+K goes only to VS Code and is not typed into the text, also if VS Code has no shortcut for it. If no second key follows within 5 seconds, typing works as usual.

    Scenario Outline: Keys after Ctrl+K
      Given the formatted view holds the Markdown "ab"
      And the cursor is at its end
      When the keys "<keys>" are pressed one after the other
      Then the editor holds the Markdown "<after>"
      And VS Code gets the keys "<keys>"

      # VS Code has no shortcut with Ctrl+K, then Q.
      Examples:
        | keys              | after |
        | Ctrl+K            | ab    |
        | Ctrl+K, z         | ab    |
        | Ctrl+K, q         | ab    |
        | Ctrl+K, Enter     | ab    |
        | Ctrl+K, Backspace | ab    |
        | Ctrl+K, Ctrl+B    | ab    |
        | Ctrl+K, Shift+z   | ab    |
        | Ctrl+K, z, z      | abz   |

    # AltGr counts as Ctrl and Alt together. With K it writes a letter on some keyboards.
    Scenario Outline: Other keys with K are no first part
      Given the formatted view holds the Markdown "ab"
      And the cursor is at its end
      When the keys "<keys>" are pressed one after the other
      Then the editor holds the Markdown "abz"

      Examples:
        | keys            |
        | Ctrl+Alt+K, z   |
        | Ctrl+Shift+K, z |

    # The clock of the test loses up to a second before it stops.
    Scenario Outline: The time for the second key is 5 seconds
      Given the formatted view holds the Markdown "ab"
      And the cursor is at its end
      When the keys "Ctrl+K" are pressed one after the other
      And "<seconds>" seconds pass before "z" is typed
      Then the editor holds the Markdown "<after>"

      Examples:
        | seconds | after |
        | 3       | ab    |
        | 6       | abz   |

    Scenario: The focus leaves the text after Ctrl+K
      Given the formatted view holds the Markdown "ab"
      And the cursor is at its end
      When the keys "Ctrl+K" are pressed one after the other
      And the text loses the focus and gets it back before "z" is typed
      Then the editor holds the Markdown "abz"

    @slow
    Scenario: Ctrl+K, then Z in VS Code
      Given a document with the line "alpha", open in VS Code in the formatted view
      When Ctrl+K and then Z is pressed
      Then VS Code is in Zen Mode
      And the view still shows "alpha"

  Rule: View.FocusReturns
    The text has the focus again as soon as VS Code gives it back to the formatted view, for example after the command palette, when Zen Mode starts or ends, or after "Cancel" at the question whether to save. The cursor is where it was, so the user can go on typing without a click. If a button of the view had the focus, that button gets it back. If the button is gone by then, the text gets the focus.

    Scenario: The text had the focus
      Given the formatted view holds the Markdown "ab"
      And the cursor is at its end
      When VS Code takes the focus from the view and gives it back
      And "c" is typed without a click
      Then the editor holds the Markdown "abc"

    Scenario: A button had the focus
      Given the formatted view holds the Markdown "ab"
      And the button "Bold" has the focus
      When VS Code takes the focus from the view and gives it back
      Then the focus is on the button "Bold"

    Scenario: The button with the focus is gone
      Given the formatted view holds the Markdown "a"
      And the button "Hide toolbar" has the focus
      When VS Code takes the focus from the view
      And the toolbar is hidden from there
      And VS Code gives the focus back to the view
      And "x" is typed without a click
      Then the editor holds the Markdown "xa"

    # A view that opens must not take the focus, for example from the Explorer.
    Scenario: Nothing in the view had the focus yet
      Given the formatted view holds the Markdown "ab"
      When VS Code gives the focus to the view for the first time
      Then nothing in the view has the focus

    @slow
    Scenario Outline: Typing goes on in VS Code
      Given the cursor is at the end of "alpha" in VS Code in the formatted view
      When "<what happens>" and "x" is typed without a click
      Then the view in VS Code shows "alphax"

      Examples:
        | what happens                             |
        | Zen Mode starts                          |
        | Zen Mode ends                            |
        | the command palette is opened and closed |

    @slow
    Scenario: Typing goes on after "Cancel" at the question whether to save
      Given "x" was typed behind the line "alpha" in the "formatted view" and not saved
      When the user switches with "Shift+Alt+V", answers "Cancel" and types "y" without a click
      Then the "formatted view" shows "alphaxy"

    # An empty tab holds the group open during the question, and closes after it.
    @slow
    Scenario: Typing goes on after "Cancel" for the only tab of a group
      Given two tab groups, and "x" was typed behind the line "alpha" in the formatted view of the right one
      When the button in the right group is clicked, the answer is "Cancel" and "y" is typed without a click
      Then the formatted view in the right group shows "alphaxy"

  Rule: View.ThemeColours
    The formatted view uses the colours of the VS Code theme for the text, the cursor, the selection and the buttons of the toolbar. So these stay visible in a light and in a dark theme.

    # The library of the editor has colours of its own, made for a light theme. In a dark theme the user could not see them.
    Scenario Outline: A colour of the theme reaches the view
      Given the formatted view holds the Markdown "a"
      When the theme gives "<variable>" a colour of its own
      Then the <part> has that colour

      Examples:
        | part           | variable                         |
        | cursor         | --vscode-editorCursor-foreground |
        | text           | --vscode-editor-foreground       |
        | toolbar button | --vscode-editor-foreground       |

    Scenario Outline: Selected letters have the same colour in the text and in a drawn table
      Given the formatted view holds the Markdown "a\n\n| b |\n| - |\n| c |"
      When the theme gives "--vscode-editor-selectionBackground" a colour of its own
      Then the <part> has that colour

      Examples:
        | part                     |
        | selected text            |
        | selected text of a table |

  Rule: View.GoToTop
    While the first line is out of view, the button "Go to top" shows. One click shows the first line and puts the cursor at its start.

    # A long text: the heading "# Round 1" and 100 short lines, "line 1" to "line 100".

    Scenario: "Go to top" leads to the first line
      Given the formatted view holds a long text
      Then the button "Go to top" does not show
      When the view is scrolled to its end
      Then the button "Go to top" shows
      When the button "Go to top" is clicked
      Then the line "# Round 1" is in view
      And the button "Go to top" does not show
      When "x" is typed
      Then the first line is "x# Round 1"

    Scenario: The text gets the focus when "Go to top" goes away
      Given the formatted view holds a long text
      When the view is scrolled to its end
      Then the button "Go to top" shows
      When the button "Go to top" is pressed with the Enter key, and "x" is typed
      Then the first line is "x# Round 1"

  Rule: View.TopChangeFlashes
    If another program changes the first line or the first `# ` heading while the first line is out of view, "Go to top" flashes three times and stays marked until the user sees the first line.

    Scenario Outline: A change from outside at the top
      Given the formatted view holds a long text, begun with "<start>"
      When the view is scrolled to its end
      And another program changes "<before>" to "<after>"
      Then the button "Go to top" asks to be pressed
      When the button "Go to top" is clicked
      Then the button "Go to top" does not show
      When the view is scrolled to its end again
      Then the button "Go to top" does not ask to be pressed

      Examples:
        | start                  | before    | after     |
        | # Round 1              | # Round 1 | # Round 2 |
        | waiting\n\n# Round 1    | # Round 1 | # Round 2 |
        | waiting\n\n# Round 1    | waiting   | answered  |

    Scenario: A second change flashes again
      Given the formatted view holds a long text
      When the view is scrolled to its end
      And another program changes "# Round 1" to "# Round 2"
      Then the button "Go to top" flashes
      And the flashes have ended
      When another program changes "# Round 2" to "# Round 3"
      Then the button "Go to top" flashes again

    Scenario: The user's own words at the top
      Given the formatted view holds a long text
      When "x" is typed
      And the view is scrolled to its end
      Then the button "Go to top" shows
      And the button "Go to top" does not ask to be pressed

  Rule: View.NewTextReached
    After the text was changed outside this view, the button "Go to new text" shows. Each click goes to the next changed place and marks it for 2 seconds. After the last place it starts again. A new round removes the button. The tick of "Send" is no new text.

    Scenario: Each click goes to the next changed place
      Given the formatted view holds a long text
      When another program changes "line 30" to "first news"
      And another program changes "line 80" to "second news"
      And the button "Go to new text" is clicked
      Then the line "first news" is in view and marked
      When the button "Go to new text" is clicked again
      Then the line "second news" is in view and marked
      When the button "Go to new text" is clicked a third time
      Then the line "first news" is in view and marked once more

    Scenario Outline: A change that is no new text
      Given the formatted view holds a long text, begun with "<start>"
      When another program changes "<before>" to "<after>"
      Then the button "Go to new text" does not show

      Examples:
        | start                                          | before                                   | after                                    |
        | # Round 1\n\n- [ ] ok <!-- graspmark:send -->   | - [ ] ok                                 | - [x] ok                                 |
        | # Round 1                                      | line 30                                  | line 30                                  |
        | waiting\n\n# Round 1                            | waiting                                  | answered                                 |
        | # Round 1                                      | # Round 1                                | # Round 2                                |
        | # Round 1                                      | line 30                                  | \n\nline 30                               |
        | # Round 1                                      | \nline 30\n                               | \n                                       |

    Scenario: A changed line that was joined with the line before it
      Given the formatted view holds a long text
      When another program changes "line 30" to "news"
      And the button "Go to new text" is clicked
      And the Backspace key is pressed twice
      And the button "Go to new text" is clicked again
      Then the line "line 29news" is in view and marked

    Scenario: New text that begins with an empty line
      Given the formatted view holds a long text
      When another program changes "line 30" to "\n\n\nfresh words"
      And the button "Go to new text" is clicked
      Then the line "fresh words" is in view and marked

    Scenario: A new round that is written in two steps
      Given the formatted view holds a long text
      When the view is scrolled to its end
      And another program changes "# Round 1" to "# Round 2"
      And another program changes "line 80" to "a new question"
      Then the button "Go to top" asks to be pressed
      And the button "Go to new text" does not show

    Scenario: The user's own typing
      Given the formatted view holds a long text
      When "x" is typed
      Then the button "Go to new text" does not show

  Rule: View.TextSizeSource
    The text of the formatted view has the size of the code editor. The user can choose that the formatted view has a size of its own.

    Scenario Outline: The size comes from the chosen source
      Given the source of the text size is "<source>", the code editor has "<editor>" and the own size is "<own>"
      Then the formatted view of a document gets "<size>" pixels

      Examples:
        | source    | editor | own | size |
        | editor    | 18     | 12  | 18   |
        | graspmark | 18     | 12  | 12   |
        | editor    | 0      | 12  | 14   |
        | editor    | 200    | 12  | 100  |
        | editor    | abc    | 12  | 14   |

    Scenario: The page shows the size that it gets
      Given the formatted view holds the Markdown "a"
      When the host tells the text size 21
      Then the text is 21 pixels high

  Rule: View.TextSizeStep
    Ctrl with the mouse wheel, and the buttons "A-" and "A+", make the text 1 pixel smaller or larger, between 8 and 40 pixels. All formatted views follow. With the size of the code editor, the code editors change too.

    Scenario Outline: One step
      Given the code editor has the text size "<before>"
      When the size is stepped "<direction>"
      Then the formatted view of a document gets "<after>" pixels

      Examples:
        | before | direction | after |
        | 14     | up        | 15    |
        | 14     | down      | 13    |
        | 40     | up        | 40    |
        | 8      | down      | 8     |
        | 45     | up        | 45    |
        | 45     | down      | 44    |
        | 39.5   | up        | 40    |

    Scenario Outline: A step writes the value that counts
      Given the code editor has the text size 16 at "<levels>"
      When the size is stepped "up"
      Then the value 17 is written to "<written>"

      Examples:
        | levels                                    | written                      |
        | defaultValue                              | globalValue                  |
        | globalValue, workspaceValue               | workspaceValue               |
        | workspaceFolderValue, globalLanguageValue | globalLanguageValue          |
        | defaultLanguageValue                      | globalLanguageValue          |

    @slow
    Scenario: A step and a reset in a folder that has its own size
      Given a folder with the text size 20, while the user has 16, opened with the installed package
      Then the text size was as follows
        | after             | text | user | folder |
        | the file is opened | 20  | 16   | 20     |
        | "A+"              | 21   | 16   | 21     |
        | "Reset text size" | 16   | 16   |        |
        | a change by hand  | 19   | 19   |        |

    Scenario: Each open view gets the new size
      Given the code editor has the text size "14"
      When the size is stepped "up"
      Then the second view got the size "15" at last

    Scenario: A step in one folder leaves the size of another folder alone
      Given each of two documents has the size 16 in a folder of its own
      And the writing of the settings takes a while
      When the size is stepped "up" in the first document, and the second is looked at during the write
      Then the second document had "16" pixels

    Scenario: A refused write is reported again after 10 seconds
      Given the code editor has the text size "14"
      And the settings cannot be written
      When the size is stepped "up" after "0", "5" and "11" seconds
      Then "2" messages about the text size were shown

    Scenario: The buttons ask for a step in a text that can only be read
      Given the formatted view can only be read and holds the Markdown "a"
      When the button "A+" is clicked
      Then the page asked for the steps "1"

    Scenario Outline: A tick box has the size of the text
      Given the formatted view holds the Markdown "- [ ] a"
      When the size changes to "<size>"
      Then the tick box is "<size>" pixels wide

      Examples:
        | size |
        | 14   |
        | 28   |

    Scenario Outline: The top of a long text stays in place
      Given the formatted view holds a long text with the size "<from>", scrolled to "<part>" percent
      When the size changes to "<to>"
      Then the paragraph at the top is the same, or one of the next 3

      Examples:
        | from | to | part |
        | 14   | 13 | 95   |
        | 30   | 14 | 50   |

    Scenario: A size that the page had already adds no style rules
      Given the formatted view holds the Markdown "a"
      When the size changes to "21"
      And the size changes to "14"
      Then changing between "21" and "14" again adds no style rules

    Scenario: Many fast steps never make the text jump back
      Given the code editor has the text size "14"
      And the writing of the settings takes a while
      When the size is stepped "up" 3 times while the first write runs
      Then the view got these sizes: 15, 16, 17, 17
      And the values 15 and 17 were written

    Scenario: A write that is refused
      Given the code editor has the text size "14"
      And the settings cannot be written
      When the size is stepped "up" 3 times while the first write runs
      Then one message about the text size is shown
      And the formatted view of a document gets "14" pixels

    Scenario Outline: The wheel with Ctrl asks for a step
      Given the formatted view holds the Markdown "a"
      When the wheel is turned by "<delta>" over the text, "<times>" times, with the key "<key>"
      Then the page asked for the steps "<steps>"

      Examples:
        | delta | times | key     | steps |
        | -100  | 1     | Control | 1     |
        | 100   | 1     | Control | -1    |
        | -120  | 2     | Control | 1 1   |
        | -20   | 3     | Control | 1     |
        | -20   | 2     | Control |       |
        | -100  | 1     | Shift   |       |

    Scenario: The buttons ask for a step
      Given the formatted view holds the Markdown "a"
      When the button "A+" is clicked
      And the button "A-" is clicked
      Then the page asked for the steps "1 -1"
      And the editor holds the Markdown "a"

    Scenario: A click lands on its line after a new size in a short text
      Given the formatted view holds the Markdown "one\n\ntwo\n\nthree"
      When the host tells the text size 30
      When the end of the line "three" is clicked
      And "!" is typed
      Then the editor holds the Markdown "one\n\ntwo\n\nthree!"

  Rule: View.TextSizeReset
    "Reset text size" takes away the size that counts now. Then the next one counts: for example the user's after the one of the workspace, and the default size if there is no other.

    Scenario Outline: Reset takes one value away
      Given the code editor has the user's size "<user>" and the workspace's size "<workspace>"
      When the text size is reset
      Then the formatted view of a document gets "<size>" pixels

      Examples:
        | user | workspace | size |
        | 18   |           | 14   |
        | 18   | 20        | 18   |

    Scenario: Reset of the own size
      Given the source of the text size is "graspmark", the code editor has "18" and the own size is "20"
      When the text size is reset
      Then the formatted view of a document gets "14" pixels
