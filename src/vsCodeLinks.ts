/** Carries out in VS Code what a link asks for. What an address means is decided in `openLink.ts`. */
import { dirname } from 'path';
import * as vscode from 'vscode';
import type { FormattedViews } from './formattedViews';
import type { LinkFolders } from './linkTarget';
import type { FileTab, LinkWindow } from './openLink';
import { FORMATTED_VIEW } from './switchView';

/** Nothing for a document without a file on a disk, such as an untitled one. */
export function linkFoldersOf({ uri }: vscode.TextDocument): LinkFolders {
	if (uri.scheme !== 'file') return {};
	return { document: dirname(uri.fsPath), workspace: vscode.workspace.getWorkspaceFolder(uri)?.uri.fsPath };
}

export function fileTabOf({ input, group }: vscode.Tab): FileTab | undefined {
	const isPlain = input instanceof vscode.TabInputText;
	const isCustom = input instanceof vscode.TabInputCustom;
	// A comparison has other inputs, and so has VS Code's preview of Markdown.
	if (!isPlain && !isCustom && !(input instanceof vscode.TabInputNotebook)) return undefined;
	if (input.uri.scheme !== 'file') return undefined;
	const isFormatted = isCustom && input.viewType === FORMATTED_VIEW;
	const view = isFormatted ? 'formatted' : isPlain ? 'plain' : 'other';
	return { path: input.uri.fsPath, column: group.viewColumn, view };
}

async function openedAsText(path: string): Promise<vscode.TextDocument | undefined> {
	try {
		return await vscode.workspace.openTextDocument(vscode.Uri.file(path));
	} catch {
		// It is no text, or too big.
		return undefined;
	}
}

const startOf = (line: number) => new vscode.Range(line - 1, 0, line - 1, 0);

/**
 * The name of a file for `FormattedViews`. `toString()` would keep `É` and `é` apart in codes, and `toString(true)`
 * gives `a#.md` and `a%23.md` the same text.
 */
export const fileOf = ({ scheme, authority, path }: vscode.Uri) => `${scheme}://${authority}${path}`;

export function linkWindow(formattedViews: FormattedViews): LinkWindow {
	return {
		// As a text, although the type asks for a `Uri`: that would change `%26` and `%23` in the address.
		openOutside: (address) => vscode.env.openExternal(address as unknown as vscode.Uri),
		warn: (message) => void vscode.window.showWarningMessage(message),
		async kindOf(path) {
			try {
				const { type } = await vscode.workspace.fs.stat(vscode.Uri.file(path));
				return type & vscode.FileType.Directory ? 'folder' : 'file';
			} catch {
				return undefined;
			}
		},
		readText: async (path) => (await openedAsText(path))?.getText(),
		tabs: () =>
			vscode.window.tabGroups.all
				.flatMap(({ tabs }) => tabs.map(fileTabOf))
				.filter((tab): tab is FileTab => tab !== undefined),
		showFormatted: (path, viewColumn) =>
			vscode.commands.executeCommand('vscode.openWith', vscode.Uri.file(path), FORMATTED_VIEW, {
				viewColumn,
				preview: false,
			}),
		goTo: (path, column, fragment) => formattedViews.goTo(fileOf(vscode.Uri.file(path)), column, fragment),
		async showPlain(path, viewColumn, line) {
			const editor = await vscode.window.showTextDocument(vscode.Uri.file(path), { viewColumn, preview: false });
			if (line === undefined) return;
			const place = startOf(line);
			editor.selection = new vscode.Selection(place.start, place.end);
			editor.revealRange(place, vscode.TextEditorRevealType.AtTop);
		},
		// Always with a column: without one, VS Code could pass the file to Windows, which would start a program.
		showFile: (path, viewColumn, line) =>
			vscode.commands.executeCommand('vscode.open', vscode.Uri.file(path), {
				viewColumn,
				preview: false,
				...(line !== undefined && { selection: startOf(line) }),
			}),
		workspaceFolderOf: (path) => vscode.workspace.getWorkspaceFolder(vscode.Uri.file(path))?.uri.fsPath,
		async hasFile(workspaceFolder, pattern, withSetting) {
			// The pattern begins at the folder of the workspace: at any other one the setting would have no effect.
			const files = new vscode.RelativePattern(vscode.Uri.file(workspaceFolder), pattern);
			return (await vscode.workspace.findFiles(files, withSetting ? undefined : null, 1)).length > 0;
		},
		revealFolder: (path) => vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(path)),
	};
}
