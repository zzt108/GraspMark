/** The steps of opening a link, with a stand-in for VS Code. What an address means is in `linkTarget.test.ts`. */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { type FileTab, type LinkWindow, openLink, warnNoHeading } from '../../src/openLink.ts';

const folders = { document: 'C:\\work', workspace: 'C:\\work' };
/** The column of the view with the link. */
const OWN = 1;
const tab = (view: FileTab['view'], column: number, path = 'C:\\work\\b.md'): FileTab => ({ path, column, view });

interface Disk {
	files?: Record<string, string>;
	folders?: string[];
	/** Folders that `files.exclude` hides. */
	hidden?: string[];
	tabs?: FileTab[];
}

/** Notes what VS Code was asked for, in this order. */
function standIn({ files = { 'C:\\work\\b.md': '# One\n\n## Two\n' }, folders: known = [], hidden = [], tabs = [] }: Disk = {}) {
	const asked: unknown[][] = [];
	const note = (what: string) => async (...values: unknown[]) => void asked.push([what, ...values]);
	const same = (one: string) => (other: string) => one.toLowerCase() === other.toLowerCase();
	const window: LinkWindow = {
		openOutside: note('outside'),
		warn: (message) => void asked.push(['message', message]),
		async kindOf(path) {
			asked.push(['disk', path]);
			if ([...known, ...hidden].some(same(path))) return 'folder';
			return Object.keys(files).some(same(path)) ? 'file' : undefined;
		},
		readText: async (path) => Object.entries(files).find(([name]) => same(path)(name))?.[1],
		tabs: () => tabs,
		showFormatted: note('formatted'),
		goTo: (...values) => void asked.push(['goTo', ...values]),
		showPlain: note('plain'),
		showFile: note('file'),
		workspaceFolderOf: (path) => (path.toLowerCase().startsWith('c:\\work') ? 'C:\\work' : undefined),
		async hasFile(_folder, pattern, withSetting) {
			asked.push(['search', pattern, withSetting]);
			return !(withSetting && hidden.length > 0);
		},
		revealFolder: note('reveal'),
	};
	/** Without the questions to the disk. */
	const done = () => asked.filter(([what]) => what !== 'disk' && what !== 'search');
	const open = (address: unknown, inFolders: Parameters<typeof openLink>[2] = folders) =>
		openLink(window, address, inFolders, OWN, 'win32');
	return { window, asked, done, open };
}

afterEach(() => void vi.restoreAllMocks());

test('a website gets to VS Code exactly as it is written', async () => {
	const { asked, open } = standIn();
	await open('https://a.example/x?q=a%26b');
	expect(asked).toEqual([['outside', 'https://a.example/x?q=a%26b']]);
});

describe('refused, and the disk is not asked', () => {
	test.each([
		['command:z', folders, 'command:z'],
		['//server/a.md', folders, '//server/a.md'],
		['command:x[y](command:z)', folders, 'command:x%5By%5D(command:z)'],
		// An untitled document has no folder.
		['b.md', {}, 'b.md'],
	])('%s', async (address, inFolders, shown) => {
		const { asked, open } = standIn();
		await open(address, inFolders);
		expect(asked).toEqual([['message', `Graspmark does not open this kind of link: ${shown}.`]]);
	});
});

test.each([undefined, null, 7, { address: 'b.md' }, ['b.md']])('what is no text does nothing: %j', async (address) => {
	const { asked, window, open } = standIn();
	await open(address);
	warnNoHeading(window, address);
	expect(asked).toEqual([]);
});

describe('no file', () => {
	test.each([
		['gone.md', 'gone.md'],
		['x[y](command:z).md', undefined],
		['x[y](z).md#a[b]', 'x%5By%5D(z).md#a%5Bb%5D'],
	])('%s: a message, and nothing opens', async (address, shown) => {
		const { done, open } = standIn();
		await open(address);
		const message = shown
			? `There is no file at ${shown}.`
			// The colon would be a second stream of a file.
			: 'Graspmark does not open this kind of link: x%5By%5D(command:z).md.';
		expect(done()).toEqual([['message', message]]);
	});
});

