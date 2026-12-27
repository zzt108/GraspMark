import { describe, expect, it } from 'vitest';
import { SaveState } from '../../src/saveState.ts';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const SAVED = { saved: true, reason: undefined };
const NOT_SAVED = { saved: false, reason: undefined };
const NEWER = { saved: false, reason: 'newer text' };
const REFUSED = { saved: false, reason: 'refused' };

/** A document with the text "a", saved unless `dirty`. The test answers each reading of the file. */
function savedDocument(dirty = false) {
	const now = { needed: true, dirty, text: 'a' };
	const readings: { resolve: (text: string) => void; reject: (error: Error) => void }[] = [];
	const reports: unknown[] = [];
	const state = new SaveState(
		{
			isNeeded: () => now.needed,
			isDirty: () => now.dirty,
			readText: () => now.text,
			readFile: () => new Promise((resolve, reject) => readings.push({ resolve, reject })),
		},
		(known) => reports.push(known),
	);
	/** As VS Code tells it: first the text, then its mark. */
	const type = (text: string) => {
		now.text = text;
		state.textChanged();
		now.dirty = true;
		state.markChanged();
	};
	/** VS Code loads the file: with unsaved changes only after "File: Revert File". */
	const load = (text: string) => {
		const wasDirty = now.dirty;
		now.text = text;
		state.textChanged();
		now.dirty = false;
		if (wasDirty) state.markChanged();
	};
	const saved = () => {
		now.dirty = false;
		state.markChanged();
		state.fileSaved();
	};
	/** Answers all readings, also those that this brings. */
	const fileHolds = async (text: string) => {
		for (; readings.length; await settle()) readings.splice(0).forEach(({ resolve }) => resolve(text));
	};
	return { now, readings, reports, state, type, load, saved, fileHolds };
}

describe('SaveState', () => {
	it('says "saved" only after the comparison with the file', async () => {
		const { state, fileHolds, reports } = savedDocument();
		void state.check();
		expect(state.current).toEqual(NOT_SAVED);
		await fileHolds('a');
		expect(reports).toEqual([SAVED]);
	});

	it.each([
		['the file differs', (reading: { resolve: (text: string) => void }) => reading.resolve('b')],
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
		type('ab');
		expect(readings).toEqual([]);
	});

	it('takes a change back at once, before VS Code sets its mark', async () => {
		const { state, fileHolds, reports } = savedDocument();
		void state.check();
		await fileHolds('a');
		state.textChanged();
		expect(reports).toEqual([SAVED, NOT_SAVED]);
	});

	it('drops a comparison that a newer event has overtaken', async () => {
		const { state, now, readings, reports } = savedDocument();
		void state.check();
		now.dirty = true;
		state.textChanged();
		readings[0]!.resolve('a');
		await settle();
		expect(reports).toEqual([]);
	});

	it('does not believe a comparison during which the mark was set', async () => {
		const { state, now, fileHolds, reports } = savedDocument();
		void state.check();
		now.dirty = true;
		await fileHolds('a');
		expect(reports).toEqual([]);
	});
});

