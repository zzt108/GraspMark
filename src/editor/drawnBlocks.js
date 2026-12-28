/**
 * What all drawings that take the place of whole lines share: when the source shows instead, when to
 * draw again, and the arrow keys that go into a drawing. Knows no kind of drawing.
 */
import { syntaxTree } from '@codemirror/language';
import { Facet, StateEffect, StateField } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { mouseHeld } from './mouse.js';

/** Whether the editor has the focus: only then a block with the cursor in it shows its source. */
export const editing = StateEffect.define();

const focused = StateField.define({
	create: () => false,
	update: (value, transaction) =>
		transaction.effects.reduce((now, effect) => (effect.is(editing) ? effect.value : now), value),
});

/**
 * The fields that hold the drawings of each kind, as a set of decorations. With `fenced` in its `spec` the
 * first and the last line of a drawing are not part of the source.
 */
export const drawings = Facet.define();

function userIsIn(state, isIn) {
	if (!state.field(focused)) return false;
	return state.selection.ranges.some((range) => {
		// Selecting the whole text is not going into a block.
		if (!range.empty && range.from === 0 && range.to === state.doc.length) return false;
		return isIn(range);
	});
}

/** Whether the lines from `from` to `to` show their source: a part of them is selected, or the cursor is there. */
export const sourceShows = (state, from, to) =>
	userIsIn(state, (range) => range.from <= to && range.to >= from);

/** The same for a drawing that stays when the selection reaches over all of it. */
export const sourceShowsAtEnds = (state, from, to) =>
	userIsIn(state, ({ anchor, head }) => [anchor, head].some((end) => end >= from && end <= to));

/** Whether to draw again after this transaction. While the mouse button is down, nothing is. */
export function drawsAgain({ startState, state, docChanged, selection }) {
	if (state.field(mouseHeld)) return false;
	return (
		startState.field(mouseHeld) ||
		startState.field(focused) !== state.field(focused) ||
		docChanged ||
		!!selection ||
		syntaxTree(startState) !== syntaxTree(state)
	);
}

/** The arrow keys go into the nearest drawing instead of over it. */
function into(forward, move) {
	return (view) => {
		const { state } = view;
		const range = state.selection.main;
		if (!range.empty) return false;
		const target = move(view, range, forward).head;
		let nearest;
		let isFenced;
		for (const field of state.facet(drawings)) {
			state.field(field).between(0, state.doc.length, (from, to, { spec }) => {
				const isNearest = forward
					? from > range.head && from <= Math.max(target, range.head + 1) && from < (nearest ?? Infinity)
					: to < range.head && to >= Math.min(target, range.head - 1) && to > (nearest ?? -1);
				if (!isNearest) return;
				nearest = forward ? from : to;
				isFenced = spec.fenced;
			});
		}
		if (nearest === undefined) return false;
		// From below into the last line of the source, from above into the first one.
		const { number } = state.doc.lineAt(nearest);
		const { from: anchor } = state.doc.line(isFenced ? number + (forward ? 1 : -1) : number);
		view.dispatch({ selection: { anchor }, scrollIntoView: true, userEvent: 'select' });
		return true;
	};
}

const vertically = (view, range, forward) => view.moveVertically(range, forward);
const byCharacter = (view, range, forward) => view.moveByChar(range, forward);

export const drawnBlocks = [
	focused,
	EditorView.focusChangeEffect.of((_state, focusing) => editing.of(focusing)),
	keymap.of(
		[
			['ArrowDown', true, vertically],
			['ArrowUp', false, vertically],
			['ArrowRight', true, byCharacter],
			['ArrowLeft', false, byCharacter],
		].map(([key, forward, move]) => ({ key, run: into(forward, move), stopPropagation: true }))
	),
];
