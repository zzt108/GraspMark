/** The parts of the bridge that the rules in Bridge.feature do not show: the settings, the memory, Git and wrong calls. */
import fs, { chmodSync, closeSync, mkdirSync, openSync, promises, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitStep } from '../../src/bridge/command.ts';
import { type Dialogue, finished, handedOver, answersRead, nextNumber } from '../../src/bridge/dialogue.ts';
import { projectMemory, readMemory } from '../../src/bridge/memory.ts';
import { Refusal } from '../../src/bridge/outside.ts';
import { writeStateLine } from '../../src/bridge/questionFile.ts';
import { folderSetting, settings } from '../../src/bridge/settings.ts';
import { runWait } from '../../src/bridge/wait.ts';
import { withDoneBoxEmptied, withoutDoneBoxLine } from '../../src/doneBox.ts';
import { PAUSED, WAITING_FOR_YOU, withStateLine } from '../../src/stateLine.ts';
import { BridgeOnDisk, HOUR_MS, READ, roundText, WAITING } from './bridgeOnDisk.ts';
import { runIn, writeBridge } from './bridgeProgram.ts';
import { Waiting } from './waiting.ts';

let disk: BridgeOnDisk;
beforeEach(() => {
	disk = new BridgeOnDisk();
});
afterEach(() => {
	vi.restoreAllMocks();
	syncBuiltinESMExports();
	disk.close();
});

/** The first round of a work, handed over in file 1. */
async function handOver(): Promise<string> {
	const placed = await disk.place({ work: 'Icons' });
	if (placed.is !== 'free') throw new Error(placed.is);
	expect(await disk.handOver(placed.file, roundText(`${placed.heading}the colours`))).toEqual([]);
	return placed.file;
}

/** Another program saves the file right after the bridge has read it for the first time. */
function saveAfterReading(file: string, save: () => void): void {
	const read = promises.readFile;
	let isSaved = false;
	vi.spyOn(promises, 'readFile').mockImplementation((async (path: string, ...options: []) => {
		const bytes = await read(path, ...options);
		if (path === file && !isSaved) {
			isSaved = true;
			save();
		}
		return bytes;
	}) as typeof read);
}

describe('the settings', () => {
	/** `value` as it is written in the file; nothing for a file without this setting. */
	function set(file: string, name: string, value: string | undefined): void {
		mkdirSync(dirname(file), { recursive: true });
		const line = value === undefined ? '' : `\t"graspmark.questions.${name}": ${value},\r\n`;
		writeFileSync(file, `{\r\n\t// "graspmark.questions.${name}": "none",\r\n${line}\t"editor.tabSize": 4\r\n}\r\n`);
	}
	function setBoth(name: string, user?: string, project?: string): void {
		set(join(disk.outside.environment.APPDATA!, 'Code', 'User', 'settings.json'), name, user);
		set(disk.path('.vscode/settings.json'), name, project);
	}

	// The same rows as for the scripts, see QuestionFile.SettingsRead.
	it.each([
		['askInFile', '"always"', undefined, 'always'],
		['askInFile', undefined, '"onlyWhenAsked"', 'onlyWhenAsked'],
		['askInFile', '"always"', '"never"', 'whenUseful'],
		['askInFile', '"always"', 'true', 'whenUseful'],
		['diagrams', '"none"', '"images"', 'images'],
		['diagrams', '"none"', '"pictures"', 'plantuml'],
	] as const)('%s: the user says %s, the project %s, so %s holds', async (name, user, project, holds) => {
		setBoth(name, user, project);
		expect((await settings(disk.project, disk.outside))[name]).toBe(holds);
	});

	it('are the defaults without a settings file', async () => {
		expect(await settings(disk.project, disk.outside)).toEqual({ askInFile: 'whenUseful', diagrams: 'plantuml' });
	});

	it('are refused for a folder that does not exist', async () => {
		await expect(settings(disk.path('nowhere'), disk.outside)).rejects.toBeInstanceOf(Refusal);
	});

	it.each([
		['"docs"', undefined, 'docs'],
		['"docs"', String.raw`"my docs\\kérdések"`, 'my docs/kérdések'],
		['"docs"', '""', undefined],
		['"docs"', '5', undefined],
		['"docs"', '"C:/Users"', undefined],
		['"docs"', String.raw`"a\u0024b"`, undefined],
	])('folder: the user says %s, the project %s, so %s holds', async (user, project, holds) => {
		setBoth('folder', user, project);
		expect(await folderSetting(disk.project, disk.outside)).toBe(holds);
	});
});

