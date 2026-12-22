/**
 * Carries out the changes of one document one after the other. VS Code drops a change that starts
 * before the one before it has finished.
 */

/** Puts the whole text into the document; `false` means refused. */
export type ChangeDocument = (text: string) => Promise<boolean>;

interface Write {
	text: string;
	done: ((written: boolean) => void)[];
}

export class EditQueue {
	/** Only the newest text waits: every text is the whole document. */
	private waiting: Write | undefined;
	private running = false;
	private refusalReported = false;
	private emptyListeners: (() => void)[] = [];

	constructor(
		private readonly change: ChangeDocument,
		private readonly onRefused: () => void,
	) {}

	/** Resolves with `false` if the text, or the newer one that replaced it, was refused. */
	write(text: string): Promise<boolean> {
		return new Promise((resolve) => {
			this.waiting = { text, done: [...(this.waiting?.done ?? []), resolve] };
			if (!this.running) void this.run();
		});
	}

	/** Resolves when nothing runs and nothing waits. */
	whenEmpty(): Promise<void> {
		if (!this.running) return Promise.resolve();
		return new Promise((resolve) => this.emptyListeners.push(resolve));
	}

	private async run(): Promise<void> {
		this.running = true;
		while (this.waiting) {
			const { text, done } = this.waiting;
			this.waiting = undefined;
			const written = await this.tryChange(text);
			// Read again: a newer text may have arrived during the change.
			const newer = this.waiting as Write | undefined;
			if (!written && newer) {
				newer.done.push(...done);
				continue;
			}
			if (written) {
				this.refusalReported = false;
			} else if (!this.refusalReported) {
				this.refusalReported = true;
				this.onRefused();
			}
			done.forEach((resolve) => resolve(written));
		}
		this.running = false;
		this.emptyListeners.splice(0).forEach((resolve) => resolve());
	}

	/** An exception, for example from the formatter, counts as refused. */
	private async tryChange(text: string): Promise<boolean> {
		try {
			return await this.change(text);
		} catch {
			return false;
		}
	}
}
