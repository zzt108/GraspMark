import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, vi } from 'vitest';
import { runScript } from '../../../src/runScript.ts';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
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

/** The shells with these names for the user. */
const shellsNamed = (names: string): typeof shells =>
	Object.fromEntries(names.split(', ').map((name) => [name.replace('Git ', '').toLowerCase(), name]));

/** The text that an example stands for. */
const lines = (cell: string) =>
	cell
		.replaceAll('\\n', '\n')
		.replaceAll('~', '`')
		.replaceAll('·', ' ')
		.replace(/\(U\+([\dA-F]+)\)/g, (_all, code: string) => String.fromCodePoint(parseInt(code, 16)));

/** With a host that does nothing, a test can move the clock of the page. */
async function open(text: string): Promise<void> {
	page = await openEditorPage(builtPageHtml(), undefined, [], () => () => undefined);
	if (shells) await page.receiveRunPlace(shells, FOLDER);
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
	});

	registerAllScenarios(feature, Rule);
});
