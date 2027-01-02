import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect } from 'vitest';
import { closeBrowser, type EditorPage, openEditorPage, type ColouredPart } from '../../browser/editorPage';
import type { ChangedOutside, OpenedAndClosed } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { SEND_SIGN } from '../../../src/doneBox';
import { FakeSizes } from '../../support/fakeSizes';
import { builtPageHtml } from '../../support/builtPage';
import { readObservations, readWindowObservations } from '../../support/observed';
import { QuestionFile } from '../../support/questionFile';
import { drawing, embedded } from '../../support/picture';
import { paragraphs } from '../../support/samples';
import type { Switch, SwitchInGroups } from '../../window/observations';

const feature = await loadFeature('features/View.feature');

let fileName: string;
let opened: OpenedAndClosed;
let changed: ChangedOutside;
let page: EditorPage | undefined;
let typed: NonNullable<ReturnType<typeof readWindowObservations>['typed']>;
let switched: Switch | undefined;

/** A cell of an examples table holds `\n` as two characters. */
const DRAWING = `data:image/svg+xml;base64,${Buffer.from(drawing(100, 20)).toString('base64')}`;
const lines = (cell: string) => cell.replaceAll('\\n', '\n').replaceAll('\\t', '\t').replaceAll('·', ' ').replaceAll('¦', '|').replaceAll('EMBEDDED', embedded(40, 20)).replaceAll('DRAWING', DRAWING);

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined;
	});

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
		const fileHoldsLine = (bytes: string, line: string) => {
			expect(Buffer.from(bytes, 'base64').toString()).toBe(`${line}\n`);
		};
		And('the file holds the line {string}', (_ctx, line: string) => {
			fileHoldsLine(typed.bytesAfterSaving, line);
		});
		Then('the file holds the line {string}', (_ctx, line: string) => {
			fileHoldsLine(boldSeen!.bytesAfterSaving, line);
		});

		let boldSeen: NonNullable<ReturnType<typeof readWindowObservations>['bold']> | undefined;
		When('all of its line is selected and {string} is pressed', (_ctx, key: string) => {
			boldSeen = readWindowObservations().bold!;
			expect(boldSeen).toMatchObject({ openedText: typed.openedText, key });
		});
		And('the side bar of VS Code is still there', () => {
			expect(boldSeen!.sideBarVisible).toBe(true);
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

		let other: NonNullable<ReturnType<typeof readWindowObservations>['otherLanguage']>;
		Given('{string} in the plain-text editor, with the language {string}', (_ctx, file: string, language: string) => {
			other = readWindowObservations().otherLanguage!;
			expect(other).toMatchObject({ file, language });
		});
		When('the user presses {string} twice', (_ctx, using: string) => {
			expect(other.switches.map((s) => s.with)).toEqual([using, using]);
		});
		Then('{string} is shown first in the {string} and then in the {string}', (_ctx, file: string, first: string, second: string) => {
			expect(other.switches).toMatchObject([{ to: first, activeFile: file }, { to: second, activeFile: file }]);
		});

		let outside: NonNullable<ReturnType<typeof readWindowObservations>['outsideFolder']>;
		Given('{string} outside the opened folder, in the plain-text editor', (_ctx, file: string) => {
			outside = readWindowObservations().outsideFolder!;
			expect(outside).toMatchObject({ file, openedIn: 'plain text' });
		});
		When('the user presses {string} and then {string}, twice', (_ctx, first: string, second: string) => {
			expect(outside.rounds.map((round) => round.keys)).toEqual([[first, second], [first, second]]);
		});
		Then('{string} goes to the Explorer both times and does not switch the view', (_ctx, key: string) => {
			expect(outside.rounds.map((round) => round.keys[0])).toEqual([key, key]);
			// With a Markdown file selected there, a key that asks for the selected file would work too.
			expect(outside.rounds.flatMap((round) => round.chosenInExplorer).filter((name) => /\.md$/i.test(name))).toEqual([]);
			expect(outside.rounds.map((round) => round.explorerHasFocus)).toEqual([true, true]);
			expect(outside.rounds.map((round) => round.viewBefore)).toEqual(['plain text', 'formatted view']);
		});
		And('the views after {string} are {string} and {string}', (_ctx, key: string, first: string, second: string) => {
			expect(outside.rounds.map((round) => round.keys[1])).toEqual([key, key]);
			expect(outside.rounds.map((round) => round.viewAfter)).toEqual([first, second]);
		});

		let elsewhere: NonNullable<ReturnType<typeof readWindowObservations>['pressedElsewhere']>[number];
		Given('{string} is the active tab and the focus is in the {string}', (_ctx, file: string, focus: string) => {
			elsewhere = readWindowObservations().pressedElsewhere!.find((one) => one.focus === focus)!;
			expect(elsewhere).toMatchObject({ file, tabsBefore: [file] });
		});
		When('the user presses {string} there', (_ctx, key: string) => {
			expect(elsewhere.key).toBe(key);
		});
		Then('the view after it is {string}', (_ctx, view: string) => {
			expect(elsewhere).toMatchObject({ viewAfter: view, tabsAfter: elsewhere.tabsBefore });
		});
		Then('{string} is still the only tab', (_ctx, file: string) => {
			expect(elsewhere.tabsAfter).toEqual([file]);
		});

		let cancelled: NonNullable<ReturnType<typeof readWindowObservations>['cancelled']>[number];
		Given('{string} was typed behind the line {string} in the {string} and not saved', (_ctx, typedKeys: string, openedText: string, view: string) => {
			cancelled = readWindowObservations().cancelled!.find((one) => one.from === view)!;
			expect(cancelled).toMatchObject({ typedKeys, openedText });
		});
		When('the user switches with {string} and answers "Cancel"', (_ctx, using: string) => {
			expect(cancelled.with).toBe(using);
		});
		When('the user switches with {string}, answers "Cancel" and types {string} without a click', (_ctx, using: string, laterKeys: string) => {
			expect(cancelled).toMatchObject({ with: using, laterKeys });
		});
		Then('the {string} shows {string}', (_ctx, view: string, text: string) => {
			expect(cancelled).toMatchObject({ viewAfter: view, textAfterLaterKeys: text });
		});
		Then('the only tab still shows {string} in the {string}', (_ctx, text: string, view: string) => {
			expect(cancelled.tabsAfter).toHaveLength(1);
			expect(cancelled).toMatchObject({ viewAfter: view, shownText: text });
		});
		And('the changes are still unsaved', () => {
			expect(cancelled).toMatchObject({ unsaved: true, fileText: `${cancelled.openedText}\n` });
		});

		let fromPalette: NonNullable<ReturnType<typeof readWindowObservations>['fromPalette']>;
		Given('{string} is open in the formatted view, and the plain text of {string} is the active tab', (_ctx, behind: string, active: string) => {
			fromPalette = readWindowObservations().fromPalette!;
			expect(fromPalette.before).toMatchObject([{ view: 'plain text', tabs: [{ name: behind }, { name: active }] }]);
		});
		When('the command "Open plain text" is chosen in the command palette', () => {
			expect(fromPalette.offered).toBe(true);
		});
		Then('both tabs are still there and {string} is the active one', () => {
			expect(fromPalette.after).toEqual(fromPalette.before);
		});
		And('a message says {string}', (_ctx, text: string) => {
			expect(fromPalette.messages.join('\n')).toContain(text);
		});

		let inGroups: SwitchInGroups;
		const caseOf = (fits: (one: SwitchInGroups) => boolean) => {
			inGroups = readWindowObservations().inGroups!.find(fits)!;
			expect(inGroups, 'observation of the case').toBeDefined();
			expect(inGroups.before.map(({ tabs }) => tabs.length)).toEqual([1, 1]);
		};
		let wantedViews: string[];
		Given('two tab groups with one tab each: the {string} of one file and the {string} of another', (_ctx, left: string, right: string) => {
			wantedViews = [left, right];
		});
		And('the {string} group is active', (_ctx, active: string) => {
			caseOf(
				({ before, asked }) =>
					!asked &&
					!before[1]!.tabs[0]!.unsaved &&
					before.map(({ view }) => view).join() === wantedViews.join() &&
					before[active === 'left' ? 0 : 1]!.active,
			);
		});
		When('the button in the right group is clicked', () => undefined);
		Then('the button was {string}', (_ctx, name: string) => {
			expect(inGroups.button).toMatch(new RegExp(`^${name}`));
		});
		const rightGroupShows = (view: string, text: string) => {
			const [, right] = inGroups.after;
			// Also no empty tab.
			expect(right?.tabs.map(({ name }) => name)).toEqual(inGroups.before[1]!.tabs.map(({ name }) => name));
			expect(right).toMatchObject({ view, text });
		};
		And('the only tab of the right group is the same file in the {string}', (_ctx, view: string) => {
			rightGroupShows(view, inGroups.before[1]!.text);
		});
		And('the left group is as it was', () => {
			expect(inGroups.after).toHaveLength(2);
			expect({ ...inGroups.after[0], active: undefined }).toEqual({ ...inGroups.before[0], active: undefined });
		});
		Given('two tab groups, and {string} was typed behind the line {string} in the only tab of the right one', () => undefined);
		When('the button in the right group is clicked and the answer is {string}', (_ctx, answer: string) => {
			caseOf(({ name }) => name === answer);
			expect(inGroups.before[1]).toMatchObject({ text: 'alphax', tabs: [{ unsaved: true }] });
			if (answer === "Don't Save") {
				expect(inGroups.before[0]).toMatchObject({ active: true, text: 'alphaL', tabs: [{ unsaved: true }] });
			}
			expect(inGroups.asked, 'VS Code asked').toBe(true);
		});
		Given('two tab groups, and {string} was typed behind the line {string} in the formatted view of the right one', () => {
			caseOf(({ name }) => name === 'Cancel in the formatted view');
			expect(inGroups.before[1]).toMatchObject({ view: 'formatted view', text: 'alphax', tabs: [{ unsaved: true }] });
		});
		When('the button in the right group is clicked, the answer is {string} and {string} is typed without a click', () => {
			expect(inGroups.asked, 'VS Code asked').toBe(true);
		});
		Then('the formatted view in the right group shows {string}', (_ctx, text: string) => {
			expect(inGroups.textAfterLaterKeys).toBe(text);
		});
		Then('the only tab of the right group shows {string} in the {string}', (_ctx, text: string, view: string) => {
			rightGroupShows(view, text);
		});
		And('its unsaved changes are {string} and the file holds {string}', (_ctx, changes: string, text: string) => {
			expect(inGroups.after[1]!.tabs[0]!.unsaved).toBe(changes === 'there');
			expect(inGroups.fileText).toBe(`${text}\n`);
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
			expect(changed.textsAfterChange).toEqual([changed.documentText]);
		});

		Given('{string} was opened with the installed package', (_ctx, text: string) => {
			expect(readWindowObservations().writtenByProgram?.openedText).toBe(text);
		});
		When('another program adds the line {string} to the file', (_ctx, line: string) => {
			expect(readWindowObservations().writtenByProgram!.addedLine).toBe(line);
		});
		Then('the view of the window shows {string}', (_ctx, wanted: string) => {
			expect(readWindowObservations().writtenByProgram!.shownText).toBe(`${lines(wanted)}\n`);
		});
		Given('{string} was opened with the installed package, in two views side by side', (_ctx, text: string) => {
			expect(readWindowObservations().twoViews?.openedText).toBe(text);
		});
		When('{string} is typed behind it in the first one', (_ctx, key: string) => {
			const { keys, shownWhereTyped } = readWindowObservations().twoViews!;
			expect(keys[0]).toBe(key);
			expect(shownWhereTyped[0], 'the key arrived').toContain(key);
		});
		Then('the second one shows {string}', (_ctx, wanted: string) => {
			expect(readWindowObservations().twoViews!.shownInSecond).toBe(`${wanted}\n`);
		});
		When('this document and another one are saved', () => {
			// Without the change before, the save of this document would do nothing.
			expect(changed.textsAfterChange).toHaveLength(1);
		});
		Then('the page receives nothing', () => {
			expect(changed.textsAfterSaving).toEqual([]);
		});
		Given('two formatted views of a document with the line {string}', (_ctx, line: string) => {
			expect(readObservations().twoViews!.contentBefore).toBe(`${line}\n`);
		});
		When('{string} is typed behind it in the first view', (_ctx, keys: string) => {
			const { contentBefore, postedByFirst } = readObservations().twoViews!;
			expect(postedByFirst).toBe(contentBefore.replace('\n', `${keys}\n`));
		});
		Then('the second page receives the line {string} within one second', (_ctx, line: string) => {
			expect(readObservations().twoViews!.textsSentToSecond).toEqual([`${line}\n`]);
		});

		Given('the formatted view shows the paragraphs {string}', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(`${paragraphs(text)}\n`);
			await page.placeCursor(paragraphs(text).length);
			expect(await page.editorText()).toBe(`${paragraphs(text)}\n`);
		});
		When('it receives the changed paragraphs {string}', async (_ctx, text: string) => {
			await page!.receive(`${paragraphs(text)}\n`);
		});
		Then('it shows the paragraphs {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(`${paragraphs(text)}\n`);
		});

		When('the cursor is placed at {string}', async (_ctx, at: string) => {
			const [before, after] = lines(at).split('^') as [string, string];
			const text = await page!.editorText();
			const found = text.indexOf(before + after);
			expect(found, `"${before + after}" in the text`).toBeGreaterThanOrEqual(0);
			await page!.placeCursor(found + before.length);
		});
		When('the cursor or the selection is at {string}', async (_ctx, place: string) => {
			const parts = lines(place).split('^');
			const [before, selected] = parts.length === 3 ? [parts[0]!, parts[1]!] : [parts[0]!, ''];
			expect(await page!.editorText()).toBe(`${parts.join('')}\n`);
			await page!.placeCursor(before.length);
			await page!.extendSelection(selected.length);
			expect(await page!.selectedText()).toBe(selected);
		});
		Then('the editor holds exactly {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(lines(text));
		});
		Then('the view shows {any} pictures', async (_ctx, count: string) => {
			await expect.poll(() => page!.shownImages()).toBe(Number(count));
		});
		const asWideAsText = async () => {
			// The size that is kept counts, not the one of the first moment.
			await page!.laterLoads();
			const { width, room } = await page!.imageSize();
			expect(Math.abs(width - room)).toBeLessThan(2);
		};
		And('the picture is as wide as the text', asWideAsText);
		Then('the picture is still as wide as the text', asWideAsText);
		Given('a window of {number} by {number} pixels shows the Markdown {string}', async (_ctx, width: number, height: number, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.resize(width, height);
			await page.receive(`${lines(text)}\n`);
		});
		Given(
			'a window of {number} by {number} pixels shows {number} long paragraphs above the Markdown {string}',
			async (_ctx, width: number, height: number, count: number, text: string) => {
				page = await openEditorPage(builtPageHtml());
				await page.resize(width, height);
				await page.receive(`${`${'some words '.repeat(30)}\n\n`.repeat(count)}${lines(text)}\n`);
			},
		);
		Given('the view is hidden while the Markdown {string} arrives', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.setHidden(true);
			await page.receive(`${lines(text)}\n`);
			await page.laterLoads();
		});
		When('the view is scrolled to its end', () => page!.scrollToEnd());
		When('the view is shown again', () => page!.setHidden(false));
		When('the window is made {number} by {number} pixels', (_ctx, width: number, height: number) => page!.resize(width, height));
		When('the image files change', () => page!.reportChangedImageFiles());
		Then('the view shows a picture of {string} pixels', async (_ctx, size: string) => {
			const [width, height] = size.split('x').map(Number);
			await expect.poll(() => page!.imageSize()).toMatchObject({ width, height });
		});
		Then('the picture is {any} by {any} pixels', async (_ctx, width: string, height: string) => {
			await expect.poll(async () => {
				const size = await page!.imageSize();
				return [size.width, size.height].map((pixels) => Math.round(pixels * 10) / 10);
			}).toEqual([Number(width), Number(height)]);
		});
		Then('the picture is still there', async () => {
			expect(await page!.shownImages()).toBe(1);
		});
		And('the picture is {number} to {number} in shape', async (_ctx, wide: number, high: number) => {
			const { width, height } = await page!.imageSize();
			expect(width / height).toBeCloseTo(wide / high, 1);
		});
		And('no picture is loaded again', async () => {
			expect(await page!.laterLoads()).toBe(0);
		});
		And('opening it has not changed the text {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(`${lines(text)}\n`);
			expect((await page!.postedMessages()).filter(({ type }) => type === 'webviewChanged')).toEqual([]);
		});
		let images: NonNullable<ReturnType<typeof readWindowObservations>['images']>;
		Given('a document in the folder "docs" of the workspace, opened with the installed package', () => {
			images = readWindowObservations().images!;
			expect(images, 'observation of the images').toBeDefined();
		});
		const windowShows = (_ctx: unknown, address: string, shown: string) => {
			expect(images.widths[address], address).toBeDefined();
			expect(images.widths[address]! > 0 ? 'picture' : 'no picture').toBe(shown === 'picture' ? shown : 'no picture');
			expect(images.asMarkdown.includes(address), `${address} shows as Markdown`).toBe(shown === 'Markdown');
		};
		Then('the window shows the image {string} as {string}', windowShows);
		And('the window shows the image {string} as {string}', windowShows);
		When('another program writes a new picture into the file of {string}', (_ctx, address: string) => {
			expect(images.written[address]!.width).not.toBe(images.widths[address]);
		});
		Then('the window shows the new picture of {string} within one second', (_ctx, address: string) => {
			const { width, shownWidth, milliseconds } = images.written[address]!;
			expect(shownWidth).toBe(width);
			expect(milliseconds).toBeLessThan(1000);
		});

		let pasted: NonNullable<ReturnType<typeof readWindowObservations>['pastedPlain']>;
		Given('a text with formatting on the clipboard: {string} from {string}', (_ctx, text: string, html: string) => {
			pasted = readWindowObservations().pastedPlain!;
			expect(pasted, 'Windows refused the clipboard. Is the screen locked?').toBeDefined();
			expect(pasted).toMatchObject({ clipboardText: text, clipboardHtml: html });
		});
		When('{string} is pressed at the end of {string} in VS Code, and the document is saved', (_ctx, key: string, text: string) => {
			expect(pasted).toMatchObject({ key, openedText: text });
		});
		Then('the pasted file holds the line {string}', (_ctx, line: string) => {
			fileHoldsLine(pasted.bytesAfterSaving, line);
		});

		Given('the formatted view holds six pictures, each below a line of text', async () => {
			page = await openEditorPage(builtPageHtml());
			const blocks = [1, 2, 3, 4, 5, 6].map((n) => `line ${n}\n\n![a](/images/40x${300 + n}.png)\n`);
			await page.receive(blocks.join('\n'));
			await expect.poll(() => page!.shownImages()).toBeGreaterThan(0);
		});
		When('the line {string} is scrolled to the top', async (_ctx, text: string) => {
			await page!.scrollToTop(text);
		});
		Then('the line {string} does not move when an image file changes', async (_ctx, text: string) => {
			const { asked, furthest } = await page!.changeImageFiles(text);
			expect(asked, 'pictures asked for again').toBeGreaterThan(0);
			expect(furthest).toBeLessThan(2);
		});
		Then('the picture is there again', async () => {
			await expect.poll(() => page!.shownImages()).toBe(1);
		});
		When('the picture is clicked', () => page!.clickImage());
		When('the end of the line {string} is clicked', (_ctx, text: string) => page!.clickLine(text));
		const viewShows = async (_ctx: unknown, shown: string) => {
			// The text ends with a newline, which the view shows as one more line.
			await expect.poll(async () => (await page!.shownText()).replace(/\n$/, '')).toBe(lines(shown));
		};
		Then('the view shows {string}', viewShows);
		And('the view shows {string}', viewShows);
		When('{string} is clicked while the mouse moves one pixel', async (_ctx, word: string) => {
			await page!.clickWithOnePixelMove(word);
		});
		And('{string} is clicked while the mouse moves one pixel', async (_ctx, word: string) => {
			await page!.clickWithOnePixelMove(word);
		});
		When('the selected text {string} is dragged behind {string}', async (_ctx, text: string, word: string) => {
			await page!.drag(text, word);
		});
		And('the cursor is placed at the end and {string} is typed', async (_ctx, keys: string) => {
			await page!.placeCursorAtEnd();
			await page!.type(keys);
		});
		And('the view shows a table with the cells {string}', (_ctx, cells: string) =>
			expect.poll(() => page!.tableCells()).toEqual(cells.split(', ')),
		);
		Then('nothing is selected', async () => {
			expect(await page!.selectedText()).toBe('');
		});
		Then('the view shows no link', async () => {
			expect(await page!.shownLinks()).toBe(0);
		});

		const showsCells = async (_ctx: unknown, cells: string) => {
			const isShown = expect.poll(() => page!.tableCells()).toEqual(cells.split(', '));
			// Once the table was gone after a click beside it, and nobody knows why.
			await isShown.catch(async (error: Error) => {
				const [focus, selected] = [await page!.textHasFocus(), await page!.selectedText()];
				error.message += `\nFocus in the text: ${focus}, selected: ${JSON.stringify(selected)}`;
				throw error;
			});
		};
		Then('the view shows a table with the cells {string}', showsCells);
		const showsNoTable = async () => {
			await expect.poll(() => page!.tableCells()).toEqual([]);
		};
		Then('the view shows no table', showsNoTable);
		And('the view shows no table', showsNoTable);
		Then('the columns of the table are aligned {string}', async (_ctx, sides: string) => {
			expect(await page!.headerAlignments()).toEqual(sides.split(', '));
		});
		When('the cell {string} is clicked', async (_ctx, text: string) => {
			await page!.clickCell(text);
		});
		const typeKeys = async (_ctx: unknown, keys: string) => {
			await page!.type(keys);
		};
		When('{string} is typed', typeKeys);
		/** The heading "# Round 1", or `start`, and 100 short lines. */
		let longText: string;
		const openLong = async (start: string) => {
			longText = `${lines(start)}\n\n${Array.from({ length: 100 }, (_line, index) => `line ${index + 1}`).join('\n\n')}\n`;
			page = await openEditorPage(builtPageHtml());
			await page.receive(longText);
		};
		Given('the formatted view holds a long text', () => openLong('# Round 1'));
		Given('the formatted view holds a long text, begun with {string}', (_ctx, start: string) => openLong(start));
		const changes = async (_ctx: unknown, before: string, after: string) => {
			const changed = longText.replace(lines(before), lines(after));
			// An example may change nothing that counts, but it has to find its place.
			expect(longText).toContain(lines(before));
			longText = changed;
			await page!.receive(longText);
		};
		When('another program changes {string} to {string}', changes);
		And('another program changes {string} to {string}', changes);
		const buttonShows = async (_ctx: unknown, name: string) => {
			await expect.poll(async () => (await page!.jumpButtons()).shown).toContain(name);
		};
		Then('the button {string} shows', buttonShows);
		const buttonHides = async (_ctx: unknown, name: string) => {
			// It shows and hides after the editor has measured.
			await new Promise((resolve) => setTimeout(resolve, 100));
			await expect.poll(async () => (await page!.jumpButtons()).shown).not.toContain(name);
		};
		Then('the button {string} does not show', buttonHides);
		And('the button {string} does not show', buttonHides);
		And('the flashes have ended', async () => {
			await expect.poll(async () => (await page!.jumpButtons()).flashing, { timeout: 4000 }).toEqual([]);
		});
		const flashes = async (_ctx: unknown, name: string) => {
			await expect.poll(async () => (await page!.jumpButtons()).flashing).toContain(name);
		};
		Then('the button {string} flashes', flashes);
		Then('the button {string} flashes again', flashes);
		And('the Backspace key is pressed twice', async () => {
			await page!.press('Backspace');
			await page!.press('Backspace');
		});
		Then('the button {string} asks to be pressed', async (_ctx, name: string) => {
			await expect.poll(async () => (await page!.jumpButtons()).asking).toContain(name);
		});
		const asksNot = async (_ctx: unknown, name: string) => {
			await buttonShows(_ctx, name);
			expect((await page!.jumpButtons()).asking).not.toContain(name);
		};
		Then('the button {string} does not ask to be pressed', asksNot);
		And('the button {string} does not ask to be pressed', asksNot);
		Then('the line {string} is in view', async (_ctx, line: string) => {
			await expect.poll(() => page!.sees(line)).toBe(true);
		});
		const seenAndMarked = async (_ctx: unknown, line: string) => {
			await expect.poll(() => page!.sees(line)).toBe(true);
			await expect.poll(async () => (await page!.jumpButtons()).marked).toBe(line);
		};
		Then('the line {string} is in view and marked', seenAndMarked);
		Then('the line {string} is in view and marked once more', seenAndMarked);
		When('the view is scrolled to its end again', () => page!.scrollToEnd());
		And('the view is scrolled to its end', () => page!.scrollToEnd());
		Then('the first line is {string}', async (_ctx, line: string) => {
			await expect.poll(async () => (await page!.editorText()).split('\n')[0]).toBe(line);
		});
		When('the button {string} is pressed with the Enter key, and {string} is typed', async (_ctx, name: string, keys: string) => {
			await page!.pressOnButton(name, 'Enter');
			await expect.poll(async () => (await page!.jumpButtons()).shown).not.toContain(name);
			await page!.typeWhereTheFocusIs(keys);
		});
		And('only {string} and {string} float over the text, {number} pixels from the lower right corner', async (_ctx, one: string, other: string, gap: number) => {
			await expect.poll(async () => (await page!.floatingButtons()).map(({ name }) => name)).toEqual([one, other]);
			const last = (await page!.floatingButtons()).at(-1)!;
			expect({ right: last.fromRight, bottom: last.fromBottom }).toEqual({ right: gap, bottom: gap });
		});
		And('{string} is typed', typeKeys);
		When('{string} is pressed twice', async (_ctx, key: string) => {
			await page!.press(key);
			await page!.press(key);
		});
		And('{string} is pressed twice', async (_ctx, key: string) => {
			await page!.press(key);
			await page!.press(key);
		});
		And('the lines {string} are inserted', async (_ctx, text: string) => {
			// As pasted: typing Enter would write what fits the place, not a plain new line.
			await page!.insert(lines(text));
		});
		const leftBy = async (_ctx: unknown, way: string) => {
			if (way === 'click') {
				await page!.clickLine('after');
				return;
			}
			// One press for each line of the table and the empty line behind it at most.
			const key = way === 'arrow up' ? 'ArrowUp' : 'ArrowDown';
			for (let i = 0; i < 4 && (await page!.tableCells()).length === 0; i++) await page!.press(key);
		};
		When('the table is left by {string}', leftBy);
		And('the table is left by {string}', leftBy);
		And('tables cannot be drawn', async () => {
			await page!.breakTables();
			// The drawn table stays until its text is new.
			const text = await page!.editorText();
			await page!.receive('');
			await page!.receive(text);
		});
		And('the editor holds the Markdown {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(`${lines(text)}\n`);
		});

		const pressed = async (_ctx: unknown, key: string) => {
			await page!.press(key);
		};
		When('{string} is pressed once', pressed);
		And('{string} is pressed once', pressed);
		const COLOUR = 'rgb(1, 2, 3)';
		When('the theme gives {string} a colour of its own', async (_ctx, variable: string) => {
			await page!.setThemeColour(variable, COLOUR);
		});
		Then('the {any} has that colour', async (_ctx, part: ColouredPart) => {
			expect(await page!.colourOf(part)).toBe(COLOUR);
		});
		And('the key {string} is pressed and undone', async (_ctx, key: string) => {
			await page!.press(key);
			await page!.press('Control+z');
		});
		When('{string} is pressed and {string} is typed', async (_ctx, key: string, keys: string) => {
			await page!.press(key);
			await page!.type(keys);
		});

		const clickButton = async (_ctx: unknown, name: string) => {
			await page!.clickButton(name.replaceAll('·', ' '));
		};
		When('the button {string} is clicked', clickButton);
		When('the button {string} is clicked again', clickButton);
		And('the button {string} is clicked', clickButton);
		When('the button {string} is clicked a third time', clickButton);
		And('the button {string} is clicked again', clickButton);
		And('the selected text is dragged from {string} to {string}', async (_ctx, from: string, to: string) => {
			await page!.dragSelection(lines(from), lines(to));
		});
		And('an input method writes {string} and takes it back', async (_ctx, letter: string) => {
			await page!.compose(letter);
			expect(await page!.editorText()).toContain(letter);
			await page!.compose('');
		});
		// A "┃" at the start stands for the bar.
		Then('the lines of the view are {string}', async (_ctx, wanted: string) => {
			const shown = () => page!.linesWithBars().then((all) => all.map(({ text, bar }) => `${bar ? '┃' : ''}${text}`));
			await expect.poll(async () => (await shown()).join('\n')).toBe(lines(wanted));
		});
		Then('the letters {string} and {string} are equally wide', async (_ctx, one: string, other: string) => {
			expect(await page!.widthOfLetter(one)).toBeCloseTo(await page!.widthOfLetter(other), 1);
		});
		// A button by its name, a key by its name, or letters to type.
		And('the user does {string}', async (_ctx, all: string) => {
			const steps = all.split(', ');
			// The editor undoes quick steps as one, so there a person takes a moment between them.
			const slowly = steps.includes('Ctrl+z');
			for (const step of steps) {
				if (slowly) await new Promise((done) => setTimeout(done, 600));
				if (/^(Bold|Italic|Struck|Code)$/.test(step)) await page!.clickButton(step);
				else if (/^(Ctrl\+.*|Backspace|Delete|Arrow.*)$/.test(step)) await page!.press(step.replace('Ctrl', 'Control'));
				else await page!.type(step);
			}
		});
		// One "^" is the cursor. The text between two of them is selected.
		Then('the editor holds {string} with the cursor or the selection there', async (_ctx, wanted: string) => {
			const text = await page!.editorText();
			const selected = await page!.selectedMarkdown();
			const head = await page!.cursor();
			const from = head - selected.length;
			expect(`${text.slice(0, from)}^${selected}${selected && '^'}${text.slice(head)}`).toBe(`${lines(wanted)}\n`);
		});
		And('the keyboard types {string}', async (_ctx, keys: string) => {
			await page!.typeWhereTheFocusIs(keys);
		});

		Given('the formatted view holds the Markdown {string}', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(`${lines(text)}\n`);
			expect(await page.editorText()).toBe(`${lines(text)}\n`);
		});
		Given('the formatted view holds the Markdown {string}, without a line break at the end', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(lines(text));
			expect(await page.editorText()).toBe(lines(text));
		});
		const receiveMarkdown = async (_ctx: unknown, text: string) => {
			await page!.receive(`${lines(text)}\n`);
		};
		When('the view receives the Markdown {string}', receiveMarkdown);
		And('the view receives the Markdown {string}', receiveMarkdown);
		And('all of the text is selected', async () => {
			await page!.selectAll();
		});
		And('the text {string} is selected', async (_ctx, text: string) => {
			await page!.selectText(lines(text).length);
		});
		And('the shortcut {string} is pressed', async (_ctx, key: string) => {
			await page!.press(key.replace('Ctrl', 'Control'));
		});
		When('the shortcut {string} is pressed', async (_ctx, key: string) => {
			await page!.press(key.replace('Ctrl', 'Control'));
		});
		Then('the editor holds the Markdown {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(`${lines(text)}\n`);
		});
		And('the cursor is at its end', () => page!.placeCursorAtEnd());
		When('the keys {string} are pressed one after the other', async (_ctx, keys: string) => {
			for (const key of keys.split(', ')) await page!.pressAnywhere(key.replace('Ctrl', 'Control').replace('+K', '+k'));
		});
		And('VS Code gets the keys {string}', async (_ctx, keys: string) => {
			const gets = (await page!.keysForVsCode()).map((key) => key.toLowerCase());
			expect(gets.slice(0, keys.split(', ').length)).toEqual(keys.toLowerCase().split(', '));
		});
		And('{string} seconds pass before {string} is typed', async (_ctx, seconds: string, key: string) => {
			await page!.stopClock();
			await page!.passTime(Number(seconds) * 1000);
			await page!.pressAnywhere(key);
		});
		And('the text loses the focus and gets it back before {string} is typed', async (_ctx, key: string) => {
			await page!.loseFocus();
			await page!.placeCursorAtEnd();
			await page!.pressAnywhere(key);
		});
		let zen: NonNullable<ReturnType<typeof readWindowObservations>['zenMode']>;
		Given('a document with the line {string}, open in VS Code in the formatted view', (_ctx, text: string) => {
			zen = readWindowObservations().zenMode!;
			expect(zen).toMatchObject({ openedText: text, before: false });
		});
		When('Ctrl+K and then Z is pressed', () => undefined);
		Then('VS Code is in Zen Mode', () => {
			expect(zen.after).toBe(true);
		});
		And('the view still shows {string}', (_ctx, text: string) => {
			expect(zen.shownText).toBe(text);
		});
		When('VS Code takes the focus from the view and gives it back', async () => {
			await page!.takeFocusAndGiveBack();
		});
		When('VS Code takes the focus from the view', () => page!.takeFocus());
		And('VS Code gives the focus back to the view', () => page!.giveFocus());
		When('VS Code gives the focus to the view for the first time', async () => {
			await page!.giveFocus();
		});
		And('{string} is typed without a click', async (_ctx, letter: string) => {
			await page!.pressAnywhere(letter);
		});
		And('the button {string} has the focus', async (_ctx, name: string) => {
			await page!.focusButton(name);
		});
		Then('the focus is on the button {string}', async (_ctx, name: string) => {
			expect(await page!.focusedName()).toContain(name);
		});
		Then('nothing in the view has the focus', async () => {
			expect(await page!.focusedName()).toBeUndefined();
		});
		let focusReturns: Record<string, string>;
		let typedLetter: string;
		let focusEvent: string;
		Given('the cursor is at the end of {string} in VS Code in the formatted view', (_ctx, text: string) => {
			const seen = readWindowObservations();
			expect(seen.zenMode!.openedText).toBe(text);
			focusReturns = seen.focusReturns!;
		});
		When('{string} and {string} is typed without a click', (_ctx, event: string, letter: string) => {
			focusEvent = event;
			typedLetter = letter;
		});
		Then('the view in VS Code shows {string}', (_ctx, text: string) => {
			expect(text.endsWith(typedLetter)).toBe(true);
			expect(focusReturns[focusEvent]).toBe(text);
		});
		And('the page has asked the host for a {string}', async (_ctx, type: string) => {
			expect(await page!.postedMessages()).toContainEqual({ type });
		});


		const clickAt = async (marked: string, button: 'left' | 'right' = 'left', times = 1) => {
			await page!.mouseTo(lines(marked));
			for (let click = 1; click <= times; click++) {
				await page!.mouseDown(button, click);
				await page!.mouseUp(button, click);
			}
		};
		const clickWithKey = async (key: string, at: string) => {
			await page!.holdKey(key);
			await clickAt(at);
			await page!.releaseKey(key);
		};
		const presses: Record<string, (at: string) => Promise<void>> = {
			clicks: (at) => clickAt(at),
			'clicks 2 times': (at) => clickAt(at, 'left', 2),
			'clicks 3 times': (at) => clickAt(at, 'left', 3),
			'clicks with Ctrl': (at) => clickWithKey('Control', at),
			'clicks with Shift': (at) => clickWithKey('Shift', at),
			'clicks the right button': (at) => clickAt(at, 'right'),
			'is a finger that taps': (at) => page!.tap(at),
		};
		const press = (_ctx: unknown, way: string, at: string) => presses[way]!(at);
		When('the mouse {any} at {string}', press);
		And('the mouse {any} at {string}', press);
		When('the mouse clicks into the cell {any} of row {any}', async (_ctx, column: string, row: string) => {
			await page!.mouseToCell(Number(row), Number(column));
			await page!.mouseDown();
			await page!.mouseUp();
		});
		const besideTable = (_ctx: unknown, text: string) => page!.mouseBesideTable(text);
		When('the mouse is moved beside the table, to the height of {string}', besideTable);
		And('the mouse is moved beside the table, to the height of {string}', besideTable);
		And('the button is pressed and released', async () => {
			await page!.mouseDown();
			await page!.mouseUp();
		});
		const pressAt = async (_ctx: unknown, at: string) => {
			await page!.mouseTo(lines(at));
			await page!.mouseDown();
		};
		When('the button is pressed at {string}', pressAt);
		And('the button is pressed at {string}', pressAt);
		And('the mouse is moved to {string}', (_ctx, at: string) => page!.mouseTo(lines(at)));
		And('the button is released', () => page!.mouseUp());
		When('the button is released', () => page!.mouseUp());
		const drag = async (_ctx: unknown, from: string, to: string) => {
			await page!.mouseTo(from);
			await page!.mouseDown();
			await page!.mouseTo(to);
			await page!.mouseUp();
		};
		When('the mouse drags from {string} to {string}', drag);
		And('the mouse drags from {string} to {string}', drag);
		And('the button is pressed for the second time, moved by 3 pixels and released', async () => {
			await page!.mouseDown('left', 2);
			await page!.mouseBy(3, 0);
			await page!.mouseUp('left', 2);
		});
		Then('the page asks for the settings once', async () => {
			const posted = (await page!.postedMessages()).map(({ type }) => type);
			expect(posted.filter((type) => type !== 'initialized')).toEqual(['openSettings']);
		});
		When('the gear is clicked with the installed package', () => {
			expect(readWindowObservations().settingsScreen, 'observation of the settings screen').toBeDefined();
		});
		Then('the settings screen shows these settings and no other', (_ctx, table: { setting: string }[]) => {
			expect(readWindowObservations().settingsScreen).toEqual(table.map(({ setting }) => setting));
		});
		const openWithoutToolbar = async (text: string) => {
			page = await openEditorPage(builtPageHtml(), undefined, [], undefined, false);
			await page.receive(text);
		};
		Given('the toolbar is hidden and the view holds the Markdown {string}', (_ctx, text: string) =>
			openWithoutToolbar(`${lines(text)}\n`),
		);
		Given('the toolbar is hidden and a question file is open', async () => {
			const file = new QuestionFile(`question\n\n- [ ] done ${SEND_SIGN}\n`);
			page = await openEditorPage(builtPageHtml(), undefined, [], file.connect, false);
			await expect.poll(() => page!.editorText()).toBe(file.text);
		});
		Given('the toolbar is hidden and the view holds {number} lines, with a scroll bar of {number} pixels', async (_ctx, count: number, width: number) => {
			await openWithoutToolbar(Array.from({ length: count }, (_, i) => `line ${i}`).join('\n'));
			await page!.showScrollBar(width);
		});
		When('the cursor is placed at the end of the text', () => page!.placeCursorAtEnd());
		Then('the bar counts down', async () => {
			expect(await page!.sendBar()).toMatchObject({ button: 'Undo' });
		});
		And('the cursor is in the lowest line of the view', async () => {
			await page!.cursorToLowestLine();
			const { bottom, areaBottom } = await page!.placeInView('cursor');
			expect(areaBottom - bottom, 'the toolbar would push the line out').toBeLessThan(30);
		});
		And('the line of the cursor is still in view', async () => {
			const { top, bottom, areaTop, areaBottom } = await page!.placeInView('cursor');
			expect(top).toBeGreaterThanOrEqual(areaTop);
			expect(bottom).toBeLessThanOrEqual(areaBottom);
		});
		When('the button {string} has the focus, and the focus goes to the command palette', (_ctx, name: string) =>
			page!.focusOutside(name),
		);
		And('the toolbar is hidden from there', async () => {
			await page!.receiveToolbar(false);
			await expect.poll(() => page!.toolbarIsInView()).toBe(false);
			expect(await page!.textHasFocus(), 'the text took the focus from the palette').toBe(false);
		});
		And('the focus comes back to the view', () => page!.focusComesBack());
		When('the buttons {string} are pressed with the Enter key', async (_ctx, names: string) => {
			for (const name of names.split(' and ')) await page!.pressOnButton(name, 'Enter');
			await expect.poll(() => page!.toolbarIsInView()).toBe(names.includes('Show'));
		});
		Then('the toolbar is in view', () => expect.poll(() => page!.toolbarIsInView()).toBe(true));
		Then('the toolbar is not in view', () => expect.poll(() => page!.toolbarIsInView()).toBe(false));
		Then('no toolbar was in the page at any moment', async () => {
			expect(await page!.wasEverInPage('cm-content'), 'the text was seen').toBe(true);
			expect(await page!.wasEverInPage('graspmark-toolbar')).toBe(false);
		});
		Then('the button {string} is at the right end of the toolbar', async (_ctx, name: string) => {
			const { names, fromRight } = await page!.toolbarButtons();
			expect(names.at(-1)).toBe(name);
			expect(fromRight).toBeCloseTo(0, 0);
		});
		Then('each name in the heading menu has {number} pixels of room at both sides', async (_ctx, pixels: number) => {
			// "Paragraph" and six headings.
			expect(await page!.headingMenuRoom()).toEqual(Array(7).fill({ left: pixels, right: pixels }));
		});
		And('no button floats over the text', async () => {
			expect(await page!.floatingButtons()).toEqual([]);
		});
		const onlyOneFloats = async (name: string) => {
			await expect.poll(async () => (await page!.floatingButtons()).map((button) => button.name)).toEqual([name]);
			return (await page!.floatingButtons())[0]!;
		};
		And('only {string} floats over the text, {number} pixels from the lower right corner', async (_ctx, name: string, pixels: number) => {
			const { fromRight, fromBottom } = await onlyOneFloats(name);
			expect(fromRight).toBeCloseTo(pixels, 0);
			expect(fromBottom).toBeCloseTo(pixels, 0);
		});
		And('only {string} floats over the text, {number} pixels above the bar', async (_ctx, name: string, pixels: number) => {
			expect((await onlyOneFloats(name)).aboveBar).toBeCloseTo(pixels, 0);
		});
		Then('the last line is above the button {string}', async (_ctx, name: string) => {
			const named = async () => (await page!.floatingButtons()).find((button) => button.name === name);
			await expect.poll(named).toBeDefined();
			const { top } = (await named())!;
			await expect.poll(() => page!.bottomOfLastLine()).toBeLessThanOrEqual(top);
		});
		let toolbar: NonNullable<ReturnType<typeof readWindowObservations>['toolbar']>;
		/** What the window showed after the click of this example, and after its step `When`. */
		let afterClick: typeof toolbar.hidden;
		let toolbarAfter: typeof toolbar.hidden;
		const seeToolbar = () => {
			toolbar = readWindowObservations().toolbar!;
			expect(toolbar, 'observation of the toolbar').toBeDefined();
		};
		const inBoth = (shown: boolean) => ({ toolbars: [shown, shown], showButtons: shown ? [0, 0] : [1, 1] });
		Given('two views of one document, opened with the installed package', () => {
			seeToolbar();
			expect(toolbar.before).toMatchObject(inBoth(true));
			afterClick = toolbar.hidden;
		});
		Given('two views of one document in VS Code, with the toolbar hidden', () => {
			seeToolbar();
			expect(toolbar.hidden).toMatchObject(inBoth(false));
		});
		Given('two views of one document in VS Code, and a settings file with a syntax error', () => {
			seeToolbar();
			expect(toolbar.shownAgain).toMatchObject(inBoth(true));
			afterClick = toolbar.refused;
		});
		When('{string} is clicked in one of them', (_ctx, name: string) => {
			expect(name).toBe('Hide toolbar');
			toolbarAfter = afterClick;
		});
		When('the command {string} is run', (_ctx, name: string) => {
			expect(toolbar.commandOffered, `the command palette has "${name}"`).toBe(true);
			toolbarAfter = toolbar.shownAgain;
		});
		Then('neither view has the toolbar, and each has the button {string}', (_ctx, _name: string) => {
			expect(toolbarAfter).toMatchObject(inBoth(false));
		});
		Then('both views have the toolbar, and neither has the button {string}', (_ctx, _name: string) => {
			expect(toolbarAfter).toMatchObject(inBoth(true));
		});
		And('the setting of the toolbar is false', () => {
			expect(toolbarAfter.setting).toBe(false);
		});
		And('VS Code shows a message that says {string}', (_ctx, text: string) => {
			expect(toolbar.refused.fileUnchanged, 'the settings file is as before the click').toBe(true);
			expect(toolbar.refused.messages.join('\n')).toContain(text);
		});
		And('Enter is pressed on the button {string}', (_ctx, name: string) => page!.pressOnButton(name, 'Enter'));
		And('the button is pressed for the second time and the mouse moved to {string}', async (_ctx, to: string) => {
			await page!.mouseDown('left', 2);
			await page!.mouseTo(to);
		});
		And('the second click of a double click lands at {string}', async (_ctx, at: string) => {
			await page!.mouseTo(at);
			await page!.mouseDown('left', 2);
			await page!.mouseUp('left', 2);
		});
		And('100 lines come from outside above the table', async () => {
			await page!.receive(`${'new\n'.repeat(100)}${await page!.editorText()}`);
		});
		Given('a table of three rows far below the first line', async () => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(`first\n\n${'text\n\n'.repeat(200)}| a |\n| - |\n| quick |\n| 2 |\n\nend\n`);
			expect(await page.tableCells(), 'tables in the page').toEqual([]);
		});
		And('the wheel is turned until {string} is shown', (_ctx, text: string) => page!.wheelTo(text));
		Then('the selected Markdown ends with {string}', async (_ctx, end: string) => {
			const selected = await page!.selectedMarkdown();
			expect(selected.slice(0, 2)).toBe('st');
			expect(selected.slice(-lines(end).length)).toBe(lines(end));
		});
		Then('the browser gives selected letters of the table no colour', async () => {
			expect(await page!.colourOf('text of a table, by the browser')).toBe('rgba(0, 0, 0, 0)');
		});
		When('the mouse is moved to {string}', (_ctx, at: string) => page!.mouseTo(lines(at)));
		const selectedMarkdown = async (_ctx: unknown, text: string) => {
			expect(await page!.selectedMarkdown()).toBe(lines(text));
		};
		Then('the selected Markdown is {string}', selectedMarkdown);
		And('the selected Markdown is {string}', selectedMarkdown);
		And('the coloured letters of the table are {string}', async (_ctx, letters: string) => {
			expect((await page!.colouredInTables()).join('')).toBe(lines(letters));
		});
		And('the view loses its focus', () => page!.loseFocus());
		let tableClicked: NonNullable<ReturnType<typeof readWindowObservations>['tableClicked']>;
		const savedText = (after: 0 | 1) => Buffer.from(tableClicked.bytesAfterSaving[after], 'base64').toString();
		Given('a document with the text {string}, opened in the window', (_ctx, text: string) => {
			tableClicked = readWindowObservations().tableClicked!;
			expect(tableClicked, 'observation of the clicked table').toMatchObject({ openedText: `${lines(text)}\n` });
		});
		When('{string} is typed after a click in the middle of {string}', (_ctx, keys: string, word: string) => {
			expect(savedText(0)).toBe(tableClicked.openedText.replace(word, `${word.slice(0, 3)}${keys}${word.slice(3)}`));
		});
		And('{string} is typed after a drag over {string} in {string}', (_ctx, keys: string, dragged: string, word: string) => {
			expect(savedText(1)).toBe(savedText(0).replace(word, word.replace(dragged, keys)));
		});
		Then('the table was drawn until each release', () => {
			const all = { before: true, pressed: true };
			expect(tableClicked.drawn).toEqual([all, all]);
		});
		And('the saved text is {string}', (_ctx, text: string) => {
			expect(savedText(1)).toBe(`${lines(text)}\n`);
		});
		Given('a paragraph that wraps, above a table', async () => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(`${'word '.repeat(80)}\n\n| a |\n| - |\n| 1 |\n`);
		});
		When('the mouse clicks behind the first line of the paragraph', async () => {
			await page!.mouseBehindFirstLine();
			await page!.mouseDown();
			await page!.mouseUp();
		});
		Then('the cursor is at the height of the mouse', async () => {
			expect(await page!.cursorFromMouse()).toBeLessThan(5);
		});
		Given('a table of 200 rows with long links, between paragraphs', async () => {
			const rows = Array.from({ length: 200 }, (_, i) => `| word${i} | [link](https://example.com/${'long/'.repeat(30)}${i}) |`);
			page = await openEditorPage(builtPageHtml());
			await page.receive(`${'text\n\n'.repeat(30)}\n\n| a | b |\n| - | - |\n${rows.join('\n')}\n\n${'text\n\n'.repeat(30)}\n`);
		});
		And('the row {string} of the table is in the middle of the window', (_ctx, row: string) => page!.scrollToRow(row));
		const underMouse = async (_ctx: unknown, text: string) => {
			expect(await page!.distanceFromMouse(text)).toBeLessThanOrEqual(2);
		};
		Then('the text {string} is within 2 pixels of the height of the mouse', underMouse);
		And('the text {string} is within 2 pixels of the height of the mouse', underMouse);
	});

	defineSteps(({ Given, When, Then, And }) => {
		let sizes: FakeSizes;
		Given('the source of the text size is {string}, the code editor has {string} and the own size is {string}', (_ctx, source: string, editor: string, own: string) => {
			sizes = new FakeSizes({ source, editor: { globalValue: editor }, own: { globalValue: own } });
		});
		Given('the code editor has the text size {string}', (_ctx, size: string) => {
			sizes = new FakeSizes({ editor: { globalValue: Number(size) } });
		});
		Given('the code editor has the text size 16 at {string}', (_ctx, levels: string) => {
			sizes = new FakeSizes({ editor: Object.fromEntries(levels.split(', ').map((level) => [level, 16])) });
		});
		Given(
			"the code editor has the user's size {string} and the workspace's size {string}",
			(_ctx, user: string, workspace: string) => {
				sizes = new FakeSizes({
					editor: { globalValue: Number(user), ...(workspace && { workspaceValue: Number(workspace) }) },
				});
			},
		);
		And('the writing of the settings takes a while', () => {
			sizes.isSlow = true;
		});
		And('the settings cannot be written', () => {
			sizes.isSlow = true;
			sizes.isRefused = true;
		});
		When('the size is stepped {string}', async (_ctx, direction: string) => {
			sizes.sizes.step('a', direction === 'up' ? 1 : -1);
			await sizes.settle();
		});
		When('the size is stepped {string} {number} times while the first write runs', async (_ctx, direction: string, times: number) => {
			for (let step = 0; step < times; step++) sizes.sizes.step('a', direction === 'up' ? 1 : -1);
			await sizes.settle();
		});
		When('the text size is reset', async () => {
			sizes.sizes.reset('a');
			await sizes.settle();
		});
		Then('the formatted view of a document gets {string} pixels', (_ctx, size: string) => {
			expect(sizes.sizes.sizeOf('a')).toBe(Number(size));
		});
		And('the formatted view of a document gets {string} pixels', (_ctx, size: string) => {
			expect(sizes.sizes.sizeOf('a')).toBe(Number(size));
		});
		Then('the value {number} is written to {string}', (_ctx, value: number, level: string) => {
			expect(sizes.writes).toEqual([{ level, value }]);
		});
		Then('the view got these sizes: {number}, {number}, {number}, {number}', (_ctx, a: number, b: number, c: number, d: number) => {
			expect(sizes.sent).toEqual([a, b, c, d]);
		});
		And('the values {number} and {number} were written', (_ctx, first: number, last: number) => {
			expect(sizes.writes.map(({ value }) => value)).toEqual([first, last]);
		});
		Given('each of two documents has the size 16 in a folder of its own', () => {
			sizes = new FakeSizes({ folders: 16 });
		});
		Then('the second view got the size {string} at last', (_ctx, size: string) => {
			expect(sizes.sentToSecond.at(-1)).toBe(Number(size));
		});
		let second: number;
		When('the size is stepped {string} in the first document, and the second is looked at during the write', async (_ctx, direction: string) => {
			sizes.sizes.step('a', direction === 'up' ? 1 : -1);
			second = sizes.sizes.sizeOf('b');
			await sizes.settle();
		});
		Then('the second document had {string} pixels', (_ctx, size: string) => {
			expect(second).toBe(Number(size));
		});
		When('the size is stepped {string} after {string}, {string} and {string} seconds', async (_ctx, direction: string, ...seconds: string[]) => {
			const start = sizes.time;
			for (const after of seconds.slice(0, 3)) {
				sizes.time = start + Number(after) * 1000;
				sizes.sizes.step('a', direction === 'up' ? 1 : -1);
				await sizes.settle();
			}
		});
		Then('{string} messages about the text size were shown', (_ctx, count: string) => {
			expect(sizes.messages).toBe(Number(count));
		});

		Given('the formatted view can only be read and holds the Markdown {string}', async (_ctx, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.receiveOnlyRead();
			await page.receive(`${lines(text)}\n`);
		});
		When('the size changes to {string}', (_ctx, size: string) => page!.receiveTextSize(Number(size)));
		And('the size changes to {string}', (_ctx, size: string) => page!.receiveTextSize(Number(size)));
		Then('the tick box is {string} pixels wide', async (_ctx, size: string) => {
			await expect.poll(() => page!.tickBoxWidth()).toBeCloseTo(Number(size), 0);
		});
		let top: number;
		Given('the formatted view holds a long text with the size {string}, scrolled to {string} percent', async (_ctx, size: string, part: string) => {
			page = await openEditorPage(builtPageHtml());
			const paragraph = (index: number) => `Paragraph ${index + 1} ${'has a few words to read. '.repeat(8)}`;
			await page.receive(`${Array.from({ length: 600 }, (_value, index) => paragraph(index)).join('\n\n')}\n`);
			await page.receiveTextSize(Number(size));
			await page.scrollTo(Number(part) / 100);
			top = await page.topParagraph();
		});
		Then('the paragraph at the top is the same, or one of the next 3', async () => {
			const now = await page!.topParagraph();
			expect(now - top).toBeGreaterThanOrEqual(-1);
			expect(now - top).toBeLessThanOrEqual(3);
		});
		Then('changing between {string} and {string} again adds no style rules', async (_ctx, first: string, last: string) => {
			const change = async (size: string) => {
				await page!.receiveTextSize(Number(size));
				await expect.poll(() => page!.textHeight()).toBe(Number(size));
			};
			const rules = await page!.styleRules();
			for (const size of [first, last, first, last]) await change(size);
			expect(await page!.styleRules()).toBe(rules);
		});

		Given('a folder with the text size 20, while the user has 16, opened with the installed package', () => {
			expect(readWindowObservations().textSize, 'observation of the text size').toBeDefined();
		});
		Then('the text size was as follows', (_ctx, table: { after: string; text: string; user: string; folder: string }[]) => {
			const number = (value: string) => (value === '' || value === undefined ? undefined : Number(value));
			expect(readWindowObservations().textSize).toEqual(
				table.map((row) => ({ after: row.after, text: Number(row.text), user: number(row.user), workspace: number(row.folder) })),
			);
		});

		Then('one message about the text size is shown', () => {
			expect(sizes.messages).toBe(1);
		});

		When('the host tells the text size {number}', (_ctx, size: number) => page!.receiveTextSize(size));
		Then('the text is {number} pixels high', async (_ctx, size: number) => {
			expect(await page!.textHeight()).toBe(size);
		});
		When(
			'the wheel is turned by {string} over the text, {string} times, with the key {string}',
			(_ctx, delta: string, times: string, key: string) => page!.wheelWithKey(Number(delta), Number(times), key),
		);
		Then('the page asked for the steps {string}', async (_ctx, steps: string) => {
			const asked = (await page!.postedMessages()).filter(({ type }) => type === 'stepTextSize');
			expect(asked.map((message) => (message as { step?: number }).step).join(' ')).toBe(steps);
		});
	});

	registerAllScenarios(feature, Rule);
});
