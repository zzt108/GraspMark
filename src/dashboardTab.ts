/** Keeps a window of VS Code to one tab with the Work Dashboard, also after a restart. Knows no VS Code. */

/** A tab that VS Code names, also one that it has restored and not loaded yet. */
export interface ListedTab {
	/** The number of its group. */
	column: number;
	/** Whether its group shows it. */
	isInFront: boolean;
	close(): PromiseLike<unknown>;
}

export interface Panel {
	reveal(): void;
	dispose(): void;
	onDidDispose(run: () => void): unknown;
}

export interface TabWindow<P extends Panel> {
	/** The tabs of the dashboard. */
	dashboards(): ListedTab[];
	/** The tabs of the page "Work", which was a Markdown text in earlier versions. */
	oldPages(): ListedTab[];
	/** Without a column, the panel opens there where the user is. */
	create(column: number | undefined, keepsFocus: boolean): P;
	/** Gives the new panel its page. */
	fill(panel: P): void;
	/** A panel was opened or closed. */
	changed(): void;
}

export class DashboardTab<P extends Panel> {
	private shown: P | undefined;

	constructor(private readonly window: TabWindow<P>) {}

	/** Nothing while there is no tab, and also while VS Code has not loaded the restored one. */
	get panel(): P | undefined {
		return this.shown;
	}

	/** The user wants to see the dashboard. */
	async show(): Promise<void> {
		if (this.shown) return this.shown.reveal();
		// A tab that is not loaded has no panel that could be brought to the front.
		const restored = this.window.dashboards();
		await closeAll(restored);
		// Meanwhile, VS Code can have loaded it, or the user can have clicked twice.
		if (this.panel) return this.panel.reveal();
		this.take(this.window.create(restored[0]?.column, false));
	}

	/** VS Code loads the page of a restored tab. */
	restored(panel: P): void {
		if (this.shown) panel.dispose();
		else this.take(panel);
	}

	/** To be called at the start. The user finds the dashboard there where the old page was in front. */
	async replaceOldPages(): Promise<void> {
		const old = this.window.oldPages();
		const inFront = old.find(({ isInFront }) => isInFront);
		// First, because a group without a tab goes away.
		if (inFront && !this.shown && !this.window.dashboards().length) this.take(this.window.create(inFront.column, true));
		await closeAll(old);
	}

	private take(panel: P): void {
		this.shown = panel;
		panel.onDidDispose(() => {
			if (this.shown === panel) this.shown = undefined;
			this.window.changed();
		});
		this.window.fill(panel);
		this.window.changed();
	}
}

/** VS Code refuses a tab that is gone already. */
const closeAll = (tabs: ListedTab[]) => Promise.all(tabs.map(async (tab) => tab.close()).map((closing) => closing.catch(() => undefined)));
