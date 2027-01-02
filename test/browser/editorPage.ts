/**
 * Loads the page that the extension builds (`src/pageHtml.ts`) into Chromium, with its own policy
 * and a stand-in for the VS Code side.
 */
import { type IncludeDisk, type IncludeFolders, readInclude } from '../../src/includeFiles.ts';
import type { EnginePart, MessageFromPage, MessageToPage } from '../../src/messages.ts';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { isAbsolute, join, normalize, relative } from 'node:path';
import { type Browser, chromium } from 'playwright';
import { DOCUMENT_FOLDER, PAGE_ORIGIN } from '../probe/observations.ts';
import { ROOT } from '../support/paths.ts';
import { drawing, picture } from '../support/picture.ts';

export interface PostedMessage {
	type: string;
	text?: string;
	edit?: number;
	/** The newest change from outside that the page knows. */
	outside?: number;
	/** The wanted value of the setting for the toolbar. */
	shown?: boolean;
	/** Where a link leads. */
	address?: string;
	/** The name of a heading that the document does not have. */
	fragment?: string;
	/** Of a script that shall run. */
	language?: string;
}

/** The colour of the line to which VS Code has sent the page. */
export interface Jump {
	/** How far it covers what is behind it, at first: 0 to 1. */
	strength?: number;
	/** From the jump to its end; missing until then. */
	colouredMs?: number;
}

