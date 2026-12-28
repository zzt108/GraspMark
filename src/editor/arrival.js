/** Colours the line to which a link has led for a moment, so that the eye finds it. */
import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';

/** As long as the animation in `styles.css`. */
const COLOURED_MS = 2000;

/** A link has led to the line that begins here; `null` ends its colour. */
export const arrivedAt = StateEffect.define();

const colouredLine = StateField.define({
	create: () => Decoration.none,
	update(lines, transaction) {
		for (const effect of transaction.effects) {
			if (!effect.is(arrivedAt)) continue;
			if (effect.value === null) return Decoration.none;
			return Decoration.set(Decoration.line({ class: 'cm-arrived' }).range(effect.value));
		}
		return lines.map(transaction.changes);
	},
	provide: (field) => EditorView.decorations.from(field),
});

/** The end of the animation does not tell: a line that is out of the window has none, and would start it again later. */
const ending = ViewPlugin.define((view) => {
	let timer;
	return {
		update({ transactions }) {
			const isNew = transactions.some(({ effects }) => effects.some((one) => one.is(arrivedAt) && one.value !== null));
			if (!isNew) return;
			// A line that still has the colour would only go on with the old animation.
			for (const line of view.contentDOM.querySelectorAll('.cm-arrived')) {
				for (const animation of line.getAnimations()) animation.currentTime = 0;
			}
			clearTimeout(timer);
			timer = setTimeout(() => view.dispatch({ effects: arrivedAt.of(null) }), COLOURED_MS);
		},
		destroy: () => clearTimeout(timer),
	};
});

export const arrival = [colouredLine, ending];
