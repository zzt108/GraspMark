/**
 * A question file with the real host code. Only VS Code's document and the disk are stand-ins; they
 * behave as measured with VS Code 1.151.1 (`.doc/26-12-25 Send button/todo.md`, task 1).
 */
import type { MessageFromPage, MessageToPage } from '../../src/messages.ts';
import { OpenDocument } from '../../src/openDocument.ts';

export class QuestionFile {
	text: string;
	dirty = false;
	/** The next changes and saves wait until `goOn`. */
	private held: (() => void)[] | undefined;
	/** VS Code refuses the changes that are asked for. */
	refusesChanges = false;
	/** VS Code refuses the saves, for example because the file is write-protected. */
	refusesSaves = false;
	/** VS Code takes away the spaces at the ends of the lines when it saves. */
	trimsSpaces = false;
	readonly errors: string[] = [];
	readonly host: OpenDocument;

	/** With a `text` of its own the document has unsaved changes before the first view is opened. */
	constructor(public onDisk: string, text = onDisk) {
		this.text = text;
		this.dirty = text !== onDisk;
		this.host = new OpenDocument(
			{
				readText: () => this.text,
				replaceText: async (text) => {
					const before = this.text;
					await this.turn();
					if (this.refusesChanges || this.text !== before) return false;
					this.change(text);
					return true;
				},
				isDirty: () => this.dirty,
				readFile: async () => this.onDisk,
				save: () => this.save(),
			},
			() => this.errors.push('refused'),
			() => undefined,
		);
	}

	/** Takes a page in, as `connectHost` of the editor page. */
	readonly connect = (send: (message: MessageToPage) => void): ((message: MessageFromPage) => void) =>
		this.host.addPage(send).receive;

	/** From another editor or, without unsaved changes, from the disk. */
	change(text: string): void {
		if (text === this.text) return;
		this.text = text;
		// VS Code tells of the text first and sets its mark afterwards.
		this.host.textChanged();
		this.dirty = this.text !== this.onDisk;
		this.host.markChanged();
	}

	/** Another program writes the file. VS Code takes it in only without unsaved changes. */
	writeOnDisk(text: string): void {
		const { dirty } = this;
		this.onDisk = text;
		if (dirty) this.newerOnDisk = true;
		else this.change(text);
	}
	private newerOnDisk = false;

	/** The same, but with the length of the old text or an older time: VS Code would save over it. */
	writeUnnoticed(text: string): void {
		this.onDisk = text;
	}

	/** "File: Revert File": VS Code loads the file, whatever the document holds. */
	revert(): void {
		this.newerOnDisk = false;
		this.text = this.onDisk;
		this.host.textChanged();
		this.dirty = false;
		this.host.markChanged();
	}

	async save(): Promise<boolean> {
		if (!this.dirty && this.text === this.onDisk) return true;
		this.host.saveStarts();
		if (this.trimsSpaces) this.change(this.text.replace(/ +$/gm, ''));
		const { text } = this;
		await this.turn();
		if (this.newerOnDisk || this.refusesSaves) return false;
		this.onDisk = text;
		// Also when the text has changed meanwhile: then the mark says too little.
		this.dirty = false;
		this.host.markChanged();
		this.host.fileSaved();
		return true;
	}

	hold(): void {
		this.held ??= [];
	}

	/** How many changes and saves wait. */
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

	private turn(): Promise<void> {
		return this.held ? new Promise((resolve) => this.held!.push(resolve)) : Promise.resolve();
	}
}