export interface EditorPage {
	/**
	 * Sends the text of the document as the host does: first with `load`, later as a change from outside.
	 * The host sends no byte order mark, line ends as `\n`.
	 * `edit` is the number of the view's last edit that is in the text; by default all of them are.
	 */
	receive(text: string, edit?: number): Promise<void>;
	/** Sends a change from outside without a first text before it. */
	receiveBeforeLoading(text: string): Promise<void>;
	/** Tells the page that its edits up to this number are in the document; by default all of them. */
	confirmWritten(edit?: number): Promise<void>;
	/** How many changes from outside `receive` has sent. */
	outsideChanges(): number;
	editorText(): Promise<string>;
	/** Types with the real keyboard, at the end of the last line with text when the editor has no focus yet. */
	type(keys: string): Promise<void>;
	/** Inserts the text at the cursor as it is, as pasting does. */
	insert(text: string): Promise<void>;
	/** Pastes the text at the cursor. The clipboard of the computer stays as it is. */
	paste(text: string): Promise<void>;
	/** What copying puts into the clipboard, which stays as it is. */
	copySelection(): Promise<string>;
	/** Presses one key or key combination, with the cursor placed as for `type`. */
	press(key: string): Promise<void>;
	/** Puts the cursor behind the given number of characters. */
	placeCursor(characters: number): Promise<void>;
	/** Selects the given number of characters from the start. */
	selectText(characters: number): Promise<void>;
	/** Selects the given number of characters behind the cursor. */
	extendSelection(characters: number): Promise<void>;
	/** Puts the cursor at the end of the last line with text. */
	placeCursorAtEnd(): Promise<void>;
	/** What the view shows of the text, which is not the text of the file once something is drawn over it. Without buttons. */
	shownText(): Promise<string>;
	/** How many parts of the text are drawn as links. */
	shownLinks(): Promise<number>;
	selectedText(): Promise<string>;
	/** Presses the mouse button on the word, moves by one pixel and releases it. */
	clickWithOnePixelMove(word: string): Promise<void>;
	/** Drags the selected text with the mouse to the right end of the line that holds `word`. */
	drag(selected: string, word: string): Promise<void>;
	clickFirstCheckbox(): Promise<void>;
	/**
	 * Clicks the button of the toolbar with this name; an entry of the heading menu opens the menu first. With
	 * `evenIfDisabled` it does not wait until the button can be pressed.
	 */
	clickButton(name: string, evenIfDisabled?: boolean): Promise<void>;
	isButtonDisabled(name: string): Promise<boolean>;
	/** Types without giving the text the focus. */
	typeWhereTheFocusIs(keys: string): Promise<void>;
	/** Drags the selection as a person does: the browser takes a first long move for a new selection. */
	dragSelection(from: string, to: string): Promise<void>;
	/** Writes as an input method does while the word is not finished: each text replaces the one before. */
	compose(text: string): Promise<void>;
	/** Every line that shows: its text, and whether it has the bar of a quote. */
	linesWithBars(): Promise<{ text: string; bar: boolean }[]>;
	/** How wide the first of these letters is drawn in the text, in pixels. */
	widthOfLetter(letter: string): Promise<number>;
	/** The texts of the cells of all drawn tables. */
	tableCells(): Promise<string[]>;
	selectAll(): Promise<void>;
	/** Does every action at every place of the text, each followed by one undo. All in the page, for speed. */
	tryEach(text: string, places: number[], actions: Action[]): Promise<Tried[]>;
	/**
	 * Puts the cursor at any place of the text, also where no key press leads in one step. With `from` the text
	 * between the two is selected.
	 */
	setCursor(at: number, from?: number): Promise<void>;
	headerAlignments(): Promise<string[]>;
	clickCell(text: string): Promise<void>;
	/**
	 * Moves the mouse to a place of the shown text, written as in "qu^ick"; the text stands in one piece there.
	 * With `inside` only the first element with this selector counts.
	 */
	mouseTo(marked: string, inside?: string): Promise<void>;
	/** The hint that the browser shows while the mouse rests where it is; empty without one. */
	hint(): Promise<string>;
	/** The mouse pointer that the browser shows where the mouse is. */
	pointer(): Promise<'hand' | 'text'>;
	/** Moves the mouse by one pixel while this key is held, which went down outside of the page. */
	moveWithUnseenKey(key: 'Control' | 'Meta'): Promise<void>;
	/** The whole window loses the focus, as when the user goes to another program. */
	windowLosesFocus(): Promise<void>;
	/** Scrolls until the line with only this text is in the window, and the text stands still. */
	showText(text: string): Promise<void>;
	/** The place of the cursor, in characters from the start. */
	cursor(): Promise<number>;
	/** The host sends the page to a place in its document. */
	receiveGoTo(fragment: string): Promise<void>;
	/** The host tells the page that its text can only be read. To be called before the first text. */
	receiveOnlyRead(): Promise<void>;
	/** The lines that got a colour after a jump since the page was opened, in this order. */
	colouredLines(): Promise<string[]>;
	/** Those that have it now. */
	linesWithColour(): Promise<string[]>;
	/** What the colour was after each jump. */
	jumps(): Promise<Jump[]>;
	/** How far this shown text is below the upper edge of the part that shows text, and the height of that part, in pixels. */
	placeInWindow(text: string): Promise<{ fromTop: number; height: number }>;
	/** Moves the mouse to the right of the table, at the height of this text. */
	mouseBesideTable(text: string): Promise<void>;
	/** Moves the mouse into a cell of the first drawn table; both numbers start at 1. */
	mouseToCell(row: number, column: number): Promise<void>;
	mouseBy(x: number, y: number): Promise<void>;
	/** The rows of buttons of a manual check, from top to bottom, each with the heading above it. */
	stepButtons(): Promise<StepButtons[]>;
	clickStepButton(heading: string, name: string, clicks?: number): Promise<void>;
	tickBoxes(): Promise<number>;
	/** The headings of which at least a part is in view. */
	headingsInView(): Promise<string[]>;
	/** Presses a key while this button has the focus. */
	pressOnButton(name: string, key: string): Promise<void>;
	/** This button has the focus, and then the page says that something outside of it has. */
	focusOutside(name: string): Promise<void>;
	/** The page gets the focus back. */
	focusComesBack(): Promise<void>;
	textHasFocus(): Promise<boolean>;
	/** The host tells the page whether another tab covers it (`false`) or no longer does. */
	receiveShown(shown: boolean): Promise<void>;
	/** The host tells the page whether the toolbar is shown, for example after the command. */
	receiveToolbar(shown: boolean): Promise<void>;
	/** The host tells the page the setting for the keyword style, also one that it does not know. */
	receiveKeywordStyle(style: string): Promise<void>;
	/** Turns the wheel down until this text is shown. */
	wheelTo(text: string): Promise<void>;
	mouseDown(button?: 'left' | 'right' | 'middle', clicks?: number): Promise<void>;
	/** Returns only after the page has scrolled. */
	mouseUp(button?: 'left' | 'right' | 'middle', clicks?: number): Promise<void>;
	holdKey(key: string): Promise<void>;
	releaseKey(key: string): Promise<void>;
	/** A tap of a finger. */
	tap(marked: string): Promise<void>;
	/** The selected part of the Markdown text, also where it is drawn. */
	selectedMarkdown(): Promise<string>;
	/** The parts of drawn tables that are coloured as selected. */
	colouredInTables(): Promise<string[]>;
	/** Scrolls until this row of a drawn table is in the middle. */
	scrollToRow(firstCell: string): Promise<void>;
	/** How far the shown text is from the height of the mouse, in pixels. */
	distanceFromMouse(text: string): Promise<number>;
	/** Moves the mouse to the right edge of the first line, which wraps. */
	mouseBehindFirstLine(): Promise<void>;
	/** How far the cursor is from the height of the mouse, in pixels. */
	cursorFromMouse(): Promise<number>;
	loseFocus(): Promise<void>;
	/** As VS Code does it for its command palette: it takes the focus from the element, and gives it back only to the page. */
	takeFocusAndGiveBack(): Promise<void>;
	takeFocus(): Promise<void>;
	/** VS Code gives the focus to the page, not to an element in it. */
	giveFocus(): Promise<void>;
	focusButton(name: string): Promise<void>;
	/** The name of the element that has the focus; undefined if none has it. */
	focusedName(): Promise<string | undefined>;
	/** Clicks behind the text of the line. */
	clickLine(text: string): Promise<void>;
	/** Sets a variable of VS Code's theme, as VS Code does for a webview. */
	setThemeColour(variable: string, colour: string): Promise<void>;
	/** Marks the page with the theme, as VS Code does. */
	setTheme(theme: Theme): Promise<void>;
	colourOf(part: ColouredPart): Promise<string>;
	/** From now on this part of the view throws an error with this message. */
	breakPart(part: Part, message: string): Promise<void>;
	/** From now on drawing a table throws. */
	breakTables(): Promise<void>;
	postedMessages(): Promise<PostedMessage[]>;
	/** All pressed keys that the page did not stop, in order: VS Code gets them, also those that the page took. */
	keysForVsCode(): Promise<string[]>;
	/** What the bar of a question file says, and its button; `undefined` without a bar. */
	sendBar(): Promise<{ text: string; button: string } | undefined>;
	/** All places where a button "Send" can be pressed now, in the whole page. */
	sendButtons(): Promise<SendPlace[]>;
	/** Clicks the button with this name, "Send", "Undo" or "Save", wherever it is; there must be only one. */
	clickSendBar(button: string, clicks?: number): Promise<void>;
	/** Clicks the button "Send" in the moment in which it comes; to be called before that. */
	clickSendWhenItComes(): Promise<void>;
	/** Whether the click of `clickSendWhenItComes` was made. */
	cameAndWasClicked(): Promise<boolean>;
	/** Presses a key wherever the focus is; before the first click into the text it is not there. */
	pressAnywhere(key: string): Promise<void>;
	/** From now on the clock of a page that is connected to a host moves only with `passTime`. */
	stopClock(): Promise<void>;
	/** Moves the clock of a page that is connected to a host. */
	passTime(ms: number): Promise<void>;
	/** The addresses outside the page that it asked for. None of them is ever loaded. */
	outsideRequests(): string[];
	/** The addresses of all pages that opened because of this one. */
	openedPages(): string[];
	/** How many messages the page got from other windows, which are the frames in it. */
	foreignMessages(): Promise<number>;
	/** How many images of the document are loaded and shown. */
	shownImages(): Promise<number>;
	/** The drawings of diagrams that the browser shows, from top to bottom. */
	diagrams(): Promise<ShownDiagram[]>;
	/** Clicks the middle of the first drawing. */
	clickDiagram(): Promise<void>;
	/** What stands below the sources of diagrams, from top to bottom. */
	diagramNotes(): Promise<DiagramNote[]>;
	/** Clicks this button below the source of a diagram. */
	clickBelowSource(button: string): Promise<void>;
	/** What stands in the first line of each code block that has a button, from top to bottom. */
	codeButtons(): Promise<CodeButtons[]>;
	/** Clicks this button of a code block; `block` counts those that have it, from 1. `clicks` are as fast as in a double click. */
	clickCodeButton(name: string, block?: number, clicks?: number): Promise<void>;
	/** The page gets a click on this button now, that happened so many milliseconds ago. */
	clickCodeButtonLate(name: string, ms: number): Promise<void>;
	/** Moves the mouse to the middle of this button of a code block. */
	mouseToCodeButton(name: string): Promise<void>;
	/** The host tells the page which shells this system can have, each with its name for the user, and where scripts run. */
	receiveRunPlace(shells: RunPlace['shells'], folder: string): Promise<void>;
	/** All parts of the text that have a role of a code, from top to bottom. */
	codeParts(): Promise<CodePart[]>;
	/** Waits until nothing changes in the colours of the code. */
	waitForCode(): Promise<void>;
	/** The names of the grammars that the page asked for, in order. A second request for one would not reach the network. */
	askedGrammars(): Promise<string[]>;
	/** From now on the page cannot load this grammar. */
	refuseGrammar(name: string): void;
	/** From now on no grammar reaches the page, until the function that this gives is called. */
	holdGrammars(): () => void;
	/** The size of the first image, and the width of the room for text in its line, in pixels. */
	imageSize(): Promise<{ width: number; height: number; room: number }>;
	/** Gives the pictures time to arrive, then counts how often one is loaded after that. */
	laterLoads(): Promise<number>;
	/** Tells the page that image files have changed, and gives the pictures time to arrive again. */
	reportChangedImageFiles(): Promise<void>;
	/** The host tells the size of the text. */
	receiveTextSize(px: number): Promise<void>;
	/** Turns the wheel over the text while the key is held. */
	wheelWithKey(delta: number, times: number, key: string): Promise<void>;
	textHeight(): Promise<number>;
	/** Of the only tick box, in pixels. */
	tickBoxWidth(): Promise<number>;
	/** The number of the first `Paragraph N` that shows at the top, after the view has come to rest. */
	topParagraph(): Promise<number>;
	styleRules(): Promise<number>;
	toolbarIsInView(): Promise<boolean>;
	/** The names of the buttons of the toolbar that are in view, from left to right, and how far the last one is from its right edge, in pixels. */
	toolbarButtons(): Promise<{ names: string[]; fromRight: number }>;
	/** The room beside each name in the open heading menu, in pixels. */
	headingMenuRoom(): Promise<{ left: number; right: number }[]>;
	/** The buttons of the toolbar that are in view, with their places in the window. */
	toolbarPlaces(): Promise<ButtonPlace[]>;
	/**
	 * The buttons that float over the text and that a click would hit, from left to right. The distances in
	 * pixels are those from the part of the view that shows text, without its scroll bar.
	 */
	floatingButtons(): Promise<FloatingButton[]>;
	/** The buttons of `jumps.js` that show, the ones that ask to be pressed, and the line with the mark. */
	jumpButtons(): Promise<{ shown: string[]; asking: string[]; flashing: string[]; marked: string | undefined }>;
	/** Whether the line with exactly this text is in the window. */
	sees(line: string): Promise<boolean>;
	/** Whether an element with this class was in the page at any moment since it was opened. */
	wasEverInPage(className: string): Promise<boolean>;
	/** Every text that the bar of a question file got since the page was opened, in order. */
	saidByBar(): Promise<string[]>;
	/** Every text that a screen reader was given since the page was opened, in order. */
	announced(): Promise<string[]>;
	/** Puts the cursor into the lowest line that is wholly in view, without scrolling. */
	cursorToLowestLine(): Promise<void>;
	/**
	 * The upper and lower edge of the line of the cursor or of the done box, and those of the part of the text
	 * that nothing covers, neither the bar nor the floating buttons.
	 */
	placeInView(what: 'cursor' | 'done box'): Promise<{ top: number; bottom: number; areaTop: number; areaBottom: number }>;
	/** Scrolls to this part of the text, 1 for the end, and returns how far it is scrolled, in pixels. Without a part it only returns that. */
	scrollTo(part?: number): Promise<number>;
	/** Forgets what `wasEverInPage` and `saidByBar` have seen. */
	watchFromNow(): Promise<void>;
	/** Takes the room of a scroll bar from the text, as in VS Code. */
	showScrollBar(width: number): Promise<void>;
	/** The lower edge of the last line, in the window. */
	bottomOfLastLine(): Promise<number>;
	/** Gives the window another size. */
	resize(width: number, height: number): Promise<void>;
	/** Hides the whole page or shows it again. */
	setHidden(hidden: boolean): Promise<void>;
	/** The addresses of the images that the policy of the page blocked. */
	blockedImages(): Promise<string[]>;
	/** What the page has kept for the next time it is opened. */
	kept(): Promise<Kept>;
	/** The servers named in the boxes that stand for images from the web. */
	webBoxes(): Promise<string[]>;
	/** What a click on each box does, as the box says it. */
	webBoxActions(): Promise<string[]>;
	/** The `Referer` of every request that left the page and had one. */
	namedPages(): string[];
	/** The text of the first line of which something is in view. */
	topLine(): Promise<string>;
	/** Scrolls until the line is at the top and all pictures that are drawn there have loaded. */
	scrollToTop(line: string): Promise<void>;
	/** Scrolls to the end, until all pictures that are drawn there have loaded. */
	scrollToEnd(): Promise<void>;
	/** Reports changed image files. `furthest` is how far the line moved, in pixels, until the pictures were there. */
	changeImageFiles(line: string): Promise<{ asked: number; furthest: number }>;
	clickFirstWebBox(): Promise<void>;
	clickImage(): Promise<void>;
	/** Logs a line of its own, as the page's scripts do. */
	log(line: string): Promise<void>;
	/**
	 * Every `console` call of the page, with the full values of all arguments, separated by tabs. Also the calls
	 * of the frame for diagrams, and what the browser itself logs: both arrive a moment later.
	 */
	logLines(): Promise<string[]>;
	/**
	 * From now on a diagram can include these files, and no others. Their paths begin at the workspace. The
	 * document is in its folder `docs`, as in `builtPageHtml`. A path with `/` at the start is one of the disk, where
	 * the workspace is `/workspace`. `links` leads from a path of the disk to another one. An include of
	 * `undelivered` never gets an answer.
	 */
	placeFiles(files: Record<string, string>, options?: PlacedFilesOptions): void;
	/** Every path that was looked for on the disk because of an include. */
	askedPaths(): string[];
	/** From now on this file of PlantUML holds other code; without `code` it cannot be read. */
	replaceEngineFile(part: EnginePart, code?: string): void;
	/** From now on PlantUML does not reach the page, until the function that this gives is called. */
	holdEngine(): () => void;
	/** Takes `replaceEngineFile` back. */
	restoreEngineFile(part: EnginePart): void;
	/** Every text that the page gave to the host for the clipboard, in order. */
	copied(): Promise<string[]>;
	/** From now on the clipboard takes no text. */
	refuseClipboard(): void;
	inPage<T>(run: () => T | Promise<T>): Promise<T>;
	/** Runs in the closed frame for diagrams, as soon as it is there. */
	inFrame<T>(run: () => T | Promise<T>): Promise<T>;
	close(): Promise<void>;
}

export interface PlacedFilesOptions {
	links?: Record<string, string>;
	withoutWorkspace?: boolean;
	undelivered?: string;
	/** In the workspace. `docs` if missing. */
	documentFolder?: string;
}

export interface ShownDiagram {
	/** The drawing itself. */
	svg: string;
	/** The texts in the drawing, separated by spaces. */
	text: string;
	/** Its size in the view, and the width of the room for text, in pixels. */
	width: number;
	height: number;
	room: number;
	/** The width of the drawing, divided by its height, before the view made it smaller. */
	shape: number;
	/** The colour of its first line. */
	lines: 'light' | 'dark' | undefined;
	/** Each text of the drawing with the colour that it is painted in, as `#rrggbb`. */
	colours: { text: string; colour: string }[];
}

export interface DiagramNote {
	/** The error or the result of a check; empty without one. */
	message: string;
	buttons: string[];
	/** The last line with text above it. */
	below: string;
}

export interface CodeButtons {
	/** The names of the buttons, from left to right. */
	buttons: string[];
	/** Why the script cannot run; empty without a reason. */
	message: string;
}

