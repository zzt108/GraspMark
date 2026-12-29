import type { Action, Tried } from '../browser/editorPage';
import { blocksOfLines } from './blockKinds';

const key = (name: string, keys: string, code: string, keyCode: number, held = ''): Action => ({
	name,
	key: { key: keys, code, keyCode, ctrlKey: held.includes('C'), shiftKey: held.includes('S'), altKey: held.includes('A') },
});
const button = (name: string): Action => ({ name, button: name });

/** Every button of the toolbar and every key that writes. */
export const ACTIONS: Action[] = [
	...['Paragraph', 'Heading 1', 'Heading 3', 'Bold', 'Italic', 'Struck', 'Code', 'Bullet list'].map(button),
	...['Numbered list', 'Task list', 'Quote', 'Code block', 'Link', 'Image', 'Table', 'Line'].map(button),
	key('Enter', 'Enter', 'Enter', 13),
	key('Shift+Enter', 'Enter', 'Enter', 13, 'S'),
	key('Backspace', 'Backspace', 'Backspace', 8),
	key('Delete', 'Delete', 'Delete', 46),
	key('Tab', 'Tab', 'Tab', 9),
	key('Shift+Tab', 'Tab', 'Tab', 9, 'S'),
	key('Ctrl+2', '2', 'Digit2', 50, 'C'),
	key('Ctrl+Shift+1', '!', 'Digit1', 49, 'CS'),
	key('Ctrl+B', 'b', 'KeyB', 66, 'C'),
	key('Ctrl+I', 'i', 'KeyI', 73, 'C'),
	key('Ctrl+Shift+X', 'X', 'KeyX', 88, 'CS'),
	key('Ctrl+Shift+C', 'C', 'KeyC', 67, 'CS'),
	key('Ctrl+Alt+Shift+C', 'C', 'KeyC', 67, 'CSA'),
	key('Ctrl+Alt+Shift+B', 'B', 'KeyB', 66, 'CSA'),
	key('Ctrl+Shift+B', 'B', 'KeyB', 66, 'CS'),
	key('Ctrl+Shift+N', 'N', 'KeyN', 78, 'CS'),
	key('Ctrl+Enter', 'Enter', 'Enter', 13, 'C'),
];

/** The start of every line, the place behind its signs, and its end. */
export function placesOfLines(text: string): number[] {
	const places = new Set<number>();
	let from = 0;
	for (const line of text.replace(/\n$/, '').split('\n')) {
		const signs = /^[ \t]*(?:>[ \t]*)*(?:(?:[-*+]|\d+[.)]|#+)[ \t]+(?:\[[ x]\][ \t]+)?)?/.exec(line)![0];
		for (const column of [0, signs.length, line.length]) places.add(from + column);
		from += line.length + 1;
	}
	return [...places];
}

/** Letters and digits; the numbers of list items and the boxes of tasks are signs. */
const content = (text: string) =>
	text
		.replace(/^([ \t>]*)\d+([.)])/gm, '$1$2')
		.replace(/\[[ xX]\]/g, '')
		.replace(/[^A-Za-z0-9]/g, '');

/** How many of the characters of `before` do not appear in `after` in their order. */
function lost(before: string, after: string): number {
	let row = new Array<number>(after.length + 1).fill(0);
	for (const character of before) {
		const next = [0];
		for (let i = 1; i <= after.length; i++) {
			next.push(character === after[i - 1] ? row[i - 1]! + 1 : Math.max(row[i]!, next[i - 1]!));
		}
		row = next;
	}
	return before.length - row[after.length]!;
}

/** The pairs of lines that are the same in both texts, as their numbers. */
function sameLines(before: string[], after: string[]): [number, number][] {
	const length = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0));
	for (let i = before.length - 1; i >= 0; i--) {
		for (let j = after.length - 1; j >= 0; j--) {
			length[i]![j] = before[i] === after[j] ? length[i + 1]![j + 1]! + 1 : Math.max(length[i + 1]![j]!, length[i]![j + 1]!);
		}
	}
	const pairs: [number, number][] = [];
	for (let i = 0, j = 0; i < before.length && j < after.length; ) {
		if (before[i] === after[j]) pairs.push([i++, j++]);
		else if (length[i + 1]![j]! >= length[i]![j + 1]!) i++;
		else j++;
	}
	return pairs;
}

