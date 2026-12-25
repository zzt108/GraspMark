/** Keeps the page of one view informed about its document. */
import type { TextMessage } from './messages';

/** Outside changes that follow each other faster are put together. */
export const COLLECT_MS = 50;

export class PageSync {
	/** The number of the last edit of this view that is in the document. */
	private lastWritten = 0;
	/** Counts the changes of the document that this view did not make. */
	private outsideChanges = 0;
	/** Until its first text is sent, a page gets nothing else. */
	private loading = true;
	/** How often a page was loaded in this view; only the last one gets a first text. */
	private loads = 0;
	private closed = false;
	/** Runs after a text was sent; changes in this time wait for its end. */
	private collecting: ReturnType<typeof setTimeout> | undefined;
	private collected = false;

	constructor(
		/** The text of the document, with `\n` as line ending. */
		private readonly readText: () => string,
		private readonly send: (message: TextMessage) => void,
	) {}

	/** Also called when the page is loaded again in the same view. */
	async pageLoaded(noEditOnItsWay: Promise<void>): Promise<void> {
		const load = ++this.loads;
		this.loading = true;
		// A page that was loaded again must not get a text that an edit is about to replace.
		await noEditOnItsWay;
		if (this.closed || this.loads !== load) return;
		this.loading = false;
		// This text holds everything that was collected.
		this.stopCollecting();
		this.send({ type: 'load', ...this.state() });
	}

	/** The edit is in the document. */
	written(edit: number): void {
		this.lastWritten = Math.max(this.lastWritten, edit);
		if (this.hasPage()) this.send({ type: 'written', edit });
	}

	/** Also counts for a view that is closed: a text of it may still wait. */
	changedOutside(): void {
		this.outsideChanges++;
		if (!this.hasPage()) return;
		if (this.collecting === undefined) this.sendChange();
		else this.collected = true;
	}

	/** Whether a text of the page that knows this many outside changes may replace the document's. */
	isUpToDate(outside: number): boolean {
		return outside >= this.outsideChanges;
	}

	/** Whether this edit is the last one of the view that is in the document, or an older or a newer one is. */
	compareEdit(edit: number): 'last' | 'older is' | 'newer is' {
		if (edit === this.lastWritten) return 'last';
		return edit > this.lastWritten ? 'older is' : 'newer is';
	}

	get isClosed(): boolean {
		return this.closed;
	}

	close(): void {
		this.closed = true;
		this.stopCollecting();
	}

	private hasPage(): boolean {
		return !this.closed && !this.loading;
	}

	private sendChange(): void {
		this.collected = false;
		this.collecting = setTimeout(() => {
			this.collecting = undefined;
			if (this.collected && this.hasPage()) this.sendChange();
		}, COLLECT_MS);
		this.send({ type: 'documentChanged', ...this.state() });
	}

	private stopCollecting(): void {
		if (this.collecting !== undefined) clearTimeout(this.collecting);
		this.collecting = undefined;
		this.collected = false;
	}

	private state() {
		return { text: this.readText(), edit: this.lastWritten, outside: this.outsideChanges };
	}
}
