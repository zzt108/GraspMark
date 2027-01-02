/**
 * The licence files of Graspmark and of its bridge: the text of each library in `dist/editor.js` and `dist/extension.js`
 * and of each grammar in the package, and the text of each library in `dist/bridge.js`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CodeGrammar } from './codeGrammars.ts';

/** From the main folder. */
export const LICENCE_FILE = 'dist/editor.LICENSE.txt';
export const BRIDGE_LICENCE_FILE = 'dist/bridge.LICENSE.txt';

const GRAMMAR_LIBRARY = 'node_modules/tm-grammars';

const INTRODUCTION = `Graspmark contains the libraries and the grammars below. Each belongs to its authors, who allow its use under the terms
that stand below its name.
`;

const BRIDGE_INTRODUCTION = `The bridge between Claude and Graspmark contains the libraries below. Each belongs to its authors, who allow its use
under the terms that stand below its name.
`;

/** One licence text, with the names of all parts that have exactly this one. */
export interface Licence {
	parts: string[];
	text: string;
}

const readText = (file: string) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n').trimEnd();

/** The folders of the libraries to which these files belong, for example `node_modules/@codemirror/view`. */
export function libraryFolders(files: readonly string[]): string[] {
	// Greedy: a library can have a `node_modules` of its own.
	const folders = files.map((file) => /^.*node_modules\/(@[^/]+\/)?[^/]+(?=\/)/.exec(file)?.[0]);
	return [...new Set(folders.filter((folder) => folder !== undefined))].sort();
}

function libraryLicence(root: string, folder: string): Licence {
	const { name, version } = JSON.parse(readText(join(root, folder, 'package.json'))) as { name: string; version: string };
	const file = readdirSync(join(root, folder)).find((entry) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(entry));
	const text = file && readText(join(root, folder, file));
	if (!text) throw new Error(`The library ${name} has no licence file.`);
	return { parts: [`Library: ${name} ${version}`], text };
}

/** The texts in the `NOTICE` of `tm-grammars`, by the name of the grammar. */
function noticeTexts(root: string): Map<string, string> {
	const texts = new Map<string, string>();
	// Some texts have such lines themselves, but no "Files:" behind them.
	for (const section of readText(join(root, GRAMMAR_LIBRARY, 'NOTICE')).split(/^=+\n(?=Files: )/m).slice(1)) {
		const [, files, text] = /^Files: +(.*)\n(?:.+\n)*?-+\n([^]*)$/.exec(section) ?? [];
		if (!files || !text?.trim()) continue;
		for (const file of files.split(', ')) texts.set(file.replace(/\.json$/, ''), text.trimEnd());
	}
	return texts;
}

function grammarLicences(root: string, grammars: readonly CodeGrammar[]): Licence[] {
	const notices = noticeTexts(root);
	return grammars.map(({ name, file, source }) => {
		// An own grammar has its licence beside it. The folder has those that `tm-grammars` lacks.
		const own = source === undefined ? file.replace(/\.\w+$/, '.LICENSE.txt') : `scripts/licences/${name}.txt`;
		const known = source === undefined ? undefined : notices.get(name);
		const text = known ?? (existsSync(join(root, own)) ? readText(join(root, own)) : '');
		if (!text) throw new Error(`The grammar ${name} has no licence text. Put it into ${own}, with the address of its source.`);
		return { parts: [`Grammar: ${name}${source === undefined ? '' : `, from ${source}`}`], text };
	});
}

function withoutRepeats(licences: readonly Licence[]): Licence[] {
	const byText = new Map<string, Licence>();
	for (const { parts, text } of licences) {
		const same = byText.get(text);
		if (same) same.parts.push(...parts);
		else byText.set(text, { parts: [...parts], text });
	}
	// The bridge has two copies of one library.
	return [...byText.values()].map(({ parts, text }) => ({ parts: [...new Set(parts)], text }));
}

/** `files` are those that are in `dist/editor.js` and `dist/extension.js`, from the main folder. Stops if a text is missing. */
export function collectLicences(root: string, files: readonly string[], grammars: readonly CodeGrammar[]): Licence[] {
	// The grammars are not in `dist/editor.js`, so esbuild does not name their library.
	const folders = [...new Set([...libraryFolders(files), GRAMMAR_LIBRARY])];
	return withoutRepeats([...folders.map((folder) => libraryLicence(root, folder)), ...grammarLicences(root, grammars)]);
}

const SEPARATOR = '='.repeat(100);

function writeFile(root: string, file: string, introduction: string, licences: readonly Licence[]): void {
	const entries = licences.map(({ parts, text }) => `${SEPARATOR}\n${parts.join('\n')}\n\n${text}\n`);
	mkdirSync(join(root, 'dist'), { recursive: true });
	writeFileSync(join(root, file), [introduction, ...entries].join('\n'));
}

export function writeLicences(root: string, files: readonly string[], grammars: readonly CodeGrammar[]): void {
	writeFile(root, LICENCE_FILE, INTRODUCTION, collectLicences(root, files, grammars));
}

/** `files` are those that are in `dist/bridge.js`, from the main folder. Stops if a text is missing. */
export function writeBridgeLicences(root: string, files: readonly string[]): void {
	const licences = libraryFolders(files).map((folder) => libraryLicence(root, folder));
	writeFile(root, BRIDGE_LICENCE_FILE, BRIDGE_INTRODUCTION, withoutRepeats(licences));
}