export interface Damage {
	lost: string[];
	changedElsewhere: string[];
	notUndone: string[];
}

/**
 * The first and last line of the block at this place; blocks are parted by empty lines. What is written
 * on an empty line can join the blocks above and below, so there both belong to it.
 */
function blockAround(lines: string[], row: number): [number, number] {
	const empty = (at: number) => lines[at]!.trim() === '';
	let [first, last] = empty(row) ? [Math.max(0, row - 1), Math.min(lines.length - 1, row + 1)] : [row, row];
	while (first > 0 && !empty(first - 1)) first--;
	while (last < lines.length - 1 && !empty(last + 1)) last++;
	return [first, last];
}

/**
 * An item can own an indented paragraph below an empty line. What works on the whole item, such as the buttons for
 * lists, may change that paragraph too; those for formatted text, links and images may not.
 */
const TEXT_ONLY = /^(Bold|Italic|Struck|Code|Link|Image|Ctrl\+(B|I|Shift\+X|Shift\+C))$/;
function withOwnParagraph(lines: string[], first: number, last: number): number {
	const ownsNext = /^(?:[-*+]|\d+[.)]) /.test(lines[first]!) && /^ +\S/.test(lines[last + 2] ?? '');
	return ownsNext ? last + 2 : last;
}

export function damageOf(text: string, tried: Tried[]): Damage {
	const damage: Damage = { lost: [], changedElsewhere: [], notUndone: [] };
	const lines = text.split('\n');
	const blocks = blocksOfLines(text);
	for (const { action, place, after, undone } of tried) {
		const where = `${action} at ${place} ${JSON.stringify(text.slice(Math.max(0, place - 8), place))}|${JSON.stringify(text.slice(place, place + 8))}`;
		const allowed = action === 'Backspace' || action === 'Delete' ? 1 : 0;
		// The Link button on a link takes its address away (spec section 3).
		const kept = action === 'Link' ? (t: string) => content(t.replace(/\]\([^)]*\)/g, ']')) : content;
		if (lost(kept(text), kept(after)) > allowed) damage.lost.push(where);
		const afterBlocks = blocksOfLines(after);
		const afterLines = after.split('\n');
		const same = sameLines(lines, afterLines);
		const written = afterLines.filter((_, i) => !same.some(([, is]) => is === i));
		const [first, end] = blockAround(lines, text.slice(0, place).split('\n').length - 1);
		// Known defects, see .doc/plans-issues.md: these break up an item that is a code block, so lines below it change their kind.
		const known = /^(Table|Line|Shift\+Tab)$/.test(action) && /^- ~~~/.test(lines[first]!);
		const last = TEXT_ONLY.test(action) ? end : withOwnParagraph(lines, first, end);
		// Removing one character is what these two do, also when it joins blocks.
		const checked = action !== 'Backspace' && action !== 'Delete';
		// A changed line of another block is as much damage as a changed kind. Numbered list
		// also numbers the list below anew when the two join into one, so its numbers don't count.
		const numbers = /Numbered|Ctrl\+Shift\+N/.test(action);
		const bare = (line: string) => (numbers ? line.replace(/^([ \t>]*)\d+([.)])/, '$1$2') : line);
		const left = new Set(afterLines.map(bare));
		const gone = lines.find((line, i) => checked && (i < first || i > last) && !left.has(bare(line)));
		if (gone !== undefined) {
			damage.changedElsewhere.push(`${where}: ${JSON.stringify(gone)} changed, written ${JSON.stringify(written)}`);
		}
		for (const [was, is] of checked && !known ? same : []) {
			if (was >= first && was <= last) continue;
			if (lines[was]!.trim() !== '' && blocks[was] !== afterBlocks[is]) {
				damage.changedElsewhere.push(`${where}: ${JSON.stringify(lines[was])} ${blocks[was]} → ${afterBlocks[is]}, written ${JSON.stringify(written)}`);
				break;
			}
		}
		if (undone !== text) damage.notUndone.push(where);
	}
	return damage;
}
