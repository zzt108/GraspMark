/**
 * Loads the original editor into Chromium, in the order of the page that the extension builds
 * (`getHtmlForWebview` in `src/markdownEditor.ts`), with a stand-in for the VS Code side.
 */
import { join } from 'node:path';
import { type Browser, chromium } from 'playwright';
import { ROOT } from '../support/paths.ts';

export interface PostedMessage {
	type: string;
	text?: string;
}

export interface EditorPage {
	/** Sends the host's `documentChanged` message. The host sends no byte order mark, line ends as `\n`. */
	receive(text: string): Promise<void>;
	editorText(): Promise<string>;
	/** Types with the real keyboard, at the end of the document when the editor has no focus yet. */
	type(keys: string): Promise<void>;
	postedMessages(): Promise<PostedMessage[]>;
	/** Logs a line of its own, as the page's scripts do. */
	log(line: string): Promise<void>;
	/** Every `console` call of the page, with the full values of all arguments, separated by tabs. */
	logLines(): Promise<string[]>;
	close(): Promise<void>;
}

/** What the page's scripts and this file share on `window`. */
interface PageWindow extends Window {
	editor: { getData(): string; timeLastModified: Date };
	MarkdownEditor: { create(element: Element | null): Promise<PageWindow['editor']> };
	acquireVsCodeApi(): unknown;
	posted: PostedMessage[];
	logged: string[];
}

let browser: Promise<Browser> | undefined;

/** To be called once after the last page. */
export async function closeBrowser(): Promise<void> {
	await (await browser)?.close();
	browser = undefined;
}

export async function openEditorPage(): Promise<EditorPage> {
	const page = await (await (browser ??= chromium.launch())).newPage();
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	const failOnPageError = () => {
		if (errors.length > 0) {
			throw new Error(`The editor page failed: ${errors.join('; ')}`);
		}
	};

	await page.setContent('<!DOCTYPE html><html lang="en"><body><div id="editor"></div></body></html>');
	await page.evaluate(installStandIns);
	await page.addScriptTag({ path: join(ROOT, 'ckeditor5-build-markdown', 'build', 'ckeditor.js') });
	await page.evaluate(async () => {
		const w = window as unknown as PageWindow;
		const editor = await w.MarkdownEditor.create(document.querySelector('#editor'));
		w.editor = editor;
		editor.timeLastModified = new Date();
		console.log('CKEditor instance:', editor);
	});
	await page.addScriptTag({ path: join(ROOT, 'src', 'markdownEditorInitScript.js') });
	failOnPageError();

	const editable = page.locator('.ck-editor__editable');
	return {
		async receive(text) {
			await page.evaluate(async (received) => {
				const handled = new Promise((resolve) =>
					window.addEventListener('message', resolve, { once: true }),
				);
				window.postMessage({ type: 'documentChanged', text: received }, '*');
				await handled;
			}, text);
			failOnPageError();
		},
		async editorText() {
			failOnPageError();
			return page.evaluate(() => (window as unknown as PageWindow).editor.getData());
		},
		async type(keys) {
			if (!(await editable.evaluate((element) => element.contains(document.activeElement)))) {
				await editable.click();
				await page.keyboard.press('Control+End');
			}
			await page.keyboard.type(keys);
			failOnPageError();
		},
		postedMessages: () => page.evaluate(() => (window as unknown as PageWindow).posted),
		log: (line) => page.evaluate((text) => console.log(text), line),
		logLines: () => page.evaluate(() => (window as unknown as PageWindow).logged),
		close: () => page.close(),
	};
}

/** Runs inside the page, before the editor is loaded. */
function installStandIns(): void {
	const w = window as unknown as PageWindow;

	w.posted = [];
	let state: unknown;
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
