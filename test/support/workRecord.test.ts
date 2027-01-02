/** The records of works: their form, their files, and which record belongs to which work. */
import { mkdirSync, promises, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Dialogue, type Stand, standOf } from '../../src/bridge/dialogue.ts';
import { hashOfPath } from '../../src/bridge/memory.ts';
import { PAUSED } from '../../src/stateLine.ts';
import { projectOfRecord, readRecord, RECORD_FORM, recordFileName, recordsOfWork, textOfRecord, type WorkRecord } from '../../src/workRecord.ts';
import { BridgeOnDisk, READ, roundText, WAITING } from './bridgeOnDisk.ts';

const RECORD: WorkRecord = { project: 'C:\\Shop', work: 'Icons', pr: 25, stage: { text: 'Planning', told: 1 }, tasks: 'C:\\Shop\\todo.md', changed: 2 };
const withForm = (form: unknown) => JSON.stringify({ form, ...RECORD });

describe('the text of a record', () => {
	it('gives the same record back', () => {
		expect(readRecord(textOfRecord(RECORD))).toEqual({ is: 'whole', record: RECORD });
	});

	it('is of a newer form only with a higher number', () => {
		expect(readRecord(withForm(RECORD_FORM + 1))).toEqual({ is: 'newer' });
	});

	it.each([
		['nothing', ''],
		['half a text', textOfRecord(RECORD).slice(0, 40)],
		['no object', 'null'],
		['no form', withForm(undefined)],
		['a form that is no number', withForm('2')],
		['a form of 0', withForm(0)],
		['no work', textOfRecord({ ...RECORD, work: undefined! })],
		['a stage without its time', textOfRecord({ ...RECORD, stage: { text: 'Planning' } as never })],
		['reports that are no list', textOfRecord({ ...RECORD, reports: {} as never })],
		['a report without its time', textOfRecord({ ...RECORD, reports: [{ text: 'Task 1 is done' } as never] })],
		['an estimated end that is no time', textOfRecord({ ...RECORD, end: { at: '14:30', told: 1 } as never })],
		['a path that is no text', textOfRecord({ ...RECORD, tasks: 5 as never })],
	])('is broken with %s', (_what, text) => {
		expect(readRecord(text)).toEqual({ is: 'broken' });
	});
});

describe('the name of the file', () => {
	const project = hashOfPath('C:\\Shop');

	it('is the same for names that count as the same', () => {
		expect(recordFileName(project, ' guided TESTS ')).toBe(recordFileName(project, 'Guided tests'));
		expect(recordFileName(project, 'Icons')).not.toBe(recordFileName(project, 'Guided tests'));
	});

	it('tells the project, and other files have none', () => {
		const name = recordFileName(project, 'Icons');
		expect(projectOfRecord(name)).toBe(project);
		for (const other of [`${name}-1`, `new-${name}`, 'readme.md']) expect(projectOfRecord(other)).toBeUndefined();
	});
});

describe('the records of a work', () => {
	const one = (work: string, pr: number | undefined, changed: number) => ({ record: { project: 'C:\\Shop', work, pr, changed } });
	const old = one('Icons', 25, 1);
	const late = one('Sounds', 25, 2);
	const named = one('Guided tests', undefined, 3);

	it('are those of the pull request first, then the one with the name', () => {
		expect(recordsOfWork([named, old, late], { work: 'guided tests', pr: 25 })).toEqual([late, old, named]);
	});

	it('are found by the name when the pull request is new or not told', () => {
		expect(recordsOfWork([old, late, named], { work: 'Guided tests', pr: 30 })).toEqual([named]);
		expect(recordsOfWork([old, late, named], { work: 'Icons' })).toEqual([old]);
		expect(recordsOfWork([named], { work: 'Icons' })).toEqual([]);
	});
});

