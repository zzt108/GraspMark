import { randomBytes } from 'crypto';
import * as vscode from 'vscode';
import { viewLeft, viewStateChanged } from './activeView';
import { DocumentSync } from './documentSync';
import type { MessageFromPage } from './messages';
import { pageHtml } from './pageHtml';
import { smallestChange } from './textChange';

// Never log document text or paths. The tests wait for this one line.
const PAGE_READY_LINE = 'Graspmark: the page is ready';

// Names neither the text nor the path of the document.
const REFUSED_MESSAGE =
	'Graspmark: the last changes are not in the document. Copy the text from the formatted view and open the view again.';

// The files of the page. The package has to hold them too, see `.vscodeignore`.
const EDITOR_SCRIPT = 'dist/editor.js';
const EDITOR_STYLE = 'dist/editor.css';
const INIT_SCRIPT = 'src/markdownEditorInitScript.js';

const withLineEndings = (text: string, lineEnding: '\n' | '\r\n') =>
	text.replace(/\r\n|\r|\n/g, lineEnding);

export class MarkdownEditorProvider implements vscode.CustomTextEditorProvider {
	public static register(context: vscode.ExtensionContext): vscode.Disposable {
		const provider = new MarkdownEditorProvider(context);
		const providerRegistration = vscode.window.registerCustomEditorProvider(
			MarkdownEditorProvider.viewType,
			provider,
			{
				webviewOptions: { retainContextWhenHidden: true },
			}
		);
		return providerRegistration;
	}

	static readonly viewType = 'graspmark.formattedView';

	/** One per document, not per view: two views can show the same document. */
	private readonly syncs = new Map<vscode.TextDocument, DocumentSync>();

	// The tests replace the two functions, to refuse an edit and to see the message.
	constructor(
		private readonly context: vscode.ExtensionContext,
		private readonly applyEdit = (edit: vscode.WorkspaceEdit): Thenable<boolean> =>
			vscode.workspace.applyEdit(edit),
		private readonly showError = (message: string): Thenable<unknown> =>
			vscode.window.showErrorMessage(message)
	) {}

	// Called when our custom editor is opened.
	public async resolveCustomTextEditor(
		document: vscode.TextDocument,
		webviewPanel: vscode.WebviewPanel,
		_token: vscode.CancellationToken
	): Promise<void> {
		// Setup initial webview HTML and settings
		webviewPanel.webview.options = {
			enableScripts: true,
			// The page may read only the folders of its own files.
			localResourceRoots: ['src', 'dist'].map((folder) =>
				vscode.Uri.joinPath(this.context.extensionUri, folder)
			),
		};
		webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview);

		// Once here, because onDidChangeViewState does not run on initial load.
		viewStateChanged(document, webviewPanel);
		webviewPanel.onDidChangeViewState((e) => viewStateChanged(document, e.webviewPanel));

		const view = this.syncOf(document).addView((message) => void webviewPanel.webview.postMessage(message));

		webviewPanel.onDidDispose(() => {
			view.close();
			viewLeft(webviewPanel);
		});

		webviewPanel.webview.onDidReceiveMessage((message: MessageFromPage) => {
			switch (message.type) {
				case 'webviewChanged':
					view.pageEdited(message);
					return;
				case 'initialized':
					console.log(PAGE_READY_LINE);
					view.pageLoaded();
					return;
				case 'plainPaste':
					vscode.commands.executeCommand('editor.action.clipboardPasteAction');
			}
		});
	}

	// Get the static html used for the editor webviews.
	private getHtmlForWebview(webview: vscode.Webview): string {
		const addressOf = (file: string) =>
			webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, file)).toString();

		return pageHtml({
			cspSource: webview.cspSource,
			editorScriptUri: addressOf(EDITOR_SCRIPT),
			editorStyleUri: addressOf(EDITOR_STYLE),
			initScriptUri: addressOf(INIT_SCRIPT),
			nonce: randomBytes(16).toString('base64'),
		});
	}

	private syncOf(document: vscode.TextDocument): DocumentSync {
		const known = this.syncs.get(document);
		if (known) return known;
		const sync = new DocumentSync(
			{
				// The page knows only \n.
				readText: () => withLineEndings(document.getText(), '\n'),
				replaceText: (text) => this.updateTextDocument(document, text),
			},
			() => void this.showError(REFUSED_MESSAGE),
			() => {
				changes.dispose();
				this.syncs.delete(document);
			}
		);
		const changes = vscode.workspace.onDidChangeTextDocument((e) => {
			// Without a change in it, the event only says that the unsaved mark has changed.
			if (e.document === document && e.contentChanges.length > 0) sync.documentChanged();
		});
		this.syncs.set(document, sync);
		return sync;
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
