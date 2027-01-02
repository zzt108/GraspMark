/** What the bridge stores for the Work Dashboard: the harness, the start of a work, and since when the user has the turn. */
import { promises, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readRecord, textOfRecord, type WorkRecord } from '../../src/workRecord.ts';
import { BridgeClient } from './bridgeClient.ts';
import { BridgeOnDisk, HOUR_MS, roundText } from './bridgeOnDisk.ts';

const MINUTE_MS = 60_000;
const CLAUDE = 'local_1b2c3d4e-0a1b-4c2d-8e3f-0123456789ab';

let disk: BridgeOnDisk;
beforeEach(() => {
	disk = new BridgeOnDisk();
});
afterEach(() => {
	vi.restoreAllMocks();
	disk.close();
});

const dialogueOf = async (file: string) => (await disk.memoryOf(file)).dialogue;

/** Claude gets a place, writes the round and hands it over. */
async function ask({ minutesAfter, ...more }: { work?: string; pr?: number; minutesAfter?: number } = {}): Promise<string> {
	const placed = await disk.place({ work: 'Icons', ...more });
	if (placed.is !== 'free') throw new Error(placed.is);
	expect(await disk.handOver(placed.file, roundText(`${placed.heading}the colours`), minutesAfter)).toEqual([]);
	return placed.file;
}

async function askAndRead(more?: Parameters<typeof ask>[0]): Promise<string> {
	const file = await ask(more);
	disk.send(file);
	await disk.read(file);
	return file;
}

const record = () => (readRecord(disk.records()[0]!.text) as { record: WorkRecord }).record;

/** Changes a memory as an older bridge would have left it. */
async function changeMemory(file: string, change: Record<string, unknown>): Promise<void> {
	const { path } = await disk.memoryOf(file);
	writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), ...change }));
}

describe('the harness (Work.HarnessShown, Work.SessionOpened)', () => {
	const clients: BridgeClient[] = [];
	const connect = async (harness: { name: string; title?: string }) => {
		const client = await new BridgeClient(harness).connect(disk);
		clients.push(client);
		return client;
	};
	afterEach(async () => {
		for (const client of clients.splice(0)) await client.close();
	});
	const PLACE = { work: 'Icons', headingPattern: '{work}, round {n}' };
	const file = () => disk.path(1);
	const meta = (session: string) => ({ 'ai.opencode/sessionID': session });
	const openCode = (session: string) => ({ name: 'OpenCode', client: 'opencode', session });

	it('is stored with its session by each answer that changes something', async () => {
		const client = await connect({ name: 'opencode' });
		const stored = async () => (await dialogueOf(file())).harness;

		await client.call('place', { folder: disk.project, ...PLACE }, meta('ses_place'));
		expect(await stored()).toMatchObject(openCode('ses_place'));
		writeFileSync(file(), '# Something\n');
		expect(await client.call('hand_over', { file: file() }, meta('ses_refused'))).toMatchObject({ is: 'refused' });
		expect(await stored()).toMatchObject(openCode('ses_place'));

		writeFileSync(file(), roundText('# Icons, round 1: the colours'));
		await client.call('hand_over', { file: file() }, meta('ses_hand'));
		expect(await stored()).toMatchObject(openCode('ses_hand'));
		expect(await client.call('place', { folder: disk.project, ...PLACE }, meta('ses_waiting'))).toMatchObject({ is: 'waiting' });
		expect(await client.call('take', { file: file() }, meta('ses_paused'))).toMatchObject({ is: 'paused' });
		expect(await stored()).toMatchObject(openCode('ses_hand'));

		disk.send(file());
		await client.call('take', { file: file() }, meta('ses_take'));
		expect(await stored()).toMatchObject(openCode('ses_take'));
		disk.pass(MINUTE_MS);
		await client.call('elsewhere', { file: file(), where: 'the chat', task: 'answer' }, meta('ses_else'));
		expect(await stored()).toMatchObject(openCode('ses_else'));
		expect((await stored())!.told).toBeGreaterThanOrEqual((await dialogueOf(file())).readAt! + MINUTE_MS);

		await client.call('progress', { folder: disk.project, work: 'Icons' }, meta('ses_progress'));
		expect(record().harness).toMatchObject(openCode('ses_progress'));
	});

	it('is the last one that has called', async () => {
		disk.outside.environment.CLAUDE_CODE_HOST_SESSION_ID = CLAUDE;
		const first = await connect({ name: 'claude-code', title: 'Claude Code' });
		await first.call('place', { folder: disk.project, ...PLACE });
		await first.call('progress', { folder: disk.project, work: 'Icons' });
		const claude = { name: 'Claude Code', client: 'claude-code', session: CLAUDE };
		expect([(await dialogueOf(file())).harness, record().harness]).toMatchObject([claude, claude]);

		// Started by Claude Code, so the variable of Claude Code is there.
		const second = await connect({ name: 'opencode' });
		writeFileSync(file(), roundText('# Icons, round 1: the colours'));
		await second.call('hand_over', { file: file() });
		await second.call('progress', { folder: disk.project, work: 'Icons' });
		for (const { told: _told, ...harness } of [(await dialogueOf(file())).harness!, record().harness!]) {
			expect(harness).toEqual({ name: 'OpenCode', client: 'opencode' });
		}
	});

	it('with a wrong form counts as missing, and the rest of the record and of the memory counts', async () => {
		await disk.progress({ work: 'Icons', report: 'Task 1 is done' });
		const wrong = textOfRecord({ ...record(), harness: { name: 5 } as never });
		expect(readRecord(wrong)).toMatchObject({ is: 'whole', record: { reports: [{ text: 'Task 1 is done' }] } });
		expect((readRecord(wrong) as { record: WorkRecord }).record.harness).toBeUndefined();
		const asked = await ask();
		await changeMemory(asked, { harness: 'OpenCode', started: '09:00' });
		const dialogue = await dialogueOf(asked);
		expect(dialogue).toMatchObject({ work: 'Icons', state: 'waiting' });
		expect([dialogue.harness, dialogue.started]).toEqual([undefined, undefined]);
	});
});

