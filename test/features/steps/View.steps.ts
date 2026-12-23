import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import type { ChangedOutside, OpenedAndClosed } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations, readWindowObservations } from '../../support/observed';
import { paragraphs } from '../../support/samples';
import type { Switch } from '../../window/observations';

const feature = await loadFeature('features/View.feature');

let fileName: string;
let opened: OpenedAndClosed;
let changed: ChangedOutside;
let page: EditorPage | undefined;
let typed: NonNullable<ReturnType<typeof readWindowObservations>['typed']>;
let switched: Switch | undefined;

/** A cell of an examples table holds `\n` as two characters. */
const lines = (cell: string) => cell.replaceAll('\\n', '\n');
/** The editors pad list markers and indents differently. */
const oneSpaced = (text: string) => text.replace(/ +/g, ' ');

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

		Given('a document with the line {string}, opened with the installed package', (_ctx, openedText: string) => {
			typed = readWindowObservations().typed!;
			expect(typed, 'observation of the typed edit').toMatchObject({ openedText });
		});
		When('{string} is typed at its end and saved', (_ctx, typedKeys: string) => {
			expect(typed).toMatchObject({ typedKeys });
		});
		Then('the formatted view showed the text {string}', (_ctx, text: string) => {
			expect(typed.shownText.trim()).toBe(text);
		});
		And('the toolbar had its styles', () => {
			expect(typed.toolbarDisplay).toBe('flex');
		});
		And('the file holds the line {string}', (_ctx, line: string) => {
			expect(Buffer.from(typed.bytesAfterSaving, 'base64').toString()).toBe(`${line}\n`);
		});

		let from: string;
		Given('the active view of a document is {string}', (_ctx, view: string) => {
			from = view;
		});
		When('the user switches with {string}', (_ctx, using: string) => {
			switched = readWindowObservations().switches.find((s) => s.from === from && s.with === using);
		});
		Then('the active view of the same document is {string}', (_ctx, view: string) => {
			expect(switched).toMatchObject({ to: view, activeFile: 'a.md' });
		});

		let openedView: string | undefined;
		When('{string} is opened from the Explorer', (_ctx, file: string) => {
			const seen = readWindowObservations().openedFromExplorer;
			expect(seen).toMatchObject({ file });
			openedView = seen!.view;
		});
		Then('it opens in the view {string}', (_ctx, view: string) => {
			expect(openedView).toBe(view);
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
			page = await openEditorPage(builtPageHtml());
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

		Given('the formatted view holds the Markdown {string}', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(`${lines(text)}\n`);
			expect(oneSpaced(await page.editorText())).toBe(oneSpaced(lines(text)));
		});
		And('the text {string} is selected', async (_ctx, text: string) => {
			await page!.selectText(text.length);
		});
		When('the shortcut {string} is pressed', async (_ctx, key: string) => {
			await page!.press(key.replace('Ctrl', 'Control'));
		});
		Then('the editor holds the Markdown {string}', async (_ctx, text: string) => {
			expect(oneSpaced(await page!.editorText())).toBe(oneSpaced(lines(text)));
		});
		And('the page has asked the host for a {string}', async (_ctx, type: string) => {
			expect(await page!.postedMessages()).toContainEqual({ type });
		});

		Given('the formatted view holds {number} paragraphs', async (_ctx, count: number) => {
			page = await openEditorPage(builtPageHtml());
			await page.receive('ab\n\n'.repeat(count));
		});
		When('the cursor is placed in the text', async () => {
			await page!.placeCursor(1);
		});
		When('the user goes to the end of the document by {string}', async (_ctx, way: string) => {
			await page!.placeCursor(0);
			if (way === 'scrolling') {
				await page!.scrollToEnd();
			} else {
				await page!.placeCursorAtEnd();
				if (way === 'Enter') await page!.press('Enter');
				await page!.type('c');
			}
		});
		Then('the logo is visible', async () => {
			const { logoTop, logoBottom, pageHeight } = await page!.logoAndLastLine();
			expect(logoTop).toBeGreaterThan(0);
			expect(logoBottom).toBeLessThanOrEqual(pageHeight);
		});
		And('the logo is below the last line', async () => {
			const { logoTop, lastLineBottom } = await page!.logoAndLastLine();
			expect(logoTop).toBeGreaterThanOrEqual(lastLineBottom);
		});
	});

	registerAllScenarios(feature, Rule);
});
