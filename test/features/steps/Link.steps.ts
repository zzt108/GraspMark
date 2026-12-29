import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { readWindowObservations } from '../../support/observed';
import type { LinkState, OpenedLink, View } from '../../window/observations';

const feature = await loadFeature('features/Link.feature');

const LINE = '.cm-line';
const TABLE = '.cm-table';

/** A cell of an examples table holds `\n` as two characters. */
const lines = (cell: string) => cell.replaceAll('\\n', '\n').replaceAll('·', ' ').replaceAll('¦', '|').replaceAll('~~~', '```');

/** Lines with a word and their number, apart from those that are named. */
const numbered = (count: number, named: Record<number, string>) =>
	Array.from({ length: count }, (_line, index) => named[index + 1] ?? `text ${index + 1}`).join('\n');

const TABLE_TEXT = `| a | b |\n| - | - |\n${'| c | long words in a cell |\n'.repeat(12)}`;
const PICTURE_TEXT = '![p](../images/40x300.png)';
const DIAGRAM_TEXT = '```plantuml\n@startuml\nA -> B: one\nB -> A: two\n@enduml\n```';

let page: EditorPage;
/** How far the text was scrolled before the click. */
let scrolledBefore: number;
let releaseEngine: () => void;
/** The tabs of VS Code before a link was opened, and what else tells the observations of one address apart. */
let given: { tabs: string; view?: string };
let opened: OpenedLink;

/** All tabs as the examples write them. */
const tabsOf = ({ groups }: LinkState) =>
	groups.map(({ tabs }) => tabs.map(({ name, inFront }) => (inFront ? `[${name}]` : name)).join(', ')).join(' ¦ ');

