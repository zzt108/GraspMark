import { chmodSync, promises, rmSync, writeFileSync } from 'node:fs';
import { format } from 'node:util';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect, vi } from 'vitest';
import { closeBrowser, type EditorPage, type Kept, openEditorPage, type Part } from '../../browser/editorPage';
import { CONTROL_LINE, type LoggedAction, type LoggedActions } from '../../probe/observations';
import { registerAllScenarios } from '../../support/allScenarios';
import { BridgeClient } from '../../support/bridgeClient';
import { BridgeOnDisk, roundText } from '../../support/bridgeOnDisk';
import { builtPageHtml } from '../../support/builtPage';
import { ask, FalseWindow, type Got, rightHeaders } from '../../support/falseWindow';
import { WorksOnDisk } from '../../support/worksOnDisk';
import { readObservations, readWindowObservations } from '../../support/observed';

const feature = await loadFeature('features/Privacy.feature');

const TYPED = 'x';

/**
 * Does the actions up to the wanted one in the page and returns what was logged during that one.
 * A save sends nothing to the page; by then the host has reported that the edit is written.
 */
async function pageLinesOf(page: EditorPage, text: string, wanted: LoggedAction): Promise<string[]> {
	const actions: [LoggedAction, () => Promise<void>][] = [
		['open', () => page.receive(`${text}\n`)],
		['edit', () => page.type(TYPED)],
		['save', () => page.confirmWritten()],
		// The page gets nothing when the plain-text editor is scrolled.
		['scroll', async () => { /* nothing happens in the page */ }],
	];
	let firstLine = 0;
	for (const [action, perform] of actions) {
		await perform();
		await page.log(CONTROL_LINE);
		const lines = await page.logLines();
		if (action === wanted) return lines.slice(firstLine);
		firstLine = lines.length;
	}
	throw new Error(`Unknown action: ${wanted}`);
}

let observed: LoggedActions;
let content: string;
let page: EditorPage | undefined;
let documentText: string;
let action: LoggedAction;
let pageLines: string[];
let hostLines: string[];
let window: FalseWindow | undefined;
let disk: BridgeOnDisk | undefined;
let claude: BridgeClient | undefined;
let works: WorksOnDisk | undefined;

