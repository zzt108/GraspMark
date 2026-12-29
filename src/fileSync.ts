/**
 * Brings newer text of the file into the document: when the file changes, before "Send" and "Save", and
 * before each other save. `FileJoin` decides what the text is, `LostTexts` which text has to come back, and
 * `FileOnDisk` touches the file.
 */
import { type Comparison, FileJoin, type JoinedDocument } from './fileJoin';
import { type Disk, FileOnDisk, type FileText, wait } from './fileOnDisk';
import { LostTexts } from './lostTexts';
import type { FileProblem } from './messages';

/** The file has to stay the same for so long before its text counts. */
const QUIET_MS = 200;
const QUIET_BEFORE_SAVE_MS = 50;
/** VS Code tells of the file at about the same time as our watcher does. */
const LOAD_LIMIT_MS = 1000;
/** VS Code waits for 1.5 seconds, but for all extensions together. */
const HANDLER_LIMIT_MS = 900;
const RESTORE_LIMIT_MS = 100;
/**
 * VS Code does not tell when it refuses a save. After this time nobody waits for the save any more, but a slow
 * one can still come: see `OWN_SAVE_MS` in `fileJoin.ts` and `canWrite` in `lostTexts.ts`.
 */
const REFUSED_AFTER_MS = 2000;
/** VS Code drops an edit when the text changes at the same moment. */
const TRIES = 20;
/** Another program can still hold the file. */
const READ_TRIES = 5;
const READ_AGAIN_MS = 500;

type Outcome = 'same' | 'loads' | 'unknown' | 'joined' | 'dropped' | 'unreadable';

export class FileSync {
	private readonly join: FileJoin;
	private readonly file: FileOnDisk;
	private readonly lost: LostTexts;
	/** Until the file was read for the first time. */
	private readonly opening: Promise<void>;
	/** The document can lack the text of the file. */
	private isBehind = false;
	private problem: FileProblem | undefined;
	/** The user is asked about "Merge", although the file has not changed since the opening. */
	private isOffered = false;
	private isFollowing = false;
	private followAgain = false;
	private loading: ReturnType<typeof setTimeout> | undefined;
	private refusing: ReturnType<typeof setTimeout> | undefined;
	/**
	 * VS Code writes the file at some time from now on, unless it refuses to. In this time nobody can tell what
	 * another program has changed: it may have started from the file before or after the save.
	 */
	private writing: { ended: Promise<void>; end: () => void } | undefined;
	/** Counts the saves, so that a text of the file from before the last one is dropped. */
	private saves = 0;
	private joins = 0;
	private handler: Promise<void> = Promise.resolve();
	private isClosed = false;

	constructor(
		private readonly document: JoinedDocument,
		private readonly disk: Disk,
		/** Puts what `change` returns into the document, after the edits that wait. Returns whether VS Code did it. */
		private readonly edit: (change: () => string | undefined) => Promise<boolean>,
		private readonly report: (problem: FileProblem | undefined) => void,
	) {
		this.join = new FileJoin(document);
		this.file = new FileOnDisk(disk);
		this.lost = new LostTexts(this.join);
		this.opening = this.open();
	}

	private async open(): Promise<void> {
		try {
			await this.file.noteTime();
			this.join.opened((await this.file.read()).text);
		} catch {
			// The document has no file yet, or it is gone.
		}
	}

	/** Counts how often text of the file came into the document through us. */
	get joinCount(): number {
		return this.joins;
	}

	textChanged(): void {
		this.join.textChanged();
		if (this.isBehind || this.problem || this.lost.hasSavedOver) void this.fileChanged();
	}

	markChanged(): void {
		this.join.markChanged();
		// It may have been undone to the last saved text, and VS Code does not load the newer one any more.
		if (!this.document.isDirty()) void this.fileChanged();
	}

	fileSaved(): void {
		this.join.fileSaved();
		this.lost.fileSaved();
		this.writingEnds();
		if (this.refusing) clearTimeout(this.refusing);
		this.isOffered = false;
		void this.file.noteTime().catch(() => undefined);
		void this.fileChanged();
	}

	/** To be called when VS Code says that it refused a save. For most saves it does not tell. */
	saveRefused(): void {
		this.writingEnds();
		void this.fileChanged();
	}

	/** Resolves when VS Code does not write the file, also not for a save that began in the meantime. */
	private async whenWritten(): Promise<void> {
		while (this.writing) await this.writing.ended;
	}

	private writingEnds(): void {
		this.writing?.end();
		this.writing = undefined;
	}

