import { describe, expect, it } from 'vitest';
import { findDoneBox, SEND_SIGN, withDoneBoxTicked } from '../../src/doneBox.ts';

const S = SEND_SIGN;

describe('findDoneBox', () => {
	it.each([
		[`- [ ] done ${S}`, false],
		[`* [x] done ${S}`, true],
		[`+ [X] done ${S}`, true],
		[`   - [ ] three spaces before it ${S}`, false],
		[`- [ ] ${S} text behind it`, false],
		[`- [ ] ${S}`, false],
		[`a\n- [x] done ${S}\nb`, true],
		// Closed blocks before it, one of them inside a longer fence.
		[`\`\`\`\n- [ ] ${S}\n\`\`\`\n- [x] done ${S}`, true],
		[`\`\`\`\`\n\`\`\`\n- [ ] ${S}\n\`\`\`\`\n- [x] done ${S}`, true],
		[`~~~\n\`\`\`\n~~~\n- [x] done ${S}`, true],
		// No fence: a sign of its kind stands behind it in the line.
		[`\`\`\`a\`\`\`\n- [x] done ${S}`, true],
	])('finds it in %j', (text, ticked) => {
		const box = findDoneBox(text)!;
		expect(box.ticked).toBe(ticked);
		expect(text.slice(box.letter - 1, box.letter + 2)).toMatch(/^\[[ xX]\]$/);
		expect(text.startsWith(S, box.sign)).toBe(true);
	});

	it.each([
		[''],
		['- [ ] done'],
		[`done ${S}`],
		[`- done ${S}`],
		[`1. [ ] done ${S}`],
		[`-[ ] done ${S}`],
		[`- [ ]${S}`],
		[`- [y] done ${S}`],
		[`    - [ ] four spaces ${S}`],
		[`\`\`\`\n- [ ] done ${S}\n\`\`\``],
		[`~~~ md\n- [ ] done ${S}\n~~~`],
		// Not closed, or closed by the wrong fence only.
		[`\`\`\`\n- [ ] done ${S}`],
		[`\`\`\`\`\n\`\`\`\n- [ ] done ${S}`],
		[`\`\`\`\n\`\`\` md\n- [ ] done ${S}`],
	])('finds none in %j', (text) => expect(findDoneBox(text)).toBeUndefined());

	it('takes the last one', () => {
		expect(withDoneBoxTicked(`- [ ] a ${S}\n- [ ] b ${S}\n`)).toBe(`- [ ] a ${S}\n- [x] b ${S}\n`);
	});

	it('leaves a ticked box alone, and a text without one', () => {
		expect(withDoneBoxTicked(`- [X] a ${S}`)).toBe(`- [X] a ${S}`);
		expect(withDoneBoxTicked('a')).toBeUndefined();
	});
});
