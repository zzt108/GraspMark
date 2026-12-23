# Developer notes

## Commands

Run in the repository root, with Node 24.5 or a newer 24.x.

```
npm ci
npm --prefix test ci

npm run webpack                     # development build
npm run package                     # production build and .vsix
npm test                            # fast tests, without VS Code (seconds)
npm run test:all                    # all tests, starts VS Code twice (about 1.5 minutes)
npm run lint
npm --prefix test run typecheck

code --install-extension graspmark-<version>.vsix
```

The version of the package is `0.1.<N>`: the first two numbers come from `package.json`, and `<N>` is the highest pull request number among the empty files `.version/pr-<N>`. Each pull request adds its own file.

Do not rebuild `ckeditor5-build-markdown` before the CKEditor upgrade: it replaces the committed editor build with an older version.

## Architecture

- `src/extension.ts` registers the custom editor and the two commands.
- `src/markdownEditor.ts` (`MarkdownEditorProvider`) is the host side: it shows the webview and writes its text into the document.
- `src/pageSync.ts` decides which text the page gets and when; `src/messages.ts` lists the messages between page and host.
- `src/activeView.ts` knows which formatted view is active.
- `src/markdownEditorInitScript.js` runs inside the webview, together with the CKEditor build in `ckeditor5-build-markdown/build/`.
- Host and webview talk with [`postMessage`](https://code.visualstudio.com/api/extension-guides/custom-editors#custom-text-editor).
