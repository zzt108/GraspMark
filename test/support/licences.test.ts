import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import type { CodeGrammar } from '../../scripts/codeGrammars.ts';
import { collectLicences, LICENCE_FILE, libraryFolders } from '../../scripts/licences.ts';
import { ROOT } from './paths.ts';

let root: string;

function write(file: string, content: string): void {
	mkdirSync(dirname(join(root, file)), { recursive: true });
	writeFileSync(join(root, file), content);
}

function writeLibrary(folder: string, name: string, licenceFile: string, text: string): void {
	write(`${folder}/package.json`, JSON.stringify({ name, version: '1.2.3' }));
	write(`${folder}/${licenceFile}`, text);
}

const grammar = (name: string): CodeGrammar => ({
	name,
	aliases: [],
	embedded: [],
	file: `node_modules/tm-grammars/grammars/${name}.json`,
	source: `https://example.com/${name}`,
});

const section = (files: string, text: string) => `=====\nFiles:   ${files}\nLicense: https://example.com\nSPDX:    MIT\n-----\n${text}\n\n`;

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), 'graspmark-licences-'));
	writeLibrary('node_modules/tm-grammars', 'tm-grammars', 'LICENSE', 'Collection');
	write('node_modules/tm-grammars/NOTICE', 'Notices\n');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

test('each library is found once, also one inside another and one with a scope', () => {
	const files = [
		'src/editor/editor.js',
		'code-languages:graspmark:code-languages',
		'node_modules/@a/b/dist/index.js',
		'node_modules/@a/b/dist/other.js',
		'node_modules/c/node_modules/d/index.js',
		'node_modules/c/index.js',
	];
	expect(libraryFolders(files)).toEqual(['node_modules/@a/b', 'node_modules/c', 'node_modules/c/node_modules/d']);
});

test('a licence file can have another name or line ends of Windows', () => {
	writeLibrary('node_modules/a', 'a', 'license.md', 'One\r\nTwo\r\n');
	writeLibrary('node_modules/b', 'b', 'LICENCE.txt', 'Three');
	const licences = collectLicences(root, ['node_modules/a/index.js', 'node_modules/b/index.js'], []);
	expect(licences).toEqual([
		{ parts: ['Library: a 1.2.3'], text: 'One\nTwo' },
		{ parts: ['Library: b 1.2.3'], text: 'Three' },
		{ parts: ['Library: tm-grammars 1.2.3'], text: 'Collection' },
	]);
});

// Webpack bundles it, and not the build of the editor, which writes the file.
test('the licence file of this build has the text of a library that only the host uses', () => {
	const text = readFileSync(join(ROOT, LICENCE_FILE), 'utf8');
	expect(text).toMatch(/Library: jsonc-parser 3\.3\.1\n\nThe MIT License \(MIT\)\n\nCopyright \(c\) Microsoft/);
});

test('an empty licence file counts as missing', () => {
	writeLibrary('node_modules/a', 'a', 'LICENSE', '\n');
	expect(() => collectLicences(root, ['node_modules/a/index.js'], [])).toThrow('a has no licence file');
});

test('the same text stands there once, with all of its parts', () => {
	write('node_modules/tm-grammars/NOTICE', section('a.json, b.json', 'Shared') + section('c.json', 'Shared') + section('left.json', 'Left out'));
	expect(collectLicences(root, [], ['a', 'b', 'c'].map(grammar)).slice(1)).toEqual([
		{ parts: ['a', 'b', 'c'].map((name) => `Grammar: ${name}, from https://example.com/${name}`), text: 'Shared' },
	]);
});

test('a text with lines of "=" and "-" stays whole', () => {
	const text = '=====\nPart one\n=====\n\nOne\n\n-----\nTwo';
	write('node_modules/tm-grammars/NOTICE', section('a.json', text) + section('b.json', 'Other'));
	expect(collectLicences(root, [], [grammar('a')])[1]!.text).toBe(text);
});

test('a grammar that the library has no text for takes it from the project', () => {
	write('scripts/licences/a.txt', 'Source: https://example.com/licence\n\nTerms\n');
	expect(collectLicences(root, [], [grammar('a')])[1]!.text).toBe('Source: https://example.com/licence\n\nTerms');
	const own: CodeGrammar = { name: 'b', aliases: [], embedded: [], file: 'src/editor/grammars/b.json' };
	expect(() => collectLicences(root, [], [own])).toThrow('b has no licence text. Put it into src/editor/grammars/b.LICENSE.txt');
	write('src/editor/grammars/b.LICENSE.txt', 'Own');
	expect(collectLicences(root, [], [own])[1]).toEqual({ parts: ['Grammar: b'], text: 'Own' });
});