	private writingStarts(): void {
		// The handler of an earlier save can end after VS Code has given up waiting for it.
		this.writingEnds();
		let end = (): void => undefined;
		const ended = new Promise<void>((resolve) => (end = resolve));
		this.writing = { ended, end };
		this.lost.saveCanWrite();
		this.saves++;
		if (this.refusing) clearTimeout(this.refusing);
		this.refusing = setTimeout(() => {
			this.saveRefused();
			void this.offerAfterRefusal();
		}, REFUSED_AFTER_MS);
	}

	/** Resolves when no save waits for us any more. VS Code refuses a second save until then. */
	whenNoSaveWaits(): Promise<void> {
		return this.handler;
	}

	/** The file may have other text. Several calls at the same time become one. */
	async fileChanged(vsCodeLoads = true): Promise<void> {
		this.followAgain = true;
		if (this.isFollowing) return;
		this.isFollowing = true;
		await this.opening;
		let failures = 0;
		for (let tries = 0; this.followAgain && !this.isClosed && tries < TRIES; tries++) {
			this.followAgain = false;
			try {
				await this.whenWritten();
				if (!(await this.bringLostBack())) this.followAgain = true;
				const outcome = await this.bringIn(QUIET_MS, { loads: vsCodeLoads });
				if (outcome === 'dropped') this.followAgain = true;
				this.expectLoad(outcome === 'loads');
			} catch {
				// The file is gone, or it cannot be read. VS Code says so.
				if (++failures >= READ_TRIES) break;
				this.followAgain = true;
				await wait(READ_AGAIN_MS);
			}
		}
		this.isFollowing = false;
	}

	/** VS Code loads the file by itself, unless the user types before. */
	private expectLoad(isExpected: boolean): void {
		this.isBehind = isExpected;
		if (this.loading) clearTimeout(this.loading);
		if (isExpected) this.loading = setTimeout(() => void this.fileChanged(false), LOAD_LIMIT_MS);
	}

	/** The user has pressed "Merge". */
	async merge(): Promise<void> {
		for (let tries = 0; tries < TRIES; tries++) {
			const outcome = await this.bringIn(QUIET_BEFORE_SAVE_MS, { merges: true }).catch(() => undefined);
			if (outcome !== 'dropped') return;
		}
	}

	/** To be called before "Send" and "Save". Returns whether there is text that the user could not read yet. */
	async hasNewText(): Promise<boolean> {
		await this.opening;
		await this.handler;
		try {
			for (let tries = 0; tries < TRIES; tries++) {
				const outcome = await this.bringIn(QUIET_BEFORE_SAVE_MS, { loads: true });
				if (outcome === 'loads') this.expectLoad(true);
				if (outcome !== 'dropped') return outcome !== 'same';
			}
			return true;
		} catch {
			// Without the file nobody can tell. The save decides.
			return false;
		}
	}

	/**
	 * To be called when the user has emptied the done box. Brings newer text of the file into the document and returns
	 * the text of the file. `undefined` if the user has to ask for "Merge", or if the file cannot be read.
	 */
	async joinFile(): Promise<string | undefined> {
		await this.opening;
		let failures = 0;
		for (let tries = 0; tries < TRIES; tries++) {
			let read = '';
			try {
				// Without a view nothing is joined any more, but VS Code can still save.
				if (this.isClosed) return (await this.file.read()).text;
				const outcome = await this.bringIn(QUIET_BEFORE_SAVE_MS, { loads: true, seen: (text) => (read = text) });
				if (outcome === 'unknown' || outcome === 'unreadable') return undefined;
				if (outcome === 'loads') {
					this.expectLoad(true);
					// The document has no change of its own, so nothing is left to save.
					return this.document.readText();
				}
				if (outcome === 'same' || outcome === 'joined') return read;
			} catch {
				if (++failures >= READ_TRIES) return undefined;
				await wait(READ_AGAIN_MS);
			}
		}
		return undefined;
	}

	/** Whether the file has the text of the document, as far as the encoding can write it. */
	async hasWholeText(): Promise<boolean> {
		const file = await this.file.read();
		if (file.isReadable) this.lost.read(file.text);
		const text = this.document.readText();
		return file.text === text || file.text === (await this.disk.asSaved(text));
	}

	/** VS Code waits for this before each save. It never fails and always ends in time. */
	beforeSave(): Promise<void> {
		const handler = this.prepare().catch(() => undefined);
		// VS Code refuses a save until it has heard of the end.
		this.handler = handler.then(() => wait(0));
		return handler;
	}

	private async prepare(): Promise<void> {
		this.lost.saveBegins();
		this.writingEnds();
		this.join.saveStarts();
		const time = { isOver: false };
		const isReady = await Promise.race([
			this.joinForSave(time).catch(() => false),
			wait(HANDLER_LIMIT_MS).then(() => false),
		]);
		time.isOver = true;
		if (!isReady) {
			await Promise.race([this.file.restoreTime(), wait(RESTORE_LIMIT_MS)]);
			void this.fileChanged();
		}
		this.join.saveStarts();
		this.writingStarts();
	}

