import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage, type Part } from '../../browser/editorPage';
import { CONTROL_LINE, type LoggedAction, type LoggedActions } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { readObservations } from '../../support/observed';

const feature = await loadFeature('features/Privacy.feature');

const TYPED = 'x';

/**
 * Does the actions up to the wanted one in the page and returns what was logged during that one.
 * A save sends nothing to the page; by then the host has reported that the edit is written.
 */
async function pageLinesOf(page: EditorPage, text: string, wanted: LoggedAction): Promise<string[]> {
	const actions: [LoggedAction, () => Promise<void>][] = [
		['open', () => page.receive(`${text}\n`)],
		['edit', () => page.type(TYPED)],
		['save', () => page.confirmWritten()],
		// The page gets nothing when the plain-text editor is scrolled.
		['scroll', async () => { /* nothing happens in the page */ }],
	];
	let firstLine = 0;
	for (const [action, perform] of actions) {
		await perform();
		await page.log(CONTROL_LINE);
		const lines = await page.logLines();
		if (action === wanted) return lines.slice(firstLine);
		firstLine = lines.length;
	}
	throw new Error(`Unknown action: ${wanted}`);
}

let observed: LoggedActions;
let content: string;
let page: EditorPage | undefined;
let documentText: string;
let action: LoggedAction;
let pageLines: string[];
let hostLines: string[];

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario, AfterAllScenarios }) => {
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined;
	});
	AfterAllScenarios(closeBrowser);

	defineSteps(({ Given, When, Then, And }) => {
		Given('a document that holds {string}', (_ctx, text: string) => {
			content = text;
		});
		When('it is shown in the formatted view', async () => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(`${content}\n`);
			// Time for an image or a font to be asked for.
			await new Promise((resolve) => setTimeout(resolve, 500));
		});
		Then('no request left the page', () => {
			expect(page!.outsideRequests()).toEqual([]);
		});
		And('the view posted no change', async () => {
			const changes = (await page!.postedMessages()).filter(({ type }) => type === 'webviewChanged');
			expect(changes).toEqual([]);
		});

		Given('a document with {string} in every kind of block', (_ctx, word: string) => {
			documentText = ['---', `t: ${word}`, '---', `# ${word}`, `- ${word}`, `**${word}** [${word}](u)`, '',
				`|${word}|b|`, '|-|-|', `|c|${word}|`].join('\n');
			hostLines = [];
		});
		When('the view shows it while {any} fails', async (_ctx, part: Part) => {
			page = await openEditorPage(builtPageHtml());
			await page.breakPart(part, documentText);
			await page.receive(`${documentText}\n`);
			// The last part runs only when a change is posted.
			await page.type(TYPED);
			pageLines = await page.logLines();
		});
		Then('the page logged {string}', (_ctx, line: string) => {
			// Without this, a part that never failed would pass. Compared as a whole: nothing else is printed.
			expect(pageLines.includes(line), `the line "${line}"`).toBe(true);
		});
		Given('a document with the text {string}', (_ctx, text: string) => {
			documentText = text;
			observed = readObservations().loggedActions!;
			expect(observed.textWhenOpened).toBe(`${text}\n`);
			expect(observed.textAfterEdit, 'the edit reached the document').toBe(`${text}${TYPED}\n`);
		});
		When('the user does {string} in the formatted view', async (_ctx, name: LoggedAction) => {
			action = name;
			hostLines = observed.logLines[action];
			page = await openEditorPage(builtPageHtml());
			pageLines = await pageLinesOf(page, documentText, action);
			expect(await page.editorText()).toContain(documentText);
		});
		// Not `toContain`: a failure would print the captured lines.
		Then('a harmless log line was captured on both sides', () => {
			expect(pageLines.includes(CONTROL_LINE), 'control line of the page').toBe(true);
			expect(hostLines.includes(CONTROL_LINE), 'control line of VS Code').toBe(true);
		});
		And('no log line contains the text {string}', (_ctx, text: string) => {
			// Counted, not printed: a failure must not show the captured lines.
			const lines = [...pageLines, ...hostLines].filter((line) => line.includes(text));
			expect(lines.length, `log lines with the text during ${action ?? "the failure"}`).toBe(0);
		});
	});

	registerAllScenarios(feature, Rule);
});
