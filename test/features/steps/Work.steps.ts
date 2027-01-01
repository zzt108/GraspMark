import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect } from 'vitest';
import { OLD_TIME } from '../../../src/fileOnDisk';
import { linkTarget } from '../../../src/linkTarget';
import { PAUSED, withStateLine } from '../../../src/stateLine';
import { workPage } from '../../../src/workPage';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { HOUR_MS, roundText } from '../../support/bridgeOnDisk';
import { builtPageHtml } from '../../support/builtPage';
import { worksIn, WorksOnDisk } from '../../support/worksOnDisk';

const feature = await loadFeature('features/Work.feature');

const WORK = 'Export to PDF';
/** A cell of an examples table holds `\n` as two characters. */
const lines = (cell: string) => cell.replaceAll('\\r', '\r').replaceAll('\\n', '\n').replaceAll('¦', '|').replaceAll('~~~', '```');
const taskList = (ticked: number, open: number) =>
	Array.from({ length: ticked + open }, (_task, index) => `- [${index < ticked ? 'x' : ' '}] Task ${index + 1}\n`).join('');

let scene: WorksOnDisk;
let view: EditorPage | undefined;

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	/** The question file of the last round. */
	let file: string;
	/** What the page shows, until something else happens. */
	let shown: string | undefined;

	BeforeEachScenario(() => {
		scene = new WorksOnDisk();
		shown = undefined;
	});
	AfterEachScenario(async () => {
		await view?.close();
		view = undefined;
		scene.close();
	});

	const page = async () => (shown ??= await scene.page());
	const works = async () => worksIn(await page());

	interface Asked {
		topic?: string;
		work?: string;
		project?: string;
		pr?: number;
		handsOver?: boolean;
	}
	async function ask({ topic = 'the size', work = WORK, project = 'Shop', pr, handsOver = true }: Asked): Promise<void> {
		const placed = await scene.bridge.place({ folder: scene.project(project), work, pr });
		if (placed.is !== 'free') throw new Error(`There is no place for the questions: ${placed.is}`);
		file = placed.file;
		const text = roundText(`${placed.heading}${topic}`);
		if (!handsOver) scene.write(file, text);
		else expect(await scene.bridge.handOver(file, text)).toEqual([]);
	}
	function send(answer?: string): void {
		scene.bridge.send(file, answer);
		scene.touch(file);
	}
	const tell = (told: { stage?: string; tasks?: string; pr?: number }, work = WORK, project = 'Shop') =>
		scene.bridge.progress({ folder: scene.project(project), work, ...told });
	const textOfFile = () => readFileSync(file, 'utf8');

	defineSteps(({ Given, When, Then, And }) => {
		/** A step that does something, in every place in which it can stand. */
		const does = (text: string, run: (ctx: unknown, ...values: any[]) => unknown) => {
			const step = async (ctx: unknown, ...values: unknown[]) => {
				shown = undefined;
				await run(ctx, ...values);
			};
			for (const keyword of [Given, When, And]) keyword(text, step);
		};
		const checks = (text: string, run: (ctx: unknown, ...values: any[]) => unknown) => {
			for (const keyword of [Then, And]) keyword(text, async (ctx: unknown, ...values: unknown[]) => void (await run(ctx, ...values)));
		};

		does('the folder of {string} is opened in VS Code', (_ctx, folder: string) => {
			scene.opened = folder === 'none' ? [] : [scene.path(folder)];
		});
		does('the bridge was used before', () => mkdirSync(join(scene.bridge.bridgeFolder, 'rounds'), { recursive: true }));

		does('Claude has read the answers of round 1', async () => {
			await ask({});
			send();
			await scene.bridge.read(file);
		});
		for (const words of ['Claude asks about {string}', 'Claude has asked about {string}']) {
			does(words, (_ctx, topic: string) => ask({ topic }));
		}
		does('Claude has asked in the work {string} of {string}', (_ctx, work: string, project: string) => ask({ work, project }));
		does('Claude has asked in the work {string} of {string}, with the pull request {any}', (_ctx, work: string, project: string, pr: unknown) =>
			ask({ work, project, pr: Number(pr) }),
		);
		does('an hour later Claude asks in the work {string} of {string}', (_ctx, work: string, project: string) => {
			scene.bridge.pass(HOUR_MS);
			return ask({ work, project });
		});
		does('Claude writes questions about {string}, but does not hand them over', (_ctx, topic: string) => ask({ topic, handsOver: false }));
		does('Claude asks the bridge for a place for its questions', () => scene.bridge.place({ work: WORK }));
		does('Claude reads the answers at {string}', async (_ctx, time: string) => {
			scene.setTime(time);
			await scene.bridge.read(file);
		});
		does('Claude has read the answers, {string}', async (_ctx, isRead: string) => {
			if (isRead === 'yes') await scene.bridge.read(file);
		});
		does('Claude needs the user in {string} to {string}', async (_ctx, where: string, task: string) => {
			expect(await scene.bridge.elsewhere(file, { where, task })).toMatchObject({ is: 'written' });
		});

		does('the user has sent the answers', () => send());
		does('the user sends the answers now', () => send());
		does('the user sends the answers at {string}', (_ctx, time: string) => {
			scene.setTime(time);
			send();
		});
		does('the user corrects an answer and sends it', () => send('no'));
		does('the user empties the done box', () => scene.bridge.pauseAnswer(file));
		does('the user empties the done box, and the first line says that the user pauses', () => {
			scene.bridge.pauseAnswer(file);
			scene.write(file, withStateLine(textOfFile(), PAUSED));
		});
		does('the user changes the heading to {string}', (_ctx, heading: string) =>
			scene.write(file, textOfFile().replace(/^# .*$/m, () => `# ${lines(heading)}`)),
		);
		does('the user deletes the question file', () => scene.delete(file));

		const scriptText = (heading: string, sign: string) => `> ${sign} **Your turn.**\n\n${roundText(`# ${heading}`)}`;
		does('a script writes the round {string} into the same file, with {string} in the first line', (_ctx, heading: string, sign: string) =>
			scene.write(file, scriptText(heading, sign)),
		);
		does('a script writes the round {string} into {string}, with {string} in the first line', (_ctx, heading: string, path: string, sign: string) => {
			scene.write(scene.path(path), scriptText(heading, sign));
			scene.questionFiles.push(scene.path(path));
		});

		for (const words of ['Claude has told the stage {string}', 'Claude tells the stage {string}']) {
			does(words, (_ctx, stage: string) => tell({ stage }));
			does(`${words} of the work {string} of {string}`, (_ctx, stage: string, work: string, project: string) => tell({ stage }, work, project));
		}
		does('an hour later Claude has told the stage {string} of the work {string} of {string}', (_ctx, stage: string, work: string, project: string) => {
			scene.bridge.pass(HOUR_MS);
			return tell({ stage }, work, project);
		});
		does('Claude tells the stage {string} at {string}', (_ctx, stage: string, time: string) => {
			scene.setTime(time);
			return tell({ stage });
		});
		does('Claude tells the stage {string} of the work {string} of {string}, with the pull request {number}', (_ctx, stage: string, work: string, project: string, pr: number) =>
			tell({ stage, pr }, work, project),
		);
		does('an hour later Claude tells the pull request {any} of this work', (_ctx, pr: unknown) => {
			scene.bridge.pass(HOUR_MS);
			return tell({ pr: Number(pr) }, 'Guided tests');
		});
		does('both get the pull request {number}', (_ctx, pr: number) => {
			for (const { path } of scene.bridge.records()) scene.change(path, { pr });
		});
		for (const words of ['Claude has told the tasks {string}', 'Claude tells the tasks {string}']) {
			does(words, (_ctx, tasks: string) => tell({ tasks: join(scene.path('Shop'), tasks) }));
		}
		for (const words of ['Claude has finished the work', 'Claude finishes the work']) {
			does(words, async () => {
				if (!scene.bridge.memories().length) await ask({});
				send();
				await scene.bridge.read(file);
				expect(await scene.bridge.finish(file)).toMatchObject({ is: 'finished' });
			});
		}
		does('an old bridge finishes the work, which does not know the stage', async () => {
			const [{ path, text }] = scene.bridge.records() as [{ path: string; text: string }];
			scene.bridge.pass(HOUR_MS);
			await ask({});
			send();
			await scene.bridge.read(file);
			await scene.bridge.finish(file);
			writeFileSync(path, text);
		});

		does('the file {string} of {string} has {any} ticked and {any} open tasks', (_ctx, name: string, project: string, ticked: unknown, open: unknown) =>
			scene.write(join(scene.path(project), name), taskList(Number(ticked), Number(open))),
		);
		does('the file {string} gets {number} ticked and {number} open tasks', (_ctx, name: string, ticked: number, open: number) => {
			scene.bridge.pass(1000);
			scene.write(join(scene.path('Shop'), name), taskList(ticked, open));
		});
		does('the file {string} of {string} has the text {string}', (_ctx, name: string, project: string, text: string) =>
			scene.write(join(scene.path(project), name), lines(text)),
		);
		const changeTasks = (name: string) => scene.write(join(scene.path('Shop'), name), taskList(5, 6));
		does('the file {string} is changed at {string}', (_ctx, name: string, time: string) => {
			scene.setTime(time);
			changeTasks(name);
		});
		does('the file {string} is changed 20 days later', (_ctx, name: string) => {
			scene.passDays(20);
			changeTasks(name);
		});
		does('the file {string} has the time 1990-01-01 for a moment', (_ctx, name: string) => {
			scene.touch(join(scene.path('Shop'), name), new Date(OLD_TIME));
		});
		does('something happens to {string}: it {any}', (_ctx, name: string, change: string) => {
			const path = join(scene.path('Shop'), name);
			if (change === 'is deleted') scene.delete(path);
			else scene.write(path, `- [ ] one\n${' '.repeat(1024 * 1024)}`);
		});
		does('{any} days pass', (_ctx, days: unknown) => scene.passDays(Number(days)));
		does('{number} days pass without any change of a file', (_ctx, days: number) => scene.passDays(days));

		does('the {any} of {string} is {any}', (_ctx, kind: 'memory' | 'record', project: string, state: string) => {
			const path = scene.fileOfBridge(kind, project);
			if (state === 'broken') scene.write(path, readFileSync(path, 'utf8').slice(0, 40));
			else scene.change(path, state === 'from a newer version' ? { form: 2 } : { file: undefined });
		});
		does('the record names the tasks {string}', (_ctx, tasks: string) => scene.change(scene.fileOfBridge('record', 'Shop'), { tasks }));
		does('the record has the name and the stage {string}', (_ctx, text: string) =>
			scene.change(scene.fileOfBridge('record', 'Shop'), { work: lines(text), stage: { text: lines(text), told: scene.now() } }),
		);
		does('the memory names the question file {string}', (_ctx, path: string) => scene.change(scene.fileOfBridge('memory', 'Shop'), { file: path }));
		does('other files lie in the folders of the memories and the records', () => {
			for (const kind of ['rounds', 'works']) {
				const folder = join(scene.bridge.bridgeFolder, kind);
				for (const name of ['new-1234', `${'a'.repeat(16)}-${'b'.repeat(16)}-1-wait`, 'notes.md']) scene.write(join(folder, name), 'x');
			}
		});
		// Twice, because a broken file counts only in the second look.
		does('Graspmark has looked', async () => {
			await scene.look();
		});

		does('the page is open', () => scene.openPage());
		does('Graspmark looks again', () => {
			scene.read = [];
			return scene.lookAgain();
		});
		does('Graspmark looks two more times', async () => {
			await scene.lookAgain();
			await scene.lookAgain();
		});
		does('the next look fails', async () => {
			scene.isFailing = true;
			await scene.lookAgain();
			scene.isFailing = false;
		});
		does('the question file is {any} for a moment', (_ctx, state: string) => {
			if (state === 'empty') scene.write(file, '');
			else scene.delete(file);
		});
		const openPage = () => scene.written.at(-1)!;
		checks('the open page shows {string} under {string}', (_ctx, name: string, section: string) => {
			expect(worksIn(openPage())).toMatchObject([{ name, section }]);
		});
		checks('the open page shows no work', () => expect(worksIn(openPage())).toEqual([]));
		checks('the open page has the details {string}', (_ctx, details: string) => expect(worksIn(openPage())).toMatchObject([{ details }]));
		checks('Graspmark has waited 3 seconds before each new look', () => expect(scene.waits).toEqual([3000, 3000]));
		checks('Graspmark has read {number} files', (_ctx, count: number) => expect(scene.read).toHaveLength(count));
		checks('Graspmark has read {number} files since then', (_ctx, count: number) => expect(scene.read).toHaveLength(count));
		checks('the page was written once', () => expect(scene.written).toHaveLength(1));

		checks('the page shows {string} under {string}', async (_ctx, name: string, section: string) => {
			expect(await works()).toMatchObject(section === 'nothing' ? [] : [{ name, section }]);
		});
		checks('the page shows no work', async () => expect(await works()).toEqual([]));
		checks('the page shows the works {string} in this order', async (_ctx, names: string) => {
			expect((await works()).map(({ name }) => name)).toEqual(names.split(', '));
		});
		checks('the page says {string}', async (_ctx, says: string) => expect(await works()).toMatchObject([{ says }]));
		checks('the details are {string}', async (_ctx, details: string) => {
			expect(await works()).toMatchObject([{ details: details === 'none' ? '' : lines(details) }]);
		});
		checks('the title of the next task is {string}', async (_ctx, title: string) => {
			expect((await scene.look()).list).toMatchObject([{ tasks: { count: { next: { title } } } }]);
		});
		checks('the page has the line {string}: {any}', async (_ctx, line: string, isThere: string) => {
			expect((await page()).split('\n').includes(line)).toBe(isThere === 'yes');
		});
		checks('the page has no line about works that are left out', async () => expect(await page()).not.toContain('The data of'));
		checks('the server is not asked', () => {
			expect(scene.asked.length).toBeGreaterThan(0);
			expect([...scene.asked, ...scene.read].filter((path) => /^[\\/]{2}/.test(path))).toEqual([]);
		});

		does('the page is shown in the formatted view', async () => {
			view = await openEditorPage(builtPageHtml());
			await view.receive(workPage(await scene.look()));
		});
		const shownLines = async () => (await view!.shownText()).split('\n').map((line) => line.trim());
		checks('the view shows the line {string}', async (_ctx, line: string) => expect(await shownLines()).toContain(lines(line)));
		checks('the view shows a line that begins with {string}', async (_ctx, beginning: string) => {
			expect(await shownLines()).toSatisfy((all: string[]) => all.some((one) => one.startsWith(lines(beginning))));
		});
		checks('the view shows a line that ends with {string}', async (_ctx, end: string) => {
			expect(await shownLines()).toSatisfy((all: string[]) => all.some((one) => one.endsWith(lines(end))));
		});
		checks('the view has {number} links and no image', async (_ctx, count: number) => {
			expect(await view!.shownLinks()).toBe(count);
			expect(await view!.webBoxes()).toEqual([]);
			expect(await view!.inPage(() => document.querySelectorAll('.cm-content img:not(.cm-widgetBuffer)').length)).toBe(0);
			expect(view!.outsideRequests()).toEqual([]);
		});
		does('the user clicks with Ctrl at {string}', async (_ctx, text: string) => {
			await view!.mouseTo(`^${text}`);
			await view!.holdKey('Control');
			await view!.mouseDown();
			await view!.mouseUp();
			await view!.releaseKey('Control');
		});
		checks('VS Code is asked for this file, at line {number}', async (_ctx, line: number) => {
			const [asked] = (await view!.postedMessages()).filter(({ type }) => type === 'openLink');
			const target = linkTarget((asked as unknown as { address: string }).address, {}, process.platform);
			expect(target).toMatchObject({ kind: 'file', fragment: `L${line}` });
			expect((target as { path: string }).path).toBe((await scene.look()).list[0]!.tasks!.file);
		});
	});

	registerAllScenarios(feature, Rule);
});
