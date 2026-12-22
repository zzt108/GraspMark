# Facts: test setup for the original code

Checked on 2026-12-22. Input for the design options.

## Requirements

- User: "what if 1st we build the project then make bdd testing around it." Order: build the original code, put BDD tests around it, record its failures, only then change it (backlog: harness before the CKEditor 35 to 49 upgrade).
- Milestone 0 checks: one command builds an installable `.vsix`; unit tests and a VS Code integration test run (Windows only); the 25 samples report their current failures; document text appears in no log.
- Rules describe the wanted behaviour. Today's failures are marked as known failures, not written down as rules.
- Milestone 1 may replace CKEditor, so rules must not depend on it.

## Limits and earlier decisions

- Windows only. Node 24 LTS (decided). Installed today: Node 23.11.0, npm 11.6.2, VS Code 1.151.1.
- `ckeditor5-build-markdown` must not be rebuilt before the upgrade: the committed build is 35.4.0, the lock file pins 35.1.0.
- Samples in `test/samples/roundtrip/` are never edited; compare exact bytes. Baseline: `test/samples/roundtrip-baseline.json` (4 of 25 unchanged).
- The author must be able to explain every part.

## Build of the original code

- `npm ci`: works, 275 packages, 19 known vulnerabilities (4 critical).
- `npm run webpack`: exit 0, 5 Prettier warnings, `dist/extension.js` 5.9 MB. No tracked file changed.
- No `.vsix` command exists yet.

## How a document travels today

1. Host sends the whole text, line ends changed to `\n`: `updateWebview`, `src/markdownEditor.ts:83-91`.
2. Webview puts it into CKEditor: `setEditorContent`, `src/markdownEditorInitScript.js:24`.
3. On a change the webview posts the whole text: `change:data` listener, same file.
4. Host formats it with Prettier (`src/markdownEditor.ts:199`), restores the line ends and replaces the whole document (`:217`).

- A round trip therefore needs steps 2 to 4: browser code and host code.
- The init script expects `window.editor` and `acquireVsCodeApi()` (`:15`), so a plain browser page can host it with a small stand-in.
- `updateTextDocument` is private and calls the `vscode` module, which exists only inside VS Code.
- Text is logged at `src/markdownEditor.ts:89, 99, 132, 194` and `src/markdownEditorInitScript.js:25, 85`; the editor build also logs (backlog).

## Packages (npm, 2026-12-22)

| Package | Version | Node |
| --- | --- | --- |
| `vitest` | 5.1.2 | 22.12+, 24, 26+ (not 23) |
| `@amiceli/vitest-cucumber` | 8.0.1 | needs Vitest 5 |
| `@cucumber/gherkin` | 43.1.2 | |
| `playwright` | 1.66.1 | 20+ |
| `@vitest/browser-playwright` | 5.1.2 | |
| `@vscode/test-electron` | 4.0.0 | 24.5+ |
| `@vscode/test-cli` | 0.0.16 | 20.19+, 22.12+ |
| `@vscode/vsce` | 4.1.1 | 22+ |

The `test-review` template was smoke-tested with Vitest 5, vitest-cucumber 8 and gherkin 43.
