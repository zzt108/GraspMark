/** The parts of the bridge that the rules in Bridge.feature do not show: the settings, the memory and Git. */
import { mkdirSync, openSync, closeSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Dialogue, finished, handedOver, answersRead, nextNumber } from '../../src/bridge/dialogue.ts';
import { projectMemory, readMemory } from '../../src/bridge/memory.ts';
import { Refusal } from '../../src/bridge/outside.ts';
import { folderSetting, settings } from '../../src/bridge/settings.ts';
import { BridgeOnDisk, HOUR_MS, READ, roundText, WAITING } from './bridgeOnDisk.ts';

let disk: BridgeOnDisk;
beforeEach(() => {
	disk = new BridgeOnDisk();
});
afterEach(() => disk.close());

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

describe('the number of the next round', () => {
	const NEW: Dialogue = { file: 'a.md', work: 'Icons', state: 'new', earlier: [], changed: 1 };
	/** The dialogue after this round, which was handed over and read. */
	const after = (dialogue: Dialogue, number: number, pr?: number) => {
		const next = { number, pr, beginning: `# ${number}: `, given: 0 };
		const text = roundText(`# ${number}: a`);
		return answersRead(handedOver({ ...dialogue, pr, next }, WAITING + text), READ + text);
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
