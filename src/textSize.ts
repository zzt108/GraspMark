/**
 * The text size of the formatted views: which setting value counts for a document, which level a step writes, and the
 * queue of the writes. Knows no VS Code; `Doc` is what the caller has for a document.
 */

export const EDITOR_SIZE = 'editor.fontSize';
export const OWN_SIZE = 'graspmark.view.fontSize';
export const SIZE_SOURCE = 'graspmark.view.fontSizeSource';

/** What a step can reach; a value that was written by hand may lie outside. */
const SMALLEST = 8;
const LARGEST = 40;
/** What VS Code takes for `editor.fontSize`. */
const SMALLEST_VALID = 6;
const LARGEST_VALID = 100;
const FALLBACK = 14;
/** A failed write is not reported again within this time, in milliseconds: the wheel writes many times. */
const QUIET_AFTER_FAILURE = 10000;

export type SizeSetting = typeof EDITOR_SIZE | typeof OWN_SIZE;

/** The levels of one setting, as `inspect` of VS Code names them. */
export interface Levels {
	defaultValue?: unknown;
	globalValue?: unknown;
	workspaceValue?: unknown;
	workspaceFolderValue?: unknown;
	defaultLanguageValue?: unknown;
	globalLanguageValue?: unknown;
	workspaceLanguageValue?: unknown;
	workspaceFolderLanguageValue?: unknown;
}

export type WriteLevel = Exclude<keyof Levels, 'defaultValue' | 'defaultLanguageValue'>;

/** The first that holds a value counts. */
const ORDER: (keyof Levels)[] = [
	'workspaceFolderLanguageValue',
	'workspaceLanguageValue',
	'globalLanguageValue',
	'defaultLanguageValue',
	'workspaceFolderValue',
	'workspaceValue',
	'globalValue',
	'defaultValue',
];

export interface SizeSettings<Doc> {
	/** The value of `graspmark.view.fontSizeSource`. */
	source(): unknown;
	inspect(setting: SizeSetting, document: Doc): Levels;
	/** `undefined` takes the value of this level away. */
	write(setting: SizeSetting, level: WriteLevel, document: Doc, value: number | undefined): PromiseLike<void>;
	/** What names the folder of the document, for the values of one folder. */
	folder(document: Doc): string;
}

/** The value as VS Code takes it for the code editor. */
function valid(value: unknown, fallback: unknown): number {
	const number = typeof value === 'number' ? value : typeof value === 'string' ? parseFloat(value) : NaN;
	if (!Number.isFinite(number) || number === 0) return value === fallback ? FALLBACK : valid(fallback, fallback);
	return Math.min(LARGEST_VALID, Math.max(SMALLEST_VALID, number));
}

export function effectiveSize(levels: Levels): number {
	const found = ORDER.find((level) => levels[level] !== undefined);
	return valid(found && levels[found], levels.defaultValue);
}

/** The level whose value counts now. With none that can be written, the user's settings. */
export function writeLevel(levels: Levels): WriteLevel {
	const found = ORDER.find((level) => levels[level] !== undefined);
	// Only an extension brings a value for the language: a plain value would not count.
	if (found === 'defaultLanguageValue') return 'globalLanguageValue';
	return found === undefined || found === 'defaultValue' ? 'globalValue' : found;
}

/** One pixel up or down, never a jump towards the limits. */
export function steppedSize(size: number, step: 1 | -1): number {
	if (step > 0) return size >= LARGEST ? size : Math.min(LARGEST, Math.floor(size) + 1);
	return size <= SMALLEST ? size : Math.max(SMALLEST, Math.ceil(size) - 1);
}

interface Write<Doc> {
	setting: SizeSetting;
	level: WriteLevel;
	document: Doc;
	value: number | undefined;
}

interface Page<Doc> {
	document: Doc;
	send(px: number): void;
}

export class TextSizes<Doc> {
	private readonly pages = new Set<Page<Doc>>();
	/** What is not written yet, the newest value for each place. */
	private readonly waiting = new Map<string, Write<Doc>>();
	private isWriting = false;
	private failedAt = -Infinity;

	constructor(
		private readonly settings: SizeSettings<Doc>,
		private readonly reportFailure: () => void,
		private readonly now: () => number = Date.now,
	) {}

	/** Returns how to take the page out again. It gets nothing before `send` or a change. */
	addPage(document: Doc, send: (px: number) => void): { send(): void; close(): void } {
		const page = { document, send };
		this.pages.add(page);
		return {
			send: () => send(this.sizeOf(document)),
			close: () => void this.pages.delete(page),
		};
	}

	sizeOf(document: Doc): number {
		return effectiveSize(this.levelsOf(this.setting(), document));
	}

	step(document: Doc, step: 1 | -1): void {
		const size = this.sizeOf(document);
		const next = steppedSize(size, step);
		if (next !== size) this.ask(document, next);
	}

	/** Takes away the value that counts now. */
	reset(document: Doc): void {
		this.ask(document, undefined);
	}

	/** To be called after a change of a setting. While a write is on its way, its report can be out of date. */
	settingsChanged(): void {
		if (!this.isWriting) this.sendAll();
	}

	private setting(): SizeSetting {
		return this.settings.source() === 'graspmark' ? OWN_SIZE : EDITOR_SIZE;
	}

	/** The stored levels with what is not written yet. */
	private levelsOf(setting: SizeSetting, document: Doc): Levels {
		const levels = { ...this.settings.inspect(setting, document) };
		for (const [place, write] of this.waiting) {
			if (place === this.placeOf(setting, write.level, document)) levels[write.level] = write.value;
		}
		return levels;
	}

	private placeOf(setting: SizeSetting, level: WriteLevel, document: Doc): string {
		const folder = level.startsWith('workspaceFolder') ? this.settings.folder(document) : '';
		return `${setting} ${level} ${folder}`;
	}

	private ask(document: Doc, value: number | undefined): void {
		const setting = this.setting();
		const levels = this.levelsOf(setting, document);
		const level = writeLevel(levels);
		if (value === undefined && levels[level] === undefined) return;
		this.waiting.set(this.placeOf(setting, level, document), { setting, level, document, value });
		this.sendAll();
		void this.writeAll();
	}

	private async writeAll(): Promise<void> {
		if (this.isWriting) return;
		this.isWriting = true;
		for (let next = this.waiting.entries().next(); !next.done; next = this.waiting.entries().next()) {
			const [place, write] = next.value;
			try {
				await this.settings.write(write.setting, write.level, write.document, write.value);
			} catch {
				this.waiting.clear();
				if (this.now() - this.failedAt >= QUIET_AFTER_FAILURE) {
					this.failedAt = this.now();
					this.reportFailure();
				}
				break;
			}
			// A later step of the same place has put another object there.
			if (this.waiting.get(place) === write) this.waiting.delete(place);
		}
		this.isWriting = false;
		this.sendAll();
	}

	private sendAll(): void {
		for (const { document, send } of this.pages) send(this.sizeOf(document));
	}
}
