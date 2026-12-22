Feature: View

  Rule: View.Opens
    A Markdown file can be opened in the formatted view in a real VS Code.

    Scenario: The formatted view opens and its page reports ready
      Given the sample "plain" with "LF" line endings
      When it is opened in the formatted view
      Then the tab of the formatted view is open
      And the page has reported ready

  @defect
  Rule: View.OutsideChangeShown
    A change made to the document outside the formatted view appears in the formatted view.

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
