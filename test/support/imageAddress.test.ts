import { describe, expect, test } from 'vitest';
import { imageAddress } from '../../src/imageAddress.ts';

const HOST = 'https://file%2B.vscode-resource.vscode-cdn.net';
const folders = { document: `${HOST}/c%3A/work/docs/`, workspace: `${HOST}/c%3A/work/` };
/** The browser writes the `+` in the name of the host without its code. */
const FILES = 'https://file+.vscode-resource.vscode-cdn.net/c%3A/work';

describe('an image on the computer', () => {
	test.each([
		['images/a.png', `${FILES}/docs/images/a.png`],
		['./a.png', `${FILES}/docs/a.png`],
		['../a.png', `${FILES}/a.png`],
		['images\\a.png', `${FILES}/docs/images/a.png`],
		['/images/a.png', `${FILES}/images/a.png`],
		['\\images\\a.png', `${FILES}/images/a.png`],
		['my image.png', `${FILES}/docs/my%20image.png`],
		['my%20image.png', `${FILES}/docs/my%20image.png`],
		['kép.png', `${FILES}/docs/k%C3%A9p.png`],
		[' a.png ', `${FILES}/docs/a.png`],
		// Never above the workspace when it begins there.
		['/../../a.png', `${FILES}/a.png`],
		['/.//example.com/a.png', `${FILES}//example.com/a.png`],
		// Above it with a relative address: the address says so, and VS Code refuses the file.
		['../../a.png', 'https://file+.vscode-resource.vscode-cdn.net/c%3A/a.png'],
	])('%s', (address, load) => {
		expect(imageAddress(address, folders)).toEqual({ kind: 'local', load });
	});

	test.each(['a.png', '../a.png', '/a.png'])('%s without a folder is not loaded', (address) => {
		expect(imageAddress(address, {})).toEqual({ kind: 'none' });
	});
});

test.each(['data:image/png;base64,AA==', 'DATA:image/PNG;base64,AA=='])('%s is embedded', (address) => {
	expect(imageAddress(address, {})).toEqual({ kind: 'embedded', load: address });
});

describe('an image from the web', () => {
	test.each([
		['https://example.com/a.png', 'https://example.com/a.png', 'example.com'],
		['HTTPS://Example.com:8443/a.png', 'https://example.com:8443/a.png', 'example.com:8443'],
		['https:example.com/a.png', 'https://example.com/a.png', 'example.com'],
		['ht\ntps://example.com/a.png', 'https://example.com/a.png', 'example.com'],
		['//example.com/a.png', 'https://example.com/a.png', 'example.com'],
		['\\\\example.com\\a.png', 'https://example.com/a.png', 'example.com'],
		['/\\example.com/a.png', 'https://example.com/a.png', 'example.com'],
		['/\t/example.com/a.png', 'https://example.com/a.png', 'example.com'],
		// The name in front of the `@` is not the server.
		['https://example.com@other.org/a.png', 'https://example.com@other.org/a.png', 'other.org'],
		// Written out, VS Code's own address for files is one from the web.
		[`${FILES}/a.png`, `${FILES}/a.png`, 'file+.vscode-resource.vscode-cdn.net'],
	])('%j', (address, load, server) => {
		expect(imageAddress(address, folders)).toEqual({ kind: 'web', load, server });
		expect(imageAddress(address, {}), 'without folders').toEqual({ kind: 'web', load, server });
	});
});

test.each([
	'',
	'  ',
	'http://example.com/a.png',
	'HTTP://example.com/a.png',
	'file:///c:/a.png',
	'C:/a.png',
	'C:\\a.png',
	'javascript:alert(1)',
	'java\tscript:alert(1)',
	'blob:https://example.com/1',
	'data:text/html,<b>',
	'https://',
	// A folder: VS Code would write its path to a log.
	'docs/',
	'docs/?a.png',
	'/images/',
	'.',
	'..',
	'/',
	'//',
])('%j is never loaded', (address) => {
	expect(imageAddress(address, folders)).toEqual({ kind: 'none' });
});
