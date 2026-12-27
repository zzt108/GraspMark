import { describe, expect, it } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import type { HostChangeResult } from '../../src/documentSync.ts';
import { saveDocument, sendDocument } from '../../src/sending.ts';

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
});
