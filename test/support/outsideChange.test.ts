import { describe, expect, it } from 'vitest';
import { applyChanges, joinOutsideChange } from '../../src/outsideChange.ts';

/** Lines are separated by "/". */
const lines = (text: string) => text.replaceAll('/', '\n');

function join(base: string, user: string, outside: string) {
	const joined = joinOutsideChange(base, user, outside);
	const outsideFirst = applyChanges(user, joined.changes);
	// The editor gets the changes, not the text.
	expect(applyChanges(outsideFirst, joined.kept)).toBe(joined.text);
	return { ...joined, outsideFirst };
}

const numbered = (count: number, name: string) => Array.from({ length: count }, (_, i) => `${name} ${i}`);

describe('joinOutsideChange', () => {
	it.each([
		['only the user typed', 'a/b/', 'ax/b/', 'a/b/', 'ax/b/'],
		['only outside changed', 'a/b/', 'a/b/', 'a/new/b/', 'a/new/b/'],
		['a change above the typing', 'a/b/c/', 'a/b/cx/', 'A/b/c/', 'A/b/cx/'],
		['a change below the typing', 'a/b/c/', 'ax/b/c/', 'a/b/C/', 'ax/b/C/'],
		['changes on both sides of the typing', 'a/b/c/', 'a/bx/c/', 'A/b/C/', 'A/bx/C/'],
		['changes in neighbouring lines', 'a/b/', 'ax/b/', 'a/B/', 'ax/B/'],
		['a new line below the last line without a line end', 'beta', 'betax', 'beta/new', 'betax/new'],
		['a new line above the line typed in', 'a/b', 'a/xb', 'a/new/b', 'a/new/xb'],
		['new lines of both at the same place', 'a/b', 'a/mine/b', 'a/out/b', 'a/out/mine/b'],
		['the same new line of both', 'a/b', 'a/same/b', 'a/same/b', 'a/same/b'],
		['new lines of both at the end', 'a/', 'a/mine/', 'a/out/', 'a/out/mine/'],
		['two empty texts', '', '', '', ''],
		['outside empties the text', 'a/b/', 'a/bx/', '', 'bx/'],
		['the user empties the text', 'a/b/', '', 'a/b/new/', 'new/'],
		['the last line is deleted on one side', 'a/b/c', 'ax/b/c', 'a/b', 'ax/b'],
		['the last two lines are deleted', 'a/b/c', 'ax/b/c', 'a', 'ax'],
		['the last line is replaced by a new one above it', 'a/b', 'ax/b', 'a/new/other/more', 'ax/new/other/more'],
		['each deletes another line', 'a/b', 'a', 'b', ''],
		['a line typed into a deleted part', 'a/b/c/d', 'a/b/mine/c/d', 'a/d', 'a/mine/d'],
		['a deleted part with one line changed outside', 'a/b/c/d/e', 'a/e', 'a/b/C/d/e', 'a/C/e'],
	])('no conflict: %s', (_name, base, user, outside, wanted) => {
		const { text, kept } = join(lines(base), lines(user), lines(outside));
		expect(text).toBe(lines(wanted));
		expect(kept).toEqual([]);
	});

	it.each([
		['a word', 'cat', 'cats', 'cow', 'cow/cats'],
		['both write into an empty text', '', 'mine', 'out', 'out/mine'],
		['a number', 'x/10/y', 'x/20/y', 'x/12/y', 'x/12/20/y'],
		['only the lines that the user changed', 'a/b/c', 'a/bx/c', 'A1/A2/A3', 'A1/A2/bx/A3'],
		['a line that the user split', 'abcd', 'ab/cd', 'abcdX', 'abcdX/ab/cd'],
		['lines that the user joined', 'ab/cd/z', 'abcd/z', 'ab/cdX/z', 'ab/cdX/abcd/z'],
		['a line that outside split', 'abcd/z', 'abcdx/z', 'ab/cd/z', 'ab/cd/abcdx/z'],
		['two places', 'a/k/b', 'a1/k/b1', 'a2/k/b2', 'a2/a1/k/b2/b1'],
	])('conflict: %s', (_name, base, user, outside, wanted) => {
		const { text, kept } = join(lines(base), lines(user), lines(outside));
		expect(text).toBe(lines(wanted));
		expect(kept).not.toEqual([]);
	});

	it.each([
		['the user types in a line that outside deletes', 'a/b/c', 'a/bx/c', 'a/c', 'a/bx/c'],
		['the user deletes a line that outside changes', 'a/b/c', 'a/c', 'a/B/c', 'a/B/c'],
		['both make the same change', 'cat', 'cats', 'cats', 'cats'],
		['outside trims the line that the user types in', 'a  ', 'a  b', 'a', 'a  b'],
		['outside trims a line that the user leaves alone', 'a  /b', 'a  /bx', 'a/b', 'a/bx'],
		['the user types a space in a line that outside changes', 'cat', 'cat ', 'cow', 'cow'],
		['the user types a space at the end while outside trims it', 'a ', 'a  ', 'a', 'a  '],
		['outside trims the line and adds one below', 'a  ', 'a  b', 'a/new', 'a  b/new'],
	])('not a text of its own: %s', (_name, base, user, outside, wanted) => {
		const { text, kept } = join(lines(base), lines(user), lines(outside));
		expect(text).toBe(lines(wanted));
		expect(kept).toEqual([]);
	});

	it('adds only the lines of the user when more than 2,000 lines differ', () => {
		const base = numbered(3000, 'old');
		const user = base.with(1500, 'typed');
		const { text } = join(base.join('\n'), user.join('\n'), numbered(2900, 'new').join('\n'));
		const joined = text.split('\n');
		expect(joined.filter((line) => line !== 'typed')).toEqual(numbered(2900, 'new'));
		expect(joined.filter((line) => line === 'typed')).toHaveLength(1);
	});

	it.each([
		['above', 0, 500, 3000],
		['below', 2999, 0, 2500],
	])('keeps the typing %s a part of more than 2,000 changed lines apart from it', (_name, typedIn, from, to) => {
		const base = numbered(3000, 'old');
		const user = base.with(typedIn, 'typed');
		const outside = base.map((line, i) => (i >= from && i < to ? `new ${i}` : line));
		const { text, kept } = join(base.join('\n'), user.join('\n'), outside.join('\n'));
		expect(text.split('\n')).toEqual(outside.with(typedIn, 'typed'));
		expect(kept).toEqual([]);
	});

	it('replaces the whole line in a conflict, so that undo finds none of its letters', () => {
		const { changes, outsideFirst } = join('the ', 'the cats', 'the cow');
		expect(changes).toEqual([{ from: 0, to: 8, insert: 'the cow' }]);
		expect(outsideFirst).toBe('the cow');
	});

	// "|" is the cursor, before and after.
	it.each([
		['in a line below the change', 'a/b', 'a/b|', 'a/new/b', 'a/new/b|'],
		['at the start of a line that is pushed down', 'a/b', 'a/|b', 'a/new/b', 'a/new/|b'],
		['in the empty last line', 'a//', 'a//|', 'a//new/', 'a//new/|'],
		['in the line above a new one', 'a/b', 'a|/b', 'a/new/b', 'a|/new/b'],
		['in the last line, with a new one below', 'beta', 'betax|', 'beta/new', 'betax|/new'],
		['in a line of a conflict', 'cat', 'cats|', 'cow', 'cow/cats|'],
		['in the second line of the user in a conflict', 'abcd', 'ab/cd|', 'abcdX', 'abcdX/ab/cd|'],
		['at the start of a line of a conflict', 'cat', '|cats', 'cow', 'cow/|cats'],
		['below a conflict', 'cat/z', 'cats/|z', 'cow/z', 'cow/cats/|z'],
		['between two conflicts', 'a/k/b', 'a1/k|/b1', 'a2/k/b2', 'a2/a1/k|/b2/b1'],
		['in the second conflict', 'a/k/b', 'a1/k/b1|', 'a2/k/b2', 'a2/a1/k/b2/b1|'],
		['in the line that outside changes further on', 'one two', 'one| two', 'one three', 'one| three'],
		['in a line that outside deletes', 'a/b/c', 'a/b|/c', 'a/c', 'a/|c'],
		['in a last line that outside deletes', 'a/b', 'a/b|', 'a', 'a|'],
	])('the cursor %s', (_name, base, user, outside, wanted) => {
		const position = lines(user).indexOf('|');
		const { text, place } = join(lines(base), lines(user).replace('|', ''), lines(outside));
		const at = place(position);
		expect(`${text.slice(0, at)}|${text.slice(at)}`).toBe(lines(wanted));
	});
});

it('joins a very large text in which every line changed', () => {
	const count = 100000;
	const base = numbered(count, 'line').join('\n');
	const outside = numbered(count, 'new').join('\n');
	const start = performance.now();
	expect(joinOutsideChange(base, base, outside).text).toBe(outside);
	// 0.4 seconds when this was written. With arrays that are emptied from the front it was 5 to 13.
	expect(performance.now() - start).toBeLessThan(3000);
});
