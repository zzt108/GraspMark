/** The Work Dashboard in VS Code: its tab, its command, its links, and the text in the status bar. */
import { randomBytes } from 'crypto';
import { homedir } from 'os';
import * as vscode from 'vscode';
import { bridgeFolder } from './bridge/outside';
import { dashboardHtml } from './dashboardHtml';
import type { LinkDoors } from './dashboardLinks';
import type { MessageFromDashboard } from './dashboardMessages';
import type { ListedTab } from './dashboardTab';
import { FOLDER_PROGRAM_SETTING, openFolder, startProgram } from './openFolder';
import { type LinkWindow, openLink } from './openLink';
import type { TextSizes } from './textSize';
import type { SizeScope } from './vsCodeTextSize';
import { type DashboardPanel, WorkDashboard } from './workDashboard';
import { WorksLook } from './works';

/** Also in the `activationEvents` of `package.json`: without it, a dashboard that was open stays empty after a restart. */
const VIEW_TYPE = 'graspmark.workDashboard';
const TITLE = 'Work Dashboard';
/** The address of the page "Work" in earlier versions, which was a file in memory. */
const OLD_SCHEME = 'graspmark-work';
const COMMAND = 'graspmark.showWork';
const STATUS_SETTING = 'graspmark.work.statusBar';

export interface WorkParts {
	/** The folder of the extension. */
	extension: vscode.Uri;
	links: LinkWindow;
	/** Those of the formatted views. */
	textSizes: TextSizes<SizeScope>;
	/** The question files that VS Code knows. */
	questionFiles(): string[];
}

interface WorkPanel extends DashboardPanel {
	view: vscode.WebviewPanel;
}

const panelOf = (view: vscode.WebviewPanel): WorkPanel => ({
	view,
	reveal: () => view.reveal(),
	dispose: () => view.dispose(),
	onDidDispose: (run) => view.onDidDispose(run),
	send: (message) => void view.webview.postMessage(message),
});

function tabsWith(isWanted: (input: unknown) => boolean): ListedTab[] {
	return vscode.window.tabGroups.all.flatMap(({ viewColumn, tabs }) =>
		tabs
			.filter(({ input }) => isWanted(input))
			.map((tab) => ({ column: viewColumn, isInFront: tab.isActive, close: () => vscode.window.tabGroups.close(tab, true) })),
	);
}

/** VS Code puts a word of its own in front of the type. */
const isDashboard = (input: unknown) => input instanceof vscode.TabInputWebview && input.viewType.endsWith(`-${VIEW_TYPE}`);
const isOldPage = (input: unknown) =>
	(input instanceof vscode.TabInputCustom || input instanceof vscode.TabInputText) && input.uri.scheme === OLD_SCHEME;

/** What a link of the dashboard in this panel can open. */
function linkDoors(links: LinkWindow, panel: vscode.WebviewPanel): LinkDoors {
	return {
		openFile: (address) => openLink(links, address, {}, panel.viewColumn || vscode.ViewColumn.Active, process.platform),
		openOutside: (address) => links.openOutside(address),
		openFolder: (path) =>
			openFolder(
				{
					program: () => vscode.workspace.getConfiguration().get(FOLDER_PROGRAM_SETTING),
					kindOf: (asked) => links.kindOf(asked),
					start: startProgram,
					openOutside: (folder) => vscode.env.openExternal(vscode.Uri.file(folder)),
					warn: (message) => links.warn(message),
				},
				path,
				process.platform,
			),
	};
}

/** Shows the works until it is disposed. */
export function showWorks({ extension, links, textSizes, questionFiles }: WorkParts): vscode.Disposable {
	const works = new WorksLook({
		bridge: bridgeFolder({ environment: process.env, home: homedir() }),
		opened: () => (vscode.workspace.workspaceFolders ?? []).flatMap(({ uri }) => (uri.scheme === 'file' ? [uri.fsPath] : [])),
		questionFiles,
		now: Date.now,
	});
	const item = vscode.window.createStatusBarItem('graspmark.work', vscode.StatusBarAlignment.Left);
	item.name = `Graspmark: ${TITLE}`;
	item.tooltip = `Graspmark: Show ${TITLE}`;
	item.command = COMMAND;

	const dist = vscode.Uri.joinPath(extension, 'dist');
	/** The page can read only the files of Graspmark, and no link in it can start a command. */
	const pageOptions: vscode.WebviewOptions = { enableScripts: true, localResourceRoots: [dist] };
	const dashboard: WorkDashboard<WorkPanel> = new WorkDashboard<WorkPanel>({
		dashboards: () => tabsWith(isDashboard),
		oldPages: () => tabsWith(isOldPage),
		create: (viewColumn = vscode.ViewColumn.Active, preserveFocus) =>
			// With the search of VS Code, for Ctrl+F.
			panelOf(vscode.window.createWebviewPanel(VIEW_TYPE, TITLE, { viewColumn, preserveFocus }, { ...pageOptions, enableFindWidget: true })),
		fill: (panel) => {
			const { webview } = panel.view;
			// Before the page: it says at once that it is ready.
			webview.onDidReceiveMessage((message: MessageFromDashboard) => void dashboard.receive(panel, message));
			// VS Code does not keep the options of a restored panel.
			webview.options = pageOptions;
			const addressOf = (file: string) => webview.asWebviewUri(vscode.Uri.joinPath(dist, file)).toString();
			webview.html = dashboardHtml({
				scriptUri: addressOf('dashboard.js'),
				styleUri: addressOf('dashboard.css'),
				nonce: randomBytes(16).toString('base64'),
			});
		},
		doors: ({ view }) => linkDoors(links, view),
		textSizes,
		look: (isForPage) => works.look(isForPage),
		isStatusWanted: () => vscode.workspace.getConfiguration().get(STATUS_SETTING, true),
		showStatus: (text) => {
			if (text === undefined) return item.hide();
			item.text = text;
			item.show();
		},
		pause: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
	});
	const parts = vscode.Disposable.from(
		vscode.window.registerWebviewPanelSerializer(VIEW_TYPE, {
			deserializeWebviewPanel: async (view: vscode.WebviewPanel) => dashboard.restored(panelOf(view)),
		}),
		vscode.commands.registerCommand(COMMAND, () => dashboard.show()),
		vscode.workspace.onDidChangeConfiguration((change) => {
			if (change.affectsConfiguration(STATUS_SETTING)) dashboard.settingsChanged();
		}),
		item,
	);
	void dashboard.start();
	return new vscode.Disposable(() => {
		dashboard.stop();
		parts.dispose();
	});
}