/** A part of a line of code. */
export interface CodePart {
	text: string;
	role: string;
	colour: string;
	/** The colour behind it, not of the whole block. */
	background: string;
	isBold: boolean;
}

type RunPlace = Extract<MessageToPage, { type: 'runPlace' }>;

export interface StepButtons {
	heading: string;
	/** The colours as the browser says them. */
	buttons: { name: string; isPressed: boolean; colour: string; background: string; edge: string }[];
}

export type Theme = 'light' | 'dark' | 'high contrast' | 'high contrast light';

/** "elsewhere" would be a fault. */
export type SendPlace = 'toolbar' | 'floating' | 'bar' | 'elsewhere';

export interface ButtonPlace {
	name: string;
	left: number;
	top: number;
}

export interface FloatingButton {
	name: string;
	width: number;
	fromRight: number;
	fromBottom: number;
	/** How far it is above the bar of a question file; `undefined` without a bar. */
	aboveBar?: number;
	/** Its upper edge, in the window. */
	top: number;
}

/** `state` is what VS Code gives back to a restored view, `storage` the `localStorage`. */
export interface Kept {
	state: unknown;
	storage: [string, string][];
}

/** What the page's scripts and this file share on `window`. */
interface PageWindow extends Window {
	/** Messages from other windows. */
	foreign: number;
	savedState: unknown;
	/** The editor of the page, caught when the page's script created it. */
	editor: { text(): string };
	acquireVsCodeApi(): unknown;
	posted: PostedMessage[];
	/** Hands a message to the connected host. */
	toHost?(message: PostedMessage): void;
	/** Hands a message about diagrams to this file. */
	toStandIn(message: PostedMessage): void;
	logged: string[];
	blocked: string[];
	blockedImages: string[];
	notStopped: string[];
	colouredLines: string[];
	jumps: Jump[];
	/** The class names of all elements that were in the page. */
	everInPage: Set<string>;
	saidByBar: string[];
	announced: string[];
	/** Set by `clickSendWhenItComes`. */
	sendClicked?: boolean;
}

const PICTURE_DELAY_MS = 150;

const ENGINE_FILES: Record<EnginePart, string> = { engine: 'diagramEngine.js', emoji: 'diagramEmoji.js' };
/** Of the files that a test gives with `placeFiles`. */
const WORKSPACE = '/workspace';

let browser: Promise<Browser> | undefined;

/** What `readableDrawing` puts into a page of its own while it checks `svg`, and what stays there. */
export async function checkedDrawing(rule: (svg: string, dark: boolean) => string, svg: string) {
	const page = await (await (browser ??= chromium.launch())).newPage();
	try {
		return await page.evaluate(
			([source, drawing]) => {
				const added: string[] = [];
				const observer = new MutationObserver(() => undefined);
				observer.observe(document.documentElement, { childList: true, subtree: true });
				new Function(`return (${source})`)()(drawing, true);
				for (const { addedNodes } of observer.takeRecords()) {
					addedNodes.forEach((node) => {
						if (!(node instanceof Element)) return;
						added.push(node.localName);
						node.querySelectorAll('*').forEach((part) => added.push(part.localName));
					});
				}
				return { added: [...new Set(added)].sort(), left: document.body.children.length };
			},
			[rule.toString(), svg] as const,
		);
	} finally {
		await page.close();
	}
}

/** To be called once after the last page, with Vitest's `afterAll`: `AfterAllScenarios` also runs after each rule. */
export async function closeBrowser(): Promise<void> {
	await (await browser)?.close();
	browser = undefined;
}

const isInside = (folder: string, file: string) => {
	const path = relative(folder, file);
	return !path.startsWith('..') && !isAbsolute(path);
};

/** A button of the toolbar, or a key with what a browser says about it. */
export interface Action {
	name: string;
	button?: string;
	key?: { key: string; code: string; keyCode: number; ctrlKey: boolean; shiftKey: boolean; altKey: boolean };
}

/** What an action that changed the text left behind, and what one undo made of it. */
export interface Tried {
	action: string;
	place: number;
	after: string;
	undone: string;
}

export type ColouredPart = 'text of a table, by the browser' | 'cursor' | 'text' | 'toolbar button' | 'selected text' | 'selected text of a table';

/** The parts of the view that catch their own errors. */
export type Part =
	| 'drawing a table element'
	| 'drawing the table rows'
	| 'drawing a list item'
	| 'drawing the whole text'
	| 'posting a typed change'
	| 'reading the code of a block'
	| 'loading a grammar';

/** Gets what sends a message to the page, and returns what takes the messages of the page. */
export type ConnectHost = (send: (message: MessageToPage) => void) => (message: MessageFromPage) => void;

/**
 * `html` is the page from the source (`builtPageHtml`) or from the probe (`pageHtml` of the observations).
 * `toolbar` is the setting as the page gets it before the first text; without it the page gets none.
 */
