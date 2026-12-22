# Brief: a safety net before the rebuild

## What is the problem?

You open a Markdown file in the formatted view, change one word and save. Today the program may also remove your comments, your checkboxes or the label of a code block elsewhere in the file. We want to repair this and renew most of the program. But nothing tells us today whether a repair breaks something else, because the program has no tests.

## What changes?

**Before:** somebody has to try the program by hand and notice the damage.

**After:** one command tries it. It opens, edits and saves sample documents and compares the result with 8 written rules, such as "opening and closing a file does not change it". It answers with one of these:

- everything is as it was
- something new is broken
- something old is repaired

The failures we already know are written down in a list. They do not raise an alarm every day, but none of them can change unnoticed.

## What does not change?

The program itself. It has the same faults afterwards as before. Repairing them is the next step.

## What does it cost, and what can go wrong?

- The developer's computer needs a newer version of Node, the tool that runs the tests. The tests also download their own copy of VS Code and of a browser.
- During a test run, a VS Code window opens for a short time.
- The editor and the file handling are mostly tested separately. Only a few tests open the complete program the way a user does, so a fault that appears only when both work together could be missed.
- One technical detail has to be tried out first. If it does not work, the plan changes.

## What do we need from you?

Nothing, for information. The specification is approved.
