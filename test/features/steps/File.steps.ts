import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import {
	type EditedThroughHost,
	type OpenedAndClosed,
	type PostedTogether,
	type AnsweredEdits,
	answersKey,
	SECRET,
} from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations, readWindowObservations } from '../../support/observed';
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
let openedText: string;
let shownInWindow: string | undefined;
let savedBytes: string;
let answers: string;
let answered: AnsweredEdits;

const inLineEndings = (text: string, lineEndings: LineEndings) =>
	lineEndings === 'LF' ? text : text.replaceAll('\n', '\r\n');

/** The texts of `File.LineBreakKept` and `File.FrontMatterClosed` write a line end as `\n`, a space as `·` and a tab as `→`. */
const shownLines = (text: string) =>
	text.replaceAll('\\n', '\n').replaceAll('·', ' ').replaceAll('→', '\t');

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
				page = await openEditorPage(builtPageHtml());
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
		Given(
			'the formatted view was loaded again and received {string} of edit {any}',
			async (_ctx, text: string, number: string) => {
				example = `${text} loaded again`;
				page = await openEditorPage(builtPageHtml());
				await page.receive(`${text}\n`, Number(number));
			},
		);
		And('{string} was typed', async (_ctx, keys: string) => {
			await page!.type(keys);
			expect(await page!.editorText()).toContain(keys);
		});
		When('it receives the text {string} of edit {any}', async (_ctx, text: string, number: string) => {
			example += `, "${text}" of edit ${number} received`;
			await page!.receive(`${text}\n`, Number(number));
		});
		Then('the view still shows {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(text);
		});

		Given('the formatted view has received the lines {string}', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(`${shownLines(text)}\n`);
		});
		Given('the formatted view holds the lines {string}', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(`${shownLines(text)}\n`);
			expect(await page.editorText()).toBe(shownLines(text));
		});
		And('its first {number} characters are selected', async (_ctx, count: number) => {
			await page!.selectText(count);
		});
		const press = (key: string) => page!.press(key.replace('Ctrl', 'Control'));
		When('{string} is pressed at the end of the text', async (_ctx, key: string) => {
			await page!.press('Control+End');
			await press(key);
		});
		When('{string} is pressed', (_ctx, key: string) => press(key));
		And('{string} is pressed', (_ctx, key: string) => press(key));
		Then('the editor holds the lines {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(shownLines(text));
		});

		When('undo is pressed', async () => {
			await page!.press('Control+Z');
		});
		const nothingWasPosted = async () => {
			// A change is posted at once; this gives a late one the time to show.
			await new Promise((resolve) => setTimeout(resolve, 500));
			const changes = (await page!.postedMessages()).filter(({ type }) => type === 'webviewChanged');
			expect(changes).toEqual([]);
		};
		Then('nothing was posted', nothingWasPosted);
		And('nothing was posted', nothingWasPosted);

		Given(
			'the view remembers {string} and the document holds {string}',
			async (_ctx, remembered: string, held: string) => {
				page = await openEditorPage(builtPageHtml(), { text: `${remembered}\n` });
				await page.receive(`${held}\n`);
			},
		);

		Given('the formatted view has not received a text yet', async () => {
			page = await openEditorPage(builtPageHtml());
		});
		When('{string} is typed into it', async (_ctx, keys: string) => {
			await page!.type(keys);
		});
		And(
			'after {string} arrives, typing {string} posts {string}',
			async (_ctx, text: string, keys: string, wanted: string) => {
				await page!.receive(`${text}\n`);
				postedBefore = (await page!.postedMessages()).length;
				await page!.type(keys);
				expect(await firstPostedText()).toBe(wanted);
			},
		);

		const fileText = () => Buffer.from(savedBytes, 'base64').toString();
		Given('{string} was opened with the installed package', (_ctx, text: string) => {
			openedText = text;
			// Otherwise the window run does not type.
			expect(readWindowObservations().openedFromExplorer?.view).toBe('plain text');
		});
		When('{string} was typed at once and saved after a second', (_ctx, typedKeys: string) => {
			const seen = readWindowObservations().typedFast!;
			expect(seen).toMatchObject({ openedText, typedKeys });
			savedBytes = seen.bytesAfterSaving;
		});
		Then('the saved file holds {string}', (_ctx, wanted: string) => {
			expect(fileText()).toBe(`${wanted}\n`);
		});
		When('{string} was typed and saved at once', (_ctx, typedKeys: string) => {
			const seen = readWindowObservations().savedAtOnce!;
			expect(seen).toMatchObject({ openedText, typedKeys });
			shownInWindow = seen.shownText;
			savedBytes = seen.bytesAfterSecondSave;
		});
		Then('the view of the window shows {string}', (_ctx, wanted: string) => {
			expect(shownInWindow!.trim()).toBe(wanted);
		});
		And('after a second save the file holds {string}', (_ctx, wanted: string) => {
			expect(fileText()).toBe(`${wanted}\n`);
		});

		const typeInView = async (_ctx: unknown, keys: string) => {
			postedBefore = (await page!.postedMessages()).length;
			await page!.type(keys);
			// Without this, a keystroke that never reached the editor would look like a lost edit.
			expect(await page!.editorText()).toContain(keys);
		};
		When('{string} is typed in the formatted view', typeInView);
		And('{string} is typed in the formatted view', typeInView);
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

		When('the page posts a text equal to it', () => {
			expect(readObservations().postedEqual?.contentBefore).toBe(documentText);
		});
		Then('the document is not marked as changed', () => {
			expect(readObservations().postedEqual!.markedAsChanged).toBe(false);
		});

		Given('a document whose changes VS Code answers with {string}', (_ctx, wanted: string) => {
			answers = wanted;
		});
		When('the page posts a text for each answer {string}', (_ctx, timing: string) => {
			answered = readObservations().answeredEdits[answersKey(answers, timing)]!;
			expect(answered, `observation of ${answers}`).toBeDefined();
			// Without this, edits that never reached VS Code would look like silent ones.
			expect(answered.changesAsked).toBe(answers.split(', ').length);
		});
		Then('the user sees {any} error messages', (_ctx, count: string) => {
			expect(answered.errorMessages).toHaveLength(Number(count));
		});
		And('no error message names the text or the path of the document', () => {
			expect(answered.errorMessages.join('\n')).not.toContain(SECRET);
		});

		And('the document is saved', () => {
			expect(answered.sentAfterSave, 'texts sent after the save').toHaveLength(1);
		});
		Then('the view receives the text of edit {any} with this number', (_ctx, edit: string) => {
			// The probe numbers its texts from 0, the page its edits from 1.
			const text = `${SECRET} ${Number(edit) - 1}\n`;
			expect(answered.sentAfterSave).toEqual([{ text, edit: Number(edit) }]);
		});

		Given('the page posted {string} as edit 1 and was loaded again at once', (_ctx, text: string) => {
			expect(readObservations().loadedAgain?.postedText).toBe(text);
		});
		When('another document is saved before the edit is in the document', () => {
			// The probe checks the order and reports a failure of its own otherwise.
		});
		Then('the view receives only the text {string} of edit 1', (_ctx, text: string) => {
			expect(readObservations().loadedAgain!.sentTexts).toEqual([{ text: `${text}\n`, edit: 1 }]);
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
