/**
 * Opens what the address of a link means. Knows no VS Code: `vsCodeLinks.ts` carries the steps out. The address comes
 * from the page, and somebody else may have written it. So everything is decided again here, it is shown only through
 * `shownAddress`, and nothing of it goes into a log.
 */
import { posix, win32 } from 'path';
import { countedLine, placeOf } from './headings';
import { type LinkFolders, linkTarget } from './linkTarget';
import { shownAddress } from './shownAddress';

/** A tab that shows a file. A comparison and VS Code's preview of Markdown are none. */
export interface FileTab {
	path: string;
	/** The number of its group. */
	column: number;
	view: 'formatted' | 'plain' | 'other';
}

/** What VS Code does for a link. A tab that is opened becomes a lasting one and gets the focus. */
export interface LinkWindow {
	openOutside(address: string): PromiseLike<unknown>;
	warn(message: string): void;
	/** Asks the disk. Nothing if there is neither a file nor a folder. */
	kindOf(path: string): Promise<'file' | 'folder' | undefined>;
	/** Nothing for a file that VS Code cannot show as text. */
	readText(path: string): Promise<string | undefined>;
	tabs(): FileTab[];
	showFormatted(path: string, column: number): PromiseLike<unknown>;
	/** Sends the formatted view of this group to a heading or a line, as soon as its page listens. */
	goTo(path: string, column: number, fragment: string): void;
	/** Shows the plain text, with the cursor in this line, counted from 1. */
	showPlain(path: string, column: number, line: number | undefined): PromiseLike<unknown>;
	/** Shows the file as VS Code shows it, and never starts it. */
	showFile(path: string, column: number, line: number | undefined): PromiseLike<unknown>;
	/** The folder of the workspace that holds this path, or nothing. */
	workspaceFolderOf(path: string): string | undefined;
	/** Whether the folder of the workspace has a file for this pattern, with or without the setting `files.exclude`. */
	hasFile(workspaceFolder: string, pattern: string, withSetting: boolean): Promise<boolean>;
	revealFolder(path: string): PromiseLike<unknown>;
}

const FAILED_LINE = 'Graspmark: a link could not be opened';

/** The same files as in `package.json`: VS Code compares `*.md` without regard to large and small letters. */
const isMarkdown = (path: string) => /\.md$/i.test(path);

/** As a pattern of VS Code that finds only this path. Tried in VS Code 1.151.1. */
function patternOf(path: string, windows: boolean): string {
	const signs = path
		// Signs of a pattern stand for themselves in brackets.
		.replace(/[[\]*?]/g, '[$&]')
		// These two do not, and any sign is near enough.
		.replace(/[{}]/g, '?');
	// The pattern regards large and small letters, but Windows does not. Letters with an accent do not work like this.
	return windows ? signs.replace(/[a-z]/gi, (letter) => `[${letter.toLowerCase()}${letter.toUpperCase()}]`) : signs;
}

/** Without a `\` at the end, with which VS Code would not know the path. */
const withoutEnd = (path: string) => (/^([a-z]:)?[\\/]$/i.test(path) ? path : path.replace(/[\\/]+$/, ''));

/** The steps for one link. */
class LinkOpening {
	private readonly windows: boolean;

	constructor(
		private readonly window: LinkWindow,
		private readonly address: string,
		/** The group of the view with the link. */
		private readonly column: number,
		platform: string
	) {
		this.windows = platform === 'win32';
	}

	/** Names the address behind the message. */
	warn(message: string): void {
		this.window.warn(`${message}: ${shownAddress(this.address)}.`);
	}

	async openPath(path: string, fragment: string | undefined): Promise<void> {
		// VS Code would open an empty tab for a missing file, and does not tell.
		const kind = await this.window.kindOf(path);
		if (!kind) return this.window.warn(`There is no file at ${shownAddress(this.address)}.`);
		if (kind === 'folder') return this.showFolder(path);
		return isMarkdown(path) ? this.showMarkdown(path, fragment) : this.showOther(path, fragment);
	}

