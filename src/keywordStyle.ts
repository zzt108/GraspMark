/** The setting that says how the most important words of Gherkin and of messages stand out in all formatted views. */
import * as vscode from 'vscode';

const SETTING = 'graspmark.view.keywordStyle';

/** As it is written: the page takes any other value than "background" for the default. */
export const keywordStyle = (): unknown => vscode.workspace.getConfiguration().get(SETTING);

/** Calls `changed` after each change of the setting. */
export const onKeywordStyleChanged = (changed: () => void): vscode.Disposable =>
	vscode.workspace.onDidChangeConfiguration((event) => {
		if (event.affectsConfiguration(SETTING)) changed();
	});
