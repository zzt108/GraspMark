/**
 * Whether the mouse button is down on the text. While it is, no drawing changes: the text would move
 * under the mouse, and a click would select letters. A key ends it early: what is typed belongs at the
 * cursor, and a drawing would keep it out.
 */
import { StateEffect, StateField } from '@codemirror/state';
import { ViewPlugin } from '@codemirror/view';

/** The button is down or up. For a press that never reaches the watcher below. */
export const holding = StateEffect.define();

const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta'];
const ENDS = ['mouseup', 'drop', 'dragend'];

export const mouseHeld = StateField.define({
	create: () => false,
	update: (held, transaction) =>
		transaction.effects.reduce((value, effect) => (effect.is(holding) ? effect.value : value), held),
});

const watcher = ViewPlugin.fromClass(
	class {
		constructor(view) {
			this.document = view.dom.ownerDocument;
			this.release = () => {
				if (view.state.field(mouseHeld)) view.dispatch({ effects: holding.of(false) });
			};
			// A drag of the selected text ends without a `mouseup`: with `drop`, or with `dragend` when
			// it is given up. After a drop the dragged line can be gone, and `dragend` with it.
			for (const type of ENDS) this.document.addEventListener(type, this.release);
		}
		destroy() {
			for (const type of ENDS) this.document.removeEventListener(type, this.release);
		}
	},
	{
		eventHandlers: {
			mousedown(event, view) {
				if (event.button === 0) view.dispatch({ effects: holding.of(true) });
			},
			keydown(event) {
				if (!MODIFIERS.includes(event.key)) this.release();
			},
		},
	}
);

export const mouse = [mouseHeld, watcher];
