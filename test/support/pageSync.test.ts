import { describe, expect, it } from 'vitest';
import { EditQueue } from '../../src/editQueue.ts';
import type { MessageToPage } from '../../src/messages.ts';
import { PageSync } from '../../src/pageSync.ts';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A view of the document "old". The queue is the real one; its changes finish when the test says so. */
function openView() {
	let documentText = 'old';
	const open: ((written: boolean) => void)[] = [];
	const sent: MessageToPage[] = [];
	const queue = new EditQueue(
		(text) =>
			new Promise((resolve) =>
				open.push((written) => {
					if (written) documentText = text;
					resolve(written);
				}),
			),
		() => undefined,
	);
	const sync = new PageSync(queue, () => documentText, (message) => sent.push(message));
	return {
		sync,
		/** The texts sent since the last call, with their numbers. */
		sent: () => sent.splice(0).map(({ text, edit }) => [text, edit]),
		async finish(written = true) {
			open.shift()!(written);
			await settle();
		},
	};
}

async function openLoadedView() {
	const view = openView();
	await view.sync.pageLoaded();
	view.sent();
	return view;
}

describe('PageSync', () => {
	it('sends the text of the document when the page is loaded', async () => {
		const { sync, sent } = openView();
		await sync.pageLoaded();
		expect(sent()).toEqual([['old', 0]]);
	});

	it('sends nothing after a save before the page is loaded', () => {
		const { sync, sent } = openView();
		sync.documentSaved();
		expect(sent()).toEqual([]);
	});

	it('counts an edit only when it is in the document', async () => {
		const { sync, sent, finish } = await openLoadedView();
		void sync.pageEdited('a', 1);
		sync.documentSaved();
		expect(sent()).toEqual([['old', 0]]);
		await finish();
		sync.documentSaved();
		expect(sent()).toEqual([['a', 1]]);
	});

	it('does not count a refused edit', async () => {
		const { sync, sent, finish } = await openLoadedView();
		void sync.pageEdited('a', 1);
		await finish();
		void sync.pageEdited('ab', 2);
		await finish(false);
		sync.documentSaved();
		expect(sent()).toEqual([['a', 1]]);
	});

	it('sends a page that is loaded again only the text of the edit on its way', async () => {
		const { sync, sent, finish } = await openLoadedView();
		void sync.pageEdited('a', 1);
		void sync.pageLoaded();
		sync.documentSaved();
		await settle();
		expect(sent()).toEqual([]);
		await finish();
		expect(sent()).toEqual([['a', 1]]);
	});

	it('sends nothing to a view that was closed while an edit was on its way', async () => {
		const { sync, sent, finish } = await openLoadedView();
		void sync.pageEdited('a', 1);
		void sync.pageLoaded();
		sync.viewClosed();
		await finish();
		expect(sent()).toEqual([]);
	});
});
