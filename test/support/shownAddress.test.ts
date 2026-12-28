import { describe, expect, test } from 'vitest';
import { resolvedOnce, shownAddress } from '../../src/shownAddress.ts';

/** What VS Code 1.151.1 looks for in the message of an extension. What it finds becomes a link, also to a command. */
const LINK_IN_MESSAGE = /\[([^\]]+)\]\(((?:https?:\/\/|command:|file:)[^)\s]+)(?: (["'])(.+?)(\3))?\)/gi;

test.each(['b.md', '../my notes/árvíz.md', 'https://a.example/x?q=a%26b#two', '⚠️ 👨‍👩‍👧', ''])('%j stays as it is', (address) => {
	expect(shownAddress(address)).toBe(address);
});

describe('a message holds no link', () => {
	const message = (address: string) => `There is no file at ${address}.`;

	test.each([
		['x[y](command:z).md', 'x%5By%5D(command:z).md'],
		['[y](file://server/a)[z](https://a.example)', '%5By%5D(file://server/a)%5Bz%5D(https://a.example)'],
	])('%s', (address, shown) => {
		// Else the pattern of this test would be wrong.
		expect(message(address)).toMatch(LINK_IN_MESSAGE);
		expect(shownAddress(address)).toBe(shown);
		expect(message(shownAddress(address))).not.toMatch(LINK_IN_MESSAGE);
	});
});

test.each([
	['a line break', 'a\nb.md', 'a%0Ab.md'],
	['the line break of Windows', 'a\r\nb.md', 'a%0D%0Ab.md'],
	['line breaks of Unicode', 'a\u0085b\u2028c\u2029d', 'a%C2%85b%E2%80%A8c%E2%80%A9d'],
	['other control signs', 'a\0b\tc\u001bd\u007f', 'a%00b%09c%1Bd%7F'],
	['a turned end', 'a\u202Edm.exe', 'a%E2%80%AEdm.exe'],
	[
		'all signs of the direction',
		'\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069',
		'%D8%9C%E2%80%8E%E2%80%8F%E2%80%AA%E2%80%AB%E2%80%AC%E2%80%AD%E2%80%AE%E2%81%A6%E2%81%A7%E2%81%A8%E2%81%A9',
	],
])('%s is written as a code', (_what, address, shown) => {
	expect(shownAddress(address)).toBe(shown);
});

describe('a long address is cut in the middle', () => {
	const long = 'a'.repeat(200);

	test.each([
		['200 letters', long, long],
		['201 letters', `${long}b`, `${'a'.repeat(100)}…${'a'.repeat(99)}b`],
		['200 emoji', '😀'.repeat(200), '😀'.repeat(200)],
		['a very long one', `a${'😀'.repeat(5000)}b`, `a${'😀'.repeat(99)}…${'😀'.repeat(99)}b`],
		['emoji at the cut', '😀'.repeat(201), `${'😀'.repeat(100)}…${'😀'.repeat(100)}`],
		['codes, which count as they are shown', '['.repeat(100), `${'%5B'.repeat(33)}…${'%5B'.repeat(33)}`],
		// All before the `@` is the name of a user.
		[
			'the real website behind a false one',
			`https://good.example%2F${long}@other.example/`,
			`https://good.example%2F${'a'.repeat(77)}…${'a'.repeat(85)}@other.example/`,
		],
	])('%s', (_what, address, shown) => {
		expect(shownAddress(address)).toBe(shown);
	});
});

describe('the codes of an address are resolved once', () => {
	test.each([
		['b%20c.md', 'b c.md'],
		['%C3%A1rv%c3%adz', 'árvíz'],
		['%E2%9A%A0%F0%9F%98%80', '⚠😀'],
		['%255C%255Cserver', '%5C%5Cserver'],
		['100%.md', '100%.md'],
		['100%25.md', '100%.md'],
		// No valid sign, beside valid ones.
		['%zz%20%C3%20%FF%C3%A1', '%zz %C3 %FFá'],
		['%ED%A0%80%20', '%ED%A0%80 '],
	])('%s', (address, resolved) => {
		expect(resolvedOnce(address)).toBe(resolved);
	});
});
