/** One document with all its pages: carries out what the pages ask for. Knows no VS Code. */
import { DocumentSync, type SyncedDocument } from './documentSync';
import { findDoneBox, withDoneBoxTicked } from './doneBox';
import type { IncludedFile } from './includeFiles';
import type { EnginePart, MessageFromPage, MessageToPage } from './messages';
import type { Disk } from './fileOnDisk';
import { FileSync } from './fileSync';
import { SaveState } from './saveState';
import { Pause, saveDocument, sendDocument } from './sending';
import { lineOfClaude, resuming, withChange } from './stateLine';

export interface HostDocument extends SyncedDocument {
	/** The pages show the text, and nothing that they ask for changes or saves it. */
	readonly isOnlyRead?: boolean;
	/** VS Code's mark for unsaved changes. */
	isDirty(): boolean;
	readonly disk: Disk;
	/** Returns whether VS Code did it. */
	save(): Promise<boolean>;
	/** Returns nothing if the file cannot be read. */
	readEngine(part: EnginePart): Promise<string | undefined>;
	/** Returns nothing for a file that may not or cannot be read. */
	readInclude(path: string, from: string | undefined): Promise<IncludedFile | undefined>;
	/** Returns whether the clipboard holds the text. */
	copyText(text: string): Promise<boolean>;
}

/** What a page asks for to change or to save the text. */
const WRITES: MessageFromPage['type'][] = ['webviewChanged', 'send', 'save', 'saveAnswer', 'merge'];

export class OpenDocument {
	private readonly sync: DocumentSync;
	private readonly saveState: SaveState;
	private readonly file: FileSync;
	private readonly pause: Pause;
	/** At the last change of the text. */
	private hasTickedBox: boolean;
	/** The last first line that said that Claude has the answers. It comes back when the user sends after a pause. */
	private lineOfClaude: string | undefined;
	private readonly pages = new Set<(message: MessageToPage) => void>();

	constructor(
		private readonly document: HostDocument,
		onRefused: () => void,
		/** The last page is closed and none of its texts waits any more. */
		onEnd: () => void,
	) {
		this.hasTickedBox = this.readTickedBox();
		this.noteLine(document.readText());
		this.sync = new DocumentSync(document, onRefused, () => {
			void this.file.close();
			onEnd();
		});
		this.saveState = new SaveState(
			{
				isNeeded: () => this.readTickedBox(),
				isDirty: () => document.isDirty(),
				isInFile: () => this.file.hasWholeText(),
			},
			(state) => this.pages.forEach((send) => send({ type: 'saveState', ...state })),
		);
		this.file = new FileSync(
			document,
			document.disk,
			(change) => this.sync.changeText(change),
			(problem) => {
				this.saveState.problemChanged(problem);
				this.pause.fileChanged();
			},
		);
		this.pause = new Pause(
			{
				joinFile: async () => {
					const inFile = await this.file.joinFile();
					// Claude can have written it during the change of the user, so the document never had it.
					if (inFile !== undefined) this.noteLine(inFile);
					return inFile;
				},
				save: (isWanted) => this.save(isWanted),
			},
			(isUnsaved) => this.saveState.pauseChanged(isUnsaved),
		);
	}

	private readTickedBox(): boolean {
		return findDoneBox(this.document.readText())?.ticked === true;
	}

	private noteLine(text: string): void {
		this.lineOfClaude = lineOfClaude(text) ?? this.lineOfClaude;
	}

	/** The text as it is sent. */
	private readonly ticked = (text: string): string | undefined => {
		const ticked = withDoneBoxTicked(text);
		return ticked === undefined ? undefined : withChange(ticked, resuming(ticked, this.lineOfClaude));
	};

	addPage(send: (message: MessageToPage) => void) {
		const view = this.sync.addView(send);
		this.pages.add(send);
		// VS Code throws for a page that was closed in the meantime.
		const answer = (message: MessageToPage) => {
			if (this.pages.has(send)) send(message);
		};
		return {
			receive: (message: MessageFromPage): void => {
				// The page does not ask for it. VS Code would let it into the document, and lose it later without a word.
				if (this.document.isOnlyRead && WRITES.includes(message.type)) return;
				switch (message.type) {
					case 'initialized':
						if (this.document.isOnlyRead) send({ type: 'onlyRead' });
						view.pageLoaded();
						send({ type: 'saveState', ...this.saveState.current });
						void this.saveState.check();
						return;
					case 'webviewChanged':
						view.pageEdited(message);
						return;
					case 'send':
						void sendDocument(view, message, this.file, () => this.saveSent(), this.ticked).then((result) =>
							answer({ type: 'sendEnded', result })
						);
						return;
					case 'save':
						void saveDocument(view, this.file, () => this.save(), () => this.pause.isReported);
						return;
					case 'saveAnswer':
						// The joining with newer text of the file is a part of the save.
						void saveDocument(view, this.file, () => this.save(() => !this.readTickedBox()), () => true);
						return;
					case 'merge':
						void this.file.merge();
						return;
					case 'needEngine': {
						const { part } = message;
						void this.document.readEngine(part).then((code) => answer({ type: 'engine', part, code }));
						return;
					}
					case 'readInclude': {
						const { id, path, from } = message;
						void this.document.readInclude(path, from).then((file) => answer({ type: 'include', id, ...file }));
						return;
					}
					case 'copy': {
						const { id, text } = message;
						void this.document.copyText(text).then((isCopied) => answer({ type: 'copied', id, isCopied }));
					}
				}
			},
			close: () => {
				view.close();
				this.pages.delete(send);
			},
		};
	}

	/** Whether the user has done something in the page that is not in the file yet. */
	get hasUnsaved(): boolean {
		return this.document.isDirty() || this.sync.hasWaitingEdit || this.pause.isReported;
	}

	/** To be called for every change of the text, whoever made it. */
	textChanged(): void {
		const hadTickedBox = this.hasTickedBox;
		this.hasTickedBox = this.readTickedBox();
		// First, so that no page takes its written edit for a saved one.
		this.saveState.textChanged();
		this.file.textChanged();
		const isFromView = this.sync.documentChanged();
		if (!isFromView) this.noteLine(this.document.readText());
		if (this.hasTickedBox) this.pause.ends();
		else if (hadTickedBox && isFromView) this.pause.begins();
	}

	/** To be called whenever the mark for unsaved changes was set or removed. */
	markChanged(): void {
		void this.saveState.check();
		this.file.markChanged();
	}

	/** To be called when a save begins, also one by the user or by VS Code itself, which has to wait for the end. */
	saveStarts(): Promise<void> {
		return this.file.beforeSave();
	}

	/** To be called when the file on the disk may have changed. */
	fileChanged(): void {
		void this.file.fileChanged();
		this.pause.fileChanged();
	}

	/** To be called after every save, also one by the user or by VS Code itself. */
	fileSaved(): void {
		this.saveState.fileSaved();
		this.file.fileSaved();
		this.pause.fileSaved();
	}

	/** To be called when the extension stops. */
	stop(): Promise<void> {
		return this.file.close();
	}

	/** Only what was sent may be saved with the ticked box. */
	private saveSent(): Promise<void> {
		const text = this.document.readText();
		return this.save(() => text === this.document.readText());
	}

	/** Saves all there is, like Ctrl+S. `isWanted` is asked at the last moment. */
	private async save(isWanted = () => true): Promise<void> {
		await this.file.whenNoSaveWaits();
		if (!isWanted()) return;
		await this.saveState.duringSave(async () => {
			const isSaved = await this.document.save();
			if (!isSaved) this.file.saveRefused();
			return isSaved;
		});
	}
}
