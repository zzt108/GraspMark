/** What the keys and the toolbar do to the text. */
import { syntaxTree } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { tickOutsideHistory } from './doneBox.js';
import { frontMatterEnd } from './preview.js';

/** Indent, sign, space and checkbox of a list item, behind the signs of quotes. */
const ITEM = /^((?:[ \t]{0,3}>[ \t]?)*)([ \t]*)([-*+]|\d{1,9}[.)])([ \t]+|$)(\[[ xX]\](?:[ \t]+|$))?/;
const QUOTE = /^(?:[ \t]{0,3}>[ \t]?)*/;

/** The parts of the line of a list item, or `undefined`. */
export function itemOf(text) {
	const found = ITEM.exec(text);
	if (!found) return undefined;
	const [prefix, quote, indent, sign, space, task] = found;
	return {
		prefix: prefix.length,
		quote,
		indent: indent.length,
		sign,
		number: /^\d/.test(sign) ? parseInt(sign, 10) : undefined,
		delimiter: /^\d/.test(sign) ? sign.slice(-1) : sign,
		task: task !== undefined,
		/** Where the text of the item starts, behind the quote signs. */
		column: indent.length + sign.length + (space.length || 1),
	};
}

/** How far a line that is no item belongs to the right. */
const indentOf = (text) => /^[ \t]*/.exec(text.slice(QUOTE.exec(text)[0].length))[0].length;
const isBlank = (text) => !text.slice(QUOTE.exec(text)[0].length).trim();
const sameQuote = (a, b) => a.replace(/[ \t]/g, '') === b.replace(/[ \t]/g, '');
const depth = (quote) => quote.split('>').length - 1;
/** An empty line outside the quote of a list ends the list with it. */
const leavesQuote = (text, quote) => depth(QUOTE.exec(text)[0]) < depth(quote);

/** Where the line starts behind as many quote signs as the list of `item` has, and its indent there. */
function behindQuoteOf(text, item) {
	const signs = new RegExp(`^(?:[ \\t]{0,3}>[ \\t]?){${depth(item.quote)}}`);
	const start = signs.exec(text)?.[0].length ?? 0;
	const [space] = /^[ \t]*/.exec(text.slice(start));
	return { start, space, quoted: text[start + space.length] === '>' };
}

/**
 * The numbers of the lines of the other items of the same list, before (`step` -1) or after the item
 * in line `number`. `column` is where the text of that item starts.
 */
function siblings(doc, number, step, column) {
	const item = itemOf(doc.line(number).text);
	const found = [];
	for (let next = number + step; next >= 1 && next <= doc.lines; next += step) {
		const { text } = doc.line(next);
		if (isBlank(text)) {
			if (leavesQuote(text, item.quote)) break;
			continue;
		}
		// A quote that is indented as far as the text of the item belongs to it.
		const inner = behindQuoteOf(text, item);
		if (inner.quoted && inner.space.length >= (column ?? item.column)) continue;
		const other = itemOf(text);
		if (other && sameQuote(other.quote, item.quote) && other.indent === item.indent) {
			if (other.delimiter !== item.delimiter && (other.number === undefined) === (item.number === undefined)) break;
			if ((other.number === undefined) !== (item.number === undefined)) break;
			found.push(next);
		} else if ((other ? other.indent : indentOf(text)) <= item.indent) {
			break;
		}
	}
	return found;
}

/** A list whose items all have the same number keeps it. */
function sameNumbers(doc, number) {
	const all = [...siblings(doc, number, -1), number, ...siblings(doc, number, 1)];
	return all.length > 1 && new Set(all.map((line) => itemOf(doc.line(line).text).number)).size === 1;
}

/**
 * Changes that move what belongs to the item in line `number` by `delta` columns, apart from the
 * lines in `handled`. Only spaces are taken away: a tab is several columns wide. `column` is where
 * the text of the item started when the lines were indented.
 */
function moveBelonging(doc, number, delta, handled, column) {
	const item = itemOf(doc.line(number).text);
	const changes = [];
	for (let next = number + 1; delta && next <= doc.lines; next++) {
		const line = doc.line(next);
		if (isBlank(line.text)) {
			if (leavesQuote(line.text, item.quote)) break;
			continue;
		}
		const { start, space, quoted } = behindQuoteOf(line.text, item);
		// A quote belongs to the item only from the column of the item's text on.
		const least = quoted ? (column ?? item.column) : item.indent + 1;
		if (space.length < least) break;
		if (handled?.has(next)) continue;
		const from = line.from + start;
		const spaces = /^ */.exec(space)[0].length;
		if (delta > 0) changes.push({ from, insert: ' '.repeat(delta) });
		else if (spaces) changes.push({ from, to: from + Math.min(-delta, spaces) });
	}
	return changes;
}

const numberChange = (doc, number, value) => {
	const line = doc.line(number);
	const item = itemOf(line.text);
	const from = line.from + item.quote.length + item.indent;
	if (item.number === value) return [];
	const digits = item.sign.length - 1;
	return [
		{ from, to: from + digits, insert: String(value) },
		...moveBelonging(doc, number, String(value).length - digits),
	];
};

