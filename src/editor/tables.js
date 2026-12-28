/**
 * Draws tables. A table takes several lines, and CodeMirror accepts such a drawing only for the whole
 * document, so this is a part of its own.
 */
import { syntaxTree } from '@codemirror/language';
import { StateField } from '@codemirror/state';
import { Decoration, EditorView, WidgetType } from '@codemirror/view';
import { drawings, drawsAgain, editing, sourceShows } from './drawnBlocks.js';
import { bareAddress, hasOwnAddress, isFootnote, linkAddress, linkAttributes } from './links.js';

/** For each text of a drawn table: where it begins, counted from the start of the table, and its source. */
const texts = new WeakMap();
/** For each cell: the place of the cursor when the cell has no text. */
const cellPlaces = new WeakMap();

/** The length in the source of the first `letters` letters: a bar is written as `\|`. */
function sourceLength(source, letters) {
	let length = 0;
	for (let i = 0; i < letters; i++) length += source.startsWith('\\|', length) ? 2 : 1;
	return length;
}

/** The place in front of a letter of a drawn text, counted from the start of the table. */
export function placeOfLetter(node, letters) {
	const text = texts.get(node);
	return text && text.at + sourceLength(text.source, letters);
}

/** How many letters of a drawn text begin before this place, counted from the start of the table. */
export function letterAt(node, place) {
	const { at, source } = texts.get(node);
	if (place <= at) return 0;
	if (place >= at + source.length) return node.data.length;
	let letters = 0;
	while (at + sourceLength(source, letters) < place) letters++;
	return letters;
}

export const placeOfCell = (cell) => cellPlaces.get(cell);

