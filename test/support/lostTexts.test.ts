import { beforeEach, expect, it } from 'vitest';
import { LostTexts } from '../../src/lostTexts.ts';

let lost: LostTexts;
beforeEach(() => {
	lost = new LostTexts({
		isFromOutside: (inFile) => inFile !== 'own',
		remember: (inFile, reading) => ({ common: undefined, inFile, reading }),
	});
});
const comeBack = () => {
	const texts: string[] = [];
	for (let next = lost.takeSavedOver(); next; next = lost.takeSavedOver()) texts.push(next.inFile);
	return texts;
};

it('brings back only a text that VS Code has saved over, and not our own', () => {
	lost.read('new');
	lost.read('own');
	expect(comeBack()).toEqual([]);
	lost.fileSaved();
	expect(comeBack()).toEqual(['new']);
});

it('keeps only the last text of another program, because that program has replaced the one before', () => {
	lost.read('first');
	lost.read('second');
	lost.fileSaved();
	expect(comeBack()).toEqual(['second']);
});

it('keeps both while a save can write, because VS Code can have replaced the first one', () => {
	lost.saveCanWrite();
	lost.read('first');
	lost.read('second');
	lost.read('second');
	lost.fileSaved();
	expect(comeBack()).toEqual(['first', 'second']);
});

it('keeps only the last one again after the save, and when the next save begins', () => {
	for (const end of [() => lost.fileSaved(), () => lost.saveBegins()]) {
		lost.saveCanWrite();
		end();
		lost.read('first');
		lost.read('second');
		lost.fileSaved();
		expect(comeBack()).toEqual(['second']);
	}
});

it('forgets what is in the document, but not what was read after it', () => {
	lost.saveCanWrite();
	lost.read('first');
	const { reading } = lost;
	lost.read('second');
	lost.areInDocument(reading);
	lost.fileSaved();
	expect(comeBack()).toEqual(['second']);
});

it('leaves out an empty text, and brings a text again that was put back', () => {
	lost.saveCanWrite();
	for (const text of ['', 'first', '', 'second']) lost.read(text);
	lost.fileSaved();
	const next = lost.takeSavedOver()!;
	expect(next.inFile).toBe('first');
	lost.putBack(next);
	expect(lost.hasSavedOver).toBe(true);
	expect(comeBack()).toEqual(['first', 'second']);
});
