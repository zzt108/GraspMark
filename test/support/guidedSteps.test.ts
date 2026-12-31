import { describe, expect, it } from 'vitest';
import { guidedSteps, STEP_SIGNS } from '../../src/guidedSteps.ts';

const { ok, other, checked, expect: sees } = STEP_SIGNS;
const SEES = `You see it. ${sees}`;
const box = (sign: string, letter = ' ') => `- [${letter}] a ${sign}`;
const step = (...lines: string[]) => ['## a', SEES, ...lines].join('\n');
const boxes = `${box(ok)}\n${box(other)}`;

/** The faults of the only step of a text. */
function faultsOf(text: string): string[] {
	const steps = guidedSteps(text);
	expect(steps).toHaveLength(1);
	return steps[0]!.faults.map(({ sign, is }) => `${sign} ${is}`);
}

describe('guidedSteps', () => {
	it('gives each heading its own step, and none to a title above them', () => {
		const text = `# Title\n\n## 1. **One**\n${SEES}\n${boxes}\n\n### 2. Two\n${SEES}\n${boxes}\n\n# Send\n`;
		expect(guidedSteps(text).map(({ heading, faults }) => ({ heading, faults }))).toEqual([
			{ heading: '1. One', faults: [] },
			{ heading: '2. Two', faults: [] },
		]);
	});

	it.each([
		['open', ' ', ' ', undefined],
		['ok', 'x', ' ', undefined],
		['other', ' ', 'X', undefined],
		['both', 'x', 'x', undefined],
		['checked', ' ', ' ', 'x'],
		['ok', 'x', ' ', 'x'],
		['other', ' ', 'x', 'x'],
		['open', ' ', ' ', ' '],
	])('says %s for the boxes [%s] [%s], checked by Claude: %j', (answer, first, second, byClaude) => {
		const finding = byClaude ? [box(checked, byClaude)] : [];
		expect(guidedSteps(step(...finding, box(ok, first), box(other, second)))[0]).toMatchObject({ answer, faults: [] });
	});

	it('reads the remark below the boxes, also a code block in it', () => {
		const remark = 'Remark: it was red.\n\n```\n## log\n- [x] a <!-- graspmark:ok -->\n```\n\nSecond line.';
		const text = step(boxes, '', remark, '', '- [ ] done <!-- graspmark:send -->', '');
		expect(guidedSteps(text)[0]).toMatchObject({ answer: 'open', remark, faults: [] });
	});

	it('ends the remark at the next heading', () => {
		const text = `${step(boxes, 'Remark: first')}\n\nTitle of the next\n---\n${SEES}\n${boxes}\nsecond`;
		expect(guidedSteps(text).map(({ heading, remark }) => [heading, remark])).toEqual([
			['a', 'Remark: first'],
			['Title of the next', 'second'],
		]);
	});

	it.each([
		[[box(ok)], ['other missing']],
		[[box(other)], ['ok missing']],
		[[box(checked, 'x')], ['ok missing', 'other missing']],
		[[box(checked, 'x'), box(ok)], ['other missing']],
		[[boxes, boxes], ['ok repeated', 'other repeated']],
		[[box(ok), boxes], ['ok repeated']],
		// Not in a task.
		[[box(ok), `a ${other}`], ['other missing']],
		// One box cannot have two answers.
		[[box(ok + other)], ['other missing']],
		[[box(ok), '```', box(other), '```'], ['other missing']],
	])('finds the damage in %j', (lines, faults) => {
		expect(faultsOf(step(...lines))).toEqual(faults);
		expect(guidedSteps(step(...lines))[0]!.isDamaged).toBe(true);
	});

	it.each([
		[SEES, []],
		[`${SEES}\n- [x] OK\n- [ ] Something else\nRemark: b`, []],
		[`${SEES}\na ${ok}\na ${other}`, []],
		[`${SEES}\na ${checked}`, []],
		[`a ${ok}`, ['expect missing']],
		// The sign in the code block does not count, the other one does.
		[`\`\`\`\n${boxes}\n\`\`\`\n${SEES}`, []],
	])('finds the step that has lost both buttons in %j', (lines, faults) => {
		const text = `# Title\n\n## a\n${lines}\n\n## b\n`;
		expect(faultsOf(text)).toEqual(['ok missing', 'other missing', ...faults]);
		expect(guidedSteps(text)[0]).toMatchObject({ heading: 'a', answer: 'open', remark: '', isDamaged: true });
	});

	it.each([
		'# a',
		`# a\n\`\`\`\n${SEES}\n${boxes}\n\`\`\``,
		`# a\n\n    ${ok}\n\n    ${sees}`,
		'# a\n- [ ] yes\n- [ ] done <!-- graspmark:send -->',
	])('finds no step in %j', (text) => {
		expect(guidedSteps(text)).toEqual([]);
	});

	it.each([
		['', ['expect missing']],
		[`a ${sees}\n\nb ${sees}`, ['expect repeated']],
		[`a ${sees} ${sees}`, ['expect repeated']],
		[`\`\`\`\na ${sees}\n\`\`\``, ['expect missing']],
		[`a\n\n    a ${sees}\n`, ['expect missing']],
		[`a ${sees}\n\n\`\`\`\nb ${sees}\n\`\`\``, []],
		[sees, ['expect empty']],
		[`**See:** ${sees}`, ['expect empty']],
		[`**See**: ${sees}`, ['expect empty']],
		[`- __See:__ **it** ${sees}`, ['expect empty']],
		[`1. **See:** <!-- a --> ${sees}`, ['expect empty']],
		[`**See:** ✅ ${sees}`, []],
		[`**See:** ${sees} it`, []],
		[`- See it ${sees}`, []],
	])('checks what the user sees in %j', (line, faults) => {
		const text = `## a\n\n${line}\n\n${boxes}`;
		expect(faultsOf(text)).toEqual(faults);
		expect(guidedSteps(text)[0]!.isDamaged).toBe(false);
	});
});
