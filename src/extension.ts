import * as vscode from 'vscode';
import { lastActiveDocument } from './activeView';
import { MarkdownEditorProvider } from './markdownEditor';
import { isToolbarShown, setToolbarShown } from './toolbarSetting';

/** VS Code gives some `.md` files another language, such as `SKILL.md`. The "when" clauses of the buttons in `package.json` ask the same. */
const isMarkdown = (uri: vscode.Uri) =>
	/\.md$/i.test(uri.path) ||
	vscode.workspace.textDocuments.some((d) => d.languageId === 'markdown' && d.uri.toString() === uri.toString());

/**
 * The Markdown file of the active tab; of a comparison the right side. `vscode.window.activeTextEditor`
 * would be the Output panel when that was used last.
 */
function activeMarkdownFile(): vscode.Uri | undefined {
	const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
	let uri: vscode.Uri | undefined;
	if (input instanceof vscode.TabInputText) uri = input.uri;
	else if (input instanceof vscode.TabInputTextDiff) uri = input.modified;
	else if (input instanceof vscode.TabInputCustom && input.viewType !== MarkdownEditorProvider.viewType) uri = input.uri;
	return uri && isMarkdown(uri) ? uri : undefined;
}

/** Replaces the active tab with the file in the other view, unless the user answers "Cancel" when asked whether to save. */
async function switchActiveTab(uri: vscode.Uri, view: string): Promise<void> {
	const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
	if (tab === undefined || !(await vscode.window.tabGroups.close(tab))) return;
	await vscode.commands.executeCommand('vscode.openWith', uri, view);
}

export function activate(context: vscode.ExtensionContext) {
	// Register our custom editor providers
	context.subscriptions.push(MarkdownEditorProvider.register(context));

	// Helper method to register commands and push subscription
	function registerCommand(command: string, callback: (...args: any[]) => any) {
		context.subscriptions.push(vscode.commands.registerCommand(command, callback));
	}

	registerCommand('graspmark.openFormattedView', async (uri: vscode.Uri) => {
		const file = activeMarkdownFile();
		// From the command palette, or in VS Code's Markdown preview, which does not tell its file.
		if (file === undefined) {
			vscode.window.showErrorMessage('The active tab is not a Markdown file.');
			return;
		}

		// The button gives the file, the key does not.
		await switchActiveTab(uri ?? file, MarkdownEditorProvider.viewType);
	});

	registerCommand('graspmark.openPlainText', async (uri: vscode.Uri) => {
		// Sanity check. These cases shouldn't happen
		const document = lastActiveDocument();
		if (document === undefined) {
			vscode.window.showErrorMessage('No active formatted view.');
			return;
		}

		await switchActiveTab(uri ?? document.uri, 'default');
	});

	registerCommand('graspmark.openSettings', () =>
		vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${context.extension.id}`),
	);

	registerCommand('graspmark.toggleToolbar', () => setToolbarShown(!isToolbarShown()));
}
