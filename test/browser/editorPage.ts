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
	/** Types with the real keyboard, at the end of the last block when the editor has no focus yet. */
	type(keys: string): Promise<void>;
	/** Presses one key or key combination, with the cursor placed as for `type`. */
	press(key: string): Promise<void>;
	/** Puts the cursor behind the given number of characters. */
	placeCursor(characters: number): Promise<void>;
	/** Selects the given number of characters from the start. */
	selectText(characters: number): Promise<void>;
	/** Puts the cursor behind the last character. */
	placeCursorAtEnd(): Promise<void>;
	/** Scrolls with the mouse wheel. */
	scrollToEnd(): Promise<void>;
	/** Where CKEditor's logo is; waits until it is shown. Pixels from the top of the page. */
	logoAndLastLine(): Promise<{ logoTop: number; logoBottom: number; lastLineBottom: number; pageHeight: number }>;
	postedMessages(): Promise<PostedMessage[]>;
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
	editor: {
		getData(): string;
		model: {
			document: {
				getRoot(): { childCount: number };
				selection: {
					getFirstRange(): { start: { offset: number }; end: { offset: number } };
					getFirstPosition(): { path: number[] };
				};
			};
		};
	};
	acquireVsCodeApi(): unknown;
	posted: PostedMessage[];
	logged: string[];
	blocked: string[];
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
	await page.goto(`${PAGE_ORIGIN}/`);
	await failOnPageError();
	if (!(await page.evaluate(() => (window as unknown as PageWindow).posted.length > 0))) {
		throw new Error('The editor page did not report that it is ready.');
	}

	const editable = page.locator('.ck-editor__editable:not(.ck-editor__nested-editable)');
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
			return page.evaluate(() => (window as unknown as PageWindow).editor.getData());
		},
		async type(keys) {
			if (!(await editable.evaluate((element) => element.contains(document.activeElement)))) {
				// A click between the blocks would select a table instead of placing the cursor.
				await editable.locator('p, h1, h2, h3, li, td, th, pre').last().click();
				await page.keyboard.press('End');
			}
			await page.keyboard.type(keys);
			await failOnPageError();
		},
		async press(key) {
			await opened.type('');
			await page.keyboard.press(key);
			await failOnPageError();
		},
		async placeCursor(characters) {
			await editable.click();
			await page.keyboard.press('Control+Home');
			for (let i = 0; i < characters; i++) await page.keyboard.press('ArrowRight');
		},
		async selectText(characters) {
			await opened.placeCursor(0);
			for (let i = 0; i < characters; i++) await page.keyboard.press('Shift+ArrowRight');
			// The browser reports a new selection a moment later; a key pressed before that meets the old one.
			await page.waitForFunction((wanted) => {
				const { start, end } = (window as unknown as PageWindow).editor.model.document.selection.getFirstRange();
				return end.offset - start.offset === wanted;
			}, characters);
			await failOnPageError();
		},
		async placeCursorAtEnd() {
			await opened.press('Control+End');
			// As in `selectText`: the editor learns of the new place a moment later.
			await page.waitForFunction(() => {
				const { document } = (window as unknown as PageWindow).editor.model;
				return document.selection.getFirstPosition().path[0] === document.getRoot().childCount - 1;
			});
		},
		async scrollToEnd() {
			await editable.hover();
			await page.mouse.wheel(0, 1_000_000);
			await page.waitForFunction(() => {
				const area = document.querySelector('.ck-editor__editable')!;
				return area.scrollTop + area.clientHeight >= area.scrollHeight - 1;
			});
		},
		async logoAndLastLine() {
			const logo = page.locator('.ck-powered-by-balloon');
			await logo.waitFor({ state: 'visible', timeout: 5000 });
			// CKEditor moves the logo a moment after the text.
			await page.waitForTimeout(300);
			const box = (await logo.boundingBox())!;
			const last = (await editable.locator(':scope > *').last().boundingBox())!;
			return {
				logoTop: box.y,
				logoBottom: box.y + box.height,
				lastLineBottom: last.y + last.height,
				pageHeight: page.viewportSize()!.height,
			};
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
