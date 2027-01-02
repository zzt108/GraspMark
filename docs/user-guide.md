# Graspmark user guide

Graspmark is an enhanced communication system between Claude and you: diagrams, sounds and text make your decisions easier and well informed. It shows a Markdown file in VS Code as a formatted view that you can edit. The text you edit is the text of the file: nothing is converted, so an edit changes only what you edit. Claude can ask you questions in such a file, and you answer with ticks and the button "Send".

**New here?**

1. [Install](#install) the extension.
2. Open a `.md` file and press Shift+Alt+V, see [Open the formatted view](#open-the-formatted-view).
3. If you use Claude Code, run "Graspmark: Set up Claude Code" once, see [Set up Claude Code](#set-up-claude-code). Then ask Claude: "Ask me in a file."
4. Answer in the file and press ["Send"](#question-files-and-the-send-button).

This guide describes what works today. Comments in the text are planned, not built yet.

- [Install](#install)
- [Open the formatted view](#open-the-formatted-view)
- [Write and format](#write-and-format)
- [Lists and tasks](#lists-and-tasks)
- [Tables](#tables)
- [Links](#links)
- [Images](#images)
- [Diagrams](#diagrams)
- [Code blocks: colours](#code-blocks-colours)
- [Code blocks: copy and run](#code-blocks-copy-and-run)
- [Question files and the Send button](#question-files-and-the-send-button)
- [Set up Claude Code](#set-up-claude-code)
- [The page Work](#the-page-work)
- [Changes from outside](#changes-from-outside)
- [Getting an older text back](#getting-an-older-text-back)
- [Privacy](#privacy)
- [Limits](#limits)
- [Something does not work](#something-does-not-work)

## Install

There is no ready-made package yet. You build it yourself, which takes a few minutes.

You need VS Code 1.150 or newer, Git, and [Node.js](https://nodejs.org/) 24.5 or a newer 24.x. Graspmark is tested on Windows only.

```
git clone https://github.com/zzt108/GraspMark.git
cd GraspMark
npm ci
npm run package
```

The last command writes a file named `graspmark-<version>.vsix` into the folder. Install it with its real name:

```
code --install-extension graspmark-<version>.vsix
```

You can also run "Extensions: Install from VSIX..." from VS Code's command palette (Ctrl+Shift+P). If VS Code was open, run "Developer: Reload Window" afterwards.

For a newer version, run `git pull`, then the steps again from `npm ci`.

## Open the formatted view

![The same file as plain text and in the formatted view; Shift+Alt+V switches](images/two-views.svg)

A `.md` file opens in VS Code's plain-text editor as usual. To switch to the formatted view and back, use one of these:

- the button in the editor title bar, at the top right
- the key Shift+Alt+V
- the commands "Open formatted view" and "Open plain text" in the command palette

The key works for the `.md` file in the active tab, also when the focus is outside the text, for example in the Explorer. For a Markdown file with another ending, or one that is not saved yet, the focus has to be in the text.

The other view replaces the tab of this file in the same tab group; other tabs stay. If you have unsaved changes, VS Code first asks whether to save them. After "Cancel" nothing changes, and you can go on typing. If it is the only tab of its group, an empty tab keeps the group open until the other view is there.

**In the terminal** the key goes to the program that runs there. To switch from the terminal too, add this to your VS Code settings (`settings.json`):

```json
"terminal.integrated.commandsToSkipShell": [
	"graspmark.openFormattedView",
	"graspmark.openPlainText"
]
```

**To open every `.md` file in the formatted view,** add this to the settings:

```json
"workbench.editorAssociations": {
	"*.md": "graspmark.formattedView"
}
```

## Write and format

The signs of Markdown, such as `**`, are hidden. They appear where the cursor is, so you can edit them too.

Each formatting has a button in the toolbar, and most have a key. With text selected, it formats the selection. Used again, most take their formatting away; for a heading, choose "Paragraph". Inside inline code, bold, italic, struck, link and image do nothing, because their signs would only be text there. The link button still takes away a link whose text is the code. On a Mac, read Cmd for Ctrl; the keys were not tried there.

| Formatting | Key |
| --- | --- |
| Bold | Ctrl+B or Ctrl+Q |
| Italic | Ctrl+I |
| Struck | Ctrl+Shift+X |
| Code | Ctrl+Shift+C |
| Heading 1 to 6 | Ctrl+1 to Ctrl+6 |
| Paragraph (no heading) | Ctrl+Shift+1 |
| Bullet list | Ctrl+Shift+B |
| Numbered list | Ctrl+Shift+N |
| Quote | Ctrl+Alt+Shift+B |
| Code block | Ctrl+Alt+Shift+C |
| Task list, link, image, table, line | toolbar only |

Other keys:

| Key | Does |
| --- | --- |
| Enter | Starts a new paragraph, or the next item of a list |
| Shift+Enter | Starts a new line in the same paragraph or item |
| Ctrl+Z | Undo |
| Ctrl+Y or Ctrl+Shift+Z | Redo |
| Ctrl+V, Ctrl+Shift+V | Paste; both insert plain text |
| Ctrl+S | Save, as everywhere in VS Code |

In front matter, HTML and code the formatting buttons do nothing, because the signs would be ordinary text there.

Many shortcuts of VS Code begin with Ctrl+K, for example Ctrl+K, then Z for Zen Mode. After Ctrl+K the formatted view leaves the next key to VS Code and does not write it into the text, for 5 seconds. If you have given Ctrl+K alone another meaning in VS Code, the next key within 5 seconds is lost. After another first key than Ctrl+K, the second key is also typed.

After the command palette, or when Zen Mode starts or ends, the cursor is where it was, and you can go on typing without a click. If you close the command palette with Escape at the very moment it opens, VS Code sometimes does not give the focus back. Then click into the text.

### Hide the toolbar

To give the text more room, click "Hide toolbar" at the right end of the toolbar. A small button "Show toolbar" then floats over the text in the lower right corner and brings the toolbar back. In a file with a "done" box, the button "Send" floats beside it.

With the keyboard, run "Graspmark: Show or hide the toolbar" from the command palette while a formatted view is active. You can give this command a key in VS Code's Keyboard Shortcuts.

VS Code keeps the choice in the setting `graspmark.view.toolbar`. It holds for all files, and a change counts at once. You can set it only in your user settings, not for one project. The gear goes away with the toolbar; "Graspmark: Open settings" stays in the command palette and in the "..." menu of the tab.

In Zen Mode, VS Code centres the editor and leaves an empty band at each side, so to fill the width of the screen, set `"zenMode.centerLayout": false` in your VS Code settings.

### Text size

To make the text of the formatted view larger or smaller, hold Ctrl (on a Mac, Ctrl or Cmd) and turn the mouse wheel over the text, or click "A-" or "A+" in the toolbar. A step is 1 pixel, between 8 and 40 pixels. Diagrams grow and shrink with the text; images keep their size.

The size comes from one of two places, as the setting `graspmark.view.fontSizeSource` says:

- `editor` (default): the size of the code editor, the setting `editor.fontSize`. A change in the formatted view writes this setting, so the code editors change too. If the project or the Markdown language has its own value, that one is changed.
- `graspmark`: a size of its own, the setting `graspmark.view.fontSize`, 14 by default.

To go back, run "Graspmark: Reset text size" from the command palette while a formatted view is active. It takes away the value that counts now, so the next one counts: for example your own after the one of the project, and the default size if there is no other.

## Lists and tasks

- Enter at the end of an item starts the next one. In a numbered list the numbers below follow.
- Enter in an empty item goes one level out, and on the outermost level it ends the list.
- Tab moves an item one level in, Shift+Tab one level out.
- Backspace directly behind the sign of an item removes the sign.
- Click the box of a task to tick it, or press Ctrl+Enter in its line.

## Tables

A table shows as a table. Click into it, and it shows as Markdown source that you can edit, with the cursor at the letter you clicked. When the cursor leaves it, it is a table again.

- The "Table" button inserts an empty table with two columns.
- Tables inside lists and quotes always show as source.
- Drag to select, also over several cells or from the text into the table. The table turns into its source when you release the button. What you copy is the Markdown source.
- A selection over several cells contains the `|` signs between them. Typing over it breaks the table; Ctrl+Z brings it back.

## Links

Hold Ctrl and click a link to open it; on a Mac, hold Cmd. While you hold the key, the mouse pointer is a hand over a link that leads somewhere. A click without the key puts the cursor into the link, so that you can edit it. When the mouse rests on a link, a hint shows the address and the key.

| Link | Opens |
| --- | --- |
| `[a](notes/plan.md)` | the file, relative to the folder of the document |
| `[a](/notes/plan.md)` | the file, from the workspace folder |
| `[a](plan.md#open-risks)` | the file, at the heading "Open risks" |
| `[a](#open-risks)` | the heading in the same document |
| `[a](main.ts#L20)` | the file, at line 20 |
| `[a](https://example.com)` | the website, after a question from VS Code |
| `<me@example.com>` | a new mail in your mail program, without a question |

- A Markdown file opens in the formatted view, in a tab of its own. If a tab shows the file already, that tab comes to the front, also as plain text.
- Other files open as VS Code shows them. A program is not started.
- A folder of the workspace is selected in the Explorer.
- A file outside the workspace opens too. An address that begins with `/` needs a workspace.
- The name of a heading is written as on GitHub: small letters, `-` for each space, and no other signs such as `.` or `:`.
- In the formatted view, the line to which a link leads is coloured for two seconds.
- In plain text the line of the heading shows near the top of the window, not exactly at the top.
- If there is no such file or heading, a message says so.
- Links to a network server or to a command of VS Code do not open, because somebody else may have written the document.
- Links in HTML, wiki links (`[[a]]`), footnotes, and links with a label (`[a][label]`) in a table do not open, and there is no key for opening a link.

## Images

- An image from your computer, or one embedded in the text, shows as a picture. Click it, or move the cursor into it, to see and edit its Markdown.
- The file has to be in the workspace folder. When the document is outside a workspace, the file has to be in the folder of the document or below it.
- An address that begins with `/` starts at the workspace folder, as in VS Code's own preview.
- When the file of a picture changes, the view shows the new one. For a document outside a workspace this works for pictures in its folder and in the folders directly in it, if those folders were there when the view was opened and are not links. For others, close the view and open it again.

**Images from the web** (`https:`) show as a box with the name of the server. Nothing is loaded until you click a box. One click loads all web images of the document, until you close the view. If an image cannot be loaded, its box comes back, and a click tries again.

These images show as Markdown: with a reference (`![a][ref]`), HTML (`<img>`), in a table, with an `http:` address, with Markdown over several lines, and those from the computer that cannot be loaded.

## Diagrams

A code block with the language `plantuml` or `puml` shows as a drawing, made by [PlantUML](https://plantuml.com/):

````markdown
```plantuml
Alice -> Bob: Hello
```
````

PlantUML draws UML diagrams, and also JSON, mind maps, schedules and more. The drawing follows the light or dark theme of VS Code. Blocks inside lists and quotes show as source, and so do Mermaid diagrams.

- **To edit a diagram,** click it, or move the cursor into it with the arrow keys. It shows as source. When the cursor leaves it, it is drawn again.
- **"Check"** below the source draws it while you stay in it, and says "No error found." or what is wrong.
- **When PlantUML cannot draw a source,** the source stays, with a message below it. Most messages name the line; line 1 is the first one below the line with the language.
- **"Copy error and source"** puts the message and the source on the clipboard, for example to paste them to Claude. If the button then says "Not copied", another program is using the clipboard: try again.

**A diagram may take 10 seconds.** Then Graspmark stops it, shows "PlantUML did not finish in 10 seconds.", and draws the next one. You can go on typing meanwhile. While such a diagram is being drawn, a correct one in another open document can get the same message. Then click that diagram and press "Check": Graspmark tries again.

**Other files in a diagram.** `!include common/style.puml` takes in a file. The path starts at the folder of the document or, with `/` at the beginning, at the workspace folder. In an included file it starts at the folder of that file. The file has to be in the workspace folder or, when the document is outside a workspace, in the folder of the document, or below it. It can have up to 1 MB.

Web addresses, `<C4/...>` and the other libraries of PlantUML do not work; the message then says that the file cannot be included.

When an included file changes, the drawing stays as it is. To see the change, click the diagram and press "Check", or close the document and open it again.

## Code blocks: colours

The code in a code block, between two lines of three or more backticks, has colours for keywords, names, texts, numbers and comments. The word behind the first backticks names the language, for example `csharp`, `json` or `bash`. Graspmark knows more than 200 languages.

- **The colours come from your theme:** they are those of its terminal. If one is hard to read, Graspmark moves it towards the colour of the text. When you change the theme, they change too.
- **Without a word, or with one that Graspmark does not know,** it guesses the language, but only from clear signs. If it is not sure, the code stays plain. A guess gives colours only: "Run" still needs the word.
- **To keep a block plain,** write `text` behind the backticks.

Three kinds of blocks have colours of their own:

| Word | What stands out |
| --- | --- |
| `gherkin` | `Given` is blue, `When` orange, `Then` green. `And` and `But` have the colour of the step above them. |
| `git-commit` | A commit message: the title, labels such as `Backlog:`, the signs of lists, file names, numbers, and texts in quotation marks or brackets. |
| `pull-request` | The same for the text of a pull request. |

With the setting `graspmark.view.keywordStyle` you choose how the first word of a Gherkin step and the labels of a message stand out: `colour` colours the word, `background` puts the colour behind it. It holds for all files, and a change counts at once. You can set it only in your user settings.

**What stays plain:**

- a line with more than 5000 signs, or one that takes too long to read. In the first C++ block that you see, this can be the first one or two lines.
- code that is indented by four spaces, without backticks
- a code block inside a block with the language `markdown`

## Code blocks: copy and run

A code block, between two lines of three or more backticks, has buttons at the right end of its first line. They are for the mouse: the keyboard does not reach them.

| Button | Which blocks have it |
| --- | --- |
| Copy | Each block that is not empty. A drawn diagram gets it when it shows as source. |
| Run | A block with the language `powershell`, `pwsh`, `ps1`, `bash`, `sh`, `cmd` or `bat`, in small or large letters. It needs its closing backticks and something to run. `cmd` and `bat` run on Windows only. |

**"Copy"** puts the code on the clipboard, without the backticks. In a quote or a list, it also leaves out the `>` or the indent. For two seconds the button says "Copied", or "Not copied" if the clipboard did not take the text.

**"Run" needs two clicks.** After the first click the button asks "Run now?", or for a script of several lines "Run 5 lines?" with its number of lines. A second click within three seconds runs the script, but not in the first half second. So a double click runs nothing. If the text or the language of the block changes meanwhile, the button says "Run" again.

**Before the second click, read the whole script.** A script from somebody else can do anything that you can do. This also holds for a file from another folder that you open in the window of a project that you trust.

If a script has a sign that you cannot see, such as a zero-width space, or one that only looks like a space, there is no "Run". A message such as "Cannot run: invisible sign in line 3" names the line, counted from the first line of the code. An emoji joined out of several ones, such as a family, and a digit in a box (`1️⃣`) hold such signs too. Letters that look like other letters are not found.

**Where and how a script runs:**

- Each run gets a new terminal, which stays open so that you can read the output.
- The script runs in the main folder of the project. If the document is outside the project, it runs in the folder of the document. A document that is not saved as a file yet uses the first folder of the project, else your user folder. The hint of "Run" names the program and the folder.
- What runs is the text that you see, also if it is not saved. Graspmark does not save the document for it.
- PowerShell is PowerShell 7, else Windows PowerShell. The script runs without your PowerShell profile, so without its functions and short names, and with the execution policy `Bypass` for this one start.
- Bash on Windows is Git Bash, never the one of WSL.

**Limits of "Run":**

- Nothing is kept between runs, such as variables or the current folder.
- A script runs from a temporary file. So `$PSScriptRoot`, `%~dp0` and `$0` name that file or its folder, not your project.
- In `cmd` this also means that a loop needs `%%i`, not `%i`.
- The history of PowerShell and Bash gets the line that starts the temporary file, not the lines of your script.
- "Reload Window" and a restart of VS Code close these terminals, also when a script still runs, and VS Code does not bring them back.
- `cmd` cannot run in a network folder.
- In a workspace that you have not trusted, VS Code turns Graspmark off, so there is no formatted view and no "Run".

## Question files and the Send button

![Claude asks, you hear it, you decide, you press Send, and Claude goes on](images/decision-loop.svg)

Claude, or another program, can ask you something in a Markdown file. [A skill](#set-up-claude-code) teaches Claude Code how. When the file has a "done" box with a hidden sign, the formatted view has a button "Send" at the right end of the toolbar, or floating in the lower right corner when the toolbar is hidden:

```markdown
- [ ] **Paused, Claude waits** / **Done, sent** <!-- graspmark:send -->
```

The formatted view shows only one of the two bold labels: the first while the box is empty, the second while it is ticked. With the cursor in a label you see both. They can be in any language. A box with one text, such as `- [ ] Done, sent <!-- graspmark:send -->`, works too.

![Send starts a countdown, then the answers are sent; a later change lets Claude wait](images/send.svg)

Answer in the file, then press "Send". A bar appears below the text and counts down 5 seconds. Then Graspmark ticks the box and saves the file, and the program that waits for the ticked box can go on.

- **To take it back,** press "Undo" or Escape during the countdown. Typing stops it too.
- **When you change something after sending,** the box becomes empty again, and Graspmark saves the file at once, with all that you have changed. You can also empty the box yourself, or delete its line. So the program that waits can see that you are not finished: Claude stops after the step that is running, and goes on after the next "Send". If the first line said that Claude has the answers, it now says "PAUSED. Press Send again when you have finished." This holds for the formatted view only: after a change in the plain text the box stays ticked, so empty it yourself and save, or the change counts as sent as soon as it is saved.
- **If you have deleted the line of the box,** the button "Send" is gone too. Ctrl+Z brings the line back, or write it again. If you have changed something else too, the box is empty then.
- **When you take the change back,** with Ctrl+Z or by typing, and the text is exactly the one that you sent, Graspmark puts the tick and the first line back and saves, as if nothing had changed. Your answers are not sent a second time, so the bar says nothing. If one letter differs, press "Send". Press it too if you have emptied the box yourself, or have closed the view since.
- **You can still tick the box yourself.** The bar then offers "Save"; Ctrl+S does the same. If VS Code saves your files by itself (the setting `files.autoSave`), a tick by hand is sent without a countdown.
- **Ctrl+Z takes back your tick,** if you have set it with a click. If the answers were sent already, this is a pause, as when you empty the box. Ctrl+Y sets the tick again, and then the bar offers "Save". Ctrl+Z does not take back a tick by "Send", and does not tick a box that you have emptied.
- Closing the view or switching to the plain text during the countdown sends nothing. You can open another file meanwhile: the tab stays, also when you had opened it with one click only.

**The bar appears only when it has something to say:** during the countdown and the sending, for 3 seconds after "Sent", and while something needs your attention. "Ticked, but not saved" waits half a second before it appears.

| The bar says | It means | What you can do |
| --- | --- | --- |
| Sending in 5 (then 4 to 1) | The countdown runs. Nothing has changed yet. | Wait, or press "Undo". |
| Sending | The countdown is over, and Graspmark ticks the box and saves. | Wait. |
| Sent | The file on the disk has the ticked box and all your changes. It does not say that the other program has read it. | Nothing. If Claude does not react, write to it in the chat. |
| Ticked, but not saved. Save to send your answers. | The box is ticked, but the file does not have everything yet. | Press "Save". |
| VS Code could not save the file. Its message says why. | VS Code refused to save. | Read VS Code's message, remove the cause, then press "Save". |
| Changed after sending | You changed the text after sending, so it has to be sent again. | Press "Send". |
| Not saved, so Claude does not know that you paused. | You emptied or deleted the box after sending, but the file may still have the tick. | Press "Save". If that does not help, read VS Code's message and remove the cause. |
| The file has changed. Not sent. | New text arrived before your answers were sent. It is in the view now, next to your answers, and the "done" box is empty. | Read it, then press "Send". |
| Could not be sent. | VS Code did not accept the change. | Press "Send" again. |

Two more messages can appear in every Markdown file, see [Changes from outside](#changes-from-outside).

The sign works in the line of a task, not inside a code block. With several, the last one counts.

**Buttons for the steps of a manual check.** Claude can ask you to try something out, step by step. Each step has a heading, says what to do and what you should see, and ends with two tasks that have hidden signs. In the formatted view the two tasks are two buttons:

```markdown
## 1. The button "Send" is easy to see

**Do:** switch to a dark theme and look at the button.

**You should see:** a button that stands out from the page. <!-- graspmark:expect -->

- [ ] OK <!-- graspmark:ok -->
- [ ] Something else <!-- graspmark:other -->

Remark:
```

- **"OK":** the button gets a tick, and the next step without an answer comes into view.
- **"Something else":** the button gets a tick, and the cursor goes to the end of the step, so that you can type a remark at once.
- **To change your mind,** click on the other button. A click on the button with the tick takes the answer back. Ctrl+Z works too.
- **"Repeat"** is there instead of the two buttons when Claude has already carried out the step. You do not have to do anything. To try it yourself, click on "Repeat", and the two buttons appear.
- **Each click on an answer is saved at once, but it sends nothing.** When you have finished, press "Send". A click after sending is a change like any other: Claude waits until you press "Send" again.

The texts of the buttons can be in any language. If a step has only one of the two signs, or one of them twice, you see plain tasks. You see the tasks as text while the cursor is in their lines.

**Sound for new questions.** On Windows, Graspmark gives a sound once for each new round of questions, so you do not have to look whether an AI waits for you. It needs no skill: the AI only writes the file.

- A question file is a file whose name ends with `-dialogue.md`, or `-dialogue-2.md`, `-dialogue-3.md` and so on, with a heading and an empty "done" box. It does not have to be open.
- VS Code has to run. Graspmark finds the question files of the opened folders, the files on a tab, the files that it has seen before, and those of the projects that you trust in Claude Code (in the main folder of the project, in `.doc`, and in the folder of the setting "Folder"). When VS Code starts and a round waits that had no sound yet, you hear it then. So the first start after an update can give several sounds at once.
- Outside the opened folders Graspmark looks every 3 seconds, so the sound can come a moment later. There only your own value of "Sound" counts, not the one of that project. It does not watch those folders, so you can still rename them.
- To find new projects, Graspmark reads the list of Claude Code (`.claude.json` in your home folder, or in the folder of `CLAUDE_CONFIG_DIR` when VS Code has that variable). It takes only the folders of the projects from it. It keeps the paths of the question files that it has seen in its own storage, and no text of them.
- If you answer before the signal, it is left out. A changed heading counts as a new round.
- After the sound, a voice of Windows says the name of the project and the number of the question file, for example "Shop 2". `Shop-dialogue.md` has the number 1. "Voice Volume" sets how loud the voice is, and the setting "Signal" turns it off.
- The setting "Sound" chooses one sound, two sounds or none, and "Sound File" and "Wake Sound File" choose your own files. See [the settings](#settings-for-questions).
- A sound for new questions stops after 60 seconds, also when your file is longer. The voice belongs to these 60 seconds.
- There is no sound while VS Code is closed, on macOS and Linux, when VS Code works on another computer (WSL, SSH), and when the window of VS Code is in Restricted Mode. A project without Claude Code rings only when its folder is opened, or its question file is on a tab or was seen before. If you have turned off the watching of files (`files.watcherExclude`) for an opened folder, you hear it only at the start.

## Set up Claude Code

With one command, [Claude Code](https://claude.com/claude-code) learns to ask you in a Markdown file, to open this file by itself in the VS Code window of the project, and to go on when you press "Send".

1. Run "Graspmark: Set up Claude Code" from the command palette (Ctrl+Shift+P).
2. Graspmark shows what it will do: it runs a line in a terminal, which connects Claude Code to Graspmark, it installs the skill, which teaches Claude to ask in a file, and it adds [the check of diagrams](#the-check-of-diagrams) to the settings of Claude Code. Press "Set up".
3. Start a new Claude Code session.

You need [Node.js](https://nodejs.org/) 18 or newer, and the command `claude` in your terminal. If a part is there already, the command names only the others. If all three are there, it says so and changes nothing.

**Updates.** You do this only once. When you install a newer Graspmark, it updates the skill and its part of the connection the next time VS Code starts. If you have set up Claude Code before Graspmark had the check of diagrams, run the command once more to add it. If you have changed the skill, Graspmark asks before it replaces it, at each start of VS Code until you answer. After "Keep my skill" it asks again only when there is a newer skill. To replace it later, run the command again. If you delete the skill, it stays away until you run the command.

**The skill as a plugin.** You can install the skill from inside Claude Code instead, version 2.1.275 or newer: run `/plugin install graspmark --marketplace zzt108/GraspMark` in a terminal session, for all projects, and use the command of Graspmark only to connect. Graspmark then does not install a second skill, and does not update the plugin: run `claude plugin update graspmark@graspmark` in your shell for that. Use one of the two ways, not both, or Claude sees the skill twice.

### The check of diagrams

When Claude has written or changed a Markdown file, Claude Code starts the check of Graspmark. If a PlantUML diagram in the file is wrong or uses old syntax, Claude gets the line and the message, and can repair it before you see it. If all diagrams are correct, nobody notices the check.

- It needs Claude Code 2.1.139 or newer. `claude --version` shows yours. With an older one, each edit would give an error, so update Claude Code before you run "Graspmark: Set up Claude Code": the command always adds the check. To go without the check, [remove its entry](#remove-it-from-claude-code) afterwards.
- It works in all projects, also without the skill. A file that Claude writes with a command of the shell is not checked. A question file is always checked when Claude hands it over.
- Claude hears nothing about a diagram with a library of PlantUML, such as `<C4/...>`, an archive (`!import`), a web address, a kind that Graspmark does not have, such as ditaa, or a drawing that is too large for Graspmark, because another program may draw it. So a wrong name of a library or an archive, or an error behind a library, stays silent too. In a question file, Claude has to replace such a diagram, because you read it in Graspmark.
- Claude still gets a message in some rare cases in which another program may draw the diagram: a sprite from an SVG file, a comment in front of `@startditaa`, and an included file that is outside of the project, larger than 1 MB or named with its drive (`C:/...`).
- If the check itself fails, Claude Code tells you, and the file stays as it is.
- The check is an entry in `settings.json` in the folder `.claude` of your home folder, or in the folder of `CLAUDE_CONFIG_DIR` when VS Code has that variable. Graspmark inserts only this entry and leaves the rest of the file as it is. If it cannot read the file, it changes nothing and tells you why.

### How Claude asks

- The page with new questions does not take the keyboard from you while you type in another page.
- Each piece of work, such as a pull request, has a question file of its own until it is finished. With several, the names end with `-2`, `-3` and so on.
- The first line of the file is always in English. It says whose turn it is, also when Claude needs you in another place, such as a terminal.
- When Claude has finished the work, you hear the sound and a voice that says "Shop finished", and the file shows how the work ended. With `soundFile` in the setting "Signal" you hear only the sound.

**Where the questions are.** The question file is named after the project: `<Project>-dialogue.md`, in the folder `.doc` when the project has one, else in its main folder. Keep it open in a tab; each round of questions replaces the last one. Git does not see the file.

**Sounds.** On Windows you hear when Claude needs you. [Graspmark gives the sound for new questions](#question-files-and-the-send-button). The skill plays the sound file of the setting "Sound File" when the work for your answers is finished, and another one when the work goes on in a new session. The first line of the question file says whether questions wait or the work is finished. The settings below choose the sounds or turn them off.

### Settings for questions

The gear on the toolbar opens them, and so does "Graspmark: Open settings" in the command palette or in the "..." menu of the tab. The `graspmark.questions.*` settings, the first ten below, count from the next round of questions on. The extension reads Sound, Signal, Voice Volume, Sound File and Wake Sound File for new questions. You can set the first four for yourself or for one project, and the others only for yourself. The `graspmark.view.*` settings, the last four, count at once, and only your user settings can set them.

| Setting | Choices |
| --- | --- |
| Ask In File | `whenUseful`: several questions, or one that needs an explanation. `always`: every question. `onlyWhenAsked`: only when you ask for a file. |
| Folder | Another folder for the question file, relative to the project. Its name may hold letters, digits, spaces and `.`, `_`, `-`, `/`; with any other sign the setting does not count. |
| Diagrams | `plantuml`, `images` or `none`. |
| Sound | `once`: the signal. `twice`: a short wake-up sound, and about 12 seconds after it the signal, for a Bluetooth speaker that sleeps. `off`: no sound. On Windows only. |
| Signal | `spoken`: for new questions, you hear the sound, and then a voice says the name of the project and the number of the question file, such as "Shop 2". When Claude Code is [connected](#set-up-claude-code), it also says "Shop finished". `soundFile`: you hear only the sound, also when the voice cannot speak. |
| Voice Volume | How loud the voice is, from 0 to 100. 100 is as loud as the volume of Windows allows. The sounds do not change. |
| Sound File | Your own sound for new questions and for finished work: the absolute path of a `.wav` file on a drive of your computer. If the file cannot be played, you hear the usual sound. The same holds for the next three. |
| Wake Sound File | Your own wake-up sound for a question. Take a short one, because the signal waits for its end. |
| Handoff Sound File | Your own signal when the work goes on in a new session. |
| Handoff Wake Sound File | Your own wake-up sound when the work goes on in a new session. |
| Toolbar | Shows or hides the toolbar. See [Hide the toolbar](#hide-the-toolbar). |
| Font Size Source | `editor` or `graspmark`. See [Text size](#text-size). |
| Font Size | The own text size in pixels. See [Text size](#text-size). |
| Keyword Style | `colour` or `background`. See [Code blocks: colours](#code-blocks-colours). |

What you write in the chat or in a `CLAUDE.md` wins over the settings.

**Limits:**

- Claude notices the answer only while its session runs. After that, write "done" in the chat.
- Claude notices a pause only between two steps. What it did before that stays done.
- Claude does not find the settings of VS Code Insiders, of a VS Code profile, of a `.code-workspace` file, or of a VS Code on another computer (WSL, SSH). Write your wishes into the `CLAUDE.md` of the project instead.
- The scripts are tested on Windows only, and they play sounds only there.
- Without the skill there is no sound for a new session, and none for finished work unless Claude Code is [connected](#set-up-claude-code). The sound for new questions needs the extension, not the skill.
- The extension finds the settings of VS Code Insiders, of a profile and of a `.code-workspace` file, the scripts do not.

### What it stores

The skill is in the folder `.claude/skills/graspmark` of your home folder. Claude Code reaches Graspmark through a small program, the bridge. It keeps its files in the folder `.graspmark` of your home folder:

- `bridge`: a copy of the program and of the engine that checks diagrams, with their licences, about 6 MB. Graspmark renews it when VS Code starts, and never replaces a newer copy.
- `windows`: a small file for each open VS Code window, with a key. Only a program that can read this key can open a page. The file goes away when the window closes.
- `skill.json`: which version of the skill Graspmark has installed, and a checksum of each of its files.
- `rounds`: for each question file its path, the name of the work, the number of the pull request, the number and the heading of the round, whether it is answered, times, and a checksum. It holds no other text of the file.
- `works`: for [the page Work](#the-page-work), a small file for each piece of work that Claude has told about: the main folder of the project, the name of the work, the number of the pull request, the stage and the time when Claude told it, Claude's reports with their times, the estimated end, the path of the file with the tasks, and the time of the last change. It holds no text of a document. The bridge deletes it when Claude finishes the work or says that it has ended. Else it stays, also when the page does not show the work any more.

If Git would see the question files, the bridge adds a line to `.git/info/exclude` of the project.

An error of the bridge can name the path of a file, and Claude Code can write it into its logs. It never holds the text of a document.

### If Claude Code does not work with Graspmark

| What you see | What to do |
| --- | --- |
| The terminal does not find `claude` | Install [Claude Code](https://claude.com/claude-code) for the terminal, then close VS Code and start it again. |
| `/mcp` in Claude Code says that `graspmark` has failed | Often `node` is missing: run `node --version` in a terminal. Install [Node.js](https://nodejs.org/), then start a new session. |
| Claude Code says that `graspmark` exists already | It has an entry with another path. Run `claude mcp remove --scope user graspmark`, then "Graspmark: Set up Claude Code" again. |
| Claude does not ask in a file | Start a new Claude Code session. If `/skills` does not list `graspmark`, run "Graspmark: Set up Claude Code" again. |
| Graspmark did not add the check of diagrams | The message names the file and the reason. Correct the file, then run "Graspmark: Set up Claude Code" again. |
| After each edit, Claude Code shows an error that names `check-edit` | Update Claude Code to 2.1.139 or newer. If you have deleted the folder `.graspmark`, [remove the entry](#remove-it-from-claude-code). |
| The page does not open | Open the project in VS Code. A window in Restricted Mode does not open pages. |
| Claude says that the bridge or Graspmark needs an update | For the bridge, start a new Claude Code session. For Graspmark, install the newest version and reload the window. |

To connect without the command, run this line with your own home folder in it:

```
claude mcp add --scope user graspmark -- node "<home folder>/.graspmark/bridge/bridge.js"
```

### Remove it from Claude Code

1. Run `claude mcp remove --scope user graspmark`.
2. Delete the folder `.claude/skills/graspmark` of your home folder.
3. Open `settings.json` in the folder `.claude` of your home folder. Under `hooks`, `PostToolUse`, remove the entry that names `.graspmark/bridge/bridge.js` and `check-edit`.
4. Then you can delete the folder `.graspmark`. If the entry is still there, Claude Code shows an error after each edit.

## The page Work

Claude can work on several projects at once. The page "Work" shows in one place where each work stands, for all projects on your computer. A work is one job that Claude does in a project, such as "Export to PDF".

**Open it** with a click on the text in the status bar of VS Code, or with the command "Graspmark: Show work". The text is "Waiting for you: 2" when two works wait for you, and "Work" when none waits. It appears only after Claude has used the bridge for the first time on this computer. To turn it off, set `graspmark.work.statusBar` to `false`. The command still opens the page then.

The page has up to three lists. The works of the opened folder come first. Then "Claude's turn" is in the order of project and work name, so that a report does not move a work. The other two lists have the latest activity first.

| List | Which works it shows |
| --- | --- |
| ⏳ Waiting for you | Claude has a question for you, waits for your next "Send" after a pause, or needs you in another place. A work stays here, however old it is. It leaves when you send your answers, when Claude goes on, or when you delete the question file. |
| 🛠️ Claude's turn | Claude has no open question for you. |
| 💤 No progress for more than 7 days | It is Claude's turn, and the last activity is more than 7 days old. |

After 30 days without activity, a work under "Claude's turn" or "No progress" leaves the page. It comes back with a new activity. An activity is: Claude asks, reads answers or tells something about the work, you send answers, or the file with the tasks changes. A finished work leaves the page at once.

For a work under "Waiting for you" or "Claude's turn", the page shows what it knows of these:

- the name of the project and of the work. A number behind the project, as in "Shop-2", names the question file: `Shop-dialogue.md` is 1, `Shop-dialogue-2.md` is 2. A work without a question file has no number.
- a link to the question file, if the work waits for you, else the time of the last activity
- the stage, such as "Phase 3, implementation", and the time when Claude told it
- how many tasks are ticked, if Claude has named a file with tasks, and a link to the first open one
- the number of the pull request

For a work under "Claude's turn", the page also shows:

- when Claude expects to be done, and "Overdue" after that time. An estimate that Claude told before it last read your answers is not shown.
- "No news for 12 minutes", when there was no activity for 7 minutes or more
- Claude's reports, the oldest first, each with its time. They stay until the work is finished.

A work without progress has one line with its name and the time of the last activity. At the top of the page, a picture gives an overview: at most 12 works that wait for you or are Claude's turn, and only the number of the works without progress.

- **The page is only for reading.** Links, search, copying and the switch to the plain text work. It is not saved as a file, and it adds nothing to your projects.
- **While it is open, it refreshes itself** every few seconds.
- **A stage can be out of date,** because Claude can forget to tell a new one. So the page shows when Claude told it.
- **Claude reports only between two steps.** Graspmark asks it for a report about every 5 minutes, but it cannot fetch one. During a long command nothing new arrives, and the page says how long there has been no news.
- **Claude sessions that ran before the update of Graspmark** do not tell stages or tasks. Start a new session.
- **With the scripts of the skill instead of the bridge,** the page shows only the works that wait for you.
- **If the data of a work cannot be read,** one line says how many works are left out. An update of Graspmark can help.

## Changes from outside

![A line from you and a line from Claude stand on the page together](images/same-file.svg)

You can keep a file open while another program, such as Claude Code, changes it. The same holds for a second view of the same file in VS Code.

- The change appears in the formatted view at once, and typing keeps it.
- If you and the other side change the same line at the same moment, both versions stay: yours directly below the other one. Delete the one you do not want.
- This also works while you have unsaved changes: the new text appears next to them, and the file stays unsaved until you save it. If you and the other program changed the same line, its version stands first and yours below it.
- Ctrl+Z takes back only what you typed, not the text from outside.

**Saving keeps the text of both.** Before Ctrl+S, automatic saving, or "Save" in the question when you close a tab, Graspmark looks into the file. If it finds new text, it puts it into your document first. So the saved file can hold lines that you have not seen yet. "Send" is more careful: it sends nothing until you could read the new text.

**"Merge".** If the file had unsaved changes before you opened the formatted view, Graspmark cannot tell who changed what. Then the bar below the text asks you:

| The bar says | What you can do |
| --- | --- |
| The file has other text than this view. "Merge" keeps the lines of both. | Press "Merge", then delete what you do not want. A line that one side has changed can stand there twice, and a deleted line can come back. If you save without a click, Graspmark merges by itself, but only text that the other program wrote after you opened the view. For older text VS Code can refuse the save again until you press "Merge". |
| The file has newer text that Graspmark cannot read. Copy your changes, then run "File: Revert File" to see it. | The new text has characters that the encoding of your document does not know. "File: Revert File" in the command palette throws away your unsaved changes, so copy them first. |

**What is not protected:**

- "File: Save without Formatting", and saving while the window closes. VS Code then either refuses to save or, in rare cases, overwrites the text of the other program without a warning.
- Text that another program writes in the moment between Graspmark's last look and the save, if it is exactly as long as the old text or has an older date.
- Text that another program wrote before you opened the formatted view, over changes that you had not saved. VS Code refuses most of these saves, and then you can press "Merge".
- New text that Graspmark cannot read, if VS Code does not notice it either. Do not save while the bar tells you about such text.
- Text that another program writes several times while a save takes more than 2 seconds.
- Any new text, if another VS Code extension is so slow before a save that no time is left for Graspmark.
- Files on network drives: not tried.

**If VS Code says "Failed to save",** do not click "Overwrite", unless you want your text to replace the text of the other program in the file.

For a moment before such a save the file gets an old date (1 January 1990), because VS Code would refuse the save otherwise. If the save fails, the real date comes back after 5 seconds, or when you close VS Code.

## Getting an older text back

Graspmark makes no backups. Use Git, or VS Code's Local History: right-click the file in the Explorer and choose "Open Timeline". VS Code adds an entry each time it saves the file, also from the formatted view.

Local History does not hold:

- the text before the first save in VS Code
- a change that only another program made
- files above 256 KB (setting `workbench.localHistory.maxFileSize`)

## Privacy

- Opening a document sends nothing to the network. The only requests are for web images, after your click. A link to a website opens in your browser, and a mail address in your mail program, after Ctrl+click.
- Graspmark does not write the text or the paths of your documents to logs. Only an error of [the bridge](#what-it-stores) can name a path, in the logs of Claude Code.

## Limits

- Underline is not offered: Markdown has no sign for it.
- Pasting inserts plain text, also from Word or a web page.
- The numbers of a numbered list change when it gets, loses or moves an item. This is the only place where an edit changes more than what you edit.
- A file with both kinds of line ending gets one kind when it is saved, as in VS Code's plain-text editor.
- Mermaid diagrams and formulas show as source.

## Something does not work

| What you see | What to do |
| --- | --- |
| Shift+Alt+V does nothing | Is the focus in the terminal? See [Open the formatted view](#open-the-formatted-view). |
| VS Code's View menu opens instead | The active tab is not a `.md` file. |
| "The active tab is not a Markdown file." | This also appears in VS Code's own Markdown preview, which does not tell which file it shows. Go to the tab with the text and switch there. |
| "The active tab is not a formatted view." | You ran "Open plain text", but the active tab does not show the formatted view. Go to the tab with the formatted view and run it there. |
| Letters you type do not appear | Click into the text. See [Write and format](#write-and-format). |
| A diagram shows as source | See [Diagrams](#diagrams). A message below the source says what is wrong. |
| An image shows as Markdown | See [Images](#images) for what is shown as a picture. |

Anything else: [open an issue](https://github.com/zzt108/GraspMark/issues). Please do not put private text from your documents into it; issues are public.
