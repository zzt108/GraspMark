import { describe, expect, it } from 'vitest';
import { SEND_SIGN } from '../../src/doneBox.ts';
import { isSentText, PAUSED, pausing, resuming, WAITING_FOR_YOU, withChange } from '../../src/stateLine.ts';

const READ = '> ✅ **ANSWERS READ.** Claude works on them.';
const box = (letter: string) => `- [${letter}] done ${SEND_SIGN}\n`;
const text = (line: string, letter = 'x', answer = 'yes') => `${line}\n\n${answer}\n\n${box(letter)}`;

const paused = (before: string, known?: string) => withChange(before, pausing(before, known));

describe('the first line during a pause', () => {
	it.each([
		['Windows line ends', text(READ).replaceAll('\n', '\r\n'), text(PAUSED).replaceAll('\n', '\r\n')],
		['a byte order mark', `\uFEFF${text(READ)}`, `\uFEFF${text(PAUSED)}`],
		['the line alone', READ, PAUSED],
		['the same line again further down', `${READ}\n\n${READ}\n`, `${PAUSED}\n\n${READ}\n`],
	])('changes nothing but the line: %s', (_what, before, after) => {
		expect(paused(before)).toBe(after);
		expect(withChange(after, resuming(after, READ))).toBe(before);
	});

	it.each([
		['the file waits already', text(WAITING_FOR_YOU)],
		['another quote is first', text('> A quote')],
		['the line is not the first one', text(`# A heading\n\n${READ}`)],
		['the text is empty', ''],
	])('stays as it is when %s', (_what, before) => {
		expect(paused(before, READ)).toBe(before);
	});

	it('keeps what the user has typed into it, in front of it and behind it', () => {
		expect(paused(text(READ.replace('READ', 'RaEAD').replace('works', 'works!b')), READ)).toBe(text(`${PAUSED}a!b`));
		expect(paused(text(`c${READ}`), READ)).toBe(text(`c${PAUSED}`));
		expect(paused(text(`c\n${READ}`), READ)).toBe(text(`c\n${READ}`));
	});

	it('says that the file waits when nobody knows the line from before', () => {
		expect(withChange(text(PAUSED), resuming(text(PAUSED)))).toBe(text(WAITING_FOR_YOU));
	});
});

describe('the text that was sent', () => {
	it.each([
		['the same text', text(READ), true],
		['an empty box and the pause in the first line', text(PAUSED, ' '), true],
		['an empty box only', text(READ, ' '), true],
		['another answer', text(PAUSED, ' ', 'yes!'), false],
		['another first line', text('> ⏳ **Another line.**', ' '), false],
		['no line of the done box', text(PAUSED).replace(box('x'), ''), false],
		['a space more at the end', `${text(PAUSED, ' ')} `, false],
	])('is compared with %s', (_what, now, isSent) => {
		expect(isSentText(now, text(READ))).toBe(isSent);
	});

	it('had no first line, so a pause in it is a change', () => {
		const sent = `yes\n\n${box('x')}`;
		expect(isSentText(`yes\n\n${box(' ')}`, sent)).toBe(true);
		expect(isSentText(`${PAUSED}\n\n${sent}`, sent)).toBe(false);
	});
});
