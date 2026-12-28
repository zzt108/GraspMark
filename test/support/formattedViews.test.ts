/** Which formatted view goes to the place of a link, and when. */
import { expect, test, vi } from 'vitest';
import { FormattedViews } from '../../src/formattedViews.ts';

const FILE = 'file:///c:/work/b.md';

/** Opens a view and notes to which places it is sent. */
function open(views: FormattedViews, { file = FILE, column = 1 } = {}) {
	const sent: string[] = [];
	return { sent, ...views.add({ file, column: () => column, goTo: (fragment) => sent.push(fragment) }) };
}

test('a view that is ready is sent there at once, and only once', () => {
	const views = new FormattedViews('win32');
	const view = open(views);
	view.initialized();
	views.goTo(FILE, 1, 'two');
	expect(view.sent).toEqual(['two']);
	// The page was loaded again.
	view.initialized();
	expect(view.sent).toEqual(['two']);
});

test('a view that was just opened is sent there only when its page listens', () => {
	const views = new FormattedViews('win32');
	const view = open(views);
	views.goTo(FILE, 1, 'two');
	expect(view.sent).toEqual([]);
	view.initialized();
	expect(view.sent).toEqual(['two']);
});

test('the same when VS Code tells of the view only later', () => {
	const views = new FormattedViews('win32');
	views.goTo(FILE, 1, 'two');
	const view = open(views);
	expect(view.sent).toEqual([]);
	view.initialized();
	expect(view.sent).toEqual(['two']);
});

test('of two views of one file only the one in the named group goes there', () => {
	const views = new FormattedViews('win32');
	const [left, right] = [open(views, { column: 1 }), open(views, { column: 2 })];
	for (const view of [left, right]) view.initialized();
	views.goTo(FILE, 2, 'two');
	expect([left.sent, right.sent]).toEqual([[], ['two']]);
});

test('a view of another file does not go there', () => {
	const views = new FormattedViews('win32');
	const other = open(views, { file: 'file:///c%3A/work/c.md' });
	other.initialized();
	views.goTo(FILE, 1, 'two');
	expect(other.sent).toEqual([]);
});

test('the last link counts while the page is opening', () => {
	const views = new FormattedViews('win32');
	const view = open(views);
	views.goTo(FILE, 1, 'one');
	views.goTo(FILE, 1, 'two');
	view.initialized();
	expect(view.sent).toEqual(['two']);
});

test('a view that closes first gets nothing, and the next one of the file does not either', () => {
	const views = new FormattedViews('win32');
	const closed = open(views);
	views.goTo(FILE, 1, 'two');
	closed.closed();
	const next = open(views);
	for (const view of [closed, next]) view.initialized();
	expect([closed.sent, next.sent]).toEqual([[], []]);
});

test.each([
	['win32', ['two']],
	['linux', []],
])('on %s, a name in other large and small letters goes to %j', (platform, sent) => {
	const views = new FormattedViews(platform);
	const view = open(views, { file: 'file:///c:/work/árvíz.md' });
	view.initialized();
	views.goTo('file:///c:/Work/ÁRVÍZ.md', 1, 'two');
	expect(view.sent).toEqual(sent);
});

test.each([
	[4000, ['two']],
	[6000, []],
])('a view that VS Code tells of after %i ms goes to %j', (ms, sent) => {
	vi.useFakeTimers();
	try {
		const views = new FormattedViews('win32');
		views.goTo(FILE, 1, 'two');
		vi.advanceTimersByTime(ms);
		const view = open(views);
		view.initialized();
		expect(view.sent).toEqual(sent);
	} finally {
		vi.useRealTimers();
	}
});
