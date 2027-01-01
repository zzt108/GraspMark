/**
 * Joins the unsaved text of a document with newer text of its file. For this it knows the common text, from
 * which both started: the text that VS Code loaded or saved last. Knows neither VS Code nor the disk. The
 * texts stay in memory only.
 */
import { doneBoxLine, findDoneBox, withDoneBoxEmptied, withDoneBoxLine, withoutDoneBoxLine } from './doneBox';
import { joinOutsideChange } from './outsideChange';
import { PAUSED, pausing, stateLineOf, withChange, withStateLine } from './stateLine';
import { betweenEqualEnds, differingRuns } from './textChange';

export interface JoinedDocument {
	/** VS Code's mark for unsaved changes. */
	isDirty(): boolean;
	/** The text, with `\n` as line ending. */
	readText(): string;
}

/**
 * What the text of the file means for the document. `same`: it has nothing new. `loads`: VS Code loads it by
 * itself. `join`: the document needs this `text`. `unknown`: it is new, but the common text is not known.
 */
export type Comparison = { kind: 'same' | 'loads' | 'unknown' } | NewText;

interface NewText {
	kind: 'join';
	text: string;
	inFile: string;
}

/**
 * VS Code does not tell when it refuses a save. For so long a text of the file can be our own save, and the mark that
 * goes away can belong to it. `FileSync` stops waiting much earlier, see `REFUSED_AFTER_MS` in `fileSync.ts`.
 */
const OWN_SAVE_MS = 10000;

export class FileJoin {
	/** Not known if the document was unsaved from the start. */
	private common: string | undefined;
	private commonChanges = 0;
	/** The text after a change without the mark: typed if the mark follows, otherwise loaded. */
	private typedOrLoaded: string | undefined;
	private wasDirty: boolean;
	/** The text that VS Code takes for the save that runs, unless a formatter changes it. */
	private textOfSave: string | undefined;
	private commonBeforeSave: string | undefined;
	/** The texts of the document since the last save began. The file can have any of them. */
	private ownTexts: string[] = [];
	private saveBegan: number | undefined;
	/** The text of the file when the document was opened. Only tells whether the file has changed since. */
	private atOpening: string | undefined;
	/** The text that VS Code loaded or saved last. An undo back to it takes the mark for unsaved changes away. */
	private last: string | undefined;
	/** The edit that brings the text of the file into the document. */
	private expected: NewText | undefined;
	private joined = false;

	constructor(private readonly document: JoinedDocument) {
		this.wasDirty = document.isDirty();
		if (!this.wasDirty) this.common = this.last = document.readText();
	}

	get isCommonKnown(): boolean {
		return this.common !== undefined;
	}

	/** Counts the changes of the common text: a text of the file that was read before one of them is out of date. */
	get changes(): number {
		return this.commonChanges;
	}

	/** Whether the document got text of the file since VS Code loaded or saved it last. */
	get hasJoined(): boolean {
		return this.joined;
	}

	private setCommon(text: string): void {
		if (text !== this.common) this.commonChanges++;
		this.common = text;
	}

	private get isSaving(): boolean {
		return this.saveBegan !== undefined && Date.now() - this.saveBegan < OWN_SAVE_MS;
	}

	opened(inFile: string): void {
		this.atOpening = inFile;
	}

	/** The text has changed. VS Code sets its mark a moment later. */
	textChanged(): void {
		const text = this.document.readText();
		// No mark came after the change before this one.
		if (this.typedOrLoaded !== undefined) this.loaded(this.typedOrLoaded);
		const isDirty = this.document.isDirty();
		this.typedOrLoaded = isDirty ? undefined : text;
		// After typing during a save VS Code sets its mark without telling it.
		if (isDirty) this.wasDirty = true;
		if (this.isSaving) this.ownTexts.push(text);
		if (this.expected?.text !== text) return;
		// Only now, because VS Code can drop the edit.
		this.setCommon(this.expected.inFile);
		this.joined = true;
		this.expected = undefined;
		this.typedOrLoaded = undefined;
	}

	/** VS Code has set its mark for unsaved changes or taken it away. */
	markChanged(): void {
		const isDirty = this.document.isDirty();
		const text = this.document.readText();
		// Loaded again, or everything was undone. After a save the text can have letters that are not in the file, and
		// nobody tells whether VS Code has refused the save. The text of the file, as far as it is known, was loaded.
		const isLoaded = !this.isSaving || text === this.last || text === this.common;
		if (this.wasDirty && !isDirty && isLoaded) this.loaded(text);
		if (this.wasDirty || isDirty) this.typedOrLoaded = undefined;
		this.wasDirty = isDirty;
	}

	private loaded(text: string): void {
		this.last = text;
		this.setCommon(text);
		this.joined = false;
	}

	/** To be called when a save begins, and again when VS Code is about to take the text for it. */
	saveStarts(): void {
		// The text of the save before this one was not seen in the file yet.
		const before = this.isSaving ? [] : this.ownTexts;
		this.textOfSave = this.document.readText();
		this.commonBeforeSave = this.common;
		this.ownTexts = [this.textOfSave, ...before];
		this.saveBegan = Date.now();
	}

	fileSaved(): void {
		// Until the file is read. A formatter can have changed the text since.
		this.last = this.textOfSave ?? this.document.readText();
		this.setCommon(this.last);
		this.textOfSave = undefined;
		this.saveBegan = undefined;
		// An edit that VS Code still works on is from before the save, and the file has lost its text.
		this.expected = undefined;
		this.joined = false;
		this.typedOrLoaded = undefined;
		this.wasDirty = this.document.isDirty();
	}