describe('the memory of a dialogue', () => {
	const memoryPath = (name: string) => join(disk.outside.environment.GRASPMARK_HOME!, 'rounds', name);
	const place = (work: string) => disk.place({ work });

	it('has a harmless name, a number for its form, and no text of the user', async () => {
		const placed = await place('Guided tests');
		if (placed.is !== 'free') throw new Error(placed.is);
		await disk.handOver(placed.file, `${placed.heading}the colours\n\nA secret question.\n\n${roundText('')}`);
		expect(disk.memories()).toEqual([expect.stringMatching(/^[a-z0-9-]+$/)]);
		const text = readFileSync(memoryPath(disk.memories()[0]!), 'utf8');
		expect(JSON.parse(text)).toMatchObject({ form: 1, file: placed.file, work: 'Guided tests', state: 'waiting' });
		expect(text).not.toContain('secret');
	});

	it('is written although another program has it open for a moment', async () => {
		await place('Guided tests');
		const memory = await disk.memoryOf(disk.path(1));
		const open = openSync(memory.path, 'r');
		const saved = projectMemory(disk.project, disk.outside).save({ ...memory, dialogue: { ...memory.dialogue, pr: 25 } });
		setTimeout(() => closeSync(open), 300);
		await saved;
		expect((await readMemory(memory.path))?.pr).toBe(25);
		expect(disk.memories()).toHaveLength(1);
	});

	it('is read again when it is half written', async () => {
		await place('Guided tests');
		const path = memoryPath(disk.memories()[0]!);
		const text = readFileSync(path, 'utf8');
		writeFileSync(path, text.slice(0, 40));
		const read = readMemory(path);
		setTimeout(() => writeFileSync(path, text), 80);
		expect((await read)?.work).toBe('Guided tests');
	});

	it('counts as unknown when it stays damaged, so the file with the questions is not given away', async () => {
		const placed = await place('Guided tests');
		if (placed.is !== 'free') throw new Error(placed.is);
		await disk.handOver(placed.file, roundText(`${placed.heading}the colours`));
		writeFileSync(memoryPath(disk.memories()[0]!), '');
		expect(await place('Icons')).toMatchObject({ is: 'free', file: disk.path(2), lower: [{ by: 'unknown' }] });
	});

	it('of a newer bridge is refused', async () => {
		await place('Guided tests');
		const path = memoryPath(disk.memories()[0]!);
		writeFileSync(path, readFileSync(path, 'utf8').replace('"form": 1', '"form": 2'));
		await expect(place('Guided tests')).rejects.toThrow('Start a new Claude session');
	});
});

describe('the place', () => {
	it.each([
		['two\nlines', '{work}, round {n}', '"work"'],
		[' ', '{work}, round {n}', '"work"'],
		['Icons', 'round {n}', '"headingPattern"'],
		['Icons', '{work}', '"headingPattern"'],
	])('is refused for the work %j with the pattern %j', async (work, headingPattern, named) => {
		await expect(disk.place({ work, headingPattern })).rejects.toThrow(named);
		expect(disk.memories()).toEqual([]);
	});

	it('is refused when a .gitignore of the project lets Git see the file', async () => {
		disk.startGit();
		disk.write('.gitignore', '!*-dialogue*\n');
		await expect(disk.place({ work: 'Icons' })).rejects.toThrow('Git does not ignore');
		expect(disk.memories()).toEqual([]);
	});

	it('is refused when Git cannot read the repository', async () => {
		disk.write('.git', 'gitdir: nowhere');
		await expect(disk.place({ work: 'Icons' })).rejects.toThrow('Git does not answer');
	});

	it('gives another file when the user has written into the old closing page before Claude has', async () => {
		const first = await disk.place({ work: 'Icons' });
		if (first.is !== 'free') throw new Error(first.is);
		await disk.handOver(first.file, roundText(`${first.heading}the colours`));
		await disk.finish(first.file);
		expect(await disk.place({ work: 'Sounds' })).toMatchObject({ file: disk.path(1) });
		disk.write(1, `${disk.text(1)}\nThe icon is still wrong.\n`);
		expect(await disk.place({ work: 'Sounds' })).toMatchObject({ file: disk.path(2), lower: [{ by: 'remark' }] });
	});

	it('knows a round that Claude has written and not handed over', async () => {
		const placed = await disk.place({ work: 'Icons' });
		if (placed.is !== 'free') throw new Error(placed.is);
		disk.write(1, roundText(`${placed.heading}the colours`));
		disk.pass(2 * HOUR_MS);
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'waiting', round: 1, next: 'hand_over' });
		disk.send(placed.file);
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'answered', round: 1, next: 'take' });
	});

	it('gives the same number again when the user has deleted a round without an answer', async () => {
		const placed = await disk.place({ work: 'Icons' });
		if (placed.is !== 'free') throw new Error(placed.is);
		await disk.handOver(placed.file, roundText(`${placed.heading}the colours`));
		disk.remove(1);
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'free', file: disk.path(1), round: 1 });
	});
});

