import { describe, expect, it } from 'vitest';
import { findDoneBox, SEND_SIGN, withDoneBoxTicked } from '../../src/doneBox.ts';
import { WITH_DONE_BOX, WITHOUT_DONE_BOX } from './doneBoxExamples.ts';

const S = SEND_SIGN;

describe('findDoneBox', () => {
	it.each(WITH_DONE_BOX)('finds it in %j', (text, ticked) => {
		const box = findDoneBox(text)!;
		expect(box.ticked).toBe(ticked);
		expect(text.slice(box.letter - 1, box.letter + 2)).toMatch(/^\[[ xX]\]$/);
		expect(text.startsWith(S, box.sign)).toBe(true);
	});

	it.each(WITHOUT_DONE_BOX)('finds none in %j', (text) => expect(findDoneBox(text)).toBeUndefined());

	it('takes the last one', () => {
		expect(withDoneBoxTicked(`- [ ] a ${S}\n- [ ] b ${S}\n`)).toBe(`- [ ] a ${S}\n- [x] b ${S}\n`);
	});

	it('leaves a ticked box alone, and a text without one', () => {
		expect(withDoneBoxTicked(`- [X] a ${S}`)).toBe(`- [X] a ${S}`);
		expect(withDoneBoxTicked('a')).toBeUndefined();
	});
});
