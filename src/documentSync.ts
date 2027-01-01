/**
 * Keeps one document and all its views in step. It is the referee: it never writes a text that was
 * made without knowing the newest change from outside. The pages join the two and send again.
 */
import { EditQueue, type WriteResult } from './editQueue';
import type { TextMessage } from './messages';
import { PageSync } from './pageSync';

interface PageEdit {
	text: string;
	edit: number;
	outside: number;
}

/** The numbers of the page's last edit and of the newest outside change that it knows. */
export interface KnownByPage {
	edit: number;
	outside: number;
}

/** `changed`: the document holds something newer than the page knew. */
export type HostChangeResult = 'written' | 'changed' | 'failed';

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

	addView(send: (message: TextMessage) => void) {
		const view = new PageSync(() => this.document.readText(), send);
		this.views.add(view);
		return {
			pageLoaded: () => void view.pageLoaded(this.queue.whenEmpty()),
			pageEdited: (edit: PageEdit) => this.queue.write(view, edit),
			/** A change by the host itself. All pages get it as a change from outside. */
			changeText: (known: KnownByPage, change: (text: string) => string | undefined) =>
				this.queue.alone(() => this.changeByHost(view, known, change)),
			whenWritten: () => this.queue.alone(async () => undefined),
			close: () => {
				view.close();
				// Until then the view counts outside changes for the text that waits.
				void this.queue.whenEmpty().then(() => this.forgetClosedViews());
			},
		};
	}

	/**
	 * A change by the host that no page asked for, after the edits that wait. `change` returns `undefined` for
	 * no change. Returns whether nothing is left to do.
	 */
	changeText(change: () => string | undefined): Promise<boolean> {
		return this.queue.alone(async () => {
			const text = change();
			return text === undefined || this.document.replaceText(text).catch(() => false);
		});
	}

	/** Whether an edit of a page is not in the document yet. */
	get hasWaitingEdit(): boolean {
		return this.queue.holdsEdit;
	}

	/** To be called for every change of the text, whoever made it. Returns whether it was made in a view. */
	documentChanged(): boolean {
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
		return author !== undefined;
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

	private async changeByHost(
		view: PageSync,
		known: KnownByPage,
		change: (text: string) => string | undefined,
	): Promise<HostChangeResult> {
		const lastEdit = view.compareEdit(known.edit);
		if (!view.isUpToDate(known.outside) || lastEdit === 'newer is') return 'changed';
		const before = this.document.readText();
		const text = change(before);
		if (lastEdit === 'older is' || text === undefined) return 'failed';
		if (text === before) return 'written';
		const accepted = await this.document.replaceText(text).catch(() => false);
		if (accepted) return 'written';
		return this.document.readText() === before ? 'failed' : 'changed';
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
