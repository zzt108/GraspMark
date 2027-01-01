import { expect, it } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import type { MessageFromPage } from '../../src/messages.ts';
import { type OutsideText, PageText, type TextView } from '../../src/editor/pageText.ts';

/** A page that shows "a", in which "ab" was typed: edit 1. */
function pageWithOneEdit() {
	let shown = '';
	const posted: MessageFromPage[] = [];
	const outsideTexts: OutsideText[] = [];
	const join: TextView['join'] = (joined, outside) => {
		shown = joined.text;
		outsideTexts.push(outside);
	};
	const page = new PageText(
		{ load: (text) => (shown = text), join, text: () => shown },
		(message) => posted.push(message),
	);
	page.receive({ type: 'load', text: 'a\n', edit: 0, outside: 0 });
	shown = 'ab\n';
	page.edited(shown);
	posted.length = 0;
	return { page, posted, outsideTexts, shown: () => shown };
}

it('posts nothing for an outside change that holds all its edits', () => {
	const { page, posted, shown } = pageWithOneEdit();
	page.receive({ type: 'documentChanged', text: 'ab\nc\n', edit: 1, outside: 1 });
	expect(shown()).toBe('ab\nc\n');
	expect(posted).toEqual([]);
});

it('tells the view whether the done box of an outside change is ticked, and whether more has changed', () => {
	const { page, outsideTexts } = pageWithOneEdit();
	const box = (letter: string) => `ab\n- [${letter}] done ${SEND_SIGN}\n`;
	page.receive({ type: 'documentChanged', text: box(' '), edit: 1, outside: 1 });
	page.receive({ type: 'documentChanged', text: box('x'), edit: 1, outside: 2 });
	expect(outsideTexts).toEqual([
		{ hasNewText: true, isTicked: false },
		{ hasNewText: false, isTicked: true },
	]);
});

it('lets go of an edit as soon as the host reports that it is written', () => {
	const { page, posted } = pageWithOneEdit();
	page.receive({ type: 'written', edit: 1 });
	// The host would send 1 here too. The 0 shows that the page remembers it by itself.
	page.receive({ type: 'documentChanged', text: 'ab\nc\n', edit: 0, outside: 1 });
	expect(posted).toEqual([]);
});

it('posts the joined text again when an edit was not in the outside change', () => {
	const { page, posted } = pageWithOneEdit();
	page.receive({ type: 'documentChanged', text: 'a\nc\n', edit: 0, outside: 1 });
	expect(posted).toEqual([{ type: 'webviewChanged', text: 'ab\nc\n', edit: 2, outside: 1 }]);
});

it('names its last edit and the outside change that it knows when it sends', () => {
	const { page, posted } = pageWithOneEdit();
	page.receive({ type: 'documentChanged', text: 'ab\nc\n', edit: 1, outside: 1 });
	expect(page.isWaiting).toBe(false);
	page.send();
	expect(posted).toEqual([{ type: 'send', edit: 1, outside: 1 }]);
});

it('posts a waiting text once more before it sends, because the edit may have been refused', () => {
	const { page, posted } = pageWithOneEdit();
	expect(page.isWaiting).toBe(true);
	page.send();
	expect(posted).toEqual([
		{ type: 'webviewChanged', text: 'ab\n', edit: 2, outside: 0 },
		{ type: 'send', edit: 2, outside: 0 },
	]);
});

it('asks to save an answer again when its text has to be posted again, and only then', () => {
	const { page, posted } = pageWithOneEdit();
	page.saveAnswer();
	page.receive({ type: 'documentChanged', text: 'a\nc\n', edit: 0, outside: 1 });
	const again = { type: 'webviewChanged', text: 'ab\nc\n', edit: 2, outside: 1 };
	expect(posted).toEqual([{ type: 'saveAnswer' }, again, { type: 'saveAnswer' }]);

	page.receive({ type: 'written', edit: 2 });
	posted.length = 0;
	page.edited('ab\nc\nd\n');
	page.receive({ type: 'documentChanged', text: 'ab\nc\ne\n', edit: 2, outside: 2 });
	expect(posted.map(({ type }) => type)).toEqual(['webviewChanged', 'webviewChanged']);
});

it('posts a waiting text once more before it saves', () => {
	const { page, posted } = pageWithOneEdit();
	page.save();
	expect(posted).toEqual([{ type: 'webviewChanged', text: 'ab\n', edit: 2, outside: 0 }, { type: 'save' }]);
});
