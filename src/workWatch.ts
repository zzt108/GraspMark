/** Looks at the works for the page and for the text in the status bar, only as long as one of them needs it. */
import { keepLooking, type Works } from './works';
import { pageWriter, statusText } from './workPage';

/** What the watch needs of a window of VS Code. */
export interface WorkWindow {
	look(isForPage: boolean): Promise<Works>;
	/** Whether the user wants the text in the status bar. */
	isStatusWanted(): boolean;
	isPageOpen(): boolean;
	/** Without a text it hides the item. */
	showStatus(text: string | undefined): void;
	/** Gets the whole text of the page, only when it has changed. */
	writePage(text: string): void;
	pause(milliseconds: number): Promise<void>;
}

export class WorkWatch {
	private stopLooking: (() => void) | undefined;
	private readonly write: (works: Works) => void;

	constructor(private readonly window: WorkWindow) {
		this.write = pageWriter((text) => window.writePage(text));
	}

	/** To be called at the start, when the setting has changed, and when a tab was opened or closed. */
	check(): void {
		if (!this.window.isStatusWanted()) this.window.showStatus(undefined);
		if (!this.window.isStatusWanted() && !this.window.isPageOpen()) this.stop();
		else this.stopLooking ??= this.start();
	}

	/** For a page that VS Code opens now: it must not wait for the next look. If the look fails, the page stays as it is. */
	async fillPage(): Promise<void> {
		// No text of a file goes into a message.
		const works = await this.window.look(true).catch(() => undefined);
		if (works) this.write(works);
	}

	stop(): void {
		this.stopLooking?.();
		this.stopLooking = undefined;
	}

	private start(): () => void {
		let isForPage = false;
		return keepLooking(
			() => this.window.look((isForPage = this.window.isPageOpen())),
			(works) => {
				this.window.showStatus(this.window.isStatusWanted() ? statusText(works) : undefined);
				// A page that was opened during the look would lose the questions that only a look for the page finds.
				if (isForPage) this.write(works);
			},
			(milliseconds) => this.window.pause(milliseconds),
		);
	}
}
