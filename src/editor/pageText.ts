/** The page's side of keeping a view and its document in step. Knows no editor, so it can be tested alone. */
import { findDoneBox, withDoneBoxEmptied } from '../doneBox';
import type { MessageFromPage, TextMessage } from '../messages';
import { joinOutsideChange, type Joined } from '../outsideChange';
import { lineOfClaude } from '../stateLine';

/** What a change from outside means for the sending. */
export interface OutsideText {
	/** More has changed than the done box. */
	hasNewText: boolean;
	/** Its done box is ticked. */
	isTicked: boolean;
	/** Its first line, if that says that Claude has the answers. */
	lineOfClaude: string | undefined;
}

export interface TextView {
	/** Shows the first text. */
	load(text: string): void;
	/** Takes a change from outside in. Does not count as typing. */
	join(joined: Joined, outside: OutsideText): void;
	text(): string;
}

export class PageText {
	/** The last text of the document that the page knows. */
	private documentText = '';
	private editCount = 0;
	private outsideChanges = 0;
	/** The edits that are not known to be in the document. */
	private unconfirmed: { edit: number; text: string }[] = [];
	/** One of them is an answer that has to be saved. */
	private hasAnswer = false;
	/** The document is the only source of the text: until it arrives, nothing can be typed or posted. */
	private loaded = false;

	constructor(
		private readonly view: TextView,
		private readonly post: (message: MessageFromPage) => void,
	) {}

	/** To be called with the whole text after every change that the user made. */
	edited(text: string): void {
		const edit = ++this.editCount;
		this.unconfirmed.push({ edit, text });
		this.post({ type: 'webviewChanged', text, edit, outside: this.outsideChanges });
	}

	/** Whether an edit is not known to be in the document. */
	get isWaiting(): boolean {
		return this.unconfirmed.length > 0;
	}

	/** Asks the host to tick the done box and save. */
	send(): void {
		this.postWaitingAgain();
		this.post({ type: 'send', edit: this.editCount, outside: this.outsideChanges });
	}

	/** Asks the host to save. */
	save(): void {
		this.postWaitingAgain();
		this.post({ type: 'save' });
	}

	/** Asks the host to save the edit that was posted last, an answer to a step of a manual check. */
	saveAnswer(): void {
		this.hasAnswer = true;
		this.post({ type: 'saveAnswer' });
	}

	/** Asks the host to join the text of the file with the document. */
	merge(): void {
		this.postWaitingAgain();
		this.post({ type: 'merge' });
	}

	/** An edit that was refused would be missing for ever, so what waits goes once more. */
	private postWaitingAgain(): void {
		if (this.isWaiting) this.edited(this.view.text());
	}

	receive(message: TextMessage): void {
		if (message.type === 'load' && !this.loaded) {
			this.view.load(message.text);
			this.documentText = message.text;
			// A page that is loaded again goes on from the numbers of its first text.
			this.editCount = message.edit;
			this.outsideChanges = message.outside;
			this.loaded = true;
		} else if (!this.loaded) {
			// Its first text will hold this change.
		} else if (message.type === 'written') {
			// The next outside change would say so too; this lets go of the texts at once.
			this.confirm(message.edit);
		} else if (message.outside > this.outsideChanges) {
			// Also a second first text: two pages loaded quickly in one view each ask for theirs.
			this.changedOutside(message);
		}
	}

	private confirm(edit: number): void {
		const written = this.unconfirmed.filter((posted) => posted.edit <= edit);
		if (written.length) this.documentText = written[written.length - 1]!.text;
		this.unconfirmed = this.unconfirmed.filter((posted) => posted.edit > edit);
		if (!this.isWaiting) this.hasAnswer = false;
	}

	private changedOutside({ text, edit, outside }: { text: string; edit: number; outside: number }): void {
		this.confirm(edit);
		this.outsideChanges = outside;
		this.view.join(joinOutsideChange(this.documentText, this.view.text(), text), {
			hasNewText: withDoneBoxEmptied(text) !== withDoneBoxEmptied(this.documentText),
			isTicked: findDoneBox(text)?.ticked === true,
			lineOfClaude: lineOfClaude(text),
		});
		this.documentText = text;
		// The host does not write what was made without knowing this change, so it gets the joined text,
		// also when the change made no difference.
		if (this.unconfirmed.length) {
			this.unconfirmed = [];
			this.edited(this.view.text());
			if (this.hasAnswer) this.saveAnswer();
		}
	}
}