describe('SaveState, the reason', () => {
	it('is "newer text" when the file has neither the loaded text nor that of the document', async () => {
		const { type, fileHolds, reports } = savedDocument();
		type('ab');
		await fileHolds('a');
		expect(reports).toEqual([]);
		type('abc');
		await fileHolds('new');
		expect(reports).toEqual([NEWER]);
	});

	it('is "newer text" also for a file that was written before the first unsaved change', async () => {
		const { now, type, fileHolds, state } = savedDocument();
		now.needed = false;
		// VS Code has not loaded "new" yet.
		type('ab');
		now.needed = true;
		void state.check();
		await fileHolds('new');
		expect(state.current).toEqual(NEWER);
	});

	it('is none when the file has the text of the document, which VS Code still marks as unsaved', async () => {
		const { type, fileHolds, reports } = savedDocument();
		type('ab');
		await fileHolds('ab');
		expect(reports).toEqual([]);
	});

	it('is none while a save of ours runs', async () => {
		const { state, type, fileHolds, reports, readings } = savedDocument();
		type('ab');
		await fileHolds('a');
		let end!: (accepted: boolean) => void;
		void state.duringSave(() => new Promise((resolve) => (end = resolve)));
		// The file has the text of the save already, and the document a newer one.
		type('abc');
		await fileHolds('ab');
		expect(reports).toEqual([]);
		void state.check();
		end(false);
		await settle();
		expect(readings).toHaveLength(1);
	});

	it('does not believe a reading during which a save of ours began', async () => {
		const { state, type, fileHolds, reports } = savedDocument();
		type('ab');
		void state.duringSave(() => new Promise(() => undefined));
		await fileHolds('half');
		expect(reports).toEqual([]);
	});

	it('is "refused" for a document that was unsaved from the start', async () => {
		const { state, fileHolds, readings } = savedDocument(true);
		await state.duringSave(async () => false);
		expect(readings).toEqual([]);
		await fileHolds('new');
		expect(state.current).toEqual(REFUSED);
	});

	it('is known after a save for a document that was unsaved from the start', async () => {
		const { saved, type, fileHolds, state } = savedDocument(true);
		saved();
		await fileHolds('a');
		type('ab');
		await fileHolds('new');
		expect(state.current).toEqual(NEWER);
	});

	it.each([
		['the document is saved', 'ab', (document: ReturnType<typeof savedDocument>) => document.saved(), SAVED],
		['the document is loaded', 'new', (document: ReturnType<typeof savedDocument>) => document.load('new'), SAVED],
	])('"newer text" ends when %s', async (_name, inFile, end, after) => {
		const document = savedDocument();
		document.type('ab');
		await document.fileHolds('new');
		end(document);
		await document.fileHolds(inFile);
		expect(document.reports).toEqual([NEWER, after]);
	});

	it('"newer text" stays when the box is emptied, a letter is typed or everything is undone', async () => {
		const { now, type, fileHolds, state, reports } = savedDocument();
		type('ab');
		await fileHolds('new');
		now.needed = false;
		type('abc');
		await fileHolds('new');
		// VS Code takes its mark away, but has not loaded the file.
		now.text = 'a';
		state.textChanged();
		now.dirty = false;
		state.markChanged();
		await fileHolds('new');
		type('ad');
		await fileHolds('new');
		expect(reports).toEqual([NEWER]);
	});

	it('compares with a text that VS Code loaded later', async () => {
		const { load, type, fileHolds, state } = savedDocument();
		load('new');
		await fileHolds('new');
		type('new b');
		await fileHolds('new');
		expect(state.current).toEqual(NOT_SAVED);
	});

	it('compares with the file after a save, also when a change during the save is missing in it', async () => {
		const { now, state, type, saved, fileHolds } = savedDocument();
		type('ab');
		now.text = 'abc';
		state.textChanged();
		saved();
		await fileHolds('ab');
		type('abcd');
		await fileHolds('ab');
		expect(state.current).toEqual(NOT_SAVED);
	});

	it('"refused" stays during the next save, and ends with one that works or with an emptied box', async () => {
		const { now, state, type, saved, fileHolds, reports } = savedDocument();
		const refuse = async () => {
			const saving = state.duringSave(async () => false);
			await settle();
			await fileHolds('a');
			await saving;
		};
		type('ab');
		await refuse();
		await refuse();
		expect(reports).toEqual([REFUSED]);
		now.needed = false;
		type('abc');
		now.needed = true;
		type('abcd');
		await fileHolds('a');
		expect(reports).toEqual([REFUSED, NOT_SAVED]);
		await refuse();
		const saving = state.duringSave(async () => {
			saved();
			return true;
		});
		await settle();
		await fileHolds('abcd');
		await saving;
		expect(reports).toEqual([REFUSED, NOT_SAVED, REFUSED, SAVED]);
	});
});
