/** The Work Dashboard and its text in the status bar, put together from their parts. Knows no VS Code. */
import { type LinkDoors, openDashboardLink } from './dashboardLinks';
import type { MessageFromDashboard, MessageToDashboard } from './dashboardMessages';
import { DashboardTab, type Panel, type TabWindow } from './dashboardTab';
import type { TextSizes } from './textSize';
import { WorkWatch, type WorkWindow } from './workWatch';

export interface DashboardPanel extends Panel {
	/** A hidden page does not get it. */
	send(message: MessageToDashboard): void;
}

/** What the dashboard needs of a window of VS Code. */
export interface DashboardWindow<P extends DashboardPanel>
	extends Omit<TabWindow<P>, 'changed'>,
		Pick<WorkWindow, 'look' | 'isStatusWanted' | 'showStatus' | 'pause'> {
	/** What the links of the page in this panel open. */
	doors(panel: P): LinkDoors;
	textSizes: TextSizes<{ languageId: string }>;
}

/** The dashboard is no file, but it has the text size of the formatted view, so the settings for `[markdown]` count. */
const SIZE_SCOPE = { languageId: 'markdown' };

export class WorkDashboard<P extends DashboardPanel> {
	private readonly tab: DashboardTab<P>;
	private readonly watch: WorkWatch;
	private textSize: ReturnType<DashboardWindow<P>['textSizes']['addPage']> | undefined;

	constructor(private readonly window: DashboardWindow<P>) {
		this.tab = new DashboardTab<P>({
			dashboards: () => window.dashboards(),
			oldPages: () => window.oldPages(),
			create: (column, keepsFocus) => window.create(column, keepsFocus),
			fill: (panel) => {
				const textSize = window.textSizes.addPage(SIZE_SCOPE, (px) => panel.send({ type: 'textSize', px }));
				panel.onDidDispose(() => textSize.close());
				this.textSize = textSize;
				window.fill(panel);
			},
			changed: () => this.watch.check(),
		});
		this.watch = new WorkWatch({
			look: (isForPage) => window.look(isForPage),
			isStatusWanted: () => window.isStatusWanted(),
			// A tab that VS Code has restored and not loaded yet has no panel, and needs no look.
			isPageOpen: () => this.tab.panel !== undefined,
			showStatus: (text) => window.showStatus(text),
			showPage: (page) => this.tab.panel?.send({ type: 'page', page }),
			pause: (milliseconds) => window.pause(milliseconds),
		});
	}

	/** To be called at the start of VS Code. Never fails. */
	start(): Promise<void> {
		this.watch.check();
		return this.tab.replaceOldPages();
	}

	show(): Promise<void> {
		return this.tab.show();
	}

	restored(panel: P): void {
		this.tab.restored(panel);
	}

	/** The user has turned the text in the status bar on or off. */
	settingsChanged(): void {
		this.watch.check();
	}

	/** What the page in this panel says. Never fails. */
	async receive(panel: P, message: MessageFromDashboard): Promise<void> {
		if (message.type === 'ready') {
			this.textSize?.send();
			await this.watch.pageReady();
		} else if (message.type === 'stepTextSize') this.window.textSizes.step(SIZE_SCOPE, message.step);
		else if (message.type === 'open') await openDashboardLink(this.watch.workOf(message.key), message.what, this.window.doors(panel));
	}

	stop(): void {
		this.watch.stop();
	}
}
