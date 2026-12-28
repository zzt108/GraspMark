/**
 * The mouse on drawn diagrams: a click puts the cursor at the start of the source. So does a double click
 * or a drag. The diagram stays drawn until the button is released, see `mouse.js`.
 */
import { EditorView, ViewPlugin } from '@codemirror/view';
import { editing } from './drawnBlocks.js';
import { holding, mouseHeld } from './mouse.js';
import { lineToMouse, stop } from './tableMouse.js';

const diagramMouseState = ViewPlugin.fromClass(
	class {
		constructor(view) {
			this.dom = view.dom;
			/** Whether the presses that follow in a double click belong to a drawing. */
			this.kept = false;
			/** Where the cursor and the mouse are while the button is down. */
			this.held = undefined;
			/** Whether the click of this press must reach nothing else. */
			this.taken = false;
			this.press = (event) => {
				this.taken = false;
				if (event.button !== 0) return;
				if (event.detail <= 1) this.kept = false;
				// A double click that began in a table.
				if (event.defaultPrevented) return;
				const drawing = event.target.closest('.cm-diagram');
				if (!this.kept && !drawing) return;
				// After the first press the source is under the mouse, or another drawing.
				this.taken = true;
				stop(event);
				if (this.kept) return;
				this.kept = true;
				const { doc } = view.state;
				const pos = doc.line(doc.lineAt(view.posAtDOM(drawing)).number + 1).from;
				view.focus();
				this.held = { pos, y: event.clientY };
				// The editor learns of its focus only a moment later; the release can come before that.
				view.dispatch({
					selection: { anchor: pos },
					effects: [editing.of(true), holding.of(true)],
					userEvent: 'select.pointer',
				});
			};
			this.click = (event) => {
				// A click by a key or a screen reader has no count of presses.
				if (this.taken && event.detail > 0) stop(event);
			};
			// Before all others, as in `tableMouse.js`.
			this.dom.addEventListener('mousedown', this.press, true);
			this.dom.addEventListener('click', this.click, true);
		}
		update({ docChanged, changes }) {
			if (docChanged && this.held) this.held.pos = changes.mapPos(this.held.pos);
		}
		destroy() {
			this.dom.removeEventListener('mousedown', this.press, true);
			this.dom.removeEventListener('click', this.click, true);
		}
	}
);

const released = EditorView.updateListener.of(({ view, state }) => {
	const plugin = view.plugin(diagramMouseState);
	if (state.field(mouseHeld) || !plugin?.held) return;
	const { pos, y } = plugin.held;
	plugin.held = undefined;
	lineToMouse(view, pos, y);
});

export const diagramMouse = [diagramMouseState, released];
