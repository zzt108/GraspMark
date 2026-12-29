import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript';
import { createShikiPrimitive, type Grammar } from '@shikijs/primitive';
import { expect, test } from 'vitest';
// @ts-expect-error The scripts of the page have no types.
import { CodeReader } from '../../src/editor/codeReader.js';
import { ROOT } from './paths.ts';

const file = join(ROOT, 'node_modules/tm-grammars/grammars/csharp.json');
const csharp = createShikiPrimitive({
	engine: createJavaScriptRegexEngine(),
	langs: [JSON.parse(readFileSync(file, 'utf8'))],
	themes: [],
	warnings: false,
}).getLanguage('csharp');

/** The most exact name of a part takes the place of its role. */
const roleOf = (scopes: string[]) => scopes.at(-1);

const newReader = (grammar: Pick<Grammar, 'tokenizeLine'> = csharp) => new CodeReader(grammar, roleOf);

const all = () => true;
/** Time for so many lines. */
const linesOnly = (count: number) => () => --count > 0;

const partsOf = (reader: any, count: number) => Array.from({ length: count }, (_line, index) => reader.partsOf(index));

function wholeReading(lines: string[]) {
	const reader = newReader();
	reader.setLines(lines);
	reader.read(lines.length, all);
	return partsOf(reader, lines.length);
}

const code = (count: number) => Array.from({ length: count }, (_line, index) => `int a${index} = ${index};`);

const changed = (lines: string[], at: number, removed: number, ...added: string[]) => lines.toSpliced(at, removed, ...added);

/** The csharp grammar, and the lines that were read with it. */
function counting() {
	const read: string[] = [];
	const tokenizeLine: Grammar['tokenizeLine'] = (text, ...rest) => {
		read.push(text);
		return csharp.tokenizeLine(text, ...rest);
	};
	return { read, grammar: { tokenizeLine } };
}

const LINES = code(40);
const COMMENTED = changed(LINES, 30, 1, 'int b; */ int c;');

test.each<[string, string[], string[]]>([
	['the first line', LINES, changed(LINES, 0, 1, '/* a')],
	['a line in the middle', LINES, changed(LINES, 20, 1, '"a')],
	['the last line', LINES, changed(LINES, 39, 1, '// a')],
	['a comment begins that ends further down', COMMENTED, changed(COMMENTED, 10, 1, '/* a')],
	['a comment ends that began further up', changed(COMMENTED, 10, 1, '/* a'), COMMENTED],
	['new lines at the start', LINES, changed(LINES, 0, 0, '/* a', 'b')],
	['new lines in the middle', LINES, changed(LINES, 20, 0, '/* a', 'b */ int c;')],
	['new lines at the end', LINES, changed(LINES, 40, 0, 'int a;', '// b')],
	['lines removed at the start', changed(LINES, 1, 0, '/* a'), changed(LINES, 0, 1)],
	['the line removed that begins a comment', changed(LINES, 20, 0, '/* a'), LINES],
	['lines removed at the end', LINES, changed(LINES, 30, 10)],
	['the same line once more', LINES, changed(LINES, 20, 0, LINES[19]!)],
	['another code', LINES, ['class A', '{', '}']],
])('reading after a change gives the same as a whole reading: %s', (_name, before, after) => {
	const reader = newReader();
	reader.setLines(before);
	reader.read(before.length, all);
	reader.setLines(after);
	expect(reader.read(after.length, all)).toBe(true);
	expect(partsOf(reader, after.length)).toEqual(wholeReading(after));
});

test('a second change further up, before the first reading has come to its end', () => {
	const reader = newReader();
	const lines = code(200);
	reader.setLines(lines);
	reader.read(200, all);
	const once = changed(lines, 50, 1, `/* ${lines[50]}`);
	reader.setLines(once);
	expect(reader.read(200, linesOnly(10))).toBe(false);
	expect(reader.partsOf(59)).toBeDefined();
	expect(reader.partsOf(60)).toBeUndefined();
	const twice = changed(once, 5, 1, `${once[5]} x`);
	reader.setLines(twice);
	while (!reader.read(200, linesOnly(10)));
	expect(partsOf(reader, 200)).toEqual(wholeReading(twice));
});

test('a change further up, when only the visible part was read', () => {
	const reader = newReader();
	const lines = code(200);
	reader.setLines(lines);
	reader.read(200, all);
	const once = changed(lines, 50, 1, `/* ${lines[50]}`);
	reader.setLines(once);
	expect(reader.read(80, all)).toBe(true);
	expect(reader.partsOf(80)).toBeUndefined();
	const twice = changed(once, 5, 1, `${once[5]} x`);
	reader.setLines(twice);
	reader.read(200, all);
	expect(partsOf(reader, 200)).toEqual(wholeReading(twice));
});

test('a change that does not reach further reads one line only', () => {
	const { read, grammar } = counting();
	const reader = newReader(grammar);
	reader.setLines(LINES);
	reader.read(40, all);
	read.length = 0;
	reader.setLines(changed(LINES, 20, 1, 'int b;'));
	reader.read(40, all);
	expect(read).toEqual(['int b;']);
	read.length = 0;
	reader.setLines(changed(LINES, 20, 1, 'int b;', 'int c;'));
	reader.read(40, all);
	expect(read).toEqual(['int c;']);
});

test('without time it reads one line, so that it always comes to its end', () => {
	const { read, grammar } = counting();
	const reader = newReader(grammar);
	reader.setLines(LINES);
	reader.read(40, () => false);
	expect(read).toEqual([LINES[0]]);
});

/** Stops at this line, as the engine does when the time is over: in the middle of a comment that it has begun. */
function stoppingAt(line: string): Pick<Grammar, 'tokenizeLine'> {
	return {
		tokenizeLine(text, state, limit) {
			expect(limit).toBe(100);
			return text === line
				? { ...csharp.tokenizeLine('/*', state), stoppedEarly: true }
				: csharp.tokenizeLine(text, state, limit);
		},
	};
}

test.each([
	['over the limit of time', stoppingAt('int slow;'), 'int slow;'],
	['with more than 5000 signs', csharp, `/*${'a'.repeat(4999)}`],
])('a line %s is plain and leaves the state as it was', (_name, grammar, line) => {
	const reader = newReader(grammar);
	reader.setLines(['/* a', line, 'b */ int c;']);
	reader.read(3, all);
	expect(partsOf(reader, 3)).toEqual(wholeReading(['/* a', '', 'b */ int c;']));
	reader.setLines(['int a;', line, 'int c;']);
	reader.read(3, all);
	expect(partsOf(reader, 3)).toEqual(wholeReading(['int a;', '', 'int c;']));
});

test('a line with 5000 signs is read', () => {
	const reader = newReader();
	reader.setLines([`//${'a'.repeat(4998)}`]);
	reader.read(1, all);
	expect(reader.partsOf(0)).not.toEqual([]);
});
