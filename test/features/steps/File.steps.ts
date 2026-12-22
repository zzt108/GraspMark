import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import type { EditedThroughHost, OpenedAndClosed, PostedTogether } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations } from '../../support/observed';
import { type LineEndings, paragraphs, sampleBytes } from '../../support/samples';

const feature = await loadFeature('features/File.feature');

const POST_LIMIT_MS = 1000;
const NO_MESSAGE = 'no message';

/** The kinds of line endings that a text contains. */
const lineEndingsIn = (text: string) =>
	[...new Set(text.match(/\r\n|\r|\n/g))].map((end) => ({ '\n': 'LF', '\r\n': 'CRLF' })[end] ?? 'CR');

/** Latin-1 maps every byte to one character, so equal strings mean equal bytes. */
const exact = (bytes: Buffer) => bytes.toString('latin1');

let sample: { name: string; lineEndings: LineEndings };
let opened: OpenedAndClosed;
/** The exact text of the document before the edit. */
let documentText: string;
let edited: EditedThroughHost;
let together: PostedTogether;
let page: EditorPage | undefined;
let shownText: string;
let example: string;
let postedBefore: number;

const inLineEndings = (text: string, lineEndings: LineEndings) =>
	lineEndings === 'LF' ? text : text.replaceAll('\n', '\r\n');

/** The observation of exactly this edit; the probe has its own copy of the texts. */
function readEdited(isPostedText: (text: string) => boolean): EditedThroughHost {
	const result = Object.values(readObservations().editedThroughHost).find(
		(edit) => edit.contentBefore === documentText && isPostedText(edit.postedText),
	)!;
	expect(result, `observation of this edit of ${JSON.stringify(documentText)}`).toBeDefined();
	expect(result.documentChanged, 'the document changed').toBe(true);
	return result;
}

/** The text of the first new `webviewChanged` message, or "no message" when none arrives in time. */
async function firstPostedText(): Promise<string> {
	const end = Date.now() + POST_LIMIT_MS;
	do {
		const messages = (await page!.postedMessages()).slice(postedBefore);
		const message = messages.find(({ type }) => type === 'webviewChanged');
		if (message) return message.text!;
		await new Promise((resolve) => setTimeout(resolve, 50));
	} while (Date.now() < end);
	return NO_MESSAGE;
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
				if (!['with', 'without'].includes(withOrWithout)) {
					throw new Error(`Neither with nor without: ${withOrWithout}`);
				}
				shownText = withOrWithout === 'with' ? `${text}\n` : text;
				example = `${text} ${withOrWithout} final newline`;
				page = await openEditorPage(readObservations().pageHtml);
				await page.receive(shownText);
				expect(await page.editorText()).toBe(text);
			},
		);
		And(
			'after {any} saves the view has received the same text again',
			async (_ctx, saves: string) => {
				if (!/^\d+$/.test(saves)) throw new Error(`Not a number of saves: ${saves}`);
				example += `, same text received again after ${saves} saves`;
				for (let i = 0; i < Number(saves); i++) await page!.receive(shownText);
			},
		);
		And(
			'{string} was typed after {string} and the saved text has arrived',
			async (_ctx, keys: string, before: string) => {
				example += `, "${keys}" typed after "${before}" and saved`;
				await page!.placeCursor(before.length);
				await page!.type(keys);
				const typed = shownText.replace(before, before + keys);
				expect(`${await page!.editorText()}\n`).toBe(typed);
				await page!.receive(typed);
			},
		);
		When('{string} is typed in the formatted view', async (_ctx, keys: string) => {
			postedBefore = (await page!.postedMessages()).length;
			await page!.type(keys);
			// Without this, a keystroke that never reached the editor would look like a lost edit.
			expect(await page!.editorText()).toContain(keys);
		});
		Then('the page posts the text {string} with this keystroke', async (_ctx, wanted: string) => {
			let result = await firstPostedText();
			if (result === NO_MESSAGE) {
				// Today the lost edit arrives with the next one; it must not get worse unnoticed.
				await page!.type('+');
				result += `, after one more keystroke: ${await firstPostedText()}`;
			}
			expectOrKnownFailure('File.EditReachesFile', example, result, wanted);
		});
		When('the page posts the text {string}', (_ctx, posted: string) => {
			edited = readEdited((text) => text === posted);
		});
		Then('the document has the line {string}', (_ctx, line: string) => {
			expect(edited.documentText.split('\n')).toContain(line);
		});

		When(
			'the page posts {string} and {string} directly after each other',
			(_ctx, first: string, second: string) => {
				together = readObservations().postedTogether!;
				expect(together.contentBefore).toBe(documentText);
				expect(together.postedTexts).toEqual([first, second]);
			},
		);
		Then('the document holds the last text {string}', (_ctx, wanted: string) => {
			const [text, end] = [together.documentText, `${wanted}\n`];
			expectOrKnownFailure('File.EditReachesFile', 'two texts posted together', text, end);
		});

		Given(
			'the document {string} with {string} line endings',
			(_ctx, text: string, lineEndings: LineEndings) => {
				documentText = inLineEndings(`${paragraphs(text)}\n`, lineEndings);
			},
		);
		When(
			'the page posts its text with the added line {string} and the document is saved',
			(_ctx, line: string) => {
				edited = readEdited((text) => text.split('\n').includes(line));
			},
		);
		Then(
			'the file holds {string} with {string} line endings',
			(_ctx, text: string, lineEndings: LineEndings) => {
				expect(exact(Buffer.from(edited.bytesAfterSaving, 'base64'))).toBe(
					inLineEndings(`${paragraphs(text)}\n`, lineEndings),
				);
			},
		);
		And('the page received only {string} line endings', (_ctx, lineEndings: LineEndings) => {
			expect(lineEndingsIn(edited.textsSentToPage.join(''))).toEqual([lineEndings]);
		});
	});

	registerAllScenarios(feature, Rule);
});
