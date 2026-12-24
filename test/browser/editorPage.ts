/**
 * Loads the page that the extension builds (`src/pageHtml.ts`) into Chromium, with its own policy
 * and a stand-in for the VS Code side.
 */
import { existsSync } from 'node:fs';
import { isAbsolute, normalize, relative } from 'node:path';
import { type Browser, chromium } from 'playwright';
import { PAGE_ORIGIN } from '../probe/observations.ts';
import { ROOT } from '../support/paths.ts';

export interface PostedMessage {
	type: string;
	text?: string;
	edit?: number;
}

export interface EditorPage {
	/**
	 * Sends the host's `documentChanged` message. The host sends no byte order mark, line ends as `\n`.
	 * `edit` is the number of the view's last edit that is written; by default all of them are.
	 */
	receive(text: string, edit?: number): Promise<void>;
	editorText(): Promise<string>;
	/** Types with the real keyboard, at the end of the last line with text when the editor has no focus yet. */
	type(keys: string): Promise<void>;
	/** Inserts the text at the cursor as it is, as pasting does. */
	insert(text: string): Promise<void>;
	/** Presses one key or key combination, with the cursor placed as for `type`. */
	press(key: string): Promise<void>;
	/** Puts the cursor behind the given number of characters. */
	placeCursor(characters: number): Promise<void>;
	/** Selects the given number of characters from the start. */
	selectText(characters: number): Promise<void>;
	/** Puts the cursor at the end of the last line with text. */
	placeCursorAtEnd(): Promise<void>;
	/** What the view shows, which is not the text of the file once something is drawn over it. */
	shownText(): Promise<string>;
	/** How many parts of the text are drawn as links. */
	shownLinks(): Promise<number>;
	selectedText(): Promise<string>;
	/** Presses the mouse button on the word, moves by one pixel and releases it. */
	clickWithOnePixelMove(word: string): Promise<void>;
	/** Drags the selected text with the mouse to the right end of the line that holds `word`. */
	drag(selected: string, word: string): Promise<void>;
	clickFirstCheckbox(): Promise<void>;
	/** Clicks the button of the toolbar with this name; an entry of the heading menu opens the menu first. */
	clickButton(name: string): Promise<void>;
	/** Types without giving the text the focus. */
	typeWhereTheFocusIs(keys: string): Promise<void>;
	/** The texts of the cells of all drawn tables. */
	tableCells(): Promise<string[]>;
	selectAll(): Promise<void>;
	headerAlignments(): Promise<string[]>;
	clickCell(text: string): Promise<void>;
	/** Clicks behind the text of the line. */
	clickLine(text: string): Promise<void>;
	/** From now on drawing a table throws. */
	breakTables(): Promise<void>;
	postedMessages(): Promise<PostedMessage[]>;
	/** The keys pressed with Ctrl that the page neither stopped nor took, so VS Code gets them. */
	keysLeftToVsCode(): Promise<string[]>;
	/** The addresses outside the page that it asked for. None of them is ever loaded. */
	outsideRequests(): string[];
	/** How many images of the document are loaded and shown. */
	shownImages(): Promise<number>;
	/** Logs a line of its own, as the page's scripts do. */
	log(line: string): Promise<void>;
	/** Every `console` call of the page, with the full values of all arguments, separated by tabs. */
	logLines(): Promise<string[]>;
	close(): Promise<void>;
}

/** What the page's scripts and this file share on `window`. */
interface PageWindow extends Window {
	/** The editor of the page, caught when the page's script created it. */
	editor: { text(): string };
	acquireVsCodeApi(): unknown;
	posted: PostedMessage[];
	logged: string[];
	blocked: string[];
	left: string[];
}

let browser: Promise<Browser> | undefined;

/** To be called once after the last page. */
export async function closeBrowser(): Promise<void> {
	await (await browser)?.close();
	browser = undefined;
}

const isInside = (folder: string, file: string) => {
	const path = relative(folder, file);
	return !path.startsWith('..') && !isAbsolute(path);
};