describe('the start (Work.StartShown)', () => {
	it('is the first call, in the memory and in the record, and stays', async () => {
		const before = disk.outside.now();
		const file = await askAndRead();
		await disk.progress({ work: 'Icons' });
		const first = [(await dialogueOf(file)).started!, record().started!];
		for (const time of first) {
			expect(time).toBeGreaterThanOrEqual(before);
			expect(time).toBeLessThan(before + MINUTE_MS);
		}
		disk.pass(HOUR_MS);
		await askAndRead();
		await disk.progress({ work: 'Icons', stage: 'Planning' });
		expect([(await dialogueOf(file)).started, record().started]).toEqual(first);
	});

	it('is not made up for an old work', async () => {
		const file = await askAndRead();
		await changeMemory(file, { started: undefined });
		await disk.progress({ work: 'Icons' });
		writeFileSync(disk.records()[0]!.path, textOfRecord({ ...record(), started: undefined }));
		await askAndRead();
		await disk.progress({ work: 'Icons', stage: 'Planning' });
		expect([(await dialogueOf(file)).started, record().started]).toEqual([undefined, undefined]);
	});

	it.each([
		['is the first one also after the question file was deleted', false],
		['stays unknown for an old work whose question file was deleted', true],
	])('%s', async (_what, isOld) => {
		const file = await askAndRead();
		if (isOld) await changeMemory(file, { started: undefined });
		const { started } = await dialogueOf(file);
		disk.remove(1);
		disk.pass(HOUR_MS);
		expect(await ask()).toBe(file);
		expect(disk.memories()).toHaveLength(2);
		expect((await dialogueOf(file)).started).toBe(started);
	});

	it('is a new one after the work was finished, also if an older memory was never finished', async () => {
		await askAndRead();
		disk.remove(1);
		disk.pass(HOUR_MS);
		const file = await askAndRead();
		const old = (await dialogueOf(file)).started!;
		disk.pass(HOUR_MS);
		await disk.finish(file);
		await ask();
		expect((await dialogueOf(file)).started).toBeGreaterThanOrEqual(old + 2 * HOUR_MS);
	});

	it('is a new one, without the old Send, after `progress` has ended a work whose question file was deleted', async () => {
		const file = await askAndRead();
		const old = (await dialogueOf(file)).started!;
		disk.remove(1);
		disk.pass(HOUR_MS);
		expect(await disk.progress({ work: 'Icons', done: true })).toMatchObject({ is: 'ended' });
		await ask();
		const { started, sent } = await dialogueOf(file);
		expect(started).toBeGreaterThanOrEqual(old + HOUR_MS);
		expect(sent).toBeUndefined();
	});

	it('stays with a question file that still waits when `progress` ends the work', async () => {
		const file = await ask();
		const before = await dialogueOf(file);
		await disk.progress({ work: 'Icons', done: true });
		expect(await dialogueOf(file)).toEqual(before);
		disk.send(file);
		expect((await disk.read(file)).text).toContain('- [x] yes');
	});

	it('stays with the deleted question file of another pull request', async () => {
		const file = await askAndRead({ pr: 25 });
		disk.remove(1);
		await disk.progress({ work: 'Icons', pr: 26, done: true });
		expect((await dialogueOf(file)).state).toBe('read');
	});

	it('a question file that comes back after the end is not given to another work', async () => {
		const file = await ask();
		const text = readFileSync(file, 'utf8');
		disk.remove(1);
		await disk.progress({ work: 'Icons', done: true });
		disk.write(1, text, 48 * HOUR_MS);
		expect(await disk.place({ work: 'Sounds' })).toMatchObject({ is: 'free', file: disk.path(2) });
		expect(readFileSync(file, 'utf8')).toBe(text);
	});

	it('is a new one for another pull request, and for another work', async () => {
		await askAndRead({ pr: 25 });
		const old = (await dialogueOf(disk.path(1))).started!;
		for (const other of [{ pr: 26 }, { work: 'Sounds' }]) {
			disk.remove(1);
			disk.pass(HOUR_MS);
			const file = await ask(other);
			expect((await dialogueOf(file)).started).toBeGreaterThanOrEqual(old + HOUR_MS);
		}
	});
});

