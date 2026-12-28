/** Runs the unchanged host code of the extension with a real document and a stand-in for the page. */
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { MarkdownEditorProvider } from '../../src/markdownEditor';
import type { MessageFromPage, MessageToPage } from '../../src/messages';
import { logLines } from './logCapture';
import {
	ChangedOutside,
	ChangedWhileSaving,
	CONTROL_LINE,
	CSP_SOURCE,
	EditedThroughHost,
	EditedUnaware,
	EditTiming,
	LoadedAgain,
	LoggedActions,
	OpenedAgain,
	PAGE_ORIGIN,
	PostedEqual,
	PostedTogether,
	AnsweredEdits,
	CoveredView,
	SECRET,
	EachImageFile,
	ImageFilesChanged,
	ReadableFolders,
	SentText,
	TwoViews,
	WrittenByProgram,
} from './observations';
import { sleep, waitUntil } from './wait';

/** Short enough that all edits can run into it within `RUN_LIMIT_MS` of `runProbe.ts`. */
const CHANGE_LIMIT_MS = 2000;
const OUTSIDE_CHANGE_LIMIT_MS = 1000;
/** VS Code looks for changed files only now and then. */
const FILE_READ_AGAIN_LIMIT_MS = 10_000;
/** Long enough for the next text to arrive while a change runs. */
const ANSWER_DELAY_MS = 100;
/** The host lets go of a document a moment after its last view has closed. */
const LET_GO_MS = 100;
/** Time for a message or a change that should not come. */
const SETTLE_MS = 500;
/** VS Code makes the mistake of `changeWhileSaving` only by chance. */
const MISTAKE_LIMIT_MS = 20_000;
/** The compiled probe runs in `test/out/probe/test/probe`. */
const EXTENSION_URI = vscode.Uri.file(path.resolve(__dirname, '../../../../..'));

interface StandInPage {
	html: string;
	/** The folders that the page may read. */
	readable: vscode.Uri[];
	/** The texts sent to the page, in order. */
	receivedTexts: string[];
	/** The same texts with their numbers. */
	sentTexts: SentText[];
	/** How often the page was told that image files have changed. */
	imagesChanged(): number;
	/** What the page was told each time about being covered by another tab. */
	shownStates: boolean[];
	/** VS Code reports how the tab of the view is now. */
	setViewState(state: { active: boolean; visible: boolean }): void;
	/** Posts an edit with its number and the newest outside change that the page knows, as the page does. */
	postText(text: string, outside?: number): void;
	/** Whether the file has the whole text, as the page was told each time. */
	saveStates: boolean[];
	post(message: MessageFromPage): void;
	loadAgain(): void;
	dispose(): void;
}

type HostFunctions = ConstructorParameters<typeof MarkdownEditorProvider> extends [unknown, ...infer F]
	? F
	: never;

/** One for all views of a document, as in VS Code. */
function newProvider(...hostFunctions: HostFunctions): MarkdownEditorProvider {
	const context = { extensionUri: EXTENSION_URI } as unknown as vscode.ExtensionContext;
	return new MarkdownEditorProvider(context, ...hostFunctions);
}

