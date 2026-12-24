import { describe, expect, it } from 'vitest';
import { smallestChange } from '../../src/textChange.ts';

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
