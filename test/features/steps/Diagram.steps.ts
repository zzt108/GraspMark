import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect } from 'vitest';
// @ts-expect-error The editor is plain JavaScript without types.
import { readableDrawing } from '../../../src/editor/readableDrawing.js';
import { checkedDrawing, closeBrowser, type EditorPage, openEditorPage, type ShownDiagram, type Theme } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { readWindowObservations } from '../../support/observed';
import type { WindowObservations } from '../../window/observations';

const feature = await loadFeature('features/Diagram.feature');

/** Missing in the examples that read what was seen in VS Code. */
let page: EditorPage;
/** The Markdown that the host sent to the view last. */
let markdown: string;
/** What `placeFiles` gets when the document is opened. */
let files: Record<string, string>;
let fileOptions: Parameters<EditorPage['placeFiles']>[1];

/** A cell of an examples table holds `\n` as two characters. */
const lines = (cell: string) => cell.replaceAll('\\n', '\n').replaceAll('~~~', '```');
const block = (source: string, language = 'plantuml') => `\`\`\`${language}\n${source}\n\`\`\`\n`;

async function open(text: string, prepare?: (opened: EditorPage) => void): Promise<void> {
	// With a host that does nothing, a test can move the clock of the page.
	page = await openEditorPage(builtPageHtml(), undefined, [], () => () => undefined);
	page.placeFiles(files, fileOptions);
	prepare?.(page);
	markdown = text;
	await page.receive(markdown);
}

