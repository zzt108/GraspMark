import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import { CONTROL_LINE, type LoggedAction, type LoggedActions } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations } from '../../support/observed';

const feature = await loadFeature('features/Privacy.feature');

const RULE_ID = 'Privacy.NoDocumentTextInLogs';
const TYPED = 'x';

/**
 * Does the actions up to the wanted one in the page and returns what was logged during that one.
 * After a save the host sends the saved text again.
 */
async function pageLinesOf(page: EditorPage, text: string, wanted: LoggedAction): Promise<string[]> {
	const actions: [LoggedAction, () => Promise<void>][] = [
		['open', () => page.receive(`${text}\n`)],
		['edit', () => page.type(TYPED)],
		['save', async () => page.receive(`${await page.editorText()}\n`)],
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

/** The fixed beginning of a log line: its first argument, up to the document's text. */
const beginningOf = (line: string, text: string) => line.split('\t')[0]!.split(text)[0]!.trim();

let observed: LoggedActions;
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
		Given('a document with the text {string}', (_ctx, text: string) => {
			documentText = text;
			observed = readObservations().loggedActions!;
			expect(observed.textWhenOpened).toBe(`${text}\n`);
			expect(observed.textAfterEdit, 'the edit reached the document').toBe(`${text}${TYPED}\n`);
		});
		When('the user does {string} in the formatted view', async (_ctx, name: LoggedAction) => {
			action = name;
			hostLines = observed.logLines[action];
			page = await openEditorPage(readObservations().pageHtml);
			pageLines = await pageLinesOf(page, documentText, action);
			expect(await page.editorText()).toContain(documentText);
		});
		// Not `toContain`: a failure would print the captured lines.
		Then('a harmless log line was captured on both sides', () => {
			expect(pageLines.includes(CONTROL_LINE), 'control line of the page').toBe(true);
			expect(hostLines.includes(CONTROL_LINE), 'control line of VS Code').toBe(true);
		});
		And('no log line contains the text {string}', (_ctx, text: string) => {
			const beginnings = [...pageLines, ...hostLines]
				.filter((line) => line.includes(text))
				.map((line) => beginningOf(line, text));
			const result = [...new Set(beginnings)].sort().join(', ');
			expectOrKnownFailure(RULE_ID, action, result || 'no log line', 'no log line');
		});
	});

	registerAllScenarios(feature, Rule);
});
