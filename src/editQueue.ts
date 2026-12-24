/**
 * Carries out the changes of one document one after the other. VS Code drops a change that starts
 * before the one before it has finished.
 */

/** `out of date`: made without knowing the newest outside change. Its page sends it again. */
export type WriteResult = 'written' | 'refused' | 'out of date';

export class EditQueue<View, Edit> {
	/** One edit for each view, the newest: every edit holds the whole text. */
	private readonly waiting = new Map<View, Edit>();
	private running: View | undefined;
	private refusalReported = false;
	private emptyListeners: (() => void)[] = [];

	constructor(
		private readonly change: (view: View, edit: Edit) => Promise<WriteResult>,
		private readonly onRefused: () => void,
	) {}

	write(view: View, edit: Edit): void {
		this.waiting.set(view, edit);
		if (this.running === undefined) void this.run();
	}

	/** Whether an edit of this view runs or waits. */
	holds(view: View): boolean {
		return this.running === view || this.waiting.has(view);
	}

	/** Resolves when nothing runs and nothing waits. */
	whenEmpty(): Promise<void> {
		if (this.running === undefined) return Promise.resolve();
		return new Promise((resolve) => this.emptyListeners.push(resolve));
	}

	private async run(): Promise<void> {
		for (;;) {
			const next = this.waiting.entries().next();
			if (next.done) break;
			const [view, edit] = next.value;
			this.waiting.delete(view);
			this.running = view;
			const result = await this.tryChange(view, edit);
			if (result === 'written') {
				this.refusalReported = false;
			} else if (result === 'refused' && !this.waiting.has(view) && !this.refusalReported) {
				// With a newer text of the same view waiting, that one decides.
				this.refusalReported = true;
				this.onRefused();
			}
		}
		this.running = undefined;
		this.emptyListeners.splice(0).forEach((resolve) => resolve());
	}

	/** An exception counts as refused. */
	private async tryChange(view: View, edit: Edit): Promise<WriteResult> {
		try {
			return await this.change(view, edit);
		} catch {
			return 'refused';
		}
	}
}
