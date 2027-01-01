/** The page "Work" in VS Code: a file in memory that can only be read, its command, and the text in the status bar. */
import { homedir } from 'os';
import * as vscode from 'vscode';
import { bridgeFolder } from './bridge/outside';
import { FORMATTED_VIEW } from './switchView';
import { WorksLook } from './works';
import { WorkWatch } from './workWatch';

/** Also in the `activationEvents` of `package.json`: without it, a page that was open stays empty after a restart. */
const SCHEME = 'graspmark-work';
/** One address, so that a window has only one page. */
const PAGE = vscode.Uri.from({ scheme: SCHEME, path: '/Work.md' });
const COMMAND = 'graspmark.showWork';
const SETTING = 'graspmark.work.statusBar';

export const isWorkPage = (uri: vscode.Uri) => uri.scheme === SCHEME;

/** The tabs of the page, in either view, also those that VS Code has restored and not loaded yet. */
function pageTabs(): vscode.Tab[] {
	const isOfPage = ({ input }: vscode.Tab) =>
		(input instanceof vscode.TabInputCustom || input instanceof vscode.TabInputText) && isWorkPage(input.uri);
	return vscode.window.tabGroups.all.flatMap(({ tabs }) => tabs.filter(isOfPage));
}

/** The page exists only in memory, and nobody can write it. */
class PageInMemory implements vscode.FileSystemProvider {
	private readonly changes = new vscode.EventEmitter<vscode.FileChangeEvent[]>();
	readonly onDidChangeFile = this.changes.event;
	private content = Buffer.from('# Work\n');
	private changed = Date.now();

	/** `fill` is called when VS Code opens the page. */
	constructor(private readonly fill: () => Promise<void>) {}

	write(text: string): void {
		this.content = Buffer.from(text);
		// VS Code reads the page again only when this time has grown.
		this.changed = Math.max(Date.now(), this.changed + 1);
		this.changes.fire([{ type: vscode.FileChangeType.Changed, uri: PAGE }]);
	}

	async stat(uri: vscode.Uri): Promise<vscode.FileStat> {
		this.expectPage(uri);
		await this.fillNew();
		return { type: vscode.FileType.File, ctime: 0, mtime: this.changed, size: this.content.length, permissions: vscode.FilePermission.Readonly };
	}

	async readFile(uri: vscode.Uri): Promise<Uint8Array> {
		this.expectPage(uri);
		await this.fillNew();
		return this.content;
	}

	watch(): vscode.Disposable {
		return new vscode.Disposable(() => undefined);
	}

	readDirectory(): [string, vscode.FileType][] {
		return [];
	}

	createDirectory(uri: vscode.Uri): never {
		throw vscode.FileSystemError.NoPermissions(uri);
	}

	writeFile(uri: vscode.Uri): never {
		throw vscode.FileSystemError.NoPermissions(uri);
	}

	delete(uri: vscode.Uri): never {
		throw vscode.FileSystemError.NoPermissions(uri);
	}

	rename(uri: vscode.Uri): never {
		throw vscode.FileSystemError.NoPermissions(uri);
	}

	/** For both questions: VS Code asks them side by side when it opens the page. */
	private async fillNew(): Promise<void> {
		// While it is open, the look every few seconds fills it.
		if (!vscode.workspace.textDocuments.some((document) => isWorkPage(document.uri))) await this.fill();
	}

	private expectPage(uri: vscode.Uri): void {
		if (uri.path !== PAGE.path) throw vscode.FileSystemError.FileNotFound(uri);
	}
}

/** Goes to the page that is open, in its group; else it opens there where the user is. */
async function showPage(): Promise<void> {
	const viewColumn = pageTabs()[0]?.group.viewColumn;
	// Not as a preview: else the first link that the user opens would replace the page.
	await vscode.commands.executeCommand('vscode.openWith', PAGE, FORMATTED_VIEW, { viewColumn, preview: false });
}

/** Shows the works until it is disposed. `questionFiles` gives the question files that VS Code knows. */
export function showWorks(questionFiles: () => string[]): vscode.Disposable {
	const works = new WorksLook({
		bridge: bridgeFolder({ environment: process.env, home: homedir() }),
		opened: () => (vscode.workspace.workspaceFolders ?? []).flatMap(({ uri }) => (uri.scheme === 'file' ? [uri.fsPath] : [])),
		questionFiles,
		now: Date.now,
	});
	const item = vscode.window.createStatusBarItem('graspmark.work', vscode.StatusBarAlignment.Left);
	item.name = 'Graspmark: Work';
	item.tooltip = 'Graspmark: Show work';
	item.command = COMMAND;
	const watch = new WorkWatch({
		look: (isForPage) => works.look(isForPage),
		isStatusWanted: () => vscode.workspace.getConfiguration().get(SETTING, true),
		isPageOpen: () => pageTabs().length > 0,
		showStatus: (text) => {
			if (text === undefined) return item.hide();
			item.text = text;
			item.show();
		},
		writePage: (text) => page.write(text),
		pause: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
	});
	const page = new PageInMemory(() => watch.fillPage());
	const parts = vscode.Disposable.from(
		vscode.workspace.registerFileSystemProvider(SCHEME, page, { isCaseSensitive: true, isReadonly: true }),
		vscode.commands.registerCommand(COMMAND, showPage),
		vscode.window.tabGroups.onDidChangeTabs(() => watch.check()),
		vscode.workspace.onDidChangeConfiguration((change) => {
			if (change.affectsConfiguration(SETTING)) watch.check();
		}),
		item,
	);
	watch.check();
	return new vscode.Disposable(() => {
		watch.stop();
		parts.dispose();
	});
}
