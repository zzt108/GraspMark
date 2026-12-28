/** What the probe saw in one VS Code run, as written to the JSON file. It holds no judgement. */
export interface Observations {
	/** Every `console` call of the extension host, with the full values of all arguments, separated by tabs. */
	logLines: string[];
	/** The page as the host builds it, with script addresses under `PAGE_ORIGIN`. */
	pageHtml: string;
	/** The texts sent to the page when each sample is opened, by sample. */
	textsWhenOpened: Record<string, string[]>;
	/** Files opened and closed in the real window, by file name. */
	openedAndClosed: Record<string, OpenedAndClosed>;
	/** Texts posted to the unchanged host code, by file name. */
	editedThroughHost: Record<string, EditedThroughHost>;
	/** Each sample with a letter typed at its end, posted to the host code, by sample and line endings. */
	roundTrips: Record<string, EditedThroughHost>;
	/** Missing only when the probe failed. */
	postedTogether?: PostedTogether;
	/** By the answers to the edits and their timing, see `answersKey`. */
	answeredEdits: Record<string, AnsweredEdits>;
	/** Missing only when the probe failed. */
	loadedAgain?: LoadedAgain;
	/** Missing only when the probe failed. */
	postedEqual?: PostedEqual;
	/** Missing only when the probe failed. */
	changedOutside?: ChangedOutside;
	/** A file written by another program while a view of it was open, by line endings. */
	writtenByProgram: Record<string, WrittenByProgram>;
	/** Missing only when the probe failed. */
	twoViews?: TwoViews;
	/** Missing only when the probe failed. */
	openedAgain?: OpenedAgain;
	/** Missing only when the probe failed. */
	editedUnaware?: EditedUnaware;
	/** Missing only when the probe failed. */
	loggedActions?: LoggedActions;
	imageFilesChanged?: ImageFilesChanged;
	coveredView?: CoveredView;
	/** The same for a document outside the workspace. */
	imageFilesChangedOutside?: ImageFilesChanged;
	imageFilesOutside?: EachImageFile;
	readableFolders?: ReadableFolders;
	changedWhileSaving?: ChangedWhileSaving;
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
	contentBefore: string;
	postedText: string;
	/** The document changed within the time limit after the text was posted. */
	documentChanged: boolean;
	/** The text of the document after the change, before saving. */
	documentText: string;
	textsSentToPage: string[];
	/** The bytes of the file after saving, as base64. */
	bytesAfterSaving: string;
	/** What VS Code reported as changed, in order. */
	changes: { replacedLength: number; text: string }[];
}

/** Several texts posted without a pause, as the editor does for some keystrokes. */
export interface PostedTogether {
	contentBefore: string;
	postedTexts: string[];
	/** The text of the document when it held the last text, or after the time limit. */
	documentText: string;
}

export type EditTiming = 'one after the other' | 'while the first one runs';

export const answersKey = (answers: string, timing: string): string => `${answers}; ${timing}`;

/** The text of every edit, and the name of its file, contain this. */
export const SECRET = 'secret-4711';

/** What VS Code told the host about one view, and the values of `shown` in the messages to its page after each step. */
export type CoveredView = { step: string; told: boolean[] }[];

/** Image files written beside a document while its view is open, and after it was closed. */
export interface ImageFilesChanged {
	/** The messages `imagesChanged` after three files were written at once. */
	sentAfterThree: number;
	/** After a file of another kind was written. */
	sentAfterOther: number;
	/** After an image two folders below the document. */
	sentAfterDeeper: number;
	sentAfterClosing: number;
}

/** Image files written one after the other directly beside a document outside the workspace. */
export interface EachImageFile {
	/** The files for which no message `imagesChanged` came. */
	unreported: string[];
	/** Whether a message came after a file was deleted. */
	deletionReported: boolean;
}

/** The folders that the page may read, by name; a folder that is not expected with its path. */
export interface ReadableFolders {
	inWorkspace: string[];
	outside: string[];
	untitled: string[];
}

/** A text on its way to the page, with the number of the view's last edit that is in it. */
export interface SentText {
	type: 'load' | 'documentChanged';
	text: string;
	edit: number;
	/** The number of changes from outside that are in it. */
	outside: number;
}

