/**
 * Tells whether the file on the disk has the whole text of a document, and if not, why. VS Code's own
 * mark is not enough: after a change during a running save it says "saved" although the change is not.
 * Nor does VS Code tell why it refused a save. The texts stay in memory only.
 */
import type { SaveStateSeen, UnsavedReason } from './messages';

export interface SavedDocument {
	/** Only then the state is asked for; otherwise it counts as not saved. */
	isNeeded(): boolean;
	/** VS Code's mark for unsaved changes. */
	isDirty(): boolean;
	/** The text, with `\n` as line ending. */
	readText(): string;
	/** The text of the file as it is on the disk now, with `\n` as line ending. */
	readFile(): Promise<string>;
}

export class SaveState {
	private known: SaveStateSeen = { saved: false, reason: undefined };
	/** Counts the events, so that an answer from before the newest one is dropped. */
	private events = 0;
	/** The text that VS Code loaded or saved last. Not known if the document was unsaved from the start. */
	private loaded: string | undefined;
	/** The text after a change without the mark: typed if the mark follows, otherwise loaded. */
	private typedOrLoaded: string | undefined;
	private wasDirty: boolean;
	/** Set after a save until the file was read: it can lack a change that was made during the save. */
	private afterSave: symbol | undefined;
	/** How many saves of ours are running. */
	private saves = 0;
	/** VS Code saves the document, whoever asked for it. It does not tell when a save fails, only when one works. */
	private isSaving = false;
	/** Counts the saves that began or ended. */
	private saveEvents = 0;
	/** VS Code refused our last save. */
	private refused = false;

	constructor(
		private readonly document: SavedDocument,
		private readonly report: (state: SaveStateSeen) => void,
	) {
		this.wasDirty = document.isDirty();
		if (!this.wasDirty) this.loaded = document.readText();
	}

	get current(): SaveStateSeen {
		return this.known;
	}

	/** The text has changed. VS Code sets its mark a moment later, so until then nothing counts as saved. */
	textChanged(): void {
		// No mark came after the change before this one.
		if (this.typedOrLoaded !== undefined) this.loaded = this.typedOrLoaded;
		this.typedOrLoaded = this.document.isDirty() ? undefined : this.document.readText();
		this.set(false, this.known.reason);
		void this.check();
	}

	/** VS Code has set its mark for unsaved changes or taken it away. */
	markChanged(): void {
		const isDirty = this.document.isDirty();
		// Loaded again, saved, or everything was undone. After a save `fileSaved` follows.
		if (this.wasDirty && !isDirty) this.loaded = this.document.readText();
		if (this.wasDirty || isDirty) this.typedOrLoaded = undefined;
		this.wasDirty = isDirty;
		void this.check();
	}

	/** VS Code begins to save the document, whoever asked for it. */
	saveStarts(): void {
		this.isSaving = true;
		this.saveEvents++;
	}

	/** VS Code has saved the document, whoever asked for it. */
	fileSaved(): void {
		this.isSaving = false;
		this.saveEvents++;
		this.wasDirty = this.document.isDirty();
		this.typedOrLoaded = undefined;
		this.refused = false;
		this.afterSave = Symbol();
		void this.check();
	}

	/**
	 * Runs a save of ours, but not over newer text: VS Code would overwrite one of the same length, or in a
	 * file with an older time. `save` returns whether VS Code did it. With `onlyThisText` it also saves
	 * nothing that was typed while the file was read.
	 */
	async duringSave(save: () => Promise<boolean>, onlyThisText = false): Promise<void> {
		const text = this.document.readText();
		if (await this.isFileNewer()) return this.check();
		if (onlyThisText && text !== this.document.readText()) return this.check();
		this.saves++;
		try {
			this.refused = !(await save());
		} finally {
			this.saves--;
			// It can have been refused, and then nothing else tells its end.
			if (this.saves === 0) this.isSaving = false;
			await this.check();
		}
	}

	/** Whether another program has written the file. "No" also when that cannot be told. */
	private async isFileNewer(): Promise<boolean> {
		// During a save the file can have its text already. Just after one, its text is not known yet.
		const isUnclear = () => this.loaded === undefined || this.isSaving || this.saves > 0 || this.afterSave !== undefined;
		if (isUnclear()) return false;
		const { saveEvents } = this;
		const inFile = await this.document.readFile().catch(() => undefined);
		if (isUnclear() || saveEvents !== this.saveEvents) return false;
		return this.isNewer(inFile);
	}

	private isNewer(inFile: string | undefined): boolean {
		return inFile !== undefined && this.loaded !== undefined && inFile !== this.loaded && inFile !== this.document.readText();
	}

	/** To be called for every event that can change the state. Reads the file only if the answer needs it. */
	async check(): Promise<void> {
		const event = ++this.events;
		const { document, afterSave } = this;
		const needed = document.isNeeded();
		const isDirty = document.isDirty();
		if (!needed || !isDirty) this.refused = false;
		const canBeNewer = this.loaded !== undefined && this.saves === 0;
		const holdsNewer = this.known.reason === 'newer text';
		if (!afterSave && !holdsNewer && !(needed && (!isDirty || canBeNewer))) return this.set(false, this.reasonWithoutNewer());
		const inFile = await document.readFile().catch(() => undefined);
		if (afterSave && afterSave === this.afterSave) {
			this.loaded = inFile ?? this.loaded;
			this.afterSave = undefined;
		}
		if (event !== this.events) return;
		// During a save of ours the file can have the text of the save, or a part of it.
		const isNewer = this.isNewer(inFile) && (holdsNewer || (needed && document.isDirty() && this.saves === 0));
		const saved = needed && !document.isDirty() && inFile === document.readText();
		this.set(saved, isNewer ? 'newer text' : this.reasonWithoutNewer());
	}

	private reasonWithoutNewer(): UnsavedReason | undefined {
		return this.refused ? 'refused' : undefined;
	}

	private set(saved: boolean, reason: UnsavedReason | undefined): void {
		if (saved === this.known.saved && reason === this.known.reason) return;
		this.known = { saved, reason };
		this.report(this.known);
	}
}
