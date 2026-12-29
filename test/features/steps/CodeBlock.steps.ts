import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, vi } from 'vitest';
import { runScript } from '../../../src/runScript.ts';
import { closeBrowser, type EditorPage, openEditorPage, type Theme } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { builtPageHtml } from '../../support/builtPage';
import { readWindowObservations } from '../../support/observed';
import { ALL_PROGRAMS, standInSystem, standInWindow } from '../../support/runWindow';
import type { ScriptRun, WindowObservations } from '../../window/observations';

const feature = await loadFeature('features/CodeBlock.feature');

const GIT_BASH = join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe');

/** Missing in the examples without a formatted view. */
let page: EditorPage | undefined;
/** What the host tells the page of the computer, by default nothing. */
let shells: Parameters<EditorPage['receiveRunPlace']>[0] | undefined;
const FOLDER = 'C:\\Git\\GraspMark';
/** What a test does with the grammars before the page asks for one. */
let prepareGrammars: ((page: EditorPage) => void) | undefined;
let letGrammarsArrive: () => void;

/** The shells with these names for the user. */
const shellsNamed = (names: string): typeof shells =>
	Object.fromEntries(names.split(', ').map((name) => [name.replace('Git ', '').toLowerCase(), name]));

/** The text that an example stands for. */
const lines = (cell: string) =>
	cell
		.replaceAll('\\n', '\n')
		.replaceAll('~', '`')
		.replaceAll('·', ' ')
		.replaceAll('¦', '|')
		.replace(/\(U\+([\dA-F]+)\)/g, (_all, code: string) => String.fromCodePoint(parseInt(code, 16)));

/** With a host that does nothing, a test can move the clock of the page. */
async function open(text: string): Promise<void> {
	page = await openEditorPage(builtPageHtml(), undefined, [], () => () => undefined);
	if (shells) await page.receiveRunPlace(shells, FOLDER);
	prepareGrammars?.(page);
	await page.receive(`${text}\n`);
	// PlantUML needs a clock that runs.
	if (!text.includes('plantuml')) await page.stopClock();
}

/** What was seen in VS Code. */
let seen: WindowObservations;
let scriptRun: ScriptRun;
let word: string;

let top: string;
let computer: ReturnType<typeof standInSystem>;
let vsCode: ReturnType<typeof standInWindow>;

const run = (language: string, text: string, document: string) =>
	runScript(vsCode.window, computer.system, { language, text }, document);

