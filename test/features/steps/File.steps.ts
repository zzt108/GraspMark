import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect, vi } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import {
	type EditedThroughHost,
	type EditedUnaware,
	type OpenedAgain,
	type WrittenByProgram,
	type OpenedAndClosed,
	type PostedTogether,
	type AnsweredEdits,
	answersKey,
	SECRET,
} from '../../probe/observations';
import type { JoinedFile } from '../../window/observations';
import { SEND_SIGN } from '../../../src/doneBox';
import { OLD_TIME, wait } from '../../../src/fileOnDisk';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { MIXED_DOCUMENT } from '../../support/mixedDocument';
import { ACTIONS, damageOf, placesOfLines, type Damage } from '../../support/sweep';
import { expectOrKnownFailure } from '../../support/knownFailures';
import { readObservations, readWindowObservations } from '../../support/observed';
import { QuestionFile } from '../../support/questionFile';
import { type LineEndings, pageTextOf, paragraphs, sampleBytes } from '../../support/samples';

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
/** A file that is open in the page, and in the second one if there is one. */
let file: QuestionFile;
let secondPage: EditorPage | undefined;
let lastSave: Promise<boolean> | undefined;
let timeBefore: number;
let shownText: string;
/** What the texts of the current page end with. */
let finalNewline: string;
let example: string;
let postedBefore: number;
let openedText: string;
let shownInWindow: string | undefined;
let savedBytes: string;
let answers: string;
let answered: AnsweredEdits;
let shownErrors: string[];
let list: { items: string[]; sign: string; lineEndings: LineEndings };
let sampleText: string;

/** A text of a file, whose last line has a line end. */
const lineEnded = (text: string) => `${shownLines(text).replaceAll('SIGN', SEND_SIGN)}\n`;
const CAN_MERGE = { text: 'The file has other text than this view. "Merge" keeps the lines of both.', button: 'Merge' };
const UNREADABLE = {
	text: 'The file has newer text that Graspmark cannot read. Copy your changes, then run "File: Revert File" to see it.',
	button: '',
};
/** Until the page, the host and the stand-in for VS Code have told each other everything. */
const REACT_LIMIT = { timeout: 5000 };

async function openFile(onDisk: string, text = onDisk, writtenBefore?: string): Promise<void> {
	file = new QuestionFile(lineEnded(onDisk), lineEnded(text), writtenBefore && lineEnded(writtenBefore));
	page = await openFilePage();
}
async function openFilePage(): Promise<EditorPage> {
	const opened = await openEditorPage(builtPageHtml(), undefined, [], file.connect);
	await expect.poll(() => opened.editorText(), REACT_LIMIT).toBe(file.text);
	return opened;
}
/** Not only in the view: the next step may need the letters in the document. */
async function typeBehind(keys: string, line: string): Promise<void> {
	await page!.setCursor(file.text.indexOf(line) + line.length);
	await page!.type(keys);
	await expect.poll(() => file.text, REACT_LIMIT).toContain(line + keys);
}
/** The view and the document have the text, and it stays so. */
async function viewShows(text: string): Promise<void> {
	await expect.poll(async () => [file.text, await page!.editorText()], REACT_LIMIT).toEqual([text, text]);
	await wait(300);
	expect([file.text, await page!.editorText()]).toEqual([text, text]);
}

const inLineEndings = (text: string, lineEndings: LineEndings) =>
	lineEndings === 'LF' ? text : text.replaceAll('\n', '\r\n');

/** The texts of `File.LineBreakKept` write a line end as `\n`, a space as `·` and a tab as `→`. */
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