/** New numbers for the items after the one in line `number`, counted on from `value`. */
function countOn(doc, number, value, column) {
	return siblings(doc, number, 1, column).flatMap((line, i) => numberChange(doc, line, value + i + 1));
}

/** Runs the change, and then numbers in the same undo step what `numbering` finds in the new text. */
function run(view, spec, numbering) {
	const first = view.state.update({ scrollIntoView: true, userEvent: 'input', ...spec });
	const changes = numbering?.(first.state.doc) ?? [];
	view.dispatch(
		{ changes: spec.changes, selection: spec.selection, scrollIntoView: true, userEvent: spec.userEvent ?? 'input' },
		{ changes, sequential: true }
	);
}

/** Replaces the range and puts the cursor behind the new text. */
const replacing = (from, to, insert) => ({
	changes: { from, to, insert },
	selection: { anchor: from + insert.length },
});

/** The blocks around a place in the text that change what the keys do there. */
export function blockAt(state, at) {
	const line = state.doc.lineAt(at);
	const frontMatter = frontMatterEnd(state.doc);
	if (frontMatter > 0 && line.to <= frontMatter) return { name: 'FrontMatter' };
	for (let node = syntaxTree(state).resolveInner(at, at === line.from ? 1 : -1); node; node = node.parent) {
		if (/^(FencedCode|CodeBlock|Table|HTMLBlock|CommentBlock|SetextHeading\d|ATXHeading\d|ListItem)$/.test(node.name)) {
			return node;
		}
	}
	return undefined;
}

export const isCode = (block) => block?.name === 'FencedCode' || block?.name === 'CodeBlock';
/** Blocks in which the text is not Markdown that a key or a button may rearrange. */
export const isKept = (block) =>
	isCode(block) || ['FrontMatter', 'Table', 'HTMLBlock', 'CommentBlock'].includes(block?.name);

/** Whether the line belongs to a block that no button may rearrange. */
const isKeptLine = (state, number) => isKept(blockAt(state, state.doc.line(number).to));

/** The numbers of the lines that the selection touches. */
function selectedLines(state) {
	const { from, to } = state.selection.main;
	const first = state.doc.lineAt(from).number;
	return Array.from({ length: state.doc.lineAt(to).number - first + 1 }, (_, i) => first + i);
}

/** Whether a selection over several lines takes in one of a kept block. */
function crossesKept(state) {
	const lines = selectedLines(state);
	return lines.length > 1 && lines.some((number) => isKeptLine(state, number));
}

/** A new item behind the item in line `first`, for the text behind the cursor. */
function newItem(view, first, from, to) {
	const { doc } = view.state;
	const item = itemOf(doc.line(first).text);
	const before = siblings(doc, first, -1);
	const after = siblings(doc, first, 1);
	const loose =
		(before.length > 0 && isBlank(doc.line(first - 1).text)) ||
		(after.length > 0 && isBlank(doc.line(after[0] - 1).text));
	const same = item.number !== undefined && sameNumbers(doc, first);
	const sign =
		item.number === undefined ? item.sign : `${same ? item.number : item.number + 1}${item.delimiter}`;
	const between = loose ? `${item.quote.trimEnd()}\n` : '';
	const insert = `\n${between}${item.quote}${' '.repeat(item.indent)}${sign} ${item.task ? '[ ] ' : ''}`;
	run(view, replacing(from, to, insert), (changed) => {
		if (item.number === undefined || same) return [];
		const added = changed.lineAt(from + insert.length).number;
		return [
			...moveBelonging(changed, added, sign.length - item.sign.length, undefined, item.column),
			...countOn(changed, added, item.number + 1, item.column),
		];
	});
}

/** An empty item above the item in `line`; the cursor stays at the start of its text. */
function itemAbove(view, line, item) {
	const { doc } = view.state;
	const same = item.number !== undefined && sameNumbers(doc, line.number);
	const [previous] = siblings(doc, line.number, -1);
	const loose = previous !== undefined && isBlank(doc.line(line.number - 1).text);
	const added = `${item.quote}${' '.repeat(item.indent)}${item.sign} ${item.task ? '[ ] ' : ''}\n`;
	const insert = loose ? `${added}${item.quote.trimEnd()}\n` : added;
	const selection = { anchor: line.from + insert.length + item.prefix };
	run(view, { changes: { from: line.from, insert }, selection }, (changed) =>
		item.number === undefined || same ? [] : countOn(changed, line.number, item.number)
	);
}

