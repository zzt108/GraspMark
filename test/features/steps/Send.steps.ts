import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect, vi } from 'vitest';
import { SEND_SIGN } from '../../../src/doneBox';
import { PAUSED, WAITING_FOR_YOU } from '../../../src/stateLine';
import { type ButtonPlace, closeBrowser, type EditorPage, openEditorPage, type SendPlace } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { QuestionFile } from '../../support/questionFile';
import type { WindowObservations } from '../../window/observations';
import { readObservations, readWindowObservations } from '../../support/observed';

const feature = await loadFeature('features/Send.feature');

const FIRST_LINES = { READ: '> ✅ **ANSWERS READ.** Claude works on them.', PAUSED, WAITING: WAITING_FOR_YOU };

const textOf = (written: string) =>
	written
		.replaceAll('\\n', '\n')
		.replaceAll('·', ' ')
		.replaceAll('SIGN', SEND_SIGN)
		.replace(/^(x?)(READ|PAUSED|WAITING)/, (_all, typed: string, name: keyof typeof FIRST_LINES) => typed + FIRST_LINES[name]);
const CHANGED = 'The file has changed. Not sent.';
const REFUSED = 'VS Code could not save the file. Its message says why.';
const QUESTION = textOf('question\\n\\n- [ ] done SIGN\\n');
/** Until the page, the host and the stand-in for VS Code have told each other everything. */
const REACT_LIMIT = { timeout: 5000 };
/** For something that should not happen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

let file: QuestionFile;
let pages: EditorPage[] = [];
let postedBefore = 0;
let savesBefore = 0;
let placesBefore: ButtonPlace[] = [];
let scrolledBefore = 0;

const page = () => pages[0]!;

/** `onDisk` is given if the document has unsaved changes before the view is opened. */
async function open(text: string, views = 1, toolbar?: boolean, onDisk = text): Promise<void> {
	file = new QuestionFile(onDisk, text);
	savesBefore = 0;
	for (let i = 0; i < views; i++) {
		const opened = await openEditorPage(builtPageHtml(), undefined, [], file.connect, toolbar);
		pages.push(opened);
		await expect.poll(() => opened.editorText(), REACT_LIMIT).toBe(text);
	}
	await settle();
	placesBefore = await page().toolbarPlaces();
}

const noBar = (at = 0) => expect.poll(() => pages[at]!.sendBar(), REACT_LIMIT).toBeUndefined();
/** Where "Send" can be pressed, in the whole page. */
const sendIsIn = (places: SendPlace[], at = 0) =>
	expect.poll(() => pages[at]!.sendButtons(), REACT_LIMIT).toEqual(places);

const barSays = (text: string, button: string, at = 0) =>
	expect.poll(() => pages[at]!.sendBar(), REACT_LIMIT).toEqual({ text, button });

const barHasButton = (button: string) =>
	expect.poll(async () => (await page().sendBar())?.button, REACT_LIMIT).toBe(button);

async function pressAndWait(button: string, seconds: number, clicks = 1): Promise<void> {
	await page().clickSendBar(button, clicks);
	await page().passTime(seconds * 1000);
}

async function typeAtStart(keys: string): Promise<void> {
	await page().setCursor(0);
	await page().type(keys);
}

const openSent = async (text: string, views = 1) => {
	await open(textOf(text), views);
	postedBefore = (await page().postedMessages()).length;
};