/** The classes of the formatting inside a cell, and the names of the signs that are not shown. */
const FORMATS = {
	StrongEmphasis: 'cm-strong',
	Emphasis: 'cm-emphasis',
	Strikethrough: 'cm-strike',
	InlineCode: 'cm-code',
	Link: 'cm-link',
	URL: 'cm-link',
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

/** The nodes that can be drawn. Brackets that make no link and `<` and `>` are text, the address between them is a link. */
function* drawable(state, nodes) {
	for (const node of nodes) {
		if (node.name === 'Autolink') yield* childrenOf(node);
		else if (node.name !== 'Link') yield node;
		else if (isFootnote(state, node)) continue;
		else if (hasOwnAddress(node)) yield node;
		// With a defined label it is a link, which shows as source here; the address in its text is that of the link.
		else if (linkAddress(state, node) === undefined) yield* childrenOf(node);
	}
}

function childrenOf(node) {
	const children = [];
	for (let child = node.firstChild; child; child = child.nextSibling) children.push(child);
	return children;
}

/** The place of the text of a formatted element, without its signs. */
function innerOf(node, children) {
	if (node.name === 'URL') return [node.from, node.to];
	const signs = children.filter((child) => SIGNS.has(child.name));
	if (node.name !== 'Link') return [signs[0]?.to ?? node.from, signs[signs.length - 1]?.from ?? node.to];
	const [open, close] = node.getChildren('LinkMark');
	return [open.to, close.from];
}

/**
 * Puts the text between `from` and `to` into `into`, formatted as the nodes inside say. Text nodes only.
 * `found.sources` gets the source of each and where it begins, `found.addresses` where the links lead.
 */
function write(into, state, from, to, nodes, found, isInLink = false) {
	let done = from;
	const plain = (until) => {
		if (until > done) {
			const source = state.sliceDoc(done, until);
			found.sources.push({ at: done, source });
			into.append(document.createTextNode(source.replaceAll('\\|', '|')));
		}
		done = Math.max(done, until);
	};
	for (const node of drawable(state, nodes)) {
		if (node.from < from || node.to > to) continue;
		const className = FORMATS[node.name];
		// An address in the text of a link belongs to that link.
		if (!className || (isInLink && node.name === 'URL')) continue;
		plain(node.from);
		const span = document.createElement('span');
		span.className = className;
		const isLink = className === FORMATS.Link;
		if (isLink) {
			const address = node.name === 'URL' ? bareAddress(state, node) : linkAddress(state, node);
			for (const [name, value] of Object.entries(linkAttributes(address))) span.setAttribute(name, value);
			found.addresses.push(address);
		}
		const children = childrenOf(node);
		write(span, state, ...innerOf(node, children), children, found, isInLink || isLink);
		into.append(span);
		done = node.to;
	}
	plain(to);
}

/**
 * Puts the cursor into the source of a table that could not be drawn. The editor reports its new focus
 * only a moment later; a key pressed before that would be typed behind the table.
 */
function editAt(view, anchor) {
	view.focus();
	view.dispatch({ selection: { anchor }, effects: editing.of(true) });
}

class Table extends WidgetType {
	/**
	 * `rows` hold the cells of each line and its end. A cell has the element's content, the sources of
	 * its texts and the place of the cursor. All places count from the start of the table. `links` tells apart
	 * two drawings of the same source: a definition outside of the table can change what is a link.
	 */
	constructor(source, rows, alignments, links) {
		super();
		this.source = source;
		this.links = links;
		this.rows = rows;
		this.alignments = alignments;
	}
	eq(other) {
		return other.source === this.source && other.links === this.links;
	}
	toDOM(view) {
		const box = document.createElement('div');
		box.className = 'cm-table';
		try {
			const table = document.createElement('table');
			this.rows.forEach(({ cells, end }, number) => {
				const row = document.createElement('tr');
				this.alignments.forEach((alignment, column) => {
					const cell = document.createElement(number === 0 ? 'th' : 'td');
					cell.style.textAlign = alignment;
					const content = cells[column];
					cellPlaces.set(cell, content ? content.cursor : end);
					if (content) {
						cell.append(content.content.cloneNode(true));
						const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
						for (const source of content.sources) texts.set(walker.nextNode(), source);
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
	/** A press in a cell is CodeMirror's, see `tableMouse.js`; a tap would keep CodeMirror from it. */
	ignoreEvent(event) {
		return event.type !== 'mousedown' || !event.target.closest('.cm-table th, .cm-table td');
	}
}

function tableOf(state, node, from, to) {
	const lines = state.sliceDoc(from, to).split('\n');
	const alignments = cellsOf(lines[1]).map((cell) => alignmentOf(lines[1].slice(cell.from, cell.to)));
	const cellNodes = childrenOf(node).flatMap((row) => row.getChildren('TableCell'));
	const addresses = [];
	const rows = [];
	let lineStart = from;
	lines.forEach((line, number) => {
		if (number !== 1) {
			const cells = cellsOf(line).map((cell) => {
				const content = document.createDocumentFragment();
				const sources = [];
				const found = cellNodes.find((n) => n.from >= lineStart + cell.at && n.to <= lineStart + line.length);
				if (!cell.empty && found) {
					const inside = { sources, addresses };
					write(content, state, lineStart + cell.from, lineStart + cell.to, childrenOf(found), inside);
				}
				// Behind the text of the cell; in an empty one behind the space after the bar.
				const cursor = cell.empty ? Math.min(cell.at + 1, line.length) : cell.to;
				return {
					content,
					sources: sources.map(({ at, source }) => ({ at: at - from, source })),
					cursor: lineStart + cursor - from,
				};
			});
			rows.push({ cells, end: lineStart + line.length - from });
		}
		lineStart += line.length + 1;
	});
	return new Table(state.sliceDoc(from, to), rows, alignments, addresses.join('\n'));
}

function draw(state) {
	const drawn = [];
	syntaxTree(state).iterate({
		enter: (node) => {
			if (node.name === 'Document') return true;
			// Tables inside lists and quotes are not at this level, and show as source.
			if (node.name !== 'Table') return false;
			const from = state.doc.lineAt(node.from).from;
			const to = state.doc.lineAt(node.to).to;
			if (sourceShows(state, from, to)) return false;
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
	create: draw,
	update: (drawn, transaction) =>
		drawsAgain(transaction) ? draw(transaction.state) : drawn.map(transaction.changes),
	provide: (field) => EditorView.decorations.from(field),
});

/** Also of tables outside the window, which are not in the page. */
export const hasDrawnTable = (state) => state.field(tables).size > 0;

/** Whether the lines from `from` to `to` are drawn as a table. */
export function drawnTableAt(state, from) {
	let found = false;
	state.field(tables).between(from, from, () => {
		found = true;
	});
	return found;
}

export const drawnTables = [tables, drawings.of(tables)];
