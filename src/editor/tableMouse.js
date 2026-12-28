/**
 * The mouse in drawn tables: a click puts the cursor at the letter under it, dragging selects from
 * there. The table stays drawn until the button is released, see `mouse.js`.
 */
import { EditorSelection } from '@codemirror/state';
import { EditorView, ViewPlugin } from '@codemirror/view';
import { editing } from './drawnBlocks.js';
import { mouseHeld } from './mouse.js';
import { hasDrawnTable, letterAt, placeOfCell, placeOfLetter } from './tables.js';

const CELL = '.cm-table th, .cm-table td';
const SELECTED = 'table-selection';
/** Between the clicks of a double click the mouse can move this far. */
const STILL = 5;

const within = (value, low, high) => Math.max(low, Math.min(value, high));

/** The one of these that is nearest to the point, by height first. */
function nearest(boxes, x, y) {
	const distance = (box) => [
		Math.max(box.top - y, y - box.bottom, 0),
		Math.max(box.left - x, x - box.right, 0),
	];
	let best;
	for (const item of boxes) {
		const [down, across] = distance(item.box);
		if (!best || down < best.down || (down === best.down && across < best.across)) best = { ...item, down, across };
	}
	return best;
}

const boxed = (elements) => [...elements].map((element) => ({ element, box: element.getBoundingClientRect() }));

function* textsOf(element) {
	const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) yield walker.currentNode;
}

/** The place in a cell nearest to the point, counted from the start of the table. */
function placeInCell(cell, x, y) {
	const caretAt = (left, top) => {
		const caret = cell.ownerDocument.caretPositionFromPoint(left, top);
		return caret && cell.contains(caret.offsetNode) ? placeOfLetter(caret.offsetNode, caret.offset) : undefined;
	};
	const pieces = [];
	for (const node of textsOf(cell)) {
		const range = cell.ownerDocument.createRange();
		range.selectNode(node);
		for (const box of range.getClientRects()) pieces.push({ box });
	}
	const piece = nearest(pieces, x, y)?.box;
	if (!piece) return placeOfCell(cell);
	const top = within(y, piece.top + 1, piece.bottom - 1);
	return caretAt(within(x, piece.left, piece.right - 0.5), top) ?? placeOfCell(cell);
}

/** The place in the text under the mouse, and the side of it on which the cursor stands. */
function placeAt(view, event) {
	const visible = view.scrollDOM.getBoundingClientRect();
	const x = within(event.clientX, visible.left, visible.right - 1);
	const y = within(event.clientY, visible.top, visible.bottom - 1);
	const under = view.dom.ownerDocument.elementFromPoint(x, y)?.closest(CELL);
	const table =
		under?.closest('.cm-table') ??
		boxed(view.contentDOM.querySelectorAll('.cm-table')).find(({ box }) => y >= box.top && y <= box.bottom)?.element;
	if (!table) return view.posAndSideAtCoords({ x: event.clientX, y: event.clientY }, false);
	const cell = under ?? nearest(boxed(nearest(boxed(table.querySelectorAll('tr')), x, y).element.children), x, y).element;
	// While the button is down, a change from outside can make the drawing older than the text.
	return { pos: Math.min(view.posAtDOM(table) + placeInCell(cell, x, y), view.state.doc.length), assoc: 0 };
}

/** What a single, double or triple click at this place selects. */
function clicked(state, { pos, assoc }, clicks) {
	if (clicks === 1) return EditorSelection.cursor(pos, assoc);
	if (clicks === 2) return state.wordAt(pos) ?? EditorSelection.cursor(pos, assoc);
	const line = state.doc.lineAt(pos);
	return EditorSelection.range(line.from, line.to);
}

/** Colours the selected letters of drawn tables; changes no element of the page. */
function colour(view) {
	const { from, to } = view.state.selection.main;
	const ranges = [];
	if (from < to) {
		for (const table of view.contentDOM.querySelectorAll('.cm-table')) {
			const start = view.posAtDOM(table);
			let range;
			for (const node of textsOf(table)) {
				const first = letterAt(node, from - start);
				const last = letterAt(node, to - start);
				if (first === last) continue;
				if (!range) {
					range = view.dom.ownerDocument.createRange();
					range.setStart(node, first);
				}
				range.setEnd(node, last);
			}
			if (range) ranges.push(range);
		}
	}
	if (ranges.length) CSS.highlights.set(SELECTED, new window.Highlight(...ranges));
	else CSS.highlights.delete(SELECTED);
}

/** Brings the line of this place to the height of the mouse. */
export function lineToMouse(view, pos, mouseY) {
	const visible = view.scrollDOM.getBoundingClientRect();
	const line = view.coordsAtPos(pos);
	const height = line ? line.bottom - line.top : view.defaultLineHeight;
	const yMargin = within(mouseY, visible.top, visible.bottom) - visible.top - height / 2;
	view.dispatch({ effects: EditorView.scrollIntoView(pos, { y: 'start', yMargin }) });
}

export function stop(event) {
	event.preventDefault();
	event.stopPropagation();
}

/** Whether this is a drawing in the text, such as the box of a task, but not a cell of a table. */
const onDrawing = (view, target) =>
	view.contentDOM.contains(target) && !!target.closest('[contenteditable="false"]') && !target.closest(CELL);