	/** The tab of this file. The group of the link comes first: the eyes of the user are there. */
	private tabOf(path: string, view?: FileTab['view']): FileTab | undefined {
		const spelled = (one: string) => (this.windows ? one.toLowerCase() : one);
		const tabs = this.window
			.tabs()
			.filter((tab) => (!view || tab.view === view) && spelled(tab.path) === spelled(path));
		return tabs.find(({ column }) => column === this.column) ?? tabs[0];
	}

	private async showMarkdown(path: string, fragment: string | undefined): Promise<void> {
		const formatted = this.tabOf(path, 'formatted');
		const plain = formatted ? undefined : this.tabOf(path, 'plain');
		if (plain) return this.showPlainMarkdown(plain, fragment);
		// Only with the group of the open tab, and with its own spelling, VS Code opens no second one.
		const shown = formatted ?? { path, column: this.column };
		await this.window.showFormatted(shown.path, shown.column);
		if (fragment !== undefined) this.window.goTo(shown.path, shown.column, fragment);
	}

	private async showPlainMarkdown({ path, column }: FileTab, fragment: string | undefined): Promise<void> {
		const place = fragment === undefined ? undefined : placeOf((await this.window.readText(path)) ?? '', fragment);
		await this.window.showPlain(path, column, place?.kind === 'line' ? place.line : undefined);
		if (place?.kind === 'notFound') warnNoHeading(this.window, fragment);
	}

	private async showOther(path: string, fragment: string | undefined): Promise<void> {
		const shown = this.tabOf(path) ?? { path, column: this.column };
		await this.window.showFile(shown.path, shown.column, await this.lineIn(path, fragment));
	}

	private async lineIn(path: string, fragment: string | undefined): Promise<number | undefined> {
		// Reads the file only if the fragment has the form of a line.
		if (fragment === undefined || countedLine('', fragment) === undefined) return undefined;
		const text = await this.window.readText(path);
		return text === undefined ? undefined : countedLine(text, fragment);
	}

	private async showFolder(path: string): Promise<void> {
		const workspaceFolder = this.window.workspaceFolderOf(path);
		if (workspaceFolder === undefined) return this.warn('This folder is not in the workspace');
		if (await this.isHidden(path, workspaceFolder)) return this.warn('The Explorer hides this folder');
		await this.window.revealFolder(path);
	}

	/** VS Code does not tell whether the Explorer shows a folder. An empty hidden one is not noticed. */
	private async isHidden(path: string, workspaceFolder: string): Promise<boolean> {
		const inside = (this.windows ? win32 : posix).relative(workspaceFolder, path);
		if (!inside) return false;
		const pattern = `${patternOf(this.windows ? inside.replace(/\\/g, '/') : inside, this.windows)}/**`;
		const hasFile = (withSetting: boolean) => this.window.hasFile(workspaceFolder, pattern, withSetting);
		return !(await hasFile(true)) && (await hasFile(false));
	}
}

/** `column` is the group of the view with the link. Never fails: VS Code would log the error with the address in it. */
export async function openLink(
	window: LinkWindow,
	address: unknown,
	folders: LinkFolders,
	column: number,
	platform: string
): Promise<void> {
	if (typeof address !== 'string') return;
	const opening = new LinkOpening(window, address, column, platform);
	try {
		const target = linkTarget(address, folders, platform);
		if (target.kind === 'refused') opening.warn('Graspmark does not open this kind of link');
		else if (target.kind === 'web') await window.openOutside(target.address);
		else await opening.openPath(withoutEnd(target.path), target.fragment);
	} catch {
		console.error(FAILED_LINE);
	}
}

/** `fragment` comes from the page too. */
export function warnNoHeading(window: Pick<LinkWindow, 'warn'>, fragment: unknown): void {
	if (typeof fragment === 'string') window.warn(`The file has no heading #${shownAddress(fragment)}.`);
}
