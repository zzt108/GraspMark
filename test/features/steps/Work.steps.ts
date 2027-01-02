import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect } from 'vitest';
import { OLD_TIME } from '../../../src/fileOnDisk';
import { SEND_SIGN } from '../../../src/doneBox';
import { STEP_SIGNS } from '../../../src/guidedSteps';
import { linkTarget } from '../../../src/linkTarget';
import type { MessageFromPage } from '../../../src/messages';
import { PAUSED, withStateLine } from '../../../src/stateLine';
import { workPage } from '../../../src/workPage';
import { closeBrowser, type EditorPage, openEditorPage } from '../../browser/editorPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { HOUR_MS, roundText } from '../../support/bridgeOnDisk';
import { builtPageHtml } from '../../support/builtPage';
import { readWindowObservations } from '../../support/observed';
import { QuestionFile } from '../../support/questionFile';
import { boxesIn, pictureIn, worksIn, WorksOnDisk } from '../../support/worksOnDisk';
import { NEXT_TASK_LINE } from '../../window/observations';

const feature = await loadFeature('features/Work.feature');

const WORK = 'Export to PDF';
/** A cell of an examples table holds `\n` as two characters, and `\uE100` as six. */
const lines = (cell: string) =>
	cell
		.replace(/\\u([0-9A-F]{4})/g, (_all, number: string) => String.fromCharCode(parseInt(number, 16)))
		.replaceAll('\\r', '\r').replaceAll('\\n', '\n').replaceAll('¦', '|').replaceAll('~~~', '```');
const taskList = (ticked: number, open: number) =>
	Array.from({ length: ticked + open }, (_task, index) => `- [${index < ticked ? 'x' : ' '}] Task ${index + 1}\n`).join('');

let scene: WorksOnDisk;
let view: EditorPage | undefined;
/** The page in VS Code, if it can only be read. */
let onlyRead: QuestionFile | undefined;
/** What the view asks for gets to Graspmark with this. */
let askGraspmark: (message: MessageFromPage) => void;

afterAll(closeBrowser);

describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	/** The question file of the last round. */
	let file: string;
	/** What the page shows, until something else happens. */
	let shown: string | undefined;
	/** What the view showed before the user tried to change it. */
	let shownLinesBefore: string[] | undefined;
	/** The page before Claude told a stage again. */
	let pageBefore: string | undefined;
	let topBefore: string;

	BeforeEachScenario(() => {
		scene = new WorksOnDisk();
		shown = undefined;
		shownLinesBefore = undefined;
	});
	AfterEachScenario(async () => {
		await view?.close();
		view = undefined;
		onlyRead = undefined;
		scene.close();
	});

	const page = async () => (shown ??= await scene.page());
	const works = async () => worksIn(await page());

	interface Asked {
		topic?: string;
		work?: string;
		project?: string;
		pr?: number;
		/** Other works of the project run, and this is none of them. */
		isNew?: boolean;
		handsOver?: boolean;
	}
	async function ask({ topic = 'the size', work = WORK, project = 'Shop', pr, isNew, handsOver = true }: Asked): Promise<void> {
		const placed = await scene.bridge.place({ folder: scene.project(project), work, pr, isNew });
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
		does('Claude has asked in the new work {string} of {string}, with the pull request {any}', (_ctx, work: string, project: string, pr: string) =>
			ask({ work, project, pr: pr === 'none' ? undefined : Number(pr), isNew: true }),
		);
		does('an hour later Claude asks in the work {string} of {string}, with the pull request {any}', (_ctx, work: string, project: string, pr: unknown) => {
			scene.bridge.pass(HOUR_MS);
			return ask({ work, project, pr: Number(pr) });
		});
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

		does('scripts write rounds into {number} question files of {string}, with {string} in the first line', (_ctx, count: number, project: string, sign: string) => {
			for (let index = 1; index <= count; index++) {
				const path = join(scene.path(project), `${project}-dialogue-${index}.md`);
				scene.write(path, scriptText(`Work ${index}`, sign));
				scene.questionFiles.push(path);
			}
		});

		does('the work {string} has the question file {string}', async (_ctx, work: string, name: string) => {
			if (name === 'none, only a stage') return tell({ stage: 'Planning' }, work);
			// Another work takes the first file.
			if (name !== 'Shop-dialogue.md') await ask({ work: 'Icons' });
			await ask({ work, isNew: true });
			expect(basename(file)).toBe(name);
		});
		checks('the page and its picture show {string}', async (_ctx, name: string) => {
			expect((await works()).map((work) => work.name)).toContain(name);
			expect((await boxes()).map(({ text }) => text.split(' / ')[0])).toContain(name);
		});

		does('Claude tells the report {string} at {string}', (_ctx, report: string, time: string) => {
			scene.setTime(time);
			return scene.bridge.progress({ folder: scene.project('Shop'), work: WORK, report });
		});
		does('Claude tells {number} minutes left at {string}', (_ctx, minutesLeft: number, time: string) => {
			scene.setTime(time);
			return scene.bridge.progress({ folder: scene.project('Shop'), work: WORK, minutesLeft });
		});
		// A little later in the minute, because the calls before this one take some time on the same clock.
		does('the clock shows {string}', (_ctx, time: string) => {
			scene.setTime(time);
			scene.bridge.pass(20_000);
		});
		does('{number} days pass', (_ctx, days: number) => scene.passDays(days));
		does('Claude has asked for a place for its next questions at {string}', (_ctx, time: string) => {
			scene.setTime(time);
			return scene.bridge.place({ work: WORK });
		});
		checks('the work has the reports {string}', async (_ctx, reports: string) => {
			const shownReports = (await works())[0]?.reports?.split('\n').map((line) => line.replace(/^\* /, '')).join(' / ');
			expect(shownReports ?? 'none').toBe(reports);
		});
		checks('the work has the news {string}', async (_ctx, news: string) => {
			expect((await works())[0]?.news ?? 'none').toBe(news);
		});
		does('the works {string} to {string} of the project have a stage', async (_ctx, from: string, to: string) => {
			for (let number = Number(from); number <= Number(to); number++) {
				await tell({ stage: 'Planning' }, `Work ${number}`);
				scene.bridge.pass(1000);
			}
		});
		does('the user has scrolled to the work {string} in the formatted view', async (_ctx, name: string) => {
			await openOnlyRead(workPage(await scene.look()));
			await view!.resize(800, 300);
			// The editor draws only what is near the window, so the line has to be there first.
			for (let part = 1; part <= 8 && !(await shownLines()).includes(`Shop: ${name}`); part++) await view!.scrollTo(part / 8);
			await view!.scrollToTop(`Shop: ${name}`);
			topBefore = await view!.topLine();
		});
		does('the work {string} gets the report {string}, and the open view shows it', async (_ctx, name: string, report: string) => {
			await scene.bridge.progress({ folder: scene.project('Shop'), work: name, report });
			const text = workPage(await scene.look());
			onlyRead!.writeOnDisk(text);
			await expect.poll(() => view!.editorText()).toBe(text);
		});
		checks('the line at the top of the view is the same', async () => {
			// An empty line would stay the same wherever the view is.
			expect(topBefore).toContain('Work 6');
			expect(await view!.topLine()).toBe(topBefore);
		});

		for (const words of ['Claude has told the stage {string}', 'Claude tells the stage {string}']) {
			does(words, (_ctx, stage: string) => tell({ stage }));
			does(`${words} of the work {string} of {string}`, (_ctx, stage: string, work: string, project: string) => tell({ stage }, work, project));
		}
		does('an hour later Claude has told the stage {string} of the work {string} of {string}', async (_ctx, stage: string, work: string, project: string) => {
			pageBefore = await scene.page();
			scene.bridge.pass(HOUR_MS);
			return tell({ stage }, work, project);
		});
		does('Claude tells the stage {string} at {string}', (_ctx, stage: string, time: string) => {
			scene.setTime(time);
			return tell({ stage });
		});
		for (const words of ['Claude has told', 'Claude tells']) {
			does(`${words} the stage {string} of the work {string} of {string}, with the pull request {number}`, (_ctx, stage: string, work: string, project: string, pr: number) =>
				tell({ stage, pr }, work, project),
			);
		}
		does('Claude has told the pull request {any} of the work {string} of {string}', (_ctx, pr: unknown, work: string, project: string) =>
			tell({ pr: Number(pr) }, work, project),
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
			else if (state === 'broken in its reports') scene.change(path, { reports: [{ text: 'Task 1 is done' }] });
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
		does('the user opens the page', () => scene.openPage());
		does('the user closes the page', () => scene.closePage());
		does('the bridge was never used', () => expect(existsSync(join(scene.bridge.bridgeFolder, 'rounds'))).toBe(false));
		does('VS Code starts', () => scene.openWindow());
		does('VS Code starts, and the page is {any}', async (_ctx, page: string) => {
			await scene.openWindow();
			if (page === 'open') await scene.openPage();
			await scene.lookAgain();
		});
		does('the text in the status bar is turned off', () => scene.wantStatus(false));
		does('the user turns the text in the status bar {any}', (_ctx, state: string) => scene.wantStatus(state === 'on'));
		const hasNoStatus = () => expect(scene.status).toBeUndefined();
		does('the status bar has no text of Graspmark', hasNoStatus);
		checks('the status bar has no text of Graspmark', hasNoStatus);
		checks('the text in the status bar is {string}', (_ctx, text: string) => expect(scene.status).toBe(text));
		checks('Graspmark does not look any more', () => scene.expectNoLook());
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
		checks('only the work {string} shows the stage {string}', async (_ctx, name: string, stage: string) => {
			expect(await works()).toHaveLength(2);
			expect((await works()).filter(({ details }) => details.includes(`**Stage:** ${stage} `)).map((work) => work.name)).toEqual([name]);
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

		/** What was seen in the real VS Code. */
		const real = () => {
			const seen = readWindowObservations().workPage;
			expect(seen, 'the observation of the page "Work"').toBeDefined();
			return seen!;
		};
		does('the real page "Work" is open', () => expect(real().opened.text).toContain(real().stages[0]));
		does('the real page "Work" is open, and another tab is in front', () => expect(real().link.tabs).toHaveLength(2));
		does('the status bar had no text of Graspmark before Claude used the real bridge', () => expect(real().statusBefore).toBe(0));
		for (const action of [
			'Claude tells the next stage through the real bridge',
			'VS Code is closed and started again',
			'a script writes a question file into the real folder',
			'the user types a letter into the real page',
			'the user clicks with Ctrl at the next task on the real page',
			'the user clicks at the text in the status bar',
		]) {
			does(action, () => undefined);
		}
		does('the user chooses the command "Graspmark: Show work"', () => expect(real().byCommand.isOffered).toBe(true));
		checks('the real page shows the next stage', () => {
			expect(real().later).toContain(real().stages[1]);
			expect(real().later).not.toContain(real().stages[0]);
		});
		checks('the real page shows the works again', () => expect(readWindowObservations().workPageAfterRestart).toContain(real().stages[1]));
		checks('the real page shows its question under "Waiting for you", also after VS Code was started again', () => {
			for (const text of [real().withQuestion, readWindowObservations().workPageAfterRestart]) {
				expect(text).toMatch(/Waiting for you[^]*Which colour\?[^]*Claude's turn[^]*Icons/);
			}
		});
		checks('the real page has the same text, and VS Code shows no unsaved file and no message', () => {
			const { before, after, unsaved, messages } = real().typed;
			expect(before).toContain(real().stages[0]);
			expect({ after, unsaved, messages }).toEqual({ after: before, unsaved: 0, messages: [] });
		});
		checks('VS Code shows the file with the tasks at line {number}, and the page stays open', (_ctx, line: number) => {
			const { tabs, topLine, messages } = real().link;
			expect({ tabs, topLine, messages }).toEqual({ tabs: ['Work.md', 'work-tasks.md'], topLine: 'Two', messages: [] });
			expect(line).toBe(NEXT_TASK_LINE);
		});
		checks('the real page is open in the formatted view and shows the stage of the work', () => {
			const { tab, view: shownAs, text } = real().opened;
			expect({ tab, shownAs }).toEqual({ tab: 'Work.md', shownAs: 'formatted view' });
			expect(text).toContain(real().stages[0]);
		});
		checks('the real page is in front, and VS Code has only one tab for it', () => {
			expect(real().byCommand.pages).toBe(1);
			expect(real().byCommand.text).toContain(real().stages[1]);
		});

		/** The picture changes the height of the page, so a test goes on only when it is drawn. */
		const isDrawn = async (text: string) => {
			if (!pictureIn(text)) return;
			await expect
				.poll(async () => (await view!.diagrams()).length || (await view!.diagramNotes())[0]?.message, { timeout: 12_000, interval: 20 })
				.toBe(1);
		};
		const showPage = async (theme: 'light' | 'dark' = 'light') => {
			const text = workPage(await scene.look());
			view = await openEditorPage(builtPageHtml());
			await view.setTheme(theme);
			await view.receive(text);
			await isDrawn(text);
		};
		does('the page is shown in the formatted view', () => showPage());
		does('the page is shown in the formatted view, in a {any} theme', (_ctx, theme: 'light' | 'dark') => showPage(theme));

		const boxes = async () => boxesIn(pictureIn(await page())!);
		const ledTo = async (text: string) => (await boxes()).find((box) => box.text === text)?.leadsTo;
		checks('the box {string} of the picture leads to {string}', async (_ctx, text: string, others: string) => {
			expect((await ledTo(text))?.join('; ')).toBe(others.replaceAll(/, (?=Chess|Shop)/g, '; '));
		});
		checks('the box {string} of the picture leads to {number} works and {string}', async (_ctx, text: string, count: number, last: string) => {
			const leadsTo = await ledTo(text);
			expect(leadsTo?.filter((other) => /^Shop-\d+: Work /.test(other))).toHaveLength(count);
			expect(leadsTo?.slice(count)).toEqual([last]);
		});
		checks('the picture has one work with this name and this stage: {any}', async (_ctx, text: string) => {
			expect(await ledTo("Claude's turn: 1")).toEqual([`Shop: ${text} / ${text}`]);
		});
		checks('the picture has {number} boxes', async (_ctx, count: number) => expect(await boxes()).toHaveLength(count));
		checks('the page has no picture', async () => expect(await page()).not.toContain('plantuml'));
		checks('the page is another one, but its picture is the same', async () => {
			expect(await page()).not.toBe(pageBefore);
			expect(pictureIn(await page())).toBe(pictureIn(pageBefore!));
		});

		/** The texts in the drawing, from top to bottom. */
		const drawnTexts = () =>
			view!.inPage(() => {
				const image = document.querySelector<HTMLImageElement>('.cm-diagram img')!;
				const svg = decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1));
				const drawn = new DOMParser().parseFromString(svg, 'image/svg+xml');
				return Array.from(drawn.querySelectorAll('text'))
					.sort((one, other) => Number(one.getAttribute('y')) - Number(other.getAttribute('y')))
					.map(({ textContent }) => textContent!.trim());
			});
		checks('the drawing shows {string} from top to bottom', async (_ctx, texts: string) => {
			const wanted = texts.split(', ');
			expect((await drawnTexts()).filter((text) => wanted.includes(text))).toEqual(wanted);
		});
		checks('the drawing has {number} green and {number} grey squares', async (_ctx, green: number, grey: number) => {
			const [{ colours }] = (await view!.diagrams()) as [Awaited<ReturnType<EditorPage['diagrams']>>[number]];
			expect(colours.filter(({ text }) => text.startsWith('■'))).toEqual([
				{ text: '■'.repeat(green), colour: '#1b5e20' },
				{ text: '■'.repeat(grey), colour: '#6b6b6b' },
			]);
		});
		does('Claude tells this text as the name of a work and as its stage: {any}', (_ctx, text: string) => tell({ stage: text }, text));
		checks('the drawing shows this name and this stage: {any}', async (_ctx, text: string) => {
			const wanted = text.replace(/\\uFFFD/g, '\uFFFD');
			// The other box stands beside it, and has its text at some height between the two.
			expect((await drawnTexts()).filter((drawn) => drawn !== "Claude's turn: 1")).toEqual([`Shop: ${wanted}`, wanted]);
		});
		checks('PlantUML has asked for no file', async () => {
			expect((await view!.postedMessages()).map(({ type }) => type)).not.toContain('readInclude');
		});

		/** With the real host code. Only the document and the file of VS Code are stand-ins. */
		const openOnlyRead = async (text: string) => {
			onlyRead = new QuestionFile(text, text, undefined, true);
			view = await openEditorPage(builtPageHtml(), undefined, [], (send) => (askGraspmark = onlyRead!.connect(send)));
			await expect.poll(() => view!.editorText()).toBe(text);
			await isDrawn(text);
		};
		does('the page is open in the formatted view', async () => openOnlyRead(workPage(await scene.look())));
		does('a page that can only be read has {any}', (_ctx, part: string) =>
			openOnlyRead(part === 'a task' ? `- [ ] one\n\n- [ ] **Paused** / **Sent** ${SEND_SIGN}\n` : `# One\n\n- [ ] OK ${STEP_SIGNS.ok}\n- [ ] Other ${STEP_SIGNS.other}\n`),
		);
		does('the user has sent the answers, and the open view shows it', async () => {
			send();
			const text = workPage(await scene.look());
			expect(text).not.toBe(onlyRead!.text);
			onlyRead!.writeOnDisk(text);
			await expect.poll(() => view!.editorText()).toBe(text);
		});
		const selectWork = () => view!.setCursor('# '.length, '# Work'.length);
		does('the user selects the word "Work"', selectWork);
		does('the user selects the word "Work" and then {any}', async (_ctx, tries: string) => {
			const [, action, value] = /^(.*) "(.*)"/.exec(tries) as unknown as [string, string, string];
			await selectWork();
			shownLinesBefore = await shownLines();
			if (action === 'types') await view!.type(value);
			else if (action === 'pastes') await view!.paste(value);
			else if (action === 'writes') await view!.compose(value);
			else if (action === 'presses') await view!.press(value);
			else await view!.clickButton(value, true);
		});
		checks('the button {string} is grey', async (_ctx, name: string) => expect(await view!.isButtonDisabled(name)).toBe(true));
		does('the user clicks at it', async () => {
			if (onlyRead!.text.startsWith('#')) await view!.clickStepButton('One', 'OK');
			else await view!.clickFirstCheckbox();
		});
		does('the page asks VS Code to change, to send and to save the text', () => {
			// First, because the page would have to wait until its refused change is there.
			askGraspmark({ type: 'send', edit: 0, outside: 0 });
			askGraspmark({ type: 'webviewChanged', text: '- [x] one\n', edit: 1, outside: 0 });
			for (const type of ['saveAnswer', 'save', 'merge'] as const) askGraspmark({ type });
		});
		checks('the text of the page stays as it was, and nothing is saved', async () => {
			// As long as a change would need.
			await new Promise((resolve) => setTimeout(resolve, 200));
			expect(onlyRead!.text).toBe(onlyRead!.onDisk);
			expect(await view!.editorText()).toBe(onlyRead!.onDisk);
			expect(onlyRead!.saves).toBe(0);
			// A click on a button takes the cursor away, and with it the signs of the heading.
			const withoutSigns = (all: string[]) => all.map((line) => line.replace(/^#+ /, ''));
			if (shownLinesBefore) expect(withoutSigns(await shownLines())).toEqual(withoutSigns(shownLinesBefore));
			expect((await view!.postedMessages()).map(({ type }) => type)).not.toContain('webviewChanged');
		});
		checks('a copy of the selection is {string}', async (_ctx, text: string) => expect(await view!.copySelection()).toBe(text));
		does('a link leads to {string} of the page, {any} the page has got its text', async (_ctx, place: string, when: string) => {
			const text = workPage(await scene.look());
			if (when === 'after') await openOnlyRead(text);
			else {
				view = await openEditorPage(builtPageHtml());
				await view.receiveOnlyRead();
			}
			await view!.receiveGoTo(place.slice(1));
			if (when === 'before') await view!.receive(text);
		});
		checks('the page shows the line {string} in colour', (_ctx, line: string) => expect.poll(() => view!.colouredLines()).toEqual([line]));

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
			// Apart from the picture of Graspmark.
			expect(await view!.inPage(() => document.querySelectorAll('.cm-content img:not(.cm-widgetBuffer, .cm-diagram img)').length)).toBe(0);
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
