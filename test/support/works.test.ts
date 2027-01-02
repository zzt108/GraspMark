/** What the examples of `Work.feature` leave out: rare states of the files, and the order of the looks. */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type LookDisk, KnownFiles } from '../../src/knownFiles.ts';
import { keepLooking, type Works, WorksLook } from '../../src/works.ts';
import { HOUR_MS, roundText, WAITING } from './bridgeOnDisk.ts';
import { WorksOnDisk } from './worksOnDisk.ts';

const WORK = 'Icons';

describe('the works on the disk', () => {
	let scene: WorksOnDisk;
	beforeEach(() => {
		scene = new WorksOnDisk();
	});
	afterEach(() => scene.close());

	/** Claude asks a round. It gives the question file. */
	async function ask(topic = 'the size'): Promise<string> {
		const placed = await scene.bridge.place({ work: WORK });
		if (placed.is !== 'free') throw new Error(placed.is);
		await scene.bridge.handOver(placed.file, roundText(`${placed.heading}${topic}`));
		return placed.file;
	}

	it('without the folders of the bridge, a look that is not for the page asks for no file', async () => {
		scene.questionFiles = [scene.path('Shop/Shop-dialogue.md')];
		scene.write(scene.questionFiles[0]!, `> ⏳ **Your turn.**\n\n${roundText('# One')}`);
		expect(await scene.look(false)).toMatchObject({ isBridgeUsed: false, hasFolder: true, list: [], leftOut: 0 });
		expect(scene.asked).toEqual([]);
	});

	it('a page that is opened while another look runs gets a look of its own', async () => {
		scene.questionFiles = [scene.path('Shop/Shop-dialogue.md')];
		scene.write(scene.questionFiles[0]!, `> ⏳ **Your turn.**\n\n${roundText('# One')}`);
		const [forStatus, forPage, again] = await Promise.all([scene.look(false), scene.look(), scene.look(false)]);
		expect([forStatus, forPage, again].map(({ list }) => list.length)).toEqual([0, 1, 1]);
	});

	it('the folder of the records alone shows that the bridge was used', async () => {
		await scene.bridge.progress({ work: WORK });
		expect(await scene.look()).toMatchObject({ isBridgeUsed: true, list: [{ name: WORK }] });
	});

	it('a question file of VS Code on a server is not asked for', async () => {
		await ask();
		scene.questionFiles = ['//server/Shop-dialogue.md', '\\\\server\\Shop-dialogue.md'];
		expect(await scene.look()).toMatchObject({ list: [{ name: WORK }], leftOut: 0 });
		expect(scene.asked.filter((path) => path.includes('server'))).toEqual([]);
	});

	it('a file that both the bridge and VS Code know is shown once', async () => {
		scene.questionFiles = [(await ask()).toUpperCase().replace(/MD$/, 'md')];
		expect((await scene.look()).list).toHaveLength(1);
	});

	it('the question file without a heading still waits', async () => {
		const file = await ask();
		scene.write(file, WAITING + roundText('no heading'));
		expect((await scene.dashboard()).waiting).toMatchObject([{ state: 'Round 1.' }]);
	});

	it('a work whose first question file was deleted is shown once, with its record', async () => {
		rmSync(await ask());
		await scene.bridge.progress({ work: WORK, stage: 'Planning' });
		await ask();
		expect((await scene.look()).list).toMatchObject([{ section: 'you', stage: { text: 'Planning' } }]);
	});

	it('the deleted question file still counts for the last activity', async () => {
		await scene.bridge.progress({ work: WORK });
		scene.bridge.pass(HOUR_MS);
		const file = await ask();
		const { dialogue } = await scene.bridge.memoryOf(file);
		rmSync(file);
		expect((await scene.look()).list).toMatchObject([{ section: 'claude', activity: dialogue.changed }]);
	});

	it('a record of an older finished dialogue stays away while a new one runs in the same file', async () => {
		await scene.bridge.progress({ work: WORK, stage: 'Old' });
		const [{ path, text }] = scene.bridge.records() as [{ path: string; text: string }];
		scene.bridge.pass(HOUR_MS);
		const file = await ask();
		scene.bridge.send(file);
		await scene.bridge.read(file);
		await scene.bridge.finish(file);
		writeFileSync(path, text);
		await ask();
		const { list } = await scene.look();
		expect(list).toMatchObject([{ section: 'you' }]);
		expect(list[0]!.stage).toBeUndefined();
	});

	it.each([
		['a round that is null', { round: null }],
		['a round without its beginning', { round: { number: 1 } }],
		['a next round without its number', { next: { beginning: '# a', given: 1 } }],
		['known facts that are null', { known: null }],
		['a name that is no text', { work: 5 }],
		['a time that is no number', { changed: 'now' }],
	])('a memory with %s is broken and hides no other work', async (_what, change) => {
		await ask();
		await scene.bridge.progress({ folder: scene.project('Chess'), work: 'Opening book' });
		scene.change(scene.fileOfBridge('memory', 'Shop'), change);
		expect(await scene.look()).toMatchObject({ list: [{ name: 'Opening book' }], leftOut: 0 });
		expect(await scene.look()).toMatchObject({ list: [{ name: 'Opening book' }], leftOut: 1 });
	});

	it('a record that is half written in the first look counts only in the second one', async () => {
		await scene.bridge.progress({ work: WORK });
		scene.write(scene.fileOfBridge('record', 'Shop'), '{');
		expect(await scene.look()).toMatchObject({ list: [], leftOut: 0 });
		expect(await scene.look()).toMatchObject({ list: [], leftOut: 1 });
	});

	it('an old memory of a question file that is broken hides nothing, so it does not count', async () => {
		const file = await ask();
		scene.bridge.send(file);
		await scene.bridge.read(file);
		await scene.bridge.finish(file);
		const old = scene.fileOfBridge('memory', 'Shop');
		await ask();
		scene.write(old, 'x');
		await scene.look();
		expect(await scene.look()).toMatchObject({ list: [{ section: 'you' }], leftOut: 0 });
	});

	it.each([
		['the "new" shell', 'do it'],
		['`a*b` and *c* [d] <e>', 'type `**x**` and \\*'],
		['C:\\[x] \\ y', 'go **there**'],
	])('the place %s and its task come back as Claude told them', async (where, task) => {
		const file = await ask();
		scene.bridge.send(file);
		await scene.bridge.read(file);
		await scene.bridge.elsewhere(file, { where, task });
		const { list } = await scene.look();
		expect(list).toMatchObject([{ questions: { is: 'elsewhere', task: `WAITING FOR YOU ELSEWHERE: ${where}. One task: ${task}.` } }]);
	});

	it('another folder with the same beginning is not the opened one', async () => {
		await scene.bridge.progress({ folder: scene.project('Shop 2'), work: WORK });
		expect((await scene.look()).list).toMatchObject([{ isOpened: false }]);
		scene.opened = [join(scene.project('Shop 2'), '.doc')];
		expect((await scene.look()).list).toMatchObject([{ isOpened: true }]);
	});

	it('a folder in the place of the file with the tasks is no such file', async () => {
		scene.write(scene.path('Shop/todo.md'), '- [ ] one');
		await scene.bridge.progress({ work: WORK, tasks: scene.path('Shop/todo.md') });
		rmSync(scene.path('Shop/todo.md'));
		mkdirSync(scene.path('Shop/todo.md'));
		expect((await scene.look()).list).toMatchObject([{ tasks: { count: 'unreadable' } }]);
	});

	it('who asks while a look runs gets the same look', async () => {
		await ask();
		const [one, other] = await Promise.all([scene.look(), scene.look()]);
		expect(one).toBe(other);
		expect(await scene.look()).not.toBe(one);
	});
});

