/** The guard of the disk, with real files and links in a temporary folder. */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { fileDisk, type IncludeDisk, type IncludeFolders, readInclude } from '../../src/includeFiles.ts';

const LIMIT = 1024 * 1024;

let top: string;
let work: IncludeFolders;
let diskCalls = 0;
let read: string[] = [];

/** The disk of this computer. It counts what it is asked. */
const disk: IncludeDisk = {
	realPath: (path) => (diskCalls++, fileDisk.realPath(path)),
	sizeOf: (path) => (diskCalls++, fileDisk.sizeOf(path)),
	read: (path) => (diskCalls++, read.push(path), fileDisk.read(path)),
};

const folder = (name: string) => join(top, name).replaceAll('\\', '/');

beforeAll(() => {
	top = mkdtempSync(join(tmpdir(), 'graspmark-include-'));
	const files = {
		'work/style.puml': 'of the workspace',
		'work/docs/style.puml': 'beside the document',
		'work/docs/common/style.puml': 'é in common',
		'work/docs/common/colours.puml': 'colours',
		'work/docs/full.puml': 'x'.repeat(LIMIT),
		'work/docs/over.puml': 'x'.repeat(LIMIT + 1),
		'work-secret/a.puml': 'secret',
		'a.puml': 'secret',
	};
	for (const [name, text] of Object.entries(files)) {
		mkdirSync(dirname(join(top, name)), { recursive: true });
		writeFileSync(join(top, name), text);
	}
	// Junctions, the links of Windows for folders, need no special right.
	symlinkSync(join(top, 'work'), join(top, 'link to work'), 'junction');
	symlinkSync(join(top, 'work-secret'), join(top, 'work/docs/beside'), 'junction');
	symlinkSync(join(top, 'work/docs/common'), join(top, 'work/docs/other name'), 'junction');
	symlinkSync(join(top, 'a.puml'), join(top, 'work/docs/out.puml'), 'file');
	work = { own: folder('work/docs'), workspace: folder('work') };
});
afterAll(() => rmSync(top, { recursive: true, force: true }));
beforeEach(() => {
	diskCalls = 0;
	read = [];
});

describe('a file in the folders is read, and has one ID', () => {
	test.each([
		['style.puml', undefined, 'style.puml', 'beside the document'],
		['common/style.puml', undefined, 'common/style.puml', 'é in common'],
		['colours.puml', 'common/style.puml', 'common/colours.puml', 'colours'],
		['../style.puml', undefined, '/style.puml', 'of the workspace'],
		['/style.puml', undefined, '/style.puml', 'of the workspace'],
		['docs/style.puml', '/style.puml', 'style.puml', 'beside the document'],
		['.\\COMMON\\..//Common\\Style.PUML', undefined, 'common/style.puml', 'é in common'],
		['other name/style.puml', undefined, 'common/style.puml', 'é in common'],
	])('%s from %s', async (path, from, file, text) => {
		expect(await readInclude(disk, work, path, from)).toEqual({ file, text });
	});

	test('with a workspace that is opened through a link', async () => {
		const linked = { own: folder('link to work/docs'), workspace: folder('link to work') };
		expect((await readInclude(disk, linked, '../style.puml'))?.file).toBe('/style.puml');
		// Not through the link, which could lead elsewhere by now.
		expect(read).toEqual([realpathSync.native(join(top, 'work/style.puml')).replaceAll('\\', '/')]);
	});

	test.each(['toLowerCase', 'toUpperCase'] as const)('with a drive letter in either case: %s', async (inCase) => {
		const own = work.own.replace(/^[a-z](?=:)/i, (letter) => letter[inCase]());
		expect((await readInclude(disk, { own }, 'style.puml'))?.file).toBe('style.puml');
	});
});

const REFUSED = [
	'',
	'//server/share/a.puml',
	'\\\\server\\share\\a.puml',
	'/\\server/share/a.puml',
	'\\/server/share/a.puml',
	'\\\\?\\UNC\\server\\share\\a.puml',
	'\\\\.\\pipe\\a',
	'C:\\a.puml',
	'C:a.puml',
	'/C:/a.puml',
	'file:///C:/a.puml',
	'https://example.com/a.puml',
	'style.puml:other',
	'common/style.puml::$DATA',
	'style.puml\0',
	'../../a.puml',
	'/../a.puml',
	'..\\..\\a.puml',
	'common/../../../work/style.puml',
];

test.each(REFUSED)('the disk is not asked for %j, nor for a file that it includes', async (path) => {
	expect(await readInclude(disk, work, path)).toBeUndefined();
	expect(await readInclude(disk, work, 'style.puml', path)).toBeUndefined();
	expect(diskCalls).toBe(0);
});

test.each(['../style.puml', '/docs/style.puml'])('without a workspace the disk is not asked for %s', async (path) => {
	expect(await readInclude(disk, { own: work.own }, path)).toBeUndefined();
	expect(diskCalls).toBe(0);
});

test.each([
	['a link to a file outside', 'out.puml'],
	['a file in a folder whose name begins like that of the workspace', 'beside/a.puml'],
	['a file that does not exist', 'gone.puml'],
	['a folder', 'common'],
	['a device of Windows', 'NUL'],
	['a file larger than 1 MB', 'over.puml'],
])('%s is not read', async (_what, path) => {
	expect(await readInclude(disk, work, path)).toBeUndefined();
	expect(read).toEqual([]);
});

test('a file of exactly 1 MB is read', async () => {
	expect((await readInclude(disk, work, 'full.puml'))?.text).toHaveLength(LIMIT);
});

test('a file system that knows no real paths is asked for the path in the text', async () => {
	const asked: string[] = [];
	const other: IncludeDisk = {
		realPath: async () => undefined,
		sizeOf: async () => 1,
		read: async (path) => (asked.push(path), Buffer.from('x')),
	};
	const folders = { own: '/work/docs', workspace: '/work' };
	expect(await readInclude(other, folders, '../style.puml')).toEqual({ file: '/style.puml', text: 'x' });
	expect(asked).toEqual(['/work/style.puml']);
});
