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
	private busy = false;
	/** Tasks that run alone, each with the views whose waiting edits come before it. */
	private readonly tasks: { before: Set<View>; run: () => Promise<void> }[] = [];
	private refusalReported = false;
	private emptyListeners: (() => void)[] = [];

	constructor(
		private readonly change: (view: View, edit: Edit) => Promise<WriteResult>,
		private readonly onRefused: () => void,
	) {}

	write(view: View, edit: Edit): void {
		this.waiting.set(view, edit);
		if (!this.busy) void this.run();
	}

	/** Runs the task when the edits that run or wait now are over. Meanwhile no edit runs. */
	alone<Result>(task: () => Promise<Result>): Promise<Result> {
		return new Promise((resolve, reject) => {
			const run = () => task().then(resolve, reject);
			this.tasks.push({ before: new Set(this.waiting.keys()), run });
			if (!this.busy) void this.run();
		});
	}

	/** Whether an edit of this view runs or waits. */
	holds(view: View): boolean {
		return this.running === view || this.waiting.has(view);
	}

	/** Whether an edit of any view runs or waits. */
	get holdsEdit(): boolean {
		return this.running !== undefined || this.waiting.size > 0;
	}

	/** Resolves when nothing runs and nothing waits. */
	whenEmpty(): Promise<void> {
		if (!this.busy) return Promise.resolve();
		return new Promise((resolve) => this.emptyListeners.push(resolve));
	}

	private async run(): Promise<void> {
		this.busy = true;
		for (;;) {
			const task = this.tasks[0];
			if (task && task.before.size === 0) {
				this.tasks.shift();
				await task.run();
				continue;
			}
			const next = task ? this.nextOf(task.before) : this.waiting.entries().next().value;
			if (!next) break;
			const [view, edit] = next;
			this.waiting.delete(view);
			for (const { before } of this.tasks) before.delete(view);
			this.running = view;
			const result = await this.tryChange(view, edit);
			this.running = undefined;
			if (result === 'written') {
				this.refusalReported = false;
			} else if (result === 'refused' && !this.waiting.has(view) && !this.refusalReported) {
				// With a newer text of the same view waiting, that one decides.
				this.refusalReported = true;
				this.onRefused();
			}
		}
		this.busy = false;
		this.emptyListeners.splice(0).forEach((resolve) => resolve());
	}

	/** The first of these views that has an edit waiting. */
	private nextOf(views: Set<View>): [View, Edit] | undefined {
		for (const entry of this.waiting) if (views.has(entry[0])) return entry;
		return undefined;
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
