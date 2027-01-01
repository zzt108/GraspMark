/** Files that are looked at again and again, and read only when they have changed. Knows no VS Code. */
import { promises } from 'fs';
import { OLD_TIME } from './fileOnDisk';

/** What a look needs from the disk, so that a test can count it. */
export interface LookDisk {
	/** The names in a folder; nothing when there is no such folder. */
	names(folder: string): Promise<string[] | undefined>;
	/** Nothing when there is no such file, or the system does not tell it. */
	stat(path: string): Promise<{ time: number; size: number } | undefined>;
	/** Nothing when the file cannot be read. */
	read(path: string): Promise<string | undefined>;
}

export const lookDisk: LookDisk = {
	async names(folder) {
		try {
			return await promises.readdir(folder);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
			throw error;
		}
	},
	async stat(path) {
		const is = await promises.stat(path).catch(() => undefined);
		return is?.isFile() ? { time: is.mtimeMs, size: is.size } : undefined;
	},
	read: (path) => promises.readFile(path, 'utf8').catch(() => undefined),
};

/** What one look gives of a file. */
export interface Sight<T> {
	/** Nothing when the file is missing, too long or broken, or cannot be read. */
	value?: T;
	/** The time of its last change, if it is known. */
	time?: number;
	/** In how many looks in a row the file had no whole text. */
	misses: number;
}

interface KnownFile<T> {
	/** Time and size of the file when it was read. */
	stamp?: string;
	/** What was read then, and whether that was a whole text. */
	value?: T;
	isWhole: boolean;
	/** The value of the last whole text. */
	good?: T;
	time?: number;
	misses: number;
}

export class KnownFiles<T> {
	private readonly files = new Map<string, KnownFile<T>>();
	/** What this look has given already, so that a file that is asked for twice counts once. */
	private seen = new Map<string, Promise<Sight<T>>>();

	constructor(
		private readonly disk: LookDisk,
		/** Nothing for a broken text. */
		private readonly parse: (text: string) => T | undefined,
		/** In bytes. A longer file is not read. */
		private readonly longest = Infinity,
	) {}

	/** Begins a look. */
	begin(): void {
		this.seen = new Map();
	}

	/** Ends a look: the files that nobody has asked for are forgotten. */
	end(): void {
		for (const path of this.files.keys()) if (!this.seen.has(path)) this.files.delete(path);
	}

	/**
	 * A program can empty or delete a file for a moment while it saves. So without a whole text, the value from before
	 * stays for one look.
	 */
	see(path: string): Promise<Sight<T>> {
		let sight = this.seen.get(path);
		if (!sight) this.seen.set(path, (sight = this.lookAt(path)));
		return sight;
	}

	private async lookAt(path: string): Promise<Sight<T>> {
		const known = this.files.get(path) ?? { isWhole: false, misses: 0 };
		this.files.set(path, known);
		const is = await this.disk.stat(path);
		// Graspmark gives a file this time for a moment while VS Code saves it. It says nothing about the last change.
		if (is && is.time !== OLD_TIME) known.time = is.time;
		const isRead = is !== undefined && is.size <= this.longest && (await this.readIfChanged(path, known, `${is.time} ${is.size}`));
		if (isRead && known.isWhole) {
			known.misses = 0;
			known.good = known.value;
			return { value: known.value, time: known.time, misses: 0 };
		}
		known.misses++;
		if (known.misses === 1 && known.good !== undefined) return { value: known.good, time: known.time, misses: 1 };
		return { value: isRead ? known.value : undefined, time: is && known.time, misses: known.misses };
	}

	/** Whether `known` holds now what is in the file. */
	private async readIfChanged(path: string, known: KnownFile<T>, stamp: string): Promise<boolean> {
		if (stamp === known.stamp) return true;
		known.stamp = undefined;
		const text = await this.disk.read(path);
		if (text === undefined) return false;
		known.stamp = stamp;
		known.value = this.parse(text);
		known.isWhole = known.value !== undefined && text.trim() !== '';
		return true;
	}
}