describe('the place of a round that the user has changed', () => {
	const changeTopic = () => disk.write(1, disk.text(1).replace('the colours', 'the colours, not yet'));

	it('is paused when the user has emptied the done box and changed the topic', async () => {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		disk.pauseAnswer(file);
		changeTopic();
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'paused', round: 1, next: 'wait' });
	});

	it.each([
		['emptied the done box', (text: string) => withDoneBoxEmptied(text)],
		['deleted its line', (text: string) => withoutDoneBoxLine(text)],
	])('is not free for other work while the first line says "PAUSED", because the user has %s', async (_what, pause) => {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		const sent = disk.text(1);
		const paused = withStateLine(pause(sent), PAUSED);
		disk.write(1, paused);
		disk.pass(48 * HOUR_MS);
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'paused', round: 1, next: 'wait' });
		expect(await disk.place({ work: 'Sounds', isNew: true })).toMatchObject({ is: 'free', file: disk.path(2) });
		expect(await disk.take(file)).toMatchObject({ is: 'paused' });
		expect(disk.text(1)).toBe(paused);
		// Graspmark did not know Claude's line any more.
		disk.write(1, withStateLine(sent, WAITING_FOR_YOU));
		expect(await disk.take(file)).toMatchObject({ is: 'taken' });
		expect(disk.text(1)).toBe(sent);
	});

	it('still waits for the user when only the topic of a round without an answer has changed', async () => {
		await handOver();
		changeTopic();
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'waiting', round: 1, next: 'wait' });
	});
});

describe('a question file that is missing for a moment', () => {
	/** Notes how long the bridge pauses. In the first pause the file comes back. */
	function hideWhilePausing(file: string): number[] {
		const pauses: number[] = [];
		renameSync(file, `${file}.new`);
		disk.outside.pause = async (milliseconds) => {
			if (pauses.push(milliseconds) === 1) renameSync(`${file}.new`, file);
		};
		return pauses;
	}

	it('does not count as deleted for `place`', async () => {
		const file = await handOver();
		disk.send(file);
		const pauses = hideWhilePausing(file);
		expect(await disk.place({ work: 'Sounds', isNew: true })).toMatchObject({ is: 'free', file: disk.path(2) });
		expect(pauses).toEqual([1000]);
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'answered', round: 1 });
	});

	it.each(['take', 'finish'] as const)('does not count as deleted for `%s`', async (tool) => {
		const file = await handOver();
		if (tool === 'take') disk.send(file);
		const pauses = hideWhilePausing(file);
		expect((await disk[tool](file)).is).toBe(tool === 'take' ? 'taken' : 'finished');
		expect(pauses).toEqual([1000]);
	});

	it('costs no time when no dialogue runs in the file', async () => {
		await disk.finish(await handOver());
		disk.remove(1);
		const pauses: number[] = [];
		disk.outside.pause = async (milliseconds) => void pauses.push(milliseconds);
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'free', file: disk.path(1), round: 2 });
		expect(pauses).toEqual([]);
	});
});

