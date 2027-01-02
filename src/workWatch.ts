/** Looks at the works for the Work Dashboard and for the text in the status bar, only as long as one of them needs it. */
import type { DashboardPage } from './dashboardMessages';
import { dashboardPage, statusText } from './workPage';
import { keepLooking, type Work, type Works } from './works';

/** What the watch needs of a window of VS Code. */
export interface WorkWindow {
	look(isForPage: boolean): Promise<Works>;
	/** Whether the user wants the text in the status bar. */
	isStatusWanted(): boolean;
	/** Whether the dashboard has a tab that is loaded. It can be hidden. */
	isPageOpen(): boolean;
	/** Without a text it hides the item. */
	showStatus(text: string | undefined): void;
	/** Sends the data to the page. A hidden page does not get it. */
	showPage(page: DashboardPage): void;
	pause(milliseconds: number): Promise<void>;
}

export class WorkWatch {
	private stopLooking: (() => void) | undefined;
	/** What the page shows. Nothing while it is closed: it would be out of date when it is opened again. */
	private last: { works: Works; page: DashboardPage; text: string } | undefined;

	constructor(private readonly window: WorkWindow) {}

	/** To be called at the start, when the setting has changed, and when the dashboard was opened or closed. */
	check(): void {
		if (!this.window.isPageOpen()) this.last = undefined;
		if (!this.window.isStatusWanted()) this.window.showStatus(undefined);
		if (!this.window.isStatusWanted() && !this.window.isPageOpen()) this.stop();
		else this.stopLooking ??= this.start();
	}

	/** The page has loaded and shows nothing yet, so it must not wait for the next look. If the look fails, the next one fills it. */
	async pageReady(): Promise<void> {
		if (this.last) return this.window.showPage(this.last.page);
		// No text of a file goes into a message.
		const works = await this.window.look(true).catch(() => undefined);
		if (works) this.show(works);
	}

	/** The work with this key, if the page shows it. The key comes from the page, so it can be anything. */
	workOf(key: unknown): Work | undefined {
		return this.last?.works.list.find((work) => work.key === key);
	}

	stop(): void {
		this.stopLooking?.();
		this.stopLooking = undefined;
	}

	/** Sends only what differs. */
	private show(works: Works): void {
		// It can have been closed during the look.
		if (!this.window.isPageOpen()) return;
		const page = dashboardPage(works);
		const text = JSON.stringify(page);
		const isSame = text === this.last?.text;
		this.last = { works, page, text };
		if (!isSame) this.window.showPage(page);
	}

	private start(): () => void {
		let isForPage = false;
		return keepLooking(
			() => this.window.look((isForPage = this.window.isPageOpen())),
			(works) => {
				this.window.showStatus(this.window.isStatusWanted() ? statusText(works) : undefined);
				// A page that was opened during the look would lose the questions that only a look for the page finds.
				if (isForPage) this.show(works);
			},
			(milliseconds) => this.window.pause(milliseconds),
		);
	}
}
