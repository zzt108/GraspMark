/** What Playwright saw in VS Code with the installed package. It holds no judgement. */
export type View = 'plain text' | 'formatted view' | 'neither';
export type SwitchWith = 'button' | 'Ctrl+Shift+E';

export interface Switch {
	from: View;
	with: SwitchWith;
	to: View;
	/** The name on the active tab after the switch. */
	activeFile: string;
}

export interface WindowObservations {
	/** The view that opened when `a.md` was clicked in the Explorer. */
	openedFromExplorer?: View;
	switches: Switch[];
	/** `alpha` opened in the formatted view, `x` typed at its end and saved. */
	typed?: {
		shownText: string;
		/** The CSS `display` of the toolbar; `flex` only with the editor's styles. */
		toolbarDisplay: string;
		bytesAfterSaving: string;
	};
	/** `xyz` typed without a pause directly after opening `alpha`, saved a second later. */
	typedFast?: { bytesAfterSaving: string };
	/** `xyz` typed and saved at once, then saved a second time. */
	savedAtOnce?: { shownText: string; bytesAfterSecondSave: string };
	/** Set when the harness failed; never a result of the code under test. */
	harnessError?: string;
}
