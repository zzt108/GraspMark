/** What the works tell of harness, start, waiting, reports and estimate, made by the real tools of the bridge. */
import { rmSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Work } from '../../src/works.ts';
import { roundText } from './bridgeOnDisk.ts';
import { WorksOnDisk } from './worksOnDisk.ts';

const WORK = 'Icons';
const OPENCODE = { name: 'OpenCode', client: 'opencode', session: 'ses_a1' };

let scene: WorksOnDisk;
beforeEach(() => {
	scene = new WorksOnDisk();
});
afterEach(() => scene.close());

interface Call {
	work?: string;
	pr?: number;
	folder?: string;
	minutesAfter?: number;
}

/** The harness asks a round at this time. It gives the question file. */
async function ask(time: string, { minutesAfter, work = WORK, ...more }: Call = {}): Promise<string> {
	scene.setTime(time);
	const placed = await scene.bridge.place({ work, ...more });
	if (placed.is !== 'free') throw new Error(placed.is);
	expect(await scene.bridge.handOver(placed.file, roundText(`${placed.heading}the size`), minutesAfter)).toEqual([]);
	scene.touch(placed.file);
	return placed.file;
}

/** The user ticks an answer and sends. */
function send(time: string, file: string, answer?: string): void {
	scene.setTime(time);
	scene.bridge.send(file, answer);
	scene.touch(file);
}

async function read(time: string, file: string): Promise<void> {
	scene.setTime(time);
	await scene.bridge.read(file);
	scene.touch(file);
}

async function tell(time: string, told: { report?: string; minutesLeft?: number; done?: boolean } = {}): Promise<void> {
	scene.setTime(time);
	await scene.bridge.progress({ work: WORK, ...told });
}

/** What a bridge from before the dashboard would have left: it keeps what it does not know. */
const changeMemory = (change: Record<string, unknown>) => scene.change(scene.fileOfBridge('memory', 'Shop'), change);

async function work(): Promise<Work> {
	const { list } = await scene.look();
	expect(list).toHaveLength(1);
	return list[0]!;
}

const clock = (time: number | undefined) =>
	time === undefined ? undefined : new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const reports = async () => (await work()).reports?.map(({ text }) => text);

describe('the harness (Work.HarnessShown, Work.SessionOpened)', () => {
	it('is the one that has called last, in the memory or in the record', async () => {
		scene.bridge.outside.harness = { name: 'Claude Code', client: 'claude-code' };
		await ask('09:00');
		expect((await work()).harness).toMatchObject({ name: 'Claude Code' });
		scene.bridge.outside.harness = OPENCODE;
		await tell('09:05');
		expect((await work()).harness).toMatchObject(OPENCODE);
		scene.bridge.outside.harness = { name: 'Codex', client: 'codex-mcp-client' };
		scene.setTime('09:10');
		await scene.bridge.handOverAsItIs(scene.bridge.path(1));
		expect((await work()).harness).toMatchObject({ name: 'Codex' });
	});

	it('is missing for an old work, and with a wrong form, and the reports stay', async () => {
		await tell('09:00', { report: 'Task 1' });
		expect((await work()).harness).toBeUndefined();
		scene.change(scene.fileOfBridge('record', 'Shop'), { harness: { name: 'a\nb', client: 'x', told: 1 } });
		expect(await work()).toMatchObject({ harness: undefined, reports: [{ text: 'Task 1' }] });
	});
});

describe('the start (Work.StartShown)', () => {
	it('is the earlier one of the memory and the record', async () => {
		await tell('09:00');
		await ask('09:20');
		expect(clock((await work()).started)).toBe('09:00');
	});

	it('is the one of the memory if that is earlier', async () => {
		await ask('09:00');
		await tell('09:20');
		expect(clock((await work()).started)).toBe('09:00');
	});

	it.each(['memory', 'record'] as const)('is missing if the %s has none', async (kind) => {
		await ask('09:00');
		await tell('09:20');
		scene.change(scene.fileOfBridge(kind, 'Shop'), { started: undefined });
		expect((await work()).started).toBeUndefined();
	});

	it('is the first one while the question file is deleted', async () => {
		const file = await ask('09:00');
		await tell('09:20');
		rmSync(file);
		expect(clock((await work()).started)).toBe('09:00');
	});
});