describe('a known file', () => {
	let file: { time: number; size: number } | undefined;
	let text: string | undefined;
	let reads: number;
	const disk: LookDisk = {
		names: async () => [],
		stat: async () => file,
		read: async () => {
			reads++;
			return text;
		},
	};
	let files: KnownFiles<string>;
	const see = async () => {
		files.begin();
		const sight = await files.see('a');
		files.end();
		return sight;
	};
	beforeEach(() => {
		file = { time: 1, size: 1 };
		text = 'one';
		reads = 0;
		files = new KnownFiles(disk, (found) => (found === 'broken' ? undefined : found));
	});

	it('is read again until it can be read', async () => {
		text = undefined;
		expect(await see()).toMatchObject({ value: undefined, misses: 1 });
		text = 'one';
		expect(await see()).toMatchObject({ value: 'one', misses: 0 });
		await see();
		expect(reads).toBe(2);
	});

	it('keeps its value for one look, and gets it back without reading', async () => {
		await see();
		const before = file;
		file = undefined;
		expect(await see()).toMatchObject({ value: 'one', misses: 1 });
		expect(await see()).toMatchObject({ value: undefined, time: undefined, misses: 2 });
		file = before;
		expect(await see()).toMatchObject({ value: 'one', misses: 0 });
		expect(reads).toBe(1);
	});

	it('counts once in a look that asks for it twice', async () => {
		await see();
		file = undefined;
		files.begin();
		await files.see('a');
		expect(await files.see('a')).toMatchObject({ value: 'one', misses: 1 });
	});

	it('is forgotten when a look did not ask for it', async () => {
		await see();
		files.begin();
		files.end();
		await see();
		expect(reads).toBe(2);
	});
});

describe('looking again and again', () => {
	const pause = () => new Promise<void>((resolve) => setImmediate(resolve));

	it('reports nothing after the end, also not the look that runs', async () => {
		let finish!: (works: Works) => void;
		const reported: Works[] = [];
		let looks = 0;
		const stop = keepLooking(() => new Promise((resolve) => ((finish = resolve), looks++)), (works) => reported.push(works), pause);
		stop();
		finish({} as Works);
		await pause();
		await pause();
		expect({ reported, looks }).toEqual({ reported: [], looks: 1 });
	});

	it('goes on when the page cannot be written', async () => {
		let reports = 0;
		const stop = keepLooking(async () => ({}) as Works, () => {
			reports++;
			throw new Error('The page is closed.');
		}, pause);
		for (let time = 0; time < 5; time++) await pause();
		stop();
		expect(reports).toBeGreaterThan(1);
	});
});
