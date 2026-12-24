/**
 * Draws tables. A table takes several lines, and CodeMirror accepts such a drawing only for the whole
 * document, so this is a part of its own.
 */
import { syntaxTree } from '@codemirror/language';
import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, keymap, WidgetType } from '@codemirror/view';
import { mouseHeld } from './mouse.js';

const focusChanged = StateEffect.define();

/** The classes of the formatting inside a cell, and the names of the signs that are not shown. */
const FORMATS = {
	StrongEmphasis: 'cm-strong',
	Emphasis: 'cm-emphasis',
	Strikethrough: 'cm-strike',
	InlineCode: 'cm-code',
	Link: 'cm-link',
};
const SIGNS = new Set(['EmphasisMark', 'StrikethroughMark', 'CodeMark']);

/** The cells of one line of a table: their text and where it is in the line. */
function cellsOf(line) {
	const borders = [-1];
	for (let i = 0; i < line.length; i++) {
		if (line[i] === '\\') i++;
		else if (line[i] === '|') borders.push(i);
	}
	borders.push(line.length);
	const cells = [];
	for (let i = 1; i < borders.length; i++) {
		const from = borders[i - 1] + 1;
		const text = line.slice(from, borders[i]);
		const start = from + text.length - text.trimStart().length;
		cells.push({ from: start, to: from + text.trimEnd().length, empty: !text.trim(), at: from });
	}
	// The bars at both ends are optional; nothing but space stands outside them.
	if (cells.length > 1 && cells[0].empty && line.trimStart().startsWith('|')) cells.shift();
	if (cells.length > 1 && cells[cells.length - 1].empty && line.trimEnd().endsWith('|')) cells.pop();
	return cells;
}

const alignmentOf = (delimiter) =>
	delimiter.endsWith(':') ? (delimiter.startsWith(':') ? 'center' : 'right') : 'left';

/** Puts the text between `from` and `to` into `into`, formatted as the nodes inside say. Text nodes only. */
function write(into, state, from, to, nodes) {
	let done = from;
	const plain = (until) => {
		if (until > done) into.append(document.createTextNode(state.sliceDoc(done, until).replaceAll('\\|', '|')));
		done = Math.max(done, until);
	};
	for (const node of nodes) {
		if (node.from < from || node.to > to) continue;
		const className = FORMATS[node.name];
		if (!className) continue;
		const marks = node.getChildren('LinkMark');
		// Without an address the brackets are text.
		if (node.name === 'Link' && !node.getChild('URL')) continue;
		plain(node.from);
		const span = document.createElement('span');
		span.className = className;
		const children = [];
		for (let child = node.firstChild; child; child = child.nextSibling) children.push(child);
		const signs = children.filter((child) => SIGNS.has(child.name));
		const inner =
			node.name === 'Link'
				? [marks[0].to, marks[1].from]
				: [signs[0]?.to ?? node.from, signs[signs.length - 1]?.from ?? node.to];
		write(span, state, inner[0], inner[1], children);
		into.append(span);
		done = node.to;
	}
	plain(to);
}

/**
 * Puts the cursor into a drawn table and shows its source at once. The editor reports its new focus
 * only a moment later; a key pressed before that would be typed behind the table.
 */
function editAt(view, anchor) {
	view.focus();
	view.dispatch({ selection: { anchor }, effects: focusChanged.of(true) });
}

class Table extends WidgetType {
	/** `rows` hold, for each cell, the element's content and the place of the cell in the source. */
	constructor(source, rows, alignments) {
		super();
		this.source = source;
		this.rows = rows;
		this.alignments = alignments;
	}
	eq(other) {
		return other.source === this.source;
	}
	toDOM(view) {
		const box = document.createElement('div');
		box.className = 'cm-table';
		try {
			const table = document.createElement('table');
			this.rows.forEach((cells, number) => {
				const row = document.createElement('tr');
				this.alignments.forEach((alignment, column) => {
					const cell = document.createElement(number === 0 ? 'th' : 'td');
					cell.style.textAlign = alignment;
					const content = cells[column];
					if (content) {
						cell.append(content.content.cloneNode(true));
						cell.addEventListener('mousedown', (event) => {
							event.preventDefault();
							editAt(view, view.posAtDOM(box) + content.cursor);
						});
					}
					row.append(cell);
				});
				table.append(row);
			});
			box.append(table);
		} catch {
			// The source instead; without the error object, which could hold document text.
			console.error('Graspmark: a table could not be drawn');
			box.textContent = this.source;
			box.className = 'cm-table-failed';
			box.addEventListener('mousedown', (event) => {
				event.preventDefault();
				editAt(view, view.posAtDOM(box));
			});
		}
		return box;
	}
	ignoreEvent() {
		return true;
	}
}

