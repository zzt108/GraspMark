/** Carries out in VS Code what the run of a script asks for. The steps are in `runScript.ts`. */
import * as vscode from 'vscode';
import type { RunTerminal, RunWindow, TerminalStart, UsualTerminalStart } from './runScript';

/** The part of VS Code's Git extension that is used here. */
interface GitExtension {
	getAPI(version: 1): { git: { path: string } };
}

/** Nothing for a document without a file on a disk, such as an untitled one. */
export const pathOf = ({ uri }: vscode.TextDocument) => (uri.scheme === 'file' ? uri.fsPath : undefined);

function runTerminal(terminal: vscode.Terminal): RunTerminal {
	const closed: (() => void)[] = [];
	const events = [
		vscode.window.onDidCloseTerminal((one) => {
			if (one !== terminal) return;
			events.forEach((event) => event.dispose());
			closed.forEach((listener) => listener());
		}),
	];
	return {
		show: (takesFocus) => terminal.show(!takesFocus),
		type: (line) => terminal.sendText(line),
		onShellIntegration(listener) {
			const report = (integration: vscode.TerminalShellIntegration) => listener((line) => void integration.executeCommand(line));
			const event = vscode.window.onDidChangeTerminalShellIntegration((change) => {
				if (change.terminal === terminal) report(change.shellIntegration);
			});
			events.push(event);
			if (terminal.shellIntegration) report(terminal.shellIntegration);
		},
		onClose: (listener) => void closed.push(listener),
	};
}

/** Without a program it is the shell that the user has chosen. */
export const openTerminal = ({ name, program, arguments: shellArgs, folder, isTransient }: UsualTerminalStart & Partial<TerminalStart>) =>
	runTerminal(vscode.window.createTerminal({ name, shellPath: program, shellArgs, cwd: folder, isTransient }));

export const runWindow: RunWindow = {
	isTrusted: () => vscode.workspace.isTrusted,
	workspaceFolderOf: (path) => vscode.workspace.getWorkspaceFolder(vscode.Uri.file(path))?.uri.fsPath,
	firstWorkspaceFolder: () => vscode.workspace.workspaceFolders?.find(({ uri }) => uri.scheme === 'file')?.uri.fsPath,
	// `getAPI` fails when Git is turned off in the settings.
	gitProgram: async () => (await vscode.extensions.getExtension<GitExtension>('vscode.git')?.activate())?.getAPI(1).git.path,
	openTerminal,
	warn: (message) => void vscode.window.showWarningMessage(message),
};