describe('hand_over', () => {
	/** Claude has the next round, and the answers of the first one were read. */
	async function nextRound(): Promise<string> {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		await disk.place({ work: 'Icons' });
		return file;
	}
	const memoryNow = async (file: string) => readFileSync((await disk.memoryOf(file)).path, 'utf8');

	it('loses no answer that is saved between its reading and its writing', async () => {
		await disk.place({ work: 'Icons' });
		const file = disk.path(1);
		disk.write(1, roundText('# Icons, round 1: the colours'));
		const memory = await memoryNow(file);
		let saved = '';
		saveAfterReading(file, () => {
			disk.send(file);
			saved = disk.text(1);
		});
		const refused = await disk.handOverAsItIs(file);
		expect(refused).toEqual({ is: 'refused', file, reasons: [expect.stringContaining('Call "take"')] });
		expect(disk.text(1)).toBe(saved);
		expect(await memoryNow(file)).toBe(memory);
		expect(disk.falseWindows.pages).toEqual([]);
		expect((await disk.read(file)).text).toBe(saved);
	});

	it('hands over what the user has saved at this moment and not sent', async () => {
		const file = await handOver();
		saveAfterReading(file, () => disk.write(1, disk.text(1).replace('- [ ] yes', '- [x] yes')));
		expect(await disk.handOverAsItIs(file)).toMatchObject({ is: 'opened' });
		expect(disk.text(1)).toBe(WAITING + roundText('# Icons, round 1: the colours').replace('- [ ] yes', '- [x] yes'));
	});

	it('is refused for a file that is unknown, not written or finished', async () => {
		await expect(disk.handOverAsItIs(disk.path(2))).rejects.toThrow('does not know this file');
		await disk.place({ work: 'Icons' });
		await expect(disk.handOverAsItIs(disk.path(1))).rejects.toThrow('does not exist');
		const file = await handOver();
		await disk.finish(file);
		await expect(disk.handOverAsItIs(file)).rejects.toThrow('is finished');
	});

	it.each([
		['nothing has changed', () => undefined, 'were already read'],
		['the user has paused', (file: string) => disk.pauseAnswer(file), 'were already read'],
		['the user has sent a correction', (file: string) => disk.send(file, 'no'), 'Call "take"'],
	])('is refused while the file holds the round before, and %s', async (_what, change, reason) => {
		const file = await nextRound();
		change(file);
		const text = disk.text(1);
		expect(await disk.handOverAsItIs(file)).toEqual({ is: 'refused', file, reasons: [expect.stringContaining(reason)] });
		expect(disk.text(1)).toBe(text);
	});

	it('names "take" for a correction that the user has sent before Claude has asked for the next round', async () => {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		disk.send(file, 'no');
		expect(await disk.handOverAsItIs(file)).toMatchObject({ is: 'refused', reasons: [expect.stringContaining('Call "take"')] });
	});

	it('names "place" when Claude has written the next round without asking for it', async () => {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		expect(await disk.handOver(file, roundText('# Icons, round 2: the sizes'))).toEqual([expect.stringContaining('Call "place"')]);
	});

	it('names the other reasons before the diagrams, and at most 10 of these', async () => {
		await disk.place({ work: 'Icons' });
		disk.check = async () => ({
			faults: Array.from({ length: 13 }, (_fault, index) => ({ line: index + 1, text: 'wrong\n code' })),
			notChecked: [],
		});
		const reasons = await disk.handOver(disk.path(1), '# Something\n');
		expect(reasons).toEqual([
			expect.stringContaining('"# Icons, round 1: "'),
			expect.stringContaining('no done box'),
			...Array.from({ length: 10 }, (_line, index) => `Line ${index + 1}: wrong code`),
			'and 3 more',
		]);
	});

	it('does not check the diagrams when the user has answered, so this reason stays alone', async () => {
		const file = await handOver();
		const check = vi.fn(disk.check);
		disk.check = check;
		disk.send(file);
		expect(await disk.handOverAsItIs(file)).toMatchObject({ reasons: [expect.stringContaining('"take"')] });
		await disk.read(file);
		expect(await disk.handOverAsItIs(file)).toMatchObject({ reasons: [expect.stringContaining('"place"')] });
		expect(check).not.toHaveBeenCalled();
	});

	it('names the same reason for several diagrams only once', async () => {
		const file = await handOver();
		disk.check = async () => ({ faults: [], notChecked: [{ line: 3, reason: 'A.' }, { line: 7, reason: 'B.' }, { line: 9, reason: 'A.' }] });
		expect(await disk.handOverAsItIs(file)).toMatchObject({
			is: 'opened',
			notChecked: ['The diagrams in lines 3, 9 were not checked: A.', 'The diagram in line 7 was not checked: B.'],
		});
	});

	it('names the command, whatever the windows do', async () => {
		const file = await handOver();
		const { path } = await disk.memoryOf(file);
		const { command } = waitStep(path, disk.outside) as { command: string };
		for (const opening of [
			{ is: 'opened' },
			{ is: 'no window' },
			{ is: 'failed' },
			{ is: 'other protocol', update: 'bridge' },
		] as const) {
			disk.falseWindows.open = async () => opening;
			expect(await disk.handOverAsItIs(file)).toEqual({ file, round: 1, ...opening, next: 'wait', command });
		}
		disk.outside.program = 'C:/$HOME/bridge.js';
		expect(await disk.handOverAsItIs(file)).toMatchObject({ is: 'other protocol', next: 'chat' });
	});

	it('opens no page when its memory cannot be written, and can be repeated', async () => {
		await disk.place({ work: 'Icons' });
		disk.write(1, roundText('# Icons, round 1: the colours'));
		const spy = vi.spyOn(promises, 'rename').mockRejectedValue(Object.assign(new Error(), { code: 'EIO' }));
		await expect(disk.handOverAsItIs(disk.path(1))).rejects.toMatchObject({ code: 'EIO' });
		spy.mockRestore();
		expect(disk.falseWindows.pages).toEqual([]);
		expect(await disk.handOverAsItIs(disk.path(1))).toMatchObject({ is: 'opened', round: 1 });
	});

	it('ends the state in which Claude waits in another place', async () => {
		const file = await handOver();
		disk.write(1, disk.text(1).replace('WAITING FOR YOU.', 'WAITING FOR YOU ELSEWHERE: the terminal.'));
		await disk.handOverAsItIs(file);
		expect(disk.text(1)).toBe(WAITING + roundText('# Icons, round 1: the colours'));
	});
});