/** What the user does in the first view. */
const DOES: Record<string, () => Promise<unknown>> = {
	'types a letter in the question': async () => {
		await page().setCursor(file.text.indexOf('question') + 1);
		await page().type('x');
	},
	'types a letter at the start': () => typeAtStart('x'),
	'types a letter in the first line': async () => {
		await page().setCursor(file.text.indexOf('works'));
		await page().type('x');
	},
	'deletes the first line': async () => {
		await page().setCursor(0);
		await page().press('Shift+ArrowDown');
		await page().press('Delete');
	},
	'deletes a letter of the first line': async () => {
		await page().setCursor(file.text.indexOf('works'));
		await page().press('Delete');
	},
	'clicks the done box': () => page().clickFirstCheckbox(),
	'deletes the line of the done box': async () => {
		await page().setCursor(file.text.indexOf('- ['));
		await page().press('Shift+ArrowDown');
		await page().press('Delete');
	},
	'sends again': async () => {
		await pressAndWait('Send', 5);
		await barSays('Sent', '');
	},
	'ticks the done box and saves': async () => {
		await page().clickFirstCheckbox();
		await barHasButton('Save');
		await page().clickSendBar('Save');
	},
	'sends again and clicks the done box': async () => {
		await DOES['sends again']!();
		await page().clickFirstCheckbox();
	},
	'presses Ctrl+Z': () => page().press('Control+z'),
	'ticks the done box and presses Ctrl+Z': async () => {
		await DOES['ticks the done box and saves']!();
		await noBar();
		await page().press('Control+z');
	},
};

const seenInWindow = () => {
	const { sentFile } = readWindowObservations();
	expect(sentFile, 'observation of the question file').toBeDefined();
	return sentFile!;
};

