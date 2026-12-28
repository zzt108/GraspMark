//@ts-check

// Connects the editor of the formatted view to the host. It does not know which editor that is.

// eslint-disable-next-line no-undef
const vscode = acquireVsCodeApi();
// The editor asks the host to paste.
/** @type {any} */ (window).vscode = vscode;

const post = (/** @type {import('./messages').MessageFromPage} */ message) => vscode.postMessage(message);

/** @type {{ receive(message: import('./messages').MessageToPage): void, text(): string } | undefined} */
let editor;
try {
	// The editor's script sets it.
	const place = /** @type {HTMLElement} */ (document.querySelector('#editor'));
	/** @type {import('./editor/imageAddress').ImageFolders} */
	const folders = { document: place.dataset.documentFolder, workspace: place.dataset.workspaceFolder };
	editor = /** @type {any} */ (window).createMarkdownEditor(place, post, folders);
} catch {
	// Without the error object: it can hold document text.
	console.error('Graspmark: the editor failed to start');
}

// Handle messages sent from the extension to the webview. VS Code sends them with the origin of the page. The
// closed frame, which draws diagrams of strangers, and all frames inside it have none, so they cannot pass for the
// host. Not `event.source`: VS Code sets `window.parent` to the page itself.
window.addEventListener('message', (event) => {
	if (event.origin === window.origin) editor?.receive(event.data);
});

if (editor) post({ type: 'initialized' });
