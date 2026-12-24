/** Runs the unchanged host code of the extension with a real document and a stand-in for the page. */
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { MarkdownEditorProvider } from '../../src/markdownEditor';
import { logLines } from './logCapture';
import {
	ChangedOutside,
	CONTROL_LINE,
	CSP_SOURCE,
	EditedThroughHost,
	EditTiming,
	LoadedAgain,
	LoggedActions,
	PAGE_ORIGIN,
	PostedEqual,
	PostedTogether,
	AnsweredEdits,
	SECRET,
	SentText,
} from './observations';
import { sleep, waitUntil } from './wait';

/** Short enough that all edits can run into it within `RUN_LIMIT_MS` of `runProbe.ts`. */
const CHANGE_LIMIT_MS = 2000;
const TEXT_AFTER_SAVE_LIMIT_MS = 1000;
const OUTSIDE_CHANGE_LIMIT_MS = 1000;
/** Long enough for the next text to arrive while a change runs. */
const ANSWER_DELAY_MS = 100;
/** Long enough to load the page again and to save another document while a change runs. */
const SLOW_CHANGE_MS = 1000;
/** Time for a message or a change that should not come. */
const SETTLE_MS = 500;
/** The compiled probe runs in `test/out/probe/test/probe`. */
const EXTENSION_URI = vscode.Uri.file(path.resolve(__dirname, '../../../../..'));

interface StandInPage {
	html: string;
	/** The texts sent to the page with `documentChanged` messages, in order. */
	receivedTexts: string[];
	/** The same texts with their numbers. */
	sentTexts: SentText[];
	/** Numbers each `webviewChanged` message, as the page does. */
	post(message: { type: string; text?: string }): void;
	dispose(): void;
}

type HostFunctions = ConstructorParameters<typeof MarkdownEditorProvider> extends [unknown, ...infer F]
	? F
	: never;

async function openStandInPage(
	document: vscode.TextDocument,
	...hostFunctions: HostFunctions
): Promise<StandInPage> {
	const receivedTexts: string[] = [];
	const sentTexts: SentText[] = [];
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
			cspSource: CSP_SOURCE,
			asWebviewUri: (uri: vscode.Uri) => vscode.Uri.parse(PAGE_ORIGIN + uri.path),
			onDidReceiveMessage: messages.event,
			postMessage: async (message: { type: string; text: string; edit: number }) => {
				if (message.type === 'documentChanged') {
					sentTexts.push({ text: message.text, edit: message.edit });
					receivedTexts.push(message.text);
				}
				return true;
			},
		},
	} as unknown as vscode.WebviewPanel;
	const context = { extensionUri: EXTENSION_URI } as unknown as vscode.ExtensionContext;
	const { token } = new vscode.CancellationTokenSource();
	await new MarkdownEditorProvider(context, ...hostFunctions).resolveCustomTextEditor(document, panel, token);
	messages.fire({ type: 'initialized' });
	// The host sends the first text when no edit of the document is waiting.
	await waitUntil(() => receivedTexts.length > 0, CHANGE_LIMIT_MS);
	let edit = 0;
	return {
		html: panel.webview.html,
		receivedTexts,
		sentTexts,
		post: (message) =>
			messages.fire(
				message.type === 'webviewChanged' ? { ...message, edit: ++edit } : message,
			),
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
		await waitUntil(() => document.getText() === last, CHANGE_LIMIT_MS);
		return { contentBefore, postedTexts, documentText: document.getText() };
	} finally {
		page.dispose();
		await save(document);
	}
}

/** Posts one text for each answer; VS Code refuses or accepts its change as the answer says. */
export async function answerEdits(
	file: string,
	answers: string[],
	timing: EditTiming,
): Promise<AnsweredEdits> {
	fs.writeFileSync(file, `${SECRET}\n`);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const waiting = [...answers];
	const seen: AnsweredEdits = { changesAsked: 0, errorMessages: [], sentAfterSave: [] };
	const page = await openStandInPage(
		document,
		async (edit) => {
			const answer = waiting.shift();
			seen.changesAsked++;
			await sleep(ANSWER_DELAY_MS);
			return answer === 'accepted' && vscode.workspace.applyEdit(edit);
		},
		async (message) => seen.errorMessages.push(message),
	);
	try {
		for (let i = 0; i < answers.length; i++) {
			page.post({ type: 'webviewChanged', text: `${SECRET} ${i}\n` });
			if (timing === 'one after the other') {
				await waitUntil(() => seen.changesAsked > i, CHANGE_LIMIT_MS);
				await sleep(SETTLE_MS);
			}
		}
		await waitUntil(() => seen.changesAsked >= answers.length, CHANGE_LIMIT_MS);
		await sleep(SETTLE_MS);
		if (document.isDirty) {
			const textsBefore = page.sentTexts.length;
			await save(document);
			await waitUntil(() => page.sentTexts.length > textsBefore, TEXT_AFTER_SAVE_LIMIT_MS);
			seen.sentAfterSave = page.sentTexts.slice(textsBefore);
		}
		return seen;
	} finally {
		page.dispose();
		await save(document);
	}
}

