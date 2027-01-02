/** Loads the page of the Work Dashboard into Chromium, with its own policy and a stand-in for VS Code. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { type Browser, chromium, type Page } from 'playwright';
import type { DashboardPage, MessageFromDashboard } from '../../src/dashboardMessages.ts';
import { dashboardHtml } from '../../src/dashboardHtml.ts';
import { ROOT } from '../support/paths.ts';

const ORIGIN = 'https://dashboard.test';
/** The class that VS Code gives to the body, and the colours of the theme, without "--vscode-". */
export interface DashboardTheme {
	kind: 'vscode-dark' | 'vscode-light' | 'vscode-high-contrast' | 'vscode-high-contrast vscode-high-contrast-light';
	colours: Record<string, string>;
}

export const DARK_MODERN: DashboardTheme = {
	kind: 'vscode-dark',
	colours: {
		'editor-background': '#1F1F1F',
		'editor-foreground': '#CCCCCC',
		'textLink-foreground': '#4daafc',
		errorForeground: '#F85149',
		focusBorder: '#0078D4',
		'button-background': '#0078D4',
		'button-foreground': '#FFFFFF',
		'charts-yellow': '#CCA700',
		'charts-blue': '#3794FF',
		'charts-green': '#89D185',
		'font-family': '"Segoe WPC", "Segoe UI", sans-serif',
		'font-size': '13px',
	},
};

export interface Options {
	width?: number;
	height?: number;
	theme?: DashboardTheme;
	/** What the page has kept from before. */
	state?: unknown;
	/** Put at the end of the body, to try the policy of the page. */
	extra?: string;
}

/** What the scripts of the test find in the window. */
interface StandIn {
	posted: MessageFromDashboard[];
	state: unknown;
}

export interface OpenDashboard {
	page: Page;
	/** Sends the data as the host does. Returns when it is drawn. */
	receive(data: DashboardPage): Promise<void>;
	posted(): Promise<MessageFromDashboard[]>;
	/** What the page keeps for the next time. */
	state(): Promise<unknown>;
	setTheme(theme: DashboardTheme): Promise<void>;
	/** The addresses outside of the page that it asked for, and what its policy has blocked. */
	outside: string[];
	blocked(): Promise<string[]>;
	close(): Promise<void>;
}

let browser: Browser | undefined;

export async function closeDashboards(): Promise<void> {
	await browser?.close();
	browser = undefined;
}

/** Two frames: what an observer of sizes does comes after the first one. */
const drawn = (page: Page) => page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

const applyTheme = ({ kind, colours }: DashboardTheme) => {
	document.documentElement.removeAttribute('style');
	for (const [name, colour] of Object.entries(colours)) document.documentElement.style.setProperty(`--vscode-${name}`, colour);
	if (document.body.className !== kind) document.body.className = kind;
};

export async function openDashboard({ width = 1000, height = 800, theme = DARK_MODERN, state, extra = '' }: Options = {}): Promise<OpenDashboard> {
	const page = await (await (browser ??= await chromium.launch())).newPage({ viewport: { width, height } });
	const outside: string[] = [];
	const errors: string[] = [];
	page.on('pageerror', ({ message }) => errors.push(message));
	const html = dashboardHtml({ scriptUri: `${ORIGIN}/dist/dashboard.js`, styleUri: `${ORIGIN}/dist/dashboard.css`, nonce: 'test' });
	await page.route('**/*', (route) => {
		const url = new URL(route.request().url());
		if (url.origin === ORIGIN && url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html.replace('</body>', `${extra}</body>`) });
		const file = join(ROOT, url.pathname);
		if (url.origin === ORIGIN && /^\/dist\/dashboard\.(js|css)$/.test(url.pathname) && existsSync(file)) return route.fulfill({ path: file });
		outside.push(url.href);
		return route.abort();
	});
	await page.addInitScript((kept) => {
		const w = window as unknown as StandIn & { acquireVsCodeApi: () => unknown; blocked: string[] };
		w.posted = [];
		w.state = kept;
		w.blocked = [];
		document.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => w.blocked.push(`${effectiveDirective} ${blockedURI}`));
		w.acquireVsCodeApi = () => ({
			postMessage: (message: MessageFromDashboard) => w.posted.push(message),
			getState: () => w.state,
			setState: (next: unknown) => (w.state = next),
		});
	}, state);
	// VS Code sets the theme before the scripts of the page run.
	await page.addInitScript(`addEventListener('DOMContentLoaded', () => undefined); new MutationObserver((_all, own) => { if (document.body) { own.disconnect(); (${applyTheme.toString()})(${JSON.stringify(theme)}); } }).observe(document, { childList: true, subtree: true });`);
	await page.goto(`${ORIGIN}/`);
	const failOnError = () => {
		if (errors.length) throw new Error(`The page has failed: ${errors.join('; ')}`);
	};
	failOnError();
	return {
		page,
		outside,
		async receive(data) {
			await page.evaluate((sent) => {
				const isThere = new Promise<void>((resolve) => window.addEventListener('message', () => resolve(), { once: true }));
				window.postMessage({ type: 'page', page: sent }, window.origin);
				return isThere;
			}, data);
			await drawn(page);
			failOnError();
		},
		posted: () => page.evaluate(() => (window as unknown as StandIn).posted),
		state: () => page.evaluate(() => (window as unknown as StandIn).state),
		async setTheme(next) {
			await page.evaluate(`(${applyTheme.toString()})(${JSON.stringify(next)})`);
			await drawn(page);
		},
		blocked: () => page.evaluate(() => (window as unknown as { blocked: string[] }).blocked),
		close: () => page.close(),
	};
}
