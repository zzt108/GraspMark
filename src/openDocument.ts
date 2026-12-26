/** One document with all its pages: carries out what the pages ask for. Knows no VS Code. */
import { DocumentSync, type SyncedDocument } from './documentSync';
import { findDoneBox } from './doneBox';
import type { MessageFromPage, MessageToPage } from './messages';
import { SaveState } from './saveState';
import { saveDocument, sendDocument } from './sending';

export interface HostDocument extends SyncedDocument {
	/** VS Code's mark for unsaved changes. */
	isDirty(): boolean;
	/** Reads the file and compares it with the document. */
	matchesFile(): Promise<boolean>;
	/** Whether it worked is read from the document afterwards. */
	save(): Promise<unknown>;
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
				matchesFile: () => document.matchesFile(),
			},
			(saved) => this.pages.forEach((send) => send({ type: 'saveState', saved })),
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
						send({ type: 'saveState', saved: this.saveState.saved });
						void this.saveState.check();
						return;
					case 'webviewChanged':
						view.pageEdited(message);
						return;
					case 'send':
						void sendDocument(view, message, this.save).then((result) => {
							// VS Code throws for a page that was closed in the meantime.
							if (this.pages.has(send)) send({ type: 'sendEnded', result });
						});
						return;
					case 'save':
						void saveDocument(view, this.save);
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

	/** To be called after a save and whenever the mark for unsaved changes was set or removed. */
	markChanged(): void {
		void this.saveState.check();
	}

	private readonly save = async (): Promise<void> => {
		await this.document.save();
		await this.saveState.check();
	};
}
