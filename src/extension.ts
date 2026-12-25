import * as vscode from 'vscode';
import { lastActiveDocument } from './activeView';
import { MarkdownEditorProvider } from './markdownEditor';

/** VS Code gives some `.md` files another language, such as `SKILL.md`. The "when" clauses in `package.json` ask the same. */
const isMarkdown = ({ languageId, uri }: vscode.TextDocument) => languageId === 'markdown' || /\.md$/i.test(uri.path);

export function activate(context: vscode.ExtensionContext) {
	// Register our custom editor providers
	context.subscriptions.push(MarkdownEditorProvider.register(context));

	// Helper method to register commands and push subscription
	function registerCommand(command: string, callback: (...args: any[]) => any) {
		context.subscriptions.push(vscode.commands.registerCommand(command, callback));
	}

	registerCommand('graspmark.openFormattedView', async (uri: vscode.Uri) => {
		// Sanity check. These cases shouldn't happen
		if (vscode.window.activeTextEditor === undefined) {
			vscode.window.showErrorMessage('No active text editor.');
			return;
		}
		if (!isMarkdown(vscode.window.activeTextEditor.document)) {
			vscode.window.showErrorMessage('Active editor is not markdown.');
			return;
		}

		// Set URI to active editor if not provided
		uri = uri ?? vscode.window.activeTextEditor?.document.uri;

		vscode.commands.executeCommand('workbench.action.closeActiveEditor').then(() => {
			vscode.commands.executeCommand('vscode.openWith', uri, MarkdownEditorProvider.viewType);
		});
	});

	registerCommand('graspmark.openPlainText', async (uri: vscode.Uri) => {
		// Sanity check. These cases shouldn't happen
		const document = lastActiveDocument();
		if (document === undefined) {
			vscode.window.showErrorMessage('No active formatted view.');
			return;
		}

		uri = uri ?? document.uri;
		vscode.commands.executeCommand('workbench.action.closeActiveEditor').then(() => {
			vscode.commands.executeCommand('vscode.openWith', uri, 'default');
		});
	});
}
