/** What the probe saw in one VS Code run, as written to the JSON file. It holds no judgement. */
export interface Observations {
	/** Every `console` call of the extension host, with the full values of all arguments. */
	logLines: string[];
	/** Files opened and closed in the real window, by file name. */
	openedAndClosed: Record<string, OpenedAndClosed>;
	/** Texts posted to the unchanged host code, by file name. */
	editedThroughHost: Record<string, EditedThroughHost>;
	/** Missing only when the probe failed. */
	changedOutside?: ChangedOutside;
	/** Set when the probe itself failed; never a result of the code under test. */
	harnessError?: string;
}

export interface OpenedAndClosed {
	/** The page reported `initialized` within the time limit. */
	pageReady: boolean;
	/** A tab with the formatted view of this file was open. */
	formattedViewOpen: boolean;
	/** The document was marked as changed after the settle time. */
	markedAsChanged: boolean;
	/** The bytes of the file after closing, as base64. */
	bytesAfterClosing: string;
}

export interface EditedThroughHost {
	/** The document changed within the time limit after the text was posted. */
	documentChanged: boolean;
	/** The text of the document after the change, before saving. */
	documentText: string;
	textsSentToPage: string[];
	/** The bytes of the file after saving, as base64. */
	bytesAfterSaving: string;
}

export interface ChangedOutside {
	textsWhenOpened: string[];
	/** The text of the document after the change. */
	documentText: string;
	/** The texts sent to the page within one second after the change. */
	textsAfterChange: string[];
}

/** Environment variables that `runProbe.ts` uses to talk to the probe. */
export const OBSERVATIONS_PATH_VARIABLE = 'GRASPMARK_OBSERVATIONS';
export const WORK_FOLDER_VARIABLE = 'GRASPMARK_WORK_FOLDER';
