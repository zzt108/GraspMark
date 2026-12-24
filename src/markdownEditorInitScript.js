//@ts-check

// Connects the editor of the formatted view to the host. It does not know which editor that is.

// eslint-disable-next-line no-undef
const vscode = acquireVsCodeApi();
// The editor asks the host to paste.
/** @type {any} */ (window).vscode = vscode;

const post = (/** @type {import('./messages').MessageFromPage} */ message) => vscode.postMessage(message);

// The number of the last edit made in this view. The host sends it back once that edit is written.
let editCount = 0;
// The document is the only source of the text: until it arrives, nothing can be typed or posted.
let loaded = false;

/** @type {{ load(text: string): void, receive(text: string): void, text(): string } | undefined} */
let editor;
try {
	// The editor's script sets it.
	editor = /** @type {any} */ (window).createMarkdownEditor(document.querySelector('#editor'), (/** @type {string} */ text) =>
		post({ type: 'webviewChanged', text, edit: ++editCount })
	);
} catch {
	// Without the error object: it can hold document text.
	console.error('Graspmark: the editor failed to start');
}

// Handle messages sent from the extension to the webview
window.addEventListener('message', (event) => {
	/** @type {import('./messages').MessageToPage} */
	const message = event.data;
	if (!editor || message.type !== 'documentChanged') return;
	// A text from before the last edit would undo it.
	if (message.edit < editCount) return;
	// A reloaded page goes on from the number of its first text.
	editCount = message.edit;
	if (loaded) {
		editor.receive(message.text);
	} else {
		editor.load(message.text);
		loaded = true;
	}
});

if (editor) post({ type: 'initialized' });
