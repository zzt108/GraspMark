import { describe, expect, it, test } from 'vitest';
import { roundOf } from '../../src/questionBell.ts';
import { headingBeginning, reasonsAgainst } from '../../src/questionRound.ts';
import { hasStateLine, stateLine, withStateLine } from '../../src/stateLine.ts';

const NEW = '> ✅ **READ.** Claude works.';

describe('the state line', () => {
	it('has the sign, the bold text and the other text', () => {
		expect(stateLine('✅', 'READ.', 'Claude works.')).toBe(NEW);
		expect(stateLine('⏳', 'WAITING')).toBe('> ⏳ **WAITING**');
	});

	it.each([['a\nb', ''], ['a', 'b\r\nc'], ['a', 'b\r'], ['\na', ''], ['a\u2028b', ''], ['a', 'b\u2029'], ['a\0', '']])('is refused with a line break or a control sign: %j, %j', (bold, text) => {
		expect(stateLine('⏳', bold, text)).toBeUndefined();
	});

	it.each(['> ⏳ **W**\n# a', '\uFEFF> ✅ x\r\n', '> ⏳'])('is there in %j', (text) => {
		expect(hasStateLine(text)).toBe(true);
	});

	it.each(['', '# a', '> a ⏳', '> **⏳ a**', '>⏳ a', '⏳ a', ' > ⏳ a', '# a\n> ⏳ b', '\n> ⏳ b'])('is not there in %j', (text) => {
		expect(hasStateLine(text)).toBe(false);
	});

	it.each([
		['> ⏳ old\n\n# a\n', `${NEW}\n\n# a\n`],
		['\uFEFF> ⏳ old\r\n\r\n# a\nb\r\n', `\uFEFF${NEW}\r\n\r\n# a\nb\r\n`],
		['> ⏳ old\n# a\r\n', `${NEW}\n# a\r\n`],
		['> ⏳ old', NEW],
		// In front.
		['# a\nb', `${NEW}\n\n# a\nb`],
		['\uFEFF# a\r\nb\n', `\uFEFF${NEW}\r\n\r\n# a\r\nb\n`],
		['> a\n> ⏳ b\n', `${NEW}\n\n> a\n> ⏳ b\n`],
		['\n# a', `${NEW}\n\n# a`],
		['# a', `${NEW}\n\n# a`],
	])('in %j', (text, expected) => {
		expect(withStateLine(text, NEW)).toBe(expected);
	});
});

test.each([
	['{work}, round {n}', { work: 'Guided tests', pr: 25 }, 3, '# PR 25, round 3: '],
	['{work}, {n}. kör', { work: 'Guided tests', pr: 25 }, 3, '# PR 25, 3. kör: '],
	['{work}, round {n}', { work: 'Milestone 3' }, 12, '# Milestone 3, round 12: '],
	// A name that reads like a part of the pattern.
	['{work}, round {n}', { work: 'The {n} of $& and {work}' }, 1, '# The {n} of $& and {work}, round 1: '],
])('the beginning of the heading for %j, %j, %i', (pattern, work, round, expected) => {
	expect(headingBeginning(pattern, work, round)).toBe(expected);
});

describe('the checks of a file', () => {
	const round = { beginning: '# PR 25, round 3: ', isRead: false };
	const DONE = '- [ ] done <!-- graspmark:send -->';

	it.each([
		`# PR 25, round 3: a\n\n${DONE}`,
		`# PR 25, round 3: a  \r\n\r\n${DONE}\r\n \r\n`,
		`\uFEFF# PR 25, round 3: a\n${DONE}\n`,
		`> ⏳ a\n\n## b\n\n# PR 25, round 3: a\n\n# c\n\n${DONE}\n`,
	])('accept %j', (text) => {
		expect(reasonsAgainst(text, round)).toEqual([]);
	});

	it.each([
		'# PR 25, round 4: a',
		'# PR 25, round 33: a',
		'# PR 25, round 3',
		// Without a topic.
		'# PR 25, round 3: ',
		'## PR 25, round 3: a',
		'# pr 25, round 3: a',
		// Both the scripts and the bell take the first line of this form for the heading.
		'```\n# Code\n```\n\n# PR 25, round 3: a',
	])('refuse the heading %j', (heading) => {
		expect(reasonsAgainst(`${heading}\n\n${DONE}\n`, round)).toEqual([expect.stringContaining('"# PR 25, round 3: "')]);
	});

	it('give all reasons at once', () => {
		const text = '# a\n\n- [ ] OK <!-- graspmark:ok -->\n';
		expect(reasonsAgainst(text, round)).toHaveLength(4);
	});

	it('give one reason for a step without both buttons, and one for each other fault', () => {
		const text = `# PR 25, round 3: a\n\n## b\n\na <!-- graspmark:ok -->\n\n# c\n\n${DONE}\n`;
		expect(reasonsAgainst(text, round)).toEqual([
			expect.stringContaining('The step "b" has no buttons'),
			expect.stringContaining('"b" does not say what the user sees'),
		]);
	});

	it('say only that the user has answered, whatever else is wrong', () => {
		const text = '# a\n\n- [ ] OK <!-- graspmark:ok -->\n- [x] done <!-- graspmark:send -->\nb';
		expect(reasonsAgainst(text, round)).toEqual([expect.stringContaining('already answered')]);
		expect(reasonsAgainst(text, { ...round, isRead: true })).toEqual([expect.stringContaining('already read')]);
	});

	it('are stronger than those of the bell', () => {
		const text = `# a\n${DONE}\nb`;
		expect(roundOf(text)).toEqual({ heading: '# a', ticked: false });
		expect(reasonsAgainst(text, round)).toHaveLength(2);
	});
});
