/**
 * The buttons "Go to top" and "Go to new text", which stand where "Send" stands. The first flashes when text from
 * outside this view changes the first line or the heading; the second steps through the other changed places.
 */
import { Annotation, StateEffect, StateField } from '@codemirror/state';
import { EditorView, ViewPlugin } from '@codemirror/view';
import { SEND_SIGN } from '../doneBox';
import { arrivedAt } from './arrival.js';
import { button, icon } from './toolbar.js';

/** A line, and below it an arrow that points up to it. */
const TOP_ICON = 'M3 3h10M8 13.5V6.5M4.5 10L8 6.5l3.5 3.5';
/** Lines of text, and an arrow that goes down beside them. */
const NEXT_ICON = 'M2.5 4h5.5M2.5 8h5.5M2.5 12h5.5M12 3v10M9.5 10.5L12 13l2.5-2.5';

/** On a change that brings the text from outside, not on the one that puts the user's lines back. */
export const fromOutside = Annotation.define();

/** The first line was in view. */
const topSeen = StateEffect.define();
/** "Go to new text" has led to the place that begins here. */
const wentTo = StateEffect.define();

const HEADING = /^# .*$/m;
const headingOf = (text) => HEADING.exec(text)?.[0].trimEnd();

/** What counts as text: not the tick of "Send", not spaces at the end of a line, and not empty lines. */
const worded = (text) =>
	text
		.split('\n')
		.map((line) => (line.includes(SEND_SIGN) ? line.replace(/\[[xX]\]/, '[ ]') : line).trimEnd())
		.filter(Boolean)
		.join('\n');

/** The lines, as places of `doc`, that hold `from` to `to`. */
const linesOf = (doc, from, to) => ({ from: doc.lineAt(from).from, to: doc.lineAt(to).to });

/** The changed places of the new text that hold new words, without the first line. */
function newPlaces({ startState, state, changes }) {
	const found = [];
	const first = state.doc.line(1).to;
	changes.iterChanges((fromA, toA, fromB, toB) => {
		// A deletion alone brings no new text.
		if (fromB === toB) return;
		let start = fromB;
		let end = toB;
		// Whole lines that came in begin or end at the line end of a neighbour.
		if (state.sliceDoc(start, start + 1) === '\n' && start + 1 < end) start += 1;
		if (state.sliceDoc(end - 1, end) === '\n' && end - 1 > start) end -= 1;
		const now = linesOf(state.doc, start, end);
		const before = linesOf(startState.doc, fromA, toA);
		if (worded(state.sliceDoc(now.from, now.to)) === worded(startState.sliceDoc(before.from, before.to))) return;
		if (now.from <= first) now.from = first + 1;
		// The mark is on the first line of a place, so that is one with words.
		while (now.from <= now.to && !state.doc.lineAt(now.from).text.trim()) now.from = state.doc.lineAt(now.from).to + 1;
		if (now.from <= now.to) found.push(now);
	});
	return found;
}

/** In the order of the text, and places that touch are one. */
function joined(places) {
	const sorted = [...places].sort((a, b) => a.from - b.from);
	const result = [];
	for (const place of sorted) {
		const last = result.at(-1);
		if (last && place.from <= last.to + 1) last.to = Math.max(last.to, place.to);
		else result.push({ ...place });
	}
	return result;
}

/**
 * `places`: what "Go to new text" steps through; `shown`: where it led last; `isMarked`: "Go to top" asks to be
 * pressed; `isWaiting`: a new round came, and the first line was not in view since; `flashes`: how often it began.
 */
const jumps = StateField.define({
	create: () => ({ places: [], shown: -1, isMarked: false, isWaiting: false, flashes: 0 }),
	update(value, transaction) {
		let next = value;
		if (transaction.docChanged) {
			const { changes } = transaction;
			const places = next.places
				.map(({ from, to }) => ({ from: changes.mapPos(from, -1), to: changes.mapPos(to, 1) }))
				.filter(({ from, to }) => to > from);
			next = { ...next, places, shown: next.shown < 0 ? -1 : changes.mapPos(next.shown) };
		}
		if (transaction.annotation(fromOutside)) {
			const before = transaction.startState.doc;
			const after = transaction.state.doc;
			const isRound = headingOf(before.toString()) !== headingOf(after.toString());
			if (isRound) next = { ...next, places: [], shown: -1, isWaiting: true };
			else if (!next.isWaiting) next = { ...next, places: joined([...next.places, ...newPlaces(transaction)]) };
			if (isRound || worded(before.line(1).text) !== worded(after.line(1).text)) {
				next = { ...next, isMarked: true, flashes: next.flashes + 1 };
			}
		}
		for (const effect of transaction.effects) {
			if (effect.is(topSeen)) next = { ...next, isMarked: false, isWaiting: false };
			else if (effect.is(wentTo)) next = { ...next, shown: effect.value };
		}
		return next;
	},
});

/**
 * `change` runs what shows or hides a button. The buttons are `top` and `next`, which `toolbar.js` and
 * `corner.js` place; `extension` belongs to the editor.
 */
export function jumpButtons({ view, change }) {
	const top = button('Go to top', () => {
		const editor = view();
		editor.dispatch({ selection: { anchor: 0 }, effects: EditorView.scrollIntoView(0, { y: 'start' }), userEvent: 'select' });
		editor.focus();
	});
	const next = button('Go to new text', () => {
		const editor = view();
		const { places, shown } = editor.state.field(jumps);
		const place = places.find(({ from }) => from > shown) ?? places[0];
		if (!place) return;
		editor.dispatch({
			selection: { anchor: place.from },
			effects: [EditorView.scrollIntoView(place.from, { y: 'center' }), arrivedAt.of(editor.state.doc.lineAt(place.from).from), wentTo.of(place.from)],
			userEvent: 'select',
		});
		editor.focus();
	});
	for (const [element, path] of [[top, TOP_ICON], [next, NEXT_ICON]]) {
		element.append(icon(path));
		element.classList.add('graspmark-jump');
		element.hidden = true;
	}
	const both = document.createElement('div');
	both.className = 'graspmark-jumps';
	both.append(next, top);

	const watch = ViewPlugin.define((editor) => {
		let isGone = false;
		/** Reads where the text is, and shows the buttons that fit. */
		const look = () =>
			editor.requestMeasure({
				key: both,
				read: () => editor.scrollDOM.scrollTop < editor.documentPadding.top + editor.lineBlockAt(0).bottom,
				// Nothing may be dispatched while the editor measures.
				write: (isTopSeen) =>
					queueMicrotask(() => {
						if (isGone) return;
						const value = editor.state.field(jumps);
						if (isTopSeen && (value.isMarked || value.isWaiting)) editor.dispatch({ effects: topSeen.of(null) });
						const { places, isMarked } = editor.state.field(jumps);
						top.classList.toggle('graspmark-marked', isMarked);
						if (top.hidden === isTopSeen && next.hidden === !places.length) return;
						change(() => {
							top.hidden = isTopSeen;
							next.hidden = !places.length;
						});
					}),
			});
		editor.scrollDOM.addEventListener('scroll', look);
		look();
		return {
			update(update) {
				const { flashes } = update.state.field(jumps);
				// A button that still has the mark would not flash again. `look` gives the class back.
				if (flashes !== update.startState.field(jumps).flashes) {
					top.classList.remove('graspmark-marked');
					// Without this the browser does not see that the class was gone.
					void top.offsetWidth;
				}
				look();
			},
			destroy() {
				isGone = true;
				editor.scrollDOM.removeEventListener('scroll', look);
			},
		};
	});

	return { element: both, extension: [jumps, watch] };
}
