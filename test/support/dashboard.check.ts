/** The page of the Work Dashboard in Chromium, with its real script, style file and policy. */
import type { Locator } from 'playwright';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { closeDashboards, openDashboard, type OpenDashboard, type Options } from '../browser/dashboardPage.ts';
import { EXAMPLES, minutesAgo, NOW, pageOf, type WorkOf } from './dashboardWorks.ts';
import { THEMES } from './themes.ts';

let dashboard: OpenDashboard;
afterEach(() => dashboard?.close());
afterAll(closeDashboards);

async function show(works: WorkOf[], options?: Options): Promise<void> {
	dashboard = await openDashboard(options);
	await dashboard.receive(pageOf(works));
}

const card = (key: string) => dashboard.page.locator(`.card[data-key="${key}"]`);
const reports = (count: number) => Array.from({ length: count }, (_report, index) => ({ text: `Report ${index + 1}`, told: minutesAgo(60 - index) }));
/** "Work 1" to "Work 12", each with one report. */
const TWELVE = Array.from({ length: 12 }, (_work, index): WorkOf => ({ name: `Work ${index + 1}`, reports: reports(1) }));
const top = (place: Locator) => place.evaluate((found) => found.getBoundingClientRect().top);
/** Reads the texts that the user sees. */
const shownTexts = (place: Locator) => place.allInnerTexts();
/** Scrolls so that this card is a little below the upper edge. Returns where it is then. */
const scrollTo = async (key: string) => {
	await card(key).evaluate((found) => window.scrollBy(0, found.getBoundingClientRect().top - 40));
	// A page scrolls only by whole pixels.
	await expect.poll(() => top(card(key))).toBeCloseTo(40, 0);
	return top(card(key));
};
/** As VS Code does it: the page is thrown away and built again, and gets back only what it has kept. */
async function buildAgain(works: WorkOf[], options: Options = {}): Promise<void> {
	// The page keeps its place a moment after the user has scrolled.
	await new Promise((resolve) => setTimeout(resolve, 200));
	const state = await dashboard.state();
	await dashboard.close();
	await show(works, { ...options, state });
}

describe('Work.PageReadable', () => {
	it.each([
		[800, 'side by side'],
		[799, 'below each other'],
	])('in a tab of %d pixels the lists stand %s', async (width, wanted) => {
		await show(EXAMPLES, { width });
		const [waiting, inProgress] = await Promise.all(['.column.waiting', '.column.in-progress'].map((list) => dashboard.page.locator(list).boundingBox()));
		expect(inProgress!.x > waiting!.x ? 'side by side' : 'below each other').toBe(wanted);
		if (wanted === 'side by side') expect(inProgress!.y).toBe(waiting!.y);
		else expect(inProgress!.y).toBeGreaterThanOrEqual(waiting!.y + waiting!.height);
	});

	/** The least contrast of a text on the page, with this text. */
	const leastContrast = () =>
		dashboard.page.evaluate(() => {
			const numbers = (colour: string) => colour.match(/[\d.]+/g)!.map(Number);
			const light = (colour: string) => {
				const [r, g, b] = numbers(colour).map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
				return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
			};
			const isSeeThrough = (colour: string) => numbers(colour)[3] === 0;
			const found: { text: string; contrast: number }[] = [];
			for (const place of document.querySelectorAll<HTMLElement>('main *')) {
				const text = [...place.childNodes].filter(({ nodeType }) => nodeType === Node.TEXT_NODE).map(({ textContent }) => textContent).join('').trim();
				if (!text || !place.checkVisibility()) continue;
				let behind: Element = place;
				while (isSeeThrough(getComputedStyle(behind).backgroundColor)) behind = behind.parentElement!;
				const [one, other] = [light(getComputedStyle(place).color), light(getComputedStyle(behind).backgroundColor)].sort((a, b) => b - a);
				found.push({ text, contrast: (one! + 0.05) / (other! + 0.05) });
			}
			if (found.length < 40) throw new Error(`Only ${found.length} texts`);
			return found.sort((a, b) => a.contrast - b.contrast)[0]!;
		});

	it.each(Object.keys(THEMES))('every text has a contrast of at least 4.5 to 1 in the theme %s', async (name) => {
		await show([...EXAMPLES, ...TWELVE], { theme: THEMES[name] });
		await dashboard.receive(pageOf([...EXAMPLES, ...TWELVE], 2));
		expect(await leastContrast()).toMatchObject({ contrast: expect.toSatisfy((contrast: number) => contrast >= 4.5) });
		// Under the mouse, a box of the overview has another background.
		await dashboard.page.locator('.box.work').first().hover();
		expect((await leastContrast()).contrast).toBeGreaterThanOrEqual(4.5);
	});

	it.each([
		['Light+', 'rgb(255, 255, 255)'],
		// A dark one again: only its colours differ.
		['Abyss', 'rgb(0, 12, 24)'],
	])('the colours follow when the user chooses the theme %s', async (name, background) => {
		await show(EXAMPLES);
		await dashboard.setTheme(THEMES[name]!);
		expect(await dashboard.page.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor)).toBe(background);
		expect((await leastContrast()).contrast).toBeGreaterThanOrEqual(4.5);
	});

	it.each([300, 600, 1200])('long words do not make the page wider than a tab of %d pixels', async (width) => {
		const long = 'x'.repeat(300);
		const questions = { file: 'C:/a.md', is: 'waiting', round: 1, topic: long } as const;
		const tasks = { file: 'C:/b.md', count: { ticked: 1, all: 2, next: { title: long, line: 1 } } };
		const work = { project: long, harness: { name: 'x'.repeat(40), client: 'x' }, stage: { text: long, told: NOW }, reports: [{ text: long, told: NOW }], questions, tasks };
		await show([{ ...work, name: long, section: 'you' }, { ...work, name: `${long}2` }, { name: `${long}3`, section: 'stopped' }], { width });
		const [whole, window] = await dashboard.page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
		expect(whole).toBe(window);
	});
});