/** When many tests run side by side, loading PlantUML takes longer than the usual second. A step may take 5. */
const PATIENCE = { timeout: 4000 };
const includesAsked = async () => (await page.postedMessages()).filter(({ type }) => type === 'readInclude');
const drawnTexts = async () => (await page.diagrams()).map(({ text }) => text);

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	BeforeEachScenario(() => {
		files = {};
		fileOptions = {};
	});
	AfterEachScenario(() => page?.close());

	defineSteps(({ Given, When, Then, And }) => {
		Given('the formatted view holds a block with the language {any} and the source {string}', (_ctx, language: string, source: string) =>
			open(block(lines(source), language)),
		);
		Given('the formatted view holds a diagram of the kind {any} with the source {string}', (_ctx, _kind: string, source: string) =>
			open(block(lines(source))),
		);
		And('the formatted view holds a diagram with the source {string}', (_ctx, source: string) => open(block(lines(source))));
		Given('the formatted view holds a block {any}, written as {string}', (_ctx, _block: string, text: string) => open(`${lines(text)}\n`));

		Given('the formatted view holds a diagram that is {number} times as wide as the text', (_ctx, times: number) =>
			// A letter is about 7 pixels wide, and the window 1280.
			open(block(`Alice -> Bob: ${'wide '.repeat((times * 1280) / 35)}`)),
		);
		Given('the formatted view holds a diagram with {number} messages', (_ctx, count: number) =>
			open(block(Array.from({ length: count }, (_message, index) => `Alice -> Bob: message ${index + 1}`).join('\n'))),
		);
		Given('the formatted view shows a drawing in the theme {string}', async (_ctx, theme: Theme) => {
			page = await openEditorPage(builtPageHtml());
			await page.setTheme(theme);
			await page.receive(block('Alice -> Bob: Hi'));
			await expect.poll(drawnTexts, PATIENCE).toHaveLength(1);
		});
		Given('the theme is {string}, and the formatted view holds a diagram with the source {string}', async (_ctx, theme: Theme, source: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.setTheme(theme);
			await page.receive(block(lines(source)));
		});
		Then('the text {string} of the drawing has the colour {string}', async (_ctx, text: string, colour: string) => {
			const colourOfText = async () => (await page.diagrams())[0]?.colours.find((found) => found.text === text)?.colour;
			await expect.poll(colourOfText, PATIENCE).toBe(colour);
		});
		// VS Code takes the view out of the layout, and tells the page afterwards.
		const cover = async (isCovered: boolean) => {
			await page.inPage(isCovered ? () => void (document.documentElement.style.display = 'none') : () => void (document.documentElement.style.display = ''));
			await page.receiveShown(!isCovered);
		};
		/** Long enough for a drawing: a fault has to have its chance. */
		const whileCovered = () => new Promise((resolve) => setTimeout(resolve, 1500));
		Given('the theme is {string}, and another tab covers the formatted view so that nothing in it has a size', async (_ctx, theme: Theme) => {
			page = await openEditorPage(builtPageHtml());
			await page.setTheme(theme);
			await page.receive('Above\n');
			await cover(true);
		});
		When('another program writes a diagram with the source {string} into the file', async (_ctx, source: string) => {
			await page.receive(block(lines(source)));
			await whileCovered();
		});
		And('the user looks at the view again', () => cover(false));
		let plantUmlArrives: () => void;
		Given('the theme is {string}, and PlantUML is still loading for a diagram that has the text {string} in a light red box', async (_ctx, theme: Theme, text: string) => {
			page = await openEditorPage(builtPageHtml());
			await page.setTheme(theme);
			plantUmlArrives = page.holdEngine();
			await page.receive(block(`rectangle "${text}" as a #FFD9D9`));
			await expect.poll(() => page.inPage(() => document.querySelectorAll('iframe').length), PATIENCE).toBe(1);
		});
		When('another tab covers the view so that nothing in it has a size, and PlantUML arrives', async () => {
			await cover(true);
			plantUmlArrives();
			await whileCovered();
		});
		When('PlantUML arrives, and another tab covers the view until the colours are checked', async () => {
			await cover(true);
			// The page makes an image out of the drawing directly after the check.
			await page.inPage(() => {
				const RealImage = window.Image;
				window.Image = function () {
					window.Image = RealImage;
					document.documentElement.style.display = '';
					return new RealImage();
				} as unknown as typeof Image;
			});
			plantUmlArrives();
		});
		let hostile: string;
		let checked: Awaited<ReturnType<typeof checkedDrawing>>;
		Given('a drawing with a style sheet, a reload, a script and an image from the web', () => {
			hostile =
				'<svg xmlns="http://www.w3.org/2000/svg" onload="x()"><style>text{display:none}</style>' +
				'<foreignObject><meta xmlns="http://www.w3.org/1999/xhtml" http-equiv="refresh" content="0"/></foreignObject>' +
				'<script>x()</script><image href="https://example.com/a.png"/>' +
				'<a href="javascript:x()"><rect width="50" height="20" fill="#FFD9D9"/><text x="2" y="14" fill="#FFFFFF">Hi</text></a></svg>';
		});
		When('its colours are checked', async () => {
			checked = await checkedDrawing(readableDrawing, hostile);
		});
		Then('only shapes and texts were put into the page, and they are gone again', () => {
			expect(checked).toEqual({ added: ['g', 'rect', 'svg', 'text'], left: 0 });
		});
		When('the theme changes to {string}', (_ctx, theme: Theme) => page.setTheme(theme));
		When('another program changes {string} to {string}', (_ctx, before: string, after: string) =>
			page.receive(markdown.replace(before, after)),
		);

		const waitForInclude = () => expect.poll(includesAsked, PATIENCE).toHaveLength(1);
		When('another program adds the line {string} to the source', async (_ctx, line: string) => {
			await page.receive(markdown.replace('\n```\n', `\n${line}\n\`\`\`\n`));
			await waitForInclude();
		});
		And('the formatted view holds the line {string} and a diagram with the source {string}', (_ctx, line: string, source: string) =>
			open(`${line}\n\n${block(lines(source))}`),
		);
		When('the user holds the mouse button down on {string}', async (_ctx, text: string) => {
			await page.mouseTo(`^${text}`);
			await page.mouseDown();
		});
		And(
			'another program changes {string} to {string}, and adds a diagram that includes {string}',
			async (_ctx, before: string, after: string, path: string) => {
				await page.receive(`${markdown.replace(before, after)}\n${block(`!include ${path}`)}`);
				await waitForInclude();
			},
		);
		When('the user releases the mouse button', () => page.mouseUp());
		Then('the view still shows the drawing with the text {string}', async (_ctx, text: string) => {
			expect(await drawnTexts()).toEqual([expect.stringMatching(new RegExp(`\\b${text}\\b`))]);
		});

		const LAST_LINE = 'line 200';
		And('the formatted view shows the end of a document with 200 lines', async () => {
			await open(Array.from({ length: 200 }, (_line, index) => `line ${index + 1}\n`).join('\n'));
			await page.scrollToEnd();
		});
		When(
			'another program adds a diagram that includes {string} at the start, and one with the text {string} before the line {string}',
			(_ctx, path: string, text: string, line: string) =>
				page.receive(`${block(`!include ${path}`)}\n${markdown.replace(line, `${block(`Alice -> Bob: ${text}`)}\n${line}`)}`),
		);
		When('another program adds eight diagrams at the start, and a ninth that includes {string}', async (_ctx, path: string) => {
			const eight = Array.from({ length: 8 }, (_diagram, name) => block(`Alice -> Bob: ${name}\n`.repeat(name + 1).trimEnd()));
			await page.mouseTo(`^${LAST_LINE}`);
			await page.receive(`${[...eight, block(`!include ${path}`)].join('\n')}\n${markdown}`);
		});
		And('the view has drawn the first eight', waitForInclude);
		Then('the text in the window has not moved', async () => {
			expect(await page.distanceFromMouse(LAST_LINE)).toBeLessThan(1);
		});

		const showsDrawing = async (_ctx: unknown, text: string) => {
			await expect.poll(drawnTexts, PATIENCE).toEqual([expect.stringMatching(new RegExp(`\\b${text}\\b`))]);
		};
		Then('the view shows a drawing with the text {string}', showsDrawing);
		And('the view shows a drawing with the text {string}', showsDrawing);
		Then('the drawing is as wide as the text', async () => {
			await expect.poll(() => page.diagrams(), PATIENCE).toHaveLength(1);
			const [{ width, room }] = (await page.diagrams()) as [ShownDiagram];
			expect(Math.abs(width - room)).toBeLessThan(2);
		});
		And('the drawing has kept its shape', async () => {
			const [{ width, height, shape }] = (await page.diagrams()) as [ShownDiagram];
			expect(width / height).toBeCloseTo(shape, 0);
		});
		And('the drawing is higher than {number} pixels', async (_ctx, pixels: number) => {
			expect((await page.diagrams())[0]!.height).toBeGreaterThan(pixels);
		});
		Then('the lines of the drawing are {any}', async (_ctx, wanted: string) => {
			await expect.poll(async () => (await page.diagrams()).map(({ lines: colour }) => colour), PATIENCE).toEqual([wanted]);
		});
		And('no drawing holds the text {string}', async (_ctx, text: string) => {
			expect((await drawnTexts()).join('\n')).not.toContain(text);
		});
		And('the view does not show the text {string} as source', async (_ctx, text: string) => {
			expect(await page.shownText()).not.toContain(text);
		});
		And('the view shows the text {string} as source', async (_ctx, text: string) => {
			expect(await page.shownText()).toContain(text);
		});
		And('the text of the file has not changed', async () => {
			expect(await page.editorText()).toBe(markdown);
			expect((await page.postedMessages()).filter(({ type }) => type === 'webviewChanged')).toEqual([]);
		});
		Then('PlantUML is not loaded', async () => {
			expect((await page.postedMessages()).filter(({ type }) => type === 'needEngine')).toEqual([]);
		});
		And('the view shows no drawing', async () => {
			// The view draws one after another. When a diagram that came later is there, the others would be too.
			await page.receive(`${block('A -> B: later')}\n${markdown}`);
			await expect.poll(drawnTexts, PATIENCE).toEqual([expect.stringContaining('later')]);
		});

		Given(
			'the formatted view shows a drawing between the lines {string} and {string}, with the source {string}',
			async (_ctx, above: string, below: string, source: string) => {
				await open(`${above}\n${block(lines(source))}${lines(below)}\n`);
				await expect.poll(drawnTexts, PATIENCE).toHaveLength(1);
			},
		);
		Given('the formatted view shows 2 drawings, one at the start and one at the end of the document', async () => {
			await open(`${block('A -> B: first')}\nBetween\n\n${block('A -> B: last').trimEnd()}`);
			await expect.poll(drawnTexts, PATIENCE).toHaveLength(2);
		});
		const cursorBefore = (_ctx: unknown, text: string) => page.setCursor(markdown.indexOf(text));
		And('the cursor is before {string}', cursorBefore);
		And('the user puts the cursor before {string}', cursorBefore);
		When('the user puts the cursor before {string}', cursorBefore);
		When('the user puts the cursor behind {string}', (_ctx, text: string) => page.setCursor(markdown.indexOf(text) + text.length));
		When('the user clicks on the drawing', () => page.clickDiagram());
		const change = async (_ctx: unknown, before: string, after: string) => {
			await page.setCursor((await page.editorText()).indexOf(before));
			await page.extendSelection(before.length);
			await page.typeWhereTheFocusIs(after);
		};
		When('the user changes {string} to {string}', change);
		And('the user changes {string} to {string}', change);
		const press = (_ctx: unknown, key: string) => page.press(key);
		When('the user presses {string}', press);
		And('the user presses {string}', press);
		And('the user types {string}', (_ctx, keys: string) => page.typeWhereTheFocusIs(keys));
		When('the user selects the whole document', () => page.selectAll());
		When('the user selects the text from {string} to {string}', async (_ctx, first: string, last: string) => {
			await page.setCursor(markdown.indexOf(last) + last.length, markdown.indexOf(first));
		});
		When('the view loses the focus', () => page.loseFocus());

		const showsSource = async () => {
			expect(await page.diagrams()).toEqual([]);
			expect(await page.shownText()).toContain('-> Bob');
		};
		Then('the view shows the source', showsSource);
		Then('the view still shows both drawings', async () => {
			expect(await page.selectedMarkdown()).toBe(markdown);
			expect(await page.diagrams()).toHaveLength(2);
		});
		Then('the view still shows the drawing', async () => {
			expect(await page.diagrams()).toHaveLength(1);
		});
		And('the cursor is directly before {string}', async (_ctx, text: string) => {
			await page.typeWhereTheFocusIs('^');
			expect(await page.editorText()).toBe(markdown.replace(text, `^${text}`));
		});
		And('the text of the file is as at the start', async () => {
			expect(await page.editorText()).toBe(markdown);
		});
		And('the cursor is in the source', async () => {
			await page.typeWhereTheFocusIs('^');
			expect(await page.editorText()).toMatch(/```plantuml\n[^`]*\^[^`]*\n```/);
		});
		Then('the text of the file begins with {string}', async (_ctx, start: string) => {
			expect((await page.editorText()).slice(0, start.length + 1)).toBe(`${start}\n`);
		});

		Given('the formatted view holds a plantuml block without any source', () => open('```plantuml\n```\n'));
		Given('the formatted view holds a diagram with the character U+0008 in a label', () => open(block('Alice -> Bob: be\u0008ll')));
		/** What the file with PlantUML holds instead; nothing if it cannot be read. */
		let brokenEngine: string | undefined;
		Given('the file with PlantUML {any}', (_ctx, problem: string) => {
			brokenEngine = problem === 'cannot be read' ? undefined : 'window.other = 1;';
		});
		Given('PlantUML never finishes a diagram', () => {
			brokenEngine = 'window.diagramEngine = { renderToString: () => (window.hasBegun = true) };';
		});
		When('the user opens a document with a diagram', () =>
			open(`Above\n${block('Alice -> Bob: Hi')}`, (opened) => opened.replaceEngineFile('engine', brokenEngine)),
		);
		And('PlantUML works on it for {number} seconds', async (_ctx, seconds: number) => {
			await expect.poll(() => page.inFrame(() => 'hasBegun' in window), PATIENCE).toBe(true);
			await page.passTime(seconds * 1000);
		});
		When('PlantUML works again', () => page.restoreEngineFile('engine'));

		const messages = async () => (await page.diagramNotes()).map(({ message }) => message).filter(Boolean);
		Then('the view shows the source, and below it the message {string}', async (_ctx, message: string) => {
			const [, source] = /^```plantuml\n([^]*)\n```$/m.exec(await page.editorText())!;
			await expect.poll(messages, PATIENCE).toEqual([message]);
			expect(await page.shownText()).toContain(source);
			// The signs that begin and end the block are hidden, but the last line can be one of the source.
			expect((await page.diagramNotes())[0]!.below).toBe(source!.split('\n').at(-1));
		});
		Then('the view shows the message {string}', (_ctx, message: string) => expect.poll(messages, PATIENCE).toEqual([message]));
		Then('the view shows a message that begins with {string}', (_ctx, start: string) =>
			expect.poll(messages, PATIENCE).toEqual([expect.stringMatching(new RegExp(`^${start.replaceAll('.', '\\.')}`))]),
		);
		const noMessage = async () => expect(await messages()).toEqual([]);
		Then('the view shows no message', noMessage);
		And('the view shows no message', noMessage);
		And('the view shows only the source, no drawing', async () => {
			expect(await page.diagrams()).toEqual([]);
			expect(await page.shownText()).toContain('-> Bob: ');
		});
		And('no button stands beside the message', async () => {
			expect((await page.diagramNotes()).map(({ buttons }) => buttons)).toEqual([[]]);
		});

		Given('the formatted view holds a block that begins and ends with four backticks, with the source {string}', (_ctx, source: string) =>
			open(`\`${block(lines(source)).trimEnd()}\`\n`),
		);
		Given('the formatted view holds a diagram that includes a missing file with three backticks and a line break in its name', () =>
			open(block('!include a\u2028```\u2028b')),
		);
		const clickButton = (_ctx: unknown, name: string) => page.clickBelowSource(name);
		When('the user clicks {string}', clickButton);
		And('the user clicks {string}', clickButton);
		const buttons = async () => (await page.diagramNotes()).flatMap((note) => note.buttons);
		Then('below the source stands {string}', (_ctx, message: string) => expect.poll(messages, PATIENCE).toEqual([message]));
		And('the view still shows the source', showsSource);
		Then('the button {string} stands below the source', async (_ctx, name: string) => {
			expect(await buttons()).toEqual([name]);
			expect((await page.diagramNotes())[0]!.below).toBe('```');
		});
		Then('no button {string} is there', async (_ctx, name: string) => {
			expect(await buttons()).not.toContain(name);
		});
		When('the user types {string}', (_ctx, keys: string) => page.typeWhereTheFocusIs(keys));
		Then('the first line of the source is {string}', async (_ctx, line: string) => {
			expect(await page.editorText()).toContain(`\`\`\`plantuml\n${line}\n`);
		});
		Then('the clipboard holds {string}', async (_ctx, text: string) => {
			expect(await page.copied()).toEqual([lines(text)]);
		});
		Then('the clipboard begins with the line {string}', async (_ctx, line: string) => {
			const [text] = await page.copied();
			// U+2028 ends a line too.
			expect(text!.split(/[\n\u2028]/)[0]).toBe(line);
		});
		And('the clipboard takes no text', () => page.refuseClipboard());
		// The host answers first.
		const buttonIs = (_ctx: unknown, name: string) => expect.poll(buttons, PATIENCE).toEqual([name]);
		Then('the name of the button is {string}', buttonIs);
		Then('the name of the button is still {string}', buttonIs);
		When('{number} seconds pass', (_ctx, seconds: number) => page.passTime(seconds * 1000));
		Then('the text of the file ends with the lines {string} and {string}', async (_ctx, first: string, second: string) => {
			expect((await page.editorText()).split('\n').slice(-3)).toEqual([lines(first), second, '']);
		});

		const placeFile = (_ctx: unknown, path: string, text: string) => {
			files[path] = lines(text);
		};
		Given('the workspace holds the file {string} with the text {string}', placeFile);
		And('the workspace holds the file {string} with the text {string}', placeFile);
		Given('the workspace holds the file {string} with more than 1 MB of text', (_ctx, path: string) => {
			files[path] = "' comment\n".repeat(110_000);
		});
		Given('the file {string} is in the folder above the document, and no workspace is open', (_ctx, path: string) => {
			files[path] = 'participant Ada';
			fileOptions = { withoutWorkspace: true };
		});
		// Whatever the text of the path means, it would be found.
		Given('the disk holds a file for every path', () => {
			for (const path of ['//server/share/a.puml', '/server/share/a.puml', 'C:/a.puml', 'docs/C:/a.puml', 'docs/C:a.puml', 'docs/style.puml:other']) {
				files[path] = 'participant Ada';
			}
		});
		Given(
			'the folder of the workspace is a link to {string}, which holds the file {string} with the text {string}',
			(_ctx, folder: string, path: string, text: string) => {
				files[`${folder}/${path}`] = text;
				fileOptions = { links: { '/workspace': folder } };
			},
		);
		Given('{string} is a link to {string}, which holds the file {string}', (_ctx, link: string, folder: string, name: string) => {
			files[`${folder}/${name}`] = 'participant Ada';
			fileOptions = { links: { [`/workspace/${link}`]: folder } };
		});
		When('the user opens a document with a diagram that includes {string}', (_ctx, path: string) =>
			open(`Above\n${block(`@startuml\n!include ${path}\nAlice -> Bob: Hi\n@enduml`)}`),
		);
		When('the file {string} gets the text {string}', (_ctx, path: string, text: string) => {
			files[path] = text;
			page.placeFiles(files, fileOptions);
		});
		And('the user closes the document and opens it again', async () => {
			await page.close();
			await open(markdown);
		});
		And('the user types {string} into the source, deletes it and leaves the diagram', async (_ctx, keys: string) => {
			await page.setCursor(markdown.indexOf('Hi'));
			await page.typeWhereTheFocusIs(keys);
			await page.press('Backspace');
			expect(await page.editorText()).toBe(markdown);
			await page.setCursor(0);
		});
		And('the drawing also holds the text {string}', async (_ctx, text: string) => {
			expect((await drawnTexts())[0]).toContain(text);
		});
		And('the disk was not asked', () => {
			expect(page.askedPaths()).toEqual([]);
		});
		And('no request has left the page', () => {
			expect(page.outsideRequests()).toEqual([]);
		});

		And('the program has not run', async () => {
			const hasRun = () => 'hasRun' in window;
			expect([await page.inPage(hasRun), await page.inFrame(hasRun)]).toEqual([false, false]);
		});
		Then('the view shows the link as source, {string}', async (_ctx, text: string) => {
			expect(await page.shownText()).toContain(text);
		});
		And('no page has opened', () => {
			expect(page.openedPages()).toEqual([]);
		});
		let reached: string[];
		let imageLoaded: boolean;
		When('a program runs beside PlantUML', async () => {
			({ reached, imageLoaded } = await page.inFrame(async () => {
				const ways: Record<string, () => unknown> = {
					'the text of the page': () => window.parent.document.body.textContent,
					'the functions of the page': () => (window.parent as unknown as Record<string, unknown>)['createMarkdownEditor'],
					'VS Code': () => (window as unknown as { acquireVsCodeApi: () => unknown }).acquireVsCodeApi(),
					'the memory of the page': () => window.localStorage,
				};
				const open = Object.entries(ways).filter(([, attempt]) => {
					try {
						attempt();
						return true;
					} catch {
						return false;
					}
				});
				const loaded = await new Promise<boolean>((resolve) => {
					const image = new Image();
					image.onload = () => resolve(true);
					image.onerror = () => resolve(false);
					image.src = 'https://example.com/a.png';
				});
				return { reached: open.map(([name]) => name), imageLoaded: loaded };
			}));
		});
		Then('it can neither read the text of the view nor send messages to VS Code', () => {
			expect(reached).toEqual([]);
		});
		And('it cannot load an image from the web', () => {
			expect(imageLoaded).toBe(false);
			// The test loads nothing from the web, so only this shows that the browser refused.
			expect(page.outsideRequests()).toEqual([]);
		});
		When(
			'a program beside PlantUML, and one in a frame inside, tell the view that the text of the file is now {string}',
			async (_ctx, _text: string) => {
				await page.inFrame(() => {
					const attack = `window.top.postMessage({ type: 'documentChanged', text: 'changed', edit: 0, outside: 1 }, '*')`;
					const nonce = Array.from(document.scripts).find((script) => script.nonce)!.nonce;
					const inner = document.createElement('iframe');
					inner.srcdoc = `<script nonce="${nonce}">${attack}</script>`;
					document.body.append(inner);
					window.parent.postMessage({ type: 'documentChanged', text: 'changed', edit: 0, outside: 1 }, '*');
				});
				await expect.poll(() => page.foreignMessages(), PATIENCE).toBe(2);
			},
		);
		Then('the text of the file has not changed', async () => {
			expect(await page.editorText()).toBe(markdown);
		});

		When(
			'the user opens a document with the line {string} and ten diagrams, and the last one includes {string}',
			async (_ctx, line: string, path: string) => {
				const nine = Array.from({ length: 9 }, (_diagram, name) => block(`Alice -> Bob: ${name}\n`.repeat(60).trimEnd()));
				// The cursor is there before the diagrams are.
				await open(`${line}\n`);
				await page.setCursor(line.length);
				markdown = `${line}\n\n${[...nine, block(`!include ${path}`)].join('\n')}\nBelow\n`;
				await page.receive(markdown);
			},
		);
		And('the user types {string} behind {string} as soon as the first drawing is there', async (_ctx, keys: string) => {
			await expect.poll(drawnTexts, PATIENCE).not.toEqual([]);
			await page.typeWhereTheFocusIs(keys);
		});
		And('the view shows the last diagram as source', async () => {
			await expect.poll(includesAsked, PATIENCE).toHaveLength(1);
			// Outside of it: with the cursor in a diagram its source shows in any case.
			await page.setCursor((await page.editorText()).length);
			expect(await page.shownText()).toContain('!include');
		});
		When('the user types {string} behind {string}', async (_ctx, keys: string, line: string) => {
			await page.setCursor(markdown.indexOf(line) + line.length);
			await page.typeWhereTheFocusIs(keys);
		});
		const countDrawings = () =>
			page.inFrame(() => {
				const w = window as unknown as { diagramEngine: { renderToString: (...args: unknown[]) => unknown }; drawn: number };
				const { renderToString } = w.diagramEngine;
				w.drawn = 0;
				w.diagramEngine = {
					renderToString(...args) {
						w.drawn++;
						return renderToString(...args);
					},
				};
			});
		const drawingsCounted = () => page.inFrame(() => (window as unknown as { drawn: number }).drawn);
		And('PlantUML is watched from now on', countDrawings);
		And('the user adds a second diagram', async () => {
			await page.receive(`${await page.editorText()}\n${block('Alice -> Bob: second')}`);
			await expect.poll(drawnTexts, PATIENCE).toHaveLength(2);
		});
		Then('PlantUML has drawn only the second diagram since then', async () => {
			expect(await drawingsCounted()).toBe(1);
		});

		Given('the workspace holds the file {string}, which VS Code never delivers', (_ctx, path: string) => {
			fileOptions = { undelivered: path.replace('docs/', '') };
		});
		When('the user opens a document with a diagram that includes {string}, and with a second diagram', (_ctx, path: string) =>
			open(`${block(`!include ${path}`)}\n${block('Alice -> Bob: second')}`),
		);
		And('{number} seconds pass', async (_ctx, seconds: number) => {
			await expect.poll(includesAsked, PATIENCE).toHaveLength(1);
			await page.passTime(seconds * 1000);
		});
		const hasMessage = async (_ctx: unknown, text: string) => {
			await expect.poll(async () => (await page.diagramNotes()).map(({ message }) => message), PATIENCE).toEqual([text]);
		};
		Then('the first diagram has the message {string}', hasMessage);

		const frames = () => page.inPage(() => document.querySelectorAll('iframe').length);
		const isLoaded = async () => expect(await frames()).toBe(1);
		const isRemoved = () => expect.poll(frames, PATIENCE).toBe(0);
		Then('PlantUML is still loaded', isLoaded);
		And('PlantUML is still loaded', isLoaded);
		Then('PlantUML is no longer loaded', isRemoved);
		And('PlantUML is no longer loaded', isRemoved);
		Then('the second diagram has the message {string}', hasMessage);
		const passSeconds = (_ctx: unknown, seconds: number) => page.passTime(seconds * 1000);
		When('{number} more seconds pass', passSeconds);
		And('{number} more seconds pass', passSeconds);
		When('the user opens a document with three diagrams, and the second one includes {string}', (_ctx, path: string) =>
			open([block('Alice -> Bob: first'), block(`!include ${path}`), block('Alice -> Bob: third')].join('\n')),
		);
		And('the view shows the first and the third drawing', () =>
			expect.poll(drawnTexts, PATIENCE).toEqual([expect.stringContaining('first'), expect.stringContaining('third')]),
		);
		And('another program adds a diagram that includes {string}', async (_ctx, path: string) => {
			await page.receive(`${markdown}\n${block(`!include ${path}`)}`);
			await expect.poll(includesAsked, PATIENCE).toHaveLength(1);
		});
		When('another tab covers the view', () => page.receiveShown(false));
		And('another tab covers the view', async () => {
			await expect.poll(includesAsked, PATIENCE).toHaveLength(1);
			await page.receiveShown(false);
		});
		And('the view is in front again', () => page.receiveShown(true));

		let inWindow: NonNullable<WindowObservations['diagrams']>;
		/** The place of the diagram among those of the document. */
		let place: number;
		const openedInWindow = (_ctx: unknown, source: string) => {
			inWindow = readWindowObservations().diagrams!;
			place = inWindow.sources.indexOf(lines(source));
			expect(place, 'place of the diagram').toBeGreaterThanOrEqual(0);
		};
		Given('a document with the diagram {string}, opened with the installed package', openedInWindow);
		Given('a document, and beside it the file {string} with the text {string}', (_ctx, name: string, text: string) => {
			expect(readWindowObservations().diagrams!.includedFile).toEqual({ name, text });
		});
		When('the document with the diagram {string} is opened with the installed package', openedInWindow);
		Then('the window shows a drawing with the text {string}', (_ctx, text: string) => {
			expect(inWindow.drawn[place]).toMatch(new RegExp(`\\b${text}\\b`));
		});
		let copied: NonNullable<WindowObservations['errorCopied']>;
		let isHeld = false;
		And('another program holds the clipboard of Windows for half a second', () => {
			isHeld = true;
		});
		When('the user clicks {string} in the window', (_ctx, button: string) => {
			const { errorCopied, errorCopiedWhileHeld } = readWindowObservations();
			copied = (isHeld ? errorCopiedWhileHeld : errorCopied)!;
			expect(copied, 'Windows refused the clipboard. Is the screen locked?').toBeDefined();
			expect(copied.button).toBe(button);
		});
		Then('the clipboard of Windows holds {string}', (_ctx, text: string) => {
			expect(copied.clipboard).toBe(lines(text));
		});

		let endless: NonNullable<WindowObservations['endlessDiagram']>;
		Given('a document whose first diagram has functions that call themselves again and again, opened with the installed package', () => {
			endless = readWindowObservations().endlessDiagram!;
		});
		And('a tab behind it with another document that shows diagrams', () => {
			expect(readWindowObservations().diagrams!.drawn.length).toBeGreaterThan(0);
			expect(endless.tabs).toContain(readWindowObservations().diagrams!.file);
		});
		When('the user types one letter after another behind the first line until the diagram has a message', () => {
			expect(endless.firstLine).toBe(endless.openedText + endless.typedKeys);
		});
		Then('each letter was there within one second', () => {
			expect(endless.slowestKeyMs).toBeLessThan(1000);
		});
		And('the second diagram was not drawn before the message', () => {
			expect(endless.drawnMeanwhile).toEqual([]);
		});
		And('the message came after {number} seconds and says {string}', (_ctx, seconds: number, text: string) => {
			expect(endless.message).toBe(text);
			expect(endless.messageAfterMs).toBeGreaterThanOrEqual(seconds * 1000);
			// The view and PlantUML also have to start.
			expect(endless.messageAfterMs).toBeLessThan(seconds * 2000);
		});
		And('then the window shows a drawing with the text {string}', (_ctx, text: string) => {
			expect(endless.drawnLater).toEqual([expect.stringMatching(new RegExp(`\\b${text}\\b`))]);
		});
	});

	defineSteps(({ When, Then, And }) => {
		let noted: number;
		And('the width of the drawing is noted', async () => {
			await expect.poll(() => page.diagrams(), PATIENCE).toHaveLength(1);
			noted = (await page.diagrams())[0]!.width;
		});
		When('the host tells the text size {string} to the diagram view', (_ctx, size: string) => page.receiveTextSize(Number(size)));
		Then('the drawing is {string} times as wide as noted', async (_ctx, factor: string) => {
			await expect.poll(async () => (await page.diagrams())[0]!.width / noted, PATIENCE).toBeCloseTo(Number(factor), 1);
		});
	});

	registerAllScenarios(feature, Rule);
});
