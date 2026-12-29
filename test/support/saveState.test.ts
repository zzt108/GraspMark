import { describe, expect, it } from 'vitest';
import { SaveState } from '../../src/saveState.ts';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const SAVED = { saved: true, reason: undefined };
const NOT_SAVED = { saved: false, reason: undefined };
const REFUSED = { saved: false, reason: 'refused' };

/** A saved document. The test answers each comparison with the file. */
function savedDocument() {
	const now = { needed: true, dirty: false };
	const readings: { resolve: (isInFile: boolean) => void; reject: (error: Error) => void }[] = [];
	const reports: unknown[] = [];
	const state = new SaveState(
		{
			isNeeded: () => now.needed,
			isDirty: () => now.dirty,
			isInFile: () => new Promise((resolve, reject) => readings.push({ resolve, reject })),
		},
		(known) => reports.push(known),
	);
	/** As VS Code tells it: first the text, then its mark. */
	const type = () => {
		state.textChanged();
		now.dirty = true;
		void state.check();
	};
	const saved = () => {
		now.dirty = false;
		void state.check();
		state.fileSaved();
	};
	/** Answers all comparisons, also those that this brings. */
	const fileHasText = async (isInFile: boolean) => {
		for (; readings.length; await settle()) readings.splice(0).forEach(({ resolve }) => resolve(isInFile));
	};
	return { now, readings, reports, state, type, saved, fileHasText };
}

describe('SaveState', () => {
	it('says "saved" only after the comparison with the file', async () => {
		const { state, fileHasText, reports } = savedDocument();
		void state.check();
		expect(state.current).toEqual(NOT_SAVED);
		await fileHasText(true);
		expect(reports).toEqual([SAVED]);
	});

	it.each([
		['the file differs', (reading: { resolve: (isInFile: boolean) => void }) => reading.resolve(false)],
		['the file cannot be read', (reading: { reject: (error: Error) => void }) => reading.reject(new Error('gone'))],
	])('does not say "saved" when %s', async (_name, answer) => {
		const { state, readings, reports } = savedDocument();
		void state.check();
		answer(readings[0]!);
		await settle();
		expect([state.current, reports]).toEqual([NOT_SAVED, []]);
	});

	it('reads no file for a document without a ticked box', () => {
		const { state, now, type, readings } = savedDocument();
		now.needed = false;
		void state.check();
		type();
		expect(readings).toEqual([]);
	});

	it('takes a change back at once, before VS Code sets its mark', async () => {
		const { state, fileHasText, reports } = savedDocument();
		void state.check();
		await fileHasText(true);
		state.textChanged();
		expect(reports).toEqual([SAVED, NOT_SAVED]);
	});

	it('drops a comparison that a newer event has overtaken', async () => {
		const { state, readings, reports } = savedDocument();
		void state.check();
		state.textChanged();
		readings[0]!.resolve(true);
		await settle();
		expect(reports).toEqual([]);
	});

	it('does not believe a comparison during which the mark was set', async () => {
		const { state, now, fileHasText, reports } = savedDocument();
		void state.check();
		now.dirty = true;
		await fileHasText(true);
		expect(reports).toEqual([]);
	});
});

describe('SaveState, the reason', () => {
	it.each(['other text', 'unreadable'] as const)('is "%s" as long as the file has that problem', (problem) => {
		const { state, type, reports } = savedDocument();
		type();
		state.problemChanged(problem);
		type();
		state.problemChanged(undefined);
		expect(reports).toEqual([{ saved: false, reason: problem }, NOT_SAVED]);
	});

	it('is the problem of the file rather than the refused save, which it explains', async () => {
		const { state, type, reports } = savedDocument();
		type();
		await state.duringSave(async () => false);
		state.problemChanged('other text');
		state.problemChanged(undefined);
		expect(reports).toEqual([REFUSED, { saved: false, reason: 'other text' }, REFUSED]);
	});

	it('is told also for a document without a done box', () => {
		const { now, state, reports } = savedDocument();
		now.needed = false;
		state.problemChanged('other text');
		expect(reports).toEqual([{ saved: false, reason: 'other text' }]);
	});

	it('is "pause" while that is not saved, also without a done box, but the problem of the file goes first', () => {
		const { now, state, reports } = savedDocument();
		now.needed = false;
		state.pauseChanged(true);
		state.problemChanged('other text');
		state.problemChanged(undefined);
		state.pauseChanged(false);
		const PAUSE = { saved: false, reason: 'pause' };
		expect(reports).toEqual([PAUSE, { saved: false, reason: 'other text' }, PAUSE, NOT_SAVED]);
	});

	it('"refused" stays during the next save, and ends with one that works or with an emptied box', async () => {
		const { now, state, type, saved, fileHasText, reports } = savedDocument();
		const refuse = () => state.duringSave(async () => false);
		type();
		await refuse();
		await refuse();
		expect(reports).toEqual([REFUSED]);
		now.needed = false;
		type();
		now.needed = true;
		type();
		expect(reports).toEqual([REFUSED, NOT_SAVED]);
		await refuse();
		const saving = state.duringSave(async () => {
			saved();
			return true;
		});
		await settle();
		await fileHasText(true);
		await saving;
		expect(reports).toEqual([REFUSED, NOT_SAVED, REFUSED, SAVED]);
	});
});
