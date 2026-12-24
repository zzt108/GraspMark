/**
 * Whether the mouse button is down on the text. While it is, no drawing changes: the text would move
 * under the mouse, and a click would select letters.
 */
import { StateEffect, StateField } from '@codemirror/state';
import { ViewPlugin } from '@codemirror/view';

const changed = StateEffect.define();

export const mouseHeld = StateField.define({
	create: () => false,
	update: (held, transaction) =>
		transaction.effects.reduce((value, effect) => (effect.is(changed) ? effect.value : value), held),
});

const watcher = ViewPlugin.fromClass(
	class {
		constructor(view) {
			this.document = view.dom.ownerDocument;
			this.release = () => {
				if (view.state.field(mouseHeld)) view.dispatch({ effects: changed.of(false) });
			};
			// A drag of the selected text ends with `dragend`, without a `mouseup`.
			this.document.addEventListener('mouseup', this.release);
			this.document.addEventListener('dragend', this.release);
		}
		destroy() {
			this.document.removeEventListener('mouseup', this.release);
			this.document.removeEventListener('dragend', this.release);
		}
	},
	{
		eventHandlers: {
			mousedown(event, view) {
				if (event.button === 0) view.dispatch({ effects: changed.of(true) });
			},
		},
	}
);

export const mouse = [mouseHeld, watcher];