describe('on the disk', () => {
	let disk: BridgeOnDisk;
	beforeEach(() => {
		disk = new BridgeOnDisk();
	});
	afterEach(() => {
		vi.restoreAllMocks();
		disk.close();
	});
	const recordOf = (text: string) => readRecord(text) as { is: 'whole'; record: WorkRecord };
	/** Puts a text in the place of the only record. */
	const spoil = (text: string) => writeFileSync(disk.records()[0]!.path, text);

	it('a second name with a known pull request changes the record that is there', async () => {
		await disk.progress({ work: 'Icons', pr: 25 });
		const [before] = disk.records();
		expect(await disk.progress({ work: 'Sounds', pr: 25, stage: 'Planning' })).toMatchObject({ is: 'recorded', others: [] });
		expect(disk.records().map(({ path }) => path)).toEqual([before!.path]);
		expect(recordOf(disk.records()[0]!.text).record).toMatchObject({ work: 'Icons', stage: { text: 'Planning' } });
	});

	it('the time of the stage changes only with a stage, also with the same one', async () => {
		await disk.progress({ work: 'Icons', stage: 'Planning' });
		const told = () => recordOf(disk.records()[0]!.text).record;
		const first = told();
		disk.pass(60_000);
		await disk.progress({ work: 'Icons', pr: 25 });
		expect(told().stage).toEqual(first.stage);
		expect(told().changed).toBeGreaterThanOrEqual(first.changed + 60_000);
		await disk.progress({ work: 'Icons', stage: 'Planning' });
		expect(told().stage!.told).toBeGreaterThanOrEqual(first.stage!.told + 60_000);
	});

	it('a broken record is replaced, and deleted at the end', async () => {
		await disk.progress({ work: 'Icons', stage: 'Planning' });
		spoil('{ "form": 1, "wor');
		await disk.progress({ work: 'Icons', pr: 25 });
		expect(disk.records()).toHaveLength(1);
		const { record } = recordOf(disk.records()[0]!.text);
		expect([record.work, record.pr, record.stage]).toEqual(['Icons', 25, undefined]);
		spoil('');
		await disk.progress({ work: 'Icons', done: true });
		expect(disk.records()).toEqual([]);
	});

	it('a record of a newer form is refused and stays, and `finish` works all the same', async () => {
		await disk.progress({ work: 'Icons', stage: 'Planning' });
		const newer = withForm(RECORD_FORM + 1);
		spoil(newer);
		for (const told of [{ stage: 'Building' }, { done: true }]) {
			await expect(disk.progress({ work: 'Icons', ...told })).rejects.toThrow('A newer bridge');
		}
		const placed = await disk.place({ work: 'Icons' });
		if (placed.is !== 'free') throw new Error(placed.is);
		await disk.handOver(placed.file, roundText(`${placed.heading}the colours`));
		expect(await disk.finish(placed.file)).toMatchObject({ is: 'finished' });
		expect(disk.records().map(({ text }) => text)).toEqual([newer]);
	});

	it('two projects have two records, and neither answer names the other one', async () => {
		mkdirSync(disk.path('inner'));
		await disk.progress({ work: 'Icons', stage: 'Planning' });
		expect(await disk.progress({ folder: disk.path('inner'), work: 'Icons' })).toMatchObject({ others: [] });
		expect(disk.records()).toHaveLength(2);
	});

	it('a wrong name of the work is refused', async () => {
		for (const work of [' ', 'two\nlines']) await expect(disk.progress({ work })).rejects.toThrow('"work"');
		expect(disk.records()).toEqual([]);
	});

	it('a stage has up to 60 characters, and one that looks like two counts once', async () => {
		await disk.progress({ work: 'Icons', stage: ` ${'🎨'.repeat(60)} ` });
		expect(recordOf(disk.records()[0]!.text).record.stage!.text).toBe('🎨'.repeat(60));
	});

	it('the end of a work does not look at a report or an estimate', async () => {
		await disk.progress({ work: 'Icons', report: 'Task 1 is done' });
		expect(await disk.progress({ work: 'Icons', done: true, report: '', minutesLeft: 0 })).toMatchObject({ is: 'ended' });
		expect(disk.records()).toEqual([]);
	});

	it('the time of the answers changes only with new answers', async () => {
		const placed = await disk.place({ work: 'Icons' });
		if (placed.is !== 'free') throw new Error(placed.is);
		await disk.handOver(placed.file, roundText(`${placed.heading}the colours`));
		disk.send(placed.file);
		const readAt = async () => {
			await disk.read(placed.file);
			return (await disk.memoryOf(placed.file)).dialogue.readAt!;
		};
		const first = await readAt();
		disk.pass(60_000);
		expect(await readAt()).toBe(first);
		disk.pauseAnswer(placed.file);
		disk.send(placed.file, 'no');
		expect(await readAt()).toBeGreaterThanOrEqual(first + 60_000);
	});

	it('a path to a server is refused before anybody asks the server', async () => {
		const stat = vi.spyOn(promises, 'stat');
		for (const tasks of ['//server/share/todo.md', '\\\\server\\share\\todo.md']) {
			await expect(disk.progress({ work: 'Icons', tasks })).rejects.toThrow('leads to a server');
		}
		expect(stat.mock.calls.filter(([path]) => String(path).includes('server'))).toEqual([]);
	});

	it('the tasks are a file with a full path, inside of the project', async () => {
		disk.write('.doc/todo.MD', '');
		mkdirSync(disk.path('folder.md'));
		// Its path begins like the one of the project.
		disk.write('../Shop-2/todo.md', '');
		const refused = [
			['todo.md', 'not a full one'],
			[disk.path('folder.md'), 'does not exist'],
			[disk.path('../Shop-2/todo.md'), 'neither in the main folder'],
			[`${disk.project}/.doc/../../Shop-2/todo.md`, 'neither in the main folder'],
		] as const;
		for (const [tasks, reason] of refused) await expect(disk.progress({ work: 'Icons', tasks })).rejects.toThrow(reason);
		expect(disk.records()).toEqual([]);
		expect(await disk.progress({ work: 'Icons', tasks: disk.path('.doc/todo.MD') })).toMatchObject({ is: 'recorded' });
	});

	it('the project can be known by a link', async () => {
		disk.startGit();
		disk.write('todo.md', '');
		const link = join(dirname(disk.project), 'link');
		symlinkSync(disk.project, link, 'junction');
		expect(await disk.progress({ folder: link, work: 'Icons', tasks: join(link, 'todo.md') })).toMatchObject({ is: 'recorded' });
	});

	it('the tasks can lie in any linked working tree, seen from the main folder too', async () => {
		disk.startGit();
		disk.linkWorkingTree();
		const linked = disk.sessionPath('todo.md');
		writeFileSync(linked, '');
		const from = (folder: string) => disk.progress({ folder, work: 'Icons', tasks: linked });
		expect(await from(disk.project)).toMatchObject({ is: 'recorded' });
		disk.git('worktree', 'remove', '--force', dirname(linked));
		mkdirSync(dirname(linked));
		writeFileSync(linked, '');
		disk.git('worktree', 'prune');
		await expect(from(disk.project)).rejects.toThrow('neither in the main folder');
	});

	it('the end deletes all records that belong to the work', async () => {
		await disk.progress({ work: 'Icons' });
		await disk.progress({ work: 'Sounds', pr: 25 });
		await disk.progress({ work: 'Other' });
		expect(await disk.progress({ work: 'Icons', pr: 25, done: true })).toMatchObject({ is: 'ended', others: [{ work: 'Other' }] });
		expect(disk.records()).toHaveLength(1);
	});

	it('the end is refused also when the questions have another name and only the record knows the pull request', async () => {
		const placed = await disk.place({ work: 'Guided tests', pr: 25 });
		if (placed.is !== 'free') throw new Error(placed.is);
		await disk.handOver(placed.file, roundText(`${placed.heading}the colours`));
		disk.send(placed.file);
		await disk.progress({ work: 'Icons', pr: 25 });
		await expect(disk.progress({ work: 'Icons', done: true })).rejects.toThrow(`${placed.file}. Call "finish"`);
		await disk.read(placed.file);
		expect(await disk.finish(placed.file)).toMatchObject({ is: 'finished' });
		expect(disk.records()).toEqual([]);
		expect(await disk.progress({ work: 'Icons', done: true })).toMatchObject({ is: 'ended' });
	});

	it('the work is not finished while its record cannot be deleted, and the next call does it', async () => {
		const placed = await disk.place({ work: 'Icons' });
		if (placed.is !== 'free') throw new Error(placed.is);
		await disk.handOver(placed.file, roundText(`${placed.heading}the colours`));
		await disk.progress({ work: 'Icons' });
		vi.spyOn(promises, 'unlink').mockRejectedValue(Object.assign(new Error('EIO'), { code: 'EIO' }));
		await expect(disk.finish(placed.file)).rejects.toThrow('EIO');
		expect((await disk.memoryOf(placed.file)).dialogue.state).toBe('waiting');
		vi.restoreAllMocks();
		expect(await disk.finish(placed.file)).toMatchObject({ is: 'finished' });
		expect(disk.records()).toEqual([]);
	});
});

