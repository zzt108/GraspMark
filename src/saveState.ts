/**
 * Tells whether the file on the disk has the whole text of a document. VS Code's own mark is not
 * enough: after a change during a running save it says "saved" although the change is not.
 */
export interface SavedDocument {
	/** Only then the state is asked for; otherwise it counts as not saved, and no file is read. */
	isNeeded(): boolean;
	/** VS Code's mark for unsaved changes. */
	isDirty(): boolean;
	/** Reads the file and compares it with the document. */
	matchesFile(): Promise<boolean>;
}

export class SaveState {
	private known = false;
	/** Counts the events, so that an answer from before the newest one is dropped. */
	private events = 0;

	constructor(
		private readonly document: SavedDocument,
		private readonly report: (saved: boolean) => void,
	) {}

	get saved(): boolean {
		return this.known;
	}

	/** The text has changed. VS Code sets its mark a moment later, so until then nothing counts as saved. */
	textChanged(): void {
		this.set(false);
		void this.check();
	}

	/** To be called for every event that can change the state. */
	async check(): Promise<void> {
		const event = ++this.events;
		if (!this.document.isNeeded() || this.document.isDirty()) return this.set(false);
		const matches = await this.document.matchesFile().catch(() => false);
		if (event === this.events) this.set(matches && !this.document.isDirty());
	}

	private set(saved: boolean): void {
		if (saved === this.known) return;
		this.known = saved;
		this.report(saved);
	}
}
