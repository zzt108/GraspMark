/** The checker of the bridge, with the real engine and the stand-in for the browser. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { includesOf } from '../../src/bridge/diagrams/checkFile.ts';
import { plantUml } from '../../src/bridge/diagrams/plantUml.ts';
import { ownDiagrams } from './ownDiagrams.ts';
import { ROOT } from './paths.ts';

const engines = join(ROOT, 'dist');
const SYNTAX_ERROR = 'Syntax Error? (Assumed diagram type: sequence)';
const CORRECT = { faults: [] };

let folder: string;
beforeAll(() => {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-plantuml-'));
	// The engine writes there what it does.
	for (const name of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, name).mockImplementation(() => undefined);
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const write = (path: string, text: string) => {
	mkdirSync(join(folder, path, '..'), { recursive: true });
	writeFileSync(join(folder, path), text);
};
const checked = async (source: string, file = 'spec.md') =>
	plantUml.check(source, { engines, readInclude: await includesOf(join(folder, file)) });

// The formatted view draws them all without a warning, see `ownDiagrams.check.ts`.
test('every diagram of this repository is correct', { timeout: 60_000 }, async () => {
	const diagrams = ownDiagrams();
	expect(diagrams.length, 'diagrams found').toBeGreaterThan(20);
	const wrong: Record<string, unknown> = {};
	for (const { path, line, source } of diagrams) {
		const verdict = await plantUml.check(source, { engines, readInclude: await includesOf(join(ROOT, path)) });
		if (verdict.faults?.length !== 0) wrong[`${path}:${line}`] = verdict;
	}
	expect(wrong).toEqual({});
});

// Each kind can ask something else of the browser.
test.each([
	['a sprite', '@startuml\nsprite $s [4x4/16] {\n0123\n4567\n89AB\nCDEF\n}\nrectangle "<$s> x" as r\n@enduml'],
	['a formula', '@startuml\n:<math>x^2</math>;\n@enduml'],
	['an emoji', '@startuml\nA -> B: <:smile:>\n@enduml'],
	['an icon', '@startuml\nA -> B: <&check>\n@enduml'],
	['a link', '@startuml\nclass A [[https://example.com{title}]]\n@enduml'],
	['a theme', '@startuml\n!theme cerulean\nclass A\n@enduml'],
	['a gradient', '@startuml\nrectangle a #red/blue\n@enduml'],
	['JSON', '@startjson\n{ "a": [1, true] }\n@endjson'],
	['YAML', '@startyaml\na: 1\nb: 2\n@endyaml'],
	['a mind map', '@startmindmap\n* a\n** b\n@endmindmap'],
	['WBS', '@startwbs\n* a\n** b\n@endwbs'],
	['Gantt', '@startgantt\n[A] lasts 3 days\n@endgantt'],
	['timing', '@startuml\nrobust "A" as A\n@0\nA is Idle\n@100\nA is Busy\n@enduml'],
	['a screen sketch', '@startsalt\n{ [OK] | "x" }\n@endsalt'],
	['states', '@startuml\n[*] --> A\nA --> [*]\n@enduml'],
	['the word "deprecated"', '@startuml\nA -> B: this syntax is deprecated\n@enduml'],
	// The formatted view repairs it.
	['half of a character', '@startuml\nA -> B: a\uD83Db\n@enduml'],
])('a correct diagram: %s', async (_kind, source) => {
	expect(await checked(source)).toEqual(CORRECT);
});

test.each([
	['no PlantUML', '@startuml\nA -> B\nthis is no plantuml\n@enduml', 3, SYNTAX_ERROR],
	['broken JSON', '@startjson\n{ "name":\n@endjson', undefined, 'Your data does not sound like JSON data'],
	['a missing file', '@startuml\n!include missing.puml\nA -> B\n@enduml', 2, 'cannot include missing.puml'],
	// PlantUML draws it, but the formatted view cannot show the drawing.
	['a control character', '@startuml\nA -> B: a\u0008b\n@enduml', undefined, 'The drawing cannot be shown.'],
])('a fault: %s', async (_what, source, line, text) => {
	expect(await checked(source)).toEqual({ faults: [{ line, text }] });
});

// Another program may draw them.
test.each([
	['a library', '@startuml\n!include <C4/C4_Container>\nA -> B\n@enduml', /^cannot include <C4/],
	['a library in an included file', '@startuml\n!include uses-c4.puml\nA -> B\n@enduml', /^uses-c4\.puml, line 1: cannot include <C4/],
	['a web address', '@startuml\n!include https://example.com/a.puml\nA -> B\n@enduml', /^cannot include https:/],
	['a theme from a web address', '@startuml\n!theme amiga from https://example.com\nA -> B\n@enduml', /^Cannot load theme amiga in https:/],
	['a theme of a library', '@startuml\n!theme C4_blue from <C4/themes>\nA -> B\n@enduml', /^Cannot load theme C4_blue in <C4/],
	['a sprite from a web address', '@startuml\nsprite $x https://example.com/a.svg\nA -> B\n@enduml', /^Cannot read: https:/],
	['an archive', '@startuml\n!import shapes.zip\nA -> B\n@enduml', /^Cannot import/],
	['ditaa', '@startditaa\n+--+\n@endditaa', /^Unsupported diagram type/],
	['dot', '@startdot\ndigraph a {}\n@enddot', /^Diagram not supported by this release/],
	['a very high drawing', `@startmindmap\n* a\n${'** b\n'.repeat(700)}@endmindmap`, /^Diagram too large for browser rendering/],
])('only this engine cannot draw it: %s', async (_what, source, text) => {
	write('uses-c4.puml', '!include <C4/C4_Container>');
	expect(await checked(source)).toMatchObject({ faults: [{ text: expect.stringMatching(text), onlyHere: true }] });
});

test.each([
	['a wrong name of a theme', '@startuml\n!theme ceruleann\nA -> B\n@enduml'],
	['a theme in a missing folder', '@startuml\n!theme x from ./themes\nA -> B\n@enduml'],
	['a wrong name of a kind', '@startfoo\nA\n@endfoo'],
	['a label with such a message', '@startuml\nA -> B: cannot include <C4/x>\nthis is no plantuml\n@enduml'],
])('no program can draw it: %s', async (_what, source) => {
	const { faults } = await checked(source);
	expect(faults).toHaveLength(1);
	expect(faults![0]).not.toHaveProperty('onlyHere');
});

test.each([
	['an old colour', '@startuml\nnote: see #FFE08A:text;\nstart\n  #FFE08A:text;\nstop\n@enduml', 4, /^This syntax is deprecated and the color is ignored: write ':text; <<#FFE08A>>'/],
	['handwritten', '@startuml\nskinparam handwritten true\nA -> B\n@enduml', 2, /^'skinparam handwritten' is deprecated/],
	// The box is drawn by hand here, and stands below the title.
	['an old colour in a handwritten diagram', '@startuml\n!option handwritten true\ntitle x\nstart\n#FFE08A:text;\nstop\n@enduml', 5, /^This syntax is deprecated/],
	['a variable without $', '@startuml\n!foo = "a"\nA -> B\n@enduml', 2, /variable 'foo' declared without '\$'.* You should use '\$foo' instead/],
	['a colour for several lines', '@startuml\nstart\n#FFE08A:text\nmore;\nstop\n@enduml', undefined, /^This syntax is deprecated, you must add <<#FFE08A>>/],
])('old syntax: %s', async (_what, source, line, text) => {
	expect(await checked(source)).toEqual({ faults: [{ line, text: expect.stringMatching(text) }] });
});

test('two warnings are two faults', async () => {
	const { faults } = await checked('@startuml\nstart\ngroup x\n:a;\nend group\nstop\n@enduml');
	expect(faults).toEqual([
		{ text: expect.stringMatching(/^Missing '\{'/) },
		{ line: 5, text: expect.stringMatching(/^'end group' is deprecated/) },
	]);
});

describe('an included file', () => {
	const INCLUDING = '@startuml\n!include ../style.puml\nA -> B\n@enduml';
	const REFUSED = { faults: [{ line: 2, text: 'cannot include ../style.puml' }] };

	test('may be anywhere in the working tree of the Markdown file', async () => {
		write('tree/.git', 'gitdir: elsewhere');
		write('tree/style.puml', 'skinparam shadowing false');
		write('tree/docs/spec.md', '');
		expect(await checked(INCLUDING, 'tree/docs/spec.md')).toEqual(CORRECT);
	});

	test('may not be outside of it', async () => {
		write('outer/.git', 'gitdir: elsewhere');
		write('outer/style.puml', 'skinparam shadowing false');
		write('outer/tree/.git', 'gitdir: elsewhere');
		expect(await checked(INCLUDING, 'outer/tree/spec.md')).toEqual(REFUSED);
	});
});

describe('an error of JavaScript in the engine', () => {
	const SOURCE = '@startuml\nA -> B\n@enduml';
	let createElementNS: typeof document.createElementNS;
	beforeEach(async () => {
		// It puts the stand-in there.
		await checked(SOURCE);
		({ createElementNS } = document);
	});
	afterEach(() => {
		document.createElementNS = createElementNS;
	});

	test('is no fault of the diagram when the stand-in lacks a function', async () => {
		document.createElementNS = undefined!;
		expect(await checked(SOURCE)).toEqual({ notChecked: expect.stringContaining('createElementNS is not a function') });
	});

	test('is no fault of the diagram when the stand-in lacks a global name', async () => {
		document.createElementNS = () => {
			throw new ReferenceError('XMLSerializer is not defined');
		};
		expect(await checked(SOURCE)).toEqual({ notChecked: expect.stringContaining('XMLSerializer is not defined') });
	});

	// For example a loop that doubles a text. The real one takes too long for a test.
	test('is a fault when the diagram is too big for it', async () => {
		document.createElementNS = () => {
			throw new RangeError('Invalid string length');
		};
		expect(await checked(SOURCE)).toEqual({ faults: [{ text: '(JavaScript) RangeError: Invalid string length' }] });
	});
});