describe('since when the user has the turn (Work.WaitingTime)', () => {
	it('is the time of the hand-over, also if the round is handed over again', async () => {
		const before = disk.outside.now();
		const file = await ask();
		const { asked } = await dialogueOf(file);
		expect(asked).toBeGreaterThanOrEqual(before);
		disk.pass(25 * MINUTE_MS);
		expect(await disk.handOverAsItIs(file)).toMatchObject({ round: 1 });
		expect((await dialogueOf(file)).asked).toBe(asked);
		disk.send(file);
		await disk.read(file);
		await ask();
		expect((await dialogueOf(file)).asked).toBeGreaterThanOrEqual(asked! + 25 * MINUTE_MS);
	});

	it('is the time of the last call of `elsewhere`', async () => {
		const file = await askAndRead();
		const { asked } = await dialogueOf(file);
		for (let call = 1; call <= 2; call++) {
			disk.pass(25 * MINUTE_MS);
			expect(await disk.elsewhere(file)).toMatchObject({ is: 'written' });
			expect((await dialogueOf(file)).asked).toBeGreaterThanOrEqual(asked! + call * 25 * MINUTE_MS);
		}
	});

	it('is not made up for a round that an older bridge has handed over', async () => {
		const file = await ask();
		await changeMemory(file, { asked: undefined });
		await disk.handOverAsItIs(file);
		expect((await dialogueOf(file)).asked).toBeUndefined();
	});
});

it('the memory names the main folder of the project, also an old one', async () => {
	const file = await askAndRead();
	expect((await dialogueOf(file)).project).toBe(disk.project);
	await changeMemory(file, { project: undefined });
	await ask();
	expect((await dialogueOf(file)).project).toBe(disk.project);
});