describe('take', () => {
	it('keeps what is saved between its reading and its writing', async () => {
		const file = await handOver();
		disk.send(file);
		let saved = '';
		saveAfterReading(file, () => {
			disk.send(file, 'no');
			saved = disk.text(1);
		});
		const taken = await disk.read(file);
		expect(taken.text).toBe(saved);
		expect(saved).toContain('- [x] no');
		expect(disk.text(1)).toBe(saved.replace(WAITING, READ));
		// The correction is a part of what Claude has read.
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'free', round: 2 });
	});

	it('gives no text when the user pauses between its reading and its writing', async () => {
		const file = await handOver();
		disk.send(file);
		saveAfterReading(file, () => disk.pauseAnswer(file));
		const taken = await disk.take(file);
		expect(taken).toEqual({ is: 'paused', file, next: 'wait', command: expect.stringMatching(/ --after-pause$/) });
		expect(disk.text(1)).toContain(WAITING);
	});

	it.each([
		['comes back', true, 'taken'],
		['stays empty', false, 'paused'],
	])('looks again at a file that is empty and %s', async (_what, comesBack, is) => {
		const file = await handOver();
		disk.send(file);
		const sent = disk.text(1);
		writeFileSync(file, '');
		const pauses: number[] = [];
		disk.outside.pause = async (milliseconds) => {
			pauses.push(milliseconds);
			if (comesBack) writeFileSync(file, sent);
		};
		expect(await disk.take(file)).toMatchObject({ is });
		expect(pauses).toEqual([1000]);
	});

	it('changes nothing when the file holds another round', async () => {
		const file = await handOver();
		const text = WAITING + roundText('# Icons, round 9: a').replace('- [ ] **Paused**', '- [x] **Paused**');
		writeFileSync(file, text);
		expect(await disk.take(file)).toEqual({ is: 'replaced', file, next: 'place' });
		expect(disk.text(1)).toBe(text);
	});

	it('knows the file also by another form of its path', async () => {
		const file = await handOver();
		disk.send(file);
		expect(await disk.take(file.replaceAll('\\', '/').toUpperCase())).toMatchObject({ is: 'taken', file });
	});

	it('is refused for a file that is unknown, deleted or finished', async () => {
		await expect(disk.take(disk.path(2))).rejects.toThrow('does not know this file');
		const file = await handOver();
		const text = disk.text(1);
		disk.remove(1);
		const deleted = disk.take(file);
		await expect(deleted).rejects.toBeInstanceOf(Refusal);
		await expect(deleted).rejects.toThrow('does not exist');
		disk.write(1, text);
		await disk.finish(file);
		await expect(disk.take(file)).rejects.toThrow('is finished');
	});

	it('does not count the answers as read when the file cannot be written', async () => {
		const file = await handOver();
		disk.send(file);
		chmodSync(file, 0o444);
		const error = await disk.take(file).catch((reason: unknown) => reason);
		chmodSync(file, 0o666);
		expect(error).toMatchObject({ code: 'EPERM' });
		expect(error).not.toBeInstanceOf(Refusal);
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'answered', next: 'take' });
	});
});