export interface AnsweredEdits {
	/** How often the host asked VS Code to change the document. */
	changesAsked: number;
	errorMessages: string[];
	/** The text of the document after a line was then added outside, and what the page got. */
	documentText: string;
	sentAfterOutsideChange: SentText[];
}

/** A page loaded again while its edit 1 was written, with a line added outside before the write was over. */
export interface LoadedAgain {
	postedText: string;
	/** The text of the document when both were in it. */
	documentText: string;
	sentTexts: SentText[];
}

export interface PostedEqual {
	contentBefore: string;
	markedAsChanged: boolean;
}

export interface ChangedOutside {
	textsWhenOpened: string[];
	/** The text of the document after the change. */
	documentText: string;
	/** The texts sent to the page within one second after the change. */
	textsAfterChange: string[];
	/** The texts sent to the page after this document and another one were then saved. */
	textsAfterSaving: string[];
}

export interface WrittenByProgram {
	contentBefore: string;
	/** What the other program wrote into the file. */
	contentWritten: string;
	/** The texts sent to the page within one second after VS Code had read the file again. */
	textsAfterWriting: string[];
	/** What the page then posted. */
	postedText: string;
	/** The bytes of the file after saving, as base64. */
	bytesAfterSaving: string;
}

/** A document with a ticked done box, changed while it was saved. */
export interface ChangedWhileSaving {
	/** VS Code's mark for unsaved changes when the save was over. */
	markedAsChanged: boolean;
	/** Whether the file had the text of the document then. */
	fileHasText: boolean;
	/** What the page was told then. */
	saidSaved: boolean;
	/** The page asked for a second save: the file has the text, and the page was told so. */
	savedAgain: boolean;
}

/** Two views of one document; each posts a text, the second one after it got the first one's. */
export interface TwoViews {
	contentBefore: string;
	postedByFirst: string;
	textsSentToSecond: string[];
	postedBySecond: string;
	documentText: string;
}

/** All views of a document were closed, then it was opened again and changed from outside. */
export interface OpenedAgain {
	contentBefore: string;
	viewsClosed: number;
	/** The text of the document after the outside change. */
	documentText: string;
	/** The texts sent to the new view within one second after the change. */
	textsAfterChange: string[];
}

/** A text posted by a page that does not know a change from outside yet. */
export interface EditedUnaware {
	contentBefore: string;
	postedText: string;
	/** The text of the document after the outside change. */
	textBeforePost: string;
	documentText: string;
	errorMessages: string[];
}

export type LoggedAction = 'open' | 'edit' | 'save' | 'scroll';

export interface LoggedActions {
	textWhenOpened: string;
	/** The text of the document after the posted edit, before saving. */
	textAfterEdit: string;
	/** What was logged during each action, ending with the control line. */
	logLines: Record<LoggedAction, string[]>;
	/** How many texts a closed view still got when its document was saved. */
	textsSentAfterClosing: number;
}

/** The one line the host logs; it says that a page is ready. */
export const PAGE_READY_LINE = 'Graspmark: the page is ready';

/** Logged by the tests themselves after each action; when it is missing, nothing was captured. */
export const CONTROL_LINE = 'control line without document text';

/** Stands for the address that VS Code gives to the files of a page. */
export const PAGE_ORIGIN = 'https://graspmark.test';
/** The path of the workspace folder in the page of the fast tests. */
export const DOCUMENT_FOLDER = '/work/';
/** What `webview.cspSource` is in VS Code 1.151.1; `'self'` covers `PAGE_ORIGIN`. */
export const CSP_SOURCE = "'self' https://*.vscode-cdn.net";

/** Written by the probe first; `runProbe.ts` needs it to collect the editor's texts. */
export const PAGE_HTML_FILE = 'page.html';
/** Written by `runProbe.ts` while the probe is running. */
export const ROUND_TRIPS_FILE = 'round-trips.json';
/** The round trips that the probe carries out, by sample. */
export type RoundTripInputs = Record<string, { contentBefore: string; postedText: string }>;

/** Environment variables that `runProbe.ts` uses to talk to the probe. */
export const OBSERVATIONS_PATH_VARIABLE = 'GRASPMARK_OBSERVATIONS';
export const WORK_FOLDER_VARIABLE = 'GRASPMARK_WORK_FOLDER';