/** Starts the program of the terminal for real, types the line into it, and waits for its end. */
async function carryOut(): Promise<void> {
	const [terminal] = vsCode.terminals;
	terminal.integrate();
	const { program, folder } = terminal.start;
	// Interactive, else it does not read the profile. Its history goes into its home folder.
	const bash = spawn(program, ['-i'], { cwd: folder, env: { ...process.env, HOME: computer.system.home }, windowsHide: true });
	bash.stdin.end(`${terminal.lines()[0]}\nexit\n`);
	bash.stdout.resume();
	bash.stderr.resume();
	await once(bash, 'close');
}

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	BeforeEachScenario(() => {
		top = mkdtempSync(join(tmpdir(), 'graspmark-code-'));
		for (const folder of ['project/.doc', 'notes', 'elsewhere']) mkdirSync(join(top, folder), { recursive: true });
		computer = standInSystem(top, ALL_PROGRAMS);
		vsCode = standInWindow({ workspace: [join(top, 'project')] });
	});
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined;
		shells = undefined;
		prepareGrammars = undefined;
		rmSync(top, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	});

	defineSteps(({ Given, When, Then, And }) => {
		Given('a computer without PowerShell, Bash and cmd', () => {
			for (const program of ALL_PROGRAMS) rmSync(join(top, program));
		});
		Given('a profile of Bash that goes to the folder {string}', (_ctx, folder: string) => {
			writeFileSync(join(computer.system.home, '.bashrc'), `cd '${join(top, folder)}'\n`);
			vsCode = standInWindow({ workspace: [join(top, 'project')], git: GIT_BASH.replace('bash.exe', 'git.exe') });
		});
		Given('the user has {string} the project', (_ctx, trust: string) => {
			vsCode = standInWindow({ workspace: [join(top, 'project')], isTrusted: trust === 'trusted' });
		});

		When('the user runs a {string} script in the document {string}', (_ctx, language: string, document: string) =>
			run(language, 'echo a', join(top, document)),
		);
		When(
			'the user runs a {string} script in the document {string}, which writes the file {string}',
			async (_ctx, language: string, document: string, file: string) => {
				await run(language, `echo a > ${file}`, join(top, document));
				await carryOut();
			},
		);
		When('the user runs a {string} script in a document in a network folder', (_ctx, language: string) =>
			run(language, 'echo a', '\\\\server\\share\\a.md'),
		);
		When('the formatted view asks to run {string} with the language {string}', (_ctx, text: string, language: string) =>
			run(language, text.replace('(U+200B)', '\u200b'), join(top, 'project', 'a.md')),
		);
		When('the terminal closes', () => vsCode.terminals[0].close());

		Then('a new terminal opens in the folder {string}', (_ctx, folder: string) => {
			expect(vsCode.terminals.map(({ start }) => start.folder)).toEqual([join(top, folder)]);
		});
		Then('{string} is in the folder {string}', (_ctx, file: string, folder: string) => {
			expect(readdirSync(join(top, folder))).toContain(file);
		});
		And('the folder {string} is empty', (_ctx, folder: string) => {
			expect(readdirSync(join(top, folder))).toEqual([]);
		});
		Then('the message is {string}', (_ctx, message: string) => {
			expect(vsCode.messages).toEqual([message]);
		});
		const nothingStarted = () => {
			expect(vsCode.terminals).toEqual([]);
			expect(readdirSync(computer.system.temporary)).toEqual([]);
		};
		Then('there is no terminal and no script file', nothingStarted);
		And('there is no terminal and no script file', nothingStarted);
		And('there is no message', () => {
			expect(vsCode.messages).toEqual([]);
		});
		Then('there is a script file', () => {
			expect(computer.scripts()).toHaveLength(1);
		});
		Then('the script file is gone', () => vi.waitFor(() => expect(readdirSync(computer.system.temporary)).toEqual([]), 5000));

		const readSeen = () => {
			seen = readWindowObservations();
		};
		Given('a project that is open in VS Code', readSeen);
		Given('a project that is open in VS Code, with a file {string} in its main folder', readSeen);
		When(
			'the user runs a {string} script of several lines, which writes the word {string} into a file',
			(_ctx, language: string, written: string) => {
				scriptRun = seen.wholeScripts![language]!;
				word = written;
			},
		);
		Then('the file with the word is in the main folder of the project', () => {
			expect(scriptRun.file).toContain(word);
			expect(scriptRun.text).toBe(`secret-4711 ${word}`);
		});
		And('a terminal {string} is open', (_ctx, name: string) => {
			expect(scriptRun.terminals).toContain(name);
		});
		When('a {string} script has ended with "exit 3"', (_ctx, language: string) => {
			scriptRun = seen.wholeScripts![language]!;
			expect(scriptRun.text, 'the script has run').toBeDefined();
		});
		Then('the terminal {string} is still open', (_ctx, name: string) => {
			expect(scriptRun.terminals).toContain(name);
		});
		And('it carries out the next line that the user types', () => {
			expect((scriptRun as NonNullable<typeof seen.wholeScripts>[string]).carriedOutLater).toBe(true);
		});
		When('the user runs a {string} script', (_ctx, language: string) => {
			scriptRun = seen.wholeScripts![language]!;
		});
		Then('the script has run', () => {
			expect(scriptRun.text).toBeDefined();
		});
		And('{string} has not run', () => {
			expect(seen.projectChcpRan).toBe(false);
		});
		Given('a document in VS Code, with {string} in a {string} block', readSeen);
		Then('the window shows {string} in the colour of a keyword, which is not the colour of the normal text', (_ctx, text: string) => {
			expect(seen.code!.keyword).toBe(text);
			expect(seen.code!.colour).not.toBe(seen.code!.textColour);
		});
		Given('a {string} script that has run once in VS Code, and its terminal is open', () => {
			readSeen();
			expect(seen.afterRestart!.before).toBe('ran');
		});
		When('VS Code is closed and started again', () => undefined);
		Then('the script has still run once', () => {
			expect(seen.afterRestart!.after).toBe('ran');
		});
		And('the terminal {string} is gone', (_ctx, name: string) => {
			expect(seen.afterRestart!.terminals).not.toContain(name);
		});
		Given('a document in VS Code, in which the user has typed {string} at the end of a script', (_ctx, typed: string) => {
			readSeen();
			expect(seen.unsavedScript!.typedKeys).toBe(typed);
		});
		When('the user runs the script', () => undefined);
		Then('what has run is the text with the {string}', (_ctx, typed: string) => {
			expect(seen.unsavedScript!.text).toBe(`secret-4711${typed}`);
		});
		And('the document is still unsaved', () => {
			expect(seen.unsavedScript!).toMatchObject({ unsaved: true, fileUnchanged: true });
		});
		When('the user has run {number} scripts and closes all terminals', (_ctx, count: number) => {
			expect(seen.scriptFolders!.before).toBe(count);
		});
		Then('no script file is left', () => {
			expect(seen.scriptFolders!.after).toBe(0);
		});
		Given('a computer that has Windows PowerShell 5 only, and the project {string}', readSeen);
		When('the user runs a {string} script, which writes the version of PowerShell into a file', () => {
			scriptRun = seen.inBrackets!;
		});
		Then('the file is in the folder {string} and holds the version {number}', (_ctx, folder: string, version: number) => {
			expect(seen.inBrackets).toMatchObject({ folder, text: `PowerShell ${version}` });
		});

		Given('a computer with {string}', (_ctx, names: string) => {
			shells = shellsNamed(names);
		});
		const openLines = (_ctx: unknown, text: string) => open(lines(text));
		Given('the formatted view holds the Markdown {string}', openLines);
		And('the formatted view holds the Markdown {string}', openLines);
		And('the cursor is placed at {string}', async (_ctx, marked: string) => {
			const text = lines(marked);
			const found = (await page!.editorText()).indexOf(text.replace('^', ''));
			expect(found, 'the text is in the document').toBeGreaterThanOrEqual(0);
			await page!.setCursor(found + text.indexOf('^'));
		});
		And('the clipboard takes no text', () => page!.refuseClipboard());

		And('the formatted view holds a {string} script with {number} lines', (_ctx, language: string, count: number) =>
			open(`\`\`\`${language}\n${'echo a\n'.repeat(count)}\`\`\``),
		);
		const click = (_ctx: unknown, name: string) => page!.clickCodeButton(name);
		When('the button {string} is clicked', click);
		And('the button {string} is clicked', click);
		When('the button {string} is clicked again', click);
		And('the button {string} is clicked again', click);
		And('the page gets a click on the button {string} that is {number} seconds old', (_ctx, name: string, seconds: number) =>
			page!.clickCodeButtonLate(name, seconds * 1000),
		);
		When('the button {string} of the second block is clicked', async (_ctx, name: string) => {
			// The first block has another word on its button, or the same one.
			const names = (await page!.codeButtons()).map((one) => one.buttons.includes(name));
			await page!.clickCodeButton(name, names.filter(Boolean).length);
		});
		// A column of an outline is no number yet when the steps are looked up.
		const clickFast = (_ctx: unknown, name: string, count: string) => page!.clickCodeButton(name, 1, Number(count));
		When('the button {string} is clicked {any} times as fast as in a double click', clickFast);
		And('the button {string} is clicked {any} times as fast as in a double click', clickFast);
		const become = (_ctx: unknown, text: string) => page!.receive(`${lines(text)}\n`);
		And('the document becomes {string}', become);
		When('the document becomes {string} again', become);
		When('the page learns that the computer has {string}', (_ctx, names: string) =>
			page!.receiveRunPlace(shellsNamed(names)!, FOLDER),
		);
		When('the folder of the project becomes {string}', (_ctx, folder: string) => page!.receiveRunPlace(shells!, folder));
		const rest = (_ctx: unknown, name: string) => page!.mouseToCodeButton(name);
		When('the mouse rests on the button {string}', rest);
		And('the mouse rests on the button {string}', rest);
		When('the user clicks on the drawing', () => page!.clickDiagram());
		const pass = (_ctx: unknown, seconds: string) => page!.passTime(Number(seconds) * 1000);
		When('{any} seconds pass', pass);
		And('{any} seconds pass', pass);
		const typeKeys = (_ctx: unknown, keys: string) => page!.type(keys);
		When('{string} is typed', typeKeys);
		And('{string} is typed', typeKeys);

		Then('the clipboard holds {string}', async (_ctx, text: string) => {
			await expect.poll(() => page!.copied()).toEqual([lines(text)]);
		});
		const showsButtons = (_ctx: unknown, buttons: string) =>
			expect.poll(async () => (await page!.codeButtons()).map((one) => one.buttons.join(', ')).join(' / ')).toBe(buttons);
		Then('the view shows the buttons {string}', showsButtons);
		And('the view shows the buttons {string}', showsButtons);
		Then('the view still shows the buttons {string}', showsButtons);
		Then('the view shows the buttons {string} again', showsButtons);
		/** What the page has sent to run. */
		const runs = async () => (await page!.postedMessages()).filter(({ type }) => type === 'run');
		And('nothing has run', async () => {
			expect(await runs()).toEqual([]);
		});
		Then('the {string} script {string} has run once', async (_ctx, language: string, text: string) => {
			expect(await runs()).toEqual([{ type: 'run', language, text }]);
		});
		And('the code block says {string}', async (_ctx, message: string) => {
			expect((await page!.codeButtons()).map((one) => one.message)).toEqual([message]);
		});
		Then('the hint is {string}', async (_ctx, hint: string) => {
			expect(await page!.hint()).toBe(hint);
		});
		Then('the view shows a drawing with the text {string}', async (_ctx, text: string) => {
			// When many tests run side by side, loading PlantUML takes longer than the usual second. A step may take 5.
			await expect.poll(async () => (await page!.diagrams()).map((one) => one.text).join(), { timeout: 4000 }).toContain(text);
		});
		Then('the document holds the Markdown {string}', async (_ctx, text: string) => {
			expect(await page!.editorText()).toBe(`${lines(text)}\n`);
		});

		Given('the grammars arrive late', () => {
			prepareGrammars = (opened) => (letGrammarsArrive = opened.holdGrammars());
		});
		And('the grammars arrive', async () => {
			letGrammarsArrive();
			await page!.waitForCode();
		});
		Given('the grammar {string} cannot be loaded', (_ctx, name: string) => {
			prepareGrammars = (opened) => opened.refuseGrammar(name);
		});
		Given(
			'the formatted view holds a {string} block with the lines {string}, {string} and {string}, and spaces fill the second line up to {any} signs',
			(_ctx, language: string, first: string, second: string, third: string, signs: string) =>
				open(lines(`~~~${language}\\n${first}\\n${second.padEnd(Number(signs))}\\n${third}\\n~~~`)),
		);
		const themeColours = async (_ctx: unknown, text: string, background: string) => {
			await page!.setThemeColour('--vscode-editor-foreground', text);
			await page!.setThemeColour('--vscode-textCodeBlock-background', background);
		};
		And('the theme has the text colour {string}, and the background {string} for code', themeColours);
		When('the terminal colour {string} of the theme becomes {string}', (_ctx, name: string, colour: string) =>
			page!.setThemeColour(`--vscode-terminal-${name}`, colour),
		);
		When('the colour of the theme for quiet text becomes {string}', (_ctx, colour: string) =>
			page!.setThemeColour('--vscode-descriptionForeground', colour),
		);
		And('the background of the editor is {string}', (_ctx, colour: string) => page!.setThemeColour('--vscode-editor-background', colour));
		const changeTheme = (_ctx: unknown, theme: Theme) => page!.setTheme(theme);
		And('the theme changes to {string}', changeTheme);
		When('the theme changes to {string}', changeTheme);
		When('the document becomes {string}', become);
		When('the user holds the mouse button down on {string}', async (_ctx, text: string) => {
			await page!.mouseTo(`${text}^`);
			await page!.mouseDown();
		});
		When('the user releases the mouse button', () => page!.mouseUp());

		/** The scripts come over the network, and then the page reads the code in steps with timers, but its clock stands. */
		const later = <T>(look: () => Promise<T>) =>
			expect.poll(async () => {
				await page!.passTime(20);
				return look();
			}, { timeout: 4000 });
		const hasRoles = (_ctx: unknown, roles: string) =>
			later(async () => (await page!.codeParts()).map(({ text, role }) => `${text}: ${role}`).join(', ')).toBe(lines(roles));
		Then('the code has the roles {string}', hasRoles);
		Then('the code still has the roles {string}', async (_ctx, roles: string) => {
			await page!.waitForCode();
			await hasRoles(undefined, roles);
		});
		Then('the code is plain', async () => {
			await page!.waitForCode();
			expect(await page!.codeParts()).toEqual([]);
		});
		And('the words {string} in the code are bold', async (_ctx, words: string) => {
			const bold = (await page!.codeParts()).filter(({ isBold }) => isBold);
			expect(bold.map(({ text }) => text)).toEqual(lines(words).split(', '));
		});
		/** As the browser says it: "rgb(1, 2, 3)" or, after a mix, "rgba(1, 2, 3, 0.5)". */
		const hex = (colour: string) =>
			`#${colour.match(/[\d.]+/g)!.map((one) => Number(one).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
		const hasColour = async (_ctx: unknown, text: string, colour: string) => {
			const part = async () => (await page!.codeParts()).find((one) => one.text === text);
			await later(async () => hex((await part())?.colour ?? '')).toBe(colour);
		};
		Then('{string} has the colour {string}', hasColour);
		And('{string} has the colour {string}', hasColour);
		And('the keyword style is {string}', (_ctx, style: string) => page!.receiveKeywordStyle(style));
		/** "none" for no colour, which the browser gives as a fully transparent black. */
		const hasColourBehind = async (_ctx: unknown, text: string, colour: string) => {
			const part = async () => (await page!.codeParts()).find((one) => one.text === text);
			await later(async () => hex((await part())?.background ?? '')).toBe(colour === 'none' ? '#00000000' : colour);
		};
		Then('{string} has the colour {string} behind it', hasColourBehind);
		And('{string} has the colour {string} behind it', hasColourBehind);
		And('the letters of {string} have a contrast of at least {any} to 1 with the colour behind them', async (_ctx, text: string, least: string) => {
			const part = (await page!.codeParts()).find((one) => one.text === text)!;
			expect(contrast(hex(part.colour), hex(part.background))).toBeGreaterThanOrEqual(Number(least));
		});
		const partsOf = (colour: string) => colour.match(/[0-9A-F]{2}/g)!.map((part) => parseInt(part, 16));
		/** As the Web Content Accessibility Guidelines define it. */
		const contrast = (one: string, other: string) => {
			const [dark, light] = [one, other]
				.map((colour) => {
					const [red, green, blue] = partsOf(colour).map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
					return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05;
				})
				.sort((a, b) => a - b);
			return light! / dark!;
		};
		Then(
			'{string} has a colour between {string} and {string}, with a contrast of {any} to {any} with {string}',
			async (_ctx, text: string, one: string, other: string, least: string, most: string, background: string) => {
				const shown = async () => hex((await page!.codeParts()).find((part) => part.text === text)?.colour ?? '#');
				await later(async () => contrast(await shown(), background)).toBeGreaterThanOrEqual(Number(least));
				const colour = await shown();
				expect(contrast(colour, background)).toBeLessThan(Number(most));
				// The mix has the same share of the two colours in red, green and blue, but each is a whole number.
				const [from, to] = [partsOf(one), partsOf(other)];
				const shares = partsOf(colour).flatMap((part, index) => (from[index] === to[index] ? [] : [(part - from[index]!) / (to[index]! - from[index]!)]));
				expect(Math.max(...shares) - Math.min(...shares)).toBeLessThan(0.03);
			},
		);
		And('the view did not change the document', async () => {
			expect((await page!.postedMessages()).filter(({ type }) => type === 'webviewChanged')).toEqual([]);
		});
		And('the page has asked for the grammars {string}', async (_ctx, names: string) => {
			expect((await page!.askedGrammars()).join(', ')).toBe(names);
		});
		/** `rgba(0, 0, 0, 0)` is no colour at all. */
		const NONE = 'rgba(0, 0, 0, 0)';
		Given('two views of one document in VS Code, with a {string} step', (_ctx, word: string) => {
			seen = readWindowObservations();
			expect(seen.keywordStyle!.word).toBe(word);
			expect(seen.keywordStyle!.before).toEqual([NONE, NONE]);
		});
		When('the setting for the keyword style becomes {string}', (_ctx, style: string) => {
			expect(seen.keywordStyle!.setting).toBe(style);
		});
		Then('both views show a colour behind the word, without a reload', () => {
			const [first, second] = seen.keywordStyle!.after;
			expect(first).not.toBe(NONE);
			expect(second).toBe(first);
			expect(seen.keywordStyle!.isSamePage).toBe(true);
		});
		And('a view that is opened after that shows it too', () => {
			expect(seen.keywordStyle!.later).toBe(seen.keywordStyle!.after[0]);
		});
		And('the console names the grammar {string}', async (_ctx, name: string) => {
			expect(await page!.logLines()).toContain(`Graspmark: the grammar ${name} could not be loaded`);
		});
	});

	registerAllScenarios(feature, Rule);
});
