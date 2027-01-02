/** What the host and the page of the Work Dashboard send to each other. The page checks its script against these types. */

/** What a link of a card opens. */
export type LinkKind = 'questions' | 'session' | 'task' | 'pullRequest' | 'folder';

/** A text that leads somewhere, if `isLink`. The link to the next task stands with the tasks. */
export interface DashboardLink {
	what: Exclude<LinkKind, 'task'>;
	text: string;
	isLink: boolean;
}

export interface DashboardReport {
	time: string;
	text: string;
}

export interface DashboardTasks {
	/** "4 of 11", or that the file cannot be read. */
	text: string;
	/** From 0 to 1, for the progress bar. Missing when the file cannot be read. */
	share?: number;
	/** The title of the first task without a tick. */
	next?: string;
}

/** One work with finished texts. They hold no signs that change how the text around them looks. */
export interface DashboardCard {
	/** Names the work, also in the next data. */
	key: string;
	/** The name of the project, with the number of the question file: "Shop-1". */
	project: string;
	name: string;
	/** For the overview: the two names, and then the stage with the pull request. Long ones are cut. */
	short: { name: string; detail?: string };
	harness: string;
	/** What the question file says: "Round 2: the page size." */
	state?: string;
	/** "Waiting for 25 minutes". Missing when it is not known. */
	waiting?: string;
	/** "No news for 7 minutes". */
	silence?: string;
	/** "Started 09:00". */
	started?: string;
	/** "Last activity: 11:40". Missing while the work waits for the user. */
	activity?: string;
	estimate: { text: string; isOverdue: boolean };
	stage?: { text: string; told: string };
	tasks?: DashboardTasks;
	/** The oldest first. */
	reports: DashboardReport[];
	/** How many of the first reports are shown only after a click. */
	earlier: number;
	/** The links at the bottom of the card. */
	links: DashboardLink[];
}

/** A work without progress. */
export interface DashboardLine {
	key: string;
	name: string;
	activity: string;
}

/** All that the page shows. */
export interface DashboardPage {
	/** That no work is known, or none of the opened folder. */
	note?: string;
	waiting: DashboardCard[];
	inProgress: DashboardCard[];
	stopped: { title: string; lines: DashboardLine[] };
	/** How many works are left out. */
	leftOut?: string;
}

export type MessageToDashboard =
	| { type: 'page'; page: DashboardPage }
	/** The size of the text, in pixels. It comes before the first data. */
	| { type: 'textSize'; px: number };

export type MessageFromDashboard =
	/** The page has loaded and shows nothing yet. It comes again each time that a hidden page is shown. */
	| { type: 'ready' }
	/** `key` is the one of a card. The page never sends an address. */
	| { type: 'open'; key: string; what: LinkKind }
	/** Ctrl with the wheel. The host writes the setting and sends the new size. */
	| { type: 'stepTextSize'; step: 1 | -1 };
