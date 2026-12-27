/** The file of a document: reads it when nobody writes it any more, and changes its time. Knows no VS Code. */

export interface FileText {
	/** With `\n` as line ending. */
	text: string;
	/** Whether the encoding of the document can read all of it. */
	isReadable: boolean;
}

export interface Disk {
	read(): Promise<FileText>;
	/** The time of the last change, in milliseconds. */
	readTime(): Promise<number>;
	setTime(time: number): Promise<void>;
	isWritable(): Promise<boolean>;
	/** What stands in the file after this text was saved: an encoding may not know all characters. */
	asSaved(text: string): Promise<string>;
}

/** A program can empty the file first and write it a moment later. */
const EMPTY_LIMIT_MS = 1000;
const READING_LIMIT_MS = 10000;
/** Older than each time that VS Code can know. FAT knows no time before 1980. */
export const OLD_TIME = Date.UTC(1990, 0, 1);
const RESTORE_MS = 5000;

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class FileOnDisk {
	/** The time of the file when VS Code loaded or saved it. */
	private known: number | undefined;
	/** The time before the old one was set. */
	private real: number | undefined;
	private restoring: ReturnType<typeof setTimeout> | undefined;
	/** The changes of the time, one after the other: on a slow disk the old time could else come after the real one. */
	private changing: Promise<unknown> = Promise.resolve();

	constructor(private readonly disk: Disk) {}

	read(): Promise<FileText> {
		return this.disk.read();
	}

	/**
	 * Reads until the file stays the same for `quietMs`, but a known text only once. `undefined` if it
	 * does not become quiet. `seen` gets each text on the way.
	 */
	async readQuiet(
		quietMs: number,
		isKnown: (text: string) => boolean,
		seen: (file: FileText) => void = () => undefined,
	): Promise<FileText | undefined> {
		const start = Date.now();
		const read = async () => {
			const file = await this.disk.read();
			seen(file);
			return file;
		};
		let file = await read();
		for (;;) {
			if (isKnown(file.text)) return file;
			await wait(quietMs);
			const next = await read();
			if (next.text === file.text && (next.text !== '' || Date.now() - start >= EMPTY_LIMIT_MS)) return next;
			if (Date.now() - start >= READING_LIMIT_MS) return undefined;
			file = next;
		}
	}

	/** VS Code has loaded or saved the file as it is now. */
	async noteTime(): Promise<void> {
		this.known = await this.disk.readTime();
	}

	async hasOtherTime(): Promise<boolean> {
		return (await this.disk.readTime()) !== this.known;
	}

	private inTurn(change: () => Promise<void>): Promise<void> {
		const done = this.changing.then(change);
		this.changing = done.catch(() => undefined);
		return done;
	}

	/** VS Code saves over a file only if its time is not later than the one that VS Code knows. */
	setOldTime(): Promise<void> {
		return this.inTurn(async () => {
			const time = await this.disk.readTime();
			if (time !== OLD_TIME) {
				this.real = time;
				await this.disk.setTime(OLD_TIME);
			}
			if (this.restoring) clearTimeout(this.restoring);
			this.restoring = setTimeout(() => void this.restoreTime(), RESTORE_MS);
		});
	}

	/** Changes nothing if the file was written since. Never fails. */
	restoreTime(): Promise<void> {
		return this.inTurn(async () => {
			if (this.restoring) clearTimeout(this.restoring);
			const { real } = this;
			if (real === undefined) return;
			this.real = undefined;
			if ((await this.disk.readTime()) === OLD_TIME) await this.disk.setTime(real);
		}).catch(() => undefined); // The file is gone.
	}
}
