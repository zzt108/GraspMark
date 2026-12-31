import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	addressOfTab,
	claudeListFile,
	folderInProject,
	Look,
	pathForm,
	rememberedFiles,
	soundChoice,
	trustedProjects,
} from '../../src/questionPlaces';

describe('the list of Claude Code', () => {
	it('is not whole while it is being written', () => {
		expect(trustedProjects('{"projects": {')).toBeUndefined();
	});

	it('gives no project when it has another form', () => {
		expect(trustedProjects('{}')).toEqual([]);
		expect(trustedProjects('null')).toEqual([]);
		expect(trustedProjects('{"projects": {"C:/Shop": null}}')).toEqual([]);
	});

	it('gives no project on a network share', () => {
		expect(trustedProjects('{"projects": {"//server/Shop": {"hasTrustDialogAccepted": true}}}')).toEqual([]);
	});

	it('lies where CLAUDE_CONFIG_DIR says, else in the home folder', () => {
		expect(claudeListFile({}, 'C:\\Users\\me')).toBe(join('C:\\Users\\me', '.claude.json'));
		expect(claudeListFile({ CLAUDE_CONFIG_DIR: 'D:\\claude' }, 'C:\\Users\\me')).toBe(join('D:\\claude', '.claude.json'));
	});
});

it('takes the value of the user, and keeps silence to itself, for a file outside', () => {
	expect(soundChoice(true, 'twice', 'off')).toEqual({ sound: 'off', remembersSilent: false });
	expect(soundChoice(false, 'twice', 'off')).toEqual({ sound: 'twice', remembersSilent: true });
});

it('finds the file of every kind of tab', () => {
	expect(addressOfTab({ uri: 'text or formatted view', viewType: 'graspmark.formattedView' })).toBe(
		'text or formatted view',
	);
	expect(addressOfTab({ original: 'old', modified: 'new' })).toBe('new');
	expect(addressOfTab({ viewType: 'terminal' })).toBeUndefined();
	expect(addressOfTab(undefined)).toBeUndefined();
});

describe('the look', () => {
	let folder: string;
	beforeEach(() => {
		folder = mkdtempSync(join(tmpdir(), 'graspmark-look-'));
	});
	afterEach(() => rmSync(folder, { recursive: true, force: true }));

	const lookWith = (tabs: string[], reports: boolean[]) =>
		new Look(
			join(folder, '.claude.json'),
			rememberedFiles(join(folder, 'entries')),
			{ tabs: () => tabs, isOpened: () => false, folder: () => undefined },
			(_file, atStart) => reports.push(atStart),
		);
	const trust = (projects: Record<string, unknown>) =>
		writeFileSync(join(folder, '.claude.json'), JSON.stringify({ projects }));

	it('says that a changed file is no first find', async () => {
		const file = join(folder, 'Shop-dialogue.md');
		writeFileSync(file, 'one');
		const reports: boolean[] = [];
		const look = lookWith([file], reports);
		await look.look();
		writeFileSync(file, 'another text');
		await look.look();
		await look.look();
		expect(reports).toEqual([true, false]);
	});

	it('keeps a project that leaves the list', async () => {
		const file = join(folder, 'Shop-dialogue.md');
		writeFileSync(file, 'one');
		trust({ [folder]: { hasTrustDialogAccepted: true } });
		const reports: boolean[] = [];
		const look = lookWith([], reports);
		await look.look();
		trust({});
		const later = new Date(Date.now() + 5000);
		utimesSync(join(folder, '.claude.json'), later, later);
		writeFileSync(file, 'another text');
		await look.look();
		expect(reports).toEqual([true, false]);
	});
});

it.skipIf(process.platform !== 'win32')('one file has one form of its path', () => {
	expect(pathForm('C:/Shop/')).toBe('c:\\Shop');
	expect(pathForm('C:\\')).toBe('c:\\');
});

it('takes the folder of a project under the conditions of the skill', () => {
	expect(folderInProject('notes\\ask')).toBe('notes/ask');
	expect(folderInProject('jegyzet ő')).toBe('jegyzet ő');
	for (const value of ['', '../other', 'a/../b', '/root', 'C:\\x', 'a$b', 'a\u2019b', 5, undefined]) {
		expect(folderInProject(value), String(value)).toBeUndefined();
	}
});

describe('the remembered files', () => {
	let folder: string;
	beforeEach(() => {
		folder = mkdtempSync(join(tmpdir(), 'graspmark-remembered-'));
	});
	afterEach(() => rmSync(folder, { recursive: true, force: true }));

	it('keeps a deleted file whose folder is there', async () => {
		const file = join(folder, 'Shop-dialogue.md');
		const remembered = rememberedFiles(join(folder, 'entries'));
		await remembered.add(file);
		expect(await remembered.list(true)).toEqual([pathForm(file)]);
	});

	const absentDrive = [...'QXYZ'].find((letter) => !existsSync(`${letter}:\\`));

	it.skipIf(process.platform !== 'win32' || !absentDrive)('keeps a file of a drive that is not connected', async () => {
		const remembered = rememberedFiles(join(folder, 'entries'));
		await remembered.add(`${absentDrive}:\\Shop\\Shop-dialogue.md`);
		expect(await remembered.list(true)).toHaveLength(1);
	});

	it('writes an empty entry again', async () => {
		const file = join(folder, 'Shop-dialogue.md');
		const remembered = rememberedFiles(join(folder, 'entries'));
		await remembered.add(file);
		const [entry] = readdirSync(join(folder, 'entries'));
		writeFileSync(join(folder, 'entries', entry!), '');
		await remembered.add(file);
		expect(await remembered.list(false)).toEqual([pathForm(file)]);
	});

	it('does not keep a file on a network share', async () => {
		const remembered = rememberedFiles(join(folder, 'entries'));
		await remembered.add('\\\\server\\share\\Shop-dialogue.md');
		expect(await remembered.list(false)).toEqual([]);
	});
});
