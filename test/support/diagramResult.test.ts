/** The answers are those of the real engine, `@plantuml/core` 1.2026.10. */
import { describe, expect, test } from 'vitest';
import { copiedText, failed, readAnswer, shownMessage, warningsIn } from '../../src/diagramResult.ts';
import answers from './diagramAnswers.json';

const SYNTAX_ERROR = 'Syntax Error? (Assumed diagram type: sequence)';

test.each(['drawing', 'note'] as const)('a drawing: %s', (name) => {
	expect(readAnswer(answers[name].answer)).toEqual({ svg: answers[name].answer });
});

test.each([
	['faulty', `Line 3: ${SYNTAX_ERROR}`],
	['includedFaulty', `Line 2: common/bad.puml, line 2: ${SYNTAX_ERROR}`],
	['includedMissing', 'Line 2: outer.puml, line 2: cannot include gone.puml'],
	// The engine does not name this file, nor the line that includes it.
	['includedWhole', `An included file, line 3: ${SYNTAX_ERROR}`],
	['localTheme', `own from looks, line 2: ${SYNTAX_ERROR}`],
	['brokenJson', 'Your data does not sound like JSON data'],
	['unsupported', 'Diagram not supported by this release of PlantUML'],
] as const)('the message of an error picture: %s', (name, message) => {
	const { svg, error } = readAnswer(answers[name].answer);
	expect(svg).toBeUndefined();
	expect(shownMessage(error!)).toBe(message);
});

test('the message of the callback for errors', () => {
	expect(shownMessage(failed(answers.tooLarge.answer))).toBe(
		'Diagram too large for browser rendering: 66x37790 (max 32768; override via the maxSvgSize option, or set it to 0 to disable this check)',
	);
});

test('every warning in the box above a drawing', () => {
	expect(warningsIn(answers.oldSyntax.answer)).toEqual([
		"This diagram is using the variable 'foo' declared without '$', which is deprecated and will be removed in the future. You should use '$foo' instead in your diagram.",
		"This syntax is deprecated and the color is ignored: write ':text; <<#FFE08A>>' instead of '#FFE08A:text;'",
		"This syntax is deprecated and the color is ignored: write ':more; <<#FFCCCC>>' instead of '#FFCCCC:more;'",
	]);
	// The view shows such a drawing.
	expect(readAnswer(answers.oldSyntax.answer).error).toBeUndefined();
});

test.each(['drawing', 'deprecatedWord', 'smallMonospace', 'faulty'] as const)('no warning: %s', (name) => {
	expect(warningsIn(answers[name].answer)).toEqual([]);
});

describe('the text for the clipboard', () => {
	const SOURCE = '@startuml\nAlice -> Bob: ok\nthis is no plantuml\n@enduml';

	test('has the line, the message and the source', () => {
		expect(copiedText(readAnswer(answers.faulty.answer).error!, SOURCE)).toBe(
			`PlantUML error in line 3: ${SYNTAX_ERROR}\n\n\`\`\`plantuml\n${SOURCE}\n\`\`\`\n`,
		);
	});

	test('names no line that is not known', () => {
		const { error } = readAnswer(answers.includedWhole.answer);
		expect(copiedText(error!, SOURCE)).toMatch(/^PlantUML error: An included file, line 3: Syntax Error\?/);
	});

	test('has a fence longer than any in the source', () => {
		const copied = copiedText({ text: 'wrong' }, 'note: ````\n```');
		expect(copied).toBe('PlantUML error: wrong\n\n`````plantuml\nnote: ````\n```\n`````\n');
	});

	test('has the message in one line, without a fence', () => {
		const copied = copiedText({ line: 1, text: 'cannot include\r\n```\u2028x' }, 'a');
		expect(copied).toBe("PlantUML error in line 1: cannot include ''' x\n\n```plantuml\na\n```\n");
	});
});