/** Loads the page again while its edit is on the way, and saves another document meanwhile. */
export async function loadAgain(
	file: string,
	contentBefore: string,
	postedText: string,
): Promise<LoadedAgain> {
	const otherFile = file.replace(/\.md$/, '-other.md');
	fs.writeFileSync(file, contentBefore);
	fs.writeFileSync(otherFile, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const other = await vscode.workspace.openTextDocument(vscode.Uri.file(otherFile));
	const change = new vscode.WorkspaceEdit();
	change.insert(other.uri, new vscode.Position(0, 0), 'other ');
	await vscode.workspace.applyEdit(change);
	let changed = false;
	const page = await openStandInPage(document, async (edit) => {
		await sleep(SLOW_CHANGE_MS);
		const written = await vscode.workspace.applyEdit(edit);
		changed = true;
		return written;
	});
	try {
		const textsBefore = page.sentTexts.length;
		page.post({ type: 'webviewChanged', text: postedText });
		page.post({ type: 'initialized' });
		// The host reacts to the save of any document.
		await save(other);
		if (changed) {
			throw new Error('The change was over before the other document was saved.');
		}
		await waitUntil(() => changed, CHANGE_LIMIT_MS);
		await sleep(SETTLE_MS);
		return { postedText, sentTexts: page.sentTexts.slice(textsBefore) };
	} finally {
		page.dispose();
		await save(document);
	}
}

/** Posts the text that the document already has. */
export async function postEqual(file: string, contentBefore: string): Promise<PostedEqual> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const page = await openStandInPage(document);
	try {
		page.post({ type: 'webviewChanged', text: contentBefore });
		await sleep(SETTLE_MS);
		return { contentBefore, markedAsChanged: document.isDirty };
	} finally {
		page.dispose();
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
	const changes: EditedThroughHost['changes'] = [];
	const subscription = vscode.workspace.onDidChangeTextDocument((e) => {
		if (e.document !== document) return;
		changes.push(...e.contentChanges.map(({ rangeLength, text }) => ({ replacedLength: rangeLength, text })));
		documentChanged = documentChanged || e.contentChanges.length > 0;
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
			changes,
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

/** Opens a long document with a view, shows it in a plain-text editor beside and scrolls. */
async function scrollBeside(file: string, line: string): Promise<void> {
	fs.writeFileSync(file, `${line}\n`.repeat(200));
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const page = await openStandInPage(document);
	try {
		const editor = await vscode.window.showTextDocument(document, vscode.ViewColumn.Beside);
		editor.revealRange(new vscode.Range(document.lineCount - 1, 0, document.lineCount - 1, 0));
		await sleep(SETTLE_MS);
		if (editor.visibleRanges[0]!.start.line === 0) {
			throw new Error('The plain-text editor did not scroll.');
		}
		await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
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
		// A plain-text editor of a long document with the same words, scrolled beside the view.
		const scrolled = await linesDuring(() => scrollBeside(file.replace(/\.md$/, '-long.md'), contentBefore));

		const textsBeforeClosing = page!.receivedTexts.length;
		page!.dispose();
		const edit = new vscode.WorkspaceEdit();
		edit.insert(document.uri, new vscode.Position(0, 0), 'closed ');
		await vscode.workspace.applyEdit(edit);
		await save(document);
		await sleep(SETTLE_MS);
		return {
			textWhenOpened,
			textAfterEdit,
			logLines: { open: opened, edit: edited, save: saved, scroll: scrolled },
			textsSentAfterClosing: page!.receivedTexts.length - textsBeforeClosing,
		};
	} finally {
		page?.dispose();
	}
}