describe('elsewhere', () => {
	const lineOf = (words: string) => `> ⏳ **WAITING FOR YOU ELSEWHERE: ${words}`;
	const TRIAL = lineOf('the terminal.** One task: start the trial.');

	/** Claude has read the answers of the first round. It gives the path of the file. */
	async function answersRead(): Promise<string> {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		return file;
	}

	it('loses no correction that is saved between its reading and its writing', async () => {
		const file = await answersRead();
		let saved = '';
		saveAfterReading(file, () => {
			disk.send(file, 'no');
			saved = disk.text(1);
		});
		expect(await disk.elsewhere(file)).toEqual({ is: 'answered', file, next: 'take' });
		expect(disk.text(1)).toBe(saved);
		expect(disk.falseWindows.signals).toEqual([]);
		expect((await disk.read(file)).text).toBe(saved);
	});

	it('notices a pause between its reading and its writing', async () => {
		const file = await answersRead();
		saveAfterReading(file, () => disk.pauseAnswer(file));
		const command = expect.stringMatching(/ --after-pause$/);
		expect(await disk.elsewhere(file)).toEqual({ is: 'paused', file, next: 'wait', command });
		expect(disk.text(1).startsWith(READ)).toBe(true);
	});

	it('writes when only the first line was changed meanwhile, also when it is gone', async () => {
		const file = await answersRead();
		const rest = disk.text(1).slice(READ.length);
		saveAfterReading(file, () => disk.write(1, rest));
		expect(await disk.elsewhere(file)).toEqual({ is: 'written', file, signal: 'asked' });
		expect(disk.text(1)).toBe(`${TRIAL}\n\n${rest}`);
		expect(disk.falseWindows.signals).toEqual([file]);
	});

	it.each([
		['the terminal.', 'start the trial.', 'the terminal.** One task: start the trial.'],
		[' the terminal ', ' Start the trial!.. ', 'the terminal.** One task: Start the trial.'],
		['the terminal `pwsh`', 'run `npm test **`, see [notes](a.md)', 'the terminal `pwsh`.** One task: run `npm test **`, see [notes](a.md).'],
		['a*', '*b', 'a\\*.** One task: *b.'],
		['a `', '` b', 'a \\`.** One task: ` b.'],
		['a <b c="', '">', 'a \\<b c=".** One task: ">.'],
		['a [b', '](c.md)', 'a \\[b.** One task: ](c.md).'],
		['C:\\Git\\', 'start', 'C:\\Git\\\\.** One task: start.'],
		['> ✅', '- [x] done', '> ✅.** One task: - [x] done.'],
		['# a', '```', '# a.** One task: ```.'],
		['the chat -->', '$& $1', 'the chat -->.** One task: $& $1.'],
	])('writes one line that every part of the bridge knows, for %j and %j', async (where, task, words) => {
		const file = await answersRead();
		const rest = disk.text(1).slice(READ.length);
		expect(await disk.elsewhere(file, { where, task })).toMatchObject({ is: 'written' });
		expect(disk.text(1)).toBe(`${lineOf(words)}\n\n${rest}`);
		// The text counts as read all the same, with its own done box and its own heading.
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'free', round: 2 });
		await disk.read(file);
		expect(disk.text(1)).toBe(READ + rest);
	});

	it.each([
		['a\u2028# b', 'c', 'where'],
		['a', 'b\r', 'task'],
		['a', 'b\0', 'task'],
		['...', 'b', 'where'],
		['a <!-- graspmark:send -->', 'b', 'where'],
		['a', 'b <!-- c', 'task'],
	])('is refused for %j and %j', async (where, task, named) => {
		const file = await answersRead();
		const before = disk.text(1);
		const refused = disk.elsewhere(file, { where, task });
		await expect(refused).rejects.toBeInstanceOf(Refusal);
		await expect(refused).rejects.toThrow(`"${named}"`);
		expect(disk.text(1)).toBe(before);
		expect(disk.falseWindows.signals).toEqual([]);
	});

	it('is refused for a file that is unknown, not handed over, deleted or finished', async () => {
		await expect(disk.elsewhere(disk.path(2))).rejects.toThrow('does not know this file');
		await disk.place({ work: 'Icons' });
		disk.write(1, roundText('# Icons, round 1: the colours'));
		const file = disk.path(1);
		await expect(disk.elsewhere(file)).rejects.toThrow('only after "take"');
		await disk.handOverAsItIs(file);
		const text = disk.text(1);
		disk.remove(1);
		await expect(disk.elsewhere(file)).rejects.toThrow('does not exist');
		disk.write(1, text);
		await disk.finish(file);
		await expect(disk.elsewhere(file)).rejects.toThrow('is finished');
	});

	it('works while Claude has the next round and has not written it, and not after that', async () => {
		const file = await answersRead();
		await disk.place({ work: 'Icons' });
		expect(await disk.elsewhere(file)).toMatchObject({ is: 'written' });
		const next = roundText('# Icons, round 2: the sizes');
		disk.write(1, next);
		await expect(disk.elsewhere(file)).rejects.toThrow('"hand_over"');
		expect(disk.text(1)).toBe(next);
	});

	it('asks for no signal when the file cannot be written', async () => {
		const file = await answersRead();
		chmodSync(file, 0o444);
		const error = await disk.elsewhere(file).catch((reason: unknown) => reason);
		chmodSync(file, 0o666);
		expect(error).toMatchObject({ code: 'EPERM' });
		expect(disk.falseWindows.signals).toEqual([]);
	});

	it('keeps what the memory knows of the text', async () => {
		const file = await answersRead();
		const before = (await disk.memoryOf(file)).dialogue;
		await disk.elsewhere(file);
		const { dialogue } = await disk.memoryOf(file);
		expect(dialogue).toEqual({ ...before, asked: dialogue.asked, changed: dialogue.changed });
	});
});