describe('Work.TextShownAsWritten', () => {
	const TEXT = '<img src=x onerror="window.broken=1"> <b>b</b> <a href="http://example.com">c</a> [d](http://example.com) &lt; `e`';

	it('HTML and Markdown are shown letter by letter in every place', async () => {
		const questions = { file: 'C:/a.md', is: 'waiting', topic: TEXT } as const;
		const tasks = { file: 'C:/b.md', count: { ticked: 1, all: 2, next: { title: TEXT, line: 1 } } };
		const work = { project: TEXT, harness: { name: TEXT, client: 'x' }, stage: { text: TEXT, told: NOW }, reports: [{ text: TEXT, told: NOW }], questions, tasks };
		await show([{ ...work, name: TEXT, section: 'you' }, { name: TEXT, key: 'old', project: TEXT, section: 'stopped' }], { width: 1200 });
		const shown = card(TEXT.replaceAll('"', '\\"'));
		for (const place of ['.project', 'h3', '.harness', '.stage, .rows .row:nth-child(2) bdi', '.next bdi', '.reports bdi']) {
			expect(await shown.locator(place).first().textContent(), place).toBe(TEXT);
		}
		expect(await shown.locator('.state').textContent()).toBe(`${TEXT}.`);
		expect(await dashboard.page.locator('.stopped li bdi').textContent()).toBe(`${TEXT}: ${TEXT}`);
		expect(await dashboard.page.locator('.box-name').textContent()).toContain('<img src=x onerror="window.broken=1"> <b');
		expect(await dashboard.page.locator('main :is(img, a, b, script)').count()).toBe(0);
		expect(await dashboard.page.evaluate(() => 'broken' in window)).toBe(false);
		expect([dashboard.outside, await dashboard.blocked()]).toEqual([[], []]);
	});

	it.each([
		['a script without the nonce', '<script>window.broken = 1;</script>', 'script-src-elem inline'],
		['a style without the nonce', '<style>body { display: none; }</style>', 'style-src-elem inline'],
		['an image from the web', '<img src="https://example.com/a.png">', 'img-src https://example.com/a.png'],
		['an image in the page', '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">', 'img-src data'],
		['a frame', '<iframe src="https://example.com/"></iframe>', 'frame-src https://example.com'],
	])('the policy blocks %s', async (_what, extra, blocked) => {
		dashboard = await openDashboard({ extra });
		expect(await dashboard.blocked()).toEqual([blocked]);
		expect(dashboard.outside).toEqual([]);
		expect(await dashboard.page.evaluate(() => 'broken' in window)).toBe(false);
	});

	it('a name that is written from right to left does not turn the text around it', async () => {
		await show([{ name: 'שלום', project: 'שלום', number: '2' }]);
		expect(await dashboard.page.locator('.card bdi').evaluateAll((all) => all.map((one) => getComputedStyle(one).unicodeBidi))).not.toContain('normal');
	});
});