vi.setConfig({ testTimeout: 30_000 });

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	AfterEachScenario(async () => {
		await Promise.all(pages.map((opened) => opened.close()));
		pages = [];
	});

	defineSteps(({ Given, When, Then, And }) => {
		Given('the question file is open', () => open(QUESTION));
		Given('the question file is open in two views', () => open(QUESTION, 2));
		Given('the question file is open, and the toolbar is hidden', () => open(QUESTION, 1, false));
		Given('a question file with {number} lines is open, and the toolbar is {string}', (_ctx, count: number, toolbar: string) =>
			open(`${'line\n'.repeat(count - 2)}\n${textOf('- [ ] done SIGN')}`, 1, toolbar === 'shown'),
		);
		And('the cursor is in the lowest line in view', async () => {
			await page().setCursor(0);
			await page().cursorToLowestLine();
			const { bottom, areaBottom } = await page().placeInView('cursor');
			expect(areaBottom - bottom, 'the bar would cover the line').toBeLessThan(28);
		});
		And('the cursor is in the first line and the view shows the end of the text', async () => {
			await page().setCursor(0);
			await page().scrollTo(1);
			const { bottom, areaBottom } = await page().placeInView('done box');
			expect(areaBottom - bottom, 'the bar would cover the done box').toBeLessThan(28);
		});
		And('the cursor is in the first line and the view shows the middle of the text', async () => {
			await page().setCursor(0);
			scrolledBefore = await page().scrollTo(0.5);
			expect(scrolledBefore).toBeGreaterThan(100);
		});
		Given('a file with {string} is open', (_ctx, text: string) => open(textOf(text)));
		Given('a sent file with {string} is open', (_ctx, text: string) => openSent(text));
		Given('a sent file with {string} is open in two views', (_ctx, text: string) => openSent(text, 2));
		Given('the question file was sent', async () => {
			await open(QUESTION);
			await pressAndWait('Send', 5);
			await barSays('Sent', '');
			postedBefore = (await page().postedMessages()).length;
			savesBefore = file.saves;
		});
		And('nothing tells Graspmark that the file has changed', () => {
			file.watcherIsSilent = true;
		});
		And('{number} seconds pass', async (_ctx, seconds: number) => {
			await page().passTime(seconds * 1000);
			await settle();
		});
		And('VS Code does not react yet', () => file.hold());
		And('VS Code takes half a second to load a file', () => {
			file.loadsLate = true;
		});

		for (const Step of [When, And]) {
			Step('{string} is pressed and {number} seconds pass', (_ctx, button: string, seconds: number) =>
				pressAndWait(button, seconds),
			);
			Step('{string} is pressed', (_ctx, button: string) => page().clickSendBar(button));
			Step('{number} seconds pass', async (_ctx, seconds: number) => {
				await page().passTime(seconds * 1000);
				await settle();
			});
			Step('{string} is typed at the start', (_ctx, keys: string) => typeAtStart(keys));
			Step('VS Code stops reacting', async () => {
				await settle();
				file.hold();
			});
			Step('VS Code reacts again', async () => {
				await settle();
				file.goOn('all');
				await settle();
			});
			Step('another program writes {string}', async (_ctx, text: string) => {
				await page().watchFromNow();
				file.writeOnDisk(textOf(text));
			});
			Step('another editor changes the text to {string}', async (_ctx, text: string) => {
				await settle();
				file.change(textOf(text));
			});
			Step('{number} seconds pass in the second view', async (_ctx, seconds: number) => {
				await pages[1]!.passTime(seconds * 1000);
				await settle();
			});
			Step('another editor saves the file', async () => {
				await settle();
				expect(await file.save()).toBe(true);
				await settle();
			});
			Step('{string} is clicked twice at once and {number} seconds pass', (_ctx, button: string, seconds: number) =>
				pressAndWait(button, seconds, 2),
			);
			Step('the user {string}', async (_ctx, does: string) => {
				await DOES[does]!();
				await settle();
			});
			Step('{string} is deleted', async () => page().press('Backspace'));
			Step('the done box is clicked in the second view', async () => {
				await expect.poll(() => pages[1]!.editorText(), REACT_LIMIT).toBe(file.text);
				await settle();
				await pages[1]!.clickFirstCheckbox();
				await settle();
			});
			Step('the done box is clicked in the second view and saved there', async () => {
				await expect.poll(() => pages[1]!.editorText(), REACT_LIMIT).toBe(file.text);
				await settle();
				await pages[1]!.clickFirstCheckbox();
				await expect.poll(async () => (await pages[1]!.sendBar())?.button, REACT_LIMIT).toBe('Save');
				await pages[1]!.clickSendBar('Save');
			});
			Step('Ctrl+Z is pressed', () => page().press('Control+z'));
			Step('Ctrl+Y is pressed', async () => {
				await expect.poll(() => page().editorText(), REACT_LIMIT).toBe(file.text);
				await page().press('Control+y');
			});
			Step('the letter is taken back with {string}', async (_ctx, key: string) => {
				await settle();
				await page().watchFromNow();
				await page().press(key.replace('Ctrl', 'Control'));
			});
			Step('Ctrl+Z is pressed twice', async () => {
				await page().press('Control+z');
				await page().press('Control+z');
			});
			Step('the done box is clicked', () => page().clickFirstCheckbox());
			Step('the done box is clicked twice', async () => {
				await page().clickFirstCheckbox();
				await settle();
				await page().clickFirstCheckbox();
			});
			Step('the line of the done box is deleted', async () => {
				await page().setCursor(QUESTION.indexOf('- ['));
				await page().press('Shift+ArrowDown');
				await page().press('Delete');
			});
		}
		And('{string} is typed', (_ctx, keys: string) => page().type(keys));
		const sendAndWaitExactly = async (seconds: number) => {
			await page().stopClock();
			await page().clickSendBar('Send');
			await page().passTime(seconds * 1000);
		};
		When('"Send" is pressed and "Undo" is clicked {number} seconds later', async (_ctx, seconds: number) => {
			await sendAndWaitExactly(seconds);
			await page().clickSendBar('Undo');
		});
		When('"Send" is pressed and the Escape key {number} seconds later', async (_ctx, seconds: number) => {
			await sendAndWaitExactly(seconds);
			await page().pressAnywhere('Escape');
		});
		And('the user stops it with {string}', (_ctx, what: string) => {
			if (what === 'Undo') return page().clickSendBar(what);
			// Without a click into the text before it.
			if (what === 'Escape') return page().pressAnywhere(what);
			return typeAtStart('x');
		});
		When('{string}', async (_ctx, before: string) => {
			if (before === 'the countdown runs') return pressAndWait('Send', 2);
			await page().clickFirstCheckbox();
			await barHasButton('Save');
			await expect.poll(() => file.text, REACT_LIMIT).toContain('[x]');
			await settle();
		});
		And('another editor changes the text to {string} and the button is clicked at once', async (_ctx, text: string) => {
			await page().clickSendWhenItComes();
			file.change(textOf(text));
			await expect.poll(() => page().editorText(), REACT_LIMIT).toBe(textOf(text));
			await expect.poll(() => page().cameAndWasClicked(), REACT_LIMIT).toBe(true);
		});
		And('the cursor moves', () => page().setCursor(3));
		When('the buttons {string} of the sending are pressed with the Enter key', async (_ctx, names: string) => {
			await page().setCursor(0);
			for (const name of names.split(' and ')) {
				if (name === 'the box') await page().clickFirstCheckbox();
				else await page().pressOnButton(name, 'Enter');
				await settle();
				await page().passTime(600);
			}
		});
		And('the keyboard types {string}', (_ctx, keys: string) => page().typeWhereTheFocusIs(keys));
		When('the cursor moves to the last line', () => page().placeCursorAtEnd());
		And('the button {string} is clicked', (_ctx, name: string) => page().clickButton(name));
		When('"Send" is pressed in the first and {number} seconds pass there', (_ctx, seconds: number) =>
			pressAndWait('Send', seconds),
		);
		And('another editor adds {string} while the save runs', async (_ctx, text: string) => {
			await expect.poll(() => file.waiting, REACT_LIMIT).toBe(1);
			file.change(`${text}${file.text}`);
		});
		And('VS Code ticks the box and starts to save', async () => {
			await expect.poll(() => file.waiting, REACT_LIMIT).toBe(1);
			file.goOn('one');
			await expect.poll(() => file.waiting, REACT_LIMIT).toBe(1);
			await expect.poll(() => page().editorText(), REACT_LIMIT).toContain('[x]');
		});
		When('VS Code refuses every change', () => {
			file.refusesChanges = true;
		});
		And('VS Code accepts changes again', async () => {
			await expect.poll(() => file.errors, REACT_LIMIT).toEqual(['refused']);
			file.refusesChanges = false;
		});
		When('VS Code refuses every save', () => {
			file.refusesSaves = true;
		});
		When('VS Code accepts saves again', () => {
			file.refusesSaves = false;
		});
		And('VS Code loads the file again', async () => {
			await settle();
			file.revert();
			await settle();
			await page().passTime(600);
			await settle();
		});
		When('the cursor is in the first line', () => page().setCursor(0));
		When('the cursor is in {string}', async (_ctx, label: string) => page().setCursor((await page().editorText()).indexOf(label) + 2));
		When('the cursor is in the sign', () => page().setCursor(QUESTION.indexOf(SEND_SIGN) + 6));
		When('{string} is typed behind the sign', async (_ctx, keys: string) => {
			await page().setCursor(QUESTION.length - 1);
			await page().type(keys);
		});
		When('{string} is typed in the line of the done box', async (_ctx, keys: string) => {
			await page().setCursor(QUESTION.indexOf('done'));
			await page().type(keys);
		});
		When('{string} is pressed in both and {number} seconds pass in the first', async (_ctx, button: string, seconds: number) => {
			for (const opened of pages) await opened.clickSendBar(button);
			await page().passTime(seconds * 1000);
		});

		for (const Step of [Then, And]) {
			Step('the bar says {string} with the button {string}', (_ctx, text: string, button: string) => barSays(text, button));
			Step('the bar says {string} and shows no button', (_ctx, text: string) => barSays(text, ''));
			Step('the button "Send" is in view, and there is no bar', async () => {
				await sendIsIn(['toolbar']);
				await noBar();
			});
			Step('there is no button "Send"', () => sendIsIn([]));
			Step('there is no bar', () => noBar());
			Step('there is no button "Send" and no bar', async () => {
				await sendIsIn([]);
				await noBar();
			});
			Step('the file holds {string}', (_ctx, text: string) =>
				expect.poll(() => file.onDisk, REACT_LIMIT).toBe(textOf(text)),
			);
			Step('the document holds {string}', async (_ctx, text: string) => {
				await expect.poll(() => file.text, REACT_LIMIT).toBe(textOf(text));
				await settle();
				expect(file.text).toBe(textOf(text));
				expect(await page().editorText()).toBe(textOf(text));
			});
			// Also after the half second after which it would say "not saved".
			Step('the bar said nothing since the letter was taken back', async () => {
				await settle();
				await page().passTime(600);
				await settle();
				expect((await page().saidByBar()).filter((text) => text !== '')).toEqual([]);
			});
			Step('the file is as before', async () => {
				await settle();
				expect(file.onDisk).toBe(QUESTION);
				expect(file.text).toBe(QUESTION);
			});
			Step('the done box is empty in the file', async () => {
				await settle();
				expect(file.onDisk).not.toContain('[x]');
				expect(file.text).not.toContain('[x]');
			});
			/** Since the sending, or since the opening of a file that was not sent. */
			Step('VS Code has saved the file {number} times since then', async (_ctx, times: number) => {
				await settle();
				expect(file.saves - savesBefore).toBe(times);
			});
			Step('the done box is empty in the document', async () => {
				await settle();
				expect(file.text).toContain('[ ]');
				expect(file.text).not.toContain('[x]');
			});
		}
		Then('"Send" is at the right end of the toolbar', async () => {
			await sendIsIn(['toolbar']);
			expect((await page().toolbarButtons()).names.slice(-2)).toEqual(['Hide toolbar', 'Send']);
			expect((await page().toolbarButtons()).fromRight).toBeCloseTo(0, 0);
		});
		Then('"Send" floats directly left of "Show toolbar"', async () => {
			await sendIsIn(['floating']);
			const [send, show, ...others] = await page().floatingButtons();
			expect([send?.name, show?.name, others.length]).toEqual(['Send', 'Show toolbar', 0]);
			expect(send!.fromBottom).toBeCloseTo(show!.fromBottom, 0);
			expect(send!.fromRight - show!.fromRight - show!.width).toBeCloseTo(8, 0);
		});
		Then('the last line is above the button "Send"', async () => {
			const send = (await page().floatingButtons()).find(({ name }) => name === 'Send');
			await expect.poll(() => page().bottomOfLastLine()).toBeLessThanOrEqual(send!.top);
		});
		Then('only the bar has a button, and the other buttons of the toolbar are where they were', async () => {
			await barSays('Sending in 4', 'Undo');
			await sendIsIn([]);
			const others = placesBefore.filter(({ name }) => name !== 'Send');
			expect(others.length).toBeLessThan(placesBefore.length);
			expect(await page().toolbarPlaces()).toEqual(others);
		});
		const staysInView = async (what: 'cursor' | 'done box') => {
			await barSays('Sending in 5', 'Undo');
			await settle();
			const { top, bottom, areaTop, areaBottom } = await page().placeInView(what);
			expect(top).toBeGreaterThanOrEqual(areaTop);
			expect(bottom).toBeLessThanOrEqual(areaBottom);
		};
		Then('the line of the cursor is still in view, above the bar', () => staysInView('cursor'));
		Then('the done box is still in view, above the bar', () => staysInView('done box'));
		And('the text has not moved', async () => {
			await settle();
			expect(await page().scrollTo()).toBe(scrolledBefore);
		});
		And('a screen reader has heard "Sending in 5", "Sending" and "Sent", each once', async () => {
			expect(await page().announced()).toEqual(['Sending in 5', 'Sending', 'Sent']);
		});
		Then('the text has the {string}', async (_ctx, keys: string) => {
			await expect.poll(() => page().editorText(), REACT_LIMIT).toContain(keys);
		});
		And('only the bar has a button for the sending', () => sendIsIn([]));
		Then('there was no bar at any moment', async () => {
			expect(await page().wasEverInPage('cm-content'), 'the text was seen').toBe(true);
			expect(await page().wasEverInPage('graspmark-send')).toBe(false);
		});
		Then('the countdown goes on', async () => {
			await settle();
			await barSays('Sending in 5', 'Undo');
		});
		/** Also the half second after which the bar would say "not saved". */
		const changeIsOver = async () => {
			await expect.poll(() => page().editorText(), REACT_LIMIT).toBe(file.text);
			await settle();
			await page().passTime(600);
			await settle();
		};
		When('"Save" is pressed, and VS Code refuses again', async () => {
			await barSays(REFUSED, 'Save');
			await settle();
			await page().watchFromNow();
			file.hold();
			await page().clickSendBar('Save');
			await expect.poll(() => file.waiting, REACT_LIMIT).toBe(1);
			file.goOn('all');
			await settle();
			await barSays(REFUSED, 'Save');
		});
		Then('the bar has not changed at any moment', async () => {
			await settle();
			expect(await page().sendBar(), 'the bar is in view').toBeDefined();
			expect(await page().saidByBar()).toEqual([]);
		});
		And('the bar did not say "Sent"', async () => {
			expect(await page().saidByBar()).not.toContain('Sent');
		});
		Then('there was no bar at any moment after the change', async () => {
			await changeIsOver();
			expect(await page().wasEverInPage('graspmark-send')).toBe(false);
			expect(await page().saidByBar()).toEqual([]);
		});
		Then('the bar said nothing but "Sent" after the change', async () => {
			await changeIsOver();
			await barSays('Sent', '');
			expect((await page().saidByBar()).filter((text) => text !== 'Sent')).toEqual([]);
		});
		And('the second view has no bar and no button "Send"', async () => {
			await expect.poll(() => pages[1]!.editorText(), REACT_LIMIT).toContain('[x]');
			await settle();
			await noBar(1);
			await sendIsIn([], 1);
			// A countdown of its own is no message about the sending.
			expect((await pages[1]!.saidByBar()).filter((text) => !/^Sending in \d$/.test(text))).toEqual([]);
		});
		Then('the second view says {string} with the button {string}', (_ctx, text: string, button: string) =>
			barSays(text, button, 1),
		);
		And('the second view has no bar, and its bar did not say "Sent"', async () => {
			await settle();
			await noBar(1);
			expect(await pages[1]!.saidByBar()).not.toContain('Sent');
		});
		const lineShows = (line: number, text: string) =>
			expect.poll(async () => (await page().shownText()).split('\n').at(line)!.trim(), REACT_LIMIT).toBe(text);
		Then('the line of the done box shows {string}', (_ctx, text: string) => lineShows(-2, text));
		Then('the first line shows {string}', (_ctx, text: string) => lineShows(0, text));
		Then('the view does not show the sign', async () => {
			expect(await page().shownText()).toContain('done');
			expect(await page().shownText()).not.toContain('graspmark');
		});
		Then('the view shows the sign', async () => expect(await page().shownText()).toContain(SEND_SIGN));
		And('VS Code got the letter and the empty box as one change', async () => {
			const texts = (await page().postedMessages()).slice(postedBefore).map(({ text }) => text);
			expect(texts).toEqual([textOf('xquestion\\n\\n- [ ] done SIGN\\n')]);
		});

		And('VS Code got the whole change at once', async () => {
			const texts = (await page().postedMessages()).slice(postedBefore).map(({ text }) => text);
			expect(texts).toEqual([file.text]);
		});
		And('the done box is clicked and its tick is in the document', async () => {
			// The letter typed before has to be there too.
			await expect.poll(() => file.text !== file.onDisk, REACT_LIMIT).toBe(true);
			await page().clickFirstCheckbox();
			await expect.poll(() => file.text, REACT_LIMIT).toContain('[x]');
			await settle();
		});
		And('another program writes {string} at the moment of Ctrl+S', async (_ctx, text: string) => {
			file.writeOnDisk(textOf(text));
			expect(await file.save()).toBe(true);
		});
		Given('a question file with a ticked box and unsaved changes is open', async () => {
			await open(QUESTION);
			await typeAtStart('a');
			file.refusesSaves = true;
			await pressAndWait('Send', 5);
			await barHasButton('Save');
			file.refusesSaves = false;
		});
		And('the bar never said that the file has changed', async () => {
			await settle();
			expect(await page().saidByBar()).not.toContain(CHANGED);
		});
		And('VS Code trims the spaces at the ends of lines when it saves', () => {
			file.trimsSpaces = true;
		});

		// What VS Code did, from the run before the tests.
		Given('a question file in VS Code', () => undefined);
		Given('a question file in VS Code, opened with one click', () => undefined);
		Given('a question file in VS Code with {string} line endings', () => undefined);
		When('"Send" is pressed and another file is opened', () => undefined);
		When('an answer is typed and "Send" is pressed', () => undefined);
		let crossed: NonNullable<WindowObservations['crossedFiles']>[number];
		When('an answer is typed, "Send" is pressed and another program writes the file with {string}', (_ctx, how: string) => {
			crossed = readWindowObservations().crossedFiles!.find((one) => one.how === how)!;
			expect(crossed).toBeDefined();
		});
		When('it was sent, another answer is typed and "Send" is pressed again', () => undefined);
		When('a letter is typed while its ticked box is saved', () => undefined);
		Then('the file on the disk has the ticked box', () => {
			const { inBackground } = seenInWindow();
			expect(inBackground.wasPreview, 'the next file would have replaced the tab').toBe(true);
			expect(inBackground.after).toBe(inBackground.before.replace('[ ]', '[x]'));
		});
		Then('the file on the disk differs only by the answer and the tick', () => {
			const { before, answer, first } = seenInWindow();
			expect(before).toContain('\r\n');
			expect(first.file).toBe(`${answer}${before.replace('[ ]', '[x]')}`);
		});
		And('the bar in VS Code said {string}', (_ctx, text: string) => {
			expect(seenInWindow().first.bar).toContain(text);
		});
		Then('the file on the disk has both answers and the ticked box', () => {
			const { before, answer, secondAnswer, second } = seenInWindow();
			expect(second.changedBar).toContain('Changed after sending');
			expect(second.file).toBe(`${answer}${secondAnswer}${before.replace('[ ]', '[x]')}`);
		});
		Then('the formatted view shows the new question and the answer below it, not saved', () => {
			const [question] = crossed.written.split('\r\n');
			expect(crossed.after.shownText.split('\n').slice(0, 2)).toEqual([question, `${crossed.answer}question`]);
			expect(crossed.after.unsaved, 'mark of unsaved changes').toBe(true);
		});
		And('the bar in VS Code says {string} with the button {string}', (_ctx, text: string, button: string) => {
			expect(crossed.after.bar).toEqual({ text, button });
		});
		And('the file on the disk is the one of the other program, with an empty done box', () => {
			expect(crossed.after.file).toBe(crossed.written);
			expect(crossed.written).toContain('- [ ] done');
		});
		Then('VS Code shows no unsaved changes, but Graspmark says "not saved"', () => {
			const { changedWhileSaving } = readObservations();
			expect(changedWhileSaving).toEqual({ markedAsChanged: false, fileHasText: false, saidSaved: false, savedAgain: true });
		});
	});

	registerAllScenarios(feature, Rule);
});
