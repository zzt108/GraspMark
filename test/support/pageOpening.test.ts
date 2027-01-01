/** Where a page opens that Claude has asked for, with a stand-in for the tabs of VS Code. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commandsFor, NEW_GROUP, type OpenGroup, PageOpener, type PagePlace, placeOfPage } from '../../src/pageOpening.ts';

const FILE = 'c:\\Git\\Shop\\Shop-dialogue.md';

type View = 'formatted' | 'plain' | 'other';
/** `page`: the formatted view of the file. `text`: its plain text. `settings`: a tab without a file. */
const TABS: Record<string, { path: string; view: View } | undefined> = {
	page: { path: FILE, view: 'formatted' },
	text: { path: FILE, view: 'plain' },
	PAGE: { path: FILE.toUpperCase(), view: 'formatted' },
	TEXT: { path: FILE.toUpperCase(), view: 'plain' },
	notes: { path: 'c:\\Git\\Shop\\notes.md', view: 'formatted' },
	code: { path: 'c:\\Git\\Shop\\a.ts', view: 'plain' },
	image: { path: 'c:\\Git\\Shop\\a.png', view: 'other' },
	settings: undefined,
};

/**
 * Groups as a line of text: `|` stands between two of them, `[ ]` around the tab in front, and `*` before the group that
 * is active.
 */
function groupsOf(line: string): OpenGroup[] {
	return line.split('|').map((part, index) => {
		const names = part.replace('*', '').split(/[\s,]+/).filter(Boolean);
		return {
			column: index + 1,
			isActive: part.includes('*'),
			tabs: names.map((name) => {
				const known = name.replace(/[[\]]/g, '');
				if (!(known in TABS)) throw new Error(`No such tab: ${known}`);
				const tab = TABS[known];
				return { file: tab && { ...tab, column: index + 1 }, isInFront: name.startsWith('[') };
			}),
		};
	});
}

const placeIn = (line: string, hasFocus = true, platform = 'win32') => {
	const place = placeOfPage(FILE, groupsOf(line), hasFocus, platform);
	return place && place.column;
};

describe('the user is in a page of this window', () => {
	it.each([
		['the only group', '*[notes]', NEW_GROUP],
		['plain text', '*[code]', NEW_GROUP],
		['the plain text of the same file', '*[text]', NEW_GROUP],
		['an image', '*[image]', NEW_GROUP],
		['a tab without a file, where one can type too', '*[settings]', NEW_GROUP],
		['the left one of two groups', '*[notes] | [code]', 2],
		['the right one of two groups', '[code] | *[notes]', 1],
		['the first one of three groups', '*[notes] | [code] | [image]', 2],
		['the middle one of three groups', '[code] | *[notes] | [image]', 3],
		['the last one of three groups', '[code] | [image] | *[notes]', 2],
		['beside an empty group', '*[notes] | ', 2],
	])('%s: the page opens beside it', (_where, line, column) => {
		expect(placeIn(line)).toBe(column);
	});

	it.each([
		['in the group of the user: a second time beside it', '*page [notes]', NEW_GROUP],
		['in the group of the user, with a group beside it', '[code] | *page [notes]', 1],
		['in another group: there', '*[notes] | [code] | page [image]', 3],
		['in both: in the other group', '*page [notes] | [code] | page [image]', 3],
	])('the page is on a covered tab %s', (_where, line, column) => {
		expect(placeIn(line)).toBe(column);
	});
});

describe('the user is in no page of this window', () => {
	it.each([
		['no tab is open', '*', true, 1],
		['the active group is empty', '[notes] | *', true, 2],
		['another program has the focus', '*[notes]', false, 1],
		['another program has the focus, two groups', '[code] | *[notes]', false, 2],
		['another program has the focus, the page is on a covered tab', '*page [notes]', false, 1],
		['another program has the focus, the page is on a covered tab of another group', '*[notes] | page [code]', false, 2],
	])('%s: the page opens in the full width, or on its tab', (_what, line, hasFocus, column) => {
		expect(placeIn(line, hasFocus)).toBe(column);
	});
});

it.each([
	['in front of the group of the user', '*[page]', true],
	['in front of another group', '*[notes] | [page]', true],
	['in front, while another program has the focus', '*[notes] | [page]', false],
	['in front, and covered in the group of the user', '*page [notes] | [page]', true],
])('a page that the user can see is not opened again: %s', (_where, line, hasFocus) => {
	expect(placeIn(line, hasFocus)).toBeUndefined();
});

