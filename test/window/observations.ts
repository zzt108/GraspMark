/** What Playwright saw in VS Code with the installed package. It holds no judgement. */
export type View = 'plain text' | 'formatted view' | 'neither';
export type SwitchWith = 'button' | 'Shift+Alt+V';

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

/** Typed in two bursts with a pause between them, then one step back or forth, and saved. */
export interface TypedInBursts {
	openedText: string;
	firstKeys: string;
	laterKeys: string;
	shownText: string;
	bytesAfterSaving: string;
	errorMessages: string[];
}

/** How newer text comes: with another length and a newer time, or in a way that VS Code does not notice. */
export type NewerText = 'another length' | 'same length' | 'older time';

/** How a file with unsaved changes was saved after another program had written it, see `JOIN_CASES`. */
export type SavedBy = 'Ctrl+S later' | 'Ctrl+S at once' | 'automatic saving' | '"Save" at closing the tab' | '"Merge" and Ctrl+S';

/** Another program wrote a file that has unsaved changes in the formatted view. */
export interface JoinedFile {
	savedBy: SavedBy;
	openedText: string;
	/** The text of the view with the unsaved changes. */
	unsavedText: string;
	/** What the other program wrote, and how. */
	written: string;
	how: NewerText;
	/** The file directly before the other program wrote it. */
	fileBefore: string;
	/** Before the save, if there was time to look. */
	before?: CrossedState;
	/** After the save. The tab can be closed by then. */
	after: CrossedState | { file: string; messages: string[] };
}

/** One moment of the question file that another program wrote. */
export interface CrossedState {
	file: string;
	/** The mark of unsaved changes on the tab. */
	unsaved: boolean;
	shownText: string;
	/** How many buttons "Send" are in view, wherever they are. */
	sendButtons: number;
	/** Missing if no bar is in view. */
	bar?: { text: string; button: string };
	/** The messages of VS Code in view. */
	messages: string[];
}

/** One tab group, the left one first. */
export interface GroupState {
	active: boolean;
	tabs: { name: string; unsaved: boolean }[];
	/** What the group shows. */
	view: View;
	/** The text in view, without empty lines at its end. */
	text: string;
}

/** Two tab groups, before and after the view of the right one was switched. */
export interface SwitchInGroups {
	/** Names the case, see `GROUP_CASES`. */
	name: string;
	before: GroupState[];
	/** The name of the button that the right group had. */
	button: string;
	/** Whether VS Code asked about unsaved changes; the answer is part of the case. */
	asked: boolean;
	after: GroupState[];
	/** The file of the right group after the switch. */
	fileText: string;
	/** After "Cancel" for a formatted view: its text after a "y" without a click. */
	textAfterLaterKeys: string | undefined;
}

/** One moment of the toolbar in two views side by side. */
export interface ToolbarState {
	/** Whether each view has the toolbar in view, the left one first. */
	toolbars: boolean[];
	/** How many buttons "Show toolbar" each view has in view. */
	showButtons: number[];
	/** The value of `graspmark.view.toolbar` in the settings file, "not set" or "unreadable". */
	setting: unknown;
}

/** One moment of VS Code around a click on a link. */
export interface LinkState {
	/** The left one first. */
	groups: {
		/** Its front tab has the focus. */
		active: boolean;
		/** `lasting`: the next file does not replace it. */
		tabs: { name: string; inFront: boolean; lasting: boolean }[];
		view: View;
		/** The first line that is wholly in view. */
		topLine: string;
		/** Only for plain text: where the line with the cursor begins, 0 at the top of the window and 1 at its end. */
		cursorPlace?: number;
	}[];
	/** The status bar tells it only for plain text, for example "Ln 20, Col 1". */
	cursor: string;
	/** `links`: how many places in the message can be clicked like a link. */
	messages: { text: string; links: number }[];
	/** The selected files and folders, or nothing while another view covers the Explorer. */
	explorer?: string[];
	/** The names in the folder of the workspace. */
	files: string[];
}

/** A Ctrl+click on a link of "links.md", see `LINK_CASES`. */
export interface OpenedLink {
	/** Its address, as Markdown means it. */
	address: string;
	/** The view in which the file of the link was open before. */
	openedAs?: View;
	before: LinkState;
	after: LinkState;
	/** What VS Code asked about a website. The answer was "Cancel". */
	question?: string;
	/** The names of the files that the program of the link writes when it is started, to show that the test would see it. */
	writtenByProgram?: string[];
}

/** The tabs of the left and of the right group, such as "a.md, [b.md]". The one in brackets is in front. */
export type TabsInGroups = [string, string];

