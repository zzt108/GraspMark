Feature: RoundTrip

  @defect
  @slow
  Rule: RoundTrip.MeaningKept
    Everything the user did not touch keeps its content and meaning when the formatted view writes a document back. Checked by exact bytes.

    Scenario Outline: A document comes back with its content and meaning
      Given the sample "<sample>"
      When the formatted view writes it back
      Then the file has the same bytes as the sample

      Examples:
        | sample               |
        | alert-note           |
        | bom                  |
        | code-in-list         |
        | details-html         |
        | escapes              |
        | footnote             |
        | front-matter         |
        | hard-break           |
        | hard-wrap            |
        | html-comment         |
        | image                |
        | inline-html          |
        | italic-in-word       |
        | js-fence             |
        | json-fence           |
        | line-breaks          |
        | link-title           |
        | list-start-3         |
        | long-document        |
        | loose-list           |
        | math                 |
        | mermaid-fence        |
        | plain                |
        | plantuml-fence       |
        | plantuml-info-string |
        | python-fence         |
        | ref-link             |
        | relative-image       |
        | table-align          |
        | table-br             |
        | table-pipe-in-code   |
        | task-list            |
        | wikilink             |

  @defect
  @slow
  Rule: RoundTrip.StyleKept
    Everything the user did not touch keeps its way of writing when the formatted view writes a document back.

    Scenario Outline: A document comes back in its way of writing
      Given the sample "<sample>"
      When the formatted view writes it back
      Then the file has the same bytes as the sample

      Examples:
        | sample           |
        | bare-link        |
        | nested-list      |
        | no-final-newline |
        | setext           |
        | star-bullets     |
        | underscore-em    |
