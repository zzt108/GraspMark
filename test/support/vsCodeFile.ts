/**
 * A stand-in for VS Code: one document and its file on the disk. It behaves as measured and read with
 * VS Code 1.151.1 (`.doc/26-12-27 Unsaved changes/facts.md` and `spec-review.md`).
 */

import type { Disk } from '../../src/fileOnDisk.ts';

/** What VS Code tells our code. */
export interface ToldByVsCode {
	textChanged(): void;
	markChanged(): void;
	/** VS Code waits for it before it saves. */
	saveStarts(): void | Promise<void>;
	fileSaved(): void;
	/** The file watcher. */
	fileChanged?(): void;
}

/** When something happens. Without delays everything happens at once, but never inside of the call. */
export interface Delays {
	/** VS Code carries out an edit, writes or loads the file, or tells something. `watch`: that the file has changed. */
	step<T>(run: () => T, what: 'edit' | 'write' | 'load' | 'tell' | 'watch'): Promise<T>;
	/** The disk is not in step with VS Code: a reading can end after a later change. */
	reading<T>(run: () => T): Promise<T>;
}

/** `another length`: VS Code notices it. The other two it overwrites without a message. */
export type WrittenHow = 'another length' | 'same length' | 'older time';

interface FileOnDisk {
	text: string;
	time: number;
}

/** VS Code waits so long for the handlers of all extensions together. */
const HANDLER_LIMIT_MS = 1500;

export class VsCodeFile {
	text: string;
	/** The mark for unsaved changes as an extension sees it. It says too little after typing during a save. */
	isMarked: boolean;
	file: FileOnDisk;
	host!: ToldByVsCode;
	/** The file as VS Code loaded or saved it last. */
	private last: FileOnDisk;
	private version = 0;
	/** Later than the old time that our code sets. */
	private clock = Date.UTC(2026, 0, 1);
	/** VS Code runs one save after the other. */
	private saving: Promise<unknown> = Promise.resolve();
	private isInHandler = false;
	/** VS Code writes the file, or has not told yet that it did. */
	isWriting = false;
	/** How long the handlers of the last save took, in milliseconds. */
	handlerTime = 0;
	/** The time in milliseconds from the end of the handlers until VS Code told of the last save. */
	saveTime = 0;
	/** Changes the text after the handlers, like format on save. */
	formatter: ((text: string) => string) | undefined;
	/** The change that is told right now is an edit of an extension. */
	isEditing = false;
	/** Asked at each save and at each edit. */
	refusesSave = () => false;
	refusesEdit = () => false;
	/** VS Code has refused a save, for whatever reason. */
	onRefusal: () => void = () => undefined;
	/** Just before VS Code writes. */
	onWrite: (text: string, over: FileOnDisk) => void = () => undefined;

	/** With a `text` of its own the document has unsaved changes from the start. */
	constructor(
		onDisk: string,
		text = onDisk,
		private readonly delays: Delays = { step: async (run) => run(), reading: async (run) => run() },
	) {
		this.file = { text: onDisk, time: this.clock };
		this.last = this.file;
		this.text = text;
		this.isMarked = this.isUnsaved;
	}

	/** Of the text that VS Code loaded or saved last. It does not notice a newer file of the same length. */
	get knownLength(): number {
		return this.last.text.length;
	}

	/** What VS Code itself knows, which is more than the mark. */
	get isUnsaved(): boolean {
		return this.text !== this.last.text;
	}

	/** From an editor, or from VS Code itself. */
	change(text: string): void {
		if (text === this.text) return;
		const wasUnsaved = this.isUnsaved;
		this.text = text;
		this.version++;
		// VS Code tells of the text first and sets its mark afterwards.
		this.isMarked = wasUnsaved;
		this.host.textChanged();
		if (this.isUnsaved === wasUnsaved) return;
		this.isMarked = this.isUnsaved;
		this.host.markChanged();
	}