/** `html` is the page from the source (`builtPageHtml`) or from the probe (`pageHtml` of the observations). */
export async function openEditorPage(html: string, savedState?: unknown): Promise<EditorPage> {
	const page = await (await (browser ??= chromium.launch())).newPage();
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	const failOnPageError = async () => {
		const blocked = await page.evaluate(() => (window as unknown as PageWindow).blocked);
		if (blocked.length > 0) {
			throw new Error(`The policy of the page blocks its own parts: ${blocked.join('; ')}`);
		}
		if (errors.length > 0) {
			throw new Error(`The editor page failed: ${errors.join('; ')}`);
		}
	};

	const outside: string[] = [];
	await page.route('**/*', (route) => {
		const url = new URL(route.request().url());
		if (url.origin !== PAGE_ORIGIN) {
			outside.push(url.href);
			return route.abort();
		}
		if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
		const file = normalize(decodeURIComponent(url.pathname).slice(1));
		return isInside(ROOT, file) && existsSync(file)
			? route.fulfill({ path: file })
			: route.fulfill({ status: 404 });
	});
	await page.addInitScript(installStandIns, savedState);
	await page.addInitScript(() => {
		const left: string[] = [];
		(window as unknown as PageWindow).left = left;
		window.addEventListener('keydown', (event) => {
			if (event.ctrlKey && !event.defaultPrevented) left.push(`Control+${event.key}`);
		});
	});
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
	const focused = () => editable.evaluate((element) => element.contains(document.activeElement));
	const opened: EditorPage = {
		async receive(text, edit) {
			await page.evaluate(async ({ received, number }) => {
				const handled = new Promise((resolve) =>
					window.addEventListener('message', resolve, { once: true }),
				);
				const { posted } = window as unknown as PageWindow;
				window.postMessage(
					{
						type: 'documentChanged',
						text: received,
						edit: number ?? posted.findLast((message) => message.edit !== undefined)?.edit ?? 0,
					},
					'*',
				);
				await handled;
			}, { received: text, number: edit });
			await failOnPageError();
		},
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
		keysLeftToVsCode: () => page.evaluate(() => (window as unknown as PageWindow).left),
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
			for (let i = 0; i < characters; i++) await page.keyboard.press('Shift+ArrowRight');
			await failOnPageError();
		},
		async placeCursorAtEnd() {
			await editable.focus();
			await toEndOfText();
			await failOnPageError();
		},
		shownText: async () => (await editable.locator('.cm-line').allTextContents()).join('\n'),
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
		async selectAll() {
			await opened.press('Control+a');
		},
		tableCells: () => editable.locator('th, td').allTextContents(),
		headerAlignments: () =>
			editable.locator('th').evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).textAlign)),
		async clickCell(text) {
			await editable.locator('th, td').getByText(text, { exact: true }).click();
			await failOnPageError();
		},
		async clickLine(text) {
			const line = editable.locator('.cm-line').filter({ hasText: text }).last();
			const box = (await line.boundingBox())!;
			await line.click({ position: { x: box.width - 2, y: box.height / 2 } });
			await failOnPageError();
		},
		async breakTables() {
			await page.evaluate(() => {
				const create = document.createElement.bind(document);
				document.createElement = ((tag: string) => {
					if (tag === 'table') throw new Error('no tables');
					return create(tag);
				}) as typeof document.createElement;
			});
		},
		async clickButton(name) {
			const button = (wanted: string) => page.getByRole('button', { name: wanted, exact: true });
			if (/^(Paragraph|Heading \d)$/.test(name)) {
				await button('Heading').click();
				await page.getByRole('menuitem', { name, exact: true }).click();
			} else {
				await button(name).click();
			}
			await failOnPageError();
		},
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
		log: (line) => page.evaluate((text) => console.log(text), line),
		logLines: () => page.evaluate(() => (window as unknown as PageWindow).logged),
		close: () => page.close(),
	};
	return opened;
}

/** Runs inside the page, before the editor is loaded. */
function installStandIns(savedState: unknown): void {
	const w = window as unknown as PageWindow;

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
	window.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => {
		if (/^(script|style|font)-src/.test(effectiveDirective)) {
			w.blocked.push(`${effectiveDirective} ${blockedURI}`);
		}
	});
	let state: unknown = savedState ?? undefined;
	w.acquireVsCodeApi = () => ({
		postMessage: (message: PostedMessage) => {
			w.posted.push(message);
		},
		getState: () => state,
		setState: (newState: unknown) => {
			state = newState;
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
