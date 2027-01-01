import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import { FileJoin, joinWithFile } from '../../src/fileJoin.ts';
import { PAUSED, WAITING_FOR_YOU } from '../../src/stateLine.ts';

const BASE = 'one\ntwo\nthree';
const box = (letter: string) => `- [${letter}] done ${SEND_SIGN}`;

/** A document with the text of the file, or with a `text` of its own from the start. */
function openedDocument(text = BASE) {
	const now = { text, dirty: text !== BASE };
	const join = new FileJoin({ isDirty: () => now.dirty, readText: () => now.text });
	join.opened(BASE);
	/** As VS Code tells it: first the text, then its mark. */
	const change = (newText: string, dirty: boolean) => {
		const wasDirty = now.dirty;
		now.text = newText;
		join.textChanged();
		now.dirty = dirty;
		if (dirty !== wasDirty) join.markChanged();
	};
	const type = (newText: string) => change(newText, true);
	const load = (newText: string) => change(newText, false);
	const saved = () => {
		now.dirty = false;
		join.markChanged();
		join.fileSaved();
	};
	/** Compares, and carries out the edit unless VS Code drops it. */
	const fileHolds = (
		inFile: string,
		{ drops = false, ...options }: { drops?: boolean } & Parameters<FileJoin['compare']>[1] = {},
	) => {
		const comparison = join.compare(inFile, options);
		if (comparison.kind !== 'join') return comparison.kind;
		if (!drops) type(comparison.text);
		join.editEnded(comparison);
		return comparison.kind;
	};
	return { now, join, type, load, saved, fileHolds };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('FileJoin, the common text', () => {
	it('is the text at the opening', () => {
		const { now, type, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		expect(fileHolds(BASE)).toBe('same');
		expect(fileHolds('one\ntwo\nTHREE')).toBe('join');
		expect(now.text).toBe('onex\ntwo\nTHREE');
	});

	it('is the text of the file after a join, so the next one takes nothing twice', () => {
		const { now, type, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		fileHolds('one\ntwo\nthree\nfour');
		fileHolds('one\ntwo\nthree');
		expect(now.text).toBe('onex\ntwo\nthree');
	});

	// `FileSync` reads the file in between, which hides a fault here.
	it.each(['saved', 'loaded'])('is the text %s last after an undo back to it that follows a refused save', (how) => {
		const { now, join, type, load, saved, fileHolds } = openedDocument();
		const last = 'onex\ntwo\nthree';
		if (how === 'saved') {
			type(last);
			join.saveStarts();
			saved();
		} else load(last);
		type('onexy\ntwo\nthree');
		expect(fileHolds('onex\ntwo\nTHREE')).toBe('join');
		join.saveStarts();
		load(last);
		expect(fileHolds('onex\ntwo\nTHREE')).toBe('join');
		expect(now.text).toBe('onex\ntwo\nTHREE');
	});

	it('stays when VS Code drops the edit', () => {
		const { now, type, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		fileHolds('one\ntwo\nTHREE', { drops: true });
		type('onexy\ntwo\nthree');
		expect(fileHolds('one\ntwo\nTHREE')).toBe('join');
		expect(now.text).toBe('onexy\ntwo\nTHREE');
	});

	it('stays when VS Code drops the edit and the user types the same text', () => {
		const { now, type, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		fileHolds('one\ntwo\nTHREE', { drops: true });
		type('onex\ntwo\nTHREE');
		// The other program has taken its change back. The one of the user stays.
		expect(fileHolds(BASE)).toBe('same');
		expect(now.text).toBe('onex\ntwo\nTHREE');
	});

	it.each([
		['loaded twice without a mark in between', (document: ReturnType<typeof openedDocument>) => {
			document.load('other');
			document.load('new\ntwo\nthree');
		}],
		['loaded over unsaved text', (document: ReturnType<typeof openedDocument>) => {
			document.type('unsaved');
			document.load('new\ntwo\nthree');
		}],
	])('is the text that VS Code has %s', (_how, load) => {
		const document = openedDocument();
		load(document);
		document.type('new\ntwo\nthreex');
		expect(document.fileHolds('new\ntwo\nthree')).toBe('same');
		document.fileHolds('NEW\ntwo\nthree');
		expect(document.now.text).toBe('NEW\ntwo\nthreex');
	});

	it('is the text that everything was undone to', () => {
		const { now, type, load, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		load(BASE);
		type('one\ntwo\nthreex');
		fileHolds('ONE\ntwo\nthree');
		expect(now.text).toBe('ONE\ntwo\nthreex');
	});

	it('is the text at the beginning of a save, because letters typed during the save are not in the file', () => {
		const { now, join, type, saved, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		join.saveStarts();
		type('onex\ntwoy\nthree');
		saved();
		// Another program was faster than our reading.
		fileHolds('onex\ntwo\nTHREE');
		expect(now.text).toBe('onex\ntwoy\nTHREE');
	});

	it('stays without the letters typed during a save when the mark goes away before VS Code tells of the save', () => {
		const { now, join, type, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		join.saveStarts();
		type('onex\ntwoy\nthree');
		now.dirty = false;
		join.markChanged();
		expect(fileHolds('onex\ntwo\nTHREE')).toBe('join');
		expect(now.text).toBe('onex\ntwoy\nTHREE');
	});

	it('takes the text of a formatter for our own, also when the user has typed on in the same line', () => {
		const { now, join, type, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		join.saveStarts();
		type('Onex\ntwo\nthree');
		type('Onexy\ntwo\nthree');
		expect(fileHolds('Onex\ntwo\nthree')).toBe('same');
		expect(now.text).toBe('Onexy\ntwo\nthree');
	});

	it('takes each text since the beginning of a save for our own, but only until the file was read', () => {
		const { now, join, type, saved, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		join.saveStarts();
		// A formatter.
		type('Onex\ntwo\nthree');
		type('Onex\ntwo\nthreey');
		expect(fileHolds('Onex\ntwo\nthree')).toBe('same');
		saved();
		expect(fileHolds('Onex\ntwo\nthree')).toBe('same');
		expect(now.text).toBe('Onex\ntwo\nthreey');
		expect(fileHolds('onex\ntwo\nthree')).toBe('join');
	});

	it('takes the text of the file for our own when the encoding could not write all of it', () => {
		const { now, join, type, saved, fileHolds } = openedDocument();
		type('one ж\ntwo\nthree');
		join.saveStarts();
		saved();
		join.savedAs('one ?\ntwo\nthree');
		expect(fileHolds('one ?\ntwo\nthree')).toBe('same');
		expect(now.text).toBe('one ж\ntwo\nthree');
	});

	it('does not wait for ever for a save that VS Code refused', () => {
		const { now, join, type, load, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		join.saveStarts();
		vi.advanceTimersByTime(10000);
		load('new\ntwo\nthree');
		type('new\ntwo\nthreex');
		fileHolds('NEW\ntwo\nthree');
		expect(now.text).toBe('NEW\ntwo\nthreex');
	});

	it('forgets an edit that was on its way when a save began, because the file has lost its text', () => {
		const { now, join, type, saved, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		join.saveStarts();
		const comparison = join.compare('one\ntwo\nTHREE');
		saved();
		if (comparison.kind !== 'join') throw new Error('expected a join');
		type(comparison.text);
		// VS Code has written the text without the new line.
		fileHolds('onex\ntwo\nthree');
		expect(now.text).toBe('onex\ntwo\nTHREE');
	});

	it('counts its changes, so that a text read before one of them is noticed', () => {
		const { join, type, fileHolds } = openedDocument();
		const before = join.changes;
		type('onex\ntwo\nthree');
		fileHolds(BASE);
		expect(join.changes).toBe(before);
		fileHolds('one\ntwo\nTHREE');
		expect(join.changes).not.toBe(before);
	});
});

describe('FileJoin, what it leaves to others', () => {
	it('lets VS Code load the file when the document has the common text', () => {
		const { type, load, fileHolds } = openedDocument();
		expect(fileHolds('new', { loads: true })).toBe('loads');
		type('onex\ntwo\nthree');
		expect(fileHolds('one\ntwo\nTHREE', { loads: true, drops: true })).toBe('join');
		load(BASE);
		// It did not load it.
		expect(fileHolds('new')).toBe('join');
	});

	it('knows whether VS Code takes the file for newer', () => {
		const { join, type, saved, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		expect(join.hasJoined).toBe(false);
		fileHolds('one\ntwo\nTHREE');
		expect(join.hasJoined).toBe(true);
		saved();
		expect(join.hasJoined).toBe(false);
		type('new');
		fileHolds('new');
		expect(join.hasJoined).toBe(true);
	});
});

describe('FileJoin without the common text', () => {
	it('says so only for a file that has changed since the opening, or when the user was asked', () => {
		const { fileHolds, join } = openedDocument('one\ntwo\nthree\nuser');
		expect(fileHolds(BASE)).toBe('same');
		expect(fileHolds(BASE, { isOffered: true })).toBe('unknown');
		expect(fileHolds('zero\none\ntwo\nthree')).toBe('unknown');
		expect(join.isCommonKnown).toBe(false);
	});

	it('keeps the lines of both, and knows the common text from then on', () => {
		const { now, fileHolds } = openedDocument('one\ntwo\nthree\nuser');
		expect(fileHolds('zero\none\ntwo\nthree', { merges: true })).toBe('join');
		expect(now.text).toBe('zero\none\ntwo\nthree\nuser');
		expect(fileHolds('zero\none\ntwo\nTHREE')).toBe('join');
		expect(now.text).toBe('zero\none\ntwo\nTHREE\nuser');
	});

	it('knows it when the file has the text of the document', () => {
		const { join, fileHolds } = openedDocument('new');
		expect(fileHolds('new')).toBe('same');
		expect(join.isCommonKnown).toBe(true);
	});

	it('keeps a changed line twice, and loses no line of long texts that have little in common', () => {
		expect(joinWithFile(undefined, '- [x] A', '- [ ] A\n- [ ] B')).toBe('- [ ] A\n- [ ] B\n- [x] A');
		const lines = (name: string) => Array.from({ length: 1500 }, (_, i) => `${name} ${i}`);
		const [user, inFile] = [['same', ...lines('user')], ['same', ...lines('file')]];
		const joined = new Set(joinWithFile(undefined, user.join('\n'), inFile.join('\n')).split('\n'));
		expect([...user, ...inFile].filter((line) => !joined.has(line))).toEqual([]);
	});
});

describe('the done box of the joined text', () => {
	it.each([
		['the user ticked it, and new text came', box(' '), box('x'), box(' '), box(' ')],
		['only the file has a tick', box(' '), box(' '), box('x'), box('x')],
		['the common text is not known', undefined, box('x'), box(' '), box(' ')],
		['the line itself has changed on both sides', box(' '), `${box('x')} user`, `${box(' ')} file`, `${box(' ')} file`],
	])('%s', (_name, common, user, inFile, expected) => {
		const base = common && `one\n\n${common}`;
		const joined = joinWithFile(base, `one\nuser\n${user}`, `new\none\n\n${inFile}`);
		expect(joined.split('\n').filter((line) => line.includes(SEND_SIGN))).toEqual([expected]);
		expect(joined).toContain('user\n');
	});

	it('is there once when both have added one', () => {
		const joined = joinWithFile('one\ntwo', `one\nuser\n${box('x')}`, `one\nfile\n${box(' ')}`);
		expect(joined.split('\n').filter((line) => line.includes(SEND_SIGN))).toEqual([box(' ')]);
		expect(joined).toMatch(/file[^]*user|user[^]*file/);
	});

	it('stays empty when the user has taken a saved tick away', () => {
		const joined = joinWithFile(`one\n${box('x')}`, `onex\n${box(' ')}`, `one\nnew\n${box('x')}`);
		expect(joined).toBe(`onex\nnew\n${box(' ')}`);
	});

	it('keeps the tick of the user when the file has nothing new', () => {
		const base = `one\ntwo\n${box(' ')}`;
		const user = `one\n${box('x')}`;
		expect(joinWithFile(base, user, `one\n${box(' ')}`)).toBe(user);
	});
});

describe('the first line that says whose turn it is', () => {
	const READ = '> ✅ **ANSWERS READ.** Claude works on them.';
	const FINISHED = '> ✅ **FINISHED.**';
	const file = (line: string, answer: string, letter?: string) =>
		`${line}\n\n${answer}\n${letter === undefined ? '' : box(letter)}`;

	it.each([
		['the answers are read while the user pauses', file(WAITING_FOR_YOU, 'a', 'x'), file(WAITING_FOR_YOU, 'ab', ' '), file(READ, 'a', 'x'), file(PAUSED, 'ab', ' ')],
		['a new round comes during a pause', file(READ, 'a', 'x'), file(PAUSED, 'ab', ' '), file(WAITING_FOR_YOU, 'new', ' '), file(WAITING_FOR_YOU, 'new\nab', ' ')],
		['the work is finished during a pause', file(READ, 'a', 'x'), file(PAUSED, 'a', ' '), file(FINISHED, 'a'), file(FINISHED, 'a')],
	])('comes from the file, or is the pause: %s', (_what, common, user, inFile, joined) => {
		expect(joinWithFile(common, user, inFile)).toBe(joined);
	});
});

describe('text that VS Code has saved over', () => {
	it('can be the text of the opening, when another program writes it back after a save', () => {
		const { join, type, saved } = openedDocument();
		expect(join.isFromOutside(BASE)).toBe(false);
		type('onex\ntwo\nthree');
		join.saveStarts();
		saved();
		expect(join.isFromOutside(BASE)).toBe(true);
	});

	it('comes back next to what was typed since, with an empty done box', () => {
		const { now, join, type, saved } = openedDocument(BASE);
		type(`onex\ntwo\nthree\n${box('x')}`);
		join.saveStarts();
		const lost = join.remember(`one\ntwo\nTHREE\n${box('x')}`, 1);
		saved();
		type(`onexy\ntwo\nthree\n${box('x')}`);
		now.text = join.withLost(lost);
		expect(now.text).toBe(`onexy\ntwo\nTHREE\n${box(' ')}`);
	});

	it('is compared with what both texts have, when the document got new text too late for the save', () => {
		const { join, type, fileHolds } = openedDocument();
		type('onex\ntwo\nthree');
		join.saveStarts();
		fileHolds('one\ntwo\nTHREE');
		// Nobody knows whether this program has started from "three" or from "THREE".
		expect(join.remember('one\nTWO\nTHREE', 1).common).toBe('two');
	});
});

it('joins two texts that differ too much to be compared: the equal lines at both ends stay once', () => {
	const lines = (letter: string) => Array.from({ length: 1500 }, (_, i) => `${letter}${i}`).join('\n');
	const joined = joinWithFile(undefined, `first\n${lines('user')}\nlast\n`, `first\n${lines('file')}\nlast\n`);
	expect(joined).toBe(`first\n${lines('file')}\n${lines('user')}\nlast\n`);
});
