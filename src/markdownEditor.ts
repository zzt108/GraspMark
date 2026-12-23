import { randomBytes } from 'crypto';
import * as vscode from 'vscode';
import { EditQueue } from './editQueue';
import { extensionState } from './extension';
import { pageHtml } from './pageHtml';

// prettier 2 has no type declarations of its own
// eslint-disable-next-line @typescript-eslint/no-var-requires
const prettier = require('prettier');

// Never log document text or paths. The tests wait for this one line.
const PAGE_READY_LINE = 'Graspmark: the page is ready';

// Names neither the text nor the path of the document.
const REFUSED_MESSAGE =
	'Graspmark: the last changes are not in the document. Copy the text from the formatted view and open the view again.';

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
			localResourceRoots: ['src', 'ckeditor5-build-markdown/build'].map((folder) =>
				vscode.Uri.joinPath(this.context.extensionUri, ...folder.split('/'))
			),
		};
		webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview);

		// Update global state when a webview is focused.
		function handleFocusChange(panel: vscode.WebviewPanel) {
			if (panel.active) {
				extensionState.activeDocument = document;
				extensionState.activeWebviewPanel = panel;
				// This is used in the contibution point "when" clauses indicating which icons and hotkeys to activate
				vscode.commands.executeCommand('setContext', 'graspmark.formattedViewActive', true);
			} else if (panel === extensionState.activeWebviewPanel) {
				vscode.commands.executeCommand('setContext', 'graspmark.formattedViewActive', false);
			}
		}

		// We need to manually trigger this once inside of resolveCustomTextEditor since onDidChangeViewState does not run on initial load.
		handleFocusChange(webviewPanel);

		webviewPanel.onDidChangeViewState((e) => {
			handleFocusChange(e.webviewPanel);
		});

		////////////////////////////////////////////////////////////////////////////////////////
		// Hook up event handlers so that we can synchronize the webview with the text document.
		//
		// The text document acts as our model, so we have to sync changes in the document to our
		// editor and sync changes in the editor back to the document.
		//
		// Remember that a single text document can also be shared between multiple custom
		// editors (this happens for example when you split a custom editor)

		// The number of the last edit of this view that is in the document.
		let lastWritten = 0;
		// Until its first text is sent, a page gets nothing else: a save could give it an older one.
		let pageLoading = true;
		let disposed = false;

		function updateWebview() {
			let text = document.getText();

			// Change EOL to \n because that's what CKEditor5 uses internally
			text = text.replace(/(?:\r\n|\r|\n)/g, '\n');

			webviewPanel.webview.postMessage({ type: 'documentChanged', text: text, edit: lastWritten });
		}

		const saveDocumentSubscription = vscode.workspace.onDidSaveTextDocument(() => {
			if (!pageLoading) {
				updateWebview();
			}
		});

		// Make sure we get rid of the listener when our editor is closed.
		webviewPanel.onDidDispose(() => {
			disposed = true;
			if (extensionState.activeWebviewPanel === webviewPanel) {
				vscode.commands.executeCommand('setContext', 'graspmark.formattedViewActive', false);
			}
			saveDocumentSubscription.dispose();
		});

		// Receive message from the webview.
		webviewPanel.webview.onDidReceiveMessage((e) => {
			switch (e.type) {
				case 'webviewChanged':
					void this.queueFor(document)
						.write(e.text)
						.then((written) => {
							if (written) {
								lastWritten = Math.max(lastWritten, e.edit);
							}
						});
					return;
				case 'initialized':
					console.log(PAGE_READY_LINE);
					pageLoading = true;
					// A page that was loaded again must not get a text that an edit is about to replace.
					void this.queueFor(document)
						.whenEmpty()
						.then(() => {
							if (!disposed) {
								pageLoading = false;
								updateWebview();
							}
						});
					return;
				case 'plainPaste':
					vscode.commands.executeCommand('editor.action.clipboardPasteAction');
			}
		});
	}

	// Get the static html used for the editor webviews.
	private getHtmlForWebview(webview: vscode.Webview): string {
		// Local path to script and css for the webview
		const initScriptUri = webview.asWebviewUri(
			vscode.Uri.joinPath(this.context.extensionUri, 'src', 'markdownEditorInitScript.js')
		);
		const ckeditorUri = webview.asWebviewUri(
			vscode.Uri.joinPath(
				this.context.extensionUri,
				...'ckeditor5-build-markdown/build/ckeditor.js'.split('/')
			)
		);

		return pageHtml({
			cspSource: webview.cspSource,
			ckeditorUri: ckeditorUri.toString(),
			initScriptUri: initScriptUri.toString(),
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
		const eol_chars = document.eol == 2 ? '\r\n' : '\n';
		const finalText = formatted.replace(/(?:\r\n|\r|\n)/g, eol_chars);

		if (finalText === document.getText()) {
			return true;
		}
		// TODO - Apply edits to the document instead of replacing the whole thing
		const newEdit = new vscode.WorkspaceEdit();
		newEdit.replace(document.uri, new vscode.Range(0, 0, document.lineCount, 0), finalText);
		return this.applyEdit(newEdit);
	}
}

