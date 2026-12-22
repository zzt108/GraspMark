/** Opens and closes files in the real window, with the built extension. */
import * as fs from 'fs';
import * as vscode from 'vscode';
import { logLines } from './logCapture';
import { OpenedAndClosed } from './observations';
import { sleep, waitUntil } from './wait';

const VIEW_TYPE = 'markdownEditor.customEditor';
const READY_LIMIT_MS = 30000;
/** The host logs `initialized` before it sends the text to the page, so wait before closing. */
const SETTLE_MS = 1000;

/** The members of the open tabs used here; the installed `@types/vscode` 1.63.1 lacks them. */
interface Tab {
	input: { viewType?: string; uri?: vscode.Uri } | undefined;
}
const tabGroups = (vscode.window as unknown as { tabGroups: { all: { tabs: Tab[] }[] } }).tabGroups;

function hasFormattedView(uri: vscode.Uri): boolean {
	return tabGroups.all.some((group) =>
		group.tabs.some(
			({ input }) => input?.viewType === VIEW_TYPE && input.uri?.toString() === uri.toString(),
		),
	);
}

export async function openAndClose(file: string): Promise<OpenedAndClosed> {
	const uri = vscode.Uri.file(file);
	const firstLine = logLines.length;
	await vscode.commands.executeCommand('vscode.openWith', uri, VIEW_TYPE);
	const pageReady = await waitUntil(
		() =>
			logLines
				.slice(firstLine)
				.some((line) => line.startsWith('onDidReceiveMessage') && line.includes('initialized')),
		READY_LIMIT_MS,
	);
	await sleep(SETTLE_MS);

	const formattedViewOpen = hasFormattedView(uri);
	const document = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString());
	if (!document) {
		throw new Error('The document of an opened file was not found.');
	}
	const markedAsChanged = document.isDirty;
	// Closing a changed document would ask what to do with it; the change is already recorded.
	await vscode.commands.executeCommand(
		markedAsChanged
			? 'workbench.action.revertAndCloseActiveEditor'
			: 'workbench.action.closeActiveEditor',
	);
	if (hasFormattedView(uri)) {
		throw new Error('The formatted view did not close.');
	}
	return {
		pageReady,
		formattedViewOpen,
		markedAsChanged,
		bytesAfterClosing: fs.readFileSync(file).toString('base64'),
	};
}