/** An empty item goes one level out; on the outermost level the list ends. */
function leaveList(view, line, item) {
	const { doc } = view.state;
	let parent;
	for (let number = line.number - 1; number >= 1 && item.indent > 0; number--) {
		const other = itemOf(doc.line(number).text);
		if (other && other.indent < item.indent) {
			parent = { ...other, line: number };
			break;
		}
	}
	const start = line.from + item.quote.length;
	if (parent) {
		const value = parent.number === undefined ? undefined : parent.number + (sameNumbers(doc, parent.line) ? 0 : 1);
		const sign = value === undefined ? parent.sign : `${value}${parent.delimiter}`;
		const insert = `${' '.repeat(parent.indent)}${sign} ${parent.task ? '[ ] ' : ''}`;
		run(view, replacing(start, line.to, insert), (changed) =>
			value === undefined || value === parent.number ? [] : countOn(changed, line.number, value)
		);
		return;
	}
	// Without the empty line, the next text would still belong to the item above.
	const above = line.number > 1 && !isBlank(doc.line(line.number - 1).text);
	run(view, replacing(start, line.to, above ? `\n${item.quote}` : ''), () => []);
}

function newLine(view, shift) {
	const { state } = view;
	let { from, to } = state.selection.main;
	const { doc } = state;
	const line = doc.lineAt(from);
	const block = blockAt(state, from);
	const insert = (text) => run(view, replacing(from, to, text));
	const quote = QUOTE.exec(line.text)[0];
	/** A typed line break is two spaces and a new line, however many spaces were there. */
	const lineBreak = (prefix) => {
		const spaces = from - line.from - line.text.slice(0, from - line.from).trimEnd().length;
		run(view, replacing(from - spaces, to, `  \n${prefix}`));
	};

	if (isKept(block)) {
		insert(`\n${/^[ \t]*(?:>[ \t]?)*[ \t]*/.exec(line.text)[0].slice(0, from - line.from)}`);
		return true;
	}

	let item = itemOf(line.text);
	let first = line.number;
	// A further line of an item.
	if (!item && !isBlank(line.text) && block?.name === 'ListItem') {
		first = doc.lineAt(block.from).number;
		item = itemOf(doc.line(first).text);
	}
	if (item) {
		if (first === line.number && !line.text.slice(item.prefix).trim()) {
			if (shift) insert(`\n${item.quote}`);
			else leaveList(view, line, item);
		} else if (shift) {
			lineBreak(item.quote + ' '.repeat(item.column));
		} else if (from === to && first === line.number && from <= line.from + item.prefix) {
			itemAbove(view, line, item);
		} else {
			newItem(view, first, from, to);
		}
		return true;
	}

	// In front of the sign of a quote the new line would take the sign as its text.
	if (from === to) from = to = Math.max(from, line.from + quote.length);

	if (block?.name.startsWith('SetextHeading')) {
		const end = doc.lineAt(block.to).to;
		const underline = doc.lineAt(block.to);
		if (from >= underline.from - 1) {
			run(view, replacing(end, end, `\n\n${quote}`));
			return true;
		}
	}

	if (isBlank(line.text)) {
		const ends = quote && (line.number === doc.lines || !QUOTE.exec(doc.line(line.number + 1).text)[0]);
		if (ends && !shift) {
			const open = line.number > 1 && !isBlank(doc.line(line.number - 1).text);
			run(view, replacing(line.from, line.to, open ? '\n' : ''));
		} else {
			insert(`\n${quote}`);
		}
		return true;
	}

	if (block?.name.startsWith('ATXHeading')) {
		insert(shift ? `\n${quote}` : `\n${quote.trimEnd()}\n${quote}`);
	} else if (shift) {
		lineBreak(quote);
	} else {
		insert(`\n${quote.trimEnd()}\n${quote}`);
	}
	return true;
}

export const enter = (view) => !view.state.readOnly && newLine(view, false);
export const shiftEnter = (view) => !view.state.readOnly && newLine(view, true);

/** Directly behind the sign of an item or a quote, removes the sign. */
export function backspace(view) {
	const { state } = view;
	const { from, empty } = state.selection.main;
	if (!empty || state.readOnly || isKept(blockAt(state, from))) return false;
	const line = state.doc.lineAt(from);
	const column = from - line.from;
	const item = itemOf(line.text);
	if (item && column === item.prefix) {
		const following = item.number === undefined ? [] : siblings(state.doc, line.number, 1);
		const same = item.number !== undefined && sameNumbers(state.doc, line.number);
		run(view, { ...replacing(line.from + item.quote.length, from, ''), userEvent: 'delete' }, (changed) =>
			same ? [] : following.flatMap((number, i) => numberChange(changed, number, item.number + i))
		);
		return true;
	}
	const quote = QUOTE.exec(line.text)[0];
	if (quote && column === quote.length) {
		const last = /[ \t]{0,3}>[ \t]?$/.exec(quote)[0];
		run(view, { ...replacing(from - last.length, from, ''), userEvent: 'delete' });
		return true;
	}
	return false;
}

