import { randomBytes } from 'crypto';
import { constants, promises, readdirSync } from 'fs';
import * as vscode from 'vscode';
import { viewLeft, viewStateChanged } from './activeView';
import type { Disk } from './fileOnDisk';
import type { MessageFromPage, MessageToPage } from './messages';
import { OpenDocument } from './openDocument';
import { pageHtml } from './pageHtml';
import { FORMATTED_VIEW } from './switchView';
import { smallestChange } from './textChange';
import { isToolbarShown, onToolbarSettingChanged, setToolbarShown } from './toolbarSetting';

// Never log document text or paths. The tests wait for this one line.
const PAGE_READY_LINE = 'Graspmark: the page is ready';

// Names neither the text nor the path of the document.
const REFUSED_MESSAGE =
	'Graspmark: the last changes are not in the document. Copy the text from the formatted view and open the view again.';

// The files of the page. The package has to hold them too, see `.vscodeignore`.
const EDITOR_SCRIPT = 'dist/editor.js';
const EDITOR_STYLE = 'dist/editor.css';
const INIT_SCRIPT = 'src/markdownEditorInitScript.js';

const IMAGE_ENDINGS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'ico'];
/** Changes of image files that follow each other faster are reported together. */
const COLLECT_IMAGES_MS = 200;

/** The folders in which the images of a document are looked for. */
interface DocumentFolders {
	/** The folder of the document. */
	own: vscode.Uri;
	workspace?: vscode.Uri;
}

/** Nothing for a document without a file, such as an untitled one. */
function foldersOf(document: vscode.TextDocument): DocumentFolders | undefined {
	const workspace = vscode.workspace.getWorkspaceFolder(document.uri)?.uri;
	if (!workspace && document.uri.scheme !== 'file') return undefined;
	return { own: vscode.Uri.joinPath(document.uri, '..'), workspace };
}

const IMAGE_FILES = `*.{${[...IMAGE_ENDINGS, ...IMAGE_ENDINGS.map((ending) => ending.toUpperCase())].join(',')}}`;

/**
 * The image files to watch. All of the workspace, which VS Code watches anyway. Outside of one only the
 * folder of the document and those directly in it: it can be the home folder, with everything below.
 */
function imagePatterns({ own, workspace }: DocumentFolders): vscode.RelativePattern[] {
	if (workspace) return [new vscode.RelativePattern(workspace, `**/${IMAGE_FILES}`)];
	const folders = [own];
	try {
		for (const entry of readdirSync(own.fsPath, { withFileTypes: true })) {
			if (entry.isDirectory()) folders.push(vscode.Uri.joinPath(own, entry.name));
		}
	} catch {
		// Without the list the folder of the document is still watched.
	}
	return folders.map((folder) => new vscode.RelativePattern(folder, IMAGE_FILES));
}

/** Calls `changed` after an image file of the document's folders was written, created or deleted. */
function watchImages(folders: DocumentFolders, changed: () => void): vscode.Disposable {
	const watchers = imagePatterns(folders).map((pattern) => vscode.workspace.createFileSystemWatcher(pattern));
	let collecting: ReturnType<typeof setTimeout> | undefined;
	const collect = () => {
		collecting ??= setTimeout(() => {
			collecting = undefined;
			changed();
		}, COLLECT_IMAGES_MS);
	};
	for (const watcher of watchers) {
		watcher.onDidChange(collect);
		watcher.onDidCreate(collect);
		watcher.onDidDelete(collect);
	}
	return new vscode.Disposable(() => {
		if (collecting !== undefined) clearTimeout(collecting);
		for (const watcher of watchers) watcher.dispose();
	});
}

const withLineEndings = (text: string, lineEnding: '\n' | '\r\n') =>
	text.replace(/\r\n|\r|\n/g, lineEnding);

/** A tab that was opened with one click is replaced by the next file; this makes it a lasting one. */
function keepTabOpen(document: vscode.TextDocument, { viewColumn }: vscode.WebviewPanel): void {
	const { viewType } = MarkdownEditorProvider;
	const tab = vscode.window.tabGroups.all.find((group) => group.viewColumn === viewColumn)?.activeTab;
	// Another file may have come to the front since the press.
	const isOwn =
		tab?.input instanceof vscode.TabInputCustom &&
		tab.input.viewType === viewType &&
		tab.input.uri.toString() === document.uri.toString();
	if (!isOwn || !tab.isPreview) return;
	const options = { viewColumn, preview: false, preserveFocus: true };
	void vscode.commands.executeCommand('vscode.openWith', document.uri, viewType, options);
}

