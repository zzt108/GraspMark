/**
 * The formatted view that is active, and its document. VS Code does not tell: with a
 * CustomTextEditor, `vscode.window.activeTextEditor` is always undefined.
 * https://github.com/microsoft/vscode/issues/102110#issuecomment-656868579
 */
import * as vscode from 'vscode';

let activeDocument: vscode.TextDocument | undefined;
let activePanel: vscode.WebviewPanel | undefined;

/** The "when" clauses in `package.json` use it to choose the buttons and keys. */
function setFormattedViewActive(active: boolean): void {
	vscode.commands.executeCommand('setContext', 'graspmark.formattedViewActive', active);
}

/** To be called when a view is opened and whenever it becomes active or inactive. */
export function viewStateChanged(document: vscode.TextDocument, panel: vscode.WebviewPanel): void {
	if (panel.active) {
		activeDocument = document;
		activePanel = panel;
		setFormattedViewActive(true);
	} else {
		viewLeft(panel);
	}
}

/** The view was closed or is not active any more; another one may be active already. */
export function viewLeft(panel: vscode.WebviewPanel): void {
	if (panel === activePanel) setFormattedViewActive(false);
}

/** The document of the formatted view that was active last. */
export const lastActiveDocument = (): vscode.TextDocument | undefined => activeDocument;
