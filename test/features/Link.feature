Feature: Link
  # - Address: where a link leads. The formatted view hides it, unless the cursor is in the link.
  # - Hint: the small text that the browser shows while the mouse rests on something.
  # - "Asks for": the formatted view asks VS Code to open this address. Here a test stands in for VS Code.
  # - Definition: a line such as `[x]: b.md`, which gives the address for the label "x".
  #
  # - Tab group: VS Code can show several groups of tabs side by side. One tab of each group is in front.
  # - Workspace: the folder that is open in VS Code. The Explorer of VS Code shows its files and folders.
  #
  # The examples with `@slow` run in VS Code with the installed package. In their lists of tabs, "[b.md]" is a tab that
  # is in front, and "¦" stands between two tab groups. "Shows" means the first line in the window. The formatted view
  # hides the `#` of a heading.
  #
  # In the texts "\n" stands for a line end, "·" for a space, "¦" for the sign "|", and "^" for the
  # place of the mouse or the cursor.

  Rule: Link.CtrlClickOpens
    Ctrl+click on a link opens it and does not put the cursor into the link. The cursor stays where it was, unless the link leads to a place in the same document. A click without Ctrl opens nothing and puts the cursor into the link, so that the user can edit it.

    Scenario: Ctrl+click opens the link and leaves the cursor in its place
      Given the formatted view holds the Markdown "one\n\n[a](b.md)"
      When the cursor is placed at "on^e"
      And the user clicks at "^a" with "Control"
      Then the view asks for "b.md"
      And the cursor is still at "on^e"
      And the view shows "one\n\na"

    Scenario: A click without Ctrl shows the Markdown of the link and opens nothing
      Given the formatted view holds the Markdown "one\n\n[ab](c.md)"
      When the user clicks at "a^b"
      Then the view asks for nothing
      And the view shows "one\n\n[ab](c.md)"
      When "X" is typed
      Then the editor holds the Markdown "one\n\n[aXb](c.md)"

    Scenario Outline: Ctrl+click asks for the address that the Markdown means, in the text and in a table
      Given a document with "<link>" in its text and in a table
      When the user clicks with Ctrl at "<at>", first in the text and then in the table
      Then the view asks for "<address>" twice
      And the table is still drawn

      Examples:
        | link                                           | at                     | address               |
        | [a](b.md)                                      | ^a                     | b.md                  |
        | [a](<b·c.md>)                                  | ^a                     | b c.md                |
        | <https://a.example>                            | https://a^.example     | https://a.example     |
        | https://a.example                              | https://a^.example     | https://a.example     |
        | www.a.example                                  | www.a^.example         | http://www.a.example  |
        | [https://a.example](b.md)                      | https://a^.example     | b.md                  |
        | [https://a.example]                            | https://a^.example     | https://a.example     |
        | [is·**bold**](b.md)                            | bo^ld                  | b.md                  |
        # The hint shows it as `x%5By%5D`, but this is the address.
        | [a](<x[y].md>)                                 | ^a                     | x[y].md               |

    Scenario Outline: Ctrl+click asks for the address of a link with a label
      Given the formatted view holds the Markdown "[see][x]\n\n<definitions>"
      When the user clicks at "^see" with "Control"
      Then the view asks for "<address>"

      Examples:
        | definitions               | address |
        | [x]: b.md                 | b.md    |
        | [x]: one.md\n[x]: two.md | one.md  |

    Scenario: Ctrl+click on a link whose Markdown shows
      Given the formatted view holds the Markdown "[ab](c.md)"
      When the cursor is placed at "[a^b](c.md)"
      And the user clicks at "c^.md" with "Control"
      Then the view asks for "c.md"
      And the cursor is still at "[a^b](c.md)"

    # What has no hint opens nothing. A link without an address has none, see Link.HintShown.
    Scenario Outline: Ctrl+click on something else opens nothing
      Given the formatted view holds the Markdown "<markdown>"
      When the user clicks at "<at>" with "Control"
      Then the view asks for nothing

      Examples:
        | markdown                                                   | at                  |
        | some·text·and·[a](b.md)                                    | so^me               |
        | [x]·is·no·link                                             | [^x]                |
        | ~~~\nhttps://a.example\n~~~                              | https://a^.example  |
        | ---\nsee:·https://a.example\n---\n\ntext               | https://a^.example  |
        | [x]:·https://a.example                                     | https://a^.example  |
        | [see]()                                                    | s^ee                |
        | note[^1]\n\n[^1]:·b.md                                   | ^1                  |
        | [see](<>)                                                  | s^ee                |
        | -·¦·https://a.example·¦\n··¦·-·¦                          | https://a^.example  |
        | one\n\n¦·[see][x]·¦\n¦·-·¦\n\n[x]:·b.md               | s^ee                |

    Scenario: Ctrl+click to the right of a link at the end of its line opens nothing
      Given the formatted view holds the Markdown "[a](b.md)\n\nmore"
      When the user clicks with Ctrl 40 pixels to the right of "a^"
      Then the view asks for nothing

    Scenario Outline: The button has to go up on the same link
      Given the formatted view holds the Markdown "[one](b.md) and [two](b.md)"
      When the button is pressed at "o^ne" with Ctrl and released at "<at>"
      Then the view asks for nothing
      And nothing is selected

      Examples:
        | at    |
        | a^nd  |
        | tw^o  |

    Scenario: Ctrl+click on the box of a web image in a link does not load the image
      Given the formatted view holds the Markdown "[![p](https://a.example/p.png)](b.md)"
      When the user clicks at "a^.example" with "Control"
      Then the view asks for "b.md"
      And the image is not loaded

    Scenario Outline: Other keys and buttons open nothing
      Given the formatted view holds the Markdown "[ab](c.md)"
      When the user clicks the <button> button at "a^b" with "<keys>"
      Then the view asks for nothing

      Examples:
        | button | keys          |
        | left   | Control+Alt   |
        | left   | Control+Shift |
        | left   | Meta          |
        | right  | Control       |
        | middle | Control       |

    Scenario: A right click with Ctrl puts the cursor into the link, as it does elsewhere
      Given the formatted view holds the Markdown "one\n\n[ab](c.md)"
      When the cursor is placed at "on^e"
      And the user clicks the right button at "a^b" with "Control"
      Then the view shows "one\n\n[ab](c.md)"

    Scenario: A double click with Ctrl opens the link once
      Given the formatted view holds the Markdown "one\n\n[ab](c.md)"
      When the cursor is placed at "on^e"
      And the user double-clicks with Ctrl at "a^b"
      Then the view asks for "c.md"
      And the cursor is still at "on^e"

    # While the button is down no drawing changes, and only a key or the release ends that.
    Scenario: After Ctrl+click the editor does not believe that the button is still down
      Given the formatted view holds the Markdown "one\n\n[ab](c.md)\n\nlast line"
      When the cursor is placed at "on^e"
      And the user clicks at "a^b" with "Control"
      And the mouse rests at "la^st line"
      Then nothing is selected
      And the cursor is still at "on^e"
      When the cursor is moved to "[a^b](c.md)" without a key
      Then the view shows "one\n\n[ab](c.md)\n\nlast line"

    Scenario: On a Mac Cmd+click opens the link
      Given the formatted view on a Mac holds the Markdown "[ab](c.md)"
      When the user clicks at "a^b" with "Meta"
      Then the view asks for "c.md"

    # Ctrl+click is a right click there.
    Scenario Outline: On a Mac a click with Ctrl opens nothing
      Given the formatted view on a Mac holds the Markdown "[ab](c.md)"
      When the user clicks at "a^b" with "<keys>"
      Then the view asks for nothing

      Examples:
        | keys         |
        | Control      |
        | Control+Meta |

  Rule: Link.HintShown
    While the mouse rests on a link, a hint shows the address to which the link leads, also if the text of the link names another one.

    Scenario Outline: The hint names the real address and the key, in the text and in a table
      Given a document with "<link>" in its text and in a table
      Then the hint at "<at>" is "<hint>" and "Ctrl+click to open", in the text and in the table

      Examples:
        | link                                          | at                     | hint                     |
        | [a](b.md)                                     | ^a                     | b.md                     |
        | [https://good.example](https://other.example) | https://go^od.example  | https://other.example    |
        | [https://good.example/x](b.md)                | https://go^od.example  | b.md                     |
        | [x](<a&#10;b.md>)                             | ^x                     | a%0Ab.md                 |
        | [a](b\_c&amp;d.md·"title")                    | ^a                     | b_c&d.md                 |
        | [is·**bold**](b.md)                           | bo^ld                  | b.md                     |
        | <https://a.example>                           | https://a^.example     | https://a.example        |
        | https://a.example/x                           | https://a^.example/x   | https://a.example/x      |
        | www.a.example                                 | www.a^.example         | http://www.a.example     |
        | me@a.example                                  | me@a^.example          | mailto:me@a.example      |
        | <me@a.example>                                | me@a^.example          | mailto:me@a.example      |
        | [https://a.example]                           | https://a^.example     | https://a.example        |

    Scenario Outline: What leads nowhere has no hint, in the text and in a table
      Given a document with "<link>" in its text and in a table
      Then there is no hint at "<at>", in the text and in the table

      Examples:
        | link                      | at                  |
        | [a]()                     | ^a                  |
        | [a](<>)                   | ^a                  |
        | [gone]                    | go^ne               |
        | `https://a.example`       | https://a^.example  |

    Scenario Outline: The first definition of a label gives the address
      Given the formatted view holds the Markdown "<link>\n\n[x]: one.md\n[x]: two.md"
      When the mouse rests at "^see"
      Then the hint is "one.md" and "Ctrl+click to open"

      Examples:
        | link     |
        | [see][x] |
        | [see][X] |

    # In a table such a link shows as its Markdown, so it leads nowhere there.
    Scenario: The address in the text of a link with a label belongs to that link
      Given the formatted view holds the Markdown "[https://good.example][x]\n\n¦ [https://good.example][x] ¦\n¦ - ¦\n\n[x]: b.md"
      When the mouse rests at "https://go^od.example" in the text
      Then the hint is "b.md" and "Ctrl+click to open"
      When the mouse rests at "https://go^od.example" in the table
      Then there is no hint

    Scenario: A new definition changes what a drawn table shows
      Given the formatted view holds the Markdown "¦ [https://good.example][x] ¦\n¦ - ¦\n\nend"
      When the mouse rests at "https://go^od.example" in the table
      Then the hint is "https://good.example" and "Ctrl+click to open"
      When the cursor is placed at the end and "\n\n[x]: b.md" is inserted
      And the mouse rests at "https://go^od.example" in the table
      Then there is no hint

    Scenario: While the Markdown of a link shows, all of it has the hint
      Given the formatted view holds the Markdown "[ab](c.md)"
      When the cursor is placed at "[a^b](c.md)"
      And the mouse rests at "c^.md"
      Then the hint is "c.md" and "Ctrl+click to open"

    Scenario: On a Mac the hint names the key of the Mac
      Given the formatted view on a Mac holds the Markdown "[a](b.md)"
      When the mouse rests at "^a"
      Then the hint is "b.md" and "Cmd+click to open"

    Scenario Outline: A bare address and a link without an address look like links, in the text and in a table
      Given a document with "<link>" in its text and in a table
      Then the view shows 2 links

      Examples:
        | link              |
        | https://a.example |
        | [a]()             |
        | [a](b.md)         |

  Rule: Link.HandShown
    While the user holds Ctrl (on a Mac Cmd), the mouse pointer is a hand over each link that leads somewhere, because a click then opens the link. Without the key, the pointer over a link is the one for text.

    Scenario: The hand comes and goes with the key, in the text and in a table
      Given a document with "[a](b.md)" in its text and in a table
      Then the pointer at "^a" is "text" without a key and "hand" while "Control" is held, in the text and in the table
      And the pointer is "text" after the key was released

    Scenario Outline: Other keys and other places show no hand
      Given the formatted view holds the Markdown "<markdown>"
      When the mouse rests at "<at>"
      And "<keys>" is held
      Then the pointer is "text"

      Examples:
        | markdown       | at   | keys          |
        | [a](b.md)      | ^a   | Control+Shift |
        | [a](b.md)      | ^a   | Control+Alt   |
        | [a]()          | ^a   | Control       |
        | word [a](b.md) | wo^rd | Control      |

    Scenario: The hand goes away when the window loses the focus
      Given the formatted view holds the Markdown "[a](b.md)"
      When the mouse rests at "^a"
      And "Control" is held
      Then the pointer is "hand"
      When the window loses the focus
      Then the pointer is "text"

    Scenario: The key went down outside of the page
      Given the formatted view holds the Markdown "[abc](b.md)"
      When the mouse rests at "a^bc"
      And the mouse moves a little while "Control" is held, which the page did not see
      Then the pointer is "hand"

    Scenario Outline: On a Mac the key is Cmd
      Given the formatted view on a Mac holds the Markdown "[a](b.md)"
      When the mouse rests at "^a"
      And "<key>" is held
      Then the pointer is "<pointer>"

      Examples:
        | key     | pointer |
        | Meta    | hand    |
        | Control | text    |

  Rule: Link.FileOpened
    A link to a file opens the file in VS Code, in a tab of its own in the same tab group. A Markdown file opens in the formatted view. If a tab shows the file already, that tab comes to the front. If there is no such file, a message says so, and no file is created.

    # Which file an address means is tested in `test/support/linkTarget.test.ts`. More about the choice of the tab and
    # about folders is in `test/support/openLink.test.ts`.

    @slow
    Scenario Outline: A file that no tab shows opens beside the link
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "<link>"
      Then VS Code has the tabs "links.md, [<link>]"
      And the tab in front shows "<text>" in the <view>
      And the next file does not replace the tab in front

      Examples:
        | link      | view           | text    |
        | b.md      | formatted view | One     |
        | notes.txt | plain text     | text 1  |

    @slow
    Scenario Outline: A file that a tab shows already comes to the front there
      Given VS Code has the tabs "<tabs>", with "b.md" in the <view>
      When the user opens the link to "<link>"
      Then VS Code has the tabs "<tabs after>"
      And the tab in front of group <group> has the focus, in the <view>

      Examples:
        | tabs                            | view           | link | tabs after                      | group |
        | b.md, [links.md]                | formatted view | b.md | [b.md], links.md                | 1     |
        | b.md, [links.md]                | plain text     | b.md | [b.md], links.md                | 1     |
        | [links.md] ¦ [b.md]             | formatted view | b.md | [links.md] ¦ [b.md]             | 2     |
        | [links.md] ¦ [b.md]             | plain text     | b.md | [links.md] ¦ [b.md]             | 2     |
        # The link is in the second group.
        | [b.md] ¦ b.md, [links.md]       | formatted view | b.md | [b.md] ¦ [b.md], links.md       | 2     |
        # Windows does not tell large and small letters apart.
        | b.md, [links.md]                | plain text     | B.md | [b.md], links.md                | 1     |

    @slow
    Scenario: A folder of the workspace is selected in the Explorer
      Given VS Code has the tabs "[links.md]", and the search covers the Explorer
      When the user opens the link to "sub"
      Then the Explorer shows and "sub" is selected in it
      And VS Code still has the tabs "[links.md]"

    @slow
    Scenario: A folder that the setting `files.exclude` hides
      Given VS Code has the tabs "[links.md]", and the search covers the Explorer
      When the user opens the link to "hidden"
      Then a message says "The Explorer hides this folder: hidden."
      And the search still covers the Explorer
      And VS Code still has the tabs "[links.md]"

    @slow
    Scenario: A file that does not exist
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "gone.md"
      Then a message says "There is no file at gone.md."
      And VS Code still has the tabs "[links.md]"
      And the folder has no new file

    # The user answers with "Cancel".
    @slow
    Scenario: VS Code asks before it opens a website, and names exactly the address of the link
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "https://a.example/x?q=a%26b"
      Then VS Code asks about "https://a.example/x?q=a%26b"

  Rule: Link.UnsafeRefused
    Graspmark opens only websites, mail addresses and files. A link to a network server or to a command of VS Code opens nothing, and a message says so. So a document from somebody else cannot start anything.

    # Which addresses are refused, for example those of a server, is tested in `test/support/linkTarget.test.ts`.

    # VS Code makes a link of "[y](command:z)" in a message, which would run the command.
    @slow
    Scenario Outline: A refused link opens nothing
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "<link>"
      Then a message says "Graspmark does not open this kind of link: <shown>."
      And nothing in the message can be clicked
      And VS Code still has the tabs "[links.md]"

      Examples:
        | link                                      | shown                                     |
        | command:workbench.action.closeAllEditors  | command:workbench.action.closeAllEditors  |
        | x[y](command:z).md                        | x%5By%5D(command:z).md                    |

    @slow
    Scenario: A program is shown as text and does not start
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "run.cmd"
      Then VS Code has the tabs "links.md, [run.cmd]"
      And the tab in front shows "@rem A program" in the plain text
      And the folder has no new file
      And when the program is started, it writes "started.txt"

  Rule: Link.HeadingReached
    A link with a `#` and the name of a heading leads to that heading, in the same document or in another file. `#L20` leads to line 20. In the formatted view, that line is coloured for two seconds, so that the eye finds it. If there is no such heading, a message says so, and the file is still opened.

    # For a link from another file, VS Code opens the file and sends the page of its formatted view to the heading.
    # Which name a heading has is tested in `test/support/headings.test.ts`.
    # In a document "of 300 lines", each line that is not named holds the word "text" and its number.

    Scenario Outline: A link leads to a place in its own document
      Given a document of 300 lines with "<link>" in line <from> and "## Two" in line 100
      When the user clicks at "g^o" with "Control"
      Then "<target>" is at the top of the window
      And the cursor is at the start of line <line>
      And the view asks for nothing

      Examples:
        | link               | from | target   | line |
        | [go](#two)         | 1    | Two      | 100  |
        | [go](#two)         | 290  | Two      | 100  |
        | [go](#Two)         | 1    | Two      | 100  |
        | [go](#L20)         | 1    | text 20  | 20   |
        | [go](#L20-L30)     | 290  | text 20  | 20   |
        | [go](#)            | 290  | text 1   | 1    |

    Scenario: A heading at the end cannot get to the top, but it is in the window
      Given a document of 300 lines with "[go](#two)" in line 1 and "## Two" in line 300
      When the user clicks at "g^o" with "Control"
      Then "Two" is in the window
      And the cursor is at the start of line 300

    # Tables, pictures and diagrams get their height only when they are drawn. Then the lines below them move.
    Scenario Outline: What is drawn later does not move the heading away
      Given a document with tables, pictures and diagrams before "## Two" and a link to it at the <place>
      When the user clicks at "g^o" with "Control"
      And the diagram and the picture before the heading are drawn
      Then "Two" is at the top of the window

      Examples:
        | place |
        | start |
        | end   |

    Scenario: A link to a heading that does not exist
      Given a document of 300 lines with "[go](#g%C3%B6ne)" in line 100 and "## Two" in line 200
      When the cursor is placed at "text 9^9"
      And the user clicks at "g^o" with "Control"
      Then the view reports that there is no heading "g%C3%B6ne"
      And the view has not scrolled
      And the cursor is still at "text 9^9"
      And no line was coloured

    Scenario: The line to which a link leads is coloured for a moment
      Given a document of 300 lines with "[go](#two)" in line 1 and "## Two" in line 100
      When the user clicks at "g^o" with "Control"
      Then the line "Two" was coloured
      And soon no line is coloured
      And the text of the document is unchanged

    Scenario: A second jump colours only the new line
      Given a document of 300 lines with "[go](b.md)" in line 1 and "## Two" in line 100
      When VS Code sends the page to "L95"
      And VS Code sends the page to "two" directly after it
      Then only the line "Two" is coloured

    Scenario Outline: The colour of a second jump is as strong and stays as long as that of the first
      Given a document of 300 lines with "[go](b.md)" in line 1 and "## Two" in line 100
      When VS Code sends the page to "<first>"
      And VS Code sends the page to "two" 1.5 seconds after it
      Then the second colour is as strong as the first, and stays for two seconds

      Examples:
        | first |
        | L95   |
        | two   |

    # After the first click other text is under the mouse.
    Scenario Outline: The second click of a double click does nothing at the new place
      Given a document of 300 lines with "[go](#two)" in line 1 and "<target>" in line 100
      When the user double-clicks with Ctrl at "g^o"
      Then the cursor is at the start of line 100
      And nothing is selected

      Examples:
        | target          |
        | ## Two          |
        | ## Two\n\nlong text to the right of the mouse and below it |

    Scenario Outline: VS Code sends the page to a place
      Given a document of 300 lines with "[go](b.md)" in line 1 and "## Two" in line 100
      When VS Code sends the page to "<fragment>"
      Then "<target>" is at the top of the window
      And the cursor is at the start of line <line>

      Examples:
        | fragment | target  | line |
        | two      | Two     | 100  |
        | L20      | text 20 | 20   |

    Scenario: VS Code sends the page to a place before its first text is there
      Given an opened view that has no text yet
      When VS Code sends the page to "two"
      And a document of 300 lines with "## Two" in line 100 arrives
      Then "Two" is at the top of the window
      And the cursor is at the start of line 100
      And the line "Two" was coloured

    @slow
    Scenario: A link leads to a heading in another file that a tab shows formatted
      Given VS Code has the tabs "b.md, [links.md]", with "b.md" in the formatted view
      When the user opens the link to "b.md#two"
      Then VS Code has the tabs "[b.md], links.md"
      And the tab in front shows "Two" in the formatted view

    # VS Code leaves room at the top for the headings that it pins there, and does not say how many lines these are.
    @slow
    Scenario: A link leads to a heading in another file that a tab shows as plain text
      Given VS Code has the tabs "b.md, [links.md]", with "b.md" in the plain text
      # "## Two" is in line 100.
      When the user opens the link to "b.md#two"
      Then VS Code has the tabs "[b.md], links.md"
      And the cursor of VS Code is in line 100
      And the line with the cursor is in the upper quarter of the window

    @slow
    Scenario: A link leads to a heading in another file that is not open
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "b.md#two"
      Then VS Code has the tabs "links.md, [b.md]"
      And the tab in front shows "Two" in the formatted view

    # Windows does not tell large and small letters apart, and VS Code goes on with the name that it saw first.
    @slow
    Scenario: A link writes the name of the file in another way than VS Code saw it before
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "B.md#two"
      Then the tab in front shows "Two" in the formatted view

    @slow
    Scenario: A link leads to a line in a file that is not Markdown
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "notes.txt#L20-L30"
      Then VS Code has the tabs "links.md, [notes.txt]"
      And the cursor of VS Code is in line 20

    @slow
    Scenario Outline: A message says that a heading does not exist, and the file is opened
      Given VS Code has the tabs "[links.md]"
      When the user opens the link to "<link>"
      Then a message says "The file has no heading #gone."
      And VS Code has the tabs "<tabs after>" now

      Examples:
        | link      | tabs after       |
        | b.md#gone | links.md, [b.md] |
        | #gone     | [links.md]       |

    Scenario: VS Code sends the page to a heading that does not exist
      Given a document of 300 lines with "[go](b.md)" in line 1 and "## Two" in line 100
      When VS Code sends the page to "gone"
      Then the view reports that there is no heading "gone"
      And the view has not scrolled
