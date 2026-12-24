/**
 * Keeps one document and all its views in step. It is the referee: it never writes a text that was
 * made without knowing the newest change from outside. The pages join the two and send again.
 */
import { EditQueue, type WriteResult } from './editQueue';
import type { MessageToPage } from './messages';
import { PageSync } from './pageSync';

interface PageEdit {
	text: string;
	edit: number;
	outside: number;
}

export interface SyncedDocument {
	/** The text, with `\n` as line ending. */
	readText(): string;
	/** Puts the whole text into the document; `false` means refused. */
	replaceText(text: string): Promise<boolean>;
}

export class DocumentSync {
	private readonly views = new Set<PageSync>();
	private readonly queue: EditQueue<PageSync, PageEdit>;
	/** What the first change of the document since the start of a write was; it decides whose it is. */
	private writing: { view: PageSync; edit: PageEdit; firstChange?: 'own' | 'outside' } | undefined;

	constructor(
		private readonly document: SyncedDocument,
		onRefused: () => void,
		/** The last view is closed and none of its texts waits any more. */
		private readonly onEnd: () => void,
	) {
		this.queue = new EditQueue((view, edit) => this.write(view, edit), onRefused);
	}

	addView(send: (message: MessageToPage) => void) {
		const view = new PageSync(() => this.document.readText(), send);
		this.views.add(view);
		return {
			pageLoaded: () => void view.pageLoaded(this.queue.whenEmpty()),
			pageEdited: (edit: PageEdit) => this.queue.write(view, edit),
			close: () => {
				view.close();
				// Until then the view counts outside changes for the text that waits.
				void this.queue.whenEmpty().then(() => this.forgetClosedViews());
			},
		};
	}

	/** To be called for every change of the text, whoever made it. */
	documentChanged(): void {
		const { writing } = this;
		let author: PageSync | undefined;
		if (writing && !writing.firstChange) {
			const isOwn = this.document.readText() === writing.edit.text;
			writing.firstChange = isOwn ? 'own' : 'outside';
			if (isOwn) author = writing.view;
		}
		for (const view of this.views) {
			if (view === author) view.written(writing!.edit.edit);
			else view.changedOutside();
		}
	}

	private async write(view: PageSync, edit: PageEdit): Promise<WriteResult> {
		if (!view.isUpToDate(edit.outside)) return 'out of date';
		// VS Code reports no change then.
		if (this.document.readText() === edit.text) {
			view.written(edit.edit);
			return 'written';
		}
		const writing: DocumentSync['writing'] = (this.writing = { view, edit });
		try {
			const accepted = await this.document.replaceText(edit.text);
			// The change arrives before the answer, so it is known by now whose it was.
			if (writing.firstChange === 'own') return 'written';
			if (writing.firstChange === 'outside') return 'out of date';
			return accepted ? 'written' : 'refused';
		} finally {
			this.writing = undefined;
		}
	}

	private forgetClosedViews(): void {
		const before = this.views.size;
		for (const view of this.views) {
			// Another view can have posted and closed since the queue was empty.
			if (view.isClosed && !this.queue.holds(view)) this.views.delete(view);
		}
		if (before > 0 && this.views.size === 0) this.onEnd();
	}
}
