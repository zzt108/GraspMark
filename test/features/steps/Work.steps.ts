import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { afterAll, expect } from 'vitest';
import type { DashboardCard, DashboardPage, LinkKind } from '../../../src/dashboardMessages';
import { OLD_TIME } from '../../../src/fileOnDisk';
import { callingHarness } from '../../../src/harness';
import { PAUSED, withStateLine } from '../../../src/stateLine';
import { EDITOR_SIZE, OWN_SIZE, type SizeSetting, type WriteLevel } from '../../../src/textSize';
import { closeDashboards, openDashboard, type OpenDashboard, type Options } from '../../browser/dashboardPage';
import { registerAllScenarios } from '../../support/allScenarios';
import { HOUR_MS, roundText } from '../../support/bridgeOnDisk';
import { readWindowObservations } from '../../support/observed';
import { EXAMPLES, NOW, pageOf } from '../../support/dashboardWorks';
import { THEMES } from '../../support/themes';
import { WorksOnDisk } from '../../support/worksOnDisk';
import { NEXT_TASK_LINE } from '../../window/observations';

const feature = await loadFeature('features/Work.feature');

const WORK = 'Export to PDF';
/** A cell of an examples table holds `\n` as two characters, and `\u202E` as six. */
const lines = (cell: string) =>
	cell
		.replace(/\\u([0-9A-F]{4})/g, (_all, number: string) => String.fromCharCode(parseInt(number, 16)))
		.replaceAll('\\r', '\r').replaceAll('\\n', '\n').replaceAll('~~~', '```');
const taskList = (ticked: number, open: number) =>
	Array.from({ length: ticked + open }, (_task, index) => `- [${index < ticked ? 'x' : ' '}] Task ${index + 1}\n`).join('');

const UUID = '1b2c3d4e-0a1b-4c2d-8e3f-0123456789ab';
/** What the bridge gets to know of the harness that calls it. */
const CALLS: Record<string, { client?: string; variable?: string; meta?: Record<string, unknown> }> = {
	'Claude Code': { client: 'claude-code', variable: `local_${UUID}` },
	OpenCode: { client: 'opencode', meta: { 'ai.opencode/sessionID': 'ses_d2887252bffeJiAj1ahSsdBx3n' } },
	Codex: { client: 'codex-mcp-client', meta: { threadId: UUID } },
	'Claude Code in a terminal': { client: 'claude-code' },
	'Claude Code with the session id x&y': { client: 'claude-code', variable: 'x&y' },
	'OpenCode with the session id x&y': { client: 'opencode', meta: { 'ai.opencode/sessionID': 'x&y' } },
	'OpenCode, started by Claude Code': { client: 'opencode', variable: `local_${UUID}` },
	'an unknown harness, started by Claude Code': { client: 'my-agent', variable: `local_${UUID}` },
	'a harness that tells no name': {},
};
const harnessOf = (name: string, title?: string) => {
	const { client, variable, meta } = CALLS[name] ?? { client: name };
	return callingHarness(client === undefined ? undefined : { name: client, title }, { environment: { CLAUDE_CODE_HOST_SESSION_ID: variable }, meta });
};

/** The texts of the links, without the next task. */
const LINKS: [RegExp, LinkKind][] = [
	[/^Open the questions$/, 'questions'],
	[/^Switch to /, 'session'],
	[/^Pull request \d+$/, 'pullRequest'],
	[/^Open the folder$/, 'folder'],
];

interface Shown {
	name: string;
	section: string;
	card?: DashboardCard;
}

/** All works of the dashboard, from top to bottom. */
const worksOf = ({ waiting, inProgress, stopped }: DashboardPage): Shown[] => [
	...waiting.map((card) => ({ name: `${card.project}: ${card.name}`, section: 'Waiting for you', card })),
	...inProgress.map((card) => ({ name: `${card.project}: ${card.name}`, section: 'In progress', card })),
	...stopped.lines.map(({ name }) => ({ name, section: stopped.title })),
];

let scene: WorksOnDisk;
/** The page in Chromium. */
let view: OpenDashboard | undefined;
afterAll(closeDashboards);

describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	/** The question file of the last round. */
	let file: string;
	/** What the dashboard shows, until something else happens. */
	let shown: DashboardPage | undefined;
	/** Where the card of the reader was. */
	let topBefore: number;

	BeforeEachScenario(() => {
		scene = new WorksOnDisk();
		scene.bridge.outside.harness = harnessOf('Claude Code');
		shown = undefined;
	});
	AfterEachScenario(async () => {
		await view?.close();
		view = undefined;
		scene.close();
	});

	const page = async () => (shown ??= await scene.dashboard());
	const works = async () => worksOf(await page());
	/** The card of the only work. */
	const card = async (): Promise<DashboardCard> => {
		const found = await works();
		expect(found).toHaveLength(1);
		return found[0]!.card!;
	};

	interface Asked {
		topic?: string;
		work?: string;
		project?: string;
		pr?: number;
		/** Other works of the project run, and this is none of them. */
		isNew?: boolean;
		handsOver?: boolean;
		minutesAfter?: number;
	}
	async function ask({ topic = 'the size', work = WORK, project = 'Shop', pr, isNew, handsOver = true, minutesAfter }: Asked): Promise<void> {
		const placed = await scene.bridge.place({ folder: scene.project(project), work, pr, isNew });
		if (placed.is !== 'free') throw new Error(`There is no place for the questions: ${placed.is}`);
		file = placed.file;
		const text = roundText(`${placed.heading}${topic}`);
		if (!handsOver) scene.write(file, text);
		else expect(await scene.bridge.handOver(file, text, minutesAfter)).toEqual([]);
	}
	function send(answer?: string): void {
		scene.bridge.send(file, answer);
		scene.touch(file);
	}
	const tell = (told: { stage?: string; tasks?: string; pr?: number; report?: string }, work = WORK, project = 'Shop') =>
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
		checks('the card and the picture show {string}', async (_ctx, name: string) => {
			const found = (await works()).find((work) => work.name === name);
			expect(found?.card?.short.name).toBe(name);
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
		const oldBridge = async (kind: 'memory' | 'record', run: () => unknown, lost: Record<string, unknown>) => {
			await run();
			scene.change(scene.fileOfBridge(kind, 'Shop'), lost);
		};
		does('an old bridge asks about {string}', async (_ctx, topic: string) => {
			const { asked } = (await scene.bridge.memoryOf(file)).dialogue;
			scene.bridge.pass(HOUR_MS);
			await oldBridge('memory', () => ask({ topic }), { asked });
		});
		does('an old bridge has told the stage {string}', (_ctx, stage: string) => oldBridge('record', () => tell({ stage }), { started: undefined }));
		does('an old bridge reads the answers at {string}', async (_ctx, time: string) => {
			scene.setTime(time);
			send();
			await oldBridge('memory', () => scene.bridge.read(file), { sent: undefined });
		});
		does('Claude hands the same questions over again', () => scene.bridge.handOverAsItIs(file));
		does('{number} minutes pass', (_ctx, minutes: number) => scene.bridge.pass(minutes * 60_000 + 20_000));
		does('{any} minutes pass', (_ctx, minutes: unknown) => scene.bridge.pass(Number(minutes) * 60_000 + 20_000));
		const askAt = (_ctx: unknown, time: string, minutes: unknown) => {
			scene.setTime(time);
			return ask({ minutesAfter: Number(minutes) });
		};
		does('Claude asks at {string}, and needs {any} minutes after the answers', askAt);
		does('Claude needs the user in another place, and then {number} minutes', (_ctx, minutesAfter: number) => scene.bridge.elsewhere(file, { minutesAfter }));
		does('Claude works in {string}', (_ctx, harness: string) => void (scene.bridge.outside.harness = harnessOf(harness)));
		does('the harness {string} with the title {string} calls the bridge', (_ctx, client: string, title: string) =>
			void (scene.bridge.outside.harness = harnessOf(client, lines(title))),
		);
		does('the record names the harness {number}', (_ctx, name: number) =>
			scene.change(scene.fileOfBridge('record', 'Shop'), { harness: { name, client: 'claude-code', told: 1 } }),
		);
		does('Claude tells the reports {string} to {string}', async (_ctx, _from: string, to: string) => {
			for (let number = 1; number <= Number(to.replace(/\D/g, '')); number++) {
				await tell({ report: `Task ${number}` });
				scene.bridge.pass(1000);
			}
		});
		does('the settings of Git name the address {string}', (_ctx, address: string) => {
			scene.bridge.startGit();
			scene.bridge.git('remote', 'add', 'origin', address);
		});
		does('the record names the project {string}', (_ctx, project: string) => scene.change(scene.fileOfBridge('record', 'Shop'), { project }));
		does('the setting names the program {string}', (_ctx, program: string) => void (scene.folderProgram = program));
		does('this program does not start', () => void (scene.isFolderProgramBroken = true));
		does('something happens to the folder of {string}: {any}', (_ctx, project: string, what: string) => {
			const folder = scene.path(project);
			if (what === 'it is on a server') return scene.change(scene.fileOfBridge('record', project), { project: `//server/${project}` });
			rmSync(folder, { recursive: true });
			if (what === 'a file is in its place') writeFileSync(folder, 'x');
		});
		does('the works {string} to {string} of the project have a stage', async (_ctx, from: string, to: string) => {
			for (let number = Number(from); number <= Number(to); number++) {
				await tell({ stage: 'Planning' }, `Work ${number}`);
				scene.bridge.pass(1000);
			}
		});
		const inView = (name: string) => view!.page.locator('.card', { has: view!.page.getByRole('heading', { name, exact: true }) });
		const topOf = (name: string) => inView(name).evaluate((found) => found.getBoundingClientRect().top);
		does('the user has scrolled to the card of {string}', async (_ctx, name: string) => {
			await inView(name).evaluate((found) => window.scrollBy(0, found.getBoundingClientRect().top - 40));
			await expect.poll(() => topOf(name)).toBeCloseTo(40, 0);
			topBefore = await topOf(name);
		});
		does('the work {string} gets the report {string}', (_ctx, name: string, report: string) => tell({ report }, name));
		checks('the card of {string} is where it was', async (_ctx, name: string) => {
			expect(await view!.page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
			expect(await topOf(name)).toBeCloseTo(topBefore, 0);
		});
		checks('the card of {string} is in view', async (_ctx, name: string) => {
			const top = await topOf(name);
			expect(top).toBeGreaterThanOrEqual(0);
			expect(top).toBeLessThan(view!.page.viewportSize()!.height);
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
		for (const words of ['Claude has told', 'Claude tells']) {
			does(`${words} the stage {string} of the work {string} of {string}, with the pull request {number}`, (_ctx, stage: string, work: string, project: string, pr: number) =>
				tell({ stage, pr }, work, project),
			);
		}
		does('Claude has told the pull request {any} of the work {string} of {string}', (_ctx, pr: unknown, work: string, project: string) =>
			tell({ pr: Number(pr) }, work, project),
		);
		does('Claude has told the pull request {number}', (_ctx, pr: number) => tell({ pr }));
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

		const looksAt = async (options?: Options) => {
			if (!scene.panel) await scene.openPage();
			view = await openDashboard(options);
			await view.receiveTextSize(scene.sizes.at(-1)!);
			await view.receive(scene.written.at(-1)!);
		};
		does('the user looks at the dashboard', () => looksAt());
		does('the open dashboard shows it', async () => {
			const before = scene.written.length;
			await scene.lookAgain();
			expect(scene.written.length).toBe(before + 1);
			await view!.receive(scene.written.at(-1)!);
		});
		/** As VS Code does it: the page is thrown away and built again, and gets back only what it has kept. */
		does('the user goes to another tab and comes back', async () => {
			const state = await view!.state();
			await view!.close();
			await scene.receive({ type: 'ready' });
			await looksAt({ state });
		});
		does('the page is there, and Graspmark still looks', async () => {
			view = await openDashboard();
			expect(await view.posted()).toEqual([{ type: 'ready' }]);
		});

		for (const words of ['the dashboard is open', 'the user opens the dashboard']) does(words, () => scene.openPage());
		does('the user closes the dashboard', () => scene.closePage());
		does('the page is built again', () => scene.receive({ type: 'ready' }));
		does('another tab is in front', () => void (scene.tabs[0]!.isInFront = false));
		for (const [place, isInFront] of [['in front', true], ['behind another tab', false]] as const) {
			does(`VS Code has started again, with the dashboard ${place}`, () => {
				scene.tabs.push({ kind: 'dashboard', column: 2, isInFront });
				return scene.openWindow();
			});
		}
		does('the page "Work.md" of an earlier version is {any}', (_ctx, place: string) => void scene.tabs.push({ kind: 'old page', column: 2, isInFront: place === 'in front' }));
		does('VS Code loads the page', () => scene.loadRestored(scene.tabs[0]!));
		does('VS Code loads the page of another tab of the dashboard', () => {
			const tab = { kind: 'dashboard' as const, column: 2, isInFront: true };
			scene.tabs.push(tab);
			return scene.loadRestored(tab);
		});
		checks('the window has {any}', (_ctx, tabs: string) => {
			if (tabs === 'no tab for the dashboard') return expect(scene.tabs).toEqual([]);
			expect(scene.tabs).toMatchObject([{ kind: 'dashboard' }]);
			expect(tabs).toBe(`one tab for the dashboard, in group ${scene.tabs[0]!.column}`);
			expect(scene.panel?.isOpen).toBe(true);
		});
		checks('the page "Work.md" has no tab any more', () => expect(scene.tabs.map(({ kind }) => kind)).not.toContain('old page'));
		checks('the dashboard is in front', () => expect(scene.tabs[0]!.isInFront).toBe(true));
		checks('Graspmark has not looked', async () => {
			// A look that has begun would be over by then.
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect([scene.waits, scene.asked]).toEqual([[], []]);
		});

		does('the bridge was never used', () => expect(existsSync(join(scene.bridge.bridgeFolder, 'rounds'))).toBe(false));
		does('VS Code starts', () => scene.openWindow());
		does('VS Code starts, and the dashboard is {any}', async (_ctx, state: string) => {
			await scene.openWindow();
			if (state === 'open') await scene.openPage();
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
		/** What the page has got last. */
		const open = () => worksOf(scene.written.at(-1)!);
		checks('the open dashboard shows {string} under {string}', (_ctx, name: string, section: string) => {
			expect(open()).toMatchObject([{ name, section }]);
		});
		checks('the open dashboard shows no work', () => expect(open()).toEqual([]));
		checks('the open dashboard shows the tasks {string}, and next {string}', (_ctx, text: string, next: string) =>
			expect(open()).toMatchObject([{ card: { tasks: { text, next } } }]),
		);
		checks('Graspmark has waited 3 seconds before each new look', () => expect(scene.waits).toEqual([3000, 3000]));
		checks('Graspmark has read {number} files', (_ctx, count: number) => expect(scene.read).toHaveLength(count));
		checks('Graspmark has read {number} files since then', (_ctx, count: number) => expect(scene.read).toHaveLength(count));
		checks('the page has got its data once', () => expect(scene.written).toHaveLength(1));
		checks('the page has got its data twice', () => {
			expect(scene.written).toHaveLength(2);
			expect(scene.written[1]).toEqual(scene.written[0]);
		});

		checks('the dashboard shows {string} under {string}', async (_ctx, name: string, section: string) => {
			expect(await works()).toMatchObject(section === 'nothing' ? [] : [{ name, section }]);
		});
		checks('the dashboard shows no work', async () => expect(await works()).toEqual([]));
		checks('the dashboard shows the works {string} in this order', async (_ctx, names: string) => {
			expect((await works()).map(({ name }) => name)).toEqual(names.split(', '));
		});
		checks('only the work {string} shows the stage {string}', async (_ctx, name: string, stage: string) => {
			expect(await works()).toHaveLength(2);
			expect((await works()).filter((work) => work.card?.stage?.text === stage).map((work) => work.name)).toEqual([name]);
		});
		const isSaid = async (text: string) => expect((await card()).state).toBe(text);
		checks('the card says {string}', (_ctx, text: string) => isSaid(text));
		checks('the card says how long the work waits: {string}', async (_ctx, text: string) => expect((await card()).waiting ?? 'nothing').toBe(text));
		checks('the card says how long there was no news: {string}', async (_ctx, text: string) => {
			expect((await works())[0]!.card?.silence ?? 'nothing').toBe(text);
		});
		checks('the last activity on the card is {string}', async (_ctx, time: string) => expect((await card()).activity).toBe(`Last activity: ${time}`));
		checks('the card names the harness {string}', async (_ctx, name: string) => expect((await card()).harness).toBe(name));
		for (const verb of ['shows', 'still shows']) checks(`the card ${verb} the start {string}`, async (_ctx, text: string) => expect((await card()).started ?? 'nothing').toBe(text));
		checks('the card shows the stage {string}', async (_ctx, text: string) => {
			const { stage } = await card();
			expect(stage ? `${stage.text} (${stage.told})` : 'nothing').toBe(text);
		});
		for (const verb of ['shows', 'still shows']) checks(`the card ${verb} the estimate {string}`, async (_ctx, text: string) => {
			const { estimate } = await card();
			expect(`${estimate.text}${estimate.isOverdue ? ', Overdue' : ''}`).toBe(text);
		});
		for (const verb of ['has', 'still has']) checks(`the card ${verb} the reports {string}`, async (_ctx, text: string) => {
			expect((await card()).reports.map((report) => `${report.time} ${report.text}`).join(' / ') || 'none').toBe(text);
		});
		checks('the card has the pull request {any}', async (_ctx, pr: string) => {
			expect((await card()).links).toContainEqual({ what: 'pullRequest', text: `Pull request ${pr}`, isLink: false });
		});
		checks('the card shows {string} without a link', async (_ctx, text: string) => {
			expect((await card()).links).toContainEqual({ what: 'pullRequest', text, isLink: false });
		});
		checks('the card shows the tasks {string}', async (_ctx, text: string) => {
			const { tasks } = await card();
			if (!tasks?.next) return expect(tasks?.text ?? 'nothing').toBe(text);
			const [target] = await follow('task');
			expect(`${tasks.text}, next: ${tasks.next}, line ${target!.split('#L')[1]}`).toBe(text);
		});
		checks('the title of the next task is {string}', async (_ctx, title: string) => expect((await card()).tasks?.next).toBe(title));
		checks('the dashboard says {string}: {any}', async (_ctx, text: string, isSaidThere: string) => {
			const { note, leftOut } = await page();
			expect([note, leftOut].includes(text)).toBe(isSaidThere === 'yes');
		});
		checks('the dashboard says nothing about works that are left out', async () => expect((await page()).leftOut).toBeUndefined());
		checks('the dashboard has the line {string}', async (_ctx, line: string) => {
			expect((await page()).stopped.lines.map(({ name, activity }) => `${name}. ${activity}`)).toEqual([line]);
		});
		checks('the server is not asked', () => {
			expect(scene.asked.length).toBeGreaterThan(0);
			expect([...scene.asked, ...scene.read].filter((path) => /^[\\/]{2}/.test(path))).toEqual([]);
		});

		/** What a link opens. The host gets what the page would send. */
		const follow = async (what: LinkKind, isIt: (card: DashboardCard) => boolean = () => true) => {
			if (!scene.panel) await scene.openPage();
			scene.done = [];
			await scene.receive({ type: 'open', key: open().find((work) => work.card && isIt(work.card))!.card!.key, what });
			return scene.done.map((done) => scene.readable(done));
		};
		const followText = async (text: string, isIt?: (card: DashboardCard) => boolean) => {
			if (!scene.panel) await scene.openPage();
			// Only a link can be clicked.
			expect(open().flatMap((work) => work.card?.links ?? [])).toContainEqual(expect.objectContaining({ text, isLink: true }));
			await follow(LINKS.find(([pattern]) => pattern.test(text))![1], isIt);
		};
		const opensIt = (text: string) => expect(scene.done.map((done) => scene.readable(done))).toEqual([text]);
		does('the user clicks at the link {string}', (_ctx, text: string) => followText(text));
		does('the user clicks at the link {string} on the card with the stage {string}', (_ctx, text: string, stage: string) =>
			followText(text, (one) => one.stage?.text === stage),
		);
		checks('this opens: {any}', (_ctx, target: string) => opensIt(target));
		checks('nothing opens, and a message says: {any}', (_ctx, reason: string) => opensIt(`Graspmark cannot open the folder, because ${reason}.`));
		checks('nothing opens', () => expect(scene.done).toEqual([]));
		checks('the card says {string}, with the link {string} to {string}', async (_ctx, text: string, link: string, target: string) => {
			await isSaid(text);
			await followText(link);
			opensIt(target);
		});
		checks('the links of the card are {string}', async (_ctx, texts: string) => {
			expect((await card()).links.filter(({ isLink }) => isLink).map(({ text }) => text)).toEqual(texts.split(', '));
		});
		checks('the only link of the card is {string}, to {string}', async (_ctx, link: string, target: string) => {
			expect((await card()).links.map(({ text }) => text)).toEqual([link]);
			await followText(link);
			opensIt(target);
		});
		does('the user clicks at {string} without Ctrl', async (_ctx, text: string) => {
			scene.done = [];
			await view!.page.locator('.card').getByRole('button', { name: text, exact: true }).click();
			await scene.receive((await view!.posted()).at(-1)!);
		});
		does('the page sends the key {string} and the kind {string}', (_ctx, key: string, kind: string) =>
			scene.receive({ type: 'open', key: key === 'that of the work' ? open()[0]!.card!.key : key, what: kind as LinkKind }),
		);

		const inPage = () => view!.page;
		const visibleReports = () => inPage().locator('.reports li:visible bdi').allInnerTexts();
		checks('the user sees the reports {string}', async (_ctx, texts: string) => expect((await visibleReports()).join(', ')).toBe(texts));
		does('the user clicks at the button {string}', (_ctx, name: string) => inPage().getByRole('button', { name, exact: true }).click());
		checks('there is no button {string}', async (_ctx, name: string) => expect(await inPage().getByRole('button', { name, exact: true }).count()).toBe(0));
		checks('the user sees {string}', async (_ctx, text: string) => expect(await inPage().locator('body').innerText()).toContain(text));
		checks('the bar of the tasks is filled to {any} percent', async (_ctx, percent: string) => {
			const widths = await inPage().locator('.card .bar').evaluate((bar) => [bar, bar.firstElementChild!].map((part) => part.getBoundingClientRect().width));
			// The bar has a frame of 1 pixel at most.
			expect(Math.abs(widths[1]! - (widths[0]! * Number(percent)) / 100)).toBeLessThanOrEqual(2);
			expect(widths[0]).toBeGreaterThan(50);
		});

		const CLASSES: Record<string, string> = { Waiting: 'waiting', In: 'in-progress' };
		/** The boxes of the works in this list of the picture, each with its lines. */
		const boxesOf = async (title: string) => {
			const list = inPage().locator('.overview .list', { hasText: new RegExp(`^${title}$`) });
			expect(await list.count(), title).toBe(1);
			const name = CLASSES[title.split(' ')[0]!];
			if (!name) return [];
			return inPage()
				.locator(`.overview .works.${name} .box`)
				.evaluateAll((boxes) =>
					boxes.map((box) => [...box.querySelectorAll('.box-name, .box-detail, .count')].map(({ textContent }) => textContent).join(' / ')),
				);
		};
		checks('the picture shows {string} with {string}', async (_ctx, title: string, boxes: string) => {
			expect((await boxesOf(title)).join('; ')).toBe(boxes);
		});
		checks('the picture shows {string} with {number} works', async (_ctx, title: string, count: number) => expect(await boxesOf(title)).toHaveLength(count));
		checks('the picture says {string}', async (_ctx, text: string) => expect(await inPage().locator('.overview .more').allInnerTexts()).toEqual([text]));
		checks('the picture has one work with this name and this stage: {any}', async (_ctx, text: string) => {
			expect(await boxesOf('In progress: 1')).toEqual([`Shop: ${text} / ${text}`]);
		});
		checks('the dashboard has no picture', async () => expect(await inPage().locator('.overview').isVisible()).toBe(false));
		does('the user clicks at {string} in the picture', (_ctx, name: string) =>
			inPage().locator('.overview .box', { has: inPage().getByText(name, { exact: true }) }).click(),
		);
		does('Claude tells this text as the name of a work and as its stage: {any}', (_ctx, text: string) => tell({ stage: text }, text));
		checks('the card and the picture show this name and this stage: {any}', async (_ctx, text: string) => {
			expect(await inPage().locator('.card h3').allTextContents()).toEqual([text]);
			expect(await inPage().locator('.card .rows').innerText()).toContain(text);
			const short = Array.from(text).length > 40 ? `${Array.from(text).slice(0, 40).join('').trimEnd()}…` : text;
			expect(await boxesOf('In progress: 1')).toEqual([`Shop: ${short} / ${short}`]);
		});
		checks('the dashboard has no link, no image and no element of this text', async () => {
			expect(await inPage().locator('a, img, b, script:not([nonce]), [onerror]').count()).toBe(0);
			expect([view!.outside, await view!.blocked()]).toEqual([[], []]);
		});
		const firstBox = () => inPage().locator('.overview .box').first();
		does('the picture is marked', () => firstBox().evaluate((box) => void Object.assign(box, { isOld: true })));
		checks('the picture was not drawn again', async () => {
			expect(scene.written.at(-1)).not.toEqual(scene.written[0]);
			expect(await firstBox().evaluate((box) => (box as unknown as { isOld?: boolean }).isOld)).toBe(true);
		});

		const options: Options = {};
		does('the tab of the dashboard is {any} pixels wide', (_ctx, width: string) => void (options.width = Number(width)));
		does('the theme of VS Code is {string}', (_ctx, name: string) => {
			expect(THEMES).toHaveProperty([name]);
			options.theme = THEMES[name];
		});
		does('the user looks at works that wait and works in progress', async () => {
			const more = Array.from({ length: 12 }, (_work, index) => ({ name: `Work ${index + 1}`, stage: { text: 'Planning', told: NOW } }));
			view = await openDashboard(options);
			await view.receive(pageOf([...EXAMPLES, ...more], 2));
		});
		checks('the two lists stand {any}', async (_ctx, place: string) => {
			const [waiting, inProgress] = await Promise.all(['waiting', 'in-progress'].map((list) => inPage().locator(`.column.${list}`).boundingBox()));
			expect(inProgress!.x > waiting!.x ? 'side by side' : 'below each other').toBe(place);
			if (place === 'side by side') expect(inProgress!.y).toBe(waiting!.y);
			else expect(inProgress!.y).toBeGreaterThanOrEqual(waiting!.y + waiting!.height);
		});
		checks('every text has a contrast of at least 4.5 to 1', async () => expect((await view!.leastContrast()).contrast).toBeGreaterThanOrEqual(4.5));

		let sizePlace: [SizeSetting, WriteLevel];
		does('the setting {any} is {number}', (_ctx, setting: string, size: number) => {
			const isOwn = setting === OWN_SIZE;
			sizePlace = [isOwn ? OWN_SIZE : EDITOR_SIZE, setting.endsWith('"[markdown]"') ? 'globalLanguageValue' : 'globalValue'];
			if (isOwn) scene.sizeSource = 'graspmark';
			scene.sizeSettings[sizePlace[0]][sizePlace[1]] = size;
		});
		checks('the setting is {any} now', (_ctx, size: string) => expect(scene.sizeSettings[sizePlace[0]][sizePlace[1]]).toBe(Number(size)));
		does('the setting editor.fontSize changes to {number}', async (_ctx, size: number) => {
			scene.changeSize(...sizePlace, size);
			await view!.receiveTextSize(scene.sizes.at(-1)!);
		});
		checks('the text of the dashboard has {any} pixels', async (_ctx, size: string) => {
			expect(await view!.textSize()).toBe(Number(size));
		});
		does('the user turns the wheel one step {any} with Ctrl', async (_ctx, direction: string) => {
			const before = (await view!.posted()).length;
			await inPage().mouse.move(300, 300);
			await inPage().keyboard.down('Control');
			await inPage().mouse.wheel(0, direction === 'up' ? -100 : 100);
			await inPage().keyboard.up('Control');
			await expect.poll(async () => (await view!.posted()).length).toBe(before + 1);
			await scene.receive((await view!.posted()).at(-1)!);
			await view!.receiveTextSize(scene.sizes.at(-1)!);
		});
		does('the user turns the wheel one step down without Ctrl', async () => {
			await inPage().mouse.move(300, 300);
			await inPage().mouse.wheel(0, 100);
		});
		checks('the dashboard has scrolled', async () => {
			await expect.poll(() => inPage().evaluate(() => window.scrollY)).toBeGreaterThan(0);
			expect((await view!.posted()).map(({ type }) => type)).toEqual(['ready']);
		});

		/** What was seen in the real VS Code. */
		const real = () => {
			const seen = readWindowObservations().workDashboard;
			expect(seen, 'the observation of the Work Dashboard').toBeDefined();
			return seen!;
		};
		const TITLE = 'Work Dashboard';
		does('the real dashboard is open', () => expect(real().opened.text).toContain(real().stages[0]));
		does('the real dashboard is open, and another tab is in front', () => expect(real().link.tabs).toHaveLength(2));
		does('the status bar had no text of Graspmark before Claude used the real bridge', () => expect(real().statusBefore).toBe(0));
		for (const action of [
			'Claude tells the next stage through the real bridge',
			'VS Code is closed and started again',
			'a script writes a question file into the real folder',
			'the user clicks at the next task on the real dashboard',
			'the user clicks at the text in the status bar',
			'the real window has the page "Work.md" of an earlier version in front',
			'Graspmark starts in the real window',
			'the user presses Ctrl+F on the real dashboard and types "Two"',
		]) {
			does(action, () => undefined);
		}
		does('the user chooses the command "Graspmark: Show Work Dashboard"', () => expect(real().byCommand.isOffered).toBe(true));
		checks('the real dashboard shows the next stage', () => {
			expect(real().later).toContain(real().stages[1]);
			expect(real().later).not.toContain(real().stages[0]);
		});
		const afterRestart = () => readWindowObservations().workDashboardAfterRestart!;
		checks('the real dashboard shows the works again, in one tab', () => {
			expect(afterRestart().text).toContain(real().stages[1]);
			expect(afterRestart().tabs).toBe(1);
		});
		checks('the real dashboard shows its question under "Waiting for you", also after VS Code was started again', () => {
			for (const text of [real().withQuestion, afterRestart().text]) expect(text).toMatch(/Waiting for you[^]*Which colour\?[^]*In progress[^]*Icons/);
		});
		checks('the real window has the dashboard in the place of "Work.md"', () => {
			const { tabs, text } = readWindowObservations().workPageReplaced!;
			expect(tabs).toEqual([TITLE]);
			expect(text).toContain('No work of the opened folder is known.');
		});
		checks('VS Code has found the text on the real dashboard', () => expect(real().search).toEqual({ there: true, missing: false }));
		checks('VS Code shows the file with the tasks at line {number}, and the dashboard stays open', (_ctx, line: number) => {
			const { tabs, topLine, messages } = real().link;
			expect({ tabs, topLine, messages }).toEqual({ tabs: [TITLE, 'work-tasks.md'], topLine: 'Two', messages: [] });
			expect(line).toBe(NEXT_TASK_LINE);
		});
		checks('the real dashboard is open and shows the stage of the work', () => {
			expect(real().opened.tab).toBe(TITLE);
			expect(real().opened.text).toContain(real().stages[0]);
		});
		checks('the real dashboard is in front, and VS Code has only one tab for it', () => {
			expect(real().byCommand.tabs).toBe(1);
			expect(real().byCommand.text).toContain(real().stages[1]);
		});
	});

	registerAllScenarios(feature, Rule);
});