// A sweep goes over every place of a document, which takes a while.
vi.setConfig({ testTimeout: 90_000 });

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	AfterEachScenario(async () => {
		await page?.close();
		await secondPage?.close();
		page = secondPage = lastSave = undefined;
	});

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
				finalNewline = withOrWithout === 'with' ? '\n' : '';
				shownText = text + finalNewline;
				example = `${text} ${withOrWithout} final newline`;
				page = await openEditorPage(builtPageHtml());
				await page.receive(shownText);
				expect(await page.editorText()).toBe(shownText);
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
				expect(await page!.editorText()).toBe(typed);
				await page!.receive(typed);
			},
		);
		Given(
			'the formatted view was loaded again and received {string} of edit {any}',
			async (_ctx, text: string, number: string) => {
				example = `${text} loaded again`;
				finalNewline = '\n';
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
			expect(await page!.editorText()).toBe(`${text}\n`);
		});

		Given('the formatted view holds the lines {string}', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			finalNewline = '\n';
			await page.receive(`${shownLines(text)}\n`);
			expect(await page.editorText()).toBe(`${shownLines(text)}\n`);
		});
		And('its first {number} characters are selected', async (_ctx, count: number) => {
			await page!.selectText(count);
		});
		const press = (key: string) => page!.press(key.replace('Ctrl', 'Control'));
		When('{string} is pressed at the end of the text', async (_ctx, key: string) => {
			await page!.placeCursorAtEnd();
			await press(key);
		});
		When('{string} is pressed', (_ctx, key: string) => press(key));
		And('{string} is pressed', (_ctx, key: string) => press(key));
		Then('the editor holds the lines {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(`${shownLines(text)}\n`);
		});
		And('the saved text arrives with the added line {string}', async (_ctx, line: string) => {
			await page!.receive(`${await page!.editorText()}${line}\n`);
		});

		When('undo is pressed', async () => {
			await page!.press('Control+Z');
		});
		And('undo is pressed {any} times', async (_ctx, times: string) => {
			for (let i = 0; i < Number(times); i++) await page!.press('Control+Z');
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
				expect(await firstPostedText()).toBe(`${wanted}\n`);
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
		const savedFileHolds = (_ctx: unknown, wanted: string) => {
			expect(fileText()).toBe(`${shownLines(wanted)}\n`);
		};
		Then('the saved file holds {string}', savedFileHolds);
		And('the saved file holds {string}', savedFileHolds);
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

		When(
			'another program added the line {string}, and {string} was typed and saved',
			(_ctx, addedLine: string, typedKeys: string) => {
				const seen = readWindowObservations().writtenByProgram!;
				expect(seen).toMatchObject({ openedText, addedLine, typedKeys });
				savedBytes = seen.bytesAfterSaving;
			},
		);
		When(
			'{string} was typed in the first of two views, then {string} in the second, and saved',
			(_ctx, first: string, second: string) => {
				const seen = readWindowObservations().twoViews!;
				expect(seen).toMatchObject({ openedText, keys: [first, second] });
				expect(seen.shownWhereTyped, 'the keys arrived').toEqual([
					expect.stringContaining(first),
					expect.stringContaining(second),
				]);
				[shownInWindow, savedBytes] = [seen.shownInFirst, seen.bytesAfterSaving];
			},
		);
		Then('the first view shows {string} and the file holds it', (_ctx, wanted: string) => {
			expect(shownInWindow).toBe(`${wanted}\n`);
			expect(fileText()).toBe(`${wanted}\n`);
		});

		Given('the file {string} is open in the formatted view', (_ctx, text: string) => openFile(text));
		Given('the file {string} is open in two formatted views', async (_ctx, text: string) => {
			await openFile(text);
			secondPage = await openFilePage();
		});
		Given('the document {string} of the file {string} is open in the formatted view', (_ctx, text: string, onDisk: string) =>
			openFile(onDisk, text),
		);
		Given(
			'the document {string} of the file {string} is open in the formatted view after another program wrote {string}',
			(_ctx, text: string, onDisk: string, written: string) => openFile(onDisk, text, written),
		);
		And('VS Code takes half a second to load a file', () => {
			file.loadsLate = true;
		});
		And('VS Code removes spaces at the ends of the lines when it saves', () => {
			file.trimsSpaces = true;
		});
		const write = (text: string) => {
			file.writeOnDisk(lineEnded(text));
			timeBefore = file.time;
		};
		const writeSameLength = (text: string) => {
			expect(lineEnded(text)).toHaveLength(file.onDisk.length);
			file.writeOnDisk(lineEnded(text), 'same length');
		};
		const savedInTime = () => expect(lastSave).resolves.toBe(true);
		for (const Step of [When, And]) {
			Step('{string} is typed behind {string} in the view', (_ctx, keys: string, line: string) =>
				typeBehind(shownLines(keys), line),
			);
			Step('another program writes {string}', (_ctx, text: string) => write(text));
			Step('Ctrl+S is pressed', () => {
				lastSave = file.save();
			});
			Step('another program writes {string} just before Ctrl+S', (_ctx, text: string) => {
				write(text);
				lastSave = file.save();
			});
			Step('1 second passes', () => wait(1000));
		}
		And('1 second later another program writes {string}', async (_ctx, text: string) => {
			await wait(1000);
			write(text);
		});
		When('{string} is typed slowly behind {string} while another program writes {string}', async (_ctx, keys: string, line: string, text: string) => {
			await page!.setCursor(file.text.indexOf(line) + line.length);
			for (const [at, key] of [...keys].entries()) {
				if (at === 3) write(text);
				await page!.type(key);
				await wait(50);
			}
		});
		When('{string} is typed without moving the cursor', (_ctx, keys: string) => page!.type(keys));
		And('another program empties the file and writes {string} 0.2 seconds later', async (_ctx, text: string) => {
			file.writeOnDisk('');
			await wait(200);
			write(text);
		});
		When('{string} is pressed in the view', (_ctx, key: string) => page!.press(key.replace('Ctrl', 'Control')));
		And('another program writes {string} with the same length', (_ctx, text: string) => writeSameLength(text));
		And('Ctrl+S is pressed, and {string} is typed behind {string} before VS Code saves', async (_ctx, keys: string, line: string) => {
			file.readingTakes = 150;
			let isOver = false;
			lastSave = file.save();
			void lastSave.then(() => (isOver = true));
			await typeBehind(keys, line);
			expect(isOver, 'typed during the save').toBe(false);
		});
		/** From here on the edits and the writing of VS Code wait. */
		And('another program writes {string} with the same length just before Ctrl+S', async (_ctx, text: string) => {
			file.watcherIsSilent = true;
			file.hold();
			writeSameLength(text);
			lastSave = file.save();
			await expect.poll(() => file.waiting, { interval: 5 }).toBe(1);
		});
		And('the text changes to {string} in the plain-text editor before Graspmark has written the joined text', (_ctx, text: string) => {
			file.change(lineEnded(text));
			file.goOn('all');
		});
		And('it writes {string} with the same length before Graspmark has written the joined text', (_ctx, text: string) => {
			writeSameLength(text);
			file.goOn('all');
		});
		And('another program writes {string} when VS Code begins to write', async (_ctx, text: string) => {
			file.goOn('one');
			await expect.poll(() => file.waiting, { interval: 5 }).toBe(1);
			expect(file.text, 'the text was joined before the save').toContain('THREE');
			file.watcherIsSilent = false;
			write(text);
			file.goOn('all');
		});
		Then('VS Code refuses the save', () => expect(lastSave).resolves.toBe(false));
		And('Ctrl+S is pressed, but VS Code cannot save', async () => {
			file.refusesSaves = true;
			expect(await file.save()).toBe(false);
			expect(file.time, 'an old time was set for the save').toBeLessThan(timeBefore);
		});
		And('the file has its real time again 5 seconds later', () =>
			expect.poll(() => file.time, { timeout: 7000 }).toBe(timeBefore),
		);
		And('another program writes {string} in an encoding that the document cannot read', (_ctx, text: string) => {
			file.makeUnreadable();
			write(text);
		});
		When('"Merge" is pressed in the bar', async () => {
			// The button does not react in its first half second.
			await wait(600);
			await page!.clickSendBar('Merge');
		});
		for (const Step of [Then, And]) {
			Step('the view shows {string}, not saved', async (_ctx, text: string) => {
				await viewShows(lineEnded(text));
				expect(file.text).not.toBe(file.onDisk);
			});
			Step('the view shows {string}', (_ctx, text: string) => viewShows(lineEnded(text)));
			Step('the view shows {string}, saved', async (_ctx, text: string) => {
				await viewShows(lineEnded(text));
				expect(file.onDisk).toBe(lineEnded(text));
			});
			Step('the file still holds {string}', (_ctx, text: string) => expect(file.onDisk).toBe(lineEnded(text)));
			Step('the file holds {string}', async (_ctx, text: string) => {
				await savedInTime();
				await expect.poll(() => file.onDisk, REACT_LIMIT).toBe(lineEnded(text));
				await viewShows(lineEnded(text));
			});
			Step('the bar offers "Merge"', () => expect.poll(() => page!.sendBar(), REACT_LIMIT).toEqual(CAN_MERGE));
			Step('the view has no bar', async () => {
				await wait(300);
				expect(await page!.sendBar()).toBeUndefined();
			});
		}
		Then('both views show {string}', async (_ctx, text: string) => {
			await viewShows(lineEnded(text));
			expect(await secondPage!.editorText()).toBe(lineEnded(text));
		});
		Then('the bar says that the newer text cannot be read, without a button', () =>
			expect.poll(() => page!.sendBar(), REACT_LIMIT).toEqual(UNREADABLE),
		);
		And('the document has nothing of it', () => expect(file.text).not.toContain('??'));

		let joined: JoinedFile;
		let unsavedText: string;
		/** The observation of exactly this file. */
		const readJoined = (written: string, how: string, savedBy: string) => {
			const seen = readWindowObservations().joinedFiles;
			joined = seen!.find((one) => one.written === `${shownLines(written)}\n` && one.how === how && one.savedBy === savedBy)!;
			expect(joined, `observation of ${savedBy}`).toBeDefined();
			expect(joined).toMatchObject({ openedText, unsavedText });
			expect(joined.fileBefore, 'the save came before the other program wrote: a fault of the test').toBe(openedText);
			savedBytes = Buffer.from(joined.after.file).toString('base64');
			shownErrors = joined.after.messages;
		};
		When('another program wrote {string} and held the file, so that VS Code refused a save', (_ctx, text: string) => {
			const closed = readWindowObservations().closedAfterRefusal!;
			expect(closed).toMatchObject({ unsavedText, written: `${shownLines(text)}\n` });
			expect(closed.whileRefused, 'an old time was set for the save').toBe(OLD_TIME);
		});
		And('VS Code was closed at once', () => undefined);
		Then('the file holds the text of the other program with its real time', () => {
			const { file, written: text, afterClosing, real } = readWindowObservations().closedAfterRefusal!;
			// The disk can keep parts of a millisecond that Node does not set.
			expect([file, Math.round(afterClosing)]).toEqual([text, Math.round(real)]);
		});
		When('another program wrote a text that UTF-8 cannot read', () => {
			expect(readWindowObservations().reverted).toMatchObject({ unsavedText });
		});
		Then('the bar of the window said that the newer text cannot be read, without a button', () => {
			expect(readWindowObservations().reverted!.before).toMatchObject({ shownText: unsavedText, unsaved: true, bar: UNREADABLE });
		});
		When('"File: Revert File" was chosen in the command palette', () => {
			expect(readWindowObservations().reverted!.offered).toBe(true);
		});
		Then('the view of the window shows the text of the file, without unsaved changes and without a bar', () => {
			const { after } = readWindowObservations().reverted!;
			expect(after).toMatchObject({ shownText: after.file, unsaved: false });
			expect(after).not.toHaveProperty('bar');
		});
		let written: [text: string, how: string];
		Given('{string} was opened with the installed package, and {string} was typed behind {string}', (_ctx, text: string, keys: string, line: string) => {
			openedText = `${shownLines(text)}\n`;
			unsavedText = openedText.replace(line, line + keys);
		});
		Given('the line {string} was added to {string} before the formatted view was opened in the window', (_ctx, line: string, text: string) => {
			openedText = `${shownLines(text)}\n`;
			unsavedText = `${openedText}${line}\n`;
		});
		When('another program changed the file to {string}', (_ctx, text: string) => readJoined(text, 'another length', 'Ctrl+S later'));
		Then('the view of the window shows {string} with the mark for unsaved changes', (_ctx, text: string) => {
			expect(joined.before!.shownText).toBe(`${shownLines(text)}\n`);
			expect(joined.before!.unsaved).toBe(true);
		});
		And('the file still has the text of the other program', () => expect(joined.before!.file).toBe(joined.written));
		When('another program changed the file to {string} with {string}', (_ctx, text: string, how: string) => {
			written = [text, how];
		});
		And('the file was saved with {string}', (_ctx, savedBy: string) => readJoined(...written, savedBy));
		When('the file was saved with {string}', (_ctx, savedBy: string) => readJoined(...written, savedBy));
		Then('the bar of the window said {string} with {string}', (_ctx, text: string, button: string) => {
			readJoined(...written, '"Merge" and Ctrl+S');
			expect(joined.before!.bar).toEqual({ text, button });
		});
		And('the view of the window shows the saved text, without a bar', () => {
			const { after } = joined;
			expect(after).toMatchObject({ shownText: after.file, unsaved: false });
			expect(after).not.toHaveProperty('bar');
		});
		And('no message was shown in the window', () => expect(shownErrors).toEqual([]));

		const bursts = (step: 'undoneAfterPause' | 'redone') => (_ctx: unknown, first: string, later: string) => {
			const seen = readWindowObservations()[step]!;
			expect(seen).toMatchObject({ openedText, firstKeys: first, laterKeys: later });
			[shownInWindow, savedBytes, shownErrors] = [seen.shownText, seen.bytesAfterSaving, seen.errorMessages];
		};
		When('{string} was typed at once, undone and saved', (_ctx, typedKeys: string) => {
			const seen = readWindowObservations().undoneAtOnce!;
			expect(seen).toMatchObject({ openedText, typedKeys });
			[savedBytes, shownErrors] = [seen.bytesAfterSaving, seen.errorMessages];
		});
		When('{string} and after a pause {string} were typed, undone and saved', bursts('undoneAfterPause'));
		When('{string} and after a pause {string} were typed, undone, redone and saved', bursts('redone'));
		And('no error message was shown in the window', () => {
			expect(shownErrors).toEqual([]);
		});

		const typeInView = async (_ctx: unknown, keys: string) => {
			postedBefore = (await page!.postedMessages()).length;
			await page!.type(keys);
			// Without this, a keystroke that never reached the editor would look like a lost edit.
			expect(await page!.editorText()).toContain(keys);
		};
		Given('the mixed document', async () => {
			page = await openEditorPage(builtPageHtml());
		});
		let damage: Damage;
		When('every button and key is used at every line', async () => {
			const tried = await page!.tryEach(MIXED_DOCUMENT, placesOfLines(MIXED_DOCUMENT), ACTIONS);
			// An action that changed nothing anywhere was not really done.
			const idle = ACTIONS.filter(({ name }) => !tried.some(({ action }) => action === name));
			expect(idle.map(({ name }) => name), "actions that never changed the text").toEqual([]);
			damage = damageOf(MIXED_DOCUMENT, tried);
		});
		Then('no letter or digit is lost', () => {
			expect(damage.lost).toEqual([]);
		});
		And('every other block of the document stays what it was', () => {
			expect(damage.changedElsewhere).toEqual([]);
		});
		And('one undo gives the old text back', () => {
			expect(damage.notUndone).toEqual([]);
		});
		let misplaced: string[];
		When('two letters are typed at each of its places', async () => {
			misplaced = [];
			for (let at = 0; at <= MIXED_DOCUMENT.length; at++) {
				await page!.receive(MIXED_DOCUMENT);
				await page!.setCursor(at);
				await page!.type('qz');
				const wanted = `${MIXED_DOCUMENT.slice(0, at)}qz${MIXED_DOCUMENT.slice(at)}`;
				const posted = (await page!.postedMessages()).at(-1)?.text;
				const got = await page!.editorText();
				if (got === wanted && posted === wanted) continue;
				const near = (text: string) => JSON.stringify(text.slice(Math.max(0, at - 8), at + 10));
				misplaced.push(`${at}: ${near(MIXED_DOCUMENT)} became ${near(got)}`);
			}
		});
		Then('each time the text and the post hold them at that place, in this order', () => {
			expect(misplaced).toEqual([]);
		});
		When('{string} is typed in the formatted view', typeInView);
		And('{string} is typed in the formatted view', typeInView);
		Then('the page posts the text {string} with this keystroke', async (_ctx, wanted: string) => {
			expect(await firstPostedText(), example).toBe(wanted + finalNewline);
		});
		When('the page posts the text {string}', (_ctx, posted: string) => {
			edited = readEdited((text) => text === `${posted}\n`);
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

		let addedLine: string;
		And('the line {string} is added outside', (_ctx, line: string) => {
			addedLine = line;
			expect(answered.documentText.split('\n')).toContain(line);
		});
		Then('the view receives the text of edit {any} with this line and this number', (_ctx, edit: string) => {
			// The probe numbers its texts from 0, the page its edits from 1.
			const text = `${SECRET} ${Number(edit) - 1}\n${addedLine}\n`;
			expect(answered.sentAfterOutsideChange).toMatchObject([{ text, edit: Number(edit) }]);
		});

		Given('the page posted {string} as edit 1 and was loaded again at once', (_ctx, text: string) => {
			expect(readObservations().loadedAgain?.postedText).toBe(`${text}\n`);
		});
		When('the line {string} is added outside before the page has its text', (_ctx, line: string) => {
			expect(readObservations().loadedAgain!.documentText.split('\n')).toContain(line);
		});
		Then('the view receives only the text {string} of edit 1', (_ctx, text: string) => {
			expect(readObservations().loadedAgain!.sentTexts).toMatchObject([
				{ type: 'load', text: `${shownLines(text)}\n`, edit: 1 },
			]);
		});

		When('the text {string} arrives as a change from outside', async (_ctx, text: string) => {
			await page!.receiveBeforeLoading(`${text}\n`);
		});
		Then('the view is still empty', async () => {
			expect(await page!.editorText()).toBe('');
		});
		When('it receives the first text {string}', async (_ctx, text: string) => {
			await page!.receive(`${text}\n`);
		});

		let program: WrittenByProgram;
		Given(
			'the document {string} with {string} line endings, open in the formatted view',
			(_ctx, text: string, lineEndings: LineEndings) => {
				program = readObservations().writtenByProgram[lineEndings]!;
				expect(program.contentBefore).toBe(inLineEndings(`${text}\n`, lineEndings));
			},
		);
		When('another program adds the line {string} to the file', (_ctx, line: string) => {
			expect(program.contentWritten.split(/\r?\n/)).toContain(line);
			expect(program.textsAfterWriting).toEqual([program.contentWritten.replaceAll('\r\n', '\n')]);
		});
		And('{string} is typed at the start of the text and saved', (_ctx, keys: string) => {
			expect(program.postedText).toBe(keys + program.textsAfterWriting[0]);
		});
		Then(
			'the file holds the lines {string} with {string} line endings',
			(_ctx, text: string, lineEndings: LineEndings) => {
				expect(exact(Buffer.from(program.bytesAfterSaving, 'base64'))).toBe(
					inLineEndings(`${shownLines(text)}\n`, lineEndings),
				);
			},
		);

		let unaware: EditedUnaware;
		Given(
			'a document with the line {string} to which the line {string} was added',
			(_ctx, line: string, added: string) => {
				unaware = readObservations().editedUnaware!;
				expect(unaware.contentBefore).toBe(`${line}\n`);
				expect(unaware.textBeforePost).toBe(`${line}\n${added}\n`);
			},
		);
		When('a page that does not know this line posts {string}', (_ctx, text: string) => {
			expect(unaware.postedText).toBe(`${text}\n`);
		});
		Then('the document still holds the lines {string}', (_ctx, text: string) => {
			expect(unaware.documentText).toBe(`${shownLines(text)}\n`);
		});
		And('no error message is shown', () => {
			expect(unaware.errorMessages).toEqual([]);
		});

		let again: OpenedAgain;
		Given(
			'a document with the line {string}, whose {number} views were closed and which was opened again',
			(_ctx, line: string, views: number) => {
				again = readObservations().openedAgain!;
				expect(again).toMatchObject({ contentBefore: `${line}\n`, viewsClosed: views });
			},
		);
		When('the line {string} is added to it from outside', (_ctx, line: string) => {
			expect(again.documentText).toBe(`${again.contentBefore}${line}\n`);
		});
		Then('the new view receives the lines {string}', (_ctx, text: string) => {
			expect(again.textsAfterChange).toEqual([`${shownLines(text)}\n`]);
		});

		When('the cursor is placed at {string}', async (_ctx, at: string) => {
			const [before, after] = shownLines(at).split('^') as [string, string];
			const found = (await page!.editorText()).indexOf(before + after);
			expect(found, `"${before + after}" in the text`).toBeGreaterThanOrEqual(0);
			await page!.setCursor(found + before.length);
		});
		const arriveBeforeWritten = async (_ctx: unknown, text: string) => {
			await page!.receive(`${shownLines(text)}\n`, 0);
		};
		When('the text {string} arrives from outside before this edit is in the document', arriveBeforeWritten);
		And('the text {string} arrives from outside before this edit is in the document', arriveBeforeWritten);
		And('the host reports that this edit is in the document', async () => {
			await page!.confirmWritten();
		});
		And('the text {string} arrives from outside after that', async (_ctx, text: string) => {
			await page!.receive(`${shownLines(text)}\n`);
		});
		Then('the view holds this text and posted it last: {string}', async (_ctx, text: string) => {
			const wanted = `${shownLines(text)}\n`;
			expect(await page!.editorText()).toBe(wanted);
			const posted = (await page!.postedMessages()).findLast(({ type }) => type === 'webviewChanged');
			expect(posted!.text).toBe(wanted);
			expect(posted!.outside, 'the newest outside change that the post knows').toBe(page!.outsideChanges());
		});

		When(
			'the page posts {string} and {string} directly after each other',
			(_ctx, first: string, second: string) => {
				together = readObservations().postedTogether!;
				expect(together.contentBefore).toBe(documentText);
				expect(together.postedTexts).toEqual([`${first}\n`, `${second}\n`]);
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

		const listText = (items: string[]) =>
			inLineEndings(items.map((item) => `${list.sign} ${item}\n`).join(''), list.lineEndings);
		const withTyped = (keys: string, behind: string) =>
			listText(list.items.map((item) => (item === behind ? item + keys : item)));
		Given(
			'the list {string} with {string} signs and {string} line endings',
			(_ctx, items: string, sign: string, lineEndings: LineEndings) => {
				list = { items: items.split(', '), sign, lineEndings };
				documentText = listText(list.items);
			},
		);
		When(
			'the page posts its text with {string} behind {string} and the document is saved',
			(_ctx, keys: string, behind: string) => {
				const posted = withTyped(keys, behind).replaceAll('\r\n', '\n');
				edited = readEdited((text) => text === posted);
			},
		);
		Then('the file holds the same list with {string} behind {string}', (_ctx, keys: string, behind: string) => {
			expect(exact(Buffer.from(edited.bytesAfterSaving, 'base64'))).toBe(withTyped(keys, behind));
		});
		And('VS Code reported a change of only {string}', (_ctx, keys: string) => {
			expect(edited.changes).toEqual([{ replacedLength: 0, text: keys }]);
		});

		When('the cell {string} is clicked', async (_ctx, text: string) => {
			await page!.clickCell(text);
		});
		When('the button {string} is clicked', async (_ctx, name: string) => {
			await page!.clickButton(name);
		});
		When('the first checkbox is clicked', async () => {
			await page!.clickFirstCheckbox();
		});

		Given('the formatted view shows the sample {string}', async (_ctx, name: string) => {
			sampleText = pageTextOf(name);
			page = await openEditorPage(builtPageHtml());
			await page.receive(sampleText);
		});
		When('{string} is typed behind {string}', async (_ctx, keys: string, behind: string) => {
			expect(sampleText).toContain(behind);
			await page!.placeCursor(sampleText.indexOf(behind) + behind.length);
			await page!.type(keys);
		});
		Then('exactly {number} line differs from the sample', async (_ctx, count: number) => {
			const [before, after] = [sampleText.split('\n'), (await page!.editorText()).split('\n')];
			expect(after).toHaveLength(before.length);
			expect(after.filter((line, i) => line !== before[i])).toHaveLength(count);
		});
	});

	registerAllScenarios(feature, Rule);
});