/** A question file that was handed to the window while the user typed, see `PAGE_CASES`. */
export interface PageOpened {
	/** The name of the file in which the user typed, and the group that shows it. */
	typedIn: string;
	group: 'left' | 'right';
	/** The name of the question file. */
	file: string;
	/** Whether the window told the bridge that it has the focus. Without it, nobody types there. */
	hasFocus: boolean;
	before: TabsInGroups;
	after: TabsInGroups;
	/** The answer of the window. */
	answer: unknown;
	/** The group that VS Code took for the active one afterwards. */
	activeGroup: 'left' | 'right';
	openedText: string;
	/** Typed while the page opened, and then once more, without a click in between. */
	typedKeys: string;
	/** The file of the user after Ctrl+S. */
	savedText: string;
}

/** A script that was run with two clicks on "Run". */
export interface ScriptRun {
	/** The file that the script writes into the main folder of the project, and its text; nothing if it is not there. */
	file: string;
	text: string | undefined;
	/** The names of all terminals after it. */
	terminals: string[];
}

/** The line of the next task in the file with the tasks. Far down, so that only a jump can bring it into the window. */
export const NEXT_TASK_LINE = 150;

/** The size of the text in the formatted view, and `editor.fontSize` of the user and of the folder that is open. */
export interface TextSizeSeen {
	after: string;
	text: number;
	user: number | undefined;
	workspace: number | undefined;
}