async function openStandInPage(
	document: vscode.TextDocument,
	provider = newProvider(),
): Promise<StandInPage> {
	const receivedTexts: string[] = [];
	const sentTexts: SentText[] = [];
	const saveStates: boolean[] = [];
	const shownStates: boolean[] = [];
	let imagesChanged = 0;
	const messages = new vscode.EventEmitter<unknown>();
	const viewState = new vscode.EventEmitter<vscode.WebviewPanelOnDidChangeViewStateEvent>();
	const disposed = new vscode.EventEmitter<void>();
	const panel = {
		active: false,
		visible: true,
		onDidChangeViewState: viewState.event,
		onDidDispose: disposed.event,
		webview: {
			options: {},
			html: '',
			cspSource: CSP_SOURCE,
			asWebviewUri: (uri: vscode.Uri) => vscode.Uri.parse(PAGE_ORIGIN + uri.path),
			onDidReceiveMessage: messages.event,
			postMessage: async (message: MessageToPage) => {
				if (message.type === 'imagesChanged') imagesChanged++;
				if (message.type === 'shown') shownStates.push(message.shown);
				if (message.type === 'saveState') saveStates.push(message.saved);
				if (message.type === 'load' || message.type === 'documentChanged') {
					sentTexts.push({ ...message });
					receivedTexts.push(message.text);
				}
				return true;
			},
		},
	} as unknown as vscode.WebviewPanel;
	const { token } = new vscode.CancellationTokenSource();
	await provider.resolveCustomTextEditor(document, panel, token);
	messages.fire({ type: 'initialized' });
	// The host sends the first text when no edit of the document is waiting.
	await waitUntil(() => receivedTexts.length > 0, CHANGE_LIMIT_MS);
	let edit = 0;
	return {
		html: panel.webview.html,
		readable: [...(panel.webview.options.localResourceRoots ?? [])],
		receivedTexts,
		sentTexts,
		imagesChanged: () => imagesChanged,
		shownStates,
		setViewState: (state) => viewState.fire({ webviewPanel: Object.assign(panel, state) }),
		postText: (text, outside = sentTexts[sentTexts.length - 1]?.outside ?? 0) =>
			messages.fire({ type: 'webviewChanged', text, edit: ++edit, outside }),
		saveStates,
		post: (message) => messages.fire(message),
		loadAgain: () => messages.fire({ type: 'initialized' }),
		// Ends the host's listener, which would react to every later change.
		dispose: () => disposed.fire(),
	};
}

async function save(document: vscode.TextDocument): Promise<void> {
	if (!(await document.save())) {
		throw new Error('A document could not be saved.');
	}
}