/** Runs in the bridge first. It proves that the test reads what the bridge prints. */
const HARMLESS = `console.error(${JSON.stringify(CONTROL_LINE)});`;
/** Reading the question file ends in an error that nobody catches, and its text holds the path. */
const MISTAKE = `import fs from 'node:fs';
const { readFile } = fs.promises;
const fail = (path) => new Promise(() => setImmediate(() => { throw new Error(path); }));
fs.promises.readFile = (path, ...how) => (String(path).endsWith('.md') ? fail(path) : readFile(path, ...how));`;

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	AfterEachScenario(async () => {
		await page?.close();
		page = undefined;
		vi.restoreAllMocks();
		window?.end();
		window = undefined;
		works?.close();
		works = undefined;
		await claude?.close();
		disk?.close();
		claude = disk = undefined;
	});

	defineSteps(({ Given, When, Then, And }) => {
		Given('a document that holds {string}', (_ctx, text: string) => {
			content = text.replaceAll('\\n', '\n').replaceAll('¦', '|').replaceAll('~~~', '```');
		});
		const show = async (kept?: Kept) => {
			page = await openEditorPage(builtPageHtml(), kept?.state, kept?.storage);
			await page.receive(`${content}\n`);
			if (content.includes('plantuml')) await expect.poll(() => page!.diagrams(), { timeout: 4000 }).toHaveLength(1);
			// Time for an image or a font to be asked for.
			await new Promise((resolve) => setTimeout(resolve, 500));
		};
		When('it is shown in the formatted view', () => show());
		And('it is closed and shown again', async () => {
			const kept = await page!.kept();
			await page!.close();
			await show(kept);
		});
		const noRequest = async () => {
			await new Promise((resolve) => setTimeout(resolve, 200));
			expect(page!.outsideRequests()).toEqual([]);
		};
		Then('no request left the page', noRequest);
		And('no request left the page', noRequest);
		let boxesInWindow: string[];
		Given('a document with an image from {string}, opened with the installed package', (_ctx, _server: string) => {
			boxesInWindow = readWindowObservations().images!.webBoxes;
		});
		Then('the window shows a box that names {string}', (_ctx, server: string) => {
			expect(boxesInWindow).toEqual([server]);
		});
		const boxesName = async (_ctx: unknown, servers: string) => {
			await expect.poll(() => page!.webBoxes()).toEqual(servers.split(', '));
		};
		Then('boxes name the servers {string}', boxesName);
		And('boxes name the servers {string}', boxesName);
		const clickBox = () => page!.clickFirstWebBox();
		When('the first box is clicked', clickBox);
		And('the first box is clicked', clickBox);
		And('{string} is typed at its end', async (_ctx, keys: string) => {
			await page!.type(keys.replaceAll('\\n', '\n'));
		});
		Then('the page asked for {string}', async (_ctx, addresses: string) => {
			await expect.poll(() => page!.outsideRequests()).toEqual(addresses.split(', '));
		});
		When('another program changes the document to {string}', (_ctx, text: string) => page!.receive(`${text}\n`));
		Then('the box names {string} now', boxesName);
		When('the image files change', () => page!.reportChangedImageFiles());
		Then('the page asked for nothing more than {string}', (_ctx, addresses: string) => {
			expect(page!.outsideRequests()).toEqual(addresses.split(', '));
		});
		And('no request named the page it came from', () => {
			expect(page!.namedPages()).toEqual([]);
		});
		And('a box says {string}', async (_ctx, text: string) => {
			await expect.poll(() => page!.webBoxActions()).toEqual([text]);
		});
		And('the view did not change the document', async () => {
			const changes = (await page!.postedMessages()).filter(({ type }) => type === 'webviewChanged');
			expect(changes).toEqual([]);
		});

		let logged: NonNullable<ReturnType<typeof readWindowObservations>['loggedDuringScripts']>;
		Given('scripts with the text {string} that have run in VS Code', (_ctx, text: string) => {
			const { wholeScripts, loggedDuringScripts } = readWindowObservations();
			for (const run of Object.values(wholeScripts!)) expect(run.text).toContain(text);
			logged = loggedDuringScripts!;
		});
		Then('a harmless line was found in the console of the window and in the log files of VS Code', () => {
			expect(logged.harmless.console).toBeGreaterThan(0);
			expect(logged.harmless.files).toBeGreaterThan(0);
		});
		And('no line in them contains the text {string}', () => {
			expect(logged.withSecret).toBe(0);
		});
		And('no line in them contains the path of a script file', () => {
			expect(logged.withScriptFile).toBe(0);
		});

		Given('a document with {string} in every kind of block', (_ctx, word: string) => {
			documentText = ['---', `t: ${word}`, '---', `# ${word}`, `- ${word}`, `**${word}** [${word}](u)`, '',
				`|${word}|b|`, '|-|-|', `|c|${word}|`, '', '```json', `{ "a": "${word}" }`, '```'].join('\n');
			hostLines = [];
		});
		When('the view shows it while {any} fails', async (_ctx, part: Part) => {
			page = await openEditorPage(builtPageHtml());
			await page.breakPart(part, documentText);
			await page.receive(`${documentText}\n`);
			// The last part runs only when a change is posted.
			await page.type(TYPED);
			pageLines = await page.logLines();
		});
		Then('the page logged {string}', async (_ctx, line: string) => {
			// Without this, a part that never failed would pass. Compared as a whole: nothing else is printed.
			// Code is read a moment after the text is there.
			await expect.poll(async () => (pageLines = await page!.logLines()).includes(line), { message: `the line "${line}"` }).toBe(true);
		});
		Given('a document with a diagram that has {any}, with the source {string}', (_ctx, _mistake: string, source: string) => {
			documentText = `\`\`\`plantuml\n${source.replaceAll('\\n', '\n')}\n\`\`\`\n`;
			hostLines = [];
		});
		When('the view shows an error message for the diagram', async () => {
			page = await openEditorPage(builtPageHtml());
			await page.receive(documentText);
			const messages = async () => (await page!.diagramNotes()).filter(({ message }) => message);
			await expect.poll(messages, { timeout: 4000 }).toHaveLength(1);
		});
		Then('a harmless log line of the browser was found', async () => {
			// The browser logs what it refuses to load. Its lines arrive in order, so all from before are there too.
			await page!.inFrame(() => {
				new Image().src = 'https://example.com/harmless.png';
			});
			await expect.poll(async () => (await page!.logLines()).some((line) => line.includes('harmless.png'))).toBe(true);
			pageLines = await page!.logLines();
		});
		let key: string;
		let got: Got;
		/** All that this process writes from now on. */
		const listenToLogs = () => {
			pageLines = [];
			hostLines = [];
			const note = (...parts: unknown[]) => void hostLines.push(format(...parts));
			for (const name of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, name).mockImplementation(note);
			for (const stream of [process.stdout, process.stderr]) {
				vi.spyOn(stream, 'write').mockImplementation((part) => {
					note(String(part));
					return true;
				});
			}
		};
		Given('a document {string} with the text {string}', async (_ctx, name: string, text: string) => {
			window = new FalseWindow();
			documentText = text;
			window.write(name, text);
			await window.start();
			key = window.file.token;
			window.reaction = () => {
				throw new Error(`Cannot read ${window!.path(name)}: ${text} ${key}`);
			};
		});
		When('the bridge sends the request {string} for it, and {any}', async (_ctx, name: string, failure: string) => {
			const { port } = window!.file;
			const path = window!.path(`${documentText}.md`);
			const body = JSON.stringify({ path });
			if (failure === 'the document is deleted') rmSync(path);
			listenToLogs();
			got = await ask(port, name, {
				headers: rightHeaders(failure === 'the request has a wrong key' ? `${key}0` : key),
				body: failure === 'the request is not whole' ? body.slice(0, -1) : body,
			});
			// A sound begins behind the answer.
			if (name === 'finished' || name === 'signal') await vi.waitFor(() => expect(window!.asked).toHaveLength(1));
			await new Promise((resolve) => setImmediate(resolve));
			hostLines.push(got.text, JSON.stringify(got.headers));
		});
		Then('the window answers {string}', (_ctx, answer: string) => {
			expect(got.answer).toEqual(answer === 'asked' ? { is: answer } : { refused: answer });
		});
		And('a harmless line was found in the log', () => {
			console.error(CONTROL_LINE);
			process.stderr.write(CONTROL_LINE);
			expect(hostLines.filter((line) => line === CONTROL_LINE)).toHaveLength(2);
		});
		And('no log line contains the key of the window', () => {
			expect(hostLines.filter((line) => line.includes(key)).length).toBe(0);
		});
		let questions: string;
		Given('a question file with the text {string} that Claude has written', async (_ctx, text: string) => {
			disk = new BridgeOnDisk();
			const placed = await disk.place({ work: 'Prices' });
			if (placed.is !== 'free') throw new Error(placed.is);
			questions = placed.file;
			writeFileSync(questions, roundText(`${placed.heading}${text}`));
		});
		When('Claude calls the tool {string} of the bridge for it, and {any}', async (_ctx, tool: string, failure: string) => {
			const isMistake = failure === 'the program makes a mistake';
			if (tool === 'take') disk!.send(questions);
			claude = await new BridgeClient().start(disk!, isMistake ? HARMLESS + MISTAKE : HARMLESS);
			if (!isMistake) chmodSync(questions, 0o444);
			// The program that has stopped gives no answer.
			const answer = await claude.call(tool, { file: questions }).catch((error: Error) => ({ says: error.message, texts: [] }));
			chmodSync(questions, 0o666);
			pageLines = [answer.says, ...answer.texts];
			hostLines = [];
		});
		Then('the bridge says {string}', async (_ctx, line: string) => {
			await expect.poll(() => [...pageLines, claude!.errors].some((text) => text.includes(line))).toBe(true);
		});
		And('a harmless line of the bridge was found in the log', () => {
			hostLines = claude!.errors.split('\n');
			expect(hostLines.filter((line) => line === CONTROL_LINE)).toHaveLength(1);
		});
		Given('a question file and a file with tasks, both with the text {string}', async (_ctx, text: string) => {
			documentText = text;
			works = new WorksOnDisk();
			const placed = await works.bridge.place({ work: 'Prices' });
			if (placed.is !== 'free') throw new Error(placed.is);
			await works.bridge.handOver(placed.file, roundText(`${placed.heading}${text}`));
			works.write(works.path('Shop/todo.md'), `- [ ] ${text}`);
			await works.bridge.progress({ work: 'Prices', stage: 'Planning', tasks: works.path('Shop/todo.md') });
			works.questionFiles = [placed.file, works.path('Shop/Shop-dialogue-2.md')];
			works.write(works.questionFiles[1]!, `> ⏳ **Your turn.**\n\n${roundText(`# ${text}`)}`);
		});
		When('Graspmark looks at them for the Work Dashboard, and the system refuses to read {any}', async (_ctx, what: string) => {
			const refuse = async (path: unknown) => {
				throw new Error(`Cannot read ${String(path)}: ${documentText}`);
			};
			const { readFile } = promises;
			if (what === 'the folders') vi.spyOn(promises, 'readdir').mockImplementation(refuse);
			else {
				vi.spyOn(promises, 'readFile').mockImplementation(((path: string, ...how: [never]) =>
					path.endsWith('.md') ? refuse(path) : readFile(path, ...how)) as typeof readFile);
			}
			listenToLogs();
			await works!.openPage();
			await works!.lookAgain();
			// A mistake that nobody catches is reported behind the look.
			await new Promise((resolve) => setImmediate(resolve));
		});
		Then('the Work Dashboard says {string}', (_ctx, line: string) => {
			if (line === 'nothing') expect(works!.written).toEqual([]);
			else expect(JSON.stringify(works!.written.at(-1))).toContain(line);
			expect(works!.waits).toHaveLength(2);
		});
		Given('a document with the text {string}', (_ctx, text: string) => {
			documentText = text;
			observed = readObservations().loggedActions!;
			expect(observed.textWhenOpened).toBe(`${text}\n`);
			expect(observed.textAfterEdit, 'the edit reached the document').toBe(`${text}${TYPED}\n`);
		});
		When('the user does {string} in the formatted view', async (_ctx, name: LoggedAction) => {
			action = name;
			hostLines = observed.logLines[action];
			page = await openEditorPage(builtPageHtml());
			pageLines = await pageLinesOf(page, documentText, action);
			expect(await page.editorText()).toContain(documentText);
		});
		// Not `toContain`: a failure would print the captured lines.
		Then('a harmless log line was found in both logs', () => {
			expect(pageLines.includes(CONTROL_LINE), 'control line of the page').toBe(true);
			expect(hostLines.includes(CONTROL_LINE), 'control line of VS Code').toBe(true);
		});
		And('no log line contains the text {string}', (_ctx, text: string) => {
			// Counted, not printed: a failure must not show the captured lines.
			const lines = [...pageLines, ...hostLines].filter((line) => line.includes(text));
			expect(lines.length, `log lines with the text during ${action ?? "the failure"}`).toBe(0);
		});
	});

	registerAllScenarios(feature, Rule);
});
