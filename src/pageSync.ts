/** Keeps the page of one view and its document in step. */
import type { EditQueue } from './editQueue';
import type { MessageToPage } from './messages';

export class PageSync {
	/** The number of the last edit of this view that is in the document. */
	private lastWritten = 0;
	/** Until its first text is sent, a page gets nothing else: a save could give it an older one. */
	private pageLoading = true;
	private closed = false;

	constructor(
		private readonly queue: Pick<EditQueue, 'write' | 'whenEmpty'>,
		/** The text of the document, with `\n` as line ending. */
		private readonly readText: () => string,
		private readonly send: (message: MessageToPage) => void,
	) {}

	/** Also called when the page is loaded again in the same view. */
	async pageLoaded(): Promise<void> {
		this.pageLoading = true;
		// A page that was loaded again must not get a text that an edit is about to replace.
		await this.queue.whenEmpty();
		if (this.closed) return;
		this.pageLoading = false;
		this.sendText();
	}

	async pageEdited(text: string, edit: number): Promise<void> {
		if (await this.queue.write(text)) {
			this.lastWritten = Math.max(this.lastWritten, edit);
		}
	}

	documentSaved(): void {
		if (!this.pageLoading) this.sendText();
	}

	viewClosed(): void {
		this.closed = true;
	}

	private sendText(): void {
		this.send({ type: 'documentChanged', text: this.readText(), edit: this.lastWritten });
	}
}
