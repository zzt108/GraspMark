/** Draws headings, bold, lists, quotes, code blocks and so on over the text. The text never changes. */
import { forceParsing, syntaxTree } from '@codemirror/language';
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view';
import { SEND_SIGN } from '../doneBox.ts';
import { doneBox, tickOutsideHistory } from './doneBox.js';
import { images, redraw } from './images.js';
import { mouseHeld } from './mouse.js';

/** The longest the parsing of a whole document may take when it is loaded. */
const PARSE_LIMIT_MS = 100;
/** The width of one list level. */
const LEVEL_EM = 1.6;

const hidden = Decoration.replace({});
const marked = (className) => Decoration.mark({ class: className });
const onLine = (className, style) =>
	Decoration.line({ attributes: style ? { class: className, style } : { class: className } });

/** Stands for the indent and the sign of a list item. */
class ItemSign extends WidgetType {
	/** `checked` is `undefined` for an item without a checkbox. */
	constructor(sign, depth, checked) {
		super();
		this.sign = sign;
		this.depth = depth;
		this.checked = checked;
	}
	eq(other) {
		return other.sign === this.sign && other.depth === this.depth && other.checked === this.checked;
	}
	toDOM(view) {
		const box = document.createElement('span');
		box.className = 'cm-item-sign';
		box.style.width = `${this.depth * LEVEL_EM}em`;
		if (this.checked === undefined) {
			box.textContent = this.sign;
			return box;
		}
		const checkbox = document.createElement('input');
		checkbox.type = 'checkbox';
		checkbox.checked = this.checked;
		checkbox.addEventListener('mousedown', (event) => event.preventDefault());
		checkbox.addEventListener('click', (event) => {
			// The text decides what the box shows; a new drawing follows from its change.
			event.preventDefault();
			toggleTask(view, view.posAtDOM(box));
		});
		box.append(checkbox);
		return box;
	}
	ignoreEvent() {
		return true;
	}
}

class Rule extends WidgetType {
	eq() {
		return true;
	}
	toDOM() {
		const line = document.createElement('span');
		line.className = 'cm-rule';
		return line;
	}
}

/** Changes only the letter between the brackets of the task at or behind `at` in its line. */
function toggleTask(view, at) {
	if (view.state.readOnly) return;
	const line = view.state.doc.lineAt(at);
	const found = /\[([ xX])\]/.exec(line.text.slice(at - line.from));
	if (!found) return;
	const letter = at + found.index + 1;
	view.dispatch({
		changes: { from: letter, to: letter + 1, insert: found[1] === ' ' ? 'x' : ' ' },
		annotations: tickOutsideHistory(view.state, letter),
		userEvent: 'input.toggle',
	});
}

/** The end of a front matter block at the start of the document, or 0. */
export function frontMatterEnd(doc) {
	if (doc.line(1).text !== '---') return 0;
	for (let number = 2; number <= doc.lines; number++) {
		const line = doc.line(number);
		if (/^(---|\.\.\.)\s*$/.test(line.text)) return line.to;
	}
	return 0;
}

