import { describe, expect, it } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import type { HostChangeResult } from '../../src/documentSync.ts';
import { Pause, saveDocument, sendDocument } from '../../src/sending.ts';

const KNOWN = { edit: 1, outside: 2 };

/** `newText`: another program has written, seen by us at once or only by the handler before the save. */
function view(result: HostChangeResult, newText?: 'at once' | 'before the save') {
	const steps: string[] = [];
	const file = {
		joinCount: 0,
		hasNewText: async () => {
			steps.push('looked');
			if (newText === 'at once') file.joinCount++;
			return newText === 'at once';
		},
	};
	return {
		steps,
		file,
		view: {
			changeText: async (_known: typeof KNOWN, change: (text: string) => string | undefined) => {
				steps.push(change(`- [ ] a ${SEND_SIGN}`) ?? 'nothing');
				return result;
			},
			whenWritten: async () => void steps.push('written'),
		},
		save: async () => {
			if (newText === 'before the save') file.joinCount++;
			steps.push('saved');
		},
	};
}

describe('sending', () => {
	it('looks at the file, ticks, then saves', async () => {
		const { view: sent, file, steps, save } = view('written');
		expect(await sendDocument(sent, KNOWN, file, save)).toBe('done');
		expect(steps).toEqual(['looked', `- [x] a ${SEND_SIGN}`, 'saved']);
	});

	it.each(['changed', 'failed'] as const)('does not save when the tick ended with "%s"', async (result) => {
		const { view: sent, file, steps, save } = view(result);
		expect(await sendDocument(sent, KNOWN, file, save)).toBe(result);
		expect(steps).not.toContain('saved');
	});

	it('neither ticks nor saves when the file has new text', async () => {
		const { view: sent, file, steps, save } = view('written', 'at once');
		expect(await sendDocument(sent, KNOWN, file, save)).toBe('changed');
		expect(steps).toEqual(['looked']);
	});

	it('does not say "done" when new text came only before the save, because that has emptied the box', async () => {
		const { view: sent, file, save } = view('written', 'before the save');
		expect(await sendDocument(sent, KNOWN, file, save)).toBe('changed');
	});

	it('ends also when the save throws', async () => {
		const failing = async () => Promise.reject(new Error('closed'));
		const { view: sent, file } = view('written');
		expect(await sendDocument(sent, KNOWN, file, failing)).toBe('done');
		await saveDocument(sent, file, failing);
	});

	it('saves by hand after the edits that wait', async () => {
		const { view: saved, file, steps, save } = view('written');
		await saveDocument(saved, file, save);
		expect(steps).toEqual(['written', 'looked', 'saved']);
	});

	it('does not save by hand when the file has new text', async () => {
		const { view: saved, file, steps, save } = view('written', 'at once');
		await saveDocument(saved, file, save);
		expect(steps).toEqual(['written', 'looked']);
	});

	it('saves a pause by hand also when the file has new text, because nothing is sent', async () => {
		const { view: saved, file, steps, save } = view('written', 'at once');
		await saveDocument(saved, file, save, () => true);
		expect(steps).toEqual(['written', 'saved']);
	});
});

describe('a pause', () => {
	const TICKED = `- [x] a ${SEND_SIGN}`;
	const EMPTY = `- [ ] a ${SEND_SIGN}`;
	const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

	/** `save` returns the text of the file after it; without a text it was refused. */
	function paused(inFile: string | undefined, save: () => string | undefined | Promise<string | undefined> = () => EMPTY) {
		const now = { inFile };
		const saves: string[] = [];
		const reports: boolean[] = [];
		const pause = new Pause(
			{
				joinFile: async () => now.inFile,
				save: async (isWanted) => {
					if (!isWanted()) return;
					saves.push('saved');
					now.inFile = (await save()) ?? now.inFile;
				},
			},
			(isUnsaved) => reports.push(isUnsaved),
		);
		return { now, pause, saves, reports };
	}

	it.each([
		['the ticked box', TICKED, 1],
		['the empty box', EMPTY, 0],
		['no done box', 'a', 0],
	])('saves only a file with a ticked box: %s', async (_what, inFile, count) => {
		const { pause, saves, reports } = paused(inFile);
		pause.begins();
		await settle();
		expect([saves.length, reports]).toEqual([count, []]);
	});

	it('neither saves nor stays silent when the text of the file cannot be joined', async () => {
		const { pause, saves, reports } = paused(undefined);
		pause.begins();
		await settle();
		expect([saves.length, reports]).toEqual([0, [true]]);
	});

	it('reports a refused save, and does not try again when only the file changes', async () => {
		const { now, pause, saves, reports } = paused(TICKED, () => undefined);
		pause.begins();
		await settle();
		pause.fileChanged();
		await settle();
		expect([saves.length, reports]).toEqual([1, [true]]);
		now.inFile = EMPTY;
		pause.fileChanged();
		await settle();
		expect([saves.length, reports]).toEqual([1, [true, false]]);
	});

	it('takes the report back when the box is ticked again', async () => {
		const { pause, reports } = paused(TICKED, () => undefined);
		pause.begins();
		await settle();
		pause.ends();
		expect(reports).toEqual([true, false]);
	});

	it('does not save when the box is ticked again before the file was read', async () => {
		const { pause, saves, reports } = paused(TICKED);
		pause.begins();
		pause.ends();
		await settle();
		expect([saves, reports]).toEqual([[], []]);
	});

	it('looks again after a save that wrote the text from before the pause', async () => {
		const { now, pause, saves } = paused(EMPTY);
		pause.begins();
		await settle();
		now.inFile = TICKED;
		pause.fileSaved();
		await settle();
		expect(saves).toHaveLength(1);
	});

	it('is looked at once more when it begins again during the save, but never twice at a time', async () => {
		let goOn = () => undefined as void;
		const { now, pause, saves } = paused(TICKED, () => new Promise((resolve) => (goOn = () => resolve(EMPTY))));
		pause.begins();
		await settle();
		pause.ends();
		pause.begins();
		await settle();
		expect(saves).toHaveLength(1);
		goOn();
		await settle();
		expect([now.inFile, saves.length]).toEqual([EMPTY, 1]);
	});

	it('is over after another save', async () => {
		const { now, pause, saves } = paused(EMPTY);
		pause.begins();
		pause.ends();
		now.inFile = TICKED;
		pause.fileSaved();
		await settle();
		expect(saves).toEqual([]);
	});
});
