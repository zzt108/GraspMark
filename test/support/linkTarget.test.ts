import { describe, expect, test } from 'vitest';
import { linkTarget } from '../../src/linkTarget.ts';

const work = { document: 'C:\\work\\docs', workspace: 'C:\\work' };
const REFUSED = { kind: 'refused' };
const onWindows = (address: string, folders: Parameters<typeof linkTarget>[1] = work) =>
	linkTarget(address, folders, 'win32');

test.each([
	'https://a.example/x?q=a%26b',
	'https://a.example/x%23y#two',
	'http://www.a.example',
	'HTTPS://a.example',
	'mailto:a@a.example?subject=a%20b',
])('%s is for the browser or the mail program, as it is written', (address) => {
	expect(onWindows(address)).toEqual({ kind: 'web', address });
	expect(onWindows(address, {}), 'without folders').toEqual({ kind: 'web', address });
});

describe('a file', () => {
	test.each([
		['b.md', 'C:\\work\\docs\\b.md'],
		['sub/b.md', 'C:\\work\\docs\\sub\\b.md'],
		['sub\\b.md', 'C:\\work\\docs\\sub\\b.md'],
		['../b.md', 'C:\\work\\b.md'],
		['/b.md', 'C:\\work\\b.md'],
		['b%20c.md', 'C:\\work\\docs\\b c.md'],
		['b c.md', 'C:\\work\\docs\\b c.md'],
		['%C3%A1rv%C3%ADz.md', 'C:\\work\\docs\\árvíz.md'],
		['100%.md', 'C:\\work\\docs\\100%.md'],
		['C:\\x\\b.md', 'C:\\x\\b.md'],
		['c:/x/b%20c.md', 'c:\\x\\b c.md'],
		['file:///C:/x/b.md', 'C:\\x\\b.md'],
		['FILE:///C:/x/b%20c%2541.md', 'C:\\x\\b c%41.md'],
		// Resolved twice, it would be a server.
		['%255C%255Cserver/a.md', 'C:\\work\\docs\\%5C%5Cserver\\a.md'],
		// Outside of the workspace, but never on another drive.
		['../../../../b.md', 'C:\\b.md'],
		['/../../b.md', 'C:\\b.md'],
	])('%s', (address, path) => {
		expect(onWindows(address)).toEqual({ kind: 'file', path });
	});

	test('beside a document on a network drive', () => {
		const document = '\\\\server\\share\\docs';
		const path = (address: string) => onWindows(address, { document });
		expect(path('b.md')).toEqual({ kind: 'file', path: '\\\\server\\share\\docs\\b.md' });
		expect(path('../../../../other/b.md')).toEqual({ kind: 'file', path: '\\\\server\\share\\other\\b.md' });
	});

	test.each(['C:/x/b.md', 'file:///C:/x/b.md'])('%s, without folders', (address) => {
		expect(onWindows(address, {})).toEqual({ kind: 'file', path: 'C:\\x\\b.md' });
	});

	test.each([
		['b.md', '/work/docs/b.md'],
		['/b.md', '/work/b.md'],
		['file:///x/b%20c.md', '/x/b c.md'],
	])('%s on a Mac or on Linux', (address, path) => {
		expect(linkTarget(address, { document: '/work/docs', workspace: '/work' }, 'linux')).toEqual({ kind: 'file', path });
	});
});

describe('a fragment', () => {
	test.each([
		['b.md#two', 'C:\\work\\docs\\b.md', 'two'],
		['notes.txt#L20-L30', 'C:\\work\\docs\\notes.txt', 'L20-L30'],
		['file:///C:/x/b.md#two', 'C:\\x\\b.md', 'two'],
		// Only the first `#` counts, and the codes stay for `headings.ts`.
		['b.md#%C3%A1#%2541', 'C:\\work\\docs\\b.md', '%C3%A1#%2541'],
		// It says nothing about where the file is.
		['b.md#a:b//c', 'C:\\work\\docs\\b.md', 'a:b//c'],
	])('%s', (address, path, fragment) => {
		expect(onWindows(address)).toEqual({ kind: 'file', path, fragment });
	});

	test('nothing behind the # is no fragment', () => {
		expect(onWindows('b.md#')).toEqual({ kind: 'file', path: 'C:\\work\\docs\\b.md' });
	});

	test('a # that is written as a code belongs to the name', () => {
		expect(onWindows('c%23.md')).toEqual({ kind: 'file', path: 'C:\\work\\docs\\c#.md' });
	});
});

describe('refused', () => {
	test.each([
		'command:workbench.action.quit',
		'COMMAND:x',
		'vscode://a.b/c',
		'javascript:1',
		'data:text/html,x',
		'%63ommand:x',
		'command%3Ax',
		'x[y](command:z).md',
		// A server.
		'\\\\server\\a.md',
		'//server/a.md',
		'/\\server/a.md',
		'\\/server/a.md',
		'%5C%5Cserver/a.md',
		'/%2Fserver/a.md',
		'\\\\?\\C:\\a.md',
		'\\\\.\\pipe\\a',
		'file://server/a.md',
		'FILE://server/a.md',
		'file:////server/a.md',
		'file:///%5C%5Cserver/a.md',
		'file:\\\\server\\a.md',
		// The folder of a drive that was used last, and a second stream of a file.
		'C:b.md',
		'C:',
		// Read before the codes are resolved, `C:` is a scheme.
		'C:%5Cx/b.md',
		'C:\\x\\b.md:hidden',
		'/C:/b.md',
		'b.md:hidden',
		'sub/b.md::$DATA',
		'b.md%3Ahidden',
		'file:///C:/x/b.md:hidden',
		'file:b.md',
		'file:///C:/100%.md',
		// Control signs.
		'a\nb.md',
		'a%00b.md',
		'file:///C:/a%0Ab.md',
		'java\tscript:1',
		'https://a.example/\nx',
		// No file: the folder of the document, or the document itself.
		'',
		'#two',
	])('%j', (address) => {
		expect(onWindows(address)).toEqual(REFUSED);
		expect(onWindows(address, {}), 'without folders').toEqual(REFUSED);
	});

	test('a path that begins in a folder which is not there', () => {
		expect(onWindows('/b.md', { document: 'C:\\work\\docs' })).toEqual(REFUSED);
		expect(onWindows('\\b.md', { document: 'C:\\work\\docs' })).toEqual(REFUSED);
		expect(onWindows('b.md', { workspace: 'C:\\work' })).toEqual(REFUSED);
	});

	test.each(['//server/a.md', '\\\\server\\a.md', 'file://server/a.md', 'file:////server/a.md', 'C:\\x\\b.md', 'a:b'])(
		'%s on a Mac or on Linux',
		(address) => {
			expect(linkTarget(address, { document: '/work/docs', workspace: '/work' }, 'linux')).toEqual(REFUSED);
		}
	);
});
