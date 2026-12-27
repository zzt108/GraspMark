/** `FileSync` with the stand-in for VS Code. Time runs only as far as the test lets it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import { type Disk, OLD_TIME } from '../../src/fileOnDisk.ts';
import { FileSync } from '../../src/fileSync.ts';
import type { FileProblem } from '../../src/messages.ts';
import { type Delays, VsCodeFile } from './vsCodeFile.ts';

const BASE = 'one\ntwo\nthree\n';
const HANDLER_LIMIT_MS = 1000;

/** A document in VS Code. With a `text` of its own it was unsaved before the view was opened. */
function opened(text = BASE, change: (disk: Disk) => Disk = (disk) => disk, delays?: Delays) {
	const vsCode = new VsCodeFile(BASE, text, delays);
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

	it('is not offered any more when the user has typed the text of the file', async () => {
		const { vsCode, problems } = opened('onex\ntwo\nthree\n');
		await pass(0);
		vsCode.writeOnDisk('one\ntwo\nthree\nfour\n');
		await pass(1000);
		vsCode.change('one\ntwo\nthree\nfour\n');
		await pass(1000);
		expect(problems).toEqual(['other text', undefined]);
	});

	it('is not saved over when the encoding cannot read it: VS Code can refuse', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.isReadable = false;
		vsCode.writeOnDisk('one\ntwo\n??\n');
		expect(await save(vsCode)).toBe(false);
		expect(vsCode.file.text).toBe('one\ntwo\n??\n');
	});

	it('does not stop a save when only its line endings are new', async () => {
		const { vsCode } = opened(BASE, (disk) => ({
			...disk,
			read: async () => {
				const file = await disk.read();
				return { ...file, text: file.text.replaceAll('\r\n', '\n') };
			},
		}));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk(BASE.replaceAll('\n', '\r\n'));
		expect(await save(vsCode)).toBe(true);
		expect(vsCode.file.text).toBe('onex\ntwo\nthree\n');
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

describe('the question before "Send" and "Save" whether there is new text', () => {
	const NEW = 'one\ntwo\nTHREE!\n';

	it.each([
		['unsaved', 'onex\ntwo\nthree\n', 'onex\ntwo\nTHREE!\n'],
		['saved, although VS Code does not load the file', BASE, NEW],
	])('finds text that nobody has told of, and it comes into the document that is %s', async (_name, text, joined) => {
		const { vsCode, sync } = opened();
		await pass(0);
		vsCode.change(text);
		// Without the file watcher.
		vsCode.file = { text: NEW, time: vsCode.file.time + 1 };
		const answer = sync.hasNewText();
		await pass(3000);
		expect(await answer).toBe(true);
		expect(vsCode.text).toBe(joined);
	});

	it('is answered with yes when the file does not stop changing', async () => {
		let isChanging = false;
		let readings = 0;
		const { sync } = opened(BASE, (disk) => ({
			...disk,
			read: async () => (isChanging ? { text: `${readings++}\n`, isReadable: true } : disk.read()),
		}));
		await pass(0);
		isChanging = true;
		let answer: boolean | undefined;
		void sync.hasNewText().then((hasNewText) => (answer = hasNewText));
		await pass(11000);
		expect(answer).toBe(true);
	});
});

describe('the search for new text', () => {
	it('does not read the file side by side when it is told of changes one after the other', async () => {
		let readings = 0;
		const { vsCode, sync } = opened(BASE, (disk) => ({ ...disk, read: () => (readings++, disk.read()) }));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.file = { text: 'one\ntwo\nTHREE!\n', time: vsCode.file.time + 1 };
		readings = 0;
		// All of them while the first search still waits for the file to become quiet.
		for (let i = 0; i < 10; i++) {
			void sync.fileChanged();
			await pass(10);
		}
		await pass(3000);
		expect(vsCode.text).toBe('onex\ntwo\nTHREE!\n');
		// Two for the new text, and one more look after it.
		expect(readings).toBe(3);
	});

	it.each([
		['once', 1],
		['three times', 3],
	])('goes on after the file could not be read %s', async (_name, failures) => {
		let left = 0;
		const { vsCode } = opened(BASE, (disk) => ({
			...disk,
			read: () => (left-- > 0 ? Promise.reject(new Error('EBUSY')) : disk.read()),
		}));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		left = failures;
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(5000);
		expect(vsCode.text).toBe('onex\ntwo\nTHREE!\n');
	});

	it('ends when the file is gone, and goes on when it is back', async () => {
		let isGone = false;
		let readings = 0;
		const { vsCode } = opened(BASE, (disk) => ({
			...disk,
			read: () => {
				readings++;
				return isGone ? Promise.reject(new Error('ENOENT')) : disk.read();
			},
		}));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		isGone = true;
		vsCode.writeOnDisk('');
		await pass(20000);
		readings = 0;
		await pass(60000);
		expect(readings).toBe(0);
		isGone = false;
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(1000);
		expect(vsCode.text).toBe('onex\ntwo\nTHREE!\n');
	});

	// VS Code gives up after a time for the handlers of all extensions, and can begin the next save then.
	it('goes on after two handlers that overlapped', async () => {
		const { vsCode, sync } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		// Both need their whole time, because the file is empty.
		vsCode.writeOnDisk('');
		void sync.beforeSave();
		await pass(600);
		void sync.beforeSave();
		await pass(1400);
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(10000);
		expect(vsCode.text).toBe('onex\ntwo\nTHREE!\n');
	});

	// VS Code does not load it by itself then, because it took notice of the file long ago.
	it.each([
		['', false],
		[' after a refused save', true],
	])('finds the text again that the user has taken out with an undo%s', async (_name, isRefused) => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(1000);
		vsCode.refusesSave = () => true;
		if (isRefused) expect(await save(vsCode)).toBe(false);
		vsCode.change(BASE);
		expect(vsCode.isMarked).toBe(false);
		await pass(3000);
		expect(vsCode.text).toBe('one\ntwo\nTHREE!\n');
	});

	it.each([
		['saved', 'onex\ntwo\nthree\n'],
		['loaded', 'zero\ntwo\nthree\n'],
	])('finds the text again after an undo back to the text that VS Code has %s last', async (how, last) => {
		const { vsCode } = opened();
		await pass(0);
		if (how === 'saved') {
			vsCode.change(last);
			expect(await save(vsCode)).toBe(true);
		} else {
			vsCode.writeOnDisk(last);
			await pass(3000);
		}
		expect([vsCode.text, vsCode.isMarked]).toEqual([last, false]);
		vsCode.change(last.replace('two', 'two typed'));
		vsCode.writeOnDisk(last.replace('three', 'THREE!'));
		await pass(1000);
		vsCode.refusesSave = () => true;
		expect(await save(vsCode)).toBe(false);
		vsCode.change(last);
		expect(vsCode.isMarked).toBe(false);
		await pass(3000);
		expect(vsCode.text).toBe(last.replace('three', 'THREE!'));
	});

	it('finds the text again after a refused save, "File: Revert File" and an undo', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(1000);
		vsCode.refusesSave = () => true;
		expect(await save(vsCode)).toBe(false);
		vsCode.revert();
		await pass(1000);
		expect([vsCode.text, vsCode.isMarked]).toEqual(['one\ntwo\nTHREE!\n', false]);
		vsCode.change('oney\ntwo\nTHREE!\n');
		vsCode.writeOnDisk('one\nnew two\nTHREE!\n');
		await pass(1000);
		expect(vsCode.text).toBe('oney\nnew two\nTHREE!\n');
		vsCode.change('one\ntwo\nTHREE!\n');
		expect(vsCode.isMarked).toBe(false);
		await pass(3000);
		expect(vsCode.text).toBe('one\nnew two\nTHREE!\n');
	});

	it('finds the text again when the user types at once after "File: Revert File", before the file is read', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(1000);
		vsCode.refusesSave = () => true;
		void vsCode.save();
		await pass(1000);
		vsCode.revert();
		await pass(500);
		vsCode.change('oney\ntwo\nTHREE!\n');
		vsCode.writeOnDisk('one\nnew two\nTHREE!\n');
		await pass(5000);
		expect(vsCode.text).toBe('oney\nnew two\nTHREE!\n');
		vsCode.change('one\ntwo\nTHREE!\n');
		expect(vsCode.isMarked).toBe(false);
		await pass(3000);
		expect(vsCode.text).toBe('one\nnew two\nTHREE!\n');
	});

	it('does not bring back a joined line that the user has deleted before the save', async () => {
		const { vsCode } = opened();
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nthree\nfour\n');
		await pass(1000);
		expect(vsCode.text).toBe('onex\ntwo\nthree\nfour\n');
		vsCode.change('onex\ntwo\nthree\n');
		expect(await save(vsCode)).toBe(true);
		expect([vsCode.text, vsCode.file.text]).toEqual(['onex\ntwo\nthree\n', 'onex\ntwo\nthree\n']);
	});

	it('waits until VS Code has written the file', async () => {
		let write = (): void => undefined;
		let readings = 0;
		const vsCodeWrites = new Promise<void>((resolve) => (write = resolve));
		const { vsCode, sync } = opened(
			BASE,
			(disk) => ({ ...disk, read: () => (readings++, disk.read()) }),
			{
				step: async (run, what) => {
					if (what === 'write') await vsCodeWrites;
					return run();
				},
				reading: async (run) => run(),
			},
		);
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		const saving = vsCode.save();
		await pass(1000);
		expect(vsCode.isWriting).toBe(true);
		readings = 0;
		const answer = sync.hasNewText();
		await pass(500);
		expect(readings).toBe(0);
		write();
		await pass(500);
		expect([await saving, await answer]).toEqual([true, false]);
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
		// VS Code waits for this promise when it ends.
		const closed = sync.close();
		await pass(0);
		await closed;
		expect(vsCode.file.time).toBe(time);
	});

	it('comes back before VS Code saves when the handler has failed, so that VS Code can refuse', async () => {
		let isOld = false;
		const { vsCode } = opened(BASE, (disk) => ({
			...disk,
			read: () => (isOld ? Promise.reject(new Error('EBUSY')) : disk.read()),
			setTime: async (time) => {
				await disk.setTime(time);
				isOld = time === OLD_TIME;
			},
		}));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		const { time } = vsCode.file;
		expect(await save(vsCode)).toBe(false);
		expect(vsCode.file).toEqual({ text: 'one\ntwo\nTHREE!\n', time });
	});

	it.each([
		['the handler has given up', false],
		['the last view is closed', true],
	])('comes back when a slow disk sets the old one after %s', async (_name, closes) => {
		let isSlow = false;
		const slowly = async (ms: number) => {
			if (isSlow) await new Promise((resolve) => setTimeout(resolve, ms));
		};
		const { vsCode, sync } = opened(BASE, (disk) => ({
			...disk,
			read: () => slowly(300).then(() => disk.read()),
			setTime: (time) => slowly(700).then(() => disk.setTime(time)),
		}));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		await pass(1000);
		const { time } = vsCode.file;
		isSlow = true;
		vsCode.refusesSave = () => true;
		void vsCode.save();
		await pass(500);
		if (closes) void sync.close();
		// Less than the 5 seconds after which it comes back anyway.
		await pass(2500);
		expect(vsCode.file.time).toBe(time);
	});
});

