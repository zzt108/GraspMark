# Brief: images

## What is the problem?

Graspmark shows a Markdown file the way it will look when finished. We call this the formatted view. Pictures are the exception: where a screenshot should be, you see only its address, such as `![Settings](images/settings.png)`.

## What changes?

| Picture | Before | After |
| --- | --- | --- |
| A file on your computer, beside the document | Only its address | The picture. When the file changes, the new picture appears by itself |
| Embedded in the text | A long row of letters | The picture |
| From the web | Only its address | A box with the name of the server. One click loads all web pictures of the document |

Click on a picture to change its address.

## What does not change?

Opening a document still sends nothing to the internet. Your file stays as it is. The click counts only until you close the view.

## What does it cost, and what can go wrong?

- One click also contacts servers whose name you did not look at.
- The formatted view may now read the folder you work in. Until now it could read only its own files.
- Pictures inside tables still show as their address.
- Graspmark makes no backups of its own. Older versions of your text are in Git and in the "Timeline" of VS Code. The Timeline lacks the text before your first save, changes made by other programs, and files above 256 KB.

## What do we need from you?

Nothing, for information.