export interface WindowObservations {
	/** The view that opened when the file was clicked in the Explorer. */
	openedFromExplorer?: { file: string; view: View };
	switches: Switch[];
	/** A `.md` file to which VS Code gives another language than Markdown, by the name in the status bar. */
	otherLanguage?: { file: string; language: string; switches: Switch[] };
	/** A file outside the opened folder. In each round the first key goes to the Explorer, the second switches. */
	outsideFolder?: {
		file: string;
		openedIn: View;
		rounds: {
			keys: string[];
			explorerHasFocus: boolean;
			/** The names of the selected and focused files in the Explorer. */
			chosenInExplorer: string[];
			viewBefore: View;
			viewAfter: View;
		}[];
	};
	/** The switch key, pressed with the focus outside the text of a Markdown file. */
	pressedElsewhere?: {
		file: string;
		focus: 'Output panel' | 'Markdown cell';
		key: string;
		tabsBefore: string[];
		tabsAfter: string[];
		viewAfter: View;
	}[];
	/** The view of a file with unsaved changes was switched, and the question about them answered with "Cancel". */
	cancelled?: (Typed & {
		from: View;
		with: SwitchWith;
		viewAfter: View;
		tabsAfter: string[];
		unsaved: boolean;
		shownText: string;
		fileText: string;
		/** Typed after all this, without a click. */
		laterKeys: string;
		textAfterLaterKeys: string;
	})[];
	/** "Open plain text" from the command palette while the plain text of another file is the active tab. */
	fromPalette?: { offered: boolean; before: GroupState[]; after: GroupState[]; messages: string[] };
	inGroups?: SwitchInGroups[];
	/** Ctrl+K, then Z in the formatted view. */
	zenMode?: { openedText: string; before: boolean; after: boolean; shownText: string };
	/** The text of the formatted view after each event of VS Code that takes the focus and gives it back, and "x" without a click. */
	focusReturns?: Record<string, string>;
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
	/** Typed without a pause, taken back with one undo, saved. */
	undoneAtOnce?: Typed & { bytesAfterSaving: string; errorMessages: string[] };
	undoneAfterPause?: TypedInBursts;
	/** The same file after one redo. */
	redone?: TypedInBursts;
	/** The only line selected, Ctrl+B pressed, saved. */
	bold?: { openedText: string; key: string; bytesAfterSaving: string; sideBarVisible: boolean };
	/** Another program added a line to the file of the open view, then a letter was typed and saved. */
	writtenByProgram?: Typed & { addedLine: string; shownText: string; bytesAfterSaving: string };
	/** The file got bytes that UTF-8 does not know, then "File: Revert File" was chosen. */
	reverted?: { unsavedText: string; offered: boolean; before: CrossedState; after: CrossedState };
	/** Another program held the file, so that a save was refused, and VS Code was closed at once. Times of the file. */
	closedAfterRefusal?: { written: string; unsavedText: string; file: string; real: number; whileRefused: number; afterClosing: number };
	/** Two views side by side: a letter in the first, then one in the second, saved. */
	twoViews?: {
		openedText: string;
		keys: [string, string];
		/** What the view typed in showed directly after each letter: tells a key that never arrived from a lost letter. */
		shownWhereTyped: string[];
		/** What the second view showed after the first letter, and the first one after the second. */
		shownInSecond: string;
		shownInFirst: string;
		bytesAfterSaving: string;
	};
	/** A document in the folder `docs` of the workspace, with one image for each address. */
	images?: {
		/** The width of the picture that was shown for each address; 0 when its Markdown was shown. */
		widths: Record<string, number>;
		/** The addresses of the images whose Markdown was shown. */
		asMarkdown: string[];
		/** The servers named in the boxes for images from the web. */
		webBoxes: string[];
		/** After another program wrote the file of this address: the width in the file and in the view, and the time. */
		written: Record<string, { width: number; shownWidth: number; milliseconds: number }>;
	};
	/** Text with formatting on the clipboard, Ctrl+Shift+V at the end of the text, saved. Missing if Windows refused the clipboard. */
	pastedPlain?: { openedText: string; clipboardText: string; clipboardHtml: string; key: string; bytesAfterSaving: string };
	/** A document with three diagrams, and a file beside it that the second one includes. The third has a mistake. */
	diagrams?: {
		file: string;
		sources: string[];
		includedFile: { name: string; text: string };
		/** The texts of each drawing, separated by spaces. */
		drawn: string[];
	};
	/**
	 * After a click on the button below the third source of `diagrams`. The clipboard is empty here if it
	 * held anything else than a text of Graspmark. Missing if Windows refused the clipboard.
	 */
	errorCopied?: { button: string; clipboard: string };
	/** The same while another program held the clipboard for half a second. */
	errorCopiedWhileHeld?: { button: string; clipboard: string };
	/** Letters typed one after another while a diagram was drawn that never ends, until it had a message. */
	endlessDiagram?: {
		/** The names of all open tabs. */
		tabs: string[];
		openedText: string;
		/** The first line at the end, with all letters. */
		firstLine: string;
		typedKeys: string;
		/** The longest time until a letter was in view. */
		slowestKeyMs: number;
		/** The texts of the drawings that were there before the message. */
		drawnMeanwhile: string[];
		message: string;
		/** From the opening of the view on, so with the start of PlantUML. */
		messageAfterMs: number;
		/** The texts of the drawings after that. */
		drawnLater: string[];
	};
	/** A click at a letter of a drawn table and a letter typed, then a drag there and a letter typed, saved. */
	tableClicked?: {
		openedText: string;
		/** Whether the table was drawn before each press and while the button was down. */
		drawn: { before: boolean; pressed: boolean }[];
		/** The saved text after the click and after the drag. */
		bytesAfterSaving: [string, string];
	};
	/** Question files, answered at the start and sent. */
	sentFile?: {
		before: string;
		answer: string;
		secondAnswer: string;
		first: { bar: string; file: string };
		/** `changedBar` is the bar after the second answer, before it was sent. */
		second: { changedBar: string; file: string };
		/** Another file was opened during the countdown. */
		inBackground: { wasPreview: boolean; before: string; after: string };
	};
	/** A click on "OK" in the first step of a manual check: the file before and after it. */
	guidedStep?: { before: string; after: string; isUnsaved: boolean };
	/** Another program wrote a question file during the countdown, over an unsaved answer. */
	crossedFiles?: { answer: string; how: NewerText; written: string; after: CrossedState }[];
	joinedFiles?: JoinedFile[];
	openedLinks?: OpenedLink[];
	pagesOpened?: PageOpened[];
	/** The folder of the bridge that this test copy of VS Code uses, compared with the installed extension. */
	bridgeCopy?: { files: string[]; isInstalledBridge: boolean; areInstalledLicences: boolean };
	/** The files of the bridge in the home folder of the user, with size and time, before and after the run. */
	bridgeOfUser?: { before: string[]; after: string[] };
	/** The copy of the bridge got a round for the project of the window. */
	realBridge?: {
		/** The first word of the answer. */
		handedOver: string;
		/** The name of the question file. */
		file: string;
		frontTab: string;
		/** What the page shows. */
		text: string;
		sendButtons: number;
	};
	/** The files of the skill in the home folder of the user, before and after the run. */
	skillOfUser?: { before: string[]; after: string[] };
	/** The command "Graspmark: Set up Claude Code", twice, with a stand-in for Claude Code. */
	claudeSetUp?: {
		bridge: string;
		/** The text of the question, and how often the stand-in had run before the answer. */
		asked: string;
		runsBefore: number;
		/** Whether the folder of Claude Code had a skill before the answer, and what it has after it. */
		hadSkillBefore: boolean;
		skillFolder: string;
		skill: { files: string[]; isSkillOfRepository: boolean };
		/** The arguments of each run, after the first and after the second use of the command. */
		runs: string[][];
		runsLater: string[][];
		terminals: string[];
		/** What VS Code said at the second time, and whether it asked again. */
		messages: string[];
		askedAgain: boolean;
	};
	/** The toolbar of two views of one file, side by side. */
	toolbar?: {
		before: ToolbarState;
		/** After "Hide toolbar" in the left view. */
		hidden: ToolbarState;
		/** Whether the command palette offered the command that shows or hides the toolbar. */
		commandOffered: boolean;
		/** After that command. */
		shownAgain: ToolbarState;
		/** After "Hide toolbar" in the left view while the settings file had a syntax error. */
		refused: ToolbarState & { messages: string[]; fileUnchanged: boolean };
	};
	/** The word at the start of a Gherkin step in views of one file, around a change of the keyword style. */
	keywordStyle?: {
		word: string;
		/** The new value in the settings file. */
		setting: string;
		/** The colour behind the word in the left and in the right view, before and after the change. */
		before: string[];
		after: string[];
		/** Whether the page of the left view is still the one from before the change. */
		isSamePage: boolean;
		/** The colour behind the word in a view that was opened after the change. */
		later: string;
	};
	/** A `csharp` block with the line `return;`. */
	code?: { /** The text of the part with the role of a keyword. */ keyword: string | null; colour: string; textColour: string };
	/** The names on the settings screen after a click on the gear. */
	settingsScreen?: string[];
	/** A folder whose settings have `editor.fontSize` 20, while the user's have 16. */
	textSize?: TextSizeSeen[];
	/** Whether the memory of the extension holds the round of a file that waited at the start, and of one written later. */
	questionBells?: { waiting: boolean; written: boolean };
	/** Question files outside the opened folder: whether the extension remembers each one, so has a bell for it. */
	outsideBells?: { tab?: boolean; listed?: boolean; restored?: boolean };
	/** By the language. Each script has several lines and ends with `exit 3`. */
	wholeScripts?: Record<string, ScriptRun & { /** Whether the terminal then carried out a typed line. */ carriedOutLater: boolean }>;
	/** Whether the file `chcp.cmd` of the project has run. */
	projectChcpRan?: boolean;
	/** A letter was typed at the end of the script and not saved. */
	unsavedScript?: ScriptRun & Typed & { unsaved: boolean; fileUnchanged: boolean };
	/** How many folders with script files there were before and after all terminals were closed. */
	scriptFolders?: { before: number; after: number };
	/** How many lines were found in the console of the window and in the log files of VS Code. */
	loggedDuringScripts?: {
		/** Lines that are always there. They show that the logs were really read. */
		harmless: { console: number; files: number };
		/** Lines with a word that stood in every script and in the name of one document. */
		withSecret: number;
		/** Lines with the path of a script file, without those of VS Code itself. */
		withScriptFile: number;
	};
	/** Windows PowerShell in a project whose folder has a pair of brackets in its name. */
	inBrackets?: ScriptRun & { folder: string };
	/** What a `cmd` script wrote, one line for each run: before VS Code was closed, and after it had started again. */
	afterRestart?: { before: string | undefined; after: string | undefined; terminals: string[] };
	/** The Work Dashboard. A real bridge has told two stages of one work, the second one while the dashboard was open. */
	workDashboard?: {
		/** How many texts of Graspmark the status bar had before Claude used the bridge. */
		statusBefore: number;
		/** After a click on the text in the status bar. */
		opened: { tab: string; text: string };
		/** The text of the page after the second stage. */
		later: string;
		/** Whether the search of VS Code has found a text that is on the page, and one that is not. */
		search: { there: boolean; missing: boolean };
		/** After a plain click on the next task. */
		link: { tabs: string[]; topLine: string; messages: string[] };
		/** The command "Graspmark: Show Work Dashboard" while another tab is in front. */
		byCommand: { isOffered: boolean; text: string; tabs: number };
		/** The text of the page after a file with a question, which no bridge knows, was written into the opened folder. */
		withQuestion: string;
		stages: [string, string];
	};
	/** After VS Code was closed and started again. */
	workDashboardAfterRestart?: { text: string; tabs: number };
	/** The tabs of a window that was opened with the page "Work.md" of an earlier version, and the text of the dashboard. */
	workPageReplaced?: { tabs: string[]; text: string };
	/** Set when the harness failed; never a result of the code under test. */
	harnessError?: string;
}
