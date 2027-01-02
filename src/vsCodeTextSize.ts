/** The settings for the text size through VS Code. */
import * as vscode from 'vscode';
import { EDITOR_SIZE, OWN_SIZE, SIZE_SOURCE, TextSizes, type WriteLevel } from './textSize';

// VS Code reports a failed write only to the extension.
const NOT_WRITTEN_MESSAGE =
	'Graspmark: the text size could not be written, so it stays as it is. Your settings.json may have an error or unsaved changes.';

const configurationOf = (document: vscode.TextDocument) =>
	vscode.workspace.getConfiguration(undefined, { uri: document.uri, languageId: document.languageId });

const TARGETS: Record<WriteLevel, [vscode.ConfigurationTarget, boolean]> = {
	globalValue: [vscode.ConfigurationTarget.Global, false],
	workspaceValue: [vscode.ConfigurationTarget.Workspace, false],
	workspaceFolderValue: [vscode.ConfigurationTarget.WorkspaceFolder, false],
	globalLanguageValue: [vscode.ConfigurationTarget.Global, true],
	workspaceLanguageValue: [vscode.ConfigurationTarget.Workspace, true],
	workspaceFolderLanguageValue: [vscode.ConfigurationTarget.WorkspaceFolder, true],
};

export function textSizes(): TextSizes<vscode.TextDocument> {
	return new TextSizes<vscode.TextDocument>(
		{
			source: () => vscode.workspace.getConfiguration().get(SIZE_SOURCE),
			inspect: (setting, document) => configurationOf(document).inspect(setting) ?? {},
			write: (setting, level, document, value) => configurationOf(document).update(setting, value, ...TARGETS[level]),
			folder: (document) => vscode.workspace.getWorkspaceFolder(document.uri)?.uri.toString() ?? '',
		},
		() => void vscode.window.showErrorMessage(NOT_WRITTEN_MESSAGE),
	);
}

/** Lets the views follow a change of the settings, also one by hand. */
export const followTextSizeSettings = (sizes: TextSizes<vscode.TextDocument>): vscode.Disposable =>
	vscode.workspace.onDidChangeConfiguration((event) => {
		if ([EDITOR_SIZE, OWN_SIZE, SIZE_SOURCE].some((setting) => event.affectsConfiguration(setting))) {
			sizes.settingsChanged();
		}
	});
