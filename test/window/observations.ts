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

/** What was typed into which text, so that the examples can compare both with their own. */
export interface Typed {
	openedText: string;
	typedKeys: string;
}

export interface WindowObservations {
	/** The view that opened when the file was clicked in the Explorer. */
	openedFromExplorer?: { file: string; view: View };
	switches: Switch[];
	/** Typed at the end of a text in the formatted view and saved. */
	typed?: Typed & {
		shownText: string;
		/** The CSS `display` of the toolbar; `flex` only with the editor's styles. */
		toolbarDisplay: string;
		bytesAfterSaving: string;
	};
	/** Typed without a pause directly after opening, saved a second later. */
	typedFast?: Typed & { bytesAfterSaving: string };
	/** Typed and saved at once, then saved a second time. */
	savedAtOnce?: Typed & { shownText: string; bytesAfterSecondSave: string };
	/** Set when the harness failed; never a result of the code under test. */
	harnessError?: string;
}