describe('finish', () => {
	const stateNow = async () => (await disk.memoryOf(disk.path(1))).dialogue.state;
	const page = (heading: string) => `> ✅ **FINISHED.**\n\n${heading}\n\nMerged.\n`;

	it('is refused for a file that is unknown, deleted or finished', async () => {
		await expect(disk.finish(disk.path(2))).rejects.toThrow('does not know this file');
		const file = await handOver();
		const text = disk.text(1);
		disk.remove(1);
		await expect(disk.finish(file)).rejects.toThrow('does not exist');
		disk.write(1, text);
		await disk.finish(file);
		await expect(disk.finish(file)).rejects.toThrow('is finished already');
	});

	it('is refused for an outcome with a done box', async () => {
		const file = await handOver();
		const before = disk.text(1);
		await expect(disk.finish(file, { outcome: roundText('Merge it?') })).rejects.toThrow('done box');
		expect(disk.text(1)).toBe(before);
	});

	it.each([
		['has only got the file', () => disk.write(1, 'an old text')],
		['has written the round', () => disk.write(1, roundText('# Icons, round 1: the colours'))],
	])('is refused when Claude %s and has handed nothing over', async (_what, write) => {
		await disk.place({ work: 'Icons' });
		write();
		const before = disk.text(1);
		await expect(disk.finish(disk.path(1))).rejects.toThrow('"hand_over"');
		expect(disk.text(1)).toBe(before);
	});

	it('is refused when Claude has written the next round and not handed it over', async () => {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		await disk.place({ work: 'Icons' });
		disk.write(1, roundText('# Icons, round 2: the sizes'));
		await expect(disk.finish(file)).rejects.toThrow('"hand_over"');
		disk.send(file);
		expect(await disk.finish(file)).toEqual({ is: 'answered', file, next: 'take' });
	});

	it('works when Claude has asked for the next round and does not need it', async () => {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		await disk.place({ work: 'Icons', pr: 25 });
		expect(await disk.finish(file)).toEqual({ is: 'finished', file, sound: 'asked' });
		expect(disk.text(1)).toBe(page('# PR 25'));
	});

	it('works with another state line', async () => {
		const file = await handOver();
		disk.write(1, disk.text(1).replace('WAITING FOR YOU.', 'WAITING FOR YOU ELSEWHERE: the terminal.'));
		expect(await disk.finish(file)).toMatchObject({ is: 'finished' });
	});

	it('goes on when the user takes the text back that was not saved', async () => {
		const file = await handOver();
		const end = disk.outside.now() + 2000;
		disk.falseWindows.unsaved = () => disk.outside.now() < end;
		expect(await disk.finish(file)).toMatchObject({ is: 'finished' });
		expect(disk.text(1)).toBe(page('# Icons'));
	});

	it.each([
		['the file', 'EPERM', () => {
			chmodSync(disk.path(1), 0o444);
			return () => chmodSync(disk.path(1), 0o666);
		}],
		['the memory', 'EIO', () => {
			const spy = vi.spyOn(promises, 'rename').mockRejectedValue(Object.assign(new Error(), { code: 'EIO' }));
			return () => spy.mockRestore();
		}],
	])('frees the file only when %s can be written, and can be repeated', async (_what, code, refuseWriting) => {
		const file = await handOver();
		const allowWriting = refuseWriting();
		const error = await disk.finish(file).catch((reason: unknown) => reason);
		allowWriting();
		expect(error).toMatchObject({ code });
		expect(disk.falseWindows.sounds).toEqual([]);
		expect(await stateNow()).toBe('waiting');
		expect(await disk.finish(file)).toMatchObject({ is: 'finished' });
		expect(disk.text(1)).toBe(page('# Icons'));
		expect(await stateNow()).toBe('finished');
	});

	it('shows no program an empty file or the old done box while it writes', async () => {
		const file = await handOver();
		disk.send(file);
		await disk.read(file);
		const cut = fs.ftruncateSync;
		let between = '';
		vi.spyOn(fs, 'ftruncateSync').mockImplementation((open, length) => {
			between = disk.text(1);
			cut(open, length);
		});
		syncBuiltinESMExports();
		await disk.finish(file);
		expect(between.trimEnd()).toBe(page('# Icons').trimEnd());
		expect(between.length).toBeGreaterThan(disk.text(1).length);
		expect(disk.text(1)).toBe(page('# Icons'));
	});
});

describe('the writing of the state line', () => {
	it.each([
		['a longer line', '> ⏳ a state line that is much longer than the new one\r\nb \xff\r\n', '> ✅ c\r\nb \xff\r\n'],
		['a line that ends with \\r', '> ⏳ a\rb \xff', '> ✅ c\rb \xff'],
		['no state line', '# a\nb \xff', '> ✅ c\n\n# a\nb \xff'],
	])('keeps bytes that are no text, with %s', (_what, before, after) => {
		// The letter stands for a byte that no text in UTF-8 has.
		const bytes = (text: string) => Buffer.concat(text.split(/(\xff)/).map((part) => Buffer.from(part, part === '\xff' ? 'latin1' : 'utf8')));
		disk.write(1, '');
		writeFileSync(disk.path(1), bytes(before));
		expect(writeStateLine(disk.path(1), bytes(before), '> ✅ c')).toEqual(bytes(after));
		expect(readFileSync(disk.path(1))).toEqual(bytes(after));
	});

	it('is left out when the file is another one, or gone', () => {
		disk.write(1, '# b');
		expect(writeStateLine(disk.path(1), Buffer.from('# a'), '> ✅ c')).toBeUndefined();
		expect(disk.text(1)).toBe('# b');
		expect(writeStateLine(disk.path(2), Buffer.from('# a'), '> ✅ c')).toBeUndefined();
	});
});

