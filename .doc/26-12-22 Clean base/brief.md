# Brief: a clean and safe starting version

## What is the problem?

The program is an extension for VS Code. It shows a Markdown file the way it will look when printed, and you can type into it there. We call this the formatted view. The plain text with all its signs stays available in VS Code's normal text editor.

You open a file in the formatted view and start typing very fast, before a second has passed. Today only the first letter may reach the file, and after saving the others disappear from the screen too. The program also writes your text into the technical logs of VS Code, and every time you open a file it fetches a font from Google.

## What changes?

| Before | After |
| --- | --- |
| Fast typing right after opening can lose letters | Every letter reaches the document |
| When VS Code opens a view again after a restart, old text can replace newer text in your file | The view starts with the text that is in the file |
| Sometimes VS Code cannot accept what you typed, and nobody tells you | You see an error message, and your text stays on the screen. You copy it, close the file and open it again |
| Your text and the names of your files are in the technical logs | Neither is |
| Opening a file fetches a font from Google, and pictures in your text from their websites | Opening a file fetches nothing from the internet |
| Every Markdown file opens in the formatted view | It opens as plain text; you switch with a button above the text, at the right, or with Ctrl+Shift+E |
| The program carries the name of the extension it is based on | It is called Graspmark and you install it in VS Code from one file |

## What does not change?

The formatted view looks and works as before. It still damages some documents when you edit them there: for example, checkboxes and hidden comments (`<!-- like this -->`) disappear. That is repaired in a later version.

## What does it cost, and what can go wrong?

- Images from the web are not shown. Loading them with a click comes with a later version.
- A change made to the file elsewhere still appears in the formatted view only after a save.
- If the same file is open in two formatted views, they still do not show each other's unsaved changes. Type only in one of them: what you typed in the other can be lost.
- The developer's automatic tests take longer. The program itself does not become slower.

## What do we need from you?

Nothing, for information.