export async function openEditorPage(
	html: string,
	savedState?: unknown,
	storage: Kept['storage'] = [],
	connectHost?: ConnectHost,
	toolbar?: boolean,
	/** What the browser says about the computer, for example "MacIntel"; without it the real one. */
	platform?: string,
): Promise<EditorPage> {
	const page = await (await (browser ??= chromium.launch())).newPage();
	if (platform) {
		await page.addInitScript((name) => Object.defineProperty(navigator, 'platform', { get: () => name }), platform);
	}
	const openedPages: string[] = [];
	page.context().on('page', (other) => openedPages.push(other.url()));
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	/** What the browser logs, and the frame for diagrams. The calls of the page itself never get here. */
	const browserLines: string[] = [];
	page.on('console', (line) => browserLines.push(`${line.text()}\t${line.location().url}`));
	/** All log lines that a test has asked for so far. */
	const lines: string[] = [];
	const linesTaken = { page: 0, browser: 0 };
	/** The last text that was handed to the page, and how many messages it had posted by then. */
	let received: { text: string; posted: number } | undefined;
	/** Set when a test breaks a part of the editor on purpose, which then logs its error line. */
	let broken = false;
	const failOnPageError = async () => {
		const { blocked, logged, posted, text } = await page.evaluate(() => {
			const w = window as unknown as PageWindow;
			const changes = w.posted.map((message) => (message.type === 'webviewChanged' ? message.text : undefined));
			return { blocked: w.blocked, logged: w.logged, posted: changes, text: w.editor?.text() };
		});
		// The editor catches its own errors and only logs a line, so nothing else would fail.
		const caught = logged.filter((line) => line.startsWith('Graspmark:'));
		if (!broken && caught.length > 0) throw new Error(`The editor caught an error: ${caught[0]}`);
		// What the view shows must be what the host got last, or what it sent itself.
		if (!broken && received !== undefined && text !== undefined) {
			const since = posted.slice(received.posted).findLast((change) => change !== undefined);
			const known = since === undefined ? [received.text, posted.findLast((change) => change !== undefined)] : [since];
			if (!known.includes(text)) throw new Error('The view holds a text that the host never got.');
		}
		if (blocked.length > 0) {
			throw new Error(`The policy of the page blocks its own parts: ${blocked.join('; ')}`);
		}
		if (errors.length > 0) {
			throw new Error(`The editor page failed: ${errors.join('; ')}`);
		}
	};

	const outside: string[] = [];
	const refusedGrammars = new Set<string>();
	let grammarsMayCome = Promise.resolve();
	const named: string[] = [];
	let picturesAsked = 0;
	await page.route('**/*', async (route) => {
		const url = new URL(route.request().url());
		if (url.origin !== PAGE_ORIGIN) {
			outside.push(url.href);
			const referrer = (await route.request().allHeaders())['referer'];
			if (referrer) named.push(referrer);
			return route.abort();
		}
		if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
		if (url.pathname.startsWith(DOCUMENT_FOLDER)) {
			picturesAsked++;
			// The name of a picture says its size, "40x300 to 80x100" also the one after a change. For an SVG it is
			// only the shape: it names no size. Any other file is missing.
			const named = /^images\/(?:.*? )??(\d+)x(\d+)(?: to (\d+)x(\d+))?\.(png|svg)$/.exec(
				decodeURIComponent(url.pathname).slice(DOCUMENT_FOLDER.length),
			);
			const size = named && (named[3] && url.searchParams.has('graspmark') ? named.slice(3, 5) : named.slice(1, 3)).map(Number);
			// Later than the first drawing, as a real one can be: the lines below it move.
			await new Promise((resolve) => setTimeout(resolve, PICTURE_DELAY_MS));
			if (!named || !size) return route.fulfill({ status: 404 });
			return named[5] === 'svg'
				? route.fulfill({ contentType: 'image/svg+xml', body: drawing(size[0]!, size[1]!) })
				: route.fulfill({ contentType: 'image/png', body: picture(size[0]!, size[1]!) });
		}
		const grammar = /\/dist\/code\/(.+)\.js$/.exec(decodeURIComponent(url.pathname))?.[1];
		if (grammar) {
			await grammarsMayCome;
			if (refusedGrammars.has(grammar)) return route.fulfill({ status: 404 });
		}
		const file = normalize(decodeURIComponent(url.pathname).slice(1));
		return isInside(ROOT, file) && existsSync(file)
			? route.fulfill({ path: file })
			: route.fulfill({ status: 404 });
	});
	await page.addInitScript(installStandIns, { savedState, toolbar });
	// Playwright runs these scripts in every frame, but VS Code gives nothing to a frame inside the page.
	await page.addInitScript((items) => {
		if (window === window.top) items.forEach(([name, value]) => localStorage.setItem(name, value));
	}, storage);
	await page.addInitScript(() => {
		if (window !== window.top) return;
		const notStopped: string[] = [];
		(window as unknown as PageWindow).notStopped = notStopped;
		window.addEventListener('keydown', (event) => {
			const held = [event.ctrlKey && 'Ctrl', event.altKey && 'Alt', event.shiftKey && 'Shift'].filter(Boolean);
			if (!['Control', 'Shift', 'Alt'].includes(event.key)) notStopped.push([...held, event.key].join('+'));
		});
	});
	// The colour is gone after two seconds, which a slow test could miss.
	await page.addInitScript(() => {
		if (window !== window.top) return;
		const coloured: string[] = [];
		(window as unknown as PageWindow).colouredLines = coloured;
		window.addEventListener('animationstart', ({ target }) => {
			const line = target as HTMLElement;
			const isColoured = !/^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(line).backgroundColor);
			if (line.matches('.cm-line') && isColoured) coloured.push((line.textContent ?? '').replace(/^#+ /, ''));
		});
		const jumps: Jump[] = [];
		(window as unknown as PageWindow).jumps = jumps;
		window.addEventListener('message', ({ data }) => {
			if (data.type !== 'goTo') return;
			const jump: Jump = {};
			jumps.push(jump);
			const start = performance.now();
			const look = () => {
				if (jumps[jumps.length - 1] !== jump) return;
				const line = document.querySelector('.cm-arrived');
				const strength = line ? Number(/, ([\d.]+)\)$/.exec(getComputedStyle(line).backgroundColor)?.[1]) : 0;
				if (line) jump.strength ??= strength;
				if (!strength && jump.strength !== undefined) jump.colouredMs = performance.now() - start;
				else requestAnimationFrame(look);
			};
			requestAnimationFrame(look);
		});
	});
	// A closed page gets nothing any more.
	const toPage = (message: MessageToPage) =>
		void page.evaluate((sent) => window.postMessage(sent, '*'), message).catch(() => undefined);
	let files = new Map<string, string>();
	let links: [string, string][] = [];
	let folders: IncludeFolders = { own: `${WORKSPACE}/docs`, workspace: WORKSPACE };
	let undelivered: string | undefined;
	let takesCopies = true;
	const askedPaths: string[] = [];
	let engineMayCome = Promise.resolve();
	const replacedEngine = new Map<EnginePart, string | undefined>();
	const placedFiles: IncludeDisk = {
		async realPath(path) {
			askedPaths.push(path);
			const link = links.find(([from]) => path === from || path.startsWith(`${from}/`));
			return link && link[1] + path.slice(link[0].length);
		},
		sizeOf: async (path) => files.get(path)?.length,
		read: async (path) => Buffer.from(files.get(path)!),
	};
	await page.exposeBinding('toStandIn', async ({ frame }, message: MessageFromPage) => {
		if (frame !== page.mainFrame()) return;
		if (message.type === 'needEngine') {
			const { part } = message;
			const code = replacedEngine.has(part)
				? replacedEngine.get(part)
				: await readFile(join(ROOT, 'dist', ENGINE_FILES[part]), 'utf8');
			await engineMayCome;
			toPage({ type: 'engine', part, code });
		} else if (message.type === 'copy') {
			toPage({ type: 'copied', id: message.id, isCopied: takesCopies });
		} else if (message.type === 'readInclude') {
			const { id, path, from } = message;
			if (path === undelivered) return;
			toPage({ type: 'include', id, ...(await readInclude(placedFiles, folders, path, from)) });
		}
	});
	if (connectHost) {
		// The clock runs on by itself until a test moves it.
		await page.clock.install();
		const toHost = connectHost(toPage);
		await page.exposeBinding('toHost', ({ frame }, message: MessageFromPage) => {
			if (frame === page.mainFrame()) toHost(message);
		});
	}
	await page.goto(`${PAGE_ORIGIN}/`);
	await failOnPageError();
	if (!(await page.evaluate(() => (window as unknown as PageWindow).posted.length > 0))) {
		throw new Error('The editor page did not report that it is ready.');
	}

	const editable = page.locator('.cm-content');
	const editorText = () => page.evaluate(() => (window as unknown as PageWindow).editor.text());
	const toEndOfText = async () => {
		await page.keyboard.press('Control+End');
		// The final newline and empty lines come after the last line with text.
		const behind = (await editorText()).match(/(\n[ \t]*)+$/)?.[0].length ?? 0;
		for (let i = 0; i < behind; i++) await page.keyboard.press('ArrowLeft');
	};
	/** The number of changes from outside that the page was told of; `undefined` before the first text. */
	let outsideChanges: number | undefined;
	const send = async (message: { type: string; text?: string; edit?: number; outside?: number; fragment?: string }) => {
		await page.evaluate(async (sent) => {
			// An answer of the stand-in for the setting can come before it.
			const handled = new Promise<void>((resolve) => {
				const listen = ({ data }: MessageEvent<{ type: string }>) => {
					if (data.type !== sent.type) return;
					window.removeEventListener('message', listen);
					resolve();
				};
				window.addEventListener('message', listen);
			});
			const { posted } = window as unknown as PageWindow;
			const lastEdit = posted.findLast(({ edit }) => edit !== undefined)?.edit ?? 0;
			window.postMessage({ ...sent, edit: sent.edit ?? lastEdit }, '*');
			await handled;
		}, message);
		await failOnPageError();
	};
	const focused = () => editable.evaluate((element) => element.contains(document.activeElement));
	/** Where the mouse was moved to last. */
	let mouse = { x: 0, y: 0 };
	/** The point just beside the `^` in the first shown piece of text that holds the rest, on its letter. */
	const placeOf = (marked: string, inside?: string) =>
		editable.evaluate((element, { wanted, selector }) => {
			const at = wanted.indexOf('^');
			const text = wanted.replace('^', '');
			const walker = document.createTreeWalker(selector ? element.querySelector(selector)! : element, NodeFilter.SHOW_TEXT);
			for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
				const start = node.data.indexOf(text);
				if (start < 0) continue;
				const letter = document.createRange();
				const last = at === text.length;
				letter.setStart(node, start + at - (last ? 1 : 0));
				letter.setEnd(node, start + at + (last ? 0 : 1));
				const box = letter.getBoundingClientRect();
				return { x: last ? box.right - 1 : box.left + 1, y: box.top + box.height / 2 };
			}
			throw new Error('The view does not show the text.');
		}, { wanted: marked, selector: inside });
	const opened: EditorPage = {
		async receive(text, edit) {
			const posted = await page.evaluate(() => (window as unknown as PageWindow).posted.length);
			received = { text, posted };
			const type = outsideChanges === undefined ? 'load' : 'documentChanged';
			outsideChanges = outsideChanges === undefined ? 0 : outsideChanges + 1;
			await send({ type, text, edit, outside: outsideChanges });
		},
		receiveBeforeLoading: (text) => send({ type: 'documentChanged', text, outside: 1 }),
		outsideChanges: () => outsideChanges ?? 0,
		confirmWritten: (edit) => send({ type: 'written', edit }),
		async editorText() {
			await failOnPageError();
			return editorText();
		},
		async type(keys) {
			// Before the first text the view takes no focus, and the keys go nowhere.
			if (!(await focused()) && (await editable.getAttribute('contenteditable')) === 'true') {
				await editable.focus();
				await toEndOfText();
			}
			await page.keyboard.type(keys);
			await failOnPageError();
		},
		async insert(text) {
			await opened.type('');
			await page.keyboard.insertText(text);
			await failOnPageError();
		},
		async paste(text) {
			await opened.type('');
			await editable.evaluate((element, pasted) => {
				const clipboardData = new DataTransfer();
				clipboardData.setData('text/plain', pasted);
				element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
			}, text);
			await failOnPageError();
		},
		copySelection: () =>
			editable.evaluate((element) => {
				const clipboardData = new DataTransfer();
				element.dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }));
				return clipboardData.getData('text/plain');
			}),
		async sendBar() {
			await failOnPageError();
			return page.evaluate(() => {
				const bar = document.querySelector('.graspmark-send');
				const button = bar?.querySelector('button');
				return bar ? { text: bar.querySelector('span')!.textContent!, button: button!.hidden ? '' : button!.textContent! } : undefined;
			});
		},
		async sendButtons() {
			await failOnPageError();
			return page.getByRole('button', { name: 'Send', exact: true }).evaluateAll((buttons) =>
				buttons.map((button) => {
					if (button.closest('.graspmark-toolbar')) return 'toolbar';
					if (button.closest('.graspmark-corner')) return 'floating';
					return button.closest('.graspmark-send') ? 'bar' : 'elsewhere';
				}),
			);
		},
		async clickSendBar(button, clicks = 1) {
			await page.getByRole('button', { name: button, exact: true }).click({ clickCount: clicks });
			await failOnPageError();
		},
		clickSendWhenItComes: () =>
			page.evaluate(() => {
				const observer = new MutationObserver(() => {
					const send = Array.from(document.querySelectorAll('button')).find(
						(button) => button.textContent === 'Send' && button.checkVisibility({ visibilityProperty: true }),
					);
					if (!send) return;
					observer.disconnect();
					send.click();
					(window as unknown as PageWindow).sendClicked = true;
				});
				observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
			}),
		cameAndWasClicked: () => page.evaluate(() => (window as unknown as PageWindow).sendClicked === true),
		pressAnywhere: (key) => page.keyboard.press(key),
		stopClock: async () => page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000)),
		passTime: (ms) => page.clock.fastForward(ms),
		keysForVsCode: () => page.evaluate(() => (window as unknown as PageWindow).notStopped),
		async press(key) {
			await opened.type('');
			// Playwright sends a capital letter as it is written; a keyboard without Shift does not.
			await page.keyboard.press(key.replace(/^(Control\+(?:Alt\+)?)([A-Z])$/, (_all, held, letter) => held + letter.toLowerCase()));
			await failOnPageError();
		},
		async placeCursor(characters) {
			await editable.focus();
			await page.keyboard.press('Control+Home');
			for (let i = 0; i < characters; i++) await page.keyboard.press('ArrowRight');
		},
		async selectText(characters) {
			await opened.placeCursor(0);
			await opened.extendSelection(characters);
		},
		async extendSelection(characters) {
			for (let i = 0; i < characters; i++) await page.keyboard.press('Shift+ArrowRight');
			await failOnPageError();
		},
		async placeCursorAtEnd() {
			await editable.focus();
			await toEndOfText();
			await failOnPageError();
		},
		shownText: () =>
			editable.locator('.cm-line').evaluateAll((all) =>
				all
					.map((line) => {
						const copy = line.cloneNode(true) as Element;
						copy.querySelectorAll('.cm-code-buttons').forEach((buttons) => buttons.remove());
						return copy.textContent;
					})
					.join('\n'),
			),
		shownLinks: () => editable.locator('.cm-link').count(),
		selectedText: () => page.evaluate(() => document.getSelection()?.toString() ?? ''),
		async clickWithOnePixelMove(word) {
			const box = (await editable.getByText(word, { exact: true }).boundingBox())!;
			const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
			await page.mouse.move(x, y);
			await page.mouse.down();
			// Longer than the editor needs to learn of the focus and the new cursor.
			await page.waitForTimeout(100);
			await page.mouse.move(x + 1, y);
			await page.mouse.up();
			await failOnPageError();
		},
		async drag(selected, word) {
			const lineWith = (text: string) => editable.locator('.cm-line').filter({ hasText: text }).last();
			const line = lineWith(word);
			const from = (await lineWith(selected).boundingBox())!;
			const end = (await line.boundingBox())!;
			const to = await line.evaluate((element) => {
				const range = document.createRange();
				range.selectNodeContents(element);
				return range.getBoundingClientRect().right;
			});
			await page.mouse.move(from.x + 10, from.y + from.height / 2);
			await page.mouse.down();
			await page.mouse.move(to + 5, end.y + end.height / 2, { steps: 10 });
			await page.mouse.up();
			await failOnPageError();
		},
		async setCursor(at, from = at) {
			if (!(await focused())) {
				await editable.focus();
				// The editor reports its new focus a moment later.
				await page.waitForTimeout(100);
			}
			await page.evaluate((selection) => {
				const content = document.querySelector('.cm-content') as unknown as {
					cmTile: { root: { view: { dispatch(spec: unknown): void } } };
				};
				content.cmTile.root.view.dispatch({ selection, scrollIntoView: true });
			}, { anchor: from, head: at });
			await failOnPageError();
		},
		async tryEach(text, places, actions) {
			await opened.receive(text);
			await opened.setCursor(0);
			const tried = await page.evaluate(
				({ start, cursors, all }) => {
					const content = document.querySelector('.cm-content') as unknown as HTMLElement & {
						cmTile: { root: { view: { dispatch(spec: unknown): void; state: { doc: { length: number } } } } };
					};
					const { view } = content.cmTile.root;
					const { editor } = window as unknown as PageWindow;
					const press = (init: KeyboardEventInit) =>
						content.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }));
					const changed: Tried[] = [];
					for (const place of cursors) {
						for (const { name, button, key } of all) {
							view.dispatch({ selection: { anchor: place } });
							if (key) press(key);
							else document.querySelector<HTMLElement>(`button[aria-label="${button}"]`)!.click();
							const after = editor.text();
							if (after === start) continue;
							press({ key: 'z', code: 'KeyZ', keyCode: 90, ctrlKey: true });
							const undone = editor.text();
							changed.push({ action: name, place, after, undone });
							if (undone !== start) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: start } });
						}
					}
					return changed;
				},
				{ start: text, cursors: places, all: actions },
			);
			await failOnPageError();
			return tried;
		},
		async selectAll() {
			await opened.press('Control+a');
		},
		tableCells: () => editable.locator('th, td').allTextContents(),
		headerAlignments: () =>
			editable.locator('th').evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).textAlign)),
		async clickCell(text) {
			await opened.mouseTo(`${text}^`);
			await opened.mouseDown();
			await opened.mouseUp();
		},
		async mouseTo(marked, inside) {
			mouse = await placeOf(marked, inside);
			await page.mouse.move(mouse.x, mouse.y, { steps: 4 });
			await failOnPageError();
		},
		hint: () =>
			page.evaluate(
				({ x, y }) => document.elementFromPoint(x, y)?.closest('[title]')?.getAttribute('title') ?? '',
				mouse,
			),
		async showText(text) {
			const wanted = editable.getByText(text, { exact: true });
			// The editor draws only what is near the window, so the text can be missing at first.
			for (let step = 0; step <= 20 && !(await wanted.count()); step++) await opened.scrollTo(1 - step / 20);
			await wanted.evaluate((element) => element.scrollIntoView({ block: 'center' }));
			await opened.scrollTo();
		},
		holdEngine() {
			let release!: () => void;
			engineMayCome = new Promise((resolve) => (release = resolve));
			return release;
		},
		cursor: () =>
			editable.evaluate((element) => {
				const { view } = (element as unknown as { cmTile: { root: { view: { state: { selection: { main: { head: number } } } } } } }).cmTile.root;
				return view.state.selection.main.head;
			}),
		receiveGoTo: (fragment) => send({ type: 'goTo', fragment }),
		receiveOnlyRead: () => send({ type: 'onlyRead' }),
		colouredLines: () => page.evaluate(() => (window as unknown as PageWindow).colouredLines),
		jumps: () => page.evaluate(() => (window as unknown as PageWindow).jumps),
		linesWithColour: async () => (await editable.locator('.cm-arrived').allTextContents()).map((text) => text.replace(/^#+ /, '')),
		async placeInWindow(text) {
			await failOnPageError();
			const { y } = await placeOf(`^${text}`);
			return page.locator('.cm-scroller').evaluate((element, middle) => {
				const { top, height } = element.getBoundingClientRect();
				return { fromTop: middle - top, height };
			}, y);
		},
		async mouseBesideTable(text) {
			const { y } = await placeOf(`^${text}`);
			const table = (await editable.locator('table').first().boundingBox())!;
			mouse = { x: table.x + table.width + 60, y };
			await page.mouse.move(mouse.x, mouse.y, { steps: 4 });
			await failOnPageError();
		},
		async mouseToCell(row, column) {
			const cell = editable.locator('table').first().locator('tr').nth(row - 1).locator('th, td').nth(column - 1);
			const box = (await cell.boundingBox())!;
			mouse = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			await page.mouse.move(mouse.x, mouse.y);
		},
		async mouseBy(x, y) {
			mouse = { x: mouse.x + x, y: mouse.y + y };
			await page.mouse.move(mouse.x, mouse.y);
			await failOnPageError();
		},
		async stepButtons() {
			await failOnPageError();
			return page.evaluate(() => {
				let heading = '';
				const rows: StepButtons[] = [];
				for (const part of document.querySelectorAll('.cm-heading, .cm-step-buttons')) {
					if (part.matches('.cm-heading')) {
						heading = part.textContent!;
						continue;
					}
					const buttons = Array.from(part.querySelectorAll('button'), (button) => {
						const { color, backgroundColor, borderTopColor } = getComputedStyle(button);
						const isPressed = button.getAttribute('aria-pressed') === 'true';
						return { name: button.textContent!, isPressed, colour: color, background: backgroundColor, edge: borderTopColor };
					});
					rows.push({ heading, buttons });
				}
				return rows;
			});
		},
		async clickStepButton(heading, name, clicks = 1) {
			const row = (await opened.stepButtons()).findIndex((one) => one.heading === heading && one.buttons.some((button) => button.name === name));
			if (row < 0) throw new Error(`The step "${heading}" has no button "${name}".`);
			await page.locator('.cm-step-buttons').nth(row).getByRole('button', { name, exact: true }).click({ clickCount: clicks });
			await failOnPageError();
		},
		tickBoxes: () => editable.locator('input[type=checkbox]').count(),
		headingsInView: () =>
			page.evaluate(() => {
				const area = document.querySelector('.cm-scroller')!.getBoundingClientRect();
				return Array.from(document.querySelectorAll('.cm-heading'))
					.filter((one) => one.getBoundingClientRect().bottom > area.top && one.getBoundingClientRect().top < area.bottom)
					.map((one) => one.textContent!);
			}),
		pressOnButton: (name, key) => page.getByRole('button', { name }).first().press(key),
		async focusOutside(name) {
			await page.getByRole('button', { name }).first().focus();
			// Playwright's page always has the focus.
			await page.evaluate(() => { document.hasFocus = () => false; });
		},
		focusComesBack: () =>
			page.evaluate(() => {
				document.hasFocus = () => true;
				window.dispatchEvent(new Event('focus'));
			}),
		textHasFocus: () => editable.evaluate((element) => document.activeElement === element),
		async receiveShown(shown) {
			await page.evaluate((value) => window.postMessage({ type: 'shown', shown: value }, '*'), shown);
			await failOnPageError();
		},
		async receiveToolbar(shown) {
			await page.evaluate((value) => window.postMessage({ type: 'toolbar', shown: value }, '*'), shown);
			await failOnPageError();
		},
		async receiveTextSize(px) {
			await page.evaluate((value) => window.postMessage({ type: 'textSize', px: value }, '*'), px);
			await failOnPageError();
		},
		async wheelWithKey(delta, times, key) {
			await page.locator('.cm-scroller').hover();
			await page.keyboard.down(key);
			for (let turn = 0; turn < times; turn++) await page.mouse.wheel(0, delta);
			await page.keyboard.up(key);
			await failOnPageError();
		},
		textHeight: () => page.locator('.cm-content').evaluate((element) => parseFloat(getComputedStyle(element).fontSize)),
		tickBoxWidth: () => page.locator('.cm-item-sign input').evaluate((element) => element.getBoundingClientRect().width),
		async topLine() {
			return page.locator('.cm-scroller').evaluate(async (scroller) => {
				// CodeMirror measures and scrolls in the next frames.
				await new Promise((resolve) => setTimeout(resolve, 300));
				const top = scroller.getBoundingClientRect().top;
				const line = Array.from(scroller.querySelectorAll('.cm-line')).find((element) => element.getBoundingClientRect().bottom > top + 1);
				return line?.textContent ?? '';
			});
		},
		async topParagraph() {
			return page.locator('.cm-scroller').evaluate(async (scroller) => {
				// CodeMirror measures and scrolls in the next frames.
				await new Promise((resolve) => setTimeout(resolve, 300));
				const top = scroller.getBoundingClientRect().top;
				const line = Array.from(scroller.querySelectorAll('.cm-line')).find(
					(element) => element.getBoundingClientRect().bottom > top + 1 && /^Paragraph \d+/.test(element.textContent ?? ''),
				);
				return Number(/\d+/.exec(line?.textContent ?? '')?.[0]);
			});
		},
		styleRules: () =>
			page.evaluate(() =>
				[...Array.from(document.styleSheets), ...document.adoptedStyleSheets].reduce((sum, sheet) => sum + sheet.cssRules.length, 0),
			),
		async receiveKeywordStyle(style) {
			await page.evaluate((value) => window.postMessage({ type: 'keywordStyle', style: value }, '*'), style);
			await failOnPageError();
		},
		async wheelTo(text) {
			const wanted = editable.getByText(text, { exact: true });
			// The editor draws more than the window shows.
			const inWindow = async () =>
				(await wanted.count()) > 0 &&
				wanted.evaluate((element) => element.getBoundingClientRect().bottom < window.innerHeight - 50);
			for (let i = 0; i < 60 && !(await inWindow()); i++) {
				await page.mouse.wheel(0, 300);
				await page.waitForTimeout(30);
			}
			await page.waitForTimeout(100);
		},
		async mouseDown(button = 'left', clicks = 1) {
			await page.mouse.down({ button, clickCount: clicks });
			await failOnPageError();
		},
		async mouseUp(button = 'left', clicks = 1) {
			await page.mouse.up({ button, clickCount: clicks });
			// The editor scrolls in the next frames, and reports its new focus a moment later.
			await page.waitForTimeout(100);
			await failOnPageError();
		},
		holdKey: (key) => page.keyboard.down(key),
		releaseKey: (key) => page.keyboard.up(key),
		async tap(marked) {
			const { x, y } = await placeOf(marked);
			const session = await page.context().newCDPSession(page);
			await session.send('Input.emulateTouchFromMouseEvent', { type: 'mousePressed', x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 });
			await session.send('Input.emulateTouchFromMouseEvent', { type: 'mouseReleased', x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 });
			await page.waitForTimeout(400);
			await failOnPageError();
		},
		selectedMarkdown: () =>
			page.evaluate(() => {
				const content = document.querySelector('.cm-content') as unknown as {
					cmTile: { root: { view: { state: { selection: { main: { from: number; to: number } }; sliceDoc(from: number, to: number): string } } } };
				};
				const { state } = content.cmTile.root.view;
				return state.sliceDoc(state.selection.main.from, state.selection.main.to);
			}),
		colouredInTables: () =>
			page.evaluate(() => {
				const { highlights } = CSS as unknown as { highlights: Map<string, Set<Range>> };
				return [...(highlights.get('table-selection') ?? [])].map((range) => range.toString());
			}),
		async scrollToRow(firstCell) {
			for (let i = 0; i < 20 && !(await editable.locator('table').count()); i++) {
				await page.mouse.move(300, 300);
				await page.mouse.wheel(0, 300);
				await page.waitForTimeout(50);
			}
			await editable
				.locator('td')
				.getByText(firstCell, { exact: true })
				.evaluate((cell) => cell.scrollIntoView({ block: 'center' }));
			await page.waitForTimeout(100);
		},
		distanceFromMouse: async (text) => Math.abs((await placeOf(`^${text}`)).y - mouse.y),
		async mouseBehindFirstLine() {
			const line = (await editable.locator('.cm-line').first().boundingBox())!;
			mouse = { x: line.x + line.width - 2, y: (await placeOf('^word')).y };
			await page.mouse.move(mouse.x, mouse.y);
		},
		cursorFromMouse: () =>
			editable.evaluate((element, mouseY) => {
				const { view } = (element as unknown as { cmTile: { root: { view: {
					state: { selection: { main: { head: number; assoc: number } } };
					coordsAtPos(pos: number, side: number): { top: number; bottom: number };
				} } } }).cmTile.root;
				const { head, assoc } = view.state.selection.main;
				const box = view.coordsAtPos(head, assoc || 1);
				return Math.abs((box.top + box.bottom) / 2 - mouseY);
			}, mouse.y),
		async takeFocusAndGiveBack() {
			await opened.takeFocus();
			await opened.giveFocus();
		},
		takeFocus: () => page.evaluate(() => (document.activeElement as HTMLElement).blur()),
		async giveFocus() {
			await page.evaluate(() => window.dispatchEvent(new Event('focus')));
		},
		focusButton: (name) => page.getByRole('button', { name }).first().focus(),
		focusedName: () =>
			page.evaluate(() => {
				const { activeElement } = document;
				if (!activeElement || activeElement === document.body) return undefined;
				return activeElement.getAttribute('aria-label') ?? activeElement.textContent ?? '';
			}),
		async pointer() {
			const cursor = await page.evaluate(({ x, y }) => getComputedStyle(document.elementFromPoint(x, y)!).cursor, mouse);
			if (cursor === 'pointer') return 'hand';
			// The browser chooses the pointer for text by itself.
			if (cursor === 'auto' || cursor === 'text') return 'text';
			throw new Error(`Unknown pointer: ${cursor}`);
		},
		async moveWithUnseenKey(key) {
			mouse = { x: mouse.x + 1, y: mouse.y };
			const session = await page.context().newCDPSession(page);
			await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...mouse, modifiers: key === 'Control' ? 2 : 4 });
			await failOnPageError();
		},
		async windowLosesFocus() {
			await page.evaluate(() => window.dispatchEvent(new Event('blur')));
		},
		async loseFocus() {
			await editable.evaluate((element) => (element as HTMLElement).blur());
			// The editor reports it a moment later, and draws its tables then.
			await page.waitForTimeout(100);
		},
		async clickLine(text) {
			const line = editable.locator('.cm-line').filter({ hasText: text }).last();
			const box = (await line.boundingBox())!;
			await line.click({ position: { x: box.width - 2, y: box.height / 2 } });
			await failOnPageError();
		},
		async setThemeColour(variable, colour) {
			await page.evaluate(
				({ name, value }) => document.documentElement.style.setProperty(name, value),
				{ name: variable, value: colour },
			);
		},
		async setTheme(theme) {
			await page.evaluate((name) => {
				document.body.classList.remove('vscode-light', 'vscode-dark', 'vscode-high-contrast', 'vscode-high-contrast-light');
				document.body.classList.add(`vscode-${name.replaceAll(' ', '-')}`);
				if (name === 'high contrast light') document.body.classList.add('vscode-high-contrast');
			}, theme);
		},
		colourOf(part) {
			const selected = { 'selected text': ['.cm-line', '::selection'], 'selected text of a table': ['.cm-table td', '::highlight(table-selection)'] };
			if (part === 'text of a table, by the browser') {
				return page.locator('.cm-table td').first().evaluate((found) => getComputedStyle(found, '::selection').backgroundColor);
			}
			if (part === 'selected text' || part === 'selected text of a table') {
				const [element, pseudo] = selected[part] as [string, string];
				return page.locator(element).first().evaluate((found, name) => getComputedStyle(found, name).backgroundColor, pseudo);
			}
			const selector = part === 'toolbar button' ? '[role="toolbar"] button' : '.cm-content';
			return page.locator(selector).first().evaluate(
				(element, name) => getComputedStyle(element)[name],
				part === 'cursor' ? ('caretColor' as const) : ('color' as const),
			);
		},
		async breakPart(part, message) {
			broken = true;
			await page.evaluate(
				({ broken: name, text }) => {
					const fail = () => {
						throw new Error(text);
					};
					/** Fails the regular expression with this source, which only that part uses. */
					const failPattern = (method: 'exec' | 'test', source: string) => {
						const original = RegExp.prototype[method] as (this: RegExp, input: string) => never;
						RegExp.prototype[method] = function (this: RegExp, input: string) {
							return this.source === source ? fail() : original.call(this, input);
						};
					};
					if (name === 'drawing a table element') {
						const create = document.createElement.bind(document);
						document.createElement = ((tag: string) => (tag === 'table' ? fail() : create(tag))) as typeof document.createElement;
					} else if (name === 'drawing the table rows') document.createDocumentFragment = fail;
					else if (name === 'drawing a list item') failPattern('exec', String.raw`[ \t]*$`);
					else if (name === 'reading the code of a block') {
						// The patterns of a grammar get each line with its line end.
						const { exec } = RegExp.prototype;
						RegExp.prototype.exec = function (input) {
							return input.startsWith('{ "a": ') && input.endsWith('\n') ? fail() : exec.call(this, input);
						};
					} else if (name === 'loading a grammar') {
						const create = document.createElement.bind(document);
						document.createElement = ((tag: string) => (tag === 'script' ? fail() : create(tag))) as typeof document.createElement;
					} else if (name === 'drawing the whole text') failPattern('test', String.raw`^(---|\.\.\.)\s*$`);
					else (window as unknown as { vscode: { postMessage: () => void } }).vscode.postMessage = fail;
				},
				{ broken: part, text: message },
			);
		},
		async breakTables() {
			broken = true;
			await page.evaluate(() => {
				const create = document.createElement.bind(document);
				document.createElement = ((tag: string) => {
					if (tag === 'table') throw new Error('no tables');
					return create(tag);
				}) as typeof document.createElement;
			});
		},
		isButtonDisabled: (name) => page.getByRole('button', { name, exact: true }).isDisabled(),
		async clickButton(name, evenIfDisabled = false) {
			const button = (wanted: string) => page.getByRole('button', { name: wanted, exact: true });
			if (/^(Paragraph|Heading \d)$/.test(name)) {
				await button('Heading').click();
				await page.getByRole('menuitem', { name, exact: true }).click();
			} else {
				await button(name).click({ force: evenIfDisabled });
			}
			await failOnPageError();
		},
		async dragSelection(from, to) {
			await opened.mouseTo(from);
			await opened.mouseDown();
			for (let step = 0; step < 4; step++) await opened.mouseBy(2, 0);
			await opened.mouseTo(to);
			await opened.mouseUp();
		},
		async compose(text) {
			const session = await page.context().newCDPSession(page);
			await session.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
			await session.detach();
			await failOnPageError();
		},
		linesWithBars: () =>
			page.locator('.cm-line').evaluateAll((all) =>
				all.map((line) => ({
					text: line.textContent!.trim(),
					bar: parseFloat(getComputedStyle(line).borderLeftWidth) > 0,
				}))
			),
		widthOfLetter: (letter) =>
			editable.evaluate((content, wanted) => {
				const texts = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
				while (texts.nextNode()) {
					const at = texts.currentNode.textContent!.indexOf(wanted);
					if (at < 0) continue;
					const range = document.createRange();
					range.setStart(texts.currentNode, at);
					range.setEnd(texts.currentNode, at + 1);
					return range.getBoundingClientRect().width;
				}
				throw new Error(`"${wanted}" does not show`);
			}, letter),
		async typeWhereTheFocusIs(keys) {
			await page.keyboard.type(keys);
			await failOnPageError();
		},
		async clickFirstCheckbox() {
			await editable.locator('input[type=checkbox]').first().click();
			await failOnPageError();
		},
		outsideRequests: () => [...outside],
		postedMessages: () => page.evaluate(() => (window as unknown as PageWindow).posted),
		shownImages: () =>
			editable
				.locator('img')
				.evaluateAll((images) => images.filter((image) => (image as HTMLImageElement).naturalWidth > 0).length),
		async clickDiagram() {
			await editable.locator('.cm-diagram img').first().click();
			await failOnPageError();
		},
		async clickBelowSource(button) {
			await editable.locator('.cm-diagram-note').getByRole('button', { name: button, exact: true }).click();
			await failOnPageError();
		},
		async codeButtons() {
			await failOnPageError();
			return editable.locator('.cm-code-buttons').evaluateAll((all) =>
				all
					.filter((one) => one.checkVisibility())
					.map((one) => {
						const shown = Array.from(one.children).filter((part) => part.checkVisibility());
						const textsOf = (isButton: boolean) =>
							shown.filter((part) => (part.tagName === 'BUTTON') === isButton).map((part) => part.textContent!);
						return { buttons: textsOf(true), message: textsOf(false).join(' ') };
					}),
			);
		},
		async clickCodeButton(name, block = 1, clicks = 1) {
			await editable.locator('.cm-code-buttons').getByRole('button', { name, exact: true }).nth(block - 1).click({ clickCount: clicks });
			await failOnPageError();
		},
		async clickCodeButtonLate(name, ms) {
			await editable.locator('.cm-code-buttons').getByRole('button', { name, exact: true }).evaluate((button, age) => {
				const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
				Object.defineProperty(click, 'timeStamp', { value: performance.now() - age });
				button.dispatchEvent(click);
			}, ms);
			await failOnPageError();
		},
		async mouseToCodeButton(name) {
			const button = editable.locator('.cm-code-buttons').getByRole('button', { name, exact: true }).first();
			const box = (await button.boundingBox())!;
			mouse = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			await page.mouse.move(mouse.x, mouse.y);
		},
		async receiveRunPlace(shells, folder) {
			await page.evaluate((message) => window.postMessage(message, '*'), { type: 'runPlace', shells, folder });
			await failOnPageError();
		},
		async codeParts() {
			await failOnPageError();
			return editable.locator('span[class^="cm-code-"]:not(.cm-code-buttons)').evaluateAll((parts) =>
				parts.map((part) => {
					const { color, backgroundColor, fontWeight } = getComputedStyle(part);
					const role = part.className.replace('cm-code-', '');
					return { text: part.textContent!, role, colour: color, background: backgroundColor, isBold: Number(fontWeight) > 400 };
				}),
			);
		},
		async waitForCode() {
			let last = '';
			for (let same = 0; same < 5; same++) {
				// Time for a script that has just arrived, and then for the timers of the page.
				await page.waitForTimeout(20);
				if (connectHost) await page.clock.fastForward(20);
				const now = JSON.stringify([await opened.codeParts(), await opened.askedGrammars()]);
				if (now !== last) same = -1;
				last = now;
			}
		},
		askedGrammars: () =>
			page
				.locator('script[src*="/dist/code/"]')
				.evaluateAll((scripts) => scripts.map((script) => /([^/]+)\.js$/.exec((script as HTMLScriptElement).src)![1]!)),
		refuseGrammar(name) {
			broken = true;
			refusedGrammars.add(name);
		},
		holdGrammars() {
			let release!: () => void;
			grammarsMayCome = new Promise((resolve) => (release = resolve));
			return release;
		},
		async diagramNotes() {
			await failOnPageError();
			return editable.locator('.cm-diagram-note').evaluateAll((notes) => {
				const lines = Array.from(document.querySelectorAll('.cm-line')).filter((line) => line.textContent);
				return notes.map((note) => ({
					message: note.querySelector('.cm-diagram-message')!.textContent!,
					buttons: Array.from(note.querySelectorAll('button'))
						.filter((button) => button.checkVisibility())
						.map((button) => button.textContent!),
					below:
						lines.findLast((line) => line.getBoundingClientRect().bottom <= note.getBoundingClientRect().top + 1)?.textContent ?? '',
				}));
			});
		},
		async diagrams() {
			await failOnPageError();
			return editable.locator('.cm-diagram img').evaluateAll((images) =>
				(images as HTMLImageElement[])
					.filter((image) => image.complete && image.naturalWidth > 0)
					.map((image) => {
						const svg = decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1));
						const drawn = new DOMParser().parseFromString(svg, 'image/svg+xml');
						const { width, height } = image.getBoundingClientRect();
						const colour = drawn.querySelector('line')?.getAttribute('stroke');
						return {
							svg,
							text: Array.from(drawn.querySelectorAll('text')).map(({ textContent }) => textContent).join(' '),
							width,
							height,
							room: image.parentElement!.clientWidth,
							shape: image.naturalWidth / image.naturalHeight,
							colours: Array.from(drawn.querySelectorAll('text')).map((element) => {
								const painted = element.style.fill || element.getAttribute('fill') || '#000000';
								const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(painted);
								return {
									text: element.textContent!,
									colour: rgb
										? `#${rgb.slice(1).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`
										: painted.toLowerCase(),
								};
							}),
							lines: colour ? (parseInt(colour.slice(1, 3), 16) > 127 ? 'light' : 'dark') : undefined,
						};
					}),
			);
		},
		async reportChangedImageFiles() {
			await page.evaluate(() => window.postMessage({ type: 'imagesChanged' }, '*'));
			await page.waitForTimeout(3 * PICTURE_DELAY_MS);
			await failOnPageError();
		},
		toolbarIsInView: () => page.locator('.graspmark-toolbar').isVisible(),
		toolbarButtons: () =>
			page.locator('.graspmark-toolbar').evaluate((bar) => {
				const buttons = Array.from(bar.children).filter(
					(child) => child.tagName === 'BUTTON' && child.checkVisibility({ visibilityProperty: true }),
				);
				const { paddingRight } = getComputedStyle(bar);
				return {
					names: buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent!),
					fromRight: bar.getBoundingClientRect().right - parseFloat(paddingRight) - buttons.at(-1)!.getBoundingClientRect().right,
				};
			}),
		headingMenuRoom: () =>
			page.getByRole('menuitem').evaluateAll((entries) =>
				entries.map((entry) => {
					const { paddingLeft, paddingRight } = getComputedStyle(entry);
					return { left: parseFloat(paddingLeft), right: parseFloat(paddingRight) };
				}),
			),
		toolbarPlaces: () =>
			page.locator('.graspmark-toolbar > button').evaluateAll((buttons) =>
				buttons
					.filter((button) => button.checkVisibility({ visibilityProperty: true }))
					.map((button) => {
						const { left, top } = button.getBoundingClientRect();
						return { name: button.getAttribute('aria-label') ?? button.textContent!, left, top };
					}),
			),
		async jumpButtons() {
			await failOnPageError();
			return page.evaluate(() => {
				const buttons = Array.from(document.querySelectorAll<HTMLElement>('.graspmark-jump'));
				const shown = buttons.filter((one) => one.checkVisibility());
				return {
					shown: shown.map((one) => one.title),
					asking: shown.filter((one) => one.classList.contains('graspmark-marked')).map((one) => one.title),
					flashing: shown.filter((one) => one.getAnimations().some((a) => a.playState === 'running')).map((one) => one.title),
					marked: document.querySelector('.cm-arrived')?.textContent ?? undefined,
				};
			});
		},
		async sees(line) {
			return page.evaluate((wanted) => {
				const area = document.querySelector('.cm-scroller')!.getBoundingClientRect();
				return Array.from(document.querySelectorAll('.cm-line')).some((one) => {
					const box = one.getBoundingClientRect();
					return one.textContent === wanted && box.bottom > area.top && box.top < area.bottom;
				});
			}, line);
		},
		async floatingButtons() {
			await failOnPageError();
			return page.evaluate(() => {
				const scroller = document.querySelector('.cm-scroller')!;
				const area = scroller.getBoundingClientRect();
				const bar = document.querySelector('.graspmark-send')?.closest('.cm-panels');
				return Array.from(document.querySelectorAll('.graspmark-corner button'))
					.map((button) => ({ button, box: button.getBoundingClientRect() }))
					.filter(({ button, box }) => button.contains(document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2)))
					.map(({ button, box }) => ({
						name: button.getAttribute('aria-label') ?? button.textContent!,
						width: box.width,
						fromRight: area.left + scroller.clientWidth - box.right,
						fromBottom: area.top + scroller.clientHeight - box.bottom,
						aboveBar: bar ? bar.getBoundingClientRect().top - box.bottom : undefined,
						top: box.top,
					}));
			});
		},
		wasEverInPage: (className) =>
			page.evaluate((name) => (window as unknown as PageWindow).everInPage.has(name), className),
		saidByBar: () => page.evaluate(() => (window as unknown as PageWindow).saidByBar),
		async announced() {
			const elements = await page.locator('[role=status]').count();
			if (elements !== 1) throw new Error(`The page has ${elements} elements with the role "status".`);
			return page.evaluate(() => (window as unknown as PageWindow).announced);
		},
		async cursorToLowestLine() {
			await page.evaluate(() => {
				const content = document.querySelector('.cm-content') as unknown as {
					cmTile: { root: { view: { dispatch(spec: unknown): void; posAtDOM(node: Node): number } } };
				};
				const { view } = content.cmTile.root;
				const { bottom } = document.querySelector('.cm-scroller')!.getBoundingClientRect();
				const line = Array.from(document.querySelectorAll('.cm-line')).findLast((one) => one.getBoundingClientRect().bottom <= bottom)!;
				view.dispatch({ selection: { anchor: view.posAtDOM(line) } });
			});
			await failOnPageError();
		},
		placeInView: (what) =>
			page.evaluate((wanted) => {
				const content = document.querySelector('.cm-content') as unknown as {
					cmTile: { root: { view: {
						state: { selection: { main: { head: number } } };
						coordsAtPos(pos: number): { top: number; bottom: number } | null;
					} } };
				};
				const { view } = content.cmTile.root;
				const place =
					wanted === 'cursor'
						? view.coordsAtPos(view.state.selection.main.head)
						: document.querySelector('.cm-content input[type=checkbox]')?.getBoundingClientRect();
				if (!place) throw new Error(`The ${wanted} is not drawn.`);
				const area = document.querySelector('.cm-scroller')!.getBoundingClientRect();
				const show = document.querySelector('.graspmark-corner button[aria-label="Show toolbar"]');
				// Before the bar comes the lowest line may be under the floating button.
				const covered = show && document.querySelector('.graspmark-send') ? show.getBoundingClientRect().top : area.bottom;
				return { top: place.top, bottom: place.bottom, areaTop: area.top, areaBottom: covered };
			}, what),
		async scrollTo(part) {
			const scrolled = await page.locator('.cm-scroller').evaluate(async (element, wanted) => {
				// Twice, because lines get their real height only when they are drawn.
				for (let i = 0; wanted !== undefined && i < 2; i++) {
					element.scrollTop = wanted * (element.scrollHeight - element.clientHeight);
					await new Promise((resolve) => setTimeout(resolve, 100));
				}
				return element.scrollTop;
			}, part);
			await failOnPageError();
			return scrolled;
		},
		watchFromNow: () =>
			page.evaluate(() => {
				const w = window as unknown as PageWindow;
				w.everInPage.clear();
				w.saidByBar.length = 0;
			}),
		// Playwright starts the browser without scroll bars. A border takes the same room.
		showScrollBar: (width) =>
			page.locator('.cm-scroller').evaluate((element, pixels) => {
				(element as HTMLElement).style.borderRight = `${pixels}px solid transparent`;
			}, width),
		bottomOfLastLine: () => editable.locator('.cm-line').last().evaluate((line) => line.getBoundingClientRect().bottom),
		async resize(width, height) {
			await page.setViewportSize({ width, height });
			await failOnPageError();
		},
		async setHidden(hidden) {
			await page.evaluate((display) => { document.body.style.display = display; }, hidden ? 'none' : '');
			await failOnPageError();
		},
		blockedImages: () => page.evaluate(() => (window as unknown as PageWindow).blockedImages),
		kept: () =>
			page.evaluate(() => ({ state: (window as unknown as PageWindow).savedState, storage: Object.entries(localStorage) })),
		imageSize: () =>
			editable.locator('.cm-image').first().evaluate((image) => {
				const line = image.closest('.cm-line')!;
				const { paddingLeft, paddingRight } = getComputedStyle(line);
				const { width, height } = image.getBoundingClientRect();
				return {
					width,
					height,
					room: line.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight),
				};
			}),
		async laterLoads() {
			await page.waitForTimeout(4 * PICTURE_DELAY_MS);
			return page.evaluate(async (milliseconds) => {
				// Not the `load` events: an element that was taken out again meanwhile reports none to the page.
				let loads = 0;
				const source = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
				Object.defineProperty(HTMLImageElement.prototype, 'src', {
					...source,
					set(address: string) {
						loads++;
						source.set!.call(this, address);
					},
				});
				await new Promise((resolve) => setTimeout(resolve, milliseconds));
				Object.defineProperty(HTMLImageElement.prototype, 'src', source);
				return loads;
			}, 4 * PICTURE_DELAY_MS);
		},
		webBoxes: () => editable.locator('.cm-image-box .cm-image-server').allTextContents(),
		webBoxActions: () => editable.locator('.cm-image-box .cm-image-action').allTextContents(),
		namedPages: () => [...named],
		async scrollToTop(line) {
			// A picture that comes into view while scrolling is loaded late and moves the line again.
			for (let i = 0; i < 4; i++) {
				await editable.getByText(line, { exact: true }).evaluate((element) => element.scrollIntoView({ block: 'start' }));
				await page.waitForTimeout(2 * PICTURE_DELAY_MS);
			}
			await failOnPageError();
		},
		async scrollToEnd() {
			// The text gets longer while its lines are drawn and measured.
			for (let i = 0; i < 4; i++) {
				await page.locator('.cm-scroller').evaluate((element) => { element.scrollTop = element.scrollHeight; });
				await page.waitForTimeout(2 * PICTURE_DELAY_MS);
			}
			await failOnPageError();
		},
		async changeImageFiles(line) {
			const askedBefore = picturesAsked;
			const furthest = await page.evaluate(
				async ({ text, milliseconds }) => {
					const top = () => {
						const found = Array.from(document.querySelectorAll('.cm-line')).find(({ textContent }) => textContent === text);
						return found ? found.getBoundingClientRect().top : Infinity;
					};
					const [before, start] = [top(), performance.now()];
					let moved = 0;
					window.postMessage({ type: 'imagesChanged' }, '*');
					while (performance.now() - start < milliseconds) {
						await new Promise((resolve) => requestAnimationFrame(resolve));
						moved = Math.max(moved, Math.abs(top() - before));
					}
					return moved;
				},
				{ text: line, milliseconds: 4 * PICTURE_DELAY_MS },
			);
			await failOnPageError();
			return { asked: picturesAsked - askedBefore, furthest };
		},
		async clickFirstWebBox() {
			await editable.locator('.cm-image-box').first().click();
			await failOnPageError();
		},
		async clickImage() {
			await editable.locator('.cm-image').click();
			await failOnPageError();
		},
		log: (line) => page.evaluate((text) => console.log(text), line),
		async logLines() {
			const logged = await page.evaluate(() => (window as unknown as PageWindow).logged);
			// Lines that are new are always at the end.
			lines.push(...logged.slice(linesTaken.page), ...browserLines.slice(linesTaken.browser));
			linesTaken.page = logged.length;
			linesTaken.browser = browserLines.length;
			return [...lines];
		},
		placeFiles(placed, options = {}) {
			files = new Map(Object.entries(placed).map(([path, text]) => [path.startsWith('/') ? path : `${WORKSPACE}/${path}`, text]));
			links = Object.entries(options.links ?? {});
			folders = { own: `${WORKSPACE}/${options.documentFolder ?? 'docs'}`, workspace: options.withoutWorkspace ? undefined : WORKSPACE };
			undelivered = options.undelivered;
		},
		askedPaths: () => [...askedPaths],
		openedPages: () => [...openedPages],
		foreignMessages: () => page.evaluate(() => (window as unknown as PageWindow).foreign),
		replaceEngineFile: (part, code) => void replacedEngine.set(part, code),
		restoreEngineFile: (part) => void replacedEngine.delete(part),
		copied: async () =>
			(await opened.postedMessages()).filter(({ type }) => type === 'copy').map(({ text }) => text!),
		refuseClipboard: () => void (takesCopies = false),
		inPage: (run) => page.evaluate(run),
		async inFrame(run) {
			const frame = await (await page.waitForSelector('iframe', { state: 'attached' })).contentFrame();
			await frame!.waitForLoadState();
			return frame!.evaluate(run);
		},
		close: () => page.close(),
	};
	return opened;
}