describe('the command for the waiting', () => {
	const slashes = (path: string) => path.replaceAll('\\', '/');

	it('is in the answer of `place`, with whole paths, and does not tell a known pause again', async () => {
		const file = await handOver();
		const { path } = await disk.memoryOf(file);
		const command = `node "${slashes(disk.outside.program)}" wait "${slashes(path)}"`;
		expect(await disk.place({ work: 'Icons' })).toEqual({ is: 'waiting', file, round: 1, next: 'wait', command });
		disk.send(file);
		expect(await disk.read(file)).toMatchObject({ next: 'wait', command });
		disk.pauseAnswer(file);
		expect(await disk.place({ work: 'Icons' })).toMatchObject({ is: 'paused', next: 'wait', command: `${command} --after-pause` });
	});

	it.each(['$HOME', '`whoami`', 'a"b', 'a”b', 'a„b'])('is not there when a shell would change the path %j', (name) => {
		expect(waitStep('C:/a/1', { ...disk.outside, program: `C:/${name}/bridge.js` })).toEqual({ next: 'chat' });
		expect(waitStep(`C:/${name}/1`, disk.outside)).toEqual({ next: 'chat' });
	});

	it('is there for a path with an apostrophe or an accent', () => {
		expect(waitStep("C:\\é o'b\\1", { ...disk.outside, program: 'C:\\b.js' })).toEqual({ next: 'wait', command: 'node "C:/b.js" wait "C:/é o\'b/1"' });
	});
});

describe('wait', () => {
	it('does not write the memory', async () => {
		const file = await handOver();
		const { path } = await disk.memoryOf(file);
		const before = readFileSync(path, 'utf8');
		const waiting = new Waiting(waitCommand(path), disk.outside);
		await waiting.pass(2);
		disk.send(file);
		await waiting.pass(1);
		expect(waiting.state).toBe('has ended with answered');
		expect(readFileSync(path, 'utf8')).toBe(before);
	});

	it('says what is missing when the round was not handed over', async () => {
		await disk.place({ work: 'Icons' });
		const { path } = await disk.memoryOf(disk.path(1));
		expect(await runWait([path], disk.outside)).toEqual({ line: expect.stringContaining('"hand_over"'), code: 1 });
	});

	it('gives up when it has never read the memory', async () => {
		const waiting = new Waiting(waitCommand(disk.path('damaged')), disk.outside);
		disk.write('damaged', '{ "form"');
		await waiting.pass(8);
		expect(waiting.state).toBe('still waits');
		await expect(waiting.pass(2)).rejects.toThrow('cannot be read');
	});

	it.each([[[]], [['a', 'b']], [['--after-pause']]])('refuses the arguments %j', async (args) => {
		expect(await runWait(args, disk.outside)).toEqual({ line: expect.stringContaining('needs the path of one memory'), code: 1 });
	});

	it('gives the full error when the system refuses something', async () => {
		const { line, code } = await runWait([disk.path('nowhere/1')], disk.outside);
		expect(line).toMatch(/^This is no answer of the user\. The command has failed: ENOENT: .*nowhere/);
		expect(code).toBe(1);
	});

	it('is, beside "check-edit", the only command of the program', async () => {
		writeBridge(disk.outside.program);
		const { code, out } = await runIn('Git Bash', 'node bridge.js watch a', disk.home);
		expect({ code, out: out.trim() }).toEqual({ code: 1, out: 'The bridge knows only the commands "wait" and "check-edit".' });
	});

	/** Also for a path that no shell sees. */
	const waitCommand = (memory: string) => `node "b" wait "${memory}"`;
});

describe('the number of the next round', () => {
	const NEW: Dialogue = { file: 'a.md', work: 'Icons', state: 'new', earlier: [], changed: 1 };
	/** The dialogue after this round, which was handed over and read. */
	const after = (dialogue: Dialogue, number: number, pr?: number) => {
		const next = { number, pr, beginning: `# ${number}: `, given: 0 };
		const text = roundText(`# ${number}: a`);
		return answersRead(handedOver({ ...dialogue, pr, next }, WAITING + text, Date.now()), READ + text, Date.now());
	};

	it('goes on for a pull request that the work had before', () => {
		const dialogue = after(after(after(NEW, 6), 7, 25), 1, 26);
		expect(nextNumber([dialogue], { work: 'Icons', pr: 25 })).toBe(8);
		expect(nextNumber([dialogue], { work: 'Icons', pr: 26 })).toBe(2);
		expect(nextNumber([dialogue], { work: 'Icons', pr: 27 })).toBe(1);
		expect(nextNumber([dialogue], { work: 'Sounds' })).toBe(1);
	});

	it('goes on in a new dialogue, whatever the name of the work is', () => {
		const old = { ...finished(after(NEW, 7, 25), '# The outcome'), changed: 2 };
		expect(nextNumber([{ ...NEW, changed: 3 }, old], { work: 'Icons' })).toBe(8);
		expect(nextNumber([old], { work: 'Colours', pr: 25 })).toBe(8);
	});
});