	/** Whether this text of the file needs no second look, because it is not from another program. */
	isKnown(inFile: string): boolean {
		return inFile === this.common || inFile === this.document.readText() || this.ownTexts.includes(inFile);
	}

	/** The file has the text of a save of ours, as far as the encoding can write it. */
	savedAs(inFile: string): void {
		this.ownTexts.push(inFile);
	}

	/** The texts that a save of ours may have written. */
	get mayBeSaved(): string[] {
		return [...new Set([this.document.readText(), ...this.ownTexts])];
	}

	/** Whether another program has written this text. Without the common text only a change since the opening tells it. */
	isFromOutside(inFile: string): boolean {
		return !this.isKnown(inFile) && (this.common !== undefined || inFile !== this.atOpening);
	}

	/**
	 * Takes the text of the file over: this is no mere question, because it also changes the common text.
	 * With `merges` it also joins when the common text is not known. With `loads` VS Code still gets the
	 * chance to load the file by itself. `isOffered`: the user was already asked about this text.
	 */
	compare(inFile: string, { merges = false, loads = false, isOffered = false } = {}): Comparison {
		const text = this.document.readText();
		const isOwn = this.ownTexts.includes(inFile);
		// A slow save can still write one of them.
		if (this.saveBegan === undefined) this.ownTexts = [];
		if (isOwn || inFile === text) {
			// VS Code did not load it, so it still takes the file for newer.
			if (inFile !== this.common && this.document.isDirty()) this.joined = true;
			this.setCommon(inFile);
			// Loaded, also at a time when the mark could belong to a save, such as "File: Revert File" after a refused one.
			if (inFile === text && !this.document.isDirty()) this.last = text;
			return { kind: 'same' };
		}
		if (this.common === undefined) {
			if (!merges) return { kind: isOffered || this.isFromOutside(inFile) ? 'unknown' : 'same' };
		} else if (inFile === this.common) {
			return { kind: 'same' };
		} else if (loads && text === this.common) {
			return { kind: 'loads' };
		}
		const joined = joinWithFile(this.common, text, inFile);
		if (joined === text) {
			this.setCommon(inFile);
			this.joined = true;
			return { kind: 'same' };
		}
		this.expected = { kind: 'join', text: joined, inFile };
		return this.expected;
	}

	/** The edit is over, also one that VS Code dropped. */
	editEnded(edit: NewText): void {
		if (this.expected === edit) this.expected = undefined;
	}

	/**
	 * For text that VS Code has saved over: it comes back into the document, but not into the common text.
	 * The done box is empty then, whatever its line says: nobody has read all of it.
	 */
	withLost({ common, inFile }: LostText): string {
		const text = withDoneBoxEmptied(joinWithFile(common, this.document.readText(), inFile));
		return findDoneBox(text) ? withChange(text, pausing(text)) : text;
	}

	/** What `withLost` needs later. */
	remember(inFile: string, reading: number): LostText {
		const { common, textOfSave } = this;
		// The document got new text too late for the save. The file may have come from before or after it.
		const isUnclear = common !== undefined && textOfSave !== undefined && common !== this.commonBeforeSave;
		return { common: isUnclear ? commonLines(common, textOfSave) : common, inFile, reading };
	}
}

export interface LostText {
	/** Counts the readings of the file. */
	reading: number;
	common: string | undefined;
	inFile: string;
}

/**
 * The text of both. Of the done box the line of the file counts, so there is always one, and a tick by the
 * user is gone: nobody has read the new text yet. A tick that was saved and then taken away in the document
 * does not come back. Of the first line that says whose turn it is, the line of the file counts too, and it says
 * "PAUSED" if the user has taken the tick away. Without new text the user's text stays as it is.
 */
export function joinWithFile(common: string | undefined, user: string, inFile: string): string {
	const box = doneBoxLine(inFile);
	const state = stateLineOf(inFile);
	const stateOfCommon = common === undefined ? undefined : stateLineOf(common);
	const stateOfUser = stateLineOf(user);
	// What the user has typed into the line stays.
	const takesState = state !== undefined && stateOfUser !== undefined && [PAUSED, stateOfCommon].includes(stateOfUser);
	const withFile = (text: string) => {
		const withState = takesState && stateLineOf(text) !== undefined ? withStateLine(text, state) : text;
		return box === undefined ? withDoneBoxEmptied(withState) : withDoneBoxLine(withState, box);
	};
	const own = withFile(user);
	const base = common === undefined ? commonLines(own, inFile) : withFile(common);
	// Both have added a box. Without this both would stay.
	const isAddedTwice = box !== undefined && doneBoxLine(own) !== undefined && doneBoxLine(base) === undefined;
	const { text } = joinOutsideChange(base, isAddedTwice ? withoutDoneBoxLine(own) : own, inFile);
	const isSame = common !== undefined && doneBoxLine(common) === box && (!takesState || stateOfCommon === state);
	if (text === own && isSame) return user;
	const wasTicked = common !== undefined && findDoneBox(common)?.ticked === true;
	const ofUser = findDoneBox(user);
	const joined = wasTicked && ofUser?.ticked === false ? withDoneBoxEmptied(text) : text;
	// The file still has the answers that the user is changing. An empty box there is a new round.
	const isPause = findDoneBox(inFile)?.ticked && !findDoneBox(joined)?.ticked;
	return isPause ? withChange(joined, pausing(joined)) : joined;
}

/** The lines that both texts have, in their order. */
function commonLines(a: string, b: string): string {
	const [before, after] = [a.split('\n'), b.split('\n')];
	const runs = differingRuns(before, after) ?? [betweenEqualEnds(before, after)];
	const removed = new Set(runs.flatMap((run) => Array.from({ length: run.removed }, (_, i) => run.before + i)));
	return before.filter((_, i) => !removed.has(i)).join('\n');
}
