# Specification: a key of its own for the switch, wherever the focus is

Status: written on 2026-12-25 with the decisions of the user; approved by the user on 2026-12-25. Issue: `001 switch key without focus.md`.

## 1. Context & Goal

Ctrl+Shift+E switches between plain text and formatted view. VS Code asks the "when" clause of a key in the place that has the focus. `resourceLangId` and `resourceExtname`, which our clause uses, belong to an editor or to the file selected in the Explorer. With the focus in the Explorer and no `.md` file selected there, both are empty, and VS Code runs its own command of the same key.

Goal: `Shift+Alt+V` switches the view of the `.md` file in the active tab, also when the focus is outside the text. The terminal is an exception (section 4). Ctrl+Shift+E belongs to VS Code again.

## 2. Affected Files

- `package.json`: the two keys and their "when" clauses. On a Mac the same key. The buttons in the title bar stay; they belong to their editor already.
- `test/support/markdownFiles.test.ts`: checks the clauses of the keys and of the buttons apart, and the key itself.
- `test/features/View.feature`, `test/features/steps/View.steps.ts`: new examples of `View.SwitchCommands`.
- `test/window/realVsCode.ts`, `test/window/observations.ts`: a file outside the opened folder, and the focus in the Explorer.
- `README.md`: the new key.
- `.doc/rules-overview.md` (generated).

- `src/extension.ts`: the command takes the file of the active tab (added after the QA review, user, 2026-12-25).

## 3. Architecture & Data Flow

VS Code keeps one value for the whole window: `activeEditorAvailableEditorIds`, the views in which the file of the active tab can be opened. Graspmark's view is in the list for every `*.md` file, because `package.json` says so. So the list of files stays in one place.

- To the formatted view: `(activeEditorAvailableEditorIds =~ /(^|,)graspmark\.formattedView(,|$)/ || (editorLangId == markdown && !notebookEditorFocused)) && !graspmark.formattedViewActive`. A Markdown cell of a notebook has the language Markdown too; without the last condition the key would close the notebook.
- To the plain text: `graspmark.formattedViewActive`. The extension sets it, and it is true only while a formatted view is the active tab.

The command "Open formatted view" takes the file from the active tab, not from `vscode.window.activeTextEditor`: the Output panel is a text editor too, and VS Code names that one when it was used last. In a comparison it takes the right side.

`Shift+Alt+V` is free in VS Code 1.151.1, in the extensions that the user has, and in the formatted view. Ctrl+Shift+V was looked at and left out: in the formatted view it pastes as plain text.

Left out: a value of our own for "a Markdown file is active". It needs code, and the extension would have to be loaded at every start of VS Code.

## 4. Edge Cases & Risks

- **The old key:** who is used to Ctrl+Shift+E gets the Explorer. `README.md` names the new key; who wants the old one can set it in VS Code.
- **Alt+Shift** alone changes the keyboard language in Windows. It does so only when no other key is pressed with it; not tried here.
- **Another file type is active and a `.md` file is only selected in the Explorer:** our key does not apply, and VS Code opens its own View menu (Alt+V). Before, our command would run and could only show an error (from reading the code).
- **Markdown under another ending** (`.markdown`) **or not saved yet:** the key works only with the focus in the text. The view is offered for `*.md` only.
- **The focus is in the terminal:** VS Code gives the key to the shell, and nothing switches. `README.md` names the exception and the setting `terminal.integrated.commandsToSkipShell`.
- **VS Code's own Markdown preview is the active tab:** VS Code does not tell an extension which file it shows. The key shows an error message, as the old key did.
- **`activeEditorAvailableEditorIds` is VS Code's own value.** If a later version changes it, the key stops working outside the text. The slow test would show it.

## 5. Verification Strategy — Rules & Examples

| Rule ID | New / Changed | Examples (input → expected) | Open questions | Feature file |
| --- | --- | --- | --- | --- |
| `View.SwitchCommands` | Changed | `SKILL.md` outside the opened folder, focus in the Explorer, `Shift+Alt+V` twice → formatted view, then plain text; Ctrl+Shift+E in a Markdown file → the Explorer has the focus, the view stays. The examples of today get the new key. `a.md` as plain text, focus in the Output panel, `Shift+Alt+V` → formatted view; Markdown cell of a notebook, `Shift+Alt+V` → the notebook stays open. New wording: "The switch opens the other view of the same document, also when the focus is outside the text." (user, 2026-12-25) | none | `View.feature` |

- Fast: each key's clause is read and its pattern tried: the list with our view → yes; an empty list, another view, a longer name → no. Neither key uses `resourceLangId` or `resourceExtname`.
- Tried with changed copies of the package, by scripts: `Shift+Alt+V` switches `SKILL.md` outside the folder and `a.md` in it both ways, from the text and from the Explorer. It writes nothing and opens no menu. In a `.ts` file nothing switches. Ctrl+Shift+E goes to the Explorer.
- Manual check: none. The slow test presses the real key in the real VS Code. The user tries the installed version after the merge.
- Bug class: the new example in the real VS Code and the check of the clauses.

## 6. Diagrams

```plantuml
@startuml
start
:Shift+Alt+V;
if (Is the formatted view the active tab?) then (yes)
  :Show the plain text;
elseif (Can the file of the active tab\nbe opened in the formatted view?) then (yes)
  :Show the formatted view;
else (no)
  :VS Code opens its own View menu;
endif
stop
@enduml
```
