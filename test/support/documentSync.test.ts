import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentSync } from '../../src/documentSync.ts';
import type { TextMessage } from '../../src/messages.ts';
import { COLLECT_MS } from '../../src/pageSync.ts';

const settle = () => vi.advanceTimersByTimeAsync(0);

type Answer = 'accepted' | 'refused' | 'refused after the change';

/** The document "old". VS Code answers a change when the test says so. */
function openDocument() {
	let text = 'old';
	const refusals: string[] = [];
	const ends: string[] = [];
	const open: ((answer: Answer) => void)[] = [];
	const change = (newText: string) => {
		text = newText;
		sync.documentChanged();
	};
	const sync = new DocumentSync(
		{
			readText: () => text,
			replaceText: (newText) => {
				const asked = text;
				return new Promise((resolve) =>
					open.push((answer) => {
						// VS Code refuses a change that was asked for an older text.
						const applied = answer !== 'refused' && text === asked;
						if (applied) change(newText);
						resolve(applied && answer === 'accepted');
					}),
				);
			},
		},
		() => refusals.push('refused'),
		() => ends.push('ended'),
	);
	return {
		sync,
		refusals,
		ends,
		text: () => text,
		changeOutside: change,
		/** How many changes VS Code was asked for and has not answered. */
		asked: () => open.length,
		async answer(answer: Answer = 'accepted') {
			open.shift()!(answer);
			await settle();
		},
		async openView() {
			const sent: TextMessage[] = [];
			const view = sync.addView((message) => sent.push(message));
			view.pageLoaded();
			await settle();
			sent.length = 0;
			return { ...view, sent: () => sent.splice(0) };
		},
	};
}