function tableOf(state, node, from, to) {
	const lines = state.sliceDoc(from, to).split('\n');
	const alignments = cellsOf(lines[1]).map((cell) => alignmentOf(lines[1].slice(cell.from, cell.to)));
	const cellNodes = [];
	for (let row = node.firstChild; row; row = row.nextSibling) {
		cellNodes.push(...row.getChildren('TableCell'));
	}
	const rows = [];
	let lineStart = from;
	lines.forEach((line, number) => {
		if (number !== 1) {
			rows.push(
				cellsOf(line).map((cell) => {
					const content = document.createDocumentFragment();
					const found = cellNodes.find((n) => n.from >= lineStart + cell.at && n.to <= lineStart + line.length);
					if (!cell.empty && found) {
						const children = [];
						for (let child = found.firstChild; child; child = child.nextSibling) children.push(child);
						write(content, state, lineStart + cell.from, lineStart + cell.to, children);
					}
					// Behind the text of the cell; in an empty one behind the space after the bar.
					const cursor = cell.empty ? Math.min(cell.at + 1, line.length) : cell.to;
					return { content, cursor: lineStart + cursor - from };
				})
			);
		}
		lineStart += line.length + 1;
	});
	return new Table(state.sliceDoc(from, to), rows, alignments);
}

function draw(state, focused) {
	const drawn = [];
	syntaxTree(state).iterate({
		enter: (node) => {
			if (node.name === 'Document') return true;
			// Tables inside lists and quotes are not at this level, and show as source.
			if (node.name !== 'Table') return false;
			const from = state.doc.lineAt(node.from).from;
			const to = state.doc.lineAt(node.to).to;
			if (focused && state.selection.ranges.some((range) => range.from <= to && range.to >= from)) return false;
			try {
				const widget = tableOf(state, node.node, from, to);
				drawn.push(Decoration.replace({ widget, block: true }).range(from, to));
			} catch {
				// Dropping the whole drawing keeps the user's keystroke, which an error here would lose.
				console.error('Graspmark: a table could not be drawn');
			}
			return false;
		},
	});
	return Decoration.set(drawn);
}

const tables = StateField.define({
	create: (state) => ({ focused: false, decorations: draw(state, false) }),
	update(value, transaction) {
		let { focused } = value;
		for (const effect of transaction.effects) if (effect.is(focusChanged)) focused = effect.value;
		if (transaction.state.field(mouseHeld)) {
			return { focused, decorations: value.decorations.map(transaction.changes) };
		}
		const changed =
			transaction.startState.field(mouseHeld) ||
			focused !== value.focused ||
			transaction.docChanged ||
			transaction.selection ||
			syntaxTree(transaction.startState) !== syntaxTree(transaction.state);
		return changed ? { focused, decorations: draw(transaction.state, focused) } : value;
	},
	provide: (field) => EditorView.decorations.from(field, (value) => value.decorations),
});

/** Whether the lines from `from` to `to` are drawn as a table. */
export function drawnTableAt(state, from) {
	let found = false;
	state.field(tables).decorations.between(from, from, () => {
		found = true;
	});
	return found;
}

/** The arrow keys go into a drawn table instead of over it. */
function into(forward, move) {
	return (view) => {
		const range = view.state.selection.main;
		if (!range.empty) return false;
		const target = move(view, range, forward).head;
		let at;
		view.state.field(tables).decorations.between(0, view.state.doc.length, (from, to) => {
			if (forward && from > range.head && from <= Math.max(target, range.head + 1)) at ??= from;
			if (!forward && to < range.head && to >= Math.min(target, range.head - 1)) {
				at = view.state.doc.lineAt(to).from;
			}
		});
		if (at === undefined) return false;
		view.dispatch({ selection: { anchor: at }, scrollIntoView: true, userEvent: 'select' });
		return true;
	};
}

const vertically = (view, range, forward) => view.moveVertically(range, forward);
const byCharacter = (view, range, forward) => view.moveByChar(range, forward);

export const drawnTables = [
	tables,
	EditorView.focusChangeEffect.of((_state, focusing) => focusChanged.of(focusing)),
	keymap.of(
		[
			['ArrowDown', true, vertically],
			['ArrowUp', false, vertically],
			['ArrowRight', true, byCharacter],
			['ArrowLeft', false, byCharacter],
		].map(([key, forward, move]) => ({ key, run: into(forward, move), stopPropagation: true }))
	),
];
