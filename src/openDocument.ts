/** One document with all its pages: carries out what the pages ask for. Knows no VS Code. */
import { DocumentSync, type SyncedDocument } from './documentSync';
import { findDoneBox } from './doneBox';
import type { MessageFromPage, MessageToPage } from './messages';
import { SaveState } from './saveState';
import { saveDocument, sendDocument } from './sending';

export interface HostDocument extends SyncedDocument {
	/** VS Code's mark for unsaved changes. */
	isDirty(): boolean;
	/** The text of the file as it is on the disk now, with `\n` as line ending. */
	readFile(): Promise<string>;
	/** Returns whether VS Code did it. */
	save(): Promise<boolean>;
}

export class OpenDocument {
	private readonly sync: DocumentSync;
	private readonly saveState: SaveState;
	private readonly pages = new Set<(message: MessageToPage) => void>();

	constructor(
		private readonly document: HostDocument,
		onRefused: () => void,
		/** The last page is closed and none of its texts waits any more. */
		onEnd: () => void,
	) {
		this.sync = new DocumentSync(document, onRefused, onEnd);
		this.saveState = new SaveState(
			{
				isNeeded: () => findDoneBox(document.readText())?.ticked === true,
				isDirty: () => document.isDirty(),
				readText: () => document.readText(),
				readFile: () => document.readFile(),
			},
			(state) => this.pages.forEach((send) => send({ type: 'saveState', ...state })),
		);
	}

	addPage(send: (message: MessageToPage) => void) {
		const view = this.sync.addView(send);
		this.pages.add(send);
		return {
			receive: (message: MessageFromPage): void => {
				switch (message.type) {
					case 'initialized':
						view.pageLoaded();
						send({ type: 'saveState', ...this.saveState.current });
						void this.saveState.check();
						return;
					case 'webviewChanged':
						view.pageEdited(message);
						return;
					case 'send':
						void sendDocument(view, message, () => this.save(true)).then((result) => {
							// VS Code throws for a page that was closed in the meantime.
							if (this.pages.has(send)) send({ type: 'sendEnded', result });
						});
						return;
					case 'save':
						void saveDocument(view, () => this.save(false));
				}
			},
			close: () => {
				view.close();
				this.pages.delete(send);
			},
		};
	}

	/** To be called for every change of the text, whoever made it. */
	textChanged(): void {
		// First, so that no page takes its written edit for a saved one.
		this.saveState.textChanged();
		this.sync.documentChanged();
	}

	/** To be called whenever the mark for unsaved changes was set or removed. */
	markChanged(): void {
		this.saveState.markChanged();
	}

	/** To be called when a save begins, also one by the user or by VS Code itself. */
	saveStarts(): void {
		this.saveState.saveStarts();
	}

	/** To be called after every save, also one by the user or by VS Code itself. */
	fileSaved(): void {
		this.saveState.fileSaved();
	}

	/** Only what was sent may be saved with the ticked box. "Save" saves all there is, like Ctrl+S. */
	private save(onlyThisText: boolean): Promise<void> {
		return this.saveState.duringSave(() => this.document.save(), onlyThisText);
	}
}