describe('the time of the last Send (Work.Reports)', () => {
	const sentOf = async (file: string) => (await dialogueOf(file)).sent;
	/** The user has saved the file at this time. */
	const savedAt = (file: string, time: number) => utimesSync(file, new Date(time), new Date(time));
	/** Sends and reads, 10 and 20 minutes after the last thing. It gives the time of the Send. */
	async function sendAndRead(file: string, answer?: string): Promise<number> {
		disk.pass(10 * MINUTE_MS);
		const time = disk.outside.now();
		disk.send(file, answer);
		savedAt(file, time);
		disk.pass(10 * MINUTE_MS);
		await disk.read(file);
		return time;
	}

	it('is the time of the file, and a correction does not change it', async () => {
		const file = await ask({ pr: 25 });
		const time = await sendAndRead(file);
		expect(await sentOf(file)).toEqual({ round: 1, pr: 25, at: time });
		await sendAndRead(file, 'no');
		expect(await sentOf(file)).toEqual({ round: 1, pr: 25, at: time });
		expect((await dialogueOf(file)).readAt).toBeGreaterThan(time + 20 * MINUTE_MS);
	});

	it('is a new one for the next round, and for the same number in another pull request', async () => {
		const file = await ask();
		await sendAndRead(file);
		for (const [pr, round] of [[undefined, 2], [25, 3], [26, 1], [27, 1]] as const) {
			await ask({ pr });
			const time = await sendAndRead(file);
			expect(await sentOf(file)).toEqual({ round, ...(pr && { pr }), at: time });
		}
	});

	it('is the time of the reading when the file is older than the question', async () => {
		const file = await ask();
		const { asked } = await dialogueOf(file);
		disk.send(file);
		savedAt(file, asked! - HOUR_MS);
		disk.pass(MINUTE_MS);
		await disk.read(file);
		const { sent, readAt } = await dialogueOf(file);
		expect(sent!.at).toBe(readAt);
	});

	it('is never later than now', async () => {
		const file = await ask();
		disk.send(file);
		savedAt(file, disk.outside.now() + HOUR_MS);
		await disk.read(file);
		const { sent, readAt } = await dialogueOf(file);
		expect(sent!.at).toBe(readAt);
	});

	it('stays while the next round waits, and after the question file was deleted', async () => {
		const file = await ask();
		const time = await sendAndRead(file);
		await ask();
		expect(await sentOf(file)).toEqual({ round: 1, at: time });
		disk.remove(1);
		await ask();
		expect(disk.memories()).toHaveLength(2);
		expect(await sentOf(file)).toEqual({ round: 1, at: time });
	});
});

describe('the time that Claude needs after the answers (Work.EstimatedEnd)', () => {
	const needsOf = async (file: string) => (await dialogueOf(file)).needs;

	it('is that of the last call of `hand_over` or `elsewhere`, for its round', async () => {
		const file = await ask({ pr: 25, minutesAfter: 40 });
		expect(await needsOf(file)).toEqual({ round: 1, pr: 25, minutes: 40 });
		await disk.handOverAsItIs(file, 1440);
		expect(await needsOf(file)).toEqual({ round: 1, pr: 25, minutes: 1440 });
		disk.send(file);
		await disk.read(file);
		expect(await needsOf(file)).toMatchObject({ minutes: 1440 });
		await disk.elsewhere(file, { minutesAfter: 1 });
		expect(await needsOf(file)).toEqual({ round: 1, pr: 25, minutes: 1 });
		await ask({ pr: 25, minutesAfter: 30 });
		expect(await needsOf(file)).toEqual({ round: 2, pr: 25, minutes: 30 });
	});

	it('is gone after a call without it', async () => {
		const file = await ask({ minutesAfter: 40 });
		await disk.handOverAsItIs(file);
		expect(await needsOf(file)).toBeUndefined();
		await disk.handOverAsItIs(file, 40);
		disk.send(file);
		await disk.read(file);
		await disk.elsewhere(file);
		expect(await needsOf(file)).toBeUndefined();
		await disk.elsewhere(file, { minutesAfter: 40 });
		await ask();
		expect(await needsOf(file)).toBeUndefined();
	});

	it.each([0, 1441, 2.5, -1, NaN])('is refused if it is %s, and nothing changes', async (minutesAfter) => {
		const reason = '"minutesAfter" has to be a whole number from 1 to 1440. Nothing has changed.';
		const file = await ask({ minutesAfter: 40 });
		const state = async () => [await dialogueOf(file), readFileSync(file, 'utf8'), disk.falseWindows.signals.length];
		const waiting = await state();
		await expect(disk.handOverAsItIs(file, minutesAfter)).rejects.toThrow(reason);
		expect(await state()).toEqual(waiting);
		disk.send(file);
		await disk.read(file);
		const read = await state();
		await expect(disk.elsewhere(file, { minutesAfter })).rejects.toThrow(reason);
		expect(await state()).toEqual(read);
	});

	it('is asked for where Claude reads it', async () => {
		const client = await new BridgeClient().connect(disk);
		const place = () => client.call('place', { folder: disk.project, work: 'Icons', headingPattern: '{work}, round {n}' });
		const NAMED = /\nNext: .*"minutesAfter"/s;
		const placed = await place();
		expect(placed).toMatchObject({ is: 'free', says: expect.stringMatching(NAMED) });
		const file = disk.path(1);
		writeFileSync(file, roundText('# Icons, round 1: the colours'));
		expect(await place()).toMatchObject({ is: 'waiting', says: expect.stringMatching(NAMED) });
		await client.call('hand_over', { file, minutesAfter: 40 });
		expect(await needsOf(file)).toMatchObject({ minutes: 40 });
		disk.send(file);
		await client.call('take', { file });
		const told = await client.call('elsewhere', { file, where: 'the chat', task: 'answer', minutesAfter: 30 });
		expect(told).toMatchObject({ is: 'written', says: expect.stringMatching(NAMED) });
		expect(await needsOf(file)).toMatchObject({ minutes: 30 });
		expect(client.instructions.match(/"minutesAfter"/g)).toHaveLength(2);
		await client.close();
	});
});

