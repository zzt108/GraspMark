import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect, vi } from 'vitest';
import { SEND_SIGN } from '../../../src/doneBox';
import { STEP_SIGNS } from '../../../src/guidedSteps';
import { PAUSED } from '../../../src/stateLine';
import { closeBrowser, type EditorPage, openEditorPage, type Theme } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { readWindowObservations } from '../../support/observed';
import { QuestionFile } from '../../support/questionFile';

const feature = await loadFeature('features/GuidedStep.feature');

const answers = (ok: string, other: string) => `- [${ok}] OK OK-SIGN\n- [${other}] Something else OTHER-SIGN`;

const SHORT: [string, string][] = [
	['\\n', '\n'],
	['NO-ANSWER', answers(' ', ' ')],
	['ANSWER-OK', answers('x', ' ')],
	['ANSWER-OTHER', answers(' ', 'x')],
	['FINDING', '- [x] It works CHECKED-SIGN'],
	['OK-SIGN', STEP_SIGNS.ok],
	['OTHER-SIGN', STEP_SIGNS.other],
	['CHECKED-SIGN', STEP_SIGNS.checked],
	['SEEN-SIGN', STEP_SIGNS.expect],
	['SEND-SIGN', SEND_SIGN],
	['READ\n', '> ✅ **ANSWERS READ.**\n'],
	['PAUSED\n', `${PAUSED}\n`],
];
const textOf = (written: string) => SHORT.reduce((text, [short, long]) => text.replaceAll(short, long), written);

/** More lines than the window shows. */
const LONG_REMARK = 'line\n\n'.repeat(30);
const LONG_STEPS: Record<string, string> = {
	'': 'NO-ANSWER',
	'checked by Claude': 'FINDING\nNO-ANSWER',
	answered: 'ANSWER-OK',
};

/** The colours of VS Code's themes "Light Modern" and "Dark Modern". */
const THEMES: Record<string, Record<string, string>> = {
	light: {
		'editor-background': '#ffffff',
		'editor-foreground': '#3b3b3b',
		'button-background': '#005fb8',
		'button-foreground': '#ffffff',
		'button-secondaryBackground': '#e5e5e5',
		'button-secondaryForeground': '#3b3b3b',
		descriptionForeground: '#3b3b3b',
	},
	dark: {
		'editor-background': '#1f1f1f',
		'editor-foreground': '#cccccc',
		'button-background': '#0078d4',
		'button-foreground': '#ffffff',
		'button-secondaryBackground': '#313131',
		'button-secondaryForeground': '#cccccc',
		descriptionForeground: '#9d9d9d',
	},
};

const partsOf = (colour: string) =>
	colour.startsWith('#') ? colour.match(/[0-9a-f]{2}/g)!.map((part) => parseInt(part, 16)) : colour.match(/[\d.]+/g)!.map(Number);

/** As the Web Content Accessibility Guidelines define it. */
function contrast(one: string, other: string): number {
	const [dark, light] = [one, other]
		.map((colour) => {
			const parts = partsOf(colour);
			expect(parts, `${colour} lets nothing through`).toHaveLength(3);
			const [red, green, blue] = parts.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
			return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05;
		})
		.sort((a, b) => a - b);
	return light! / dark!;
}

const REACT_LIMIT = { timeout: 5000 };
/** For something that should not happen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

let file: QuestionFile;
let page: EditorPage;
let theme: string;

async function openView(): Promise<void> {
	page = await openEditorPage(builtPageHtml(), undefined, [], file.connect);
	await expect.poll(() => page.editorText(), REACT_LIMIT).toBe(file.text);
}

async function open(text: string): Promise<void> {
	file = new QuestionFile(text);
	await openView();
	await settle();
}

const shownButtons = async () =>
	(await page.stepButtons())
		.map(({ heading, buttons }) => `${heading}: ${buttons.map(({ name, isPressed }) => (isPressed ? `${name} (pressed)` : name)).join(', ')}`)
		.join('; ');

async function expectFile(text: string): Promise<void> {
	await expect.poll(() => file.onDisk, REACT_LIMIT).toBe(text);
	await settle();
	expect(file.onDisk).toBe(text);
	expect(file.text).toBe(text);
	expect(await page.editorText()).toBe(text);
	expect(file.errors).toEqual([]);
}

/** What changes the text at the moment of the click. */
const MEANWHILE: Record<string, (click: () => Promise<void>, text: string) => Promise<void>> = {
	async 'another editor'(click, text) {
		file.hold();
		await click();
		// The answer is on its way, and VS Code drops it because of the other change.
		await expect.poll(() => file.waiting, REACT_LIMIT).toBe(1);
		file.change(text);
		file.goOn('all');
	},
	async 'another program'(click, text) {
		file.hold();
		await click();
		await expect.poll(() => file.waiting, REACT_LIMIT).toBe(1);
		file.writeOnDisk(text);
		file.goOn('all');
	},
	async 'another program, not noticed by VS Code yet'(click, text) {
		file.watcherIsSilent = true;
		file.loadsLate = true;
		file.writeOnDisk(text);
		await click();
	},
};

const seenInWindow = () => {
	const { guidedStep } = readWindowObservations();
	expect(guidedStep, 'observation of the manual check').toBeDefined();
	return guidedStep!;
};

