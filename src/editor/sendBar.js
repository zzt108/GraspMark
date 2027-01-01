/**
 * The sending of a question file: the button "Send" on the toolbar or floating over the text, and the bar
 * below the text, which is there only while it has something to say, also about newer text of the file. The host ticks the done box and saves
 * after a countdown; the page only empties the box again, and says so in the first line.
 */
import { undoDepth } from '@codemirror/commands';
import { Transaction } from '@codemirror/state';
import { showPanel } from '@codemirror/view';
import { isSentText, lineOfClaude, PAUSED, pausing, resuming, typedInto } from '../stateLine.ts';
import { doneBox } from './doneBox.js';

const COUNTDOWN_MS = 5000;
/** A click that comes this soon after "Undo", "Save" or "Merge" became "Send" was meant for the old name. */
const OLD_NAME_MS = 500;
/** The same for "Undo", which can be where "Send" was. */
const UNDO_PAUSE_MS = 500;
/** How long the bar says "Sent". */
const SENT_MS = 3000;
/** The host needs a moment to compare the file. For so long the bar does not come up with "not saved". */
const COMPARE_MS = 500;

const SENT = 'Sent';
const NOT_SAVED = 'Ticked, but not saved. Save to send your answers.';
const SAVE_REFUSED = 'VS Code could not save the file. Its message says why.';
const PAUSE_NOT_SAVED = 'Not saved, so Claude does not know that you paused.';
/** Why newer text of the file is not in the view, as `FileProblem`. */
const PROBLEMS = {
	'other text': { text: 'The file has other text than this view. "Merge" keeps the lines of both.', button: 'Merge' },
	unreadable: {
		text: 'The file has newer text that Graspmark cannot read. Copy your changes, then run "File: Revert File" to see it.',
	},
};

const REASONS = {
	changed: 'The file has changed. Not sent.',
	failed: 'Could not be sent.',
};

