/** Sends a formatted view to the place that a link names. Knows no VS Code. */
import { isSameFile } from './linkTarget';

/** VS Code tells of a view that it opens at once. Later, only the user can have opened one. */
const LONGEST_WAIT_MS = 5000;

export interface FormattedView {
	/** Its document, as `fileOf` in `vsCodeLinks.ts` names it. */
	file: string;
	/** The number of its group. */
	column(): number | undefined;
	goTo(fragment: string): void;
}

interface OpenView {
	view: FormattedView;
	/** Its page listens. */
	isReady: boolean;
	/** Where it goes when its page listens. */
	place?: string;
}

export class FormattedViews {
	private readonly open = new Set<OpenView>();
	/** For a view that VS Code opens, but has not told of yet. */
	private wanted: { file: string; column: number; fragment: string; since: number } | undefined;

	constructor(private readonly platform: string) {}

	add(view: FormattedView): { initialized(): void; closed(): void } {
		const opened: OpenView = { view, isReady: false };
		this.open.add(opened);
		this.handOver();
		return {
			// Also called when the page is loaded again.
			initialized: () => {
				opened.isReady = true;
				this.send(opened);
			},
			closed: () => void this.open.delete(opened),
		};
	}

	/** To be called when VS Code has brought the view of this file in this group to the front. */
	goTo(file: string, column: number, fragment: string): void {
		this.wanted = { file, column, fragment, since: Date.now() };
		this.handOver();
	}

	/** From here on the place belongs to the view, and goes away with it. */
	private handOver(): void {
		const { wanted } = this;
		if (!wanted || Date.now() - wanted.since > LONGEST_WAIT_MS) return;
		// VS Code goes on with the name that it saw first, also when the link writes it with other large letters.
		const opened = [...this.open].find(
			({ view }) => isSameFile(view.file, wanted.file, this.platform) && view.column() === wanted.column
		);
		if (!opened) return;
		this.wanted = undefined;
		opened.place = wanted.fragment;
		this.send(opened);
	}

	private send(opened: OpenView): void {
		const { place, isReady, view } = opened;
		// VS Code throws for a page that was closed in the meantime.
		if (place === undefined || !isReady || !this.open.has(opened)) return;
		opened.place = undefined;
		view.goTo(place);
	}
}
