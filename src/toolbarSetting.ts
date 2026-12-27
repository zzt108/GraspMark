/** The setting that shows or hides the toolbar of all formatted views. */
import * as vscode from 'vscode';

const SETTING = 'graspmark.view.toolbar';

// VS Code reports a failed write only to the extension.
const NOT_WRITTEN_MESSAGE = `Graspmark: the setting "${SETTING}" could not be written, so the toolbar stays as it is. Your settings.json may have an error.`;

/** Anything but `false` counts as the default, for example a text written by hand. */
export const isToolbarShown = (): boolean => vscode.workspace.getConfiguration().get(SETTING) !== false;

/** Writes the setting. The views follow when VS Code reports the change. */
export async function setToolbarShown(shown: boolean): Promise<void> {
	try {
		await vscode.workspace.getConfiguration().update(SETTING, shown, vscode.ConfigurationTarget.Global);
	} catch {
		void vscode.window.showErrorMessage(NOT_WRITTEN_MESSAGE);
	}
}

/** Calls `changed` after each change of the setting, also one by hand. */
export const onToolbarSettingChanged = (changed: () => void): vscode.Disposable =>
	vscode.workspace.onDidChangeConfiguration((event) => {
		if (event.affectsConfiguration(SETTING)) changed();
	});
