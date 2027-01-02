import { expect, test } from 'vitest';
import { findDiagrams } from '../../src/bridge/diagrams/findDiagrams.ts';

const found = (text: string) => findDiagrams(text, ['plantuml', 'puml']);
const BLOCK = '```plantuml\nA -> B\nB -> A\n```';
const SOURCE = 'A -> B\nB -> A';

test.each([
	['\n'],
	['\r\n'],
	['\r'],
])('the lines of two diagrams, with the line ends of %j', (lineEnd) => {
	const text = `# Title\n\n${BLOCK}\n\ntext\n\n${BLOCK}\n`.replaceAll('\n', lineEnd);
	expect(found(text)).toEqual([
		{ language: 'plantuml', source: SOURCE, line: 4 },
		{ language: 'plantuml', source: SOURCE, line: 11 },
	]);
});

test.each([
	['capital letters and more words', '```PlantUML my title\nA\n```', 'A'],
	['the short name and a fence of waves', '~~~~puml\n```\n~~~~', '```'],
	['an empty block', '```puml\n```', ''],
	['a byte order mark', '\uFEFF```puml\nA\n```', 'A'],
])('a diagram: %s', (_what, text, source) => {
	expect(found(text)).toMatchObject([{ source, line: 2 }]);
});

test.each([
	['inside a longer fence', `\`\`\`\`markdown\n${BLOCK}\n\`\`\`\``],
	['in a list', `- a\n\n  ${BLOCK.replaceAll('\n', '\n  ')}`],
	['in a quote', `> ${BLOCK.replaceAll('\n', '\n> ')}`],
	['in a comment', `<!--\n${BLOCK}\n-->`],
	['behind a tag of HTML', `<details>\n${BLOCK}\n</details>`],
	['without an end', '```plantuml\nA -> B\n'],
	['in another language', '```mermaid\nA -> B\n```'],
	['without a language', '```\nplantuml\n```'],
])('no diagram: %s', (_what, text) => {
	expect(found(text)).toEqual([]);
});