const labelOf = (text) => text.replace(/^\[|\]$/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

/** The labels that the document defines, by syntax tree: only a new tree can define others. */
const definitions = new WeakMap();
function definedLabels(state, tree) {
	let labels = definitions.get(tree);
	if (labels) return labels;
	labels = new Set();
	tree.iterate({
		enter: (node) => {
			if (node.name === 'LinkReference') {
				const label = node.node.getChild('LinkLabel');
				if (label) labels.add(labelOf(state.sliceDoc(label.from, label.to)));
			}
			// Definitions are blocks; no need to look into text.
			return !/^(Paragraph|ATXHeading|SetextHeading|FencedCode|CodeBlock|Table)/.test(node.name);
		},
	});
	definitions.set(tree, labels);
	return labels;
}

/** What one run of the drawing collects, and what the functions below read. */
class Drawing {
	constructor(view) {
		this.state = view.state;
		this.focused = view.hasFocus;
		this.tree = syntaxTree(view.state);
		this.images = view.state.facet(images);
		this.ranges = [];
		/** The list item of each line that is part of one; an inner item replaces an outer one. */
		this.itemLines = new Map();
	}
	touched(from, to) {
		return this.focused && this.state.selection.ranges.some((range) => range.from <= to && range.to >= from);
	}
	/**
	 * Whether the cursor or an end of the selection stands inside the range, not at one of its ends. A
	 * hidden sign around it would leave it nowhere to show, and typed letters would come out in reverse.
	 */
	inside(from, to) {
		const within = (at) => at > from && at < to;
		return this.focused && this.state.selection.ranges.some(({ anchor, head }) => within(anchor) || within(head));
	}
	lineTouched(at) {
		const line = this.state.doc.lineAt(at);
		return this.touched(line.from, line.to);
	}
	add(decoration, from, to = from) {
		this.ranges.push(decoration.range(from, to));
	}
	/** Every line of the range. */
	lines(from, to, decoration) {
		const { doc } = this.state;
		for (let line = doc.lineAt(from); ; line = doc.line(line.number + 1)) {
			this.add(decoration, line.from);
			if (line.to >= to) return;
		}
	}
	/** Where the sign ends, with the one space that belongs to it. */
	behindSpace(at) {
		return this.state.sliceDoc(at, at + 1) === ' ' ? at + 1 : at;
	}
}

/** Hides the signs of an element inside a line unless the cursor touches the element. */
function inline(className, markName) {
	return (drawing, node) => {
		drawing.add(marked(className), node.from, node.to);
		if (drawing.touched(node.from, node.to)) return;
		for (const mark of node.node.getChildren(markName)) drawing.add(hidden, mark.from, mark.to);
	};
}

function link(drawing, node) {
	const { state } = drawing;
	const marks = node.node.getChildren('LinkMark');
	if (marks.length < 2) return;
	const [open, close] = marks;
	const text = state.sliceDoc(open.to, close.from);
	// A footnote shows as source.
	if (text.startsWith('^')) {
		drawing.add(marked('cm-quiet'), node.from, node.to);
		return;
	}
	if (!node.node.getChild('URL') && marks.length < 3) {
		const label = node.node.getChild('LinkLabel');
		const wanted = label && label.to - label.from > 2 ? state.sliceDoc(label.from, label.to) : text;
		// Without an address and a definition it is plain text, such as `[!NOTE]` or `[[page]]`.
		if (!definedLabels(state, drawing.tree).has(labelOf(wanted))) return;
	}
	if (close.from === open.to) return;
	drawing.add(marked('cm-link'), open.to, close.from);
	if (drawing.touched(node.from, node.to)) return;
	drawing.add(hidden, open.from, open.to);
	// The address and title can go over several lines; a drawing over text cannot.
	if (state.doc.lineAt(close.from).number === state.doc.lineAt(node.to).number) {
		drawing.add(hidden, close.from, node.to);
	}
}

function atxHeading(level) {
	return (drawing, node) => {
		drawing.add(onLine(`cm-heading cm-h${level}`), drawing.state.doc.lineAt(node.from).from);
		if (drawing.lineTouched(node.from)) return;
		const [opening, ...closing] = node.node.getChildren('HeaderMark');
		drawing.add(hidden, opening.from, drawing.behindSpace(opening.to));
		for (const mark of closing) drawing.add(hidden, mark.from, mark.to);
	};
}

function setextHeading(level) {
	return (drawing, node) => {
		const underline = node.node.getChild('HeaderMark');
		drawing.lines(node.from, underline.from - 1, onLine(`cm-heading cm-h${level}`));
		if (drawing.touched(drawing.state.doc.lineAt(node.from).from, node.to)) return;
		drawing.add(hidden, underline.from, underline.to);
	};
}

function quoteMark(drawing, node) {
	drawing.add(onLine('cm-quote'), drawing.state.doc.lineAt(node.from).from);
	if (!drawing.lineTouched(node.from)) drawing.add(hidden, node.from, drawing.behindSpace(node.to));
}

function fencedCode(drawing, node) {
	drawing.lines(node.from, node.to, onLine('cm-codeblock'));
	if (drawing.touched(node.from, node.to)) return;
	for (const child of [...node.node.getChildren('CodeMark'), ...node.node.getChildren('CodeInfo')]) {
		drawing.add(hidden, child.from, child.to);
	}
}

function codeBlock(drawing, node) {
	drawing.lines(node.from, node.to, onLine('cm-codeblock'));
}

function horizontalRule(drawing, node) {
	if (!drawing.lineTouched(node.from)) drawing.add(Decoration.replace({ widget: new Rule() }), node.from, node.to);
}

function listItem(drawing, node) {
	const { state } = drawing;
	const item = node.node;
	const mark = item.getChild('ListMark');
	if (!mark) return;
	let depth = 0;
	for (let parent = item; parent; parent = parent.parent) if (parent.name === 'ListItem') depth++;

	const line = state.doc.lineAt(node.from);
	const before = state.sliceDoc(line.from, mark.from);
	// The indent in front of the sign, without the space that belongs to a quote sign.
	let from = mark.from - (/[ \t]*$/.exec(before)[0].length);
	if (from > line.from && state.sliceDoc(from - 1, from) === '>') from = drawing.behindSpace(from);
	const task = item.getChild('Task')?.getChild('TaskMarker');
	const to = drawing.behindSpace(task ? task.to : mark.to);
	const sign = item.parent.name === 'OrderedList' ? state.sliceDoc(mark.from, mark.to) : '\u2022';
	const checked = task ? state.sliceDoc(task.from, task.to) !== '[ ]' : undefined;
	if (!drawing.inside(from, to)) {
		drawing.add(Decoration.replace({ widget: new ItemSign(sign, depth, checked) }), from, to);
	}

	const column = mark.to + 1 - line.from;
	for (let next = line; ; next = state.doc.line(next.number + 1)) {
		drawing.itemLines.set(next.from, { depth, column, first: next.number === line.number, text: next.text });
		if (next.to >= node.to) break;
	}
}

/** The indent of the list lines, so that wrapped lines start below the text of their item. */
function itemLines(drawing) {
	for (const [from, { depth, column, first, text }] of drawing.itemLines) {
		const width = `${depth * LEVEL_EM}em`;
		const style = first ? `padding-left: ${width}; text-indent: -${width}` : `padding-left: ${width}`;
		drawing.add(onLine('cm-item', style), from);
		if (first) continue;
		const indent = Math.min(/^[ \t]*/.exec(text)[0].length, column);
		if (indent > 0 && !drawing.inside(from, from + indent)) drawing.add(hidden, from, from + indent);
	}
}

const quiet = (drawing, node) => {
	drawing.add(marked('cm-quiet'), node.from, node.to);
	return false;
};

/** The sign of the done box says something to programs only. */
function comment(drawing, node) {
	const box = drawing.state.field(doneBox, false);
	if (box?.sign !== node.from || drawing.touched(node.from, node.to)) return quiet(drawing, node);
	drawing.add(hidden, node.from, node.from + SEND_SIGN.length);
	return false;
}

/** An address as Markdown means it: an escaped sign stands for itself, and `&amp;` for `&`. */
const meant = (text) =>
	text.replace(/\\([!-/:-@[-`{-~])|&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z][\da-z]{1,31});/gi, (all, sign) => {
		if (sign) return sign;
		// The browser knows the names. The text of a `textarea` is never read as HTML elements.
		const reader = document.createElement('textarea');
		reader.innerHTML = all;
		return reader.value;
	});

/** The cursor in the image shows its Markdown, and so does everything that is not drawn. */
function image(drawing, node) {
	const { state } = drawing;
	const { from, to } = node;
	const [open, close] = node.node.getChildren('LinkMark');
	// The description can hold an address too.
	const address = node.node.getChildren('URL').find((url) => close && url.from > close.from);
	const oneLine = state.doc.lineAt(from).to >= to;
	if (!address || !oneLine || drawing.touched(from, to)) return quiet(drawing, node);
	const widget = drawing.images.widget(
		meant(state.sliceDoc(address.from, address.to).replace(/^<|>$/g, '')),
		state.sliceDoc(open.to, close.from)
	);
	if (!widget) return quiet(drawing, node);
	drawing.add(Decoration.replace({ widget }), from, to);
	return false;
}

/** A drawn table hides its source; what shows as source stays unformatted. */
function table(drawing, node) {
	const { doc } = drawing.state;
	const from = doc.lineAt(node.from).from;
	const to = doc.lineAt(node.to).to;
	if (node.node.parent.name !== 'Document') return quiet(drawing, node);
	drawing.lines(from, to, onLine('cm-table-source'));
	return false;
}

/** One function for each kind of element, by the name of its node. Returns `false` to skip the inside. */
const elements = {
	StrongEmphasis: inline('cm-strong', 'EmphasisMark'),
	Emphasis: inline('cm-emphasis', 'EmphasisMark'),
	Strikethrough: inline('cm-strike', 'StrikethroughMark'),
	InlineCode: inline('cm-code', 'CodeMark'),
	Link: link,
	ATXHeading1: atxHeading(1),
	ATXHeading2: atxHeading(2),
	ATXHeading3: atxHeading(3),
	ATXHeading4: atxHeading(4),
	ATXHeading5: atxHeading(5),
	ATXHeading6: atxHeading(6),
	SetextHeading1: setextHeading(1),
	SetextHeading2: setextHeading(2),
	QuoteMark: quoteMark,
	FencedCode: fencedCode,
	CodeBlock: codeBlock,
	HorizontalRule: horizontalRule,
	ListItem: listItem,
	Image: image,
	HTMLBlock: quiet,
	HTMLTag: quiet,
	Comment: comment,
	CommentBlock: quiet,
	LinkReference: quiet,
	Table: table,
};

/** A drawing that fails leaves its element as source. The line says nothing about the document. */
function attempt(drawing, draw, node) {
	const before = drawing.ranges.length;
	try {
		return draw(drawing, node);
	} catch {
		drawing.ranges.length = before;
		console.error('Graspmark: part of the text could not be drawn');
		return undefined;
	}
}

/** Only the visible part is drawn. */
function draw(view) {
	try {
		const drawing = new Drawing(view);
		const { doc } = view.state;
		const frontMatter = frontMatterEnd(doc);
		if (frontMatter > 0) drawing.lines(0, frontMatter, onLine('cm-quiet'));
		for (const { from, to } of view.visibleRanges) {
			drawing.tree.iterate({
				from,
				to,
				enter: (node) => {
					// The parser does not know front matter; what it finds there is wrong.
					if (node.from < frontMatter && node.name !== 'Document') return node.to > frontMatter;
					const element = elements[node.name];
					return element ? attempt(drawing, element, node) : undefined;
				},
			});
		}
		attempt(drawing, itemLines);
		return Decoration.set(drawing.ranges, true);
	} catch {
		console.error('Graspmark: the text could not be drawn');
		return Decoration.none;
	}
}

const drawn = ViewPlugin.fromClass(
	class {
		constructor(view) {
			this.decorations = draw(view);
		}
		update(update) {
			// While the mouse button is down the text must not move under the mouse.
			if (update.state.field(mouseHeld)) {
				this.decorations = this.decorations.map(update.changes);
				return;
			}
			const changed =
				update.startState.field(mouseHeld) ||
				update.docChanged ||
				update.viewportChanged ||
				update.selectionSet ||
				update.focusChanged ||
				update.transactions.some((t) => t.effects.some((effect) => effect.is(redraw))) ||
				syntaxTree(update.startState) !== syntaxTree(update.state);
			if (changed) this.decorations = draw(update.view);
		}
		destroy() {
			this.decorations = Decoration.none;
		}
	},
	{ decorations: (plugin) => plugin.decorations }
);

export const preview = [
	drawn,
	// CodeMirror's own handler would log the error, which can hold document text.
	EditorView.exceptionSink.of(() => console.error('Graspmark: the editor failed')),
];

/** For a document that was just loaded, so that nothing far down shows as source first. */
export function parseWholly(view) {
	forceParsing(view, view.state.doc.length, PARSE_LIMIT_MS);
}