/** Runs inside the page, before the editor is loaded. */
function installStandIns({ savedState, toolbar }: { savedState?: unknown; toolbar?: boolean }): void {
	if (window !== window.top) return;
	const w = window as unknown as PageWindow;

	// What is taken out again at once has its own record too.
	w.everInPage = new Set();
	w.saidByBar = [];
	w.announced = [];
	new MutationObserver((records) => {
		for (const { target, addedNodes } of records) {
			for (const node of Array.from(addedNodes)) {
				// A new text in the bar, or the bar itself with its text.
				const text = node instanceof Text && target instanceof Element && target.matches('.graspmark-send span')
					? node.data
					: node instanceof Element && (node.closest('.graspmark-send') ?? node.querySelector('.graspmark-send'))?.querySelector('span')?.textContent;
				if (text) w.saidByBar.push(text);
				if (node instanceof Text && target instanceof Element && target.matches('[role=status]') && node.data) w.announced.push(node.data);
			}
		}
		for (const node of records.flatMap(({ addedNodes, removedNodes }) => [...Array.from(addedNodes), ...Array.from(removedNodes)])) {
			if (!(node instanceof Element)) continue;
			for (const element of [node, ...Array.from(node.querySelectorAll('[class]'))]) {
				element.classList.forEach((name) => w.everInPage.add(name));
			}
		}
	}).observe(document, { childList: true, subtree: true });

	/** What the host does: it writes the setting and tells the page its new value. */
	const tellToolbar = (shown: boolean) => window.postMessage({ type: 'toolbar', shown }, '*');

	w.foreign = 0;
	window.addEventListener('message', ({ source }) => {
		if (source !== window) w.foreign++;
	});

	w.posted = [];
	type Create = (...args: unknown[]) => PageWindow['editor'];
	let create: Create | undefined;
	Object.defineProperty(window, 'createMarkdownEditor', {
		get: () => create,
		set: (original: Create) => {
			create = (...args) => (w.editor = original(...args));
		},
	});
	// Images may be blocked on purpose; without scripts, styles and fonts the editor is broken.
	w.blocked = [];
	w.blockedImages = [];
	window.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => {
		if (/^(script|style|font)-src/.test(effectiveDirective)) {
			w.blocked.push(`${effectiveDirective} ${blockedURI}`);
		}
		if (effectiveDirective === 'img-src') w.blockedImages.push(blockedURI);
	});
	w.savedState = savedState ?? undefined;
	w.acquireVsCodeApi = () => ({
		postMessage: (message: PostedMessage) => {
			w.posted.push(message);
			if (message.type === 'initialized' && toolbar !== undefined) tellToolbar(toolbar);
			if (message.type === 'setToolbar') tellToolbar(message.shown!);
			if (['needEngine', 'readInclude', 'copy'].includes(message.type)) w.toStandIn(message);
			else w.toHost?.(message);
		},
		getState: () => w.savedState,
		setState: (newState: unknown) => {
			w.savedState = newState;
		},
	});

	/** All strings, numbers and keys inside a value; Playwright shows only a preview of objects. */
	const fullValue = (value: unknown): string => {
		const seen = new Set<unknown>();
		const parts: string[] = [];
		const pending: unknown[] = [value];
		while (pending.length > 0) {
			const next = pending.pop();
			if (typeof next === 'function' || next === w) continue;
			if (typeof next !== 'object' || next === null) {
				parts.push(String(next));
				continue;
			}
			if (seen.has(next)) continue;
			seen.add(next);
			if (next instanceof Node) {
				parts.push(next instanceof Element ? next.outerHTML : (next.textContent ?? ''));
				continue;
			}
			if (next instanceof Error) parts.push(next.message);
			if (next instanceof Map) pending.push(...[...next].flat());
			else if (next instanceof Set) pending.push(...next);
			for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(next))) {
				parts.push(key);
				if ('value' in descriptor) pending.push(descriptor.value);
			}
		}
		return parts.join(' ');
	};

	// Recorded when the call happens, because the logged objects change later.
	w.logged = [];
	for (const name of ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const) {
		console[name] = (...args: unknown[]) => {
			w.logged.push(args.map(fullValue).join('\t'));
		};
	}
}