describe('Work.PageUpToDate', () => {
	it('the page says that it is ready, and that it looks for works', async () => {
		dashboard = await openDashboard();
		expect(await dashboard.posted()).toEqual([{ type: 'ready' }]);
		expect(await dashboard.page.locator('main').innerText()).toBe('Looking for works...');
		await dashboard.receive(pageOf(TWELVE));
		expect(await dashboard.page.locator('main').innerText()).not.toContain('Looking for works');
	});

	it('a report above the place of the reader does not move the card that is read', async () => {
		await show(TWELVE, { width: 600 });
		const place = await scrollTo('Work 6');
		await dashboard.receive(pageOf(TWELVE.map((work, index) => (index === 0 ? { ...work, reports: reports(3) } : work))));
		expect(await shownTexts(card('Work 1').locator('.reports bdi'))).toHaveLength(3);
		expect(Math.abs((await top(card('Work 6'))) - place)).toBeLessThanOrEqual(0.5);
	});

	it('the card that is read stays also when the card above it is gone, or a new one comes', async () => {
		await show(TWELVE, { width: 600 });
		const place = await scrollTo('Work 6');
		await dashboard.receive(pageOf(TWELVE.slice(1)));
		const after = await top(card('Work 6'));
		expect(Math.abs(after - place)).toBeLessThanOrEqual(0.5);
		await dashboard.receive(pageOf([{ name: 'New', section: 'you' }, ...TWELVE]));
		// Each change can move it by half a pixel: a page scrolls only by whole ones.
		expect(Math.abs((await top(card('Work 6'))) - after)).toBeLessThanOrEqual(0.5);
	});

	it('the card that is read has left: the next one in view stays', async () => {
		await show(TWELVE, { width: 600 });
		await scrollTo('Work 6');
		const before = await top(card('Work 7'));
		await dashboard.receive(pageOf(TWELVE.map((work) => (work.name === 'Work 6' ? { ...work, section: 'you' } : work))));
		expect(await top(card('Work 7'))).toBeCloseTo(before, 0);
	});

	it('at the top, the page stays at the top when the overview grows', async () => {
		await show(TWELVE.slice(0, 4), { height: 400 });
		await dashboard.receive(pageOf(TWELVE));
		expect(await dashboard.page.evaluate(() => window.scrollY)).toBe(0);
	});

	it('unfolded reports stay unfolded, also in a new report and after the tab was hidden', async () => {
		const withReports = (count: number): WorkOf[] => [{ name: 'Icons', reports: reports(count) }, { name: 'Search', reports: reports(count) }];
		await show(withReports(5));
		const shown = (key: string) => shownTexts(card(key).locator('.reports li:visible bdi'));
		expect(await shown('Icons')).toEqual(['Report 3', 'Report 4', 'Report 5']);
		await card('Icons').getByText('Show earlier reports').click();
		expect(await shown('Icons')).toHaveLength(5);
		await dashboard.receive(pageOf(withReports(6)));
		expect(await shown('Icons')).toHaveLength(6);
		expect(await shown('Search')).toEqual(['Report 4', 'Report 5', 'Report 6']);

		await buildAgain(withReports(6));
		expect(await shown('Icons')).toHaveLength(6);
		expect(await shown('Search')).toHaveLength(3);
		await card('Icons').getByText('Hide earlier reports').click();
		expect(await shown('Icons')).toHaveLength(3);
		await buildAgain(withReports(6));
		expect(await shown('Icons')).toHaveLength(3);
	});

	it('3 reports have no button', async () => {
		await show([{ name: 'Icons', reports: reports(3) }]);
		expect(await dashboard.page.getByText('earlier reports').isVisible()).toBe(false);
	});

	it('the place of the reader comes back after the tab was hidden', async () => {
		await show(TWELVE, { width: 600 });
		const place = await scrollTo('Work 6');
		await buildAgain(TWELVE.map((work, index) => (index === 0 ? { ...work, reports: reports(3) } : work)), { width: 600 });
		expect(Math.abs((await top(card('Work 6'))) - place)).toBeLessThanOrEqual(0.5);
	});

	it('only what differs is changed, so a selected text and the focus stay', async () => {
		const two: WorkOf[] = [{ name: 'Icons', folder: 'C:\\a', reports: reports(1) }, { name: 'Search' }];
		await show(two);
		await card('Icons').locator('.reports bdi').selectText();
		await card('Icons').getByRole('button', { name: 'Open the folder' }).focus();
		await dashboard.receive(pageOf([{ name: 'First' }, { ...two[0]!, reports: reports(2) }, two[1]!]));
		expect(await shownTexts(dashboard.page.locator('h3'))).toEqual(['First', 'Icons', 'Search']);
		expect(await dashboard.page.evaluate(() => [getSelection()!.toString(), document.activeElement?.textContent])).toEqual(['Report 1', 'Open the folder']);
	});

	it('a work goes to the other list, and what is not known any more goes away', async () => {
		await show([EXAMPLES[0]!]);
		expect(await card('Export to PDF').locator('.waiting-time').innerText()).toBe('Waiting for 25 minutes');
		await dashboard.receive(pageOf([{ name: 'Export to PDF' }]));
		const moved = dashboard.page.locator('.column.in-progress .card');
		expect(await moved.innerText()).toBe('Shop\nThe agent\nExport to PDF\nEstimate\nNo estimate\nLast activity: 14:00');
		expect(await dashboard.page.locator('.column.waiting').innerText()).toBe('Waiting for you\n\nNo work waits for you.');
	});

	it('no work is known any more', async () => {
		await show(EXAMPLES);
		await dashboard.receive(pageOf([]));
		expect(await dashboard.page.locator('main').innerText()).toBe('Work Dashboard\n\nNo work of the opened folder is known.');
	});

	it('a message of another origin changes nothing', async () => {
		await show([{ name: 'Icons' }]);
		await dashboard.page.evaluate(() => window.dispatchEvent(new MessageEvent('message', { origin: 'https://example.com', data: { type: 'page', page: {} } })));
		expect(await card('Icons').count()).toBe(1);
	});
});

