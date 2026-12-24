# Brief: a new editor inside the formatted view

## What is the problem?

Graspmark shows a Markdown file the way it will look when finished, and you can type into it there. We call this the formatted view. You correct one word, and the program writes the whole file again. Lines you never touched change too, and some things disappear: hidden comments, the alignment of a table, footnotes. We checked 390 real files. About one part in eleven (a paragraph, a list, a table and so on) could lose something this way.

## What changes?

You now edit the text of the file itself. The view only draws it nicely. The Markdown signs, such as the stars around a bold word, are hidden and appear where your cursor is.

| You do | Before | After |
| --- | --- | --- |
| Correct one word | The whole file is written again | Only that word changes |
| Click on a bold word | You see a bold **word** | You see `**word**` until you move on |
| Click into a table | You type in the cell | You see the lines of the table as text, with your cursor in that cell. When you leave, it is a table again |
| Type in a very long file | In a file as long as a book (500 KB), each key takes at least 0.7 seconds | About 0.003 seconds in a first trial, without the part that VS Code adds |

## What does not change?

You open, type and save as before. The toolbar and the keyboard shortcuts stay, except for underline and Ctrl+K (link), which is left to VS Code; the toolbar inserts links. Enter still starts a new paragraph. Nothing is sent to or fetched from the internet. If another program changes the file while you have unsaved text in the view, one of the two texts can still be lost; the next version repairs that.

## What does it cost, and what can go wrong?

- Tables are less comfortable to edit, above all wide ones. To add a row or a column you type it.
- Text pasted from Word or a web page arrives without its formatting.
- Underline goes. Markdown has no sign for it, and it was already lost when the file was saved.
- A link can no longer be opened from the view.
- A picture that is stored inside the text itself is shown as a long code for now. This is rare, and it comes back in a later version.
- When you click into or out of a table, the text below it moves a little.
- We do not know yet whether "undo" works well together with VS Code. We test that first and stop if it does not.

## What do we need from you?

Nothing, for information.
