import { describe, expect, it } from 'vitest';
import { smallestChange, smallestChanges } from '../../src/textChange.ts';

describe('smallestChange', () => {
	it.each([
		['equal texts', 'abc', 'abc', undefined],
		['two empty texts', '', '', undefined],
		['an insertion', 'ac', 'abc', { from: 1, to: 1, insert: 'b' }],
		['a deletion', 'abc', 'ac', { from: 1, to: 2, insert: '' }],
		['a replacement', 'abc', 'axc', { from: 1, to: 2, insert: 'x' }],
		['a repeated letter', 'aa', 'aaa', { from: 2, to: 2, insert: 'a' }],
		['into an empty text', '', 'a', { from: 0, to: 0, insert: 'a' }],
		['to an empty text', 'a', '', { from: 0, to: 1, insert: '' }],
		['an added CRLF line', 'a\r\nb', 'a\r\n\r\nb', { from: 3, to: 3, insert: '\r\n' }],
		['a line end that loses its LF', 'a\r\n', 'a\rb', { from: 1, to: 3, insert: '\rb' }],
		['a lone CR that gets its LF', 'a\rb', 'a\r\n', { from: 1, to: 3, insert: '\r\n' }],
		['an emoji with the same first code unit', 'a😀b', 'a😁b', { from: 1, to: 3, insert: '😁' }],
		['an emoji with the same second code unit', 'a\u{1F600}b', 'a\u{1F200}b', { from: 1, to: 3, insert: '\u{1F200}' }],
	])('%s', (_name, before, after, wanted) => {
		expect(smallestChange(before, after)).toEqual(wanted);
	});
});

describe('smallestChanges', () => {
	const applied = (before: string, after: string) =>
		smallestChanges(before, after).reduceRight(
			(text, { from, to, insert }) => text.slice(0, from) + insert + text.slice(to),
			before,
		);

	it.each([
		['equal texts', 'a\nb', 'a\nb', 0],
		['changes above and below a kept line', 'a  \nmiddle\nb  ', 'a\nmiddle\nb', 2],
		['two changed lines side by side', 'a  \nb  \nc', 'a\nb\nc', 2],
		['an added and a removed line', 'a\nb\nc\nd', 'a\nnew\nb\nc', 2],
		['into an empty text', '', 'a\nb\n', 1],
		['to an empty text', 'a\nb\n', '', 1],
		['CRLF line ends', 'a \r\nk\r\nb \r\n', 'a\r\nk\r\nb\r\n', 2],
		['repeated lines', 'x\nx\nx\n', 'x\ny\nx\nx\n', 1],
	])('%s', (_name, before, after, count) => {
		expect(applied(before, after)).toBe(after);
		expect(smallestChanges(before, after)).toHaveLength(count);
	});

	it('leaves the lines between two changes out of every change', () => {
		const changes = smallestChanges('a  \nmiddle\nb  ', 'a\nmiddle\nb');
		expect(changes).toEqual([
			{ from: 1, to: 3, insert: '' },
			{ from: 12, to: 14, insert: '' },
		]);
	});

	it('gives one change for texts with too many differences to compare', () => {
		const text = (sign: string) => Array.from({ length: 1500 }, (_, i) => `${sign}${i}\nkept${i}\n`).join('');
		expect(smallestChanges(text('a'), text('b'))).toEqual([smallestChange(text('a'), text('b'))]);
	});
});
