import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage, type ShownDiagram, type Theme } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';

const feature = await loadFeature('features/Diagram.feature');

let page: EditorPage;
/** The Markdown that the host sent to the view last. */
let markdown: string;

/** A cell of an examples table holds `\n` as two characters. */
const lines = (cell: string) => cell.replaceAll('\\n', '\n').replaceAll('~~~', '```');
const block = (source: string, language = 'plantuml') => `\`\`\`${language}\n${source}\n\`\`\`\n`;

async function open(text: string): Promise<void> {
	page = await openEditorPage(builtPageHtml());
	markdown = text;
	await page.receive(markdown);
}

/** When many tests run side by side, loading PlantUML takes longer than the usual second. A step may take 5. */
const PATIENCE = { timeout: 4000 };
const drawnTexts = async () => (await page.diagrams()).map(({ text }) => text);

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario, AfterAllScenarios }) => {
	AfterEachScenario(() => page.close());
	AfterAllScenarios(closeBrowser);

	defineSteps(({ Given, When, Then, And }) => {
		Given('the formatted view holds a block with the language {any} and the source {string}', (_ctx, language: string, source: string) =>
			open(block(lines(source), language)),
		);
		Given('the formatted view holds a diagram of the kind {any} with the source {string}', (_ctx, _kind: string, source: string) =>
			open(block(lines(source))),
		);
		Given('the formatted view holds a block {any}, written as {string}', (_ctx, _block: string, text: string) => open(`${lines(text)}\n`));

		Given('the formatted view holds a diagram that is {number} times as wide as the text', (_ctx, times: number) =>
			// A letter is about 7 pixels wide, and the window 1280.
			open(block(`Alice -> Bob: ${'wide '.repeat((times * 1280) / 35)}`)),
		);
		Given('the formatted view holds a diagram with {number} messages', (_ctx, count: number) =>
			open(block(Array.from({ length: count }, (_message, index) => `Alice -> Bob: message ${index + 1}`).join('\n'))),
		);
		Given('the formatted view shows a drawing in the theme {string}', async (_ctx, theme: Theme) => {
			page = await openEditorPage(builtPageHtml());
			await page.setTheme(theme);
			await page.receive(block('Alice -> Bob: Hi'));
			await expect.poll(drawnTexts, PATIENCE).toHaveLength(1);
		});
		When('the theme changes to {string}', (_ctx, theme: Theme) => page.setTheme(theme));
		When('another program changes {string} to {string}', (_ctx, before: string, after: string) =>
			page.receive(markdown.replace(before, after)),
		);

		const showsDrawing = async (_ctx: unknown, text: string) => {
			await expect.poll(drawnTexts, PATIENCE).toEqual([expect.stringMatching(new RegExp(`\\b${text}\\b`))]);
		};
		Then('the view shows a drawing with the text {string}', showsDrawing);
		And('the view shows a drawing with the text {string}', showsDrawing);
		Then('the drawing is as wide as the text', async () => {
			await expect.poll(() => page.diagrams(), PATIENCE).toHaveLength(1);
			const [{ width, room }] = (await page.diagrams()) as [ShownDiagram];
			expect(Math.abs(width - room)).toBeLessThan(2);
		});
		And('the drawing has kept its shape', async () => {
			const [{ width, height, shape }] = (await page.diagrams()) as [ShownDiagram];
			expect(width / height).toBeCloseTo(shape, 0);
		});
		And('the drawing is higher than {number} pixels', async (_ctx, pixels: number) => {
			expect((await page.diagrams())[0]!.height).toBeGreaterThan(pixels);
		});
		Then('the lines of the drawing are {any}', async (_ctx, wanted: string) => {
			await expect.poll(async () => (await page.diagrams()).map(({ lines: colour }) => colour), PATIENCE).toEqual([wanted]);
		});
		And('no drawing holds the text {string}', async (_ctx, text: string) => {
			expect((await drawnTexts()).join('\n')).not.toContain(text);
		});
		And('the view does not show the text {string} as source', async (_ctx, text: string) => {
			expect(await page.shownText()).not.toContain(text);
		});
		And('the view shows the text {string} as source', async (_ctx, text: string) => {
			expect(await page.shownText()).toContain(text);
		});
		And('the text of the file has not changed', async () => {
			expect(await page.editorText()).toBe(markdown);
			expect((await page.postedMessages()).filter(({ type }) => type === 'webviewChanged')).toEqual([]);
		});
		Then('PlantUML is not loaded', async () => {
			expect((await page.postedMessages()).filter(({ type }) => type === 'needEngine')).toEqual([]);
		});
		And('the view shows no drawing', async () => {
			// The view draws one after another. When a diagram that came later is there, the others would be too.
			await page.receive(`${block('A -> B: later')}\n${markdown}`);
			await expect.poll(drawnTexts, PATIENCE).toEqual([expect.stringContaining('later')]);
		});

		Given(
			'the formatted view shows a drawing between the lines {string} and {string}, with the source {string}',
			async (_ctx, above: string, below: string, source: string) => {
				await open(`${above}\n${block(lines(source))}${lines(below)}\n`);
				await expect.poll(drawnTexts, PATIENCE).toHaveLength(1);
			},
		);
		Given('the formatted view shows 2 drawings, one at the start and one at the end of the document', async () => {
			await open(`${block('A -> B: first')}\nBetween\n\n${block('A -> B: last').trimEnd()}`);
			await expect.poll(drawnTexts, PATIENCE).toHaveLength(2);
		});
		const cursorBefore = (_ctx: unknown, text: string) => page.setCursor(markdown.indexOf(text));
		And('the cursor is before {string}', cursorBefore);
		And('the user puts the cursor before {string}', cursorBefore);
		When('the user puts the cursor behind {string}', (_ctx, text: string) => page.setCursor(markdown.indexOf(text) + text.length));
		When('the user clicks on the drawing', () => page.clickDiagram());
		And('the user changes {string} to {string}', async (_ctx, before: string, after: string) => {
			await page.setCursor(markdown.indexOf(before));
			await page.extendSelection(before.length);
			await page.typeWhereTheFocusIs(after);
		});
		const press = (_ctx: unknown, key: string) => page.press(key);
		When('the user presses {string}', press);
		And('the user presses {string}', press);
		And('the user types {string}', (_ctx, keys: string) => page.typeWhereTheFocusIs(keys));
		When('the user selects the whole document', () => page.selectAll());
		When('the user selects the text from {string} to {string}', async (_ctx, first: string, last: string) => {
			await page.setCursor(markdown.indexOf(last) + last.length, markdown.indexOf(first));
		});
		When('the view loses the focus', () => page.loseFocus());

		Then('the view shows the source', async () => {
			expect(await page.diagrams()).toEqual([]);
			expect(await page.shownText()).toContain('Alice -> Bob');
		});
		Then('the view still shows both drawings', async () => {
			expect(await page.selectedMarkdown()).toBe(markdown);
			expect(await page.diagrams()).toHaveLength(2);
		});
		Then('the view still shows the drawing', async () => {
			expect(await page.diagrams()).toHaveLength(1);
		});
		And('the cursor is directly before {string}', async (_ctx, text: string) => {
			await page.typeWhereTheFocusIs('^');
			expect(await page.editorText()).toBe(markdown.replace(text, `^${text}`));
		});
		And('the text of the file is as at the start', async () => {
			expect(await page.editorText()).toBe(markdown);
		});
		And('the cursor is in the source', async () => {
			await page.typeWhereTheFocusIs('^');
			expect(await page.editorText()).toMatch(/```plantuml\n[^`]*\^[^`]*\n```/);
		});
		Then('the text of the file begins with {string}', async (_ctx, start: string) => {
			expect((await page.editorText()).slice(0, start.length + 1)).toBe(`${start}\n`);
		});
	});

	registerAllScenarios(feature, Rule);
});
