/**
 * Tells whether the file on the disk has the whole text of a document, and if not, why. VS Code's own
 * mark is not enough: after a change during a running save it says "saved" although the change is not.
 * Nor does VS Code tell why it refused a save.
 */
import type { FileProblem, SaveStateSeen } from './messages';

export interface SavedDocument {
	/** Only then the state is asked for; otherwise it counts as not saved. */
	isNeeded(): boolean;
	/** VS Code's mark for unsaved changes. */
	isDirty(): boolean;
	/** Reads the file and compares it with the text. */
	isInFile(): Promise<boolean>;
}

export class SaveState {
	private known: SaveStateSeen = { saved: false, reason: undefined };
	/** Counts the events, so that an answer from before the newest one is dropped. */
	private events = 0;
	/** VS Code refused our last save. */
	private refused = false;
	private problem: FileProblem | undefined;
	private pauseIsUnsaved = false;

	constructor(
		private readonly document: SavedDocument,
		private readonly report: (state: SaveStateSeen) => void,
	) {}

	get current(): SaveStateSeen {
		return this.known;
	}

	/** The text has changed. VS Code sets its mark a moment later, so until then nothing counts as saved. */
	textChanged(): void {
		this.set(false);
		void this.check();
	}

	/** VS Code has saved the document, whoever asked for it. */
	fileSaved(): void {
		this.refused = false;
		void this.check();
	}

	problemChanged(problem: FileProblem | undefined): void {
		this.problem = problem;
		this.set(this.known.saved);
	}

	/** Whether the file may still have the tick that the user has taken away. */
	pauseChanged(isUnsaved: boolean): void {
		this.pauseIsUnsaved = isUnsaved;
		this.set(this.known.saved);
	}

	/** Runs a save of ours. `save` returns whether VS Code did it. */
	async duringSave(save: () => Promise<boolean>): Promise<void> {
		try {
			this.refused = !(await save());
		} finally {
			await this.check();
		}
	}

	/** To be called for every event that can change the state. Reads the file only if the answer needs it. */
	async check(): Promise<void> {
		const event = ++this.events;
		const canBeSaved = () => this.document.isNeeded() && !this.document.isDirty();
		if (!this.document.isNeeded() || !this.document.isDirty()) this.refused = false;
		if (!canBeSaved()) return this.set(false);
		const isInFile = await this.document.isInFile().catch(() => false);
		if (event === this.events) this.set(isInFile && canBeSaved());
	}

	private set(saved: boolean): void {
		const ofPause = this.pauseIsUnsaved ? 'pause' : undefined;
		const reason = this.problem ?? (this.refused ? 'refused' : ofPause);
		if (saved === this.known.saved && reason === this.known.reason) return;
		this.known = { saved, reason };
		this.report(this.known);
	}
}