describe('another bridge between the first line of `elsewhere` and its memory', () => {
	/** Runs `other` at the next look at a file or the next writing, after the first line of the question file has changed. */
	function meanwhile(file: string, other: () => Promise<unknown>): void {
		const { readFile, writeFile } = promises;
		let isDone = false;
		const before = async () => {
			if (isDone || !readFileSync(file, 'utf8').includes('ELSEWHERE')) return;
			isDone = true;
			await other();
		};
		vi.spyOn(promises, 'readFile').mockImplementation((async (...asked: Parameters<typeof readFile>) => {
			await before();
			return readFile(...asked);
		}) as typeof readFile);
		vi.spyOn(promises, 'writeFile').mockImplementation(async (...asked) => {
			await before();
			return writeFile(...asked);
		});
	}

	it('finishes the work, and the work stays finished', async () => {
		const file = await askAndRead();
		meanwhile(file, () => disk.finish(file));
		await disk.elsewhere(file);
		expect((await dialogueOf(file)).state).toBe('finished');
	});

	it('hands over a new round, and the round keeps its time', async () => {
		const file = await askAndRead();
		let given: unknown;
		meanwhile(file, async () => {
			await ask();
			given = await dialogueOf(file);
			disk.pass(MINUTE_MS);
		});
		await disk.elsewhere(file);
		expect(given).toMatchObject({ state: 'waiting', round: { number: 2 } });
		expect(await dialogueOf(file)).toEqual(given);
	});

	it('takes the next place, and the place stays', async () => {
		const file = await askAndRead();
		meanwhile(file, () => disk.place({ work: 'Icons' }));
		await disk.elsewhere(file);
		expect(await dialogueOf(file)).toMatchObject({ state: 'read', round: { number: 1 }, next: { number: 2 } });
	});
});

describe('the tools that write run one after the other', () => {
	it.each([
		['place', { work: 'Icons', headingPattern: '{work}, round {n}' }],
		['hand_over', {}],
		['take', {}],
		['elsewhere', { where: 'the chat', task: 'answer' }],
		['finish', { outcome: 'Merged.', stillOpen: [] }],
		['progress', { work: 'Icons' }],
	])('so `%s` waits for the end of `hand_over`', async (tool, more) => {
		const file = await ask();
		const client = await new BridgeClient().connect(disk);
		let open = () => undefined as void;
		const opens = new Promise<void>((begun) => {
			disk.falseWindows.open = () => {
				begun();
				return new Promise((resolve) => (open = () => resolve({ is: 'opened' })));
			};
		});
		const order: string[] = [];
		const first = client.call('hand_over', { file }).then(() => order.push('hand_over'));
		await opens;
		disk.falseWindows.open = async () => ({ is: 'opened' });
		const named = ['place', 'progress'].includes(tool) ? { folder: disk.project } : { file };
		const second = client.call(tool, { ...named, ...more }).then(() => order.push(`second ${tool}`));
		// Long enough for a call that does not wait. Nothing should happen, so there is nothing to wait for.
		await new Promise((resolve) => setTimeout(resolve, 250));
		expect(order).toEqual([]);
		open();
		await Promise.all([first, second]);
		expect(order).toEqual(['hand_over', `second ${tool}`]);
		await client.close();
	});
});
