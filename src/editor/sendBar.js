/**
 * The bar below the text of a question file: whether it is sent, and the button that sends it after a
 * countdown. The host ticks the done box and saves; the page only empties the box again.
 */
import { showPanel } from '@codemirror/view';
import { doneBox, tickOutsideHistory } from './doneBox.js';

const COUNTDOWN_MS = 5000;
/** A click that comes this soon after "Undo" or "Save" became "Send" was meant for the old name. */
const OLD_NAME_MS = 500;

const REASONS = {
	changed: 'The file has changed. Not sent.',
	failed: 'Could not be sent.',
};

const SENT_HINT = 'Saved with the done box ticked. If Claude does not react, write to it in the chat.';

export class SendBar {
	/** `host` can `send`, `save` and `keepOpen` the tab; `isWaiting` tells whether an edit is on its way to the document. */
	constructor(host) {
		this.host = host;
		this.box = undefined;
		/** The time at which the countdown ends. */
		this.end = undefined;
		this.timer = undefined;
		/** From the end of the countdown until the host reports the end of the sending. */
		this.sending = false;
		/** The box is ticked because of "Send" or is about to be, or "Save" was pressed for it. */
		this.asked = false;
		/** The user changed the text after sending. */
		this.changed = false;
		/** Why the last sending did not happen. */
		this.reason = undefined;
		/** Whether the file has the whole text, as the host says. */
		this.saved = false;
		/** When the button last stopped being "Undo" or "Save". */
		this.renamed = 0;

		this.dom = document.createElement('div');
		this.dom.className = 'graspmark-send';
		this.text = document.createElement('span');
		this.text.setAttribute('role', 'status');
		this.button = document.createElement('button');
		this.button.type = 'button';
		// The focus stays in the text.
		this.button.addEventListener('mousedown', (event) => event.preventDefault());
		this.button.addEventListener('click', (event) => this.pressed(event));
		this.dom.append(this.text, this.button);

		const create = (view) => {
			this.box = view.state.field(doneBox);
			this.show();
			return { dom: this.dom };
		};
		this.panel = showPanel.compute([doneBox], (state) => (state.field(doneBox) ? create : null));
		// The text may not have the focus, so no key binding of the editor would do.
		window.addEventListener(
			'keydown',
			(event) => {
				if (event.key !== 'Escape' || this.end === undefined) return;
				event.preventDefault();
				event.stopPropagation();
				this.stop();
				this.show();
			},
			true
		);
	}

	pressed(event) {
		// The second click of a double click on "Send" is no "Undo", and the other way round.
		if (event.detail > 1) return;
		if (this.end !== undefined) {
			this.stop();
		} else if (this.box?.ticked) {
			this.asked = true;
			this.host.save();
		} else if (!this.sending && Date.now() - this.renamed >= OLD_NAME_MS) {
			this.reason = undefined;
			this.changed = false;
			this.end = Date.now() + COUNTDOWN_MS;
			this.host.keepOpen();
			this.count();
		}
		this.show();
	}

	/** A point in time decides, because the timers of a hidden page are slow. */
	count() {
		const left = this.end - Date.now();
		if (left > 0) {
			this.timer = setTimeout(() => this.count(), left % 1000 || 1000);
		} else {
			this.stop();
			this.sending = true;
			this.asked = true;
			this.host.send();
		}
		this.show();
	}

	/** Returns whether there was a countdown. */
	stop() {
		if (this.end === undefined) return false;
		clearTimeout(this.timer);
		this.end = undefined;
		return true;
	}

	/**
	 * To be called before the change is posted. Returns whether it emptied the box, which is a change of
	 * its own.
	 */
	changedByUser({ startState, state, view }) {
		const before = startState.field(doneBox);
		this.box = state.field(doneBox);
		this.stop();
		this.reason = undefined;
		const wasSent = before?.ticked && (this.asked || (this.saved && !this.host.isWaiting()));
		if (this.sending && !before?.ticked) {
			// The tick is still to come.
			this.changed = true;
		} else if (wasSent && this.box?.ticked) {
			this.changed = true;
			this.empty(view, []);
			return true;
		} else if (this.box?.ticked) {
			this.changed = false;
		}
		if (!this.sending && !this.box?.ticked) this.asked = false;
		// The edit counts as waiting only after it was posted.
		queueMicrotask(() => this.show());
		return false;
	}

	/** After a change from outside, also after the host's tick. `annotations` are for a change by the bar. */
	changedOutside(view, annotations) {
		this.box = view.state.field(doneBox);
		if (this.stop()) this.reason = 'changed';
		if (!this.sending) {
			this.changed = false;
			if (!this.box?.ticked) this.asked = false;
		} else if (this.changed && this.box?.ticked) {
			this.empty(view, annotations);
			this.box = view.state.field(doneBox);
		}
	}

	empty(view, annotations) {
		const { letter } = this.box;
		view.dispatch({
			changes: { from: letter, to: letter + 1, insert: ' ' },
			annotations: [...annotations, ...tickOutsideHistory(view.state, letter)],
		});
	}

	saveStateChanged(saved) {
		this.saved = saved;
		this.show();
	}

	ended(result) {
		this.sending = false;
		if (!this.box?.ticked) this.asked = false;
		if (result !== 'done') {
			this.asked = false;
			// The user's own change needs no message.
			if (!this.changed) this.reason = result;
			this.changed = false;
		} else {
			// Nothing stopped the countdown, so nobody is about to press "Undo".
			this.renamed = 0;
		}
		this.show();
	}

	/** The text and the name of the button; no button while there is nothing to press. */
	state() {
		if (this.end !== undefined) return [`Sending in ${Math.max(1, Math.ceil((this.end - Date.now()) / 1000))}`, 'Undo'];
		if (this.sending) return ['Sending'];
		if (this.box?.ticked) return this.saved && !this.host.isWaiting() ? ['Sent'] : ['Not saved yet', 'Save'];
		if (this.changed) return ['Changed after sending', 'Send'];
		return [this.reason ? REASONS[this.reason] : 'Not sent yet', 'Send'];
	}

	show() {
		const [text, button] = this.state();
		// Unchanged text is not set again, because a screen reader would say it again.
		if (this.text.textContent !== text) this.text.textContent = text;
		this.text.title = text === 'Sent' ? SENT_HINT : '';
		const before = this.button.textContent;
		if (before !== (button ?? '') && (before === 'Undo' || before === 'Save')) this.renamed = Date.now();
		this.button.textContent = button ?? '';
		this.button.hidden = !button;
	}
}