describe('who has to do something for a dialogue', () => {
	const round = { number: 1, beginning: '# Icons, round 1: ' };
	const text = roundText('# Icons, round 1: the colours');
	const ticked = text.replace('- [ ] **Paused**', '- [x] **Paused**');
	let known: BridgeOnDisk;
	let waiting: Dialogue;
	let read: Dialogue;
	beforeEach(async () => {
		known = new BridgeOnDisk();
		const placed = await known.place({ work: 'Icons' });
		if (placed.is !== 'free') throw new Error(placed.is);
		await known.handOver(placed.file, text);
		waiting = (await known.memoryOf(placed.file)).dialogue;
		writeFileSync(placed.file, ticked);
		await known.read(placed.file);
		read = (await known.memoryOf(placed.file)).dialogue;
	});
	afterEach(() => known.close());

	it.each<[string, () => Dialogue, string | undefined, Stand]>([
		['a round waits', () => waiting, WAITING + text, 'waiting'],
		['the user has changed its heading', () => waiting, WAITING + text.replace('# Icons, round 1', '# My icons'), 'waiting'],
		['the answers were sent', () => waiting, WAITING + ticked, 'answered'],
		['the box was emptied before Claude has read', () => waiting, `${PAUSED}\n\n${text}`, 'paused'],
		['the answers were read', () => read, READ + ticked, 'read'],
		['the box was emptied after that', () => read, READ + text, 'paused'],
		['Claude needs the user elsewhere', () => read, `> ⏳ **WAITING FOR YOU ELSEWHERE: the chat.** **Answer.**\n\n${ticked}`, 'elsewhere'],
		['Claude has written the next round', () => ({ ...read, next: { ...round, number: 2, beginning: '# Icons, round 2: ', given: 0 } }), text.replace('round 1', 'round 2'), 'written'],
		['a round of the scripts is in the file', () => read, WAITING + roundText('# Other questions'), 'waiting'],
		['the file was deleted', () => read, undefined, 'none'],
		['the work is finished', () => ({ ...read, state: 'finished' }), READ + ticked, 'none'],
		['only `place` was called', () => ({ ...read, state: 'new', round: undefined, known: undefined, next: { ...round, given: Date.now() } }), undefined, 'none'],
	])('%s', (_what, dialogue, now, stand) => {
		expect(standOf(dialogue(), now, Date.now())).toBe(stand);
	});
});