/** Adds text at the end of the open document, as another editor would. */
async function addOutside(document: vscode.TextDocument, text: string): Promise<void> {
	const edit = new vscode.WorkspaceEdit();
	edit.insert(document.uri, new vscode.Position(document.lineCount, 0), text);
	if (!(await vscode.workspace.applyEdit(edit))) {
		throw new Error('The outside change was refused.');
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
			page.postText(text);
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
	const seen: AnsweredEdits = {
		changesAsked: 0,
		errorMessages: [],
		documentText: '',
		sentAfterOutsideChange: [],
	};
	const provider = newProvider(
		async (edit) => {
			const answer = waiting.shift();
			seen.changesAsked++;
			await sleep(ANSWER_DELAY_MS);
			if (answer === 'out of date') {
				// Both on their way at the same time: VS Code takes the first and refuses the second.
				const outside = addOutside(document, 'crossing\n');
				const written = await vscode.workspace.applyEdit(edit);
				await outside;
				if (written) throw new Error('VS Code took a change that was out of date.');
				return written;
			}
			return answer === 'accepted' && vscode.workspace.applyEdit(edit);
		},
		async (message) => seen.errorMessages.push(message),
	);
	const page = await openStandInPage(document, provider);
	try {
		for (let i = 0; i < answers.length; i++) {
			page.postText(`${SECRET} ${i}\n`);
			if (timing === 'one after the other') {
				await waitUntil(() => seen.changesAsked > i, CHANGE_LIMIT_MS);
				await sleep(SETTLE_MS);
			}
		}
		await waitUntil(() => seen.changesAsked >= answers.length, CHANGE_LIMIT_MS);
		await sleep(SETTLE_MS);
		const textsBefore = page.sentTexts.length;
		await addOutside(document, 'outside\n');
		seen.documentText = document.getText();
		await waitUntil(() => page.sentTexts.length > textsBefore, OUTSIDE_CHANGE_LIMIT_MS);
		seen.sentAfterOutsideChange = page.sentTexts.slice(textsBefore);
		return seen;
	} finally {
		page.dispose();
		await save(document);
	}
}

/** Loads the page again while its edit is written; a line is added outside before the write is over. */
export async function loadAgain(
	file: string,
	contentBefore: string,
	postedText: string,
	addedLine: string,
): Promise<LoadedAgain> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	let changed = false;
	const provider = newProvider(async (edit) => {
		await sleep(ANSWER_DELAY_MS);
		const written = await vscode.workspace.applyEdit(edit);
		await addOutside(document, addedLine);
		changed = true;
		return written;
	});
	const page = await openStandInPage(document, provider);
	try {
		const textsBefore = page.sentTexts.length;
		page.postText(postedText);
		page.loadAgain();
		await waitUntil(() => changed, CHANGE_LIMIT_MS);
		await sleep(SETTLE_MS);
		return { postedText, documentText: document.getText(), sentTexts: page.sentTexts.slice(textsBefore) };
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
		page.postText(contentBefore);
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
		page.postText(postedText);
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

/** Adds a line at the end of the open document without saving; then saves it and another document. */
export async function changeOutside(
	file: string,
	contentBefore: string,
	addedLine: string,
): Promise<ChangedOutside> {
	const otherFile = file.replace(/\.md$/, '-other.md');
	fs.writeFileSync(file, contentBefore);
	fs.writeFileSync(otherFile, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const other = await vscode.workspace.openTextDocument(vscode.Uri.file(otherFile));
	const page = await openStandInPage(document);
	try {
		const textsWhenOpened = [...page.receivedTexts];
		await addOutside(document, addedLine);
		await waitUntil(
			() => page.receivedTexts.length > textsWhenOpened.length,
			OUTSIDE_CHANGE_LIMIT_MS,
		);
		const textsAfterChange = page.receivedTexts.slice(textsWhenOpened.length);
		const documentText = document.getText();
		const textsBeforeSaving = page.receivedTexts.length;
		await addOutside(other, addedLine);
		await save(other);
		await save(document);
		await sleep(SETTLE_MS);
		return {
			textsWhenOpened,
			documentText,
			textsAfterChange,
			textsAfterSaving: page.receivedTexts.slice(textsBeforeSaving),
		};
	} finally {
		page.dispose();
	}
}

/** Writes the file as another program would, then posts a text with one more letter and saves. */
export async function writeByProgram(
	file: string,
	contentBefore: string,
	contentWritten: string,
): Promise<WrittenByProgram> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	// VS Code watches a file outside the workspace only while an editor shows it.
	await vscode.window.showTextDocument(document);
	const page = await openStandInPage(document);
	try {
		const textsBefore = page.receivedTexts.length;
		fs.writeFileSync(file, contentWritten);
		if (!(await waitUntil(() => document.getText() === contentWritten, FILE_READ_AGAIN_LIMIT_MS))) {
			throw new Error('VS Code did not read the changed file again.');
		}
		await waitUntil(() => page.receivedTexts.length > textsBefore, OUTSIDE_CHANGE_LIMIT_MS);
		const textsAfterWriting = page.receivedTexts.slice(textsBefore);
		const postedText = `x${page.receivedTexts[page.receivedTexts.length - 1]}`;
		page.postText(postedText);
		await waitUntil(() => document.isDirty, CHANGE_LIMIT_MS);
		await save(document);
		return {
			contentBefore,
			contentWritten,
			textsAfterWriting,
			postedText,
			bytesAfterSaving: fs.readFileSync(file).toString('base64'),
		};
	} finally {
		page.dispose();
		await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
	}
}

/** A change while the document is saved: VS Code then removes its mark although the file lacks the change. */
export async function changeWhileSaving(file: string, content: string): Promise<ChangedWhileSaving> {
	fs.writeFileSync(file, 'first\n');
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const page = await openStandInPage(document);
	page.postText(content);
	await waitUntil(() => document.getText() === content && document.isDirty, CHANGE_LIMIT_MS);
	const fileHasText = () => fs.readFileSync(file, 'utf8') === document.getText();
	// The change has to come after VS Code takes the text for the file and before the save is over. Between
	// the two are only a few milliseconds, so the delay follows the last try. About every second try hits.
	let delay = 1;
	for (const end = Date.now() + MISTAKE_LIMIT_MS; Date.now() < end; ) {
		await addOutside(document, 'x\n');
		const saving = document.save();
		if (delay) await sleep(delay);
		await addOutside(document, 'added while it was saved\n');
		await saving;
		await sleep(SETTLE_MS);
		if (!document.isDirty && !fileHasText()) break;
		if (fileHasText()) delay++;
		else delay = Math.max(0, delay - 1);
	}
	const lastState = () => page.saveStates[page.saveStates.length - 1]!;
	const seen = { markedAsChanged: document.isDirty, fileHasText: fileHasText(), saidSaved: lastState() };
	page.post({ type: 'save' });
	const savedAgain = await waitUntil(() => fileHasText() && lastState(), CHANGE_LIMIT_MS);
	page.dispose();
	return { ...seen, savedAgain };
}

/** Two views of one document: the first posts a letter, then the second one adds its own to what it got. */
export async function editInTwoViews(
	file: string,
	contentBefore: string,
	[first, second]: [string, string],
): Promise<TwoViews> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const provider = newProvider();
	const pages = [await openStandInPage(document, provider), await openStandInPage(document, provider)] as const;
	const withLetter = (text: string, letter: string) => text.replace(/\n$/, `${letter}\n`);
	try {
		const postedByFirst = withLetter(contentBefore, first);
		const textsBefore = pages[1].receivedTexts.length;
		pages[0].postText(postedByFirst);
		await waitUntil(() => pages[1].receivedTexts.length > textsBefore, OUTSIDE_CHANGE_LIMIT_MS);
		const textsSentToSecond = pages[1].receivedTexts.slice(textsBefore);
		const postedBySecond = withLetter(pages[1].receivedTexts[pages[1].receivedTexts.length - 1]!, second);
		pages[1].postText(postedBySecond);
		await waitUntil(() => document.getText() === postedBySecond, CHANGE_LIMIT_MS);
		return { contentBefore, postedByFirst, textsSentToSecond, postedBySecond, documentText: document.getText() };
	} finally {
		for (const page of pages) page.dispose();
		await save(document);
	}
}

/** Closes all views of a document, opens it again with the same provider and adds a line outside. */
export async function openAgain(file: string, contentBefore: string, addedLine: string): Promise<OpenedAgain> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const provider = newProvider();
	const closed = [await openStandInPage(document, provider), await openStandInPage(document, provider)];
	for (const page of closed) page.dispose();
	// Opened at once, the old state would still be in use.
	await sleep(LET_GO_MS);
	const page = await openStandInPage(document, provider);
	try {
		const textsBefore = page.receivedTexts.length;
		await addOutside(document, addedLine);
		await waitUntil(() => page.receivedTexts.length > textsBefore, OUTSIDE_CHANGE_LIMIT_MS);
		// With a new document object, the host would start from nothing in any case.
		if (document.isClosed) {
			throw new Error('VS Code closed the document between its views.');
		}
		return {
			contentBefore,
			viewsClosed: closed.length,
			documentText: document.getText(),
			textsAfterChange: page.receivedTexts.slice(textsBefore),
		};
	} finally {
		page.dispose();
		await save(document);
	}
}