/** Moves the item at the cursor, with what belongs to it, one level in or out. */
function moveItem(view, line, item, out) {
	const { doc } = view.state;
	let target;
	for (let number = line.number - 1; number >= 1; number--) {
		const { text } = doc.line(number);
		if (isBlank(text)) continue;
		const other = itemOf(text);
		const indent = other ? other.indent : indentOf(text);
		if (out ? other && indent < item.indent : other && indent === item.indent) {
			target = { ...other, line: number };
			break;
		}
		if (indent < item.indent) break;
	}
	if (!target) return;
	const delta = (out ? target.indent : target.column) - item.indent;

	const moved = [line.number];
	for (let number = line.number + 1; number <= doc.lines; number++) {
		const { text } = doc.line(number);
		if (isBlank(text)) continue;
		if ((itemOf(text)?.indent ?? indentOf(text)) <= item.indent) break;
		moved.push(number);
	}
	const changes = moved.map((number) => {
		const each = doc.line(number);
		const from = each.from + QUOTE.exec(each.text)[0].length;
		return delta > 0 ? { from, insert: ' '.repeat(delta) } : { from, to: from - delta };
	});

	const ordered = item.number !== undefined;
	const after = ordered ? siblings(doc, line.number, 1) : [];
	const same = ordered && sameNumbers(doc, line.number);
	const selection = view.state.selection.map(view.state.changes(changes), 1);
	run(view, { changes, selection }, (changed) => {
		if (!ordered) return [];
		// The moved item counts on in its new list, and the list it left closes its gap.
		const [previous] = siblings(changed, line.number, -1);
		const value = previous ? itemOf(changed.line(previous).text).number + 1 : 1;
		const numbered = numberChange(changed, line.number, value);
		if (same) return numbered;
		if (out) return [...numbered, ...countOn(changed, line.number, value)];
		return [...numbered, ...after.flatMap((number, i) => numberChange(changed, number, item.number + i))];
	});
}

