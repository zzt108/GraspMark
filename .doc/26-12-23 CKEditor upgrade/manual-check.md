# Manual check: look of the formatted view

Run on 2026-12-23 by Claude instead of the user, at the user's request. Playwright drove the test copy of VS Code 1.151.1 with the built package installed, and Claude judged the screenshots. The user has not used the view in their own VS Code.

**Test data:** a generated document with a heading, formatted text, a link, a quote, a task list, nested lists, a table, code blocks with a label, a line and 60 paragraphs. Themes: Dark Modern and Light Modern.

| Looked at | First run | After the repair |
| --- | --- | --- |
| Text, quote, table, code labels, checkboxes | readable | readable |
| Toolbar | icon or text of a pressed or open button hardly visible | readable |
| Menus: heading, list start, code language, image, table | the label "Start at" not readable | readable |
| Link bubble and link form | bubble readable, form not looked at | readable |
| "Powered by CKEditor" logo | missing | visible at the bottom right while the editor has the focus |
| Overlaps | none, apart from CKEditor's floating table toolbar above the table | the same |
| Long document | scrolls to the last line | the same |

## Findings, all repaired

1. **Logo missing.** By default it sits half below the editor's lower edge. Our editor fills the page, so there was no room, and CKEditor hid it. The GPL licence key requires it. It is now inside the editor, next to the scroll bar.
2. **Pressed buttons.** The style sheet set their background but not their text colour.
3. **Label of an empty or disabled field.** It had a background colour of VS Code as its text colour. It now has VS Code's colour for disabled text.

**Left as it is:** the small arrows of the number field are white in the dark theme.

**Not checked:** high contrast themes, narrow windows, other operating systems.

## Second look, after the review

The logo was a white patch in the dark theme, and while typing at the end of a document the last line could end up behind it. Checked again on 2026-12-23 in the same way, with a last line that fills the width:

- The logo has the colours of the theme and is readable in both.
- The typed last line stays above the logo.
- The logo disappears when the focus leaves the editor.
- In the middle of a document the logo can still lie over the end of a long line. Scrolling uncovers it.