describe('since when it waits (Work.WaitingTime)', () => {
	const since = async () => clock((await work()).waitingSince);

	it('is the hand-over, and then the call of `elsewhere`', async () => {
		const file = await ask('09:00');
		scene.setTime('09:25');
		await scene.bridge.handOverAsItIs(file);
		expect(await since()).toBe('09:00');
		send('09:30', file);
		expect(await since()).toBeUndefined();
		await read('09:35', file);
		expect(await since()).toBeUndefined();
		scene.setTime('09:40');
		await scene.bridge.elsewhere(file);
		expect(await since()).toBe('09:40');
	});

	it('is unknown after a pause', async () => {
		const file = await ask('09:00');
		send('09:05', file);
		await read('09:10', file);
		scene.bridge.pauseAnswer(file);
		expect(await work()).toMatchObject({ section: 'you', questions: { is: 'paused' }, waitingSince: undefined });
	});

	it('is unknown for a round of an older bridge, which keeps the time of the round before', async () => {
		const file = await ask('09:00');
		send('09:05', file);
		const { asked } = (await scene.bridge.memoryOf(file)).dialogue;
		await read('09:10', file);
		await ask('09:20');
		changeMemory({ asked });
		expect(await work()).toMatchObject({ questions: { is: 'waiting', round: 2 }, waitingSince: undefined });
	});

	it('is unknown for a round that a script has written over the one that waits', async () => {
		const file = await ask('09:00');
		scene.write(file, `> ⏳ **Your turn.**\n\n${roundText('# Something else')}`);
		expect(await work()).toMatchObject({ section: 'you', waitingSince: undefined });
	});
});

describe('the reports (Work.Reports)', () => {
	it('are those since the first Send of the last answered round', async () => {
		const file = await ask('09:00');
		await tell('09:05', { report: 'A' });
		await tell('09:10', { report: 'B' });
		expect(await reports()).toEqual(['A', 'B']);
		send('09:20', file);
		expect(await reports()).toEqual([]);
		await read('09:25', file);
		await tell('09:30', { report: 'C' });
		expect(await reports()).toEqual(['C']);

		send('09:40', file, 'no');
		expect(await reports()).toEqual(['C']);
		await read('09:45', file);
		expect(await reports()).toEqual(['C']);

		await ask('09:50');
		await tell('09:52', { report: 'D' });
		expect(await reports()).toEqual(['C', 'D']);
		send('10:00', file);
		expect(await reports()).toEqual([]);
		await read('10:05', file);
		expect(await reports()).toEqual([]);
	});

	it('include one that was told between Send and reading', async () => {
		const file = await ask('09:00');
		send('10:00', file);
		await tell('10:02', { report: 'A' });
		expect(await reports()).toEqual(['A']);
		await read('10:05', file);
		expect(await reports()).toEqual(['A']);
	});

	it('begin with the reading of an older bridge', async () => {
		const file = await ask('09:00');
		send('09:10', file);
		await read('09:12', file);
		const { sent } = (await scene.bridge.memoryOf(file)).dialogue;
		await ask('09:20');
		await tell('09:25', { report: 'A' });
		send('09:30', file);
		await read('09:40', file);
		changeMemory({ sent });
		await tell('09:45', { report: 'B' });
		expect(await reports()).toEqual(['B']);
		await ask('09:50');
		changeMemory({ sent });
		expect(await reports()).toEqual(['B']);
	});

	it.each([
		['opened', undefined, 25],
		['another one', 25, 26],
	])('go on while the next round waits and its pull request is %s', async (_what, before, after) => {
		const file = await ask('09:00', { pr: before });
		send('09:10', file);
		await tell('09:12', { report: 'A' });
		await read('09:15', file);
		await ask('09:20', { pr: after });
		expect(await reports()).toEqual(['A']);
	});

	it('of before stay away after the question file was deleted', async () => {
		const file = await ask('09:00');
		await tell('09:05', { report: 'A' });
		send('09:10', file);
		await read('09:15', file);
		await tell('09:20', { report: 'B' });
		rmSync(file);
		expect(await reports()).toEqual(['B']);
		await ask('09:30');
		expect(await reports()).toEqual(['B']);
	});
});

describe('the estimate (Work.EstimatedEnd)', () => {
	/** An end has its time as text. */
	async function estimate(): Promise<unknown> {
		const { estimate: told } = await work();
		return told?.is === 'end' ? clock(told.at) : told;
	}

	it('counts from the last reading', async () => {
		const file = await ask('13:00', { minutesAfter: 40 });
		await tell('13:05', { minutesLeft: 5 });
		expect(await estimate()).toEqual({ is: 'afterAnswers', minutes: 40 });
		send('13:50', file);
		expect(await estimate()).toEqual({ is: 'unread', minutes: 40 });
		await read('14:00', file);
		expect(await estimate()).toBe('14:40');
		await tell('14:10', { minutesLeft: 60 });
		expect(await estimate()).toBe('15:10');

		send('14:15', file, 'no');
		expect(await estimate()).toBe('15:10');
		await read('14:20', file);
		expect(await estimate()).toBe('15:00');

		scene.setTime('14:30');
		await scene.bridge.elsewhere(file, { minutesAfter: 30 });
		expect(await estimate()).toEqual({ is: 'afterAnswers', minutes: 30 });
		await read('15:30', file);
		expect(await estimate()).toBe('16:00');
		rmSync(file);
		expect(await estimate()).toBe('16:00');
	});

	it('is missing if nothing was told', async () => {
		const file = await ask('13:00');
		await tell('13:05', { minutesLeft: 5 });
		expect(await estimate()).toBeUndefined();
		send('13:10', file);
		expect(await estimate()).toBeUndefined();
		await read('13:15', file);
		expect(await estimate()).toBeUndefined();
	});

	it('is missing if an older bridge has kept the minutes of the round before', async () => {
		const file = await ask('13:00', { minutesAfter: 40 });
		const { needs } = (await scene.bridge.memoryOf(file)).dialogue;
		send('13:10', file);
		await read('13:15', file);
		await ask('13:20');
		changeMemory({ needs });
		expect(await estimate()).toBeUndefined();
		send('13:30', file);
		expect(await estimate()).toBeUndefined();
		await read('13:35', file);
		changeMemory({ needs });
		expect(await estimate()).toBeUndefined();
	});

	it('is missing if the question file was deleted before the answers', async () => {
		const file = await ask('13:00');
		send('13:10', file);
		await read('13:15', file);
		await ask('13:20', { minutesAfter: 40 });
		await tell('13:20');
		rmSync(file);
		expect(await estimate()).toBeUndefined();
	});
});

