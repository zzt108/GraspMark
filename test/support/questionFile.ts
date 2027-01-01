/** A question file with the real host code. Only VS Code's document and the disk are stand-ins. */
import type { MessageFromPage, MessageToPage } from '../../src/messages.ts';
import { OpenDocument } from '../../src/openDocument.ts';
import { wait } from '../../src/fileOnDisk.ts';
import { VsCodeFile, type WrittenHow } from './vsCodeFile.ts';

export class QuestionFile {
	private readonly vsCode: VsCodeFile;
	/** The next edits and saves wait until `goOn`. */
	private held: (() => void)[] | undefined;
	/** VS Code refuses the changes that are asked for. */
	refusesChanges = false;
	/** VS Code refuses the saves, for example because the file is write-protected. */
	refusesSaves = false;
	/** VS Code takes away the spaces at the ends of the lines when it saves. */
	trimsSpaces = false;
	/** VS Code loads the file only after half a second. */
	loadsLate = false;
	/** The file watcher does not tell of a change. */
	watcherIsSilent = false;
	/** How long each reading of the file takes, in milliseconds. */
	readingTakes = 0;
	/** How often VS Code has written the file. */
	saves = 0;
	readonly errors: string[] = [];
	readonly host: OpenDocument;

	/**
	 * With a `text` of its own the document has unsaved changes before the first view is opened. Another
	 * program has written `writtenBefore` by then, over the text that VS Code knows.
	 */
	constructor(onDisk: string, text = onDisk, writtenBefore?: string, isOnlyRead = false) {
		this.vsCode = new VsCodeFile(onDisk, text, {
			step: async (run, what) => {
				if (what === 'watch' && this.watcherIsSilent) return new Promise(() => undefined);
				if (what === 'load' && this.loadsLate) await wait(500);
				if ((what === 'edit' || what === 'write') && this.held) await new Promise<void>((resolve) => this.held!.push(resolve));
				return run();
			},
			reading: async (run) => {
				if (this.readingTakes) await wait(this.readingTakes);
				return run();
			},
		});
		if (writtenBefore !== undefined) this.vsCode.file = { text: writtenBefore, time: this.vsCode.file.time + 1 };
		this.vsCode.refusesEdit = () => this.refusesChanges;
		this.vsCode.refusesSave = () => this.refusesSaves;
		this.vsCode.onWrite = () => this.saves++;
		this.vsCode.formatter = (written) => (this.trimsSpaces ? written.replace(/ +$/gm, '') : written);
		this.host = new OpenDocument(
			{
				isOnlyRead,
				readText: () => this.vsCode.text,
				replaceText: (newText) => this.vsCode.edit(newText),
				isDirty: () => this.vsCode.isMarked,
				disk: this.vsCode.disk,
				save: () => this.vsCode.save(),
				readEngine: async () => undefined,
				readInclude: async () => undefined,
				copyText: async () => true,
			},
			() => this.errors.push('refused'),
			() => undefined,
		);
		this.vsCode.host = this.host;
	}

	get text(): string {
		return this.vsCode.text;
	}

	get onDisk(): string {
		return this.vsCode.file.text;
	}

	/** The time of the file. */
	get time(): number {
		return this.vsCode.file.time;
	}

	/** The encoding of the document cannot read the file any more. */
	makeUnreadable(): void {
		this.vsCode.isReadable = false;
	}

	/** Takes a page in, as `connectHost` of the editor page. */
	readonly connect = (send: (message: MessageToPage) => void): ((message: MessageFromPage) => void) =>
		this.host.addPage(send).receive;

	/** From another editor. */
	change(text: string): void {
		this.vsCode.change(text);
	}

	/** Another program writes the file. VS Code takes it in only without unsaved changes. */
	writeOnDisk(text: string, how?: WrittenHow): void {
		this.vsCode.writeOnDisk(text, how);
	}

	/** "File: Revert File". */
	revert(): void {
		this.vsCode.revert();
	}

	/** Ctrl+S. */
	save(): Promise<boolean> {
		return this.vsCode.save();
	}

	hold(): void {
		this.held ??= [];
	}

	/** How many edits and saves wait. */
	get waiting(): number {
		return this.held?.length ?? 0;
	}

	/** Lets the oldest go on, or with `all` everything from now on. */
	goOn(how: 'one' | 'all'): void {
		if (how === 'one') return this.held?.shift()?.();
		const { held } = this;
		this.held = undefined;
		held?.forEach((run) => run());
	}
}