describe('DocumentSync', () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	it('sends the text of the document when the page is loaded, and nothing before', async () => {
		const { sync, changeOutside } = openDocument();
		const sent: TextMessage[] = [];
		const view = sync.addView((message) => sent.push(message));
		changeOutside('new');
		expect(sent).toEqual([]);
		view.pageLoaded();
		await settle();
		expect(sent).toEqual([{ type: 'load', text: 'new', edit: 0, outside: 1 }]);
	});

	it('tells the page of an edit that it is written, and the other view that the text changed', async () => {
		const { openView, answer } = openDocument();
		const first = await openView();
		const second = await openView();
		first.pageEdited({ text: 'a', edit: 1, outside: 0 });
		await answer();
		expect(first.sent()).toEqual([{ type: 'written', edit: 1 }]);
		expect(second.sent()).toEqual([{ type: 'documentChanged', text: 'a', edit: 0, outside: 1 }]);
	});

	it('sends an outside change with the number of the last edit in it', async () => {
		const { openView, answer, changeOutside } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		await answer();
		view.pageEdited({ text: 'ab', edit: 2, outside: 0 });
		view.sent();
		changeOutside('a outside');
		expect(view.sent()).toEqual([{ type: 'documentChanged', text: 'a outside', edit: 1, outside: 1 }]);
	});

	it('does not write a text that does not know the newest outside change', async () => {
		const { openView, asked, changeOutside, refusals, text } = openDocument();
		const view = await openView();
		changeOutside('outside');
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		await settle();
		expect([asked(), text(), refusals]).toEqual([0, 'outside', []]);
		view.pageEdited({ text: 'outside a', edit: 2, outside: 1 });
		expect(asked()).toBe(1);
	});

	it('reports nothing when an outside change comes during a write', async () => {
		const { openView, answer, changeOutside, refusals, text } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		changeOutside('outside');
		await answer();
		expect([text(), refusals]).toEqual(['outside', []]);
		expect(view.sent()).toEqual([{ type: 'documentChanged', text: 'outside', edit: 0, outside: 1 }]);
	});

	it('changes the text for the host after the edits that wait, and tells all pages', async () => {
		const { sync, openView, answer, asked, text } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		const seen: string[] = [];
		const done = sync.changeText(() => {
			seen.push(text());
			return `${text()} joined`;
		});
		await settle();
		expect([seen, asked()]).toEqual([[], 1]);
		await answer();
		await answer();
		expect([await done, seen, text()]).toEqual([true, ['a'], 'a joined']);
		await vi.advanceTimersByTimeAsync(COLLECT_MS);
		expect(view.sent()).toEqual([
			{ type: 'written', edit: 1 },
			{ type: 'documentChanged', text: 'a joined', edit: 1, outside: 1 },
		]);
	});

	it('tells the host whether something is left to do', async () => {
		const { sync, answer, asked, text } = openDocument();
		expect(await sync.changeText(() => undefined)).toBe(true);
		expect(asked()).toBe(0);
		const dropped = sync.changeText(() => 'joined');
		await settle();
		await answer('refused');
		expect([await dropped, text()]).toEqual([false, 'old']);
	});

	it('reports an edit that VS Code refuses, and does not count it', async () => {
		const { openView, answer, changeOutside, refusals } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		await answer('refused');
		expect(refusals).toEqual(['refused']);
		changeOutside('outside');
		expect(view.sent()).toEqual([{ type: 'documentChanged', text: 'outside', edit: 0, outside: 1 }]);
	});

	it('counts an edit as written once the document has changed, whatever the answer is', async () => {
		const { openView, answer, refusals } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		await answer('refused after the change');
		expect(view.sent()).toEqual([{ type: 'written', edit: 1 }]);
		expect(refusals).toEqual([]);
	});

	it('takes only the first change during a write for the own one', async () => {
		const { openView, changeOutside } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		changeOutside('outside');
		changeOutside('a');
		await vi.advanceTimersByTimeAsync(COLLECT_MS);
		expect(view.sent().map(({ type }) => type)).toEqual(['documentChanged', 'documentChanged']);
	});

	it('counts a text that the document already has as written', async () => {
		const { openView, asked } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'old', edit: 1, outside: 0 });
		expect(asked()).toBe(0);
		expect(view.sent()).toEqual([{ type: 'written', edit: 1 }]);
	});

	it('sends the first of several outside changes at once and puts the others together', async () => {
		const { openView, changeOutside } = openDocument();
		const view = await openView();
		for (const text of ['1', '2', '3']) changeOutside(text);
		expect(view.sent()).toEqual([{ type: 'documentChanged', text: '1', edit: 0, outside: 1 }]);
		// Written out: with the constant itself, any length would do.
		await vi.advanceTimersByTimeAsync(49);
		expect(view.sent()).toEqual([]);
		await vi.advanceTimersByTimeAsync(1);
		expect(view.sent()).toEqual([{ type: 'documentChanged', text: '3', edit: 0, outside: 3 }]);
	});

	it('sends a page that is loaded again only the newest text', async () => {
		const { openView, answer, changeOutside } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		view.pageLoaded();
		view.pageLoaded();
		await settle();
		expect(view.sent()).toEqual([]);
		await answer();
		expect(view.sent()).toEqual([{ type: 'load', text: 'a', edit: 1, outside: 0 }]);
		changeOutside('1');
		changeOutside('2');
		view.sent();
		view.pageLoaded();
		await vi.advanceTimersByTimeAsync(COLLECT_MS);
		expect(view.sent()).toEqual([{ type: 'load', text: '2', edit: 1, outside: 2 }]);
	});

	it('does not let the waiting text of a closed view take out an outside change', async () => {
		const { openView, answer, asked, changeOutside, text, ends } = openDocument();
		const view = await openView();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		view.pageEdited({ text: 'ab', edit: 2, outside: 0 });
		view.close();
		changeOutside('outside');
		expect(ends).toEqual([]);
		await answer();
		expect([text(), asked(), ends]).toEqual(['outside', 0, ['ended']]);
	});

	it('does not forget a closed view whose text waits when another view closed just before', async () => {
		const { openView, answer, asked, changeOutside, text } = openDocument();
		const other = await openView();
		const view = await openView();
		other.close();
		view.pageEdited({ text: 'a', edit: 1, outside: 0 });
		view.pageEdited({ text: 'ab', edit: 2, outside: 0 });
		view.close();
		await settle();
		changeOutside('outside');
		await answer();
		expect([text(), asked()]).toEqual(['outside', 0]);
	});

	it('writes the waiting text of a closed view, sends it nothing and ends with the last view', async () => {
		const { openView, answer, changeOutside, text, ends } = openDocument();
		const first = await openView();
		const second = await openView();
		first.pageEdited({ text: 'a', edit: 1, outside: 0 });
		first.close();
		await answer();
		changeOutside('b');
		expect(first.sent()).toEqual([]);
		expect([text(), ends]).toEqual(['b', []]);
		second.close();
		await settle();
		expect(ends).toEqual(['ended']);
	});
});

