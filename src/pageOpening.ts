/**
 * Decides where a page opens that Claude has asked for. Knows no VS Code. The user can be typing at any moment, and the
 * letters must not go to the wrong page: a page never takes the keyboard, and never covers the page of the user.
 */
import { isSameFile } from './linkTarget';
import type { FileTab } from './openLink';

export interface OpenTab {
	/** Nothing for a tab without a file, such as the settings. */
	file?: FileTab;
	/** Its group shows it, so the user can see it. */
	isInFront: boolean;
}

export interface OpenGroup {
	/** Its number, from the left. */
	column: number;
	/** The group that the user was in last. */
	isActive: boolean;
	tabs: OpenTab[];
}

/** Beside the group that the user is in. VS Code makes a new group there. */
export const NEW_GROUP = 'new group';

export interface PagePlace {
	/** In the spelling of a tab that is there: with another one, VS Code would open a second tab in the same group. */
	path: string;
	column: number | typeof NEW_GROUP;
}

const isPageOf = (file: string, platform: string) => (tab: OpenTab) =>
	tab.file?.view === 'formatted' && isSameFile(tab.file.path, file, platform);

/** Whether the user can see the page of this file. */
export const isVisible = (file: string, groups: OpenGroup[], platform: string): boolean =>
	groups.some(({ tabs }) => tabs.some((tab) => tab.isInFront && isPageOf(file, platform)(tab)));

/** The group after that of the user, else the one before it. */
function columnBeside(own: OpenGroup, groups: OpenGroup[]): PagePlace['column'] {
	const others = groups.map(({ column }) => column).filter((column) => column !== own.column);
	const after = others.filter((column) => column > own.column);
	if (after.length > 0) return Math.min(...after);
	return others.length > 0 ? Math.max(...others) : NEW_GROUP;
}

/** Where the page of the file has to open; nothing if the user can see it already. */
export function placeOfPage(file: string, groups: OpenGroup[], hasFocus: boolean, platform: string): PagePlace | undefined {
	if (isVisible(file, groups, platform)) return undefined;
	const active = groups.find(({ isActive }) => isActive);
	// VS Code does not tell what kind of tab it is where one can type, so each one counts. In another program nobody
	// types into this window.
	const ofUser = hasFocus && active?.tabs.some(({ isInFront }) => isInFront) ? active : undefined;

	const covered = groups
		.filter((group) => group !== ofUser)
		.flatMap(({ tabs }) => tabs)
		.find(isPageOf(file, platform))?.file;
	if (covered) return { path: covered.path, column: covered.column };

	const known = groups.flatMap(({ tabs }) => tabs).find((tab) => tab.file && isSameFile(tab.file.path, file, platform));
	const path = known?.file?.path ?? file;
	if (ofUser) return { path, column: columnBeside(ofUser, groups) };
	return { path, column: active?.column ?? 1 };
}

/** A command of VS Code that opens a file, without the file and the view. */
export interface OpenCommand {
	command: string;
	options: unknown;
}

/** `ViewColumn.Beside` of VS Code. */
const BESIDE = -2;
/** The number that VS Code gives to "show the tab, but leave the active group as it is" (`EditorActivation.RESTORE`). */
const LEAVE_ACTIVE_GROUP = 2;

/**
 * The command that shows a page and leaves the keyboard where it is, and one to take instead if it fails. With
 * `vscode.openWith`, another group that is there already becomes the active one all the same. If the user writes in plain
 * text, it stays so: Ctrl+S then saves the page of Claude, while the letters still go to that of the user. Only the
 * command behind it takes the option against that. It is not documented, so another version of VS Code may not have it.
 */
export function commandsFor({ column }: PagePlace, activeColumn: number): [OpenCommand, OpenCommand?] {
	const viewColumn = column === NEW_GROUP ? BESIDE : column;
	const documented = { command: 'vscode.openWith', options: { viewColumn, preview: false, preserveFocus: true } };
	if (column === NEW_GROUP || column === activeColumn) return [documented];
	const options = { pinned: true, preserveFocus: true, activation: LEAVE_ACTIVE_GROUP };
	// It counts the groups from 0.
	return [{ command: '_workbench.openWith', options: [column - 1, options] }, documented];
}

/** What the opening of a page needs of VS Code. */
export interface PageWindow {
	groups(): OpenGroup[];
	hasFocus(): boolean;
	/** Shows the formatted view there. The keyboard and the active group stay where they are. */
	show(place: PagePlace): PromiseLike<unknown>;
	/** Tells of each change of a tab or a group until it is disposed. */
	onTabsChanged(listener: () => void): { dispose(): void };
}

/** VS Code tells of a new tab a moment later. Shorter than the time that a window has for its answer to the bridge. */
const LONGEST_WAIT_MS = 8000;

/** Opens the pages one after the other. Two at once would not know of each other, and could open one page twice. */
export class PageOpener {
	private last: Promise<void> = Promise.resolve();

	constructor(private readonly window: PageWindow, private readonly platform: string) {}

	/** Resolves when the user can see the page. It fails when the page does not come. */
	open(file: string): Promise<void> {
		const opened = this.last.then(() => this.openNow(file));
		this.last = opened.catch(() => undefined);
		return opened;
	}

	private async openNow(file: string): Promise<void> {
		const place = placeOfPage(file, this.window.groups(), this.window.hasFocus(), this.platform);
		if (!place) return;
		let limit: NodeJS.Timeout | undefined;
		const tooLate = new Promise<never>((_resolve, reject) => {
			// Without the path: nobody may read it in a log.
			limit = setTimeout(() => reject(new Error('The page did not come.')), LONGEST_WAIT_MS);
		});
		let found: () => void = () => undefined;
		const visible = new Promise<void>((resolve) => (found = resolve));
		const look = () => isVisible(file, this.window.groups(), this.platform) && found();
		const changes = this.window.onTabsChanged(look);
		try {
			// The answer of VS Code can fail, or never come when it asks the user something.
			const shown = Promise.resolve(this.window.show(place)).then(look);
			await Promise.race([Promise.all([shown, visible]), tooLate]);
		} finally {
			clearTimeout(limit);
			changes.dispose();
		}
	}
}
