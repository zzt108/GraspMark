import { describe, expect, test } from 'vitest';
import { countedLine, placeOf } from '../../src/headings.ts';

const START = { kind: 'start' };
const NOT_FOUND = { kind: 'notFound' };
const line = (number: number) => ({ kind: 'line', line: number });
const lines = (count: number) => Array.from({ length: count }, (_line, index) => `line ${index + 1}`).join('\n');

describe('the name of a heading', () => {
	test.each([
		['## Two', 'two'],
		['## Two', 'Two'],
		['## snake_case', 'snake_case'],
		['## well-known', 'well-known'],
		['## ❓ Mi a gond?', '-mi-a-gond'],
		['## A **b** `c`', 'a-b-c'],
		['## *a* ~~b~~ __c__', 'a-b-c'],
		['## A  &  B', 'a----b'],
		['## Two ##', 'two'],
		['   ##  Two  ', 'two'],
		['## 2. Affected Files (3½)', '2-affected-files-3'],
		['## `a &amp; <b>`', 'a-amp-b'],
		['## `` a`b ``', 'ab'],
		// Only what a reader sees.
		['## [Two](b.md "Title")', 'two'],
		['## [Two][x]\n\n[X]: b.md', 'two'],
		['## a[i][j]', 'aij'],
		['## [Two][]\n\n[two]: b.md', 'two'],
		['## ![i][] Two\n\n[i]: p.png', '-two'],
		['## ![i] Two', 'i-two'],
		['## ![i](p Two', 'ip-two'],
		['## Two ![Image](p.png)', 'two-'],
		['## ![Image][x] Two\n\n[x]: p.png', '-two'],
		['## <b title="x">Two</b><!-- c -->', 'two'],
		['## <https://a.example/x>', 'httpsaexamplex'],
		['## https://a.example/x', 'httpsaexamplex'],
		// Codes and escapes.
		['## A &amp; B &lt;c&gt;', 'a--b-c'],
		['## &#65;&#x42;&#99999999;', 'ab'],
		['## &eacute;&Ouml;&odblac;', 'éöő'],
		['## A\\_b \\& c', 'a_b--c'],
		// Unicode: composed and taken apart.
		['# Árvíz', 'árvíz'],
		['# Árvíz', '%C3%A1rv%C3%ADz'],
		['# Árvíz'.normalize('NFD'), 'árvíz'],
		['# Árvíz', 'árvíz'.normalize('NFD')],
		['# Árvíz'.normalize('NFD'), '%C3%A1rv%C3%ADz'],
		['## हिन्दी', 'हिन्दी'],
		// Emoji of several signs.
		['## \u26A0\uFE0F Fontos', '-fontos'],
		['## \u26A0\uFE0F Fontos', '\uFE0F-fontos'],
		['## \u{1F468}\u200D\u{1F469} Fontos', '-fontos'],
		['## \u{1F468}\u200D\u{1F469} Fontos', '%E2%80%8D-fontos'],
	])('%j is found by #%s', (text, fragment) => {
		expect(placeOf(text, fragment)).toEqual(line(1));
	});

	test.each([
		['## ❓ Mi a gond?', 'mi-a-gond'],
		['## Two', 'tw'],
		['## Two', '%74wo%zz'],
		// Resolved once only.
		['## Two', '%2574wo'],
		['## Two', 'gone'],
		['', 'two'],
	])('%j is not found by #%s', (text, fragment) => {
		expect(placeOf(text, fragment)).toEqual(NOT_FOUND);
	});
});

describe('which lines are headings', () => {
	test.each([
		['a line below', 'One\n\nTwo\n---', 3],
		['two lines with a line below', 'One\n===\n\nTwo\nmore\n---', 4, 'two-more'],
		['a quote', 'a\n\n> ## Two', 3],
		['a quote with a line below', '> Two\n> more\n> ---', 1, 'two-more'],
		['a list', '- a\n\n  ## Two', 3],
		['a table and a definition above it', '| a |\n| - |\n| b |\n\n[x]: y\n\n## Two', 7],
		['front matter above it', '---\ntitle: x\n---\n# One\n## Two', 5],
		['front matter that looks like code', '---\ntitle: |\n  ```\n---\n## Two', 5],
		['front matter that ends with dots', '---\ntitle: x\n...\n## Two', 4],
		['the line ends of Windows', '---\r\ntitle: x\r\n---\r\n# One\r\n\r\nTwo\r\n---\r\n', 6],
		['a line at the start that begins no front matter', '---\n\n## Two', 3],
	])('%s', (_what, text, number, fragment = 'two') => {
		expect(placeOf(text, fragment)).toEqual(line(number));
	});

	test.each([
		['front matter', '---\ntitle: x\n---\n', 'title-x'],
		['front matter with the line ends of Windows', '---\r\ntitle: x\r\n---\r\n', 'title-x'],
		['a comment in front matter', '---\n# Two\n---\n', 'two'],
		['a code block', '```\n## Two\n```', 'two'],
		['HTML', '<div>\n## Two\n</div>', 'two'],
		['a paragraph', 'Two', 'two'],
	])('not in %s', (_what, text, fragment) => {
		expect(placeOf(text, fragment)).toEqual(NOT_FOUND);
	});
});

describe('headings with the same name', () => {
	const place = (text: string, fragment: string) => placeOf(text, fragment);

	test('get a number from the second one on', () => {
		const text = '# X\n# X\n# x!';
		expect([place(text, 'x'), place(text, 'x-1'), place(text, 'x-2'), place(text, 'x-3')]).toEqual([
			line(1),
			line(2),
			line(3),
			NOT_FOUND,
		]);
	});

	test('count from the first one if a number makes two names the same', () => {
		expect(place('# X\n# X\n# X-1', 'x-1')).toEqual(line(2));
		expect(place('# X-1\n# X\n# X', 'x-1')).toEqual(line(1));
	});
});

test('no name is the start of the document', () => {
	expect(placeOf('# One\n## ❓', '')).toEqual(START);
});

describe('a line by its number', () => {
	const text = lines(30);

	test.each([
		['L20', 20],
		['l20', 20],
		['L20-L30', 20],
		['L20C5', 20],
		['L20C5-L30C2', 20],
		['L30', 30],
		['L999', 30],
		['L99999999999999999999999', 30],
		['L0', 1],
	])('%s', (fragment, number) => {
		expect(placeOf(text, fragment)).toEqual(line(number));
		expect(countedLine(text, fragment)).toBe(number);
	});

	test.each(['L', 'L20x', 'xL20', 'L20-', '20', 'L-1', 'two', ''])('not "%s"', (fragment) => {
		expect(countedLine(text, fragment)).toBeUndefined();
	});

	test('a heading with this name wins, but not in a file that is not Markdown', () => {
		const withHeading = `${text}\n\n## L20`;
		expect(placeOf(withHeading, 'L20')).toEqual(line(32));
		expect(countedLine(withHeading, 'L20')).toBe(20);
	});

	test.each([
		['a\nb\n', 3],
		['a\r\nb\r\n', 3],
		['a\rb', 2],
		['', 1],
	])('%j has as many lines as in VS Code', (short, count) => {
		expect(placeOf(short, 'L9')).toEqual(line(count));
		expect(countedLine(short, 'L9')).toBe(count);
	});
});
