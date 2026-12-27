/** `FileSync` with the stand-in for VS Code. Time runs only as far as the test lets it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import { type Disk, OLD_TIME } from '../../src/fileOnDisk.ts';
import { FileSync } from '../../src/fileSync.ts';
import type { FileProblem } from '../../src/messages.ts';
import { VsCodeFile } from './vsCodeFile.ts';

const BASE = 'one\ntwo\nthree\n';
const HANDLER_LIMIT_MS = 1000;

/** A document in VS Code. With a `text` of its own it was unsaved before the view was opened. */
function opened(text = BASE, change: (disk: Disk) => Disk = (disk) => disk) {
	const vsCode = new VsCodeFile(BASE, text);
	const problems: (FileProblem | undefined)[] = [];
	const handlers: { time: number; error?: unknown }[] = [];
	const sync = new FileSync(
		{ isDirty: () => vsCode.isMarked, readText: () => vsCode.text },
		change(vsCode.disk),
		async (edit) => {
			const newText = edit();
			return newText === undefined || vsCode.edit(newText);
		},
		(problem) => problems.push(problem),
	);
	vsCode.host = {
		textChanged: () => sync.textChanged(),
		markChanged: () => sync.markChanged(),
		saveStarts: () => {
			const began = Date.now();
			return sync.beforeSave().then(
				() => void handlers.push({ time: Date.now() - began }),
				(error: unknown) => void handlers.push({ time: Date.now() - began, error }),
			);
		},
		fileSaved: () => sync.fileSaved(),
		fileChanged: () => void sync.fileChanged(),
	};
	return { vsCode, sync, problems, handlers };
}
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
/** Saves, and lets everything end that belongs to it. */
async function save(vsCode: VsCodeFile): Promise<boolean> {
	const saved = vsCode.save();
	await pass(3000);
	return saved;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('the text of another program', () => {
	it('comes into the unsaved document, and both texts can be saved', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(1000);
		expect(vsCode.text).toBe('onex\ntwo\nTHREE!\n');
		expect(await save(vsCode)).toBe(true);
		expect(vsCode.file.text).toBe('onex\ntwo\nTHREE!\n');
	});

	it('is not read when it comes in between: an empty file counts only after a second', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('');
		await pass(500);
		expect(vsCode.text).toBe('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(1000);
		expect(vsCode.text).toBe('onex\ntwo\nTHREE!\n');
	});

	it('is put in again after VS Code has dropped the edit', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		let refusals = 3;
		vsCode.refusesEdit = () => refusals-- > 0;
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(3000);
		expect(vsCode.text).toBe('onex\ntwo\nTHREE!\n');
	});

	it('is offered, not joined, when the common text is not known, and "Merge" joins it', async () => {
		const { vsCode, sync, problems } = opened('onex\ntwo\nthree\n');
		await pass(0);
		vsCode.writeOnDisk('one\ntwo\nthree\nfour\n');
		await pass(1000);
		expect([vsCode.text, problems]).toEqual(['onex\ntwo\nthree\n', ['other text']]);
		void sync.merge();
		await pass(1000);
		expect([vsCode.text, problems]).toEqual(['one\nonex\ntwo\nthree\nfour\n', ['other text', undefined]]);
	});

	it('is never put in when the encoding cannot read it', async () => {
		const { vsCode, problems } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.isReadable = false;
		vsCode.writeOnDisk('one\ntwo\n??\n');
		await pass(1000);
		expect([vsCode.text, problems]).toEqual(['onex\ntwo\nthree\n', ['unreadable']]);
	});

	it('is not our own save, whose characters the encoding could not write', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.asSaved = (text) => text.replaceAll('ж', '?');
		vsCode.change('one ж\ntwo\nthree\n');
		expect(await save(vsCode)).toBe(true);
		expect([vsCode.file.text, vsCode.text]).toEqual(['one ?\ntwo\nthree\n', 'one ж\ntwo\nthree\n']);
	});
});

describe('"Merge" after a save that did not end', () => {
	const refusedSave = async (isWritable: boolean) => {
		const document = opened('onex\ntwo\nthree\n');
		await pass(0);
		document.vsCode.isWritable = isWritable;
		document.vsCode.refusesSave = () => true;
		expect(await save(document.vsCode)).toBe(false);
		return document.problems;
	};
	it('is offered when the common text is not known', async () => {
		expect(await refusedSave(true)).toEqual(['other text']);
	});
	it('is not offered for a write-protected file, where it would not help', async () => {
		expect(await refusedSave(false)).toEqual([]);
	});
});

describe('the time of the file', () => {
	it('is old only for the save, and comes back 5 seconds after a refused one', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		const { time } = vsCode.file;
		vsCode.refusesSave = () => true;
		expect(await save(vsCode)).toBe(false);
		expect(vsCode.file.time).toBe(OLD_TIME);
		await pass(5000);
		expect(vsCode.file.time).toBe(time);
	});

	it('comes back at once when the last view is closed', async () => {
		const { vsCode, sync } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		const { time } = vsCode.file;
		vsCode.refusesSave = () => true;
		await save(vsCode);
		sync.close();
		await pass(0);
		expect(vsCode.file.time).toBe(time);
	});
});

/** VS Code switches a handler off for good after four that failed or took too long. */
describe('the handler before a save ends in time and without an error', () => {
	const STEPS = ['read', 'readTime', 'setTime', 'asSaved'] as const;
	const cases = STEPS.flatMap((step) => (['fails', 'hangs'] as const).map((how) => [step, how] as const));

	it.each(cases)('when "%s" %s', async (step, how) => {
		let isBroken = false;
		let calls = 0;
		const { vsCode, handlers } = opened(BASE, (disk) => ({
			...disk,
			[step]: (...values: never[]) => {
				if (!isBroken) return (disk[step] as (...all: never[]) => Promise<unknown>)(...values);
				calls++;
				return how === 'fails' ? Promise.reject(new Error(step)) : new Promise(() => undefined);
			},
		}));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		isBroken = true;
		await save(vsCode);
		expect(calls, 'the step was reached').toBeGreaterThan(0);
		expect(handlers).toHaveLength(1);
		expect(handlers[0]!.error).toBeUndefined();
		expect(handlers[0]!.time).toBeLessThanOrEqual(HANDLER_LIMIT_MS);
	});

	it('when VS Code drops every edit', async () => {
		const { vsCode, handlers } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.refusesEdit = () => true;
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await save(vsCode);
		expect(handlers).toEqual([{ time: expect.any(Number) }]);
		expect(handlers[0]!.time).toBeLessThanOrEqual(HANDLER_LIMIT_MS);
	});
});

it('brings text back that VS Code has saved over, with an empty done box', async () => {
	const box = (letter: string) => `- [${letter}] done ${SEND_SIGN}\n`;
	const { vsCode } = opened();
	await pass(0);
	vsCode.change(`onex\ntwo\nthree\n${box('x')}`);
	vsCode.refusesEdit = () => true;
	vsCode.writeOnDisk(`one\ntwo\nTHREE\n${box(' ')}`, 'older time');
	const saving = vsCode.save();
	await pass(1000);
	expect(await saving).toBe(true);
	expect(vsCode.file.text, 'VS Code has saved over it').not.toContain('THREE');
	// The next letter is enough, also after all tries of the join were dropped.
	vsCode.refusesEdit = () => false;
	vsCode.change(vsCode.text.replace('onex', 'onexy'));
	await pass(3000);
	expect(vsCode.text).toBe(`onexy\ntwo\nTHREE\n${box(' ')}`);
	expect(vsCode.isMarked).toBe(true);
});