	/** An edit of an extension. VS Code drops it if the text has changed since it was asked for. */
	edit(text: string): Promise<boolean> {
		const { version } = this;
		return this.delays.step(() => {
			if (version !== this.version || this.refusesEdit()) return false;
			this.isEditing = true;
			this.change(text);
			this.isEditing = false;
			return true;
		}, 'edit');
	}

	read(): Promise<string> {
		return this.delays.reading(() => this.file.text);
	}

	/** What our code asks of the file. */
	readonly disk: Disk = {
		read: async () => ({ text: await this.read(), isReadable: this.isReadable }),
		readTime: () => this.delays.reading(() => this.file.time),
		setTime: (time) =>
			this.delays.reading(() => {
				this.file = { ...this.file, time };
			}),
		isWritable: async () => this.isWritable,
		asSaved: async (text) => this.asSaved(text),
	};
	isReadable = true;
	isWritable = true;
	/** What the encoding makes of a text. */
	asSaved = (text: string) => text;

	/** Another program writes the file. */
	writeOnDisk(text: string, how: WrittenHow = 'another length'): void {
		this.file = { text, time: how === 'older time' ? this.last.time - 1 : ++this.clock };
		void this.delays.step(() => this.host.fileChanged?.(), 'watch');
		void this.load();
	}

	/** VS Code takes the file in, but only without unsaved changes, also without some that were typed meanwhile. */
	private async load(): Promise<void> {
		const { version } = this;
		const file = await this.delays.reading(() => this.file);
		await this.delays.step(() => {
			if (version === this.version && !this.isUnsaved) this.take(file);
		}, 'load');
	}

	private take(file: FileOnDisk): void {
		this.last = { text: file.text, time: Math.max(file.time, this.last.time) };
		if (file.text === this.text) return;
		this.text = file.text;
		this.version++;
		this.host.textChanged();
	}

	/** "File: Revert File": VS Code loads the file, whatever the document holds. */
	revert(): void {
		this.take(this.file);
		if (!this.isMarked) return;
		this.isMarked = false;
		this.host.markChanged();
	}

	/** Whoever asks for it. Returns whether the document was saved. */
	save(): Promise<boolean> {
		// VS Code answers so to a second save while the handlers run.
		if (this.isInHandler) return Promise.resolve(false);
		const saved = this.saving.then(() => this.runSave());
		this.saving = saved.catch(() => undefined);
		return saved;
	}

	private async runSave(): Promise<boolean> {
		if (!this.isUnsaved) return true;
		this.isInHandler = true;
		const asked = Date.now();
		await this.waitForHandler();
		this.handlerTime = Date.now() - asked;
		this.isInHandler = false;
		if (this.formatter) this.change(this.formatter(this.text));
		const { text } = this;
		this.isWriting = true;
		const began = Date.now();
		const written = await this.delays.step(() => {
			if (this.isRefused(text) || this.refusesSave()) return undefined;
			this.onWrite(text, this.file);
			this.file = { text: this.asSaved(text), time: ++this.clock };
			void this.delays.step(() => this.host.fileChanged?.(), 'watch');
			return this.file;
		}, 'write');
		if (!written) {
			this.isWriting = false;
			this.onRefusal();
			return false;
		}
		// The file has the text already, and VS Code tells it a moment later.
		return this.delays.step(() => {
			this.isWriting = false;
			this.saveTime = Date.now() - began;
			this.last = written;
			// Also after a change in the meantime.
			this.isMarked = false;
			this.host.markChanged();
			this.host.fileSaved();
			return true;
		}, 'tell');
	}

	private async waitForHandler(): Promise<void> {
		const handler = this.host.saveStarts();
		if (!handler) return;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const limit = new Promise<void>((resolve) => {
			timer = setTimeout(resolve, HANDLER_LIMIT_MS);
		});
		await Promise.race([handler, limit]);
		clearTimeout(timer);
	}

	/** Only if the file is newer than VS Code knows, and has another size and other bytes. */
	private isRefused(text: string): boolean {
		return this.file.time > this.last.time && this.file.text.length !== this.last.text.length && this.file.text !== text;
	}
}