const tableMouseState = ViewPlugin.fromClass(
	class {
		constructor(view) {
			this.dom = view.dom;
			/** The place of the first press of a double click, when it was in a drawn table. */
			this.kept = undefined;
			/** Where the mouse is with its button down, when it was pressed in a drawn table. */
			this.end = undefined;
			/** Whether the press belonged to the table, although something else is under the mouse now. */
			this.taken = false;
			this.press = (event) => {
				this.taken = false;
				if (event.button !== 0) return;
				if (event.detail <= 1) this.kept = undefined;
				if (!this.kept || !onDrawing(view, event.target)) return;
				// The text has moved under the mouse, and a drawing would keep the press for itself.
				this.taken = true;
				stop(event);
				view.dispatch({ selection: clicked(view.state, this.kept, event.detail), userEvent: 'select.pointer' });
			};
			this.click = (event) => {
				// A click by a key or a screen reader has no count of presses.
				if (this.taken && event.detail > 0) stop(event);
			};
			// Before all others: also a press that never reaches CodeMirror, such as one beside a table.
			this.dom.addEventListener('mousedown', this.press, true);
			this.dom.addEventListener('click', this.click, true);
		}
		update(update) {
			if (!update.docChanged) return;
			this.kept = undefined;
			if (this.end) this.end = { ...this.end, pos: update.changes.mapPos(this.end.pos) };
		}
		destroy() {
			this.dom.removeEventListener('mousedown', this.press, true);
			this.dom.removeEventListener('click', this.click, true);
			if (window.Highlight) CSS.highlights.delete(SELECTED);
		}
	}
);

const mouseSelection = EditorView.mouseSelectionStyle.of((view, event) => {
	if (event.button !== 0 || !hasDrawnTable(view.state) && event.detail <= 1) return null;
	const state = view.plugin(tableMouseState);
	const inTable = !!event.target.closest(CELL);
	const again = event.detail > 1 ? state.kept : undefined;
	if (event.detail > 1 && !again && !inTable) return null;
	let start = again ?? placeAt(view, event);
	let end = start;
	let last = event;
	let moved = false;
	let before = view.state.selection;
	if (inTable) {
		// Else the browser would drag the text of a selection that is left from before.
		event.preventDefault();
		state.kept = start;
		state.end = { pos: start.pos, y: event.clientY };
		// The editor learns of its focus only a moment later; the release can come before that.
		view.dispatch({ effects: editing.of(true) });
	}
	return {
		update(update) {
			if (!update.docChanged) return;
			const map = (place) => ({ ...place, pos: update.changes.mapPos(place.pos) });
			start = map(start);
			end = map(end);
			before = before.map(update.changes);
		},
		get(now, extend) {
			if (Math.hypot(now.clientX - event.clientX, now.clientY - event.clientY) > (again ? STILL : 0)) moved = true;
			// After the release the last event is asked for again, but the text has moved under it.
			if (moved && (now !== last || view.state.field(mouseHeld))) end = placeAt(view, now);
			last = now;
			if (state.end) state.end = { pos: end.pos, y: now.clientY };
			const range = clicked(view.state, end, event.detail);
			if (extend) return before.replaceRange(before.main.extend(range.from, range.to, range.assoc));
			if (start.pos === end.pos) return EditorSelection.create([range]);
			const from = clicked(view.state, start, event.detail);
			return EditorSelection.create([
				end.pos < start.pos
					? EditorSelection.range(Math.max(from.to, range.to), Math.min(from.from, range.from), range.assoc)
					: EditorSelection.range(Math.min(from.from, range.from), Math.max(from.to, range.to), range.assoc),
			]);
		},
	};
});

/** The other buttons, and a finger: the cursor goes to the letter, and nothing is dragged. */
const otherPresses = EditorView.domEventHandlers({
	mousedown(event, view) {
		if (!event.target.closest(CELL)) return false;
		if (event.button === 0 && !event.sourceCapabilities?.firesTouchEvents) return false;
		const { pos } = placeAt(view, event);
		view.focus();
		view.dispatch({ selection: { anchor: pos }, effects: editing.of(true) });
		if (view.state.field(mouseHeld)) view.plugin(tableMouseState).end = { pos, y: event.clientY };
		else lineToMouse(view, pos, event.clientY);
		return true;
	},
});

const released = EditorView.updateListener.of(({ view, startState, state }) => {
	const held = state.field(mouseHeld);
	if (!held && !startState.field(mouseHeld)) return;
	if (window.Highlight) {
		if (held) colour(view);
		else CSS.highlights.delete(SELECTED);
	}
	const plugin = view.plugin(tableMouseState);
	if (held || !plugin.end) return;
	const { pos, y } = plugin.end;
	plugin.end = undefined;
	lineToMouse(view, pos, y);
});

/** For `styles.css`. */
const heldClass = EditorView.editorAttributes.compute([mouseHeld], (state) =>
	state.field(mouseHeld) ? { class: 'cm-mouse-held' } : {}
);

export const tableMouse = [tableMouseState, heldClass, mouseSelection, otherPresses, released];