describe('when the extension stops', () => {
	it('the promise ends only when a slow disk has the real time again', async () => {
		let isSlow = false;
		const { vsCode, sync } = opened(BASE, (disk) => ({
			...disk,
			setTime: async (time) => {
				if (isSlow) await new Promise((resolve) => setTimeout(resolve, 700));
				await disk.setTime(time);
			},
		}));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		vsCode.writeOnDisk('one\ntwo\nTHREE!\n');
		const { time } = vsCode.file;
		vsCode.refusesSave = () => true;
		await save(vsCode);
		expect(vsCode.file.time).toBe(OLD_TIME);
		isSlow = true;
		let timeAtEnd: number | undefined;
		void sync.close().then(() => (timeAtEnd = vsCode.file.time));
		await pass(1000);
		expect(timeAtEnd).toBe(time);
	});

	it('a handler that still runs does not set the old time any more', async () => {
		let isSlow = false;
		const { vsCode, sync } = opened(BASE, (disk) => ({
			...disk,
			readTime: async () => {
				if (isSlow) await new Promise((resolve) => setTimeout(resolve, 300));
				return disk.readTime();
			},
		}));
		await pass(0);
		vsCode.change('onex\ntwo\nthree\n');
		// The same text again, but newer. So the handler asks only for the time.
		vsCode.writeOnDisk(BASE);
		await pass(1000);
		const { time } = vsCode.file;
		isSlow = true;
		void sync.beforeSave();
		await pass(100);
		void sync.close();
		await pass(2000);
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
