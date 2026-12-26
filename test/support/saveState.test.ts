import { describe, expect, it } from 'vitest';
import { SaveState } from '../../src/saveState.ts';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A document that is saved. The test answers each comparison with the file. */
function savedDocument() {
	const now = { needed: true, dirty: false };
	const comparisons: { resolve: (same: boolean) => void; reject: (error: Error) => void }[] = [];
	const reports: boolean[] = [];
	const state = new SaveState(
		{
			isNeeded: () => now.needed,
			isDirty: () => now.dirty,
			matchesFile: () => new Promise((resolve, reject) => comparisons.push({ resolve, reject })),
		},
		(saved) => reports.push(saved),
	);
	return { now, comparisons, reports, state };
}

describe('SaveState', () => {
	it('says "saved" only after the comparison with the file', async () => {
		const { state, comparisons, reports } = savedDocument();
		void state.check();
		expect(state.saved).toBe(false);
		comparisons[0]!.resolve(true);
		await settle();
		expect(reports).toEqual([true]);
	});

	it.each([
		['the file differs', (comparison: { resolve: (same: boolean) => void }) => comparison.resolve(false)],
		['the file cannot be read', (comparison: { reject: (error: Error) => void }) => comparison.reject(new Error('gone'))],
	])('does not say "saved" when %s', async (_name, answer) => {
		const { state, comparisons, reports } = savedDocument();
		void state.check();
		answer(comparisons[0]!);
		await settle();
		expect([state.saved, reports]).toEqual([false, []]);
	});

	it('reads no file for a document that is changed or has no ticked box', () => {
		const { state, now, comparisons } = savedDocument();
		now.dirty = true;
		void state.check();
		Object.assign(now, { dirty: false, needed: false });
		void state.check();
		expect(comparisons).toEqual([]);
	});

	it('takes a change back at once, before VS Code sets its mark', async () => {
		const { state, comparisons, reports } = savedDocument();
		void state.check();
		comparisons[0]!.resolve(true);
		await settle();
		state.textChanged();
		expect(reports).toEqual([true, false]);
	});

	it('drops a comparison that a newer event has overtaken', async () => {
		const { state, now, comparisons, reports } = savedDocument();
		void state.check();
		now.dirty = true;
		state.textChanged();
		comparisons[0]!.resolve(true);
		await settle();
		expect(reports).toEqual([]);
	});

	it('does not believe a comparison during which the mark was set', async () => {
		const { state, now, comparisons, reports } = savedDocument();
		void state.check();
		now.dirty = true;
		comparisons[0]!.resolve(true);
		await settle();
		expect(reports).toEqual([]);
	});
});
