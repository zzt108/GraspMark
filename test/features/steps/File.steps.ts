import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import type { EditedThroughHost, OpenedAndClosed } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations } from '../../support/observed';
import { type LineEndings, sampleBytes } from '../../support/samples';

const feature = await loadFeature('features/File.feature');

const POST_LIMIT_MS = 1000;

/** The kinds of line endings that a text contains. */
const lineEndingsIn = (text: string) =>
	[...new Set(text.match(/\r\n|\r|\n/g))].map((end) => ({ '\n': 'LF', '\r\n': 'CRLF' })[end] ?? 'CR');

/** Latin-1 maps every byte to one character, so equal strings mean equal bytes. */
const exact = (bytes: Buffer) => bytes.toString('latin1');

let sample: { name: string; lineEndings: LineEndings };
let opened: OpenedAndClosed;
let document: { name: string; lineEndings: LineEndings };
let edited: EditedThroughHost;
let savedText: string;
let page: EditorPage | undefined;
let shownText: string;
let example: string;
let postedBefore: number;

function readEdited(): EditedThroughHost {
	const fileName = `${document.name}-${document.lineEndings}.md`;
	const result = readObservations().editedThroughHost[fileName]!;
	expect(result, `observation of ${fileName}`).toBeDefined();
	expect(result.documentChanged, 'the document changed').toBe(true);
	return result;
}

/** The text of the first new `webviewChanged` message, or "no message" when none arrives in time. */
async function firstPostedText(editorPage: EditorPage): Promise<string> {
	const end = Date.now() + POST_LIMIT_MS;
	do {
		const messages = (await editorPage.postedMessages()).slice(postedBefore);
		const message = messages.find(({ type }) => type === 'webviewChanged');
		if (message) return message.text!;
		await new Promise((resolve) => setTimeout(resolve, 50));
	} while (Date.now() < end);
	return 'no message';
}

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario, AfterAllScenarios }) => {
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined;
	});
	AfterAllScenarios(closeBrowser);

	defineSteps(({ Given, When, Then, And }) => {
		Given(
			'the sample {string} with {string} line endings',
			(_ctx, name: string, lineEndings: LineEndings) => {
				sample = { name, lineEndings };
			},
		);
		When('it is opened in the formatted view and closed without editing', () => {
			const fileName = `${sample.name}-${sample.lineEndings}.md`;
			opened = readObservations().openedAndClosed[fileName]!;
			expect(opened, `observation of ${fileName}`).toBeDefined();
			// Without a ready page nothing was opened, so nothing could go wrong.
			expect(opened.pageReady, 'the page reported ready').toBe(true);
		});
		Then('the document was not marked as changed', () => {
			expect(opened.markedAsChanged).toBe(false);
		});
		And('the file has the same bytes as before', () => {
			expect(exact(Buffer.from(opened.bytesAfterClosing, 'base64'))).toBe(
				exact(sampleBytes(sample.name, sample.lineEndings)),
			);
		});

		Given(
			'the formatted view shows {string} {any} final newline',
			async (_ctx, text: string, withOrWithout: string) => {
				shownText = withOrWithout === 'with' ? `${text}\n` : text;
				example = `${text} ${withOrWithout} final newline`;
				page = await openEditorPage();
				await page.receive(shownText);
				expect(await page.editorText()).toBe(text);
			},
		);
		And(
			'after {any} saves the view has received the same text again',
			async (_ctx, saves: string) => {
				example += `, same text received again after ${saves} saves`;
				for (let i = 0; i < Number(saves); i++) await page!.receive(shownText);
			},
		);
		When('{string} is typed in the formatted view', async (_ctx, keys: string) => {
			postedBefore = (await page!.postedMessages()).length;
			await page!.type(keys);
			// Without this, a keystroke that never reached the editor would look like a lost edit.
			expect(await page!.editorText()).toContain(keys);
		});
		Then('the page posts the text {string} with this keystroke', async (_ctx, wanted: string) => {
			expectOrKnownFailure('File.EditReachesFile', example, await firstPostedText(page!), wanted);
		});
		When('the page posts the text {string}', () => {
			edited = readEdited();
		});
		Then('the document has the line {string}', (_ctx, line: string) => {
			expect(edited.documentText.split('\n')).toContain(line);
		});

		Given(
			'the document {string} with {string} line endings',
			(_ctx, name: string, lineEndings: LineEndings) => {
				document = { name, lineEndings };
			},
		);
		When(
			'the page posts its text with the added line {string} and the document is saved',
			() => {
				edited = readEdited();
				savedText = Buffer.from(edited.bytesAfterSaving, 'base64').toString('utf8');
			},
		);
		Then('the file contains the line {string}', (_ctx, line: string) => {
			expect(savedText.split(/\r\n|\r|\n/)).toContain(line);
		});
		And('every line of the file ends with {string}', (_ctx, lineEndings: LineEndings) => {
			expect(lineEndingsIn(savedText)).toEqual([lineEndings]);
		});
		And('the page received only {string} line endings', (_ctx, lineEndings: LineEndings) => {
			expect(lineEndingsIn(edited.textsSentToPage.join(''))).toEqual([lineEndings]);
		});
	});

	registerAllScenarios(feature, Rule);
});
