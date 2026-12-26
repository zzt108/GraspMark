Feature: RoundTrip
  # - Sample: a Markdown file of the tests. Most of them show one kind of Markdown, for example a table. The sample
  #   `bom` begins with a byte order mark, three bytes that nobody sees and that some programs write.
  # - Byte: the smallest part of a file. If all bytes are the same, the files are the same, also in what nobody sees.
  # - "LF" and "CRLF" are the two ways to end a line. Windows programs often use CRLF.

  Rule: RoundTrip.BytesKept
    Graspmark changes only what the user edits in a document. After saving, every other byte of the file is the same as before, also in Markdown that Graspmark cannot show as formatted text. The line endings stay the same too, if all lines of the file end in the same way.

    @slow
    Scenario Outline: A sample with a letter typed at its end keeps all its other bytes
      Given the sample "<sample>" with "<line endings>" line endings
      When a letter is typed at its end in the formatted view and saved
      Then the file holds the sample's bytes and that letter

      Examples:
        | sample               | line endings |
        | alert-note           | LF           |
        | bare-link            | LF           |
        | bom                  | LF           |
        | code-in-list         | LF           |
        | details-html         | LF           |
        | escapes              | LF           |
        | footnote             | LF           |
        | front-matter         | LF           |
        | hard-break           | LF           |
        | hard-wrap            | LF           |
        | html-comment         | LF           |
        | image                | LF           |
        | inline-html          | LF           |
        | italic-in-word       | LF           |
        | js-fence             | LF           |
        | json-fence           | LF           |
        | line-breaks          | LF           |
        | link-title           | LF           |
        | list-start-3         | LF           |
        | long-document        | LF           |
        | loose-list           | LF           |
        | math                 | LF           |
        | mermaid-fence        | LF           |
        | nested-list          | LF           |
        | no-final-newline     | LF           |
        | plain                | LF           |
        | plantuml-fence       | LF           |
        | plantuml-info-string | LF           |
        | python-fence         | LF           |
        | ref-link             | LF           |
        | relative-image       | LF           |
        | setext               | LF           |
        | star-bullets         | LF           |
        | table-align          | LF           |
        | table-br             | LF           |
        | table-pipe-in-code   | LF           |
        | task-list            | LF           |
        | underscore-em        | LF           |
        | wikilink             | LF           |
        | long-document        | CRLF         |
        | plain                | CRLF         |

    Scenario: Every document of the project goes through the view with only the typed letter added
      When every Markdown file under ".doc" goes into the formatted view
      Then at least 20 documents went through it
      And every one came out with only a letter typed at its end
