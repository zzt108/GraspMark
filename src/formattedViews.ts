/** Sends a formatted view to the place that a link names. Knows no VS Code. */

export interface FormattedView {
	/** The address of its document, as VS Code writes it. */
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
	private wanted: { file: string; column: number; fragment: string } | undefined;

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
		this.wanted = { file, column, fragment };
		this.handOver();
	}

	/** From here on the place belongs to the view, and goes away with it. */
	private handOver(): void {
		const { wanted } = this;
		if (!wanted) return;
		const opened = [...this.open].find(({ view }) => view.file === wanted.file && view.column() === wanted.column);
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
