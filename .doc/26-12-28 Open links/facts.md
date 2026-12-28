# Facts: opening links

Read in the code of Graspmark and in the program files of VS Code 1.151.1 on 2026-12-28. Nothing was tried in a running VS Code.

- A link is only drawn: `link` in `src/editor/preview.js` for the text, `write` in `src/editor/tables.js` for the cells of a table. Neither keeps the address.
- `definedLabels` in `preview.js` knows which labels are defined, but not their addresses. In a table, a link by label shows as source.
- The parser also finds bare addresses (`URL`) and `<https://...>` (`Autolink`). The view does not mark them.
- `imageAddress.ts` resolves addresses for the page. `includeFiles.ts` refuses servers, drives and schemes by the text of the path.
- Hidden formatted views keep running (`retainContextWhenHidden`), so a message can reach a view that another tab covers.
- `vscode.env.openExternal` goes through the check of VS Code for unknown web addresses (`validateLink`). VS Code asks unless the domain is trusted. The extension cannot skip this.
- `vscode.openWith` takes a view, a column and `preview: false`.
- To be tried first in Phase 3: what `vscode.open` with a column does with a program file (`.exe`), a folder and a file that is not there.