describe('the pull request (Work.PullRequestLinked)', () => {
	const asked = () => scene.asked.filter((path) => path.includes('.git'));

	it('has the address from the settings of Git in the main folder', async () => {
		scene.bridge.startGit();
		scene.bridge.git('remote', 'add', 'origin', 'https://me:secret@github.com/a/b.git');
		await ask('09:00', { pr: 7 });
		const found = await work();
		expect(found).toMatchObject({ pr: 7, prAddress: 'https://github.com/a/b/pull/7' });
		expect(JSON.stringify(found)).not.toContain('secret');
		scene.bridge.git('remote', 'set-url', 'origin', 'https://github.com/a/other.git');
		expect((await work()).prAddress).toBe('https://github.com/a/other/pull/7');
	});

	it.each([
		['the project comes from another host', 'https://gitlab.com/a/b.git'],
		['the project has no settings of Git', undefined],
	])('has no address if %s', async (_what, url) => {
		if (url) scene.bridge.startGit();
		if (url) scene.bridge.git('remote', 'add', 'origin', url);
		await ask('09:00', { pr: 7 });
		const found = await work();
		expect([found.pr, found.prAddress]).toEqual([7, undefined]);
	});

	it('the settings are not read without a pull request', async () => {
		await ask('09:00');
		await work();
		expect(asked()).toEqual([]);
	});

	it.each(['//server/Shop', '\\\\server\\Shop'])('the settings of the project %s are not read', async (project) => {
		await scene.bridge.progress({ work: WORK, pr: 7 });
		scene.change(scene.fileOfBridge('record', 'Shop'), { project });
		expect(await work()).toMatchObject({ pr: 7, prAddress: undefined });
		expect(asked()).toEqual([]);
	});
});

describe('the folder and the key (Work.LinksOpened)', () => {
	it.each(['a question', 'a record'])('keep two projects named "Shop" with the same work apart, each with %s', async (kind) => {
		const folders = [scene.project('a/Shop'), scene.project('b/Shop')];
		for (const folder of folders) {
			if (kind === 'a question') await ask('09:00', { folder });
			else await scene.bridge.progress({ folder, work: WORK });
		}
		const { list } = await scene.look();
		expect(list.map(({ project, name }) => `${project}: ${name}`)).toEqual([`Shop: ${WORK}`, `Shop: ${WORK}`]);
		expect(list.map(({ folder }) => folder).sort()).toEqual(folders);
		expect(new Set(list.map(({ key }) => key)).size).toBe(2);
		const again = (await scene.look()).list;
		expect(again.map(({ key }) => key)).toEqual(list.map(({ key }) => key));
	});

	it('the key differs for two works of one project', async () => {
		await scene.bridge.progress({ work: 'Icons' });
		await scene.bridge.progress({ work: 'Sounds' });
		const { list } = await scene.look();
		expect(new Set(list.map(({ key }) => key)).size).toBe(2);
	});

	it('the folder of a question file of the scripts is unknown, and so is its harness', async () => {
		scene.questionFiles = [scene.path('Shop/Shop-dialogue.md')];
		scene.write(scene.questionFiles[0]!, `> ⏳ **Your turn.**\n\n${roundText('# One')}`);
		const found = await work();
		expect(found.key).toMatch(/^[\da-f]{16}$/);
		expect([found.folder, found.harness, found.started, found.waitingSince]).toEqual([undefined, undefined, undefined, undefined]);
	});

	it('a later work with the same name has the start of its own after `progress` has ended the old one', async () => {
		const file = await ask('09:00');
		rmSync(file);
		await tell('09:10', { done: true });
		await ask('10:00');
		expect(clock((await work()).started)).toBe('10:00');
	});
});