	/** Returns whether VS Code can save now without a loss. */
	private async joinForSave(time: { isOver: boolean }): Promise<boolean> {
		await this.opening;
		for (;;) {
			let read: string | undefined;
			const outcome = await this.bringIn(QUIET_BEFORE_SAVE_MS, { isSave: true, time, seen: (text) => (read = text) });
			if (time.isOver || outcome === undefined || outcome === 'unreadable') return false;
			if (outcome === 'dropped') continue;
			const { isCommonKnown, hasJoined } = this.join;
			if (isCommonKnown && (hasJoined || (await this.file.hasOtherTime()))) {
				// Nobody would restore it.
				if (time.isOver || this.isClosed) return false;
				await this.file.setOldTime();
			}
			const { text } = await this.file.read();
			if (text === read) return true;
			this.lost.read(text);
			if (time.isOver) return false;
		}
	}

	/** Reads the file, and puts its text into the document if it is new. */
	private async bringIn(
		quietMs: number,
		{
			merges = false,
			loads = false,
			isSave = false,
			time = { isOver: false },
			seen = (_text: string): void => undefined,
		},
	): Promise<Outcome | undefined> {
		const isKnown = (text: string) => this.join.isKnown(text);
		const remember = ({ text, isReadable }: FileText) => {
			if (isReadable) this.lost.read(text);
		};
		if (!isSave) await this.whenWritten();
		const { changes } = this.join;
		const { saves } = this;
		const file = await this.file.readQuiet(quietMs, isKnown, remember);
		if (!file || this.isClosed || time.isOver) return undefined;
		const { reading } = this.lost;
		seen(file.text);
		if (!isKnown(file.text) && (await this.isOwnSave(file.text))) this.join.savedAs(file.text);
		if (!file.isReadable && !isKnown(file.text)) {
			this.setProblem('unreadable');
			return 'unreadable';
		}
		const edit: { of?: Comparison } = {};
		const done = await this.edit(() => {
			// Loaded, saved or joined, or a save has begun, since the reading: the text is out of date.
			if (time.isOver || changes !== this.join.changes || saves !== this.saves) return undefined;
			edit.of = this.join.compare(file.text, {
				merges: merges || (isSave && this.join.isFromOutside(file.text)),
				loads,
				isOffered: this.isOffered,
			});
			return edit.of.kind === 'join' ? edit.of.text : undefined;
		});
		const comparison = edit.of;
		if (comparison?.kind === 'join') this.join.editEnded(comparison);
		if (comparison?.kind === 'join' && done) this.joins++;
		if (time.isOver) return undefined;
		if (!comparison || !done) return 'dropped';
		const { kind } = comparison;
		// Without a save of ours, the file can already have the text of the save that overwrote it.
		if (isSave || kind === 'join' || (kind === 'same' && this.lost.isLast(file.text))) this.lost.areInDocument(reading);
		if (kind === 'same' && !this.document.isDirty() && file.text === this.document.readText()) await this.file.noteTime();
		this.setProblem(kind === 'unknown' ? 'other text' : undefined);
		return kind === 'join' ? 'joined' : kind;
	}

	/** An encoding can lack a character of the document, so the file has another text after our own save. */
	private async isOwnSave(inFile: string): Promise<boolean> {
		for (const text of this.join.mayBeSaved) if ((await this.disk.asSaved(text)) === inFile) return true;
		return false;
	}

	/** VS Code can have saved over text that we had read. Returns whether nothing is left to do. */
	private async bringLostBack(): Promise<boolean> {
		for (let lost = this.lost.takeSavedOver(); lost; lost = this.lost.takeSavedOver()) {
			const text = lost;
			const done = await this.edit(() => {
				const joined = this.join.withLost(text);
				return joined === this.document.readText() ? undefined : joined;
			});
			if (!done) {
				this.lost.putBack(lost);
				return false;
			}
			this.joins++;
		}
		return true;
	}

	private async offerAfterRefusal(): Promise<void> {
		if (this.join.isCommonKnown || this.isClosed) return;
		// Then a click would not help.
		if (!(await this.disk.isWritable().catch(() => false))) return;
		this.isOffered = true;
		await this.fileChanged();
	}

	private setProblem(problem: FileProblem | undefined): void {
		if (problem === this.problem) return;
		this.problem = problem;
		this.report(problem);
	}

	/** The last view is closed, or the extension stops. Resolves when the file has its real time again. */
	close(): Promise<void> {
		this.isClosed = true;
		this.writingEnds();
		if (this.loading) clearTimeout(this.loading);
		if (this.refusing) clearTimeout(this.refusing);
		return this.file.restoreTime();
	}
}