/** Stands for a character that an encoding cannot read. A text can also hold it as its own. */
const UNREADABLE = '\uFFFD';

/** The file of a document. Only a file of this computer or a network drive gets another time. */
function diskOf(document: vscode.TextDocument): Disk {
	const { uri } = document;
	const isFile = uri.scheme === 'file';
	const encode = (text: string) => vscode.workspace.encode(text, { encoding: document.encoding });
	const decode = (bytes: Uint8Array) => vscode.workspace.decode(bytes, { encoding: document.encoding });
	return {
		async read() {
			const bytes = await vscode.workspace.fs.readFile(uri);
			const text = await decode(bytes);
			const isReadable = !text.includes(UNREADABLE) || endsWith(bytes, await encode(text));
			// VS Code gives mixed line endings one form when it opens a file.
			return { text: withLineEndings(text, '\n'), isReadable };
		},
		readTime: async () => (isFile ? (await promises.stat(uri.fsPath)).mtimeMs : (await vscode.workspace.fs.stat(uri)).mtime),
		async setTime(time) {
			// In seconds.
			if (isFile) await promises.utimes(uri.fsPath, (await promises.stat(uri.fsPath)).atime, time / 1000);
		},
		async isWritable() {
			if (!isFile) return true;
			return promises.access(uri.fsPath, constants.W_OK).then(
				() => true,
				() => false
			);
		},
		asSaved: async (text) => decode(await encode(text)),
	};
}

/** The bytes can have a mark for the encoding in front. */
const endsWith = (bytes: Uint8Array, end: Uint8Array) =>
	end.length <= bytes.length && Buffer.from(bytes.subarray(bytes.length - end.length)).equals(end);

/** Calls `changed` after the file of the document was written, also by VS Code itself. */
function watchFile({ uri }: vscode.TextDocument, changed: () => void): vscode.Disposable {
	// Not by its name, which can hold signs of a pattern.
	const pattern = new vscode.RelativePattern(vscode.Uri.joinPath(uri, '..'), '*');
	const watcher = vscode.workspace.createFileSystemWatcher(pattern);
	const tell = (file: vscode.Uri) => {
		if (file.path.toLowerCase() === uri.path.toLowerCase()) changed();
	};
	watcher.onDidChange(tell);
	watcher.onDidCreate(tell);
	return watcher;
}

export class MarkdownEditorProvider implements vscode.CustomTextEditorProvider {
	public static register(context: vscode.ExtensionContext): MarkdownEditorProvider {
		const provider = new MarkdownEditorProvider(context);
		const providerRegistration = vscode.window.registerCustomEditorProvider(
			MarkdownEditorProvider.viewType,
			provider,
			{
				webviewOptions: { retainContextWhenHidden: true },
			}
		);
		context.subscriptions.push(providerRegistration);
		return provider;
	}

	static readonly viewType = FORMATTED_VIEW;

	/** One per document, not per view: two views can show the same document. */
	private readonly openDocuments = new Map<vscode.TextDocument, OpenDocument>();

	// The tests replace the two functions, to refuse an edit and to see the message.
	constructor(
		private readonly context: vscode.ExtensionContext,
		private readonly applyEdit = (edit: vscode.WorkspaceEdit): Thenable<boolean> =>
			vscode.workspace.applyEdit(edit),
		private readonly showError = (message: string): Thenable<unknown> =>
			vscode.window.showErrorMessage(message)
	) {}

	/** To be called when the extension stops. No file may keep the old time that was set for a save. */
	async stop(): Promise<void> {
		await Promise.all([...this.openDocuments.values()].map((opened) => opened.stop()));
	}

	// Called when our custom editor is opened.
	public async resolveCustomTextEditor(
		document: vscode.TextDocument,
		webviewPanel: vscode.WebviewPanel,
		_token: vscode.CancellationToken
	): Promise<void> {
		const folders = foldersOf(document);
		// Where the images may be. An address that leads out of it is refused by VS Code.
		const imageRoot = folders && (folders.workspace ?? folders.own);

		// Setup initial webview HTML and settings
		webviewPanel.webview.options = {
			enableScripts: true,
			// The page may read only the folders of its own files and that of the images.
			localResourceRoots: [
				...['src', 'dist'].map((folder) => vscode.Uri.joinPath(this.context.extensionUri, folder)),
				...(imageRoot ? [imageRoot] : []),
			],
		};
		webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview, folders);