vi.setConfig({ testTimeout: 30_000 });

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	AfterEachScenario(() => page?.close());

	defineSteps(({ Given, When, Then, And }) => {
		Given('a file with {string} is open', (_ctx, text: string) => open(textOf(text)));
		Given('a file with the long steps {string} is open', (_ctx, steps: string) =>
			open(
				steps
					.split(', ')
					.map((step) => {
						const [, heading, state] = /^(\S+) ?(.*)$/.exec(step)!;
						return textOf(`## ${heading}\n\n${LONG_STEPS[state!]}\n\n${LONG_REMARK}`);
					})
					.join(''),
			),
		);

		for (const Step of [When, And]) {
			Step('the button {string} of the step {string} is clicked', (_ctx, name: string, heading: string) => page.clickStepButton(heading, name));
		}
		When('the button {string} of the step {string} is clicked again', (_ctx, name: string, heading: string) => page.clickStepButton(heading, name));
		When('the button {string} of the step {string} is clicked twice at once', (_ctx, name: string, heading: string) =>
			page.clickStepButton(heading, name, 2),
		);
		When('the button {string} has the focus and the {string} key is pressed', (_ctx, name: string, key: string) => page.pressOnButton(name, key));
		When('the cursor moves to {string}', (_ctx, text: string) => page.setCursor(file.text.indexOf(text)));
		When('the theme changes to {string}', async (_ctx, name: string) => {
			theme = name;
			await page.setTheme(name as Theme);
			for (const [variable, colour] of Object.entries(THEMES[name]!)) await page.setThemeColour(`--vscode-${variable}`, colour);
		});
		When('the done box is clicked', () => page.clickFirstCheckbox());
		When('"Send" is pressed', () => page.clickSendBar('Send'));
		And('{number} seconds pass', async (_ctx, seconds: number) => {
			await settle();
			await page.passTime(seconds * 1000);
		});
		When('Ctrl+Z is pressed', () => page.press('Control+z'));
		When('another program writes {string} into the file', async (_ctx, text: string) => {
			file.writeOnDisk(textOf(text));
			await expect.poll(() => page.editorText(), REACT_LIMIT).toBe(textOf(text));
			await settle();
		});
		When('{string} changes "Text" to "New text" at the moment of a click on "OK"', (_ctx, who: string) =>
			MEANWHILE[who]!(() => page.clickStepButton('One', 'OK'), file.text.replace('Text', 'New text')),
		);
		And('the view is closed and opened again', async () => {
			await expect.poll(() => file.text, REACT_LIMIT).toBe(await page.editorText());
			await page.close();
			await openView();
		});
		And('the keyboard types {string}', (_ctx, keys: string) => page.typeWhereTheFocusIs(keys));

		Then('the steps have the buttons {string}', async (_ctx, buttons: string) => expect(await shownButtons()).toBe(buttons));
		Then('no step has a button', async () => expect(await shownButtons()).toBe(''));
		And('the view shows no sign and no tick box', async () => {
			expect(await page.shownText()).not.toMatch(/graspmark|\[/);
			expect(await page.tickBoxes()).toBe(0);
		});
		And('the view shows {any} tick boxes', async (_ctx, count: string) => expect(await page.tickBoxes()).toBe(Number(count)));
		const showsText = async (_ctx: unknown, text: string) => expect(await page.shownText()).toContain(text);
		And('the view shows {string}', showsText);
		And('the view still shows {string}', showsText);
		And('nothing was saved, and the document holds {string}', async (_ctx, text: string) => {
			await expect.poll(() => file.text, REACT_LIMIT).toBe(textOf(text));
			await settle();
			expect(file.saves).toBe(0);
			expect(file.text).toBe(textOf(text));
		});
		Then('the text of each button has a contrast of at least {any} to 1 with the button', async (_ctx, least: string) => {
			const [row] = await page.stepButtons();
			expect(row!.buttons).toHaveLength(2);
			for (const { colour, background } of row!.buttons) expect(contrast(colour, background)).toBeGreaterThanOrEqual(Number(least));
		});
		And('the edge of each button has a contrast of at least {any} to 1 with the page', async (_ctx, least: string) => {
			const [row] = await page.stepButtons();
			for (const { edge } of row!.buttons) expect(contrast(edge, THEMES[theme]!['editor-background']!)).toBeGreaterThanOrEqual(Number(least));
		});
		for (const Step of [Then, And]) Step('the file holds {string}', (_ctx, text: string) => expectFile(textOf(text)));
		Then('the document holds {string}', async (_ctx, text: string) => {
			await expect.poll(() => file.text, REACT_LIMIT).toBe(textOf(text));
		});
		Then('the bar says {string}', async (_ctx, text: string) => {
			await expect.poll(async () => {
				await page.passTime(100);
				return (await page.sendBar())?.text;
			}, REACT_LIMIT).toBe(text);
		});
		Then('of the headings only {string} is in view', async (_ctx, heading: string) => {
			await settle();
			expect(await page.headingsInView()).toEqual([heading]);
		});

		// Seen once in VS Code, before the tests; see `answerStep` in `realVsCode.ts`.
		Given('a manual check with {string} line ends in VS Code', () => undefined);
		When('"OK" is clicked in its first step', () => undefined);
		Then('the file on the disk has the tick, and every other byte is as before', () => {
			const { before, after } = seenInWindow();
			expect(before).toContain('\r\n');
			expect(after).toBe(before.replace('- [ ] OK', '- [x] OK'));
		});
		And('VS Code shows no unsaved changes', () => expect(seenInWindow().isUnsaved).toBe(false));
	});

	registerAllScenarios(feature, Rule);
});
