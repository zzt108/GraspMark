# Brief: a new version of the editor inside the formatted view

## What is the problem?

Graspmark shows a Markdown file the way it will look when finished, and you can type into it there. We call this the formatted view. The typing itself is done by a ready-made part, an editor called CKEditor. Ours is four years old, and we cannot build the same version again from its source.

It also damages files. You open a file with a to-do list in the formatted view, correct one word, and all the checkboxes disappear from the file itself.

## What changes?

| Before | After |
| --- | --- |
| Checkboxes of a to-do list disappear when you edit the file | They stay, and a new button in the toolbar adds more |
| A numbered list that starts at 3 starts at 1 afterwards | It still starts at 3 |
| Code marked as a PlantUML or Mermaid diagram loses that mark | It keeps it |
| A long sentence is written on two lines in the file, only to keep the lines short. After an edit the finished document starts a new line there too | It stays one flowing sentence. A new line that you made on purpose, for example in an address, stays as well |
| The keys for a quote, Ctrl+Shift+Alt+B, do nothing | They make a quote |

## What does not change?

You open, type and save as before, and the other shortcuts stay the same. Nothing is sent to or fetched from the internet. Some files are still damaged when you edit them in the formatted view: for example, hidden comments (`<!-- like this -->`) disappear. That is repaired in the next version.

## What does it cost, and what can go wrong?

- A small "Powered by CKEditor" logo appears at the bottom right while you type. Only a paid licence removes it.
- A web address such as `https://example.com` is written into the file twice, as `[https://example.com](https://example.com)`. The finished document looks the same.
- Footnotes are damaged as before, but in a new way: an extra "Footnotes" heading appears.
- Colours or spacing may look slightly different. We check them by eye in a dark and in a light theme.
- The program becomes about 1 MB bigger.

## What do we need from you?

Nothing, for information.