async function open(text: string, platform?: string): Promise<void> {
	page = await openEditorPage(builtPageHtml(), undefined, [], undefined, undefined, platform);
	await page.receive(`${text}\n`);
}

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined!;
	});

	defineSteps(({ Given, When, Then, And }) => {
		Given('the formatted view holds the Markdown {string}', (_ctx, text: string) => open(lines(text)));
		Given('the formatted view on a Mac holds the Markdown {string}', (_ctx, text: string) => open(lines(text), 'MacIntel'));
		Given('a document with {string} in its text and in a table', (_ctx, link: string) =>
			open(`${lines(link)}\n\n| H |\n| - |\n| ${lines(link)} |`),
		);

		const placeCursor = async (_ctx: unknown, marked: string) => {
			const text = lines(marked);
			const found = (await page.editorText()).indexOf(text.replace('^', ''));
			expect(found, 'the text is in the document').toBeGreaterThanOrEqual(0);
			await page.setCursor(found + text.indexOf('^'));
		};
		When('the cursor is placed at {string}', placeCursor);
		When('the cursor is placed at the end and {string} is inserted', async (_ctx, text: string) => {
			await page.placeCursorAtEnd();
			await page.insert(lines(text));
		});

		const rest = (_ctx: unknown, at: string) => page.mouseTo(lines(at));
		When('the mouse rests at {string}', rest);
		And('the mouse rests at {string}', rest);
		When('the mouse rests at {string} in the text', (_ctx, at: string) => page.mouseTo(lines(at), LINE));
		const restInTable = (_ctx: unknown, at: string) => page.mouseTo(lines(at), TABLE);
		When('the mouse rests at {string} in the table', restInTable);
		And('the mouse rests at {string} in the table', restInTable);
		Then('the hint is {string} and {string}', async (_ctx, address: string, key: string) => {
			expect(await page.hint()).toBe(`${address}\n${key}`);
		});
		/** The hint in the text and the one in the table. */
		const bothHints = async (at: string) => {
			const hints: string[] = [];
			for (const place of [LINE, TABLE]) {
				await page.mouseTo(lines(at), place);
				hints.push(await page.hint());
			}
			return hints;
		};
		Then('the hint at {string} is {string} and {string}, in the text and in the table', async (_ctx, at: string, address: string, key: string) => {
			expect(await bothHints(at)).toEqual([`${address}\n${key}`, `${address}\n${key}`]);
		});
		Then('there is no hint at {string}, in the text and in the table', async (_ctx, at: string) => {
			expect(await bothHints(at)).toEqual(['', '']);
		});
		Then('there is no hint', async () => {
			expect(await page.hint()).toBe('');
		});

		And('{string} is held', async (_ctx, keys: string) => {
			for (const key of keys.split('+')) await page.holdKey(key);
		});
		When('the window loses the focus', () => page.windowLosesFocus());
		And('the mouse moves a little while {string} is held, which the page did not see', (_ctx, key: string) =>
			page.moveWithUnseenKey(key as 'Control' | 'Meta'),
		);
		const seesPointer = async (_ctx: unknown, pointer: string) => {
			expect(await page.pointer()).toBe(pointer);
		};
		Then('the pointer is {string}', seesPointer);
		And('the pointer is {string} after the key was released', seesPointer);
		Then(
			'the pointer at {string} is {string} without a key and {string} while {string} is held, in the text and in the table',
			async (_ctx, at: string, without: string, held: string, key: string) => {
				for (const place of [LINE, TABLE]) {
					await page.mouseTo(at, place);
					expect(await page.pointer(), place).toBe(without);
					await page.holdKey(key);
					expect(await page.pointer(), place).toBe(held);
					await page.releaseKey(key);
				}
			},
		);

		const click = async (at: string, keys: string, button: 'left' | 'right' | 'middle' = 'left', inside?: string) => {
			await page.mouseTo(lines(at), inside);
			const held = keys ? keys.split('+') : [];
			for (const key of held) await page.holdKey(key);
			await page.mouseDown(button);
			await page.mouseUp(button);
			for (const key of held) await page.releaseKey(key);
		};
		const clickWith = (_ctx: unknown, at: string, keys: string) => click(at, keys);
		When('the user clicks at {string}', (_ctx, at: string) => click(at, ''));
		When('the user clicks at {string} with {string}', clickWith);
		And('the user clicks at {string} with {string}', clickWith);
		const clickButton = (_ctx: unknown, button: 'left' | 'right' | 'middle', at: string, keys: string) => click(at, keys, button);
		When('the user clicks the {any} button at {string} with {string}', clickButton);
		And('the user clicks the {any} button at {string} with {string}', clickButton);
		When('the user clicks with Ctrl at {string}, first in the text and then in the table', async (_ctx, at: string) => {
			for (const place of [LINE, TABLE]) await click(at, 'Control', 'left', place);
		});
		When('the user clicks with Ctrl {number} pixels to the right of {string}', async (_ctx, pixels: number, at: string) => {
			await page.mouseTo(at);
			await page.mouseBy(pixels, 0);
			await page.holdKey('Control');
			await page.mouseDown();
			await page.mouseUp();
			await page.releaseKey('Control');
		});
		When('the button is pressed at {string} with Ctrl and released at {string}', async (_ctx, from: string, to: string) => {
			await page.mouseTo(from);
			await page.holdKey('Control');
			await page.mouseDown();
			await page.mouseTo(to);
			await page.mouseUp();
			await page.releaseKey('Control');
		});
		const doubleClick = async (_ctx: unknown, at: string) => {
			await page.mouseTo(at);
			await page.holdKey('Control');
			for (const count of [1, 2]) {
				await page.mouseDown('left', count);
				await page.mouseUp('left', count);
			}
			await page.releaseKey('Control');
		};
		When('the user double-clicks with Ctrl at {string}', doubleClick);
		And('the user double-clicks with Ctrl at {string}', doubleClick);
		const typeKeys = (_ctx: unknown, keys: string) => page.type(keys);
		When('{string} is typed', typeKeys);
		When('the cursor is moved to {string} without a key', placeCursor);

		// A column of an outline is no number yet when the steps are looked up, so some lines come as `{any}`.
		Given('a document of {number} lines with {string} in line {any} and {string} in line {number}', async (_ctx, count: number, first: string, firstLine: unknown, second: string, secondLine: number) => {
			await open(numbered(count, { [Number(firstLine)]: first, [secondLine]: lines(second) }));
			// The line of the link has to be in the window, also when it is far down.
			await page.setCursor((await page.editorText()).indexOf(first.startsWith('[go]') ? '\n' : first));
			await page.showText('go');
			scrolledBefore = await page.scrollTo();
		});
		Given('a document with tables, pictures and diagrams before {string} and a link to it at the {any}', async (_ctx, heading: string, place: string) => {
			const drawings = [TABLE_TEXT, PICTURE_TEXT, DIAGRAM_TEXT].join('\n\n');
			const link = '[go](#two)\n\n';
			const text = `${numbered(40, {})}\n\n${drawings}\n\n${numbered(80, {})}\n\n${drawings}\n\n${heading}\n\n${numbered(200, {})}\n\n`;
			page = await openEditorPage(builtPageHtml());
			releaseEngine = page.holdEngine();
			await page.receive(place === 'start' ? link + text : text + link);
			await page.showText('go');
		});
		And('the diagram and the picture before the heading are drawn', async () => {
			// They get their height after the jump, not before.
			expect(await page.diagrams()).toEqual([]);
			releaseEngine();
			await expect.poll(async () => (await page.diagrams()).length, { timeout: 15_000 }).toBeGreaterThan(0);
			await expect.poll(() => page.shownImages()).toBeGreaterThan(1);
			// The editor measures the new heights in the next frames, and could still scroll then.
			await page.inPage(async () => {
				for (let frame = 0; frame < 5; frame++) await new Promise((done) => requestAnimationFrame(done));
			});
		});
		Given('an opened view that has no text yet', async () => {
			page = await openEditorPage(builtPageHtml());
		});
		When('VS Code sends the page to {string}', (_ctx, fragment: string) => page.receiveGoTo(fragment));
		And('a document of {number} lines with {string} in line {number} arrives', (_ctx, count: number, text: string, line: number) =>
			page.receive(`${numbered(count, { [line]: text })}\n`),
		);
		Then('{string} is at the top of the window', async (_ctx, text: string) => {
			await expect.poll(async () => (await page.placeInWindow(text)).fromTop).toBeLessThan(40);
			expect((await page.placeInWindow(text)).fromTop).toBeGreaterThan(0);
		});
		Then('{string} is in the window', async (_ctx, text: string) => {
			await expect.poll(async () => {
				const { fromTop, height } = await page.placeInWindow(text);
				return fromTop > 0 && fromTop < height;
			}).toBe(true);
		});
		const cursorAtLine = async (_ctx: unknown, line: unknown) => {
			const before = (await page.editorText()).slice(0, await page.cursor());
			expect(before === '' || before.endsWith('\n'), 'the cursor is at the start of a line').toBe(true);
			expect(before.split('\n')).toHaveLength(Number(line));
		};
		Then('the cursor is at the start of line {any}', cursorAtLine);
		And('the cursor is at the start of line {any}', cursorAtLine);
		Then('the view reports that there is no heading {string}', async (_ctx, fragment: string) => {
			const reported = (await page.postedMessages()).filter(({ type }) => type === 'noHeading');
			expect(reported.map((message) => message.fragment)).toEqual([fragment]);
		});
		const wasColoured = async (_ctx: unknown, text: string) => {
			await expect.poll(() => page.colouredLines()).toEqual([text]);
		};
		Then('the line {string} was coloured', wasColoured);
		And('the line {string} was coloured', wasColoured);
		And('no line was coloured', async () => {
			expect(await page.colouredLines()).toEqual([]);
		});
		And('soon no line is coloured', async () => {
			await expect.poll(() => page.linesWithColour(), { timeout: 10_000 }).toEqual([]);
		});
		And('the text of the document is unchanged', async () => {
			expect(await page.editorText()).toBe(`${numbered(300, { 1: '[go](#two)', 100: '## Two' })}\n`);
			expect((await page.postedMessages()).filter(({ type }) => type === 'webviewChanged')).toEqual([]);
		});
		And('VS Code sends the page to {string} directly after it', (_ctx, fragment: string) => page.receiveGoTo(fragment));
		And('VS Code sends the page to {string} 1.5 seconds after it', async (_ctx, fragment: string) => {
			await new Promise((resolve) => setTimeout(resolve, 1500));
			await page.receiveGoTo(fragment);
		});
		Then('the second colour is as strong as the first, and stays for two seconds', async () => {
			await expect.poll(async () => (await page.jumps())[1]?.colouredMs, { timeout: 4000 }).toBeGreaterThan(1900);
			const [first, second] = await page.jumps();
			expect(second!.strength).toBeCloseTo(first!.strength!, 2);
		});
		Then('only the line {string} is coloured', async (_ctx, text: string) => {
			await expect.poll(() => page.colouredLines()).toContain(text);
			expect((await page.linesWithColour()).filter((line) => line !== text)).toEqual([]);
		});
		And('the view has not scrolled', async () => {
			expect(await page.scrollTo()).toBe(scrolledBefore);
		});

		Given('VS Code has the tabs {string}', (_ctx, tabs: string) => {
			given = { tabs };
		});
		Given('VS Code has the tabs {string}, with "b.md" in the {any}', (_ctx, tabs: string, view: string) => {
			given = { tabs, view };
		});
		Given('VS Code has the tabs {string}, and the search covers the Explorer', (_ctx, tabs: string) => {
			given = { tabs };
		});
		When('the user opens the link to {string}', (_ctx, address: string) => {
			const found = readWindowObservations().openedLinks!.filter(
				(one) => one.address === address && one.openedAs === given.view && tabsOf(one.before) === given.tabs,
			);
			expect(found, 'the one observation of this link').toHaveLength(1);
			opened = found[0]!;
			expect(opened.before.messages, 'no old message').toEqual([]);
			const focused = opened.before.groups.find(({ active }) => active)!;
			expect(focused.tabs.find(({ inFront }) => inFront)?.name, 'the link has the focus').toBe('links.md');
		});
		const hasTabs = (_ctx: unknown, tabs: string) => {
			expect(tabsOf(opened.after)).toBe(tabs);
		};
		Then('VS Code has the tabs {string}', hasTabs);
		And('VS Code has the tabs {string} now', hasTabs);
		And('VS Code still has the tabs {string}', hasTabs);
		const activeGroup = () => opened.after.groups.find(({ active }) => active)!;
		const shows = (_ctx: unknown, line: string, view: View) => {
			// The formatted view hides the signs of a heading, unless the cursor is in it.
			expect(activeGroup()).toMatchObject({ view, topLine: line });
		};
		Then('the tab in front shows {string} in the {any}', shows);
		And('the tab in front shows {string} in the {any}', shows);
		And('the tab in front of group {any} has the focus, in the {any}', (_ctx, group: unknown, view: View) => {
			expect(opened.after.groups.map(({ active }) => active).indexOf(true) + 1).toBe(Number(group));
			expect(activeGroup().view).toBe(view);
		});
		And('the next file does not replace the tab in front', () => {
			expect(activeGroup().tabs.find(({ inFront }) => inFront)).toMatchObject({ lasting: true });
		});
		Then('the Explorer shows and {string} is selected in it', (_ctx, name: string) => {
			expect(opened.before.explorer, 'the Explorer is covered before').toBeUndefined();
			expect(opened.after.explorer).toEqual([name]);
		});
		And('the search still covers the Explorer', () => {
			expect(opened.before.explorer).toBeUndefined();
			expect(opened.after.explorer).toBeUndefined();
		});
		Then('a message says {string}', (_ctx, text: string) => {
			expect(opened.after.messages.map((message) => message.text)).toEqual([text]);
		});
		And('nothing in the message can be clicked', () => {
			expect(opened.after.messages.map(({ links }) => links)).toEqual([0]);
		});
		And('the folder has no new file', () => {
			expect(opened.after.files).toEqual(opened.before.files);
		});
		And('when the program is started, it writes {string}', (_ctx, name: string) => {
			expect(opened.writtenByProgram).toEqual([name]);
		});
		Then('VS Code asks about {string}', (_ctx, address: string) => {
			expect(opened.question!.split('\n').map((line) => line.trim())).toContain(address);
		});
		And('the cursor of VS Code is in line {number}', (_ctx, line: number) => {
			expect(opened.after.cursor).toBe(`Ln ${line}, Col 1`);
		});
		And('the line with the cursor is in the upper quarter of the window', () => {
			const { cursorPlace } = activeGroup();
			expect(cursorPlace).toBeGreaterThanOrEqual(0);
			expect(cursorPlace).toBeLessThan(0.25);
		});

		const asked = async () =>
			(await page.postedMessages()).filter(({ type }) => type === 'openLink').map(({ address }) => address);
		Then('the view asks for {string}', async (_ctx, address: string) => {
			expect(await asked()).toEqual([address]);
		});
		Then('the view asks for {string} twice', async (_ctx, address: string) => {
			expect(await asked()).toEqual([address, address]);
		});
		const asksForNothing = async () => {
			expect(await asked()).toEqual([]);
		};
		Then('the view asks for nothing', asksForNothing);
		And('the view asks for nothing', asksForNothing);
		And('the cursor is still at {string}', async (_ctx, marked: string) => {
			const text = lines(marked);
			expect(await page.cursor()).toBe((await page.editorText()).indexOf(text.replace('^', '')) + text.indexOf('^'));
		});
		const viewShows = async (_ctx: unknown, shown: string) => {
			// The text ends with a newline, which the view shows as one more line.
			await expect.poll(async () => (await page.shownText()).replace(/\n$/, '')).toBe(lines(shown));
		};
		Then('the view shows {string}', viewShows);
		And('the view shows {string}', viewShows);
		And('the table is still drawn', async () => {
			expect(await page.tableCells()).toHaveLength(2);
		});
		Then('the editor holds the Markdown {string}', async (_ctx, text: string) => {
			expect(await page.editorText()).toBe(`${lines(text)}\n`);
		});
		const nothingSelected = async () => {
			expect(await page.selectedMarkdown()).toBe('');
		};
		Then('nothing is selected', nothingSelected);
		And('nothing is selected', nothingSelected);
		And('the image is not loaded', async () => {
			expect(await page.webBoxActions()).toEqual(['Click to load all web images']);
			expect(page.outsideRequests()).toEqual([]);
		});
		Then('the view shows {number} links', async (_ctx, count: number) => {
			expect(await page.shownLinks()).toBe(count);
		});
	});

	registerAllScenarios(feature, Rule);
});