describe('the spelling of the path', () => {
	it.each([
		['of a covered tab', '*[notes] | PAGE [code]'],
		['of the plain text', '*[notes] | TEXT [code]'],
	])('is that %s, so that VS Code sees the same file', (_which, line) => {
		expect(placeOfPage(FILE, groupsOf(line), true, 'win32')).toEqual({ path: FILE.toUpperCase(), column: 2 });
	});

	it('counts on Linux: large letters name another file', () => {
		expect(placeIn('*[PAGE]', true, 'linux')).toBe(NEW_GROUP);
	});
});

describe('the commands for VS Code never take the keyboard', () => {
	const documented = (viewColumn: number) => ({
		command: 'vscode.openWith',
		options: { viewColumn, preview: false, preserveFocus: true },
	});

	it('in a new group beside the user', () => {
		expect(commandsFor({ path: FILE, column: NEW_GROUP }, 1)).toEqual([documented(-2)]);
	});

	it('in the active group, when nobody types there', () => {
		expect(commandsFor({ path: FILE, column: 2 }, 2)).toEqual([documented(2)]);
	});

	it('in another group, and the group of the user stays the active one', () => {
		const options = [1, { pinned: true, preserveFocus: true, activation: 2 }];
		expect(commandsFor({ path: FILE, column: 2 }, 1)).toEqual([{ command: '_workbench.openWith', options }, documented(2)]);
	});
});

/** A VS Code with one group in which the user types. It shows a page a moment after it was asked. */
class FalseTabs {
	line = '*[notes]';
	readonly shown: PagePlace[] = [];
	readonly listeners = new Set<() => void>();
	/** What VS Code does when it is asked for a page. */
	react = async (): Promise<void> => void setTimeout(() => this.change('*[notes] | [page]'), 100);

	readonly opener = new PageOpener(
		{
			groups: () => groupsOf(this.line),
			hasFocus: () => true,
			show: (place) => {
				this.shown.push(place);
				return this.react();
			},
			onTabsChanged: (listener) => {
				this.listeners.add(listener);
				return { dispose: () => void this.listeners.delete(listener) };
			},
		},
		'win32',
	);

	change(line: string): void {
		this.line = line;
		this.listeners.forEach((listener) => listener());
	}
}

describe('the opening', () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	/** What has become of it by now. */
	function followed(opening: Promise<void>): { state: string } {
		const seen = { state: 'opens' };
		opening.then(
			() => (seen.state = 'open'),
			(error: Error) => (seen.state = error.message),
		);
		return seen;
	}
	const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

	it('ends when the user can see the page', async () => {
		const tabs = new FalseTabs();
		const seen = followed(tabs.opener.open(FILE));
		await pass(99);
		expect(seen.state).toBe('opens');
		await pass(1);
		expect(seen.state).toBe('open');
		expect(tabs.shown).toEqual([{ path: FILE, column: NEW_GROUP }]);
		expect(tabs.listeners.size).toBe(0);
	});

	it('ends also when the page is there before VS Code answers', async () => {
		const tabs = new FalseTabs();
		tabs.react = async () => tabs.change('*[notes] | [page]');
		const seen = followed(tabs.opener.open(FILE));
		await pass(0);
		expect(seen.state).toBe('open');
	});

	it('ends also when VS Code tells of no change', async () => {
		const tabs = new FalseTabs();
		tabs.react = async () => void (tabs.line = '*[notes] | [page]');
		const seen = followed(tabs.opener.open(FILE));
		await pass(0);
		expect(seen.state).toBe('open');
	});

	it('asks VS Code for nothing when the user can see the page', async () => {
		const tabs = new FalseTabs();
		tabs.line = '*[notes] | [page]';
		await tabs.opener.open(FILE);
		expect(tabs.shown).toEqual([]);
	});

	it('of one file twice at the same time opens one page', async () => {
		const tabs = new FalseTabs();
		const both = [followed(tabs.opener.open(FILE)), followed(tabs.opener.open(FILE))];
		await pass(200);
		expect(both.map(({ state }) => state)).toEqual(['open', 'open']);
		expect(tabs.shown).toHaveLength(1);
	});

	it.each([
		['shows no page', async () => undefined],
		['does not answer', () => new Promise<void>(() => undefined)],
	])('fails without the path before the bridge gives up, when VS Code %s', async (_what, react) => {
		const tabs = new FalseTabs();
		tabs.react = react;
		const seen = followed(tabs.opener.open(FILE));
		await pass(9000);
		expect(seen.state).toBe('The page did not come.');
		expect(tabs.listeners.size).toBe(0);
	});

	it('goes on after a failure', async () => {
		const tabs = new FalseTabs();
		const { react } = tabs;
		tabs.react = () => Promise.reject(new Error('refused'));
		const first = followed(tabs.opener.open(FILE));
		await pass(0);
		expect(first.state).toBe('refused');
		tabs.react = react;
		const second = followed(tabs.opener.open(FILE));
		await pass(100);
		expect(second.state).toBe('open');
	});
});
