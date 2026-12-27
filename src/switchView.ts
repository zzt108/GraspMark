/** Replaces a tab with the same file in the other view, and nothing else. */
import * as vscode from 'vscode';

/** The view of `package.json`, not that of VS Code: `default` is the plain-text editor. */
export const FORMATTED_VIEW = 'graspmark.formattedView';
export type ViewId = typeof FORMATTED_VIEW | 'default';

/** VS Code gives some `.md` files another language, such as `SKILL.md`. The "when" clauses of the buttons in `package.json` ask the same. */
const isMarkdown = (uri: vscode.Uri) =>
	/\.md$/i.test(uri.path) ||
	vscode.workspace.textDocuments.some((d) => d.languageId === 'markdown' && d.uri.toString() === uri.toString());

/** The file of a tab that the switch to this view replaces; of a comparison the right side. */
function fileToSwitch(tab: vscode.Tab | undefined, to: ViewId): vscode.Uri | undefined {
	const input = tab?.input;
	const isFormatted = input instanceof vscode.TabInputCustom && input.viewType === FORMATTED_VIEW;
	if (to === 'default') return isFormatted ? input.uri : undefined;
	let uri: vscode.Uri | undefined;
	if (input instanceof vscode.TabInputText) uri = input.uri;
	else if (input instanceof vscode.TabInputTextDiff) uri = input.modified;
	else if (input instanceof vscode.TabInputCustom && !isFormatted) uri = input.uri;
	return uri && isMarkdown(uri) ? uri : undefined;
}

/**
 * The tab to replace. The button gives the file, but not its group, so the group that is active comes
 * first. Without a file only the active tab counts: `vscode.window.activeTextEditor` would be the Output
 * panel when that was used last.
 */
function findTab(to: ViewId, file: vscode.Uri | undefined): { tab: vscode.Tab; uri: vscode.Uri } | undefined {
	const { activeTabGroup, all } = vscode.window.tabGroups;
	const groups = file ? [activeTabGroup, ...all.filter((group) => group !== activeTabGroup)] : [activeTabGroup];
	for (const { activeTab } of groups) {
		const uri = fileToSwitch(activeTab, to);
		if (activeTab && uri && (!file || uri.toString() === file.toString())) return { tab: activeTab, uri };
	}
	return undefined;
}

/** VS Code tells of a new tab a moment later. */
async function whenInGroup(isThere: () => boolean): Promise<void> {
	if (isThere()) return;
	await new Promise<void>((resolve) => {
		const end = () => {
			clearTimeout(limit);
			changes.dispose();
			resolve();
		};
		const changes = vscode.window.tabGroups.onDidChangeTabs(() => isThere() && end());
		// Without the tab the switch still works, but the group can close.
		const limit = setTimeout(end, 2000);
	});
}

/** VS Code closes a group with its last tab. An empty tab keeps it open meanwhile. */
async function holdGroupOpen({ group }: vscode.Tab): Promise<vscode.Disposable | undefined> {
	if (group.tabs.length > 1 || vscode.window.tabGroups.all.length === 1) return undefined;
	const { viewColumn } = group;
	const empty = vscode.window.createWebviewPanel('graspmark.empty', '', { viewColumn, preserveFocus: true });
	const tabsNow = () => vscode.window.tabGroups.all.find((one) => one.viewColumn === viewColumn)?.tabs.length ?? 0;
	await whenInGroup(() => tabsNow() > 1);
	return empty;
}

/**
 * Shows the file in the other view, in the same tab group. VS Code asks about unsaved changes; after
 * "Cancel" nothing changes. Returns whether there was a tab to replace.
 */
export async function switchView(to: ViewId, file?: vscode.Uri): Promise<boolean> {
	const found = findTab(to, file);
	if (!found) return false;
	const { tab, uri } = found;
	const { viewColumn } = tab.group;
	const empty = await holdGroupOpen(tab);
	try {
		if (await vscode.window.tabGroups.close(tab)) {
			await vscode.commands.executeCommand('vscode.openWith', uri, to, { viewColumn });
		} else {
			// After "Cancel" VS Code does not give the focus back to a formatted view.
			await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
		}
	} finally {
		empty?.dispose();
	}
	return true;
}
