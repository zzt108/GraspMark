import { randomBytes } from 'crypto';
import { posix } from 'path';
import * as vscode from 'vscode';
import { viewLeft, viewStateChanged } from './activeView';
import { EditQueue } from './editQueue';
import type { MessageFromPage } from './messages';
import { pageHtml } from './pageHtml';
import { PageSync } from './pageSync';

// prettier 2 has no type declarations of its own
// eslint-disable-next-line @typescript-eslint/no-var-requires
const prettier = require('prettier');

// Never log document text or paths. The tests wait for this one line.
const PAGE_READY_LINE = 'Graspmark: the page is ready';

// Names neither the text nor the path of the document.
const REFUSED_MESSAGE =
	'Graspmark: the last changes are not in the document. Copy the text from the formatted view and open the view again.';

// The scripts of the page. The package has to hold them too, see `.vscodeignore`.
const CKEDITOR_SCRIPT = 'ckeditor5-build-markdown/build/ckeditor.js';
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

	/** One queue per document, not per view: two views can show the same document. */
	private readonly queues = new WeakMap<vscode.TextDocument, EditQueue>();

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
			// The page may read only the folders of its two scripts.
			localResourceRoots: [CKEDITOR_SCRIPT, INIT_SCRIPT].map((script) =>
				vscode.Uri.joinPath(this.context.extensionUri, posix.dirname(script))
			),
		};
		webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview);

		// Once here, because onDidChangeViewState does not run on initial load.
		viewStateChanged(document, webviewPanel);
		webviewPanel.onDidChangeViewState((e) => viewStateChanged(document, e.webviewPanel));

		const sync = new PageSync(
			this.queueFor(document),
			// CKEditor uses \n internally.
			() => withLineEndings(document.getText(), '\n'),
			(message) => void webviewPanel.webview.postMessage(message)
		);
		const saveDocumentSubscription = vscode.workspace.onDidSaveTextDocument(() => sync.documentSaved());

		webviewPanel.onDidDispose(() => {
			sync.viewClosed();
			viewLeft(webviewPanel);
			saveDocumentSubscription.dispose();
		});

		webviewPanel.webview.onDidReceiveMessage((message: MessageFromPage) => {
			switch (message.type) {
				case 'webviewChanged':
					void sync.pageEdited(message.text, message.edit);
					return;
				case 'initialized':
					console.log(PAGE_READY_LINE);
					void sync.pageLoaded();
					return;
				case 'plainPaste':
					vscode.commands.executeCommand('editor.action.clipboardPasteAction');
			}
		});
	}

	// Get the static html used for the editor webviews.
	private getHtmlForWebview(webview: vscode.Webview): string {
		const addressOf = (script: string) =>
			webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, script)).toString();

		return pageHtml({
			cspSource: webview.cspSource,
			ckeditorUri: addressOf(CKEDITOR_SCRIPT),
			initScriptUri: addressOf(INIT_SCRIPT),
			nonce: randomBytes(16).toString('base64'),
		});
	}

	private queueFor(document: vscode.TextDocument): EditQueue {
		let queue = this.queues.get(document);
		if (!queue) {
			queue = new EditQueue(
				(text) => this.updateTextDocument(document, text),
				() => void this.showError(REFUSED_MESSAGE)
			);
			this.queues.set(document, queue);
		}
		return queue;
	}

	// Save new content to the text document. Only the queue calls this.
	private async updateTextDocument(document: vscode.TextDocument, text: string): Promise<boolean> {
		// Autoformat the markdown text using Prettier
		const formatted: string = prettier.format(text, {
			parser: 'markdown',
		});

		// Standardize text EOL character to match document
		// https://code.visualstudio.com/api/references/vscode-api#EndOfLine
		const lineEnding = document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
		const finalText = withLineEndings(formatted, lineEnding);

		if (finalText === document.getText()) {
			return true;
		}
		// TODO - Apply edits to the document instead of replacing the whole thing
		const newEdit = new vscode.WorkspaceEdit();
		newEdit.replace(document.uri, new vscode.Range(0, 0, document.lineCount, 0), finalText);
		return this.applyEdit(newEdit);
	}
}

