/** Which text of a code block may run. What the page shows for it is in `CodeBlock.feature`. */
import { describe, expect, test } from 'vitest';
import { isEmptyScript, lineOfInvisibleSign, shellOf } from '../../src/script.ts';

test.each([
	['powershell', 'powershell'],
	['pwsh', 'powershell'],
	['ps1', 'powershell'],
	['PowerShell', 'powershell'],
	['bash', 'bash'],
	['sh', 'bash'],
	['BASH', 'bash'],
	['cmd', 'cmd'],
	['bat', 'cmd'],
	// Only the first word is the language.
	['bash title="x"', 'bash'],
	['cmd\tx', 'cmd'],
])('the language %j means the shell %s', (language, shell) => {
	expect(shellOf(language)).toBe(shell);
});

test.each(['json', 'console', 'text', 'shellscript', '', ' ', 'bash,x', 'x bash', 'constructor', '__proto__'])(
	'the language %j means no shell',
	(language) => {
		expect(shellOf(language)).toBeUndefined();
	},
);

describe('a sign that does not show, or looks like a space, is found', () => {
	test.each([
		['a zero-width space', '\u200b'],
		['a sign that joins', '\u200d'],
		['a zero-width space at the start of a file', '\ufeff'],
		['a sign that turns the direction', '\u202e'],
		['a sign that isolates a direction', '\u2066'],
		['a soft hyphen', '\u00ad'],
		['a filler of Hangul', '\u3164'],
		['a tag', '\u{e0041}'],
		['a note between lines', '\ufff9'],
		['a non-breaking space', '\u00a0'],
		['a wide space', '\u3000'],
		['a line sign of Unicode', '\u2028'],
		['a paragraph sign of Unicode', '\u2029'],
		['the next-line sign', '\u0085'],
		['an empty Braille pattern', '\u2800'],
		['an escape sign', '\u001b'],
		['a null sign', '\0'],
		['a form feed', '\f'],
		['a delete sign', '\u007f'],
		['a return without a new line', '\rx'],
		['the first half of a sign', '\ud83d'],
		['the second half of a sign', '\ude00'],
		['a digit with U+FE0F', '1\ufe0f'],
		['a digit in a box', '1\ufe0f\u20e3'],
		['# with U+FE0F', '#\ufe0f'],
		['U+FE0F at the start', '\ufe0f'],
		['U+FE0F twice', '⚠\ufe0f\ufe0f'],
		['the other form of an emoji', '⚠\ufe0e'],
		['an emoji joined out of several ones', '👨‍👩‍👧'],
	])('%s', (_what, sign) => {
		expect(lineOfInvisibleSign(`one\n\necho a${sign}b\nfour`)).toBe(3);
	});
});

test.each([
	['plain lines', 'if (1) {\n\n  echo a\n}'],
	['a tab', '\techo\ta'],
	['accented letters', 'echo árvíztűrő'],
	['accents as signs of their own', 'echo e\u0301'],
	['an emoji with U+FE0F', 'echo ⚠\ufe0f'],
	['an emoji of two halves with U+FE0F', 'echo 🖥\ufe0f'],
	['an emoji without U+FE0F', 'echo 😀'],
	['line ends of Windows', 'a\r\nb\r\n'],
	['no text', ''],
])('%s may run', (_what, text) => {
	expect(lineOfInvisibleSign(text)).toBeUndefined();
});

test('the first line has the number 1, and the first sign counts', () => {
	expect(lineOfInvisibleSign('\u200b')).toBe(1);
	expect(lineOfInvisibleSign('a\r\nb\u200b\n\u200b')).toBe(2);
});

test.each([
	['', true],
	['  \n\t\n', true],
	['a', false],
	['\n a', false],
])('nothing but spaces and empty lines in %j: %j', (text, isEmpty) => {
	expect(isEmptyScript(text)).toBe(isEmpty);
});