/** In code: a tab in front of each selected line, or one taken away. */
function indentCode(view, out) {
	const { state } = view;
	const { from, to } = state.selection.main;
	const changes = [];
	for (let number = state.doc.lineAt(from).number; number <= state.doc.lineAt(to).number; number++) {
		const line = state.doc.line(number);
		if (/^[ \t>]*(```|~~~)/.test(line.text)) continue;
		const start = line.from + QUOTE.exec(line.text)[0].length;
		if (!out) changes.push({ from: start, insert: '\t' });
		else {
			const found = /^(\t| {1,4})/.exec(state.sliceDoc(start, line.to));
			if (found) changes.push({ from: start, to: start + found[0].length });
		}
	}
	const selection = state.selection.map(state.changes(changes), 1);
	view.dispatch({ changes, selection, userEvent: 'input.indent' });
}

/** Elsewhere Tab does nothing, so that it cannot turn a paragraph into a code block. */
function indent(view, out) {
	const { state } = view;
	if (state.readOnly) return true;
	const { from } = state.selection.main;
	const line = state.doc.lineAt(from);
	const item = itemOf(line.text);
	if (isCode(blockAt(state, from))) indentCode(view, out);
	else if (item && !isKept(blockAt(state, from))) moveItem(view, line, item, out);
	return true;
}

export const tab = (view) => indent(view, false);
export const shiftTab = (view) => indent(view, true);

/** The signs of the formattings, with the node of the syntax tree that each makes. */
const FORMATS = {
	bold: ['**', 'StrongEmphasis'],
	italic: ['*', 'Emphasis'],
	strike: ['~~', 'Strikethrough'],
	code: ['`', 'InlineCode'],
};

const HEADING = /^#{1,6}(?:[ \t]+|$)/;

/** The signs of quotes and lists in any order, then a checkbox and the sign of a heading. */
const SIGNS =
	/^(?:[ \t]{0,3}>[ \t]?|[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]+|$))*(?:(?<=[-*+.)][ \t]+)\[[ xX]\](?:[ \t]+|$))?(?: {0,3}#{1,6}(?:[ \t]+|$))?/;

/** Where the text of a line starts, behind the signs of quotes, lists and headings. */
const startOfText = (text) => SIGNS.exec(text)[0].length;

/**
 * As `startOfText`, but only with signs that the parser takes for signs: a wrapped line can begin with "1986. ".
 * Counted from the start of the line.
 */
function startBehindSigns(state, line) {
	const end = startOfText(line.text);
	let behind = 0;
	let isList = false;
	syntaxTree(state).iterate({
		from: line.from,
		to: line.from + end,
		enter: ({ name, from, to, node }) => {
			const isSign = /^(QuoteMark|ListMark)$/.test(name) || (name === 'HeaderMark' && node.parent.name.startsWith('ATX'));
			if (!isSign || from < line.from || to > line.from + end) return;
			behind = to - line.from;
			isList = name === 'ListMark';
		},
	});
	if (!behind) return 0;
	const box = isList ? /^[ \t]+\[[ xX]\](?=[ \t]|$)/.exec(line.text.slice(behind)) : undefined;
	behind += box?.[0].length ?? 0;
	return behind + /^[ \t]*/.exec(line.text.slice(behind, Math.max(end, behind)))[0].length;
}

/**
 * Whether nothing but signs and spaces stands before this place in its line. The parser does not count here: below a
 * paragraph it takes "1. " for a sign only when text follows.
 */
function atStartOfText(doc, at) {
	const line = doc.lineAt(at);
	return !line.text.slice(startOfText(line.text), at - line.from).trim();
}

/** Code, HTML and front matter: what is written there is no Markdown. */
const isNoMarkdown = (block) => isKept(block) && block.name !== 'Table';

/**
 * Where a formatting button writes for a cursor at `at`: never in front of the signs of the line, because there it
 * would end the list, the quote, the heading or the table. `gap` is the space that a sign needs behind it, if it has
 * none yet. `undefined` if the line holds code or HTML.
 */
function behindSigns(state, at) {
	const line = state.doc.lineAt(at);
	const block = blockAt(state, line.to);
	if (isNoMarkdown(block)) return undefined;
	const start = startBehindSigns(state, line);
	const row = line.text.slice(start);
	// The line of dashes in a table has no text.
	const firstCell = block?.name === 'Table' && /[^ \t|:-]/.test(row) ? /^[ \t]*\|[ \t]*/.exec(row) : undefined;
	if (firstCell && at <= line.from + start + row.indexOf('|')) return { at: line.from + start + firstCell[0].length, gap: '' };
	if (at > line.from + start) return { at, gap: '' };
	return { at: line.from + start, gap: /[^ \t>]$/.test(line.text.slice(0, start)) ? ' ' : '' };
}

/** The selected text, one range for each block, without spaces at its edges. */
function selectedParts(state) {
	const { from, to } = state.selection.main;
	const parts = [];
	let open = false;
	// A selection inside one table is formatted there; one that only takes a table in leaves it.
	const table = blockAt(state, from);
	const inTable = table?.name === 'Table' && to <= table.to;
	for (const number of selectedLines(state)) {
		const line = state.doc.line(number);
		if (!inTable && isKeptLine(state, number)) {
			open = false;
			continue;
		}
		const start = line.from + startOfText(line.text);
		const own = start > line.from + QUOTE.exec(line.text)[0].length;
		if (isBlank(line.text)) open = false;
		else if (Math.max(from, start) <= Math.min(to, line.to)) {
			if (open && !own) parts[parts.length - 1].to = Math.min(to, line.to);
			else parts.push({ from: Math.max(from, start), to: Math.min(to, line.to) });
			// A heading is one line.
			open = !HEADING.test(line.text.slice(QUOTE.exec(line.text)[0].length));
		}
	}
	return parts
		.map((part) => {
			const text = state.sliceDoc(part.from, part.to);
			return {
				from: part.from + text.length - text.trimStart().length,
				to: part.from + text.trimEnd().length,
			};
		})
		.filter((part) => part.to > part.from);
}

/** The node of this name around the whole range. */
function around(state, name, from, to) {
	for (const side of [1, -1]) {
		for (let node = syntaxTree(state).resolveInner(side > 0 ? from : to, side); node; node = node.parent) {
			if (node.name === name && node.from <= from && node.to >= to) return node;
		}
	}
	return undefined;
}

const noFormatting = (state) => {
	const block = blockAt(state, state.selection.main.from);
	return state.readOnly || isNoMarkdown(block);
};

/** Whether the cursor or an end of the selection is inside inline code, where a sign would only be text. */
const endsInCode = (state) => {
	const { from, to } = state.selection.main;
	return [from, to].some((place) => {
		const code = around(state, 'InlineCode', place, place);
		return code && code.from < place && place < code.to;
	});
};

const FORMAT_NODES = Object.values(FORMATS).map(([, node]) => node);

/**
 * "Struck" at the start of a line writes a selected space between its signs, because Markdown reads `~~~~` there as
 * the start of a code block. This finds such a space, also if other buttons have put their signs around it since:
 * `signs` are those in front of the space, and the same stand behind it in reverse.
 */
function placeholder(state) {
	const { from, to } = state.selection.main;
	if (state.sliceDoc(from, to) !== ' ') return undefined;
	const line = state.doc.lineAt(from);
	// All four signs together have six characters.
	const before = /[~*`]*$/.exec(state.sliceDoc(Math.max(line.from, from - 7), from))[0];
	// Behind them the text can go on with a sign of its own.
	const behind = state.sliceDoc(to, to + before.length);
	if (before.length > 6 || !before.includes('~~') || before !== [...behind].reverse().join('')) return undefined;
	// A sign of a formatting that ends in front of the space or begins behind it, as in `~~a~~ ~~b~~`.
	for (const [at, side] of [[from, -1], [to, 1]]) {
		for (let node = syntaxTree(state).resolveInner(at, side); node; node = node.parent) {
			if (FORMAT_NODES.includes(node.name) && (side < 0 ? node.to : node.from) === at) return undefined;
		}
	}
	return { from: from - before.length, to: to + before.length, signs: before };
}

/** The signs with this one taken away, or put next to the space. Three `*` are bold and italic. */
function toggled(signs, sign) {
	const stars = /\*+/.exec(signs)?.[0].length ?? 0;
	const has = sign === '*' ? stars % 2 === 1 : signs.includes(sign);
	if (!has) return signs + sign;
	const at = signs.lastIndexOf(sign);
	return signs.slice(0, at) + signs.slice(at + sign.length);
}

/** The selection, or the place behind the signs of the line if nothing is selected; see `behindSigns`. */
function textSelection(state) {
	const { from, to, empty } = state.selection.main;
	if (!empty) return { from, to, gap: '' };
	const place = behindSigns(state, from);
	return place && { from: place.at, to: place.at, gap: place.gap };
}

/** Puts the signs around the selection, or takes them away if it has them. */
export const format = (name) => (view) => {
	const { state } = view;
	if (noFormatting(state)) return true;
	const [sign, nodeName] = FORMATS[name];
	const { from, to, empty } = state.selection.main;
	// The button for code takes the code away again.
	if (name !== 'code' && endsInCode(state)) return true;
	if (empty) {
		const place = behindSigns(state, from);
		if (!place) return true;
		const { at, gap } = place;
		const between = state.sliceDoc(at - sign.length, at) === sign && state.sliceDoc(at, at + sign.length) === sign;
		const space = !between && name === 'strike' && atStartOfText(state.doc, at) ? ' ' : '';
		const inside = at + gap.length + sign.length;
		run(view, {
			changes: between ? { from: at - sign.length, to: inside } : { from: at, insert: gap + sign + space + sign },
			selection: between ? { anchor: at - sign.length } : { anchor: inside, head: inside + space.length },
		});
		return true;
	}
	const waiting = placeholder(state);
	if (waiting) {
		const signs = toggled(waiting.signs, sign);
		// Only the signs of "Struck" need the space.
		const space = signs.includes('~~') ? ' ' : '';
		const inside = waiting.from + signs.length;
		run(view, {
			changes: { from: waiting.from, to: waiting.to, insert: signs + space + [...signs].reverse().join('') },
			selection: { anchor: inside, head: inside + space.length },
		});
		return true;
	}
	const parts = selectedParts(state).map((part) => ({ ...part, node: around(state, nodeName, part.from, part.to) }));
	const all = parts.every((part) => part.node);
	const changes = parts.flatMap((part) => {
		if (all) {
			const [first, last] = [part.node.firstChild, part.node.lastChild];
			return [{ from: first.from, to: first.to }, { from: last.from, to: last.to }];
		}
		return part.node ? [] : [{ from: part.from, insert: sign }, { from: part.to, insert: sign }];
	});
	const set = state.changes(changes);
	// The same text stays selected, inside the signs.
	const main = state.selection.main;
	const selection = { anchor: set.mapPos(main.from, 1), head: set.mapPos(main.to, -1) };
	run(view, { changes: set, selection });
	return true;
};

/**
 * If the user deletes all text between the signs of "Struck" at the start of a line, in whatever way, the signs go
 * too: `~~~~` would start a code block there, and the text below would show as code.
 */
export const noEmptyStruck = EditorState.transactionFilter.of((transaction) => {
	if (!transaction.docChanged || !['delete', 'move'].some((event) => transaction.isUserEvent(event))) return transaction;
	const { startState: state } = transaction;
	const signs = [];
	transaction.changes.iterChanges((from, to, newFrom, _newTo, inserted) => {
		const around = `${state.sliceDoc(Math.max(0, from - 3), from)}|${state.sliceDoc(to, to + 3)}`;
		if (inserted.length || !/(?:^|[^~])~~\|~~/.test(around)) return;
		if (isNoMarkdown(blockAt(state, from)) || !atStartOfText(state.doc, from - 2)) return;
		// Dragged text can land between the signs.
		if (transaction.newDoc.sliceString(newFrom - 2, newFrom + 2) !== '~~~~') return;
		signs.push({ from: newFrom - 2, to: newFrom + 2 });
	});
	return signs.length ? [transaction, { changes: signs, sequential: true }] : transaction;
});

export function link(view) {
	const { state } = view;
	if (noFormatting(state) || crossesKept(state)) return true;
	const place = textSelection(state);
	if (!place) return true;
	const { from, to, gap } = place;
	const existing = around(state, 'Link', from, to);
	const marks = existing?.getChildren('LinkMark');
	if (marks?.length > 2) {
		const text = state.sliceDoc(marks[0].to, marks[1].from);
		run(view, replacing(existing.from, existing.to, text));
		return true;
	}
	if (endsInCode(state)) return true;
	const text = state.sliceDoc(from, to);
	const insert = `${gap}[${text}]()`;
	const inside = text ? insert.length - 1 : gap.length + 1;
	run(view, { changes: { from, to, insert }, selection: { anchor: from + inside } });
	return true;
}

export function image(view) {
	const { state } = view;
	if (noFormatting(state) || crossesKept(state) || endsInCode(state)) return true;
	const place = textSelection(state);
	if (!place) return true;
	const { from, to, gap } = place;
	const insert = `${gap}![${state.sliceDoc(from, to)}]()`;
	run(view, { changes: { from, to, insert }, selection: { anchor: from + insert.length - 1 } });
	return true;
}

/** The paragraphs and items that the selection touches, each as its first and last line number. */
function units(state) {
	const { doc } = state;
	const { from, to } = state.selection.main;
	const starts = (number) => {
		const { text } = doc.line(number);
		return itemOf(text) !== undefined || HEADING.test(text) || isBlank(doc.line(number - 1).text);
	};
	const kept = (number) => isKeptLine(state, number);
	const found = [];
	let number = doc.lineAt(from).number;
	while (number > 1 && !kept(number) && !kept(number - 1) && !isBlank(doc.line(number).text) && !starts(number)) {
		number--;
	}
	const last = doc.lineAt(to).number;
	while (number <= last) {
		if (kept(number) || (isBlank(doc.line(number).text) && doc.lineAt(from).number !== doc.lineAt(to).number)) {
			number++;
			continue;
		}
		let end = number;
		while (
			!isBlank(doc.line(number).text) &&
			end < doc.lines &&
			!isBlank(doc.line(end + 1).text) &&
			!starts(end + 1) &&
			!kept(end + 1)
		) {
			end++;
		}
		found.push({ first: number, last: end });
		number = end + 1;
	}
	return found;
}

/** Applies changes and keeps the cursor behind what is put where it stands. */
function change(view, changes, numbering) {
	const set = view.state.changes(changes);
	run(view, { changes: set, selection: view.state.selection.map(set, 1) }, numbering);
}

/** `kind` is `bullet`, `numbered` or `task`. */
const list = (kind) => (view) => {
	const { state } = view;
	if (state.readOnly) return true;
	const { doc } = state;
	const touched = units(state);
	if (!touched.length) return true;
	const kindOf = (item) => item && (item.task ? 'task' : item.number === undefined ? 'bullet' : 'numbered');
	const off = touched.every(({ first }) => kindOf(itemOf(doc.line(first).text)) === kind);
	const sign = { bullet: '- ', numbered: '1. ', task: '- [ ] ' }[kind];
	const handled = new Set();
	for (const { first, last } of touched) for (let n = first; n <= last; n++) handled.add(n);
	const changes = touched.flatMap(({ first, last }) => {
		const line = doc.line(first);
		const item = itemOf(line.text);
		const quote = QUOTE.exec(line.text)[0].length;
		const old = item ? item.prefix : quote;
		const width = item ? item.column : 0;
		const wanted = off ? '' : sign;
		// The box of a task is text of the item, not part of the sign that further lines line up with.
		const indent = off ? 0 : kind === 'task' ? 2 : sign.length;
		const result = [{ from: line.from + quote, to: line.from + old, insert: wanted }];
		for (let number = first + 1; number <= last; number++) {
			const next = doc.line(number);
			const start = next.from + QUOTE.exec(next.text)[0].length;
			const have = Math.min(indentOf(next.text), width || indentOf(next.text));
			result.push({ from: start, to: start + have, insert: ' '.repeat(indent) });
		}
		if (item) result.push(...moveBelonging(doc, first, indent - item.column, handled));
		return result;
	});
	change(view, changes, (changed) => {
		if (kind !== 'numbered' || off) return [];
		const first = touched[0].first;
		const [previous] = siblings(changed, first, -1);
		const value = previous ? itemOf(changed.line(previous).text).number + 1 : 1;
		return [...numberChange(changed, first, value), ...countOn(changed, first, value)];
	});
	return true;
};

export const bulletList = list('bullet');
export const numberedList = list('numbered');
export const taskList = list('task');

export function quote(view) {
	const { state } = view;
	if (state.readOnly) return true;
	const { doc } = state;
	const touched = units(state);
	if (!touched.length) return true;
	const first = touched[0].first;
	const last = touched[touched.length - 1].last;
	const kept = (number) => isKeptLine(state, number);
	/** Whether the next line with text in this direction is kept. */
	const besideKept = (number, step) => {
		for (let next = number + step; next >= first && next <= last; next += step) {
			if (!isBlank(doc.line(next).text)) return kept(next);
		}
		return false;
	};
	const numbers = Array.from({ length: last - first + 1 }, (_, i) => first + i).filter(
		(number) =>
			!kept(number) &&
			!(isBlank(doc.line(number).text) && (besideKept(number, -1) || besideKept(number, 1)))
	);
	// Empty lines alone are no quote.
	const off = numbers.some((number) => QUOTE.exec(doc.line(number).text)[0]) && numbers.every((number) => {
		const { text } = doc.line(number);
		return isBlank(text) || QUOTE.exec(text)[0];
	});
	const changes = numbers.map((number) => {
		const line = doc.line(number);
		if (!off) return { from: line.from, insert: line.text.trim() || numbers.length === 1 ? '> ' : '>' };
		const found = /^[ \t]{0,3}>[ \t]?/.exec(line.text);
		return { from: line.from, to: line.from + (found?.[0].length ?? 0) };
	});
	change(view, changes);
	return true;
}

/** The new lines that a block in these lines needs to have an empty line before and behind it. */
function emptyLinesAround(doc, first, last) {
	const before = first > 1 && !isBlank(doc.line(first - 1).text) ? '\n' : '';
	const after = last < doc.lines && !isBlank(doc.line(last + 1).text) ? '\n' : '';
	return { before, after };
}

export function codeBlock(view) {
	const { state } = view;
	const { doc } = state;
	const block = blockAt(state, state.selection.main.from);
	if (state.readOnly || (block?.name !== 'FencedCode' && (isKept(block) || crossesKept(state)))) return true;
	if (block?.name === 'FencedCode') {
		const [first, last] = [doc.lineAt(block.from), doc.lineAt(block.to)];
		const closed = last.number > first.number && /^[ \t>]*(```|~~~)/.test(last.text);
		change(view, [
			{ from: first.from, to: Math.min(first.to + 1, doc.length) },
			...(closed ? [{ from: last.from - 1, to: last.to }] : []),
		]);
		return true;
	}
	const touched = units(state);
	if (!touched.length) return true;
	const first = touched[0].first;
	const last = touched[touched.length - 1].last;
	const [start, end] = [doc.line(first), doc.line(last)];
	const space = emptyLinesAround(doc, first, last);
	const opening = `${space.before}\`\`\`\n`;
	const empty = start.from === end.to;
	const set = state.changes([
		{ from: start.from, insert: opening },
		{ from: end.to, insert: `\n\`\`\`${space.after}` },
	]);
	// In an empty line the cursor goes between the fences.
	const selection = empty ? { anchor: start.from + opening.length } : state.selection.map(set, 1);
	run(view, { changes: set, selection });
	return true;
}

/** Level 0 is a paragraph. Takes the selected lines only and joins none. */
export const heading = (level) => (view) => {
	const { state } = view;
	const { doc } = state;
	const block = blockAt(state, state.selection.main.from);
	if (state.readOnly) return true;
	const sign = level ? `${'#'.repeat(level)} ` : '';
	if (block?.name.startsWith('SetextHeading')) {
		const [first, underline] = [doc.lineAt(block.from), doc.lineAt(block.to)];
		const start = first.from + startOfText(first.text);
		const text = state.sliceDoc(start, underline.from - 1).replace(/\s*\n[ \t>]*/g, ' ');
		const insert = `${sign}${text}`;
		run(view, { changes: { from: start, to: underline.to, insert }, selection: { anchor: start + insert.length } });
		return true;
	}
	const { from, to } = state.selection.main;
	const changes = [];
	for (const number of selectedLines(state)) {
		const line = doc.line(number);
		if (isKeptLine(state, number) || (isBlank(line.text) && from !== to)) continue;
		const start = itemOf(line.text)?.prefix ?? QUOTE.exec(line.text)[0].length;
		const old = HEADING.exec(line.text.slice(start))?.[0].length ?? 0;
		changes.push({ from: line.from + start, to: line.from + start + old, insert: sign });
	}
	change(view, changes);
	return true;
};

/** Puts a block of its own behind the cursor's line, or into it when it is empty. */
function insertBlock(view, text, cursor) {
	const { state } = view;
	const { doc } = state;
	const { to } = state.selection.main;
	if (state.readOnly || isKept(blockAt(state, to)) || crossesKept(state)) return true;
	const line = doc.lineAt(to);
	const empty = !line.text.trim();
	const space = emptyLinesAround(doc, line.number, line.number);
	// Behind a text: the end of its line and an empty line.
	const before = empty ? space.before : '\n\n';
	const { after } = space;
	const from = empty ? line.from : line.to;
	run(view, {
		changes: { from, to: line.to, insert: `${before}${text}${after}` },
		selection: { anchor: from + before.length + cursor },
	});
	return true;
}

export const horizontalLine = (view) => insertBlock(view, '---', 3);
/** A header row, the line below it and one row; the cursor stands in the first cell. */
export const table = (view) => insertBlock(view, '|  |  |\n| --- | --- |\n|  |  |', 2);

export function toggleTask(view) {
	const { state } = view;
	const line = state.doc.lineAt(state.selection.main.from);
	const item = itemOf(line.text);
	if (state.readOnly || !item?.task) return true;
	const letter = line.from + line.text.lastIndexOf('[', item.prefix) + 1;
	const insert = state.sliceDoc(letter, letter + 1) === ' ' ? 'x' : ' ';
	view.dispatch({
		changes: { from: letter, to: letter + 1, insert },
		annotations: tickOutsideHistory(state, letter),
		userEvent: 'input.toggle',
	});
	return true;
}