describe('Work.LinksOpened', () => {
	it('a plain click sends the key of the work and the kind of the link, and no address', async () => {
		await show(EXAMPLES);
		for (const text of ['Open the questions', 'Switch to Claude Code', '8. The data of the page', 'Pull request 31', 'Open the folder']) {
			await card('Export to PDF').getByText(text).click();
		}
		const whats = ['questions', 'session', 'task', 'pullRequest', 'folder'];
		expect((await dashboard.posted()).slice(1)).toEqual(whats.map((what) => ({ type: 'open', key: 'Export to PDF', what })));
	});

	it('a pull request without an address is only a text, until the address is known', async () => {
		const work: WorkOf = { name: 'Icons', pr: 7 };
		await show([work]);
		await card('Icons').getByText('Pull request 7').click();
		expect(await dashboard.posted()).toHaveLength(1);
		await dashboard.receive(pageOf([{ ...work, prAddress: 'https://github.com/a/b/pull/7' }]));
		await card('Icons').getByText('Pull request 7').click();
		expect(await dashboard.posted()).toHaveLength(2);
	});
});

describe('Work.TasksCounted', () => {
	it.each([
		[0, 11, 0],
		[4, 11, 4 / 11],
		[11, 11, 1],
	])('%d of %d tasks fill the progress bar', async (ticked, all, share) => {
		await show([{ name: 'Icons', tasks: { file: 'C:/a.md', count: { ticked, all } } }]);
		// The bar grows slowly when it changes.
		await expect
			.poll(() => card('Icons').locator('.bar').evaluate((bar) => bar.firstElementChild!.getBoundingClientRect().width / bar.getBoundingClientRect().width))
			.toBeCloseTo(share, 2);
		expect(await card('Icons').locator('.count').innerText()).toBe(`${ticked} of ${all}`);
		expect(await card('Icons').locator('.next').isVisible()).toBe(false);
	});

	it('a file that cannot be read has no bar', async () => {
		await show([{ name: 'Icons', tasks: { file: 'C:/a.md', count: 'unreadable' } }]);
		expect(await card('Icons').locator('.row:has-text("Tasks")').innerText()).toBe('Tasks\nThe file with the tasks cannot be read.');
	});
});

