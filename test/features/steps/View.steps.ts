import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import type { ChangedOutside, OpenedAndClosed } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations } from '../../support/observed';
import { paragraphs } from '../../support/samples';

const feature = await loadFeature('features/View.feature');

let fileName: string;
let opened: OpenedAndClosed;
let changed: ChangedOutside;
let page: EditorPage | undefined;

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario, AfterAllScenarios }) => {
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined;
	});
	AfterAllScenarios(closeBrowser);

	defineSteps(({ Given, When, Then, And }) => {
		Given('the sample {string} with {string} line endings', (_ctx, sample: string, eol: string) => {
			fileName = `${sample}-${eol}.md`;
		});
		When('it is opened in the formatted view', () => {
			opened = readObservations().openedAndClosed[fileName]!;
			expect(opened, `observation of ${fileName}`).toBeDefined();
		});
		Then('the tab of the formatted view is open', () => {
			expect(opened.formattedViewOpen).toBe(true);
		});
		And('the page has reported ready', () => {
			expect(opened.pageReady).toBe(true);
		});

		Given('a document with the line {string}, open in the formatted view', (_ctx, line: string) => {
			changed = readObservations().changedOutside!;
			expect(changed.textsWhenOpened).toEqual([`${line}\n`]);
		});
		When('the line {string} is added to the document without saving', (_ctx, line: string) => {
			expect(changed.documentText).toBe(`${changed.textsWhenOpened[0]}${line}\n`);
		});
		Then('the page receives the new text within one second', () => {
			expectOrKnownFailure(
				'View.OutsideChangeShown',
				'a line is added without saving',
				// Today it arrives after a save; it must not get worse unnoticed.
				changed.textsAfterChange.at(-1) ??
					`no message, after a save: ${changed.textsAfterSave.at(-1) ?? 'no message'}`,
				changed.documentText,
			);
		});

		Given('the formatted view shows the paragraphs {string}', async (_ctx, text: string) => {
			page = await openEditorPage(readObservations().pageHtml);
			await page.receive(`${paragraphs(text)}\n`);
			await page.placeCursor(paragraphs(text).length);
			expect(await page.editorText()).toBe(paragraphs(text));
		});
		When('it receives the changed paragraphs {string}', async (_ctx, text: string) => {
			await page!.receive(`${paragraphs(text)}\n`);
		});
		Then('it shows the paragraphs {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(paragraphs(text));
		});
	});

	registerAllScenarios(feature, Rule);
});