describe('a change by the host', () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	const add = (text: string) => `${text}!`;
	const knowing = (edit: number, outside: number) => ({ edit, outside });

	it('is sent to all pages as a change from outside', async () => {
		const document = openDocument();
		const [asking, other] = [await document.openView(), await document.openView()];
		const result = asking.changeText(knowing(0, 0), add);
		await document.answer();
		expect(await result).toBe('written');
		expect(document.text()).toBe('old!');
		await vi.advanceTimersByTimeAsync(COLLECT_MS);
		for (const view of [asking, other]) {
			expect(view.sent()).toEqual([{ type: 'documentChanged', text: 'old!', edit: 0, outside: 1 }]);
		}
	});

	it('waits for the edit that it names', async () => {
		const document = openDocument();
		const view = await document.openView();
		view.pageEdited({ text: 'older', edit: 1, outside: 0 });
		const result = view.changeText(knowing(1, 0), add);
		await document.answer();
		await document.answer();
		expect(await result).toBe('written');
		expect(document.text()).toBe('older!');
	});

	it('is not made when the page does not know a change from outside', async () => {
		const document = openDocument();
		const view = await document.openView();
		document.changeOutside('new');
		expect(await view.changeText(knowing(0, 0), add)).toBe('changed');
		expect(document.asked()).toBe(0);
	});

	it('is not made when the page has written a later edit', async () => {
		const document = openDocument();
		const view = await document.openView();
		view.pageEdited({ text: 'older', edit: 1, outside: 0 });
		await document.answer();
		expect(await view.changeText(knowing(0, 0), add)).toBe('changed');
	});

	it('fails when the named edit was refused', async () => {
		const document = openDocument();
		const view = await document.openView();
		view.pageEdited({ text: 'older', edit: 1, outside: 0 });
		const result = view.changeText(knowing(1, 0), add);
		await document.answer('refused');
		expect(await result).toBe('failed');
		expect([document.text(), document.asked()]).toEqual(['old', 0]);
	});

	it('fails when there is nothing to change or VS Code refuses', async () => {
		const document = openDocument();
		const view = await document.openView();
		expect(await view.changeText(knowing(0, 0), () => undefined)).toBe('failed');
		const result = view.changeText(knowing(0, 0), add);
		await settle();
		await document.answer('refused');
		expect(await result).toBe('failed');
	});

	it('is overtaken by a change from outside while VS Code works on it', async () => {
		const document = openDocument();
		const view = await document.openView();
		const result = view.changeText(knowing(0, 0), add);
		await settle();
		document.changeOutside('new');
		await document.answer();
		expect(await result).toBe('changed');
		expect(document.text()).toBe('new');
	});

	it('counts as made when the text is already so', async () => {
		const document = openDocument();
		const view = await document.openView();
		expect(await view.changeText(knowing(0, 0), (text) => text)).toBe('written');
		expect(document.asked()).toBe(0);
	});
});
