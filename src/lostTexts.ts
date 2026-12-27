/**
 * The texts of other programs that VS Code can save over before they are in the document. Decides which of them
 * are kept, and which have to come back. Knows neither VS Code nor the disk nor the time.
 */
import type { FileJoin, LostText } from './fileJoin';

export class LostTexts {
	/** Read, but not in the document yet. */
	private unsafe: LostText[] = [];
	/** VS Code has saved after that. */
	private savedOver: LostText[] = [];
	/** Whether a save of ours can write the file. Without a time limit, because a slow save can still come. */
	private canWrite = false;
	private readings = 0;

	constructor(private readonly join: Pick<FileJoin, 'isFromOutside' | 'remember'>) {}

	/** Counts the texts that were read. */
	get reading(): number {
		return this.readings;
	}

	/** Whether a text has to come back. */
	get hasSavedOver(): boolean {
		return this.savedOver.length > 0;
	}

	/** The file has this text now. */
	read(inFile: string): void {
		const reading = ++this.readings;
		if (!this.join.isFromOutside(inFile)) return;
		// Another program has replaced the text before it itself, but not if VS Code did it in between.
		if (!this.canWrite) this.unsafe = [];
		if (!this.isLast(inFile)) this.unsafe.push(this.join.remember(inFile, reading));
	}

	/** Whether this is the text that was read last. */
	isLast(inFile: string): boolean {
		return this.unsafe[this.unsafe.length - 1]?.inFile === inFile;
	}

	/** The document has the texts up to this reading. */
	areInDocument(reading: number): void {
		this.unsafe = this.unsafe.filter((lost) => lost.reading > reading);
	}

	/** The next save begins, so the one before does not write any more. It does not write either yet. */
	saveBegins(): void {
		this.canWrite = false;
	}

	/** From now on VS Code can write the file. */
	saveCanWrite(): void {
		this.canWrite = true;
	}

	fileSaved(): void {
		this.savedOver.push(...this.unsafe);
		this.unsafe = [];
		this.canWrite = false;
	}

	/** Takes out the next text that has to come back. */
	takeSavedOver(): LostText | undefined {
		// A program that empties the file first was only interrupted.
		while (this.savedOver[0]?.inFile === '') this.savedOver.shift();
		return this.savedOver.shift();
	}

	/** It could not be brought back yet. */
	putBack(lost: LostText): void {
		this.savedOver.unshift(lost);
	}
}
