import * as vscode from 'vscode';
import { MarkdownEditorProvider } from './markdownEditor';
import { removeOldRuns, thisSystem } from './runScript';
import { FORMATTED_VIEW, switchView } from './switchView';
import { isToolbarShown, setToolbarShown } from './toolbarSetting';
import { listenForBridge, setUpClaudeCode, updateParts } from './vsCodeBridge';
import { watchQuestionFiles } from './vsCodeQuestions';
import { showWorks } from './vsCodeWork';

let formattedViews: MarkdownEditorProvider | undefined;
let bridge: vscode.Disposable | undefined;
let works: vscode.Disposable | undefined;

export function activate(context: vscode.ExtensionContext) {
	// Register our custom editor providers
	formattedViews = MarkdownEditorProvider.register(context);
	// Nothing waits for it, and it never fails.
	void removeOldRuns(thisSystem());
	const questions = watchQuestionFiles(context);
	context.subscriptions.push(questions);
	const { links, textSizes } = formattedViews;
	works = showWorks({ extension: context.extensionUri, links, textSizes, questionFiles: () => questions.files() });
	// Nothing waits for this one either.
	bridge = listenForBridge(formattedViews);
	updateParts(context);

	// Helper method to register commands and push subscription
	function registerCommand(command: string, callback: (...args: any[]) => any) {
		context.subscriptions.push(vscode.commands.registerCommand(command, callback));
	}

	// The button gives the file, the key and the command palette do not. In VS Code's Markdown preview
	// they find no file: it does not tell which one it shows.
	registerCommand('graspmark.openFormattedView', async (file?: vscode.Uri) => {
		if (!(await switchView(FORMATTED_VIEW, file))) {
			vscode.window.showErrorMessage('The active tab is not a Markdown file.');
		}
	});

	registerCommand('graspmark.openPlainText', async (file?: vscode.Uri) => {
		if (!(await switchView('default', file))) {
			vscode.window.showErrorMessage('The active tab is not a formatted view.');
		}
	});

	registerCommand('graspmark.openSettings', () =>
		vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${context.extension.id}`),
	);

	registerCommand('graspmark.toggleToolbar', () => setToolbarShown(!isToolbarShown()));

	registerCommand('graspmark.resetTextSize', () => formattedViews?.resetTextSize());

	registerCommand('graspmark.setUpClaudeCode', () => setUpClaudeCode(context));
}

/** VS Code waits for this when it ends, but only a few seconds. */
export function deactivate(): Promise<void> | undefined {
	// First: Claude must find no window that closes, and the rest can take longer than VS Code waits.
	bridge?.dispose();
	works?.dispose();
	return formattedViews?.stop();
}