describe('Work.OverviewDrawn', () => {
	const waits = (name: string, more: Partial<WorkOf> = {}): WorkOf => ({ name, section: 'you', ...more });

	/** The boxes of the picture, and to which of them the lines of each one lead: a line begins and ends at the side of a box. */
	const drawing = () =>
		dashboard.page.locator('.overview').evaluate((overview) => {
			const boxes = [...overview.querySelectorAll<HTMLElement>('.box')];
			const at = ({ x, y }: DOMPoint) => {
				const origin = overview.getBoundingClientRect();
				const [left, topOfPoint] = [x + origin.left, y + origin.top];
				return boxes.find((box) => {
					const area = box.getBoundingClientRect();
					const isAtSide = Math.abs(area.left - left) < 1.5 || Math.abs(area.right - left) < 1.5;
					return isAtSide && Math.abs(area.top + area.height / 2 - topOfPoint) < 1.5;
				});
			};
			const ends = [...overview.querySelectorAll('path')].map((path) => [path.getPointAtLength(0), path.getPointAtLength(path.getTotalLength())].map(at));
			if (ends.flat().includes(undefined)) throw new Error('A line leads to no box.');
			return boxes.map((box) => ({
				text: box.innerText.replace(/\n+/g, ' / '),
				leadsTo: ends.filter(([from]) => from === box).map(([, to]) => to!.innerText.replace(/\n+/g, ' / ')),
			}));
		});

	it.each([1200, 600])('works are in every list, in a tab of %d pixels', async (width) => {
		const clock: WorkOf = { name: 'Clock', project: 'Chess', stage: { text: 'Review', told: NOW } };
		const old = [1, 2, 3].map((number): WorkOf => ({ name: `Old ${number}`, section: 'stopped' }));
		await show([waits('Icons', { number: '1' }), waits('Board', { project: 'Chess', number: '1' }), clock, ...old], { width });
		const boxes = await drawing();
		expect(boxes).toHaveLength(6);
		expect(boxes.filter(({ text }) => /: \d$/.test(text))).toEqual([
			{ text: 'Waiting for you: 2', leadsTo: ['Shop-1: Icons', 'Chess-1: Board'] },
			{ text: 'In progress: 1', leadsTo: ['Chess: Clock / Review'] },
			{ text: 'No progress: 3', leadsTo: [] },
		]);
	});

	it('everything is known about a work', async () => {
		const tasks = { file: 'C:/a.md', count: { ticked: 4, all: 11 } };
		await show([{ name: 'Export to PDF', stage: { text: 'Implementation', told: NOW }, pr: 7, tasks }]);
		expect((await drawing())[0]!.leadsTo).toEqual(['Shop: Export to PDF / Implementation, PR 7 / 4 of 11']);
	});

	it.each([1200, 600])('of more than 12 works only 12 have a name, in a tab of %d pixels', async (width) => {
		const thirteen = Array.from({ length: 13 }, (_work, index) => waits(`Work ${index + 1}`));
		await show([...thirteen, { name: 'Clock', project: 'Chess' }], { width });
		const boxes = await drawing();
		expect(boxes).toHaveLength(15);
		const [waiting, inProgress] = ['Waiting for you: 13', 'In progress: 1'].map((text) => boxes.find((box) => box.text === text)!.leadsTo);
		expect(waiting).toEqual([...thirteen.slice(0, 12).map(({ name }) => `Shop: ${name}`), 'and 2 more']);
		expect(inProgress).toEqual(['and 2 more']);
		// The cards show all of them.
		expect(await dashboard.page.locator('.card').count()).toBe(14);
	});

	it('exactly 12 works need no box for the others', async () => {
		await show(TWELVE);
		expect(await drawing()).toHaveLength(13);
	});

	it('no work waits or is in progress, so there is no picture', async () => {
		await show([{ name: 'Old', section: 'stopped' }]);
		expect(await dashboard.page.locator('.overview').isVisible()).toBe(false);
		expect(await dashboard.page.locator('.stopped li').innerText()).toMatch(/^Shop: Old\s+Last activity: 14:00$/);
	});

	it.each([1200, 600])('a click on a work brings its card into view, in a tab of %d pixels', async (width) => {
		await show(TWELVE, { width, height: 500 });
		expect(await top(card('Work 11'))).toBeGreaterThan(500);
		await dashboard.page.locator('.box', { hasText: 'Shop: Work 11' }).click();
		const box = (await card('Work 11').boundingBox())!;
		expect(box.y).toBeGreaterThanOrEqual(0);
		expect(box.y + Math.min(box.height, 400)).toBeLessThanOrEqual(500);
		expect(await dashboard.page.evaluate(() => document.activeElement?.getAttribute('data-key'))).toBe('Work 11');
	});

	it('the picture stays the same when only the time of the last activity changes', async () => {
		await show([{ name: 'Icons' }]);
		const box = await dashboard.page.locator('.box.work').elementHandle();
		await dashboard.receive(pageOf([{ name: 'Icons', activity: minutesAgo(5) }]));
		expect(await card('Icons').locator('.times').innerText()).toContain('13:55');
		expect(await box!.evaluate((found) => found.isConnected)).toBe(true);
		await dashboard.receive(pageOf([{ name: 'Icons', stage: { text: 'Review', told: NOW } }]));
		expect((await drawing())[0]!.leadsTo).toEqual(['Shop: Icons / Review']);
	});

	it('the lines follow when the tab gets another width', async () => {
		await show(EXAMPLES, { width: 1200 });
		await dashboard.page.setViewportSize({ width: 600, height: 800 });
		await expect.poll(async () => (await drawing().catch(() => []))[0]?.leadsTo).toHaveLength(2);
	});
});
