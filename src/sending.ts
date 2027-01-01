/** Carries out "Send" and "Save" of a view, and saves the pause of a question file after "Send". Knows no VS Code. */
import { findDoneBox, withDoneBoxTicked } from './doneBox';
import type { HostChangeResult, KnownByPage } from './documentSync';
import type { SendEnd } from './messages';

export interface SentView {
	/** Changes the text when the page knows all of it; runs after the edits that wait now. */
	changeText(known: KnownByPage, change: (text: string) => string | undefined): Promise<HostChangeResult>;
	/** Resolves when the edits that wait now are over. */
	whenWritten(): Promise<void>;
}

/** The save may fail: the save state tells, and VS Code says why. */
async function trySave(save: () => Promise<void>): Promise<void> {
	try {
		await save();
	} catch {
		// For example, the document was closed in the meantime.
	}
}

export interface SentFile {
	/** Brings newer text of the file into the document. Returns whether there was some, so that the user reads it first. */
	hasNewText(): Promise<boolean>;
	/** Counts how often that happened, also before a save. */
	readonly joinCount: number;
}

export async function sendDocument(
	view: SentView,
	known: KnownByPage,
	file: SentFile,
	save: () => Promise<void>,
	/** What the sending changes in the text. */
	tick = withDoneBoxTicked,
): Promise<SendEnd> {
	if (await file.hasNewText()) return 'changed';
	const { joinCount } = file;
	const result = await view.changeText(known, tick);
	if (result !== 'written') return result;
	await trySave(save);
	// New text has emptied the box again.
	return joinCount === file.joinCount ? 'done' : 'changed';
}

export async function saveDocument(
	view: SentView,
	file: SentFile,
	save: () => Promise<void>,
	/** The box is empty, so nothing is sent, and nobody has to read newer text of the file first. */
	isPause = () => false,
): Promise<void> {
	await view.whenWritten();
	if (isPause() || !(await file.hasNewText())) await trySave(save);
}

export interface PausedDocument {
	/**
	 * Brings newer text of the file into the document and returns the text of the file. `undefined` if the user has to
	 * ask for that, or if the file cannot be read.
	 */
	joinFile(): Promise<string | undefined>;
	/** A plain save, unless `isWanted` says no at the last moment. */
	save(isWanted: () => boolean): Promise<void>;
}

/**
 * The user has emptied or deleted the ticked done box in a view. The file must not keep the tick, or Claude goes on with
 * answers that the user is changing.
 */
export class Pause {
	private isPaused = false;
	private isUnsaved = false;
	private isLooking = false;
	/** Somebody asked for a look while one runs. */
	private next: { canSave: boolean } | undefined;

	constructor(
		private readonly document: PausedDocument,
		/** Whether the file may still have the tick although we have tried to save. */
		private readonly report: (isUnsaved: boolean) => void,
	) {}

	/** What was reported last. */
	get isReported(): boolean {
		return this.isUnsaved;
	}

	/** To be called when the change of the user is in the document. */
	begins(): void {
		this.isPaused = true;
		void this.look(true);
	}

	/** To be called when the document has a ticked box, whoever did it. */
	ends(): void {
		this.isPaused = false;
		this.tell(false);
	}

	/** To be called after every save. A slow one may have written the text from before the pause only now. */
	fileSaved(): void {
		if (this.isPaused) void this.look(true);
	}

	/** To be called when the file may have changed or can be read again. After a refused save nothing is tried again. */
	fileChanged(): void {
		if (this.isUnsaved) void this.look(false);
	}

	/** One look after the other, so that each sees what the save of the one before has done. */
	private async look(canSave: boolean): Promise<void> {
		this.next = { canSave: canSave || this.next?.canSave === true };
		if (this.isLooking) return;
		this.isLooking = true;
		for (let now = this.takeNext(); now; now = this.takeNext()) {
			let isInFile = await this.isInFile();
			if (isInFile === false && now.canSave && this.isPaused) {
				await trySave(() => this.document.save(() => this.isPaused));
				isInFile = await this.isInFile();
			}
			this.tell(this.isPaused && isInFile !== true);
		}
		this.isLooking = false;
	}

	private takeNext(): { canSave: boolean } | undefined {
		const { next } = this;
		this.next = undefined;
		return next;
	}

	/** Whether the file shows the pause; `undefined` if nobody can tell. */
	private async isInFile(): Promise<boolean | undefined> {
		const text = await this.document.joinFile();
		return text === undefined ? undefined : !findDoneBox(text)?.ticked;
	}

	private tell(isUnsaved: boolean): void {
		if (isUnsaved === this.isUnsaved) return;
		this.isUnsaved = isUnsaved;
		this.report(isUnsaved);
	}
}