export class SendBar {
	/**
	 * `host` can `send`, `save`, `merge` and `keepOpen` the tab; `isWaiting` tells whether an edit is on its way to the
	 * document, and `text` is that of the view. `draw(shown, change)` makes the change and puts the bar into the page
	 * or takes it out.
	 */
	constructor(host) {
		this.host = host;
		this.box = undefined;
		/** Before the first text there is no room for the bar. */
		this.isLoaded = false;
		// Points in time decide, because the timers of a hidden page are slow.
		/** The end of the countdown. */
		this.end = undefined;
		/** Until then the bar says "Sent". */
		this.sentUntil = 0;
		/** From then on the bar says "not saved". */
		this.unsavedFrom = 0;
		/** For the next of these points, and for each second of the countdown. */
		this.timer = undefined;
		/** From the end of the countdown until the host reports the end of the sending. */
		this.sending = false;
		/** The box is ticked because of "Send" or is about to be, or "Save" was pressed for it. */
		this.asked = false;
		/** The user changed the text after sending. */
		this.changed = false;
		/** The text that was sent last, while the user can still take a change back. Never in a log. */
		this.sent = undefined;
		/** The number of undo steps that there were at the first change after it. */
		this.sentDepth = undefined;
		/** This text has been in the file with its tick, so it is not sent a second time. */
		this.hasArrived = false;
		/** The user has taken a change back while the sending ran, so the file may need one more save. */
		this.again = false;
		/** The last first line that said that Claude has the answers, as Claude wrote it. */
		this.lineOfClaude = undefined;
		/** The bar itself changes the text just now. */
		this.isCorrecting = false;
		/** Why the last sending did not happen. */
		this.reason = undefined;
		/** Whether the file has the whole text, as the host says. */
		this.saved = false;
		/** The ticked box was saved, so the answers are sent. */
		this.wasSaved = false;
		/** Why the host could not save, as `UnsavedReason`. */
		this.unsavedReason = undefined;
		/** When the button last stopped being "Undo", "Save" or "Merge". */
		this.renamed = 0;
		/** What the page shows now, as `state` gave it. */
		this.shown = {};
		/** What `phase` said last. */
		this.lastPhase = undefined;
		/** The ticked box was ticked from outside, for example by "Send" in another view. */
		this.tickedOutside = false;

		this.dom = document.createElement('div');
		this.dom.className = 'graspmark-send';
		this.text = document.createElement('span');
		this.button = this.newButton();
		this.dom.append(this.text, this.button);
		this.panel = showPanel.of(() => ({ dom: this.dom }));
		/** The button outside the bar. The toolbar or the floating corner takes it in. */
		this.sendButton = this.newButton();
		this.sendButton.className = 'graspmark-send-button';
		this.sendButton.textContent = 'Send';
		this.sendButton.hidden = true;
		/** Not visible, for screen readers. It is always in the page, because they may miss a new element. */
		this.status = document.createElement('div');
		this.status.className = 'graspmark-status';
		this.status.setAttribute('role', 'status');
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

	newButton() {
		const button = document.createElement('button');
		button.type = 'button';
		// The focus stays in the text.
		button.addEventListener('mousedown', (event) => event.preventDefault());
		button.addEventListener('click', (event) => this.pressed(event));
		return button;
	}

	/** The first text is there. */
	loaded(box) {
		this.box = box;
		this.lineOfClaude = lineOfClaude(this.host.text());
		this.isLoaded = true;
	}

	pressed(event) {
		// The second click of a double click on "Send" is no "Undo", and the other way round.
		if (event.detail > 1) return;
		const { button } = this.state();
		if (button === 'Undo') {
			if (Date.now() >= this.end - COUNTDOWN_MS + UNDO_PAUSE_MS) this.stop();
		} else if (button === 'Save') {
			// An empty box sends nothing.
			if (this.phase() !== 'pause') this.asked = true;
			this.host.save();
		} else if (button === 'Merge') {
			this.host.merge();
		} else if (button === 'Send' && Date.now() - this.renamed >= OLD_NAME_MS) {
			this.reason = undefined;
			this.changed = false;
			this.end = Date.now() + COUNTDOWN_MS;
			this.host.keepOpen();
		}
		this.show();
	}

	/** One of the points in time has come, or a second of the countdown is over. */
	timePassed() {
		if (this.end <= Date.now()) {
			this.stop();
			this.hasArrived = false;
			this.startSending();
		}
		this.show();
	}

	startSending() {
		this.sending = true;
		this.asked = true;
		this.changed = false;
		this.sent = this.host.text();
		this.sentDepth = undefined;
		this.host.send();
	}

	/** The user has taken the change after the sending back. The tick is there again and has to be saved. */
	saveAgain() {
		if (this.sending) this.again = true;
		else if (this.box?.ticked && this.sent !== undefined && isSentText(this.host.text(), this.sent)) this.startSending();
	}

	setTimer() {
		clearTimeout(this.timer);
		const now = Date.now();
		const seconds = this.end === undefined ? [] : [(this.end - now) % 1000 || 1000];
		const points = [this.sentUntil - now, this.unsavedFrom - now].filter((left) => left > 0);
		const next = Math.min(...seconds, ...points);
		if (next !== Infinity) this.timer = setTimeout(() => this.timePassed(), Math.max(0, next));
	}

	/** Returns whether there was a countdown. */
	stop() {
		if (this.end === undefined) return false;
		this.end = undefined;
		return true;
	}

	/**
	 * To be called before the change is posted. Returns whether the bar has changed the text too, for example emptied
	 * the box, which is a change of its own.
	 */
	changedByUser(update) {
		const { startState, state, view } = update;
		const before = startState.field(doneBox);
		this.box = state.field(doneBox);
		this.tickedOutside = false;
		this.stop();
		this.reason = undefined;
		const wasSent = before?.ticked && (this.asked || this.allSaved);
		this.wasSaved = false;
		if (this.sending && !before?.ticked && !this.problem) {
			// The tick is still to come.
			this.changed = true;
			this.sentDepth ??= undoDepth(startState);
		} else if (wasSent && !this.isCorrecting) {
			this.sent = startState.doc.toString();
			this.sentDepth = undoDepth(startState);
			this.changed = true;
		} else if (this.box?.ticked && (before || this.sent === undefined)) {
			this.changed = false;
		}
		if (before?.ticked && !this.isCorrecting && this.box && !this.box.ticked) {
			// The user has emptied the box, so only the user ticks it again.
			this.sent = undefined;
			this.changed = false;
		}
		if (!this.isCorrecting) {
			this.again = false;
			const takenBack = this.takenBack(update, before);
			// Only after the edit was posted, and before the bar can say "not saved".
			if (takenBack) queueMicrotask(() => this.saveAgain());
			const isCorrected = this.correct(view, takenBack ?? this.correctionsFor(update, before, wasSent));
			if (takenBack) {
				this.changed = false;
				this.sent = this.host.text();
			}
			if (isCorrected) return true;
		}
		if (!this.sending && !this.box?.ticked) this.asked = false;
		// The edit counts as waiting only after it was posted.
		queueMicrotask(() => this.show());
		return false;
	}

	/** What brings the tick and the first line back, if the text is the one that was sent. Otherwise nothing. */
	takenBack({ state, transactions }, before) {
		// The change that begins a pause never ends it, and a click on the box is the user's own tick.
		const isPause = this.box && (before ? !before.ticked && !this.box.ticked : true);
		if (!isPause || this.problem || this.sent === undefined) return undefined;
		const text = state.doc.toString();
		const first = state.doc.line(1);
		// Undo has put back what the user had deleted from the first line, but another line stands there now.
		const isUndone = transactions.some((one) => one.isUserEvent('undo')) && undoDepth(state) === this.sentDepth;
		const isMixed = isUndone && first.text.includes(PAUSED);
		const paused = isMixed ? PAUSED + text.slice(first.to) : text;
		if (!isSentText(paused, this.sent)) return undefined;
		const line = resuming(paused, this.lineOfClaude);
		return [...(this.box.ticked ? [] : [this.withLetter('x')]), ...(line ? [{ ...line, to: first.to }] : [])];
	}

	/** What the bar has to change after a change by the user. */
	correctionsFor({ changes, startState, state, transactions }, before, wasSent) {
		if (before?.ticked) {
			const tick = wasSent && this.box?.ticked ? [this.withLetter(' ')] : [];
			const line = this.box?.ticked && !wasSent ? undefined : pausing(startState.doc.toString(), this.lineOfClaude);
			if (!line) return tick;
			// Without its sign it is no state line any more.
			let isDeleted = false;
			const end = line.from + '> ✅'.length;
			changes.iterChangedRanges((from, to) => (isDeleted ||= from < to && from < end && to > line.from));
			// What the user has typed into the line stays beside the new one.
			return isDeleted ? tick : [...tick, startState.changes(line).map(changes)];
		}
		if (!this.box?.ticked) return [];
		// An old tick that has come back with its line is no new "Send".
		const isOld = transactions.some((one) => one.isUserEvent('undo') || one.isUserEvent('redo'));
		if (isOld || (this.sent !== undefined && !before)) return [this.withLetter(' ')];
		// Ticked by hand.
		this.sent = undefined;
		this.hasArrived = false;
		const line = resuming(state.doc.toString(), this.lineOfClaude);
		return line ? [line] : [];
	}

	/** Returns whether there was something to change. */
	correct(view, changes, annotations = []) {
		if (!changes.length) return false;
		this.isCorrecting = true;
		// No undo step: the host changes these places too, and undo would put old letters beside the new ones.
		view.dispatch({ changes, annotations: [...annotations, Transaction.addToHistory.of(false)] });
		this.isCorrecting = false;
		return true;
	}

	/** The change of the letter in the done box. */
	withLetter(insert) {
		const { letter } = this.box;
		return { from: letter, to: letter + 1, insert };
	}

	/**
	 * After a change from outside, also after the host's tick. `annotations` are for a change by the bar.
	 * The last parameter is an `OutsideText`.
	 */
	changedOutside(view, annotations, { hasNewText, isTicked, lineOfClaude: line }) {
		const wasTicked = this.box?.ticked;
		// The user has not read the new text, and the host may not know the tick yet.
		const isUnread = wasTicked && hasNewText && !isTicked && !this.wasSaved;
		this.box = view.state.field(doneBox);
		// The user has typed something into it in another view.
		const isTyped = line && this.lineOfClaude && typedInto(this.lineOfClaude, line);
		if (line && !isTyped) this.lineOfClaude = line;
		// Somebody else has paused or sent.
		if (wasTicked ? !this.box?.ticked : this.box?.ticked && !this.sending) {
			this.sent = undefined;
			this.hasArrived = false;
		}
		if (!this.box?.ticked) this.tickedOutside = false;
		// A later change keeps the tick, for example by a formatter that runs with the save.
		else if (!wasTicked) this.tickedOutside = !this.sending;
		// It may be the file, loaded again. Then a later "saved" is not about what this view wanted to send.
		if (!this.sending && this.unsavedReason === 'refused') this.asked = false;
		if (this.stop()) this.reason = 'changed';
		if (!this.sending) {
			this.changed = false;
			if (!this.box?.ticked) this.asked = false;
		}
		// The user has typed without knowing the tick, so nobody has sent that text.
		const typedBefore = !this.sending && !wasTicked && this.host.isWaiting();
		if (this.box?.ticked && (isUnread || typedBefore || (this.sending && this.changed))) {
			this.empty(view, annotations);
			this.box = view.state.field(doneBox);
			this.tickedOutside = false;
		} else if (isTicked && !this.box?.ticked) {
			// Claude has written the first line while the user took the tick away.
			const paused = pausing(view.state.doc.toString(), this.lineOfClaude);
			this.correct(view, paused ? [paused] : [], annotations);
		}
		if (isUnread) this.reason = 'changed';
		if (!this.box?.ticked) this.wasSaved = false;
	}

	empty(view, annotations) {
		const line = pausing(view.state.doc.toString(), this.lineOfClaude);
		this.correct(view, [this.withLetter(' '), ...(line ? [line] : [])], annotations);
	}

	/** As `SaveStateSeen`. */
	saveStateChanged({ saved, reason }) {
		this.saved = saved;
		this.unsavedReason = reason;
		if (this.problem) {
			// Nothing was sent, and nothing can be until the document is saved or loaded again.
			this.stop();
			this.asked = false;
			this.changed = false;
			this.reason = undefined;
		}
		this.show();
	}

	/** Of the file, one of `PROBLEMS`. */
	get problem() {
		return PROBLEMS[this.unsavedReason];
	}

	ended(result) {
		this.sending = false;
		if (!this.box?.ticked) this.asked = false;
		const { again } = this;
		this.again = false;
		if (again) this.saveAgain();
		if (this.sending) return this.show();
		if (result !== 'done') {
			this.asked = false;
			this.sent = undefined;
			// The user's own change needs no message.
			if (!this.changed && !this.problem) this.reason = result;
			this.changed = false;
		} else {
			// Nothing stopped the countdown, so nobody is about to press "Undo".
			this.renamed = 0;
		}
		this.show();
	}

	/** The document is saved, and no edit is on its way to the host. */
	get allSaved() {
		return this.saved && !this.host.isWaiting();
	}

	/** Which row of the table in the specification holds, apart from the reasons. */
	phase() {
		if (!this.isLoaded) return 'none';
		// First, also without a done box: nothing can be sent before the text of the file is in the view.
		if (this.problem) return 'problem';
		// Also without a done box, because the user can have deleted it. A new sending ends the pause.
		if (this.unsavedReason === 'pause' && !this.box?.ticked && this.end === undefined && !this.sending) return 'pause';
		if (!this.box) return 'none';
		if (this.end !== undefined) return 'countdown';
		if (this.sending) return 'sending';
		if (!this.box.ticked) return 'empty';
		return this.allSaved ? 'saved' : 'unsaved';
	}

	/** To be called at each change: some rows depend on what was there before. */
	follow() {
		const [before, now] = [this.lastPhase, this.phase()];
		if (this.box?.ticked) this.reason = undefined;
		if (now === before) return;
		this.lastPhase = now;
		const { text } = this.shown;
		if (now === 'saved') {
			this.wasSaved = true;
			const wasMeant = (text === NOT_SAVED && (this.asked || !this.tickedOutside)) || (this.asked && (before === 'sending' || text === SAVE_REFUSED));
			if (wasMeant && !this.hasArrived) this.sentUntil = Date.now() + SENT_MS;
			this.hasArrived = true;
		} else if (now === 'unsaved') {
			const atOnce = text !== undefined && text !== SENT && before !== 'problem' && before !== 'pause' && !this.tickedOutside;
			this.unsavedFrom = Date.now() + (atOnce ? 0 : COMPARE_MS);
		} else {
			this.sentUntil = 0;
			this.unsavedFrom = 0;
		}
	}

	/**
	 * What to show: `text` is that of the bar, which is there only with one. `button` is the only button
	 * that can be pressed: in the bar, or without a bar "Send" outside of it.
	 */
	state() {
		switch (this.phase()) {
			case 'none':
				return {};
			case 'problem':
				return this.problem;
			case 'pause':
				return { text: PAUSE_NOT_SAVED, button: 'Save' };
			case 'countdown':
				return { text: `Sending in ${Math.max(1, Math.ceil((this.end - Date.now()) / 1000))}`, button: 'Undo' };
			case 'sending':
				return this.hasArrived ? {} : { text: 'Sending' };
			case 'unsaved':
				if (Date.now() >= this.unsavedFrom) {
					return { text: this.unsavedReason === 'refused' ? SAVE_REFUSED : NOT_SAVED, button: 'Save' };
				}
			// falls through
			case 'saved':
				return Date.now() < this.sentUntil ? { text: SENT } : {};
			default:
				if (this.changed) return { text: 'Changed after sending', button: 'Send' };
				return { text: REASONS[this.reason], button: 'Send' };
		}
	}

	show() {
		this.follow();
		this.setTimer();
		const { text, button } = this.state();
		const before = this.shown;
		const hasBox = this.box !== undefined;
		if (before.text === text && before.button === button && before.hasBox === hasBox) return;
		this.shown = { text, button, hasBox };
		if (before.button !== button && ['Undo', 'Save', 'Merge'].includes(before.button)) this.renamed = Date.now();
		this.host.draw(text !== undefined, () => {
			const inBar = text === undefined ? undefined : button;
			this.text.textContent = text ?? '';
			this.button.textContent = inBar ?? '';
			this.button.hidden = !inBar;
			this.sendButton.hidden = !hasBox;
			// It keeps its room while it is away.
			this.sendButton.disabled = !button || inBar !== undefined;
		});
		// Of the countdown only its first second.
		if (before.button !== 'Undo' || button !== 'Undo') this.status.textContent = text ?? '';
	}
}
