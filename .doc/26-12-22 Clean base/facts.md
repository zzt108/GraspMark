# Facts for the design (Milestone 0b)

Collected on 2026-12-22 at commit c430b77. "Read" means from the code, not seen running.

## Identity

- `package.json`: name `markdown-wysiwyg`, publisher `adamerose`, version 0.7.7, licence `GPLv3`, VS Code `^1.32.0`. View type `markdownEditor.customEditor`, commands `markdownEditor.openCustomEditor` and `markdownEditor.openDefaultEditor`, context key `markdownEditor.editorIsActive`.
- The user has uninstalled the original extension (checked: not registered in VS Code 1.151.1, folder gone). The new identifiers still allow both side by side.
- The original binds Ctrl+Shift+E in Markdown files. In a plain VS Code that key shows the Explorer.
- The old view type is also in `test/probe/realWindow.ts:8`.
- `LICENSE.txt` says "version 3 of the License, or (at your option) any later version".

## Package

- `dist/extension.js` is 5.9 MB in a development build; `dist` with its source map is 13 MB. The editor build has a 5.7 MB source map.
- `src/markdownEditorInitScript.js` is loaded as it is, without webpack.
- `vsce` is not a dependency; `NOTES.md` says to install it globally.

## Page

- The policy sets only `script-src`, so images, styles and fonts are free, and there is no `localResourceRoots`.
- The committed editor build imports a font from `fonts.googleapis.com` (`ckeditor5-build-markdown/src/styles.css:1`). Corrected on 2026-12-23 (first only read, now tried in Chromium): the import is not at the beginning of its style sheet, so the browser ignores it and never asks Google for the font, also without any policy.
- `test/browser/editorPage.ts` treats a blocked style or font as an error.
- Remote images load when a document is opened. Read.

## Data loss

- `markdownEditorInitScript.js` restores text from the webview state and sends it to the host as an edit (known issue).
- `updateTextDocument` starts `applyEdit` without waiting, so the second of two edits is lost (known issue).
- Seen on 2026-12-22 in the test copy of VS Code, driven by Playwright (`_electron`), with a file holding `alpha`. Letters typed with real key presses directly after opening:
  - without a pause between the keys: only the first letter reached the file, in 3 of 3 trials. After the save the page lost the other letters too.
  - 60 ms or 120 ms between the keys: nothing lost, 2 of 2 trials each.
  - later typing in the same document, 0 to 200 ms between the keys: nothing lost, 12 of 12 trials.
- Read: the save listener sends the document's text to the page. With edits waiting in line, that text could be older than what the page shows. The repair must cover this too.
- Read: the page posts edits even before the document's text has arrived. A key typed into the still empty editor would replace the whole document.

## Checking the page inside VS Code

- Tried on 2026-12-22 with throwaway scripts: Playwright 1.66.1 starts the pinned VS Code 1.151.1, clicks the button that switches the views, reads the text in the page, types, and saves. The whole trial takes about 9 seconds.
- A file named on the command line opened in the plain-text editor although the formatted view is the default today, so the check must switch the view itself.

## Trial of the two repairs

Tried on 2026-12-22 in a throwaway copy of the built extension, started from a folder with only the files of the package:

- With the policy of the spec and two `localResourceRoots`, the page showed toolbar, icons and text in VS Code. The image from the web did not load.
- With edits carried out one after the other, nine letters typed without a pause directly after opening all reached the file, 3 of 3 trials.

## Lint

With `env` moved out of `rules`, `test` has 3 errors (empty functions) and `src` has 6: one `require`, four `let` that should be `const`, one missing `break` (`markdownEditorInitScript.js:96`, harmless today).