describe('the tab of a Markdown file', () => {
	const [own, other, third] = [OWN, 2, 3];
	test.each<[string, FileTab[], unknown[]]>([
		['no tab: the formatted view beside the link', [], ['formatted', 'C:\\work\\b.md', own]],
		['a formatted view in another group', [tab('formatted', other)], ['formatted', 'C:\\work\\b.md', other]],
		['formatted views in several groups', [tab('formatted', other), tab('formatted', own)], ['formatted', 'C:\\work\\b.md', own]],
		['a formatted view before plain text, also in another group', [tab('plain', own), tab('formatted', other)], ['formatted', 'C:\\work\\b.md', other]],
		['plain text in another group', [tab('plain', other)], ['plain', 'C:\\work\\b.md', other, undefined]],
		['plain text in several groups', [tab('plain', other), tab('plain', own), tab('plain', third)], ['plain', 'C:\\work\\b.md', own, undefined]],
		['a view of another extension does not count', [tab('other', other)], ['formatted', 'C:\\work\\b.md', own]],
		['another file does not count', [tab('formatted', other, 'C:\\work\\c.md')], ['formatted', 'C:\\work\\b.md', own]],
	])('%s', async (_what, tabs, expected) => {
		const { done, open } = standIn({ tabs });
		await open('b.md');
		expect(done()).toEqual([expected]);
	});

	test.each(['formatted', 'plain'] as const)('keeps the spelling of its path: %s', async (view) => {
		const { done, open } = standIn({ tabs: [tab(view, 2)] });
		await open('B.md');
		expect(done()[0]!.slice(0, 3)).toEqual([view, 'C:\\work\\b.md', 2]);
	});

	test('where large and small letters differ, it is another file', async () => {
		const { window, done } = standIn({ files: { '/work/B.md': '' }, tabs: [tab('formatted', 2, '/work/b.md')] });
		await openLink(window, 'B.md', { document: '/work' }, OWN, 'linux');
		expect(done()).toEqual([['formatted', '/work/B.md', OWN]]);
	});

	test.each(['B.MD', 'b.md/'])('%s is Markdown too', async (address) => {
		const { done, open } = standIn();
		await open(address);
		expect(done()[0]![0]).toBe('formatted');
	});
});

describe('the place in a Markdown file', () => {
	test('the formatted view comes to the front, then it gets the place', async () => {
		const { done, open } = standIn({ tabs: [tab('formatted', 2)] });
		await open('B.md#tw%C3%B3');
		expect(done()).toEqual([
			['formatted', 'C:\\work\\b.md', 2],
			['goTo', 'C:\\work\\b.md', 2, 'tw%C3%B3'],
		]);
	});

	test('without a name behind the "#" it stays where it is', async () => {
		const { done, open } = standIn();
		await open('b.md#');
		expect(done()).toEqual([['formatted', 'C:\\work\\b.md', OWN]]);
	});

	test.each([
		['two', 3],
		['L2', 2],
	])('in plain text the host selects the line: #%s', async (fragment, line) => {
		const { done, open } = standIn({ tabs: [tab('plain', 2)] });
		await open(`b.md#${fragment}`);
		expect(done()).toEqual([['plain', 'C:\\work\\b.md', 2, line]]);
	});

	test('in plain text a missing heading gives the message, and the file is in front', async () => {
		const { done, open } = standIn({ tabs: [tab('plain', 2)] });
		await open('b.md#go[n](command:e)');
		expect(done()).toEqual([
			['plain', 'C:\\work\\b.md', 2, undefined],
			['message', 'The file has no heading #go%5Bn%5D(command:e).'],
		]);
	});

	test('the page says that a heading is missing', () => {
		const { window, done } = standIn();
		warnNoHeading(window, 'go[n](command:e)');
		expect(done()).toEqual([['message', 'The file has no heading #go%5Bn%5D(command:e).']]);
	});
});

