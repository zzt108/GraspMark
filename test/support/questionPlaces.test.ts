import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { claudeListFile, folderInProject, pathForm, rememberedFiles, trustedProjects } from '../../src/questionPlaces';

describe('the list of Claude Code', () => {
	it('is not whole while it is being written', () => {
		expect(trustedProjects('{"projects": {')).toBeUndefined();
	});

	it('gives no project when it has another form', () => {
		expect(trustedProjects('{}')).toEqual([]);
		expect(trustedProjects('null')).toEqual([]);
		expect(trustedProjects('{"projects": {"C:/Shop": null}}')).toEqual([]);
	});

	it('lies where CLAUDE_CONFIG_DIR says, else in the home folder', () => {
		expect(claudeListFile({}, 'C:\\Users\\me')).toBe(join('C:\\Users\\me', '.claude.json'));
		expect(claudeListFile({ CLAUDE_CONFIG_DIR: 'D:\\claude' }, 'C:\\Users\\me')).toBe(join('D:\\claude', '.claude.json'));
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