/** Posts a text that was made before the page got a line added outside. */
export async function editUnaware(
	file: string,
	contentBefore: string,
	postedText: string,
	addedLine: string,
): Promise<EditedUnaware> {
	fs.writeFileSync(file, contentBefore);
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
	const errorMessages: string[] = [];
	const provider = newProvider(undefined, async (message) => errorMessages.push(message));
	const page = await openStandInPage(document, provider);
	try {
		const known = page.sentTexts[page.sentTexts.length - 1]!.outside;
		await addOutside(document, addedLine);
		const textBeforePost = document.getText();
		page.postText(postedText, known);
		await sleep(SETTLE_MS);
		return { contentBefore, postedText, textBeforePost, documentText: document.getText(), errorMessages };
	} finally {
		page.dispose();
		await save(document);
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

/** Writes image files into a folder below the document, while its view is open and after it was closed. */
export async function coverView(file: string): Promise<CoveredView> {
	fs.writeFileSync(file, 'alpha\n');
	const page = await openStandInPage(await vscode.workspace.openTextDocument(vscode.Uri.file(file)));
	const seen: CoveredView = [];
	const after = (step: string, act?: () => void) => {
		act?.();
		seen.push({ step, told: page.shownStates.splice(0) });
	};
	try {
		after('opened');
		after('another group is active', () => page.setViewState({ active: false, visible: true }));
		after('covered', () => page.setViewState({ active: false, visible: false }));
		after('page loaded again', () => page.loadAgain());
		after('in front', () => page.setViewState({ active: true, visible: true }));
		return seen;
	} finally {
		page.dispose();
	}
}

export async function changeImageFiles(file: string): Promise<ImageFilesChanged> {
	fs.writeFileSync(file, 'alpha\n');
	const folder = path.join(path.dirname(file), 'images');
	fs.mkdirSync(path.join(folder, 'deeper'), { recursive: true });
	const write = (...names: string[]) => names.forEach((name) => fs.writeFileSync(path.join(folder, name), 'x'));
	const page = await openStandInPage(await vscode.workspace.openTextDocument(vscode.Uri.file(file)));
	try {
		// VS Code needs a moment to begin watching.
		await sleep(SETTLE_MS);
		write('a.png', 'b.JPG', 'c.svg');
		await waitUntil(() => page.imagesChanged() > 0, CHANGE_LIMIT_MS);
		await sleep(SETTLE_MS);
		const sentAfterThree = page.imagesChanged();
		write('d.txt');
		await sleep(SETTLE_MS);
		const sentAfterOther = page.imagesChanged() - sentAfterThree;
		write('deeper/f.png');
		await sleep(SETTLE_MS);
		const sentAfterDeeper = page.imagesChanged() - sentAfterThree - sentAfterOther;
		// Closed while a change waits to be reported.
		write('e.png');
		await sleep(ANSWER_DELAY_MS);
		const sentBeforeClosing = page.imagesChanged();
		page.dispose();
		write('a.png');
		await sleep(SETTLE_MS);
		return { sentAfterThree, sentAfterOther, sentAfterDeeper, sentAfterClosing: page.imagesChanged() - sentBeforeClosing };
	} finally {
		page.dispose();
	}
}

/** Writes one image file of each kind beside the document, waits for each message, then deletes one. */
export async function changeEachImageFile(file: string): Promise<EachImageFile> {
	fs.writeFileSync(file, 'alpha\n');
	const page = await openStandInPage(await vscode.workspace.openTextDocument(vscode.Uri.file(file)));
	const reported = async (change: () => void) => {
		const before = page.imagesChanged();
		change();
		const came = await waitUntil(() => page.imagesChanged() > before, CHANGE_LIMIT_MS);
		// A late event of this file must not count for the next one.
		await sleep(SETTLE_MS);
		return came;
	};
	try {
		await sleep(SETTLE_MS);
		const unreported: string[] = [];
		const names = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'ico', 'PNG'].map((ending, i) => `each${i}.${ending}`);
		const pathOf = (name: string) => path.join(path.dirname(file), name);
		for (const name of names) {
			if (!(await reported(() => fs.writeFileSync(pathOf(name), 'x')))) unreported.push(name);
		}
		return { unreported, deletionReported: await reported(() => fs.unlinkSync(pathOf(names[0]!))) };
	} finally {
		page.dispose();
	}
}

/** Opens a document in a folder of the workspace, one outside of it and one without a file. */
export async function listReadableFolders(inWorkspace: string, outside: string): Promise<ReadableFolders> {
	const namesFor = async (document: vscode.TextDocument) => {
		const page = await openStandInPage(document);
		page.dispose();
		const names = new Map([
			[vscode.Uri.joinPath(EXTENSION_URI, 'src').fsPath, 'src'],
			[vscode.Uri.joinPath(EXTENSION_URI, 'dist').fsPath, 'dist'],
			[vscode.workspace.workspaceFolders![0]!.uri.fsPath, 'workspace'],
			[vscode.Uri.file(path.dirname(outside)).fsPath, 'folder of the outside document'],
		]);
		return page.readable.map(({ fsPath }) => names.get(fsPath) ?? fsPath);
	};
	for (const file of [inWorkspace, outside]) fs.writeFileSync(file, 'alpha\n');
	const open = (file: string) => vscode.workspace.openTextDocument(vscode.Uri.file(file));
	return {
		inWorkspace: await namesFor(await open(inWorkspace)),
		outside: await namesFor(await open(outside)),
		untitled: await namesFor(await vscode.workspace.openTextDocument({ language: 'markdown', content: 'alpha\n' })),
	};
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
			page!.postText(postedText);
			await waitUntil(() => document.isDirty, CHANGE_LIMIT_MS);
		});
		const textAfterEdit = document.getText();
		const saved = await linesDuring(async () => {
			await save(document);
			await sleep(SETTLE_MS);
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