describe('another file', () => {
	const files = { 'C:\\work\\notes.txt': 'a\nb\n# c\nd', 'C:\\work\\run.cmd': '' };
	test.each<[string, FileTab[], unknown[]]>([
		// Without a column VS Code could pass it to Windows.
		['run.cmd', [], ['file', 'C:\\work\\run.cmd', OWN, undefined]],
		['notes.txt', [tab('plain', 2, 'C:\\work\\Notes.txt')], ['file', 'C:\\work\\Notes.txt', 2, undefined]],
		['notes.txt', [tab('other', 2, 'C:\\work\\notes.txt')], ['file', 'C:\\work\\notes.txt', 2, undefined]],
		['notes.txt#L3-L4', [], ['file', 'C:\\work\\notes.txt', OWN, 3]],
		['notes.txt#L99', [], ['file', 'C:\\work\\notes.txt', OWN, 4]],
		// Only a line counts there, and anything else gives no message.
		['notes.txt#c', [], ['file', 'C:\\work\\notes.txt', OWN, undefined]],
	])('%s with %j', async (address, tabs, expected) => {
		const { done, open } = standIn({ files, tabs });
		await open(address);
		expect(done()).toEqual([expected]);
	});

	test('one that is no text opens without a line', async () => {
		const { window, done, open } = standIn({ files });
		window.readText = async () => undefined;
		await open('notes.txt#L3');
		expect(done()).toEqual([['file', 'C:\\work\\notes.txt', OWN, undefined]]);
	});
});

describe('a folder', () => {
	test.each(['sub', 'sub/', 'sub#two'])('of the workspace is shown in the Explorer: %s', async (address) => {
		const { done, open } = standIn({ folders: ['C:\\work\\sub'] });
		await open(address);
		expect(done()).toEqual([['reveal', 'C:\\work\\sub']]);
	});

	test('that `files.exclude` hides gives a message', async () => {
		const { asked, done, open } = standIn({ hidden: ['C:\\work\\a\\hid'] });
		await open('a/hid');
		expect(done()).toEqual([['message', 'The Explorer hides this folder: a/hid.']]);
		expect(asked.filter(([what]) => what === 'search')).toEqual([
			['search', '[aA]/[hH][iI][dD]/**', true],
			['search', '[aA]/[hH][iI][dD]/**', false],
		]);
	});

	test('without any file is shown, because nobody can tell whether it is hidden', async () => {
		const { window, done, open } = standIn({ folders: ['C:\\work\\sub'] });
		window.hasFile = async () => false;
		await open('sub');
		expect(done()).toEqual([['reveal', 'C:\\work\\sub']]);
	});

	test('of the workspace itself cannot be hidden', async () => {
		const { asked, open } = standIn({ folders: ['C:\\work'], hidden: ['C:\\work\\x'] });
		await open('/.');
		expect(asked).toEqual([['disk', 'C:\\work'], ['reveal', 'C:\\work']]);
	});

	test('outside of the workspace gives a message', async () => {
		const { done, open } = standIn({ folders: ['C:\\other'] });
		await open('../other');
		expect(done()).toEqual([['message', 'This folder is not in the workspace: ../other.']]);
	});

	// Tried in VS Code, see `facts.md` of the feature.
	test('may have signs of a pattern in its name', async () => {
		const { asked, window } = standIn({ folders: ['/work/!1 [a]{b}*?ű'] });
		await openLink(window, '!1 [a]{b}*%3Fű', { document: '/work' }, OWN, 'linux');
		expect(asked).toEqual([['disk', '/work/!1 [a]{b}*?ű'], ['message', expect.stringContaining('not in the workspace')]]);
		window.workspaceFolderOf = () => '/work';
		await openLink(window, '!1 [a]{b}*%3Fű', { document: '/work' }, OWN, 'linux');
		expect(asked).toContainEqual(['search', '!1 [[]a[]]?b?[*][?]ű/**', true]);
	});

	test('the root of a drive keeps its `\\`', async () => {
		const { asked, open } = standIn({ folders: ['D:\\'] });
		await open('D:\\');
		expect(asked[0]).toEqual(['disk', 'D:\\']);
	});
});

test.each(['b.md#two', 'https://secret-4711.example', 'secret-4711.txt'])(
	'an error of VS Code gets neither to the caller nor with its text into a log: %s',
	async (address) => {
		const { window, open } = standIn({ files: { 'C:\\work\\b.md': '', 'C:\\work\\secret-4711.txt': '' } });
		const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const fail = async () => {
			throw new Error('secret-4711');
		};
		Object.assign(window, { openOutside: fail, showFormatted: fail, showFile: fail });
		await expect(open(address)).resolves.toBeUndefined();
		expect(logged.mock.calls).toEqual([['Graspmark: a link could not be opened']]);
	},
);
