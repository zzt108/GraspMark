import { randomBytes } from 'crypto';
import * as vscode from 'vscode';
import { activePanelNow, viewLeft, viewStateChanged } from './activeView';
import { copyText } from './clipboard';
import { type DocumentFolders, foldersOf, watchImages } from './documentImages';
import { FormattedViews } from './formattedViews';
import { keywordStyle, onKeywordStyleChanged } from './keywordStyle';
import type { EnginePart, MessageFromPage, MessageToPage } from './messages';
import { OpenDocument } from './openDocument';
import { openLink, warnNoHeading } from './openLink';
import { pageHtml } from './pageHtml';
import { keyOf } from './questionPlaces';
import { runPlace, runScript, thisSystem } from './runScript';
import { FORMATTED_VIEW } from './switchView';
import { smallestChange, withLineEndings } from './textChange';
import type { TextSizes } from './textSize';
import { followTextSizeSettings, textSizes } from './vsCodeTextSize';
import { isToolbarShown, onToolbarSettingChanged, setToolbarShown } from './toolbarSetting';
import { diskOf, readIncludeOf, watchFile } from './vsCodeDisk';
import { fileOf, linkFoldersOf, linkWindow } from './vsCodeLinks';
import { pathOf, runWindow } from './vsCodeTerminal';
import { isWorkPage } from './vsCodeWork';

// Never log document text or paths. The tests wait for this one line.
const PAGE_READY_LINE = 'Graspmark: the page is ready';
const NO_ENGINE_LINE = 'Graspmark: a file for drawing diagrams cannot be read';

// Names neither the text nor the path of the document.
const REFUSED_MESSAGE =
	'Graspmark: the last changes are not in the document. Copy the text from the formatted view and open the view again.';

// The files of the page. The package has to hold them too, see `.vscodeignore`.
const EDITOR_SCRIPT = 'dist/editor.js';
const EDITOR_STYLE = 'dist/editor.css';
const INIT_SCRIPT = 'src/markdownEditorInitScript.js';
/** Sent to the page as text, because the closed frame for diagrams cannot load a file by its address. */
const ENGINE_SCRIPTS: Record<EnginePart, string> = { engine: 'dist/diagramEngine.js', emoji: 'dist/diagramEmoji.js' };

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
		context.subscriptions.push(providerRegistration, followTextSizeSettings(provider.textSizes));
		return provider;
	}

	static readonly viewType = FORMATTED_VIEW;

	/** One per document, not per view: two views can show the same document. */
	private readonly openDocuments = new Map<vscode.TextDocument, OpenDocument>();

	private readonly formattedViews = new FormattedViews(process.platform);
	private readonly linkWindow = linkWindow(this.formattedViews);
	private readonly textSizes: TextSizes<vscode.TextDocument>;
	private readonly documentsOfPanels = new Map<vscode.WebviewPanel, vscode.TextDocument>();

	// The tests replace the two functions, to refuse an edit and to see the message.
	constructor(
		private readonly context: vscode.ExtensionContext,
		private readonly applyEdit = (edit: vscode.WorkspaceEdit): Thenable<boolean> =>
			vscode.workspace.applyEdit(edit),
		private readonly showError = (message: string): Thenable<unknown> =>
			vscode.window.showErrorMessage(message)
	) {
		this.textSizes = textSizes();
	}

	/** For the command: takes away the text size that counts for the document of the active view. */
	resetTextSize(): void {
		const panel = activePanelNow();
		const document = panel && this.documentsOfPanels.get(panel);
		if (document) this.textSizes.reset(document);
	}

	/** To be called when the extension stops. No file may keep the old time that was set for a save. */
	async stop(): Promise<void> {
		await Promise.all([...this.openDocuments.values()].map((opened) => opened.stop()));
	}

	/** Whether a view of this file has something that is not in the file yet. It only compares the paths. */
	hasUnsaved(path: string): boolean {
		return [...this.openDocuments].some(
			([{ uri }, opened]) => uri.scheme === 'file' && keyOf(uri.fsPath) === keyOf(path) && opened.hasUnsaved,
		);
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
		let isShown = true;
		// A page cannot find out by itself that another tab covers it.
		const sendShown = () => {
			if (webviewPanel.visible === isShown) return;
			isShown = webviewPanel.visible;
			send({ type: 'shown', shown: isShown });
		};
		webviewPanel.onDidChangeViewState(sendShown);
		const page = this.openDocument(document).addPage(send);
		const view = this.formattedViews.add({
			file: fileOf(document.uri),
			column: () => webviewPanel.viewColumn,
			goTo: (fragment) => send({ type: 'goTo', fragment }),
		});
		const images = folders && watchImages(folders, () => send({ type: 'imagesChanged' }));

		const sendToolbar = () => send({ type: 'toolbar', shown: isToolbarShown() });
		const toolbarSetting = onToolbarSettingChanged(sendToolbar);
		const sendKeywordStyle = () => send({ type: 'keywordStyle', style: keywordStyle() });
		const keywordStyleSetting = onKeywordStyleChanged(sendKeywordStyle);

		// Not in a document that is saved under another name: VS Code closes this view then.
		const sendRunPlace = () => send(runPlace(runWindow, thisSystem(), pathOf(document)));
		const workspaceFolders = vscode.workspace.onDidChangeWorkspaceFolders(sendRunPlace);

		this.documentsOfPanels.set(webviewPanel, document);
		const textSize = this.textSizes.addPage(document, (px) => send({ type: 'textSize', px }));

		webviewPanel.onDidDispose(() => {
			textSize.close();
			this.documentsOfPanels.delete(webviewPanel);
			page.close();
			view.closed();
			toolbarSetting.dispose();
			keywordStyleSetting.dispose();
			workspaceFolders.dispose();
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
			if (message.type === 'stepTextSize') return this.textSizes.step(document, message.step);
			if (message.type === 'keepOpen') return keepTabOpen(document, webviewPanel);
			if (message.type === 'openLink') {
				const column = webviewPanel.viewColumn ?? vscode.ViewColumn.Active;
				return void openLink(this.linkWindow, message.address, linkFoldersOf(document), column, process.platform);
			}
			if (message.type === 'run') {
				// It checks the message itself.
				return void runScript(runWindow, thisSystem(), message, pathOf(document));
			}
			if (message.type === 'noHeading') return warnNoHeading(this.linkWindow, message.fragment);
			if (message.type === 'initialized') {
				console.log(PAGE_READY_LINE);
				// Before the first text, so that nothing jumps while the page opens.
				sendToolbar();
				sendKeywordStyle();
				textSize.send();
				sendRunPlace();
				// What was sent before had no listener.
				isShown = true;
				sendShown();
			}
			page.receive(message);
			if (message.type === 'initialized') view.initialized();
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
				isOnlyRead: isWorkPage(document.uri),
				// The page knows only \n.
				readText: () => withLineEndings(document.getText(), '\n'),
				replaceText: (text) => this.updateTextDocument(document, text),
				isDirty: () => document.isDirty,
				disk: diskOf(document),
				save: async () => document.save(),
				readEngine: (part) => this.readEngine(part),
				readInclude: (path, from) => readIncludeOf(document, path, from),
				copyText: (text) => copyText(vscode.env.clipboard, text),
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

	private async readEngine(part: EnginePart): Promise<string | undefined> {
		try {
			const file = vscode.Uri.joinPath(this.context.extensionUri, ENGINE_SCRIPTS[part]);
			return Buffer.from(await vscode.workspace.fs.readFile(file)).toString('utf8');
		} catch {
			console.error(NO_ENGINE_LINE);
			return undefined;
		}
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
