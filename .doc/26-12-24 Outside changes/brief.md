# Brief: changes from outside

## What is the problem?

Graspmark shows a Markdown file the way it will look when finished, and you can type into it there. We call this the formatted view. You have a file open in it, and Claude adds a paragraph to the same file. The view goes on showing the old text. You type one letter, and Claude's paragraph is gone. The same happens when the file is open in two formatted views: what you type in one is thrown away by the other.

## What changes?

| What happens | Before | After |
| --- | --- | --- |
| Claude or another program changes the file, and you have saved everything | You see the old text; your next letter deletes the change | You see the change within a second, your cursor stays where it is, and your typing keeps it |
| You type in one of two views of a file | The other one shows the old text | The other one follows |
| You and the other change the same line in the same instant | One version is lost | Both lines stay, the other one's first and yours below it. Undo takes yours out |

## What does not change?

You open, type and save as before. If you have **unsaved** text and another program writes the file, it stays as it is today: VS Code tells you when you save. "Compare" shows both versions, "Overwrite" throws the other one away. A later version will join the two by itself, after we have added backups.

## What does it cost, and what can go wrong?

- If the line with your cursor is itself rewritten from outside, the cursor can move to the edge of the new part.
- If you close the view in the very instant in which an outside change arrives, your last letters can be lost. That is a matter of thousandths of a second.

## What do we need from you?

Nothing, for information.
