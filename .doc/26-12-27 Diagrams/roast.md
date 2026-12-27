# Design options for editing a diagram

The user chose A and C from five sketches on 2026-12-27. One critic looked at each, and a third one at the repair of C.

Dropped by the user: B (source above the drawing), D (source in another tab), E (a button on the drawing).

## A. Only the source, like a table

While the cursor is outside, the block shows as a drawing. A click on it, or an arrow key that would go over it, puts the cursor into the first line of the source: the drawing goes away, and the block shows as code with its fence lines. When the cursor leaves, the drawing comes back, made from the new source.

What the critic found, and what we do about it:

- *Fatal in the critic's view:* no live drawing while typing, although the starting specification wants one. Not a flaw of the idea but the choice itself: the user picks between A and C.
- *Serious:* an error comes back only as a picture. True, for C too. The engine's error picture has a fixed form, and a test guards that we recognise it.
- *Serious:* "the last good drawing of this block" needs to know which block is which. Repair: the drawing is kept with the place of the block, and the place moves with each change. After opening the file again there is none, so the source shows with the message.
- *Serious:* "Select all" would turn every drawing into code. Repair: the source shows only when an end of the selection is inside the block.
- *Serious:* a click into the chat turns the source back into the drawing, and the text below moves. Stays: tables do the same today.
- *Serious:* the text can jump when a drawing arrives. Repair: a drawing keeps its size once it is known, as images do. The first drawing after opening can still move the text.
- *Serious:* the click goes to the first line of the source, not to the clicked part. Stays.
- *Minor:* arrow keys and presses need code of their own. Diagrams in lists and quotes were not mentioned: they show as source, as tables do.

## C. The source beside the drawing

As A while reading. With the cursor in the block, the source is on the left and the drawing on the right. It is made again half a second after the last letter. While the source has an error, the last good drawing stays, dimmed, with the message.

What the critic found:

- *Fatal:* CodeMirror measures each line by its own element. A drawing that lies beside the lines and is higher than they are covers the text below, and clicks land in the wrong line.
- *Fatal in the critic's view:* in a window narrower than about 700 pixels there is no room for two halves, so C is only A there.
- *Serious:* in a long source the drawing scrolls out of view while the user types further down.
- *Serious:* each new drawing can have another height, and the text below jumps while typing.
- *Serious:* each half is narrow: wide drawings get too small to read, and long source lines wrap.
- *Serious:* a very large diagram stops typing for 140 to 180 ms at each pause.
- *Minor:* the layout changes when the window crosses the limit while editing.

**Repair:** the drawing is not part of the text. It is a floating box over the right half of the window, fixed while the text scrolls, and at most as high as the window. The lines of the block end before the box, so they wrap earlier; no other line changes. A drawing larger than the box is made smaller to its width, and scrolls inside the box if it is too high. The box can cover the right half of the text below a short source while the cursor is in the block. In a window narrower than 700 pixels the box does not show, and the source is alone as in A.

**Check of the repair** (third critic). It holds for the height measuring, for the drawing that scrolls away and for the jumps from new drawings. What is left:

- *Serious:* the box also covers the right half of the lines above the block, and it stays there if the user scrolls away with the cursor still in the block.
- *Serious:* it can cover the toolbar, the send bar and the buttons in the corner.
- *Serious:* a wide drawing at half the width stays too small to read.
- *Medium:* a click on the scrollbar of the box can take the focus from the editor, which closes the source and the box.
- *Medium:* the text still moves when the cursor enters or leaves the block, because the height changes. A does the same.

Second repair: the box stays inside the text area, shows only while the block is on the screen, and does not take the focus. Two prices stay: the box covers the right half of other text while the user edits, and wide drawings are small.