		// Once here, because onDidChangeViewState does not run on initial load.
		viewStateChanged(webviewPanel);
		webviewPanel.onDidChangeViewState((e) => viewStateChanged(e.webviewPanel));

		const send = (message: MessageToPage) => void webviewPanel.webview.postMessage(message);
		const page = this.openDocument(document).addPage(send);
		const images = folders && watchImages(folders, () => send({ type: 'imagesChanged' }));

		const sendToolbar = () => send({ type: 'toolbar', shown: isToolbarShown() });
		const toolbarSetting = onToolbarSettingChanged(sendToolbar);

		webviewPanel.onDidDispose(() => {
			page.close();
			toolbarSetting.dispose();
			images?.dispose();
			viewLeft(webviewPanel);
		});

		webviewPanel.webview.onDidReceiveMessage((message: MessageFromPage) => {
			if (message.type === 'plainPaste') {
				vscode.commands.executeCommand('editor.action.clipboardPasteAction');
				return;
			}
			if (message.type === 'openSettings') {
				vscode.commands.executeCommand('graspmark.openSettings');
				return;
			}
			if (message.type === 'setToolbar') return void setToolbarShown(message.shown);
			if (message.type === 'keepOpen') return keepTabOpen(document, webviewPanel);
			if (message.type === 'initialized') {
				console.log(PAGE_READY_LINE);
				// Before the first text, so that nothing jumps while the page opens.
				sendToolbar();
			}
			page.receive(message);
		});
	}

	// Get the static html used for the editor webviews.
	private getHtmlForWebview(webview: vscode.Webview, folders: DocumentFolders | undefined): string {
		const addressOf = (file: string) =>
			webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, file)).toString();

		const folderAddress = (folder: vscode.Uri | undefined) => folder && `${webview.asWebviewUri(folder)}/`;

		return pageHtml({
			cspSource: webview.cspSource,
			editorScriptUri: addressOf(EDITOR_SCRIPT),
			editorStyleUri: addressOf(EDITOR_STYLE),
			initScriptUri: addressOf(INIT_SCRIPT),
			documentFolderUri: folderAddress(folders?.own),
			workspaceFolderUri: folderAddress(folders?.workspace),
			nonce: randomBytes(16).toString('base64'),
		});
	}

	private openDocument(document: vscode.TextDocument): OpenDocument {
		const known = this.openDocuments.get(document);
		if (known) return known;
		const opened = new OpenDocument(
			{
				// The page knows only \n.
				readText: () => withLineEndings(document.getText(), '\n'),
				replaceText: (text) => this.updateTextDocument(document, text),
				isDirty: () => document.isDirty,
				disk: diskOf(document),
				save: async () => document.save(),
			},
			() => void this.showError(REFUSED_MESSAGE),
			() => {
				changes.dispose();
				this.openDocuments.delete(document);
			}
		);
		const changes = vscode.Disposable.from(
			vscode.workspace.onDidChangeTextDocument((e) => {
				if (e.document !== document) return;
				// Without a change in it, the event only says that the unsaved mark has changed.
				if (e.contentChanges.length > 0) opened.textChanged();
				else opened.markChanged();
			}),
			vscode.workspace.onWillSaveTextDocument((e) => {
				if (e.document === document) e.waitUntil(opened.saveStarts());
			}),
			vscode.workspace.onDidSaveTextDocument((saved) => {
				if (saved === document) opened.fileSaved();
			}),
			...(document.isUntitled ? [] : [watchFile(document, () => opened.fileChanged())])
		);
		this.openDocuments.set(document, opened);
		return opened;
	}

	// Save new content to the text document. Only the queue of the document calls this.
	private async updateTextDocument(document: vscode.TextDocument, text: string): Promise<boolean> {
		// Standardize text EOL character to match document
		// https://code.visualstudio.com/api/references/vscode-api#EndOfLine
		const lineEnding = document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
		// Only what differs is replaced, so that the rest of the document stays as it is.
		const change = smallestChange(document.getText(), withLineEndings(text, lineEnding));
		if (!change) {
			return true;
		}
		const newEdit = new vscode.WorkspaceEdit();
		const range = new vscode.Range(document.positionAt(change.from), document.positionAt(change.to));
		newEdit.replace(document.uri, range, change.insert);
		return this.applyEdit(newEdit);
	}
}
