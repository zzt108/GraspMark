import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { SEND_SIGN } from '../../../src/doneBox';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { QuestionFile } from '../../support/questionFile';
import { readObservations, readWindowObservations } from '../../support/observed';

const feature = await loadFeature('features/Send.feature');

const textOf = (written: string) => written.replaceAll('\\n', '\n').replaceAll('SIGN', SEND_SIGN);
const QUESTION = textOf('question\\n\\n- [ ] done SIGN\\n');
/** Until the page, the host and the stand-in for VS Code have told each other everything. */
const REACT_LIMIT = { timeout: 5000 };
/** For something that should not happen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

let file: QuestionFile;
let pages: EditorPage[] = [];
let postedBefore = 0;

const page = () => pages[0]!;

async function open(text: string, views = 1): Promise<void> {
	file = new QuestionFile(text);
	for (let i = 0; i < views; i++) {
		const opened = await openEditorPage(builtPageHtml(), undefined, [], file.connect);
		pages.push(opened);
		await expect.poll(() => opened.editorText(), REACT_LIMIT).toBe(text);
	}
	await settle();
}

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

const seenInWindow = () => {
	const { sentFile } = readWindowObservations();
	expect(sentFile, 'observation of the question file').toBeDefined();
	return sentFile!;
};

vi.setConfig({ testTimeout: 30_000 });

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario, AfterAllScenarios }) => {
	AfterEachScenario(async () => {
		await Promise.all(pages.map((opened) => opened.close()));
		pages = [];
	});
	AfterAllScenarios(closeBrowser);

	defineSteps(({ Given, When, Then, And }) => {
		Given('the question file is open', () => open(QUESTION));
		Given('the question file is open in two views', () => open(QUESTION, 2));
		Given('a file with {string} is open', (_ctx, text: string) => open(textOf(text)));
		Given('the question file was sent', async () => {
			await open(QUESTION);
			await pressAndWait('Send', 5);
			await barSays('Sent', '');
			postedBefore = (await page().postedMessages()).length;
		});
		And('VS Code does not react yet', () => file.hold());

		for (const Step of [When, And]) {
			Step('{string} is pressed and {number} seconds pass', (_ctx, button: string, seconds: number) =>
				pressAndWait(button, seconds),
			);
			Step('{string} is pressed', async (_ctx, button: string) => {
				await barHasButton(button);
				await page().clickSendBar(button);
			});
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
			Step('another program writes {string}', (_ctx, text: string) => file.writeOnDisk(textOf(text)));
			Step('another editor changes the text to {string}', async (_ctx, text: string) => {
				await settle();
				file.change(textOf(text));
			});
			Step('{string} is clicked twice at once and {number} seconds pass', (_ctx, button: string, seconds: number) =>
				pressAndWait(button, seconds, 2),
			);
			Step('Ctrl+Z is pressed', () => page().press('Control+z'));
			Step('Ctrl+Z is pressed twice', async () => {
				await page().press('Control+z');
				await page().press('Control+z');
			});
			Step('the done box is clicked', () => page().clickFirstCheckbox());
		}
		And('{string} is typed', (_ctx, keys: string) => page().type(keys));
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
			await page().clickSendBarAtChange();
			file.change(textOf(text));
			await expect.poll(() => page().editorText(), REACT_LIMIT).toBe(textOf(text));
		});
		And('the cursor moves', () => page().setCursor(3));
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
		When('the cursor is in the first line', () => page().setCursor(0));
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
			Step('the file holds {string}', (_ctx, text: string) =>
				expect.poll(() => file.onDisk, REACT_LIMIT).toBe(textOf(text)),
			);
			Step('the document holds {string}', async (_ctx, text: string) => {
				await expect.poll(() => file.text, REACT_LIMIT).toBe(textOf(text));
				await settle();
				expect(file.text).toBe(textOf(text));
				expect(await page().editorText()).toBe(textOf(text));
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
			Step('the done box is empty in the document', async () => {
				await settle();
				expect(file.text).toContain('[ ]');
				expect(file.text).not.toContain('[x]');
			});
		}
		Then('there is no bar', async () => expect(await page().sendBar()).toBeUndefined());
		Then('the view does not show the sign', async () => {
			expect(await page().shownText()).toContain('done');
			expect(await page().shownText()).not.toContain('graspmark');
		});
		Then('the view shows the sign', async () => expect(await page().shownText()).toContain(SEND_SIGN));
		Then('both bars say {string}', async (_ctx, text: string) => {
			await barSays(text, '');
			await barSays(text, '', 1);
		});
		And('VS Code got the letter and the empty box as one change', async () => {
			const texts = (await page().postedMessages()).slice(postedBefore).map(({ text }) => text);
			expect(texts).toEqual([textOf('xquestion\\n\\n- [ ] done SIGN\\n')]);
		});

		// What VS Code did, from the run before the tests.
		Given('a question file in VS Code', () => undefined);
		Given('a question file in VS Code, opened with one click', () => undefined);
		Given('a question file in VS Code with {string} line endings', () => undefined);
		When('"Send" is pressed and another file is opened', () => undefined);
		When('an answer is typed and "Send" is pressed', () => undefined);
		When('an answer is typed, "Send" is pressed and another program writes the file', () => undefined);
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
		Then('the file on the disk is the one of the other program', () => {
			const { crossed } = seenInWindow();
			expect(crossed.refused.file).toBe(crossed.written);
		});
		And('the answer is still in the editor, not saved', () => {
			const { answer, crossed } = seenInWindow();
			expect(crossed.refused.shownText.split('\n')[0]).toBe(`${answer}question`);
			expect(crossed.refused.unsaved, 'mark of unsaved changes').toBe(true);
		});
		And('the bar in VS Code has no button and says {string}', (_ctx, text: string) => {
			expect(seenInWindow().crossed.refused.bar).toEqual({ text, button: '' });
		});
		And('the command "File: Revert File" is run after the countdown', () => {
			expect(seenInWindow().crossed.revertChosen, 'the command palette has the command').toBe(true);
		});
		Then('the formatted view shows the text of the other program', () => {
			const { written, reverted } = seenInWindow().crossed;
			expect(reverted.shownText.split('\n')[0]).toBe(written.split('\r\n')[0]);
			expect(reverted.file).toBe(written);
		});
		And('VS Code shows no unsaved changes', () => {
			expect(seenInWindow().crossed.reverted.unsaved).toBe(false);
		});
		And('the formatted view has the button "Send"', () => {
			expect(seenInWindow().crossed.reverted.sendButtons).toBe(1);
		});
		And('the formatted view has no bar', () => {
			expect(seenInWindow().crossed.reverted.bar).toBeUndefined();
		});
		Then('VS Code shows no unsaved changes, but Graspmark says "not saved"', () => {
			const { changedWhileSaving } = readObservations();
			expect(changedWhileSaving).toEqual({ markedAsChanged: false, fileHasText: false, saidSaved: false, savedAgain: true });
		});
	});

	registerAllScenarios(feature, Rule);
});
