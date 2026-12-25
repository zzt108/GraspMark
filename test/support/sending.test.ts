import { describe, expect, it } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import type { HostChangeResult } from '../../src/documentSync.ts';
import { saveDocument, sendDocument } from '../../src/sending.ts';

const KNOWN = { edit: 1, outside: 2 };

function view(result: HostChangeResult) {
	const steps: string[] = [];
	return {
		steps,
		view: {
			changeText: async (_known: typeof KNOWN, change: (text: string) => string | undefined) => {
				steps.push(change(`- [ ] a ${SEND_SIGN}`) ?? 'nothing');
				return result;
			},
			whenWritten: async () => void steps.push('written'),
		},
		save: async () => void steps.push('saved'),
	};
}

describe('sending', () => {
	it('ticks, then saves', async () => {
		const { view: sent, steps, save } = view('written');
		expect(await sendDocument(sent, KNOWN, save)).toBe('done');
		expect(steps).toEqual([`- [x] a ${SEND_SIGN}`, 'saved']);
	});

	it.each(['changed', 'failed'] as const)('does not save when the tick ended with "%s"', async (result) => {
		const { view: sent, steps, save } = view(result);
		expect(await sendDocument(sent, KNOWN, save)).toBe(result);
		expect(steps).not.toContain('saved');
	});

	it('ends also when the save throws', async () => {
		const failing = async () => Promise.reject(new Error('closed'));
		expect(await sendDocument(view('written').view, KNOWN, failing)).toBe('done');
		await saveDocument(view('written').view, failing);
	});

	it('saves by hand after the edits that wait', async () => {
		const { view: saved, steps, save } = view('written');
		await saveDocument(saved, save);
		expect(steps).toEqual(['written', 'saved']);
	});
});
