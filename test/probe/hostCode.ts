/** Runs the unchanged host code of the extension with a real document and a stand-in for the page. */
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { MarkdownEditorProvider } from '../../src/markdownEditor';
import { logLines } from './logCapture';
import {
	ChangedOutside,
	CONTROL_LINE,
	EditedThroughHost,
	LoggedActions,
	PAGE_ORIGIN,
	PostedTogether,
} from './observations';
import { waitUntil } from './wait';

/** Short enough that all edits can run into it within `RUN_LIMIT_MS` of `runProbe.ts`. */
const CHANGE_LIMIT_MS = 2000;
const TEXT_AFTER_SAVE_LIMIT_MS = 1000;
const OUTSIDE_CHANGE_LIMIT_MS = 1000;
/** The compiled probe runs in `test/out/probe/test/probe`. */
const EXTENSION_URI = vscode.Uri.file(path.resolve(__dirname, '../../../../..'));

interface StandInPage {
	html: string;
	/** The texts sent to the page with `documentChanged` messages, in order. */
	receivedTexts: string[];
	post(message: { type: string; text?: string }): void;
	dispose(): void;
}

async function openStandInPage(document: vscode.TextDocument): Promise<StandInPage> {
	const receivedTexts: string[] = [];
	const messages = new vscode.EventEmitter<unknown>();
	const viewState = new vscode.EventEmitter<vscode.WebviewPanelOnDidChangeViewStateEvent>();
	const disposed = new vscode.EventEmitter<void>();
	const panel = {
		active: false,
		onDidChangeViewState: viewState.event,
		onDidDispose: disposed.event,
		webview: {
			options: {},
			html: '',
			asWebviewUri: (uri: vscode.Uri) => vscode.Uri.parse(PAGE_ORIGIN + uri.path),
			onDidReceiveMessage: messages.event,
			postMessage: async (message: { type: string; text: string }) => {
				if (message.type === 'documentChanged') {
					receivedTexts.push(message.text);
				}
				return true;
			},
		},
	} as unknown as vscode.WebviewPanel;
	const context = { extensionUri: EXTENSION_URI } as unknown as vscode.ExtensionContext;
	const { token } = new vscode.CancellationTokenSource();
	await new MarkdownEditorProvider(context).resolveCustomTextEditor(document, panel, token);
	messages.fire({ type: 'initialized' });
	return {
		html: panel.webview.html,
		receivedTexts,
		post: (message) => messages.fire(message),
		// Ends the host's save listener, which would react to every later save.
		dispose: () => disposed.fire(),
	};
}

async function save(document: vscode.TextDocument): Promise<void> {
	if (!(await document.save())) {
		throw new Error('A document could not be saved.');
	}
}

/** Opens a file with a stand-in page; returns the page's HTML and the texts sent to it. */
export async function openThroughHost(file: string): Promise<{ html: string; texts: string[] }> {
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const page = await openStandInPage(document);
	page.dispose();
	return { html: page.html, texts: page.receivedTexts };
}

/** Posts several texts without a pause. */
export async function postTogether(
	file: string,
	contentBefore: string,
	postedTexts: string[],
): Promise<PostedTogether> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const page = await openStandInPage(document);
	try {
		for (const text of postedTexts) {
			page.post({ type: 'webviewChanged', text });
		}
		const last = postedTexts[postedTexts.length - 1];
		await waitUntil(() => document.getText().trimEnd() === last, CHANGE_LIMIT_MS);
		return { contentBefore, postedTexts, documentText: document.getText() };
	} finally {
		page.dispose();
		await save(document);
	}
}

/** Posts a text as the page does after an edit, saves the document and reads the file. */
export async function editThroughHost(
	file: string,
	contentBefore: string,
	postedText: string,
): Promise<EditedThroughHost> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const page = await openStandInPage(document);
	let documentChanged = false;
	const subscription = vscode.workspace.onDidChangeTextDocument((e) => {
		documentChanged = documentChanged || (e.document === document && e.contentChanges.length > 0);
	});
	try {
		page.post({ type: 'webviewChanged', text: postedText });
		// The host does not wait for its own change of the document.
		await waitUntil(() => documentChanged, CHANGE_LIMIT_MS);
		const documentText = document.getText();
		if (documentChanged) {
			await save(document);
		}
		return {
			contentBefore,
			postedText,
			documentChanged,
			documentText,
			textsSentToPage: page.receivedTexts,
			bytesAfterSaving: fs.readFileSync(file).toString('base64'),
		};
	} finally {
		subscription.dispose();
		page.dispose();
	}
}

/** Adds a line at the end of the open document, as another editor would, without saving. */
export async function changeOutside(
	file: string,
	contentBefore: string,
	addedLine: string,
): Promise<ChangedOutside> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const page = await openStandInPage(document);
	try {
		const textsWhenOpened = [...page.receivedTexts];
		const edit = new vscode.WorkspaceEdit();
		edit.insert(document.uri, new vscode.Position(document.lineCount, 0), addedLine);
		if (!(await vscode.workspace.applyEdit(edit))) {
			throw new Error('The outside change was refused.');
		}
		await waitUntil(
			() => page.receivedTexts.length > textsWhenOpened.length,
			OUTSIDE_CHANGE_LIMIT_MS,
		);
		const textsAfterChange = page.receivedTexts.slice(textsWhenOpened.length);
		const documentText = document.getText();
		const textsBeforeSave = page.receivedTexts.length;
		await save(document);
		await waitUntil(() => page.receivedTexts.length > textsBeforeSave, TEXT_AFTER_SAVE_LIMIT_MS);
		return {
			textsWhenOpened,
			documentText,
			textsAfterChange,
			textsAfterSave: page.receivedTexts.slice(textsBeforeSave),
		};
	} finally {
		page.dispose();
	}
}

/** Opens, edits and saves one document and keeps the log lines of each action apart. */
export async function logActions(
	file: string,
	contentBefore: string,
	postedText: string,
): Promise<LoggedActions> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const textWhenOpened = document.getText();
	const linesDuring = async (action: () => Promise<unknown>): Promise<string[]> => {
		const firstLine = logLines.length;
		await action();
		console.log(CONTROL_LINE);
		return logLines.slice(firstLine);
	};

	let page: StandInPage | undefined;
	try {
		const opened = await linesDuring(async () => {
			page = await openStandInPage(document);
		});
		const edited = await linesDuring(async () => {
			page!.post({ type: 'webviewChanged', text: postedText });
			await waitUntil(() => document.isDirty, CHANGE_LIMIT_MS);
		});
		const textAfterEdit = document.getText();
		const saved = await linesDuring(async () => {
			const textsBefore = page!.receivedTexts.length;
			await save(document);
			// The host logs while it sends the saved text to the page again.
			await waitUntil(() => page!.receivedTexts.length > textsBefore, TEXT_AFTER_SAVE_LIMIT_MS);
		});
		return { textWhenOpened, textAfterEdit, logLines: { open: opened, edit: edited, save: saved } };
	} finally {
		page?.dispose();
	}
}
