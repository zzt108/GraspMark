/** The check of a file in the worker of the built bridge, with the real engine. */
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { checkDiagrams, type Limits } from '../../src/bridge/diagrams/checkFile.ts';
import { bundled, VERSION, writeBridge } from './bridgeProgram.ts';
import { ROOT } from './paths.ts';

const block = (...lines: string[]) => ['```plantuml', '@startuml', ...lines, '@enduml', '```', ''].join('\n');
const CORRECT = block('A -> B');
const FAULTY = block('A -> B', 'this is no plantuml');
/** It would take longer than anybody waits. PlantUML stops a simple loop itself. */
const ENDLESS = block('!function $f($n)', '!if $n < 1', '!return 1', '!endif', '!return $f($n - 1) + $f($n - 1)', '!endfunction', '!$x = $f(99)');
const HUGE = block('!$a = "aaaaaaaaaaaaaaaa"', '!while 1 == 1', '!$a = $a + $a', '!endwhile');
const SYNTAX_ERROR = 'Syntax Error? (Assumed diagram type: sequence)';
const LIMITS: Limits = { diagramMs: 30_000, fileMs: 30_000, memoryMb: 1024 };

let folder: string;
/** The bridge beside its engine, as in the package. */
let program: string;
/** The bridge alone. */
let bare: string;
beforeAll(() => {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-check-'));
	program = join(folder, 'bridge', 'bridge.js');
	bare = join(folder, 'bare', 'bridge.js');
	writeBridge(program);
	writeBridge(bare);
	for (const name of ['diagramEngine.js', 'diagramEmoji.js']) copyFileSync(join(ROOT, 'dist', name), join(dirname(program), name));
});
afterAll(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));

const checked = (text: string, limits: Partial<Limits> = {}, bridge = { program, version: VERSION }) =>
	checkDiagrams(join(folder, 'spec.md'), text, bridge, { ...LIMITS, ...limits });

test('the faults have the lines of the file', { timeout: 40_000 }, async () => {
	const text = `# Title\n\n${FAULTY}${CORRECT}\n\`\`\`puml\n@startjson\n{ "name":\n@endjson\n\`\`\`\n`.replaceAll('\n', '\r\n');
	expect(await checked(text)).toEqual({
		faults: [
			{ line: 6, text: SYNTAX_ERROR },
			// PlantUML names no line here.
			{ line: 16, text: 'Your data does not sound like JSON data' },
		],
		notChecked: [],
	});
});

test('a diagram that never ends has a fault, and the ones behind it are not checked', { timeout: 40_000 }, async () => {
	expect(await checked(ENDLESS + CORRECT, { diagramMs: 500 })).toEqual({
		faults: [{ line: 2, text: 'PlantUML did not finish in 10 seconds.' }],
		notChecked: [{ line: 13, reason: 'The check stopped at a diagram before this one.' }],
	});
});

test('the time of a diagram begins with the verdict about the one before it', { timeout: 40_000 }, async () => {
	const start = performance.now();
	const { faults } = await checked(FAULTY + ENDLESS, { diagramMs: 4000 });
	expect(faults.map(({ line }) => line)).toEqual([4, 8]);
	// The first diagram takes longer than this, because the engine starts with it.
	expect(performance.now() - start).toBeGreaterThan(4100);
});

test('a file that takes too long keeps its faults, and the rest is not checked', { timeout: 40_000 }, async () => {
	const reason = 'The check of the file took longer than 4 seconds.';
	expect(await checked(FAULTY + ENDLESS + CORRECT, { fileMs: 4000 })).toEqual({
		faults: [{ line: 4, text: SYNTAX_ERROR }],
		notChecked: [
			{ line: 8, reason },
			{ line: 19, reason },
		],
	});
});

test('a diagram that needs too much memory has a fault', { timeout: 40_000 }, async () => {
	expect(await checked(HUGE + CORRECT, { memoryMb: 150 })).toEqual({
		faults: [{ line: 2, text: 'PlantUML needs too much memory for this diagram.' }],
		notChecked: [{ line: 10, reason: 'The check stopped at a diagram before this one.' }],
	});
});

test.each([
	['the engine is missing', () => ({ program: bare, version: VERSION }), /^The diagram engine could not be loaded\.$/],
	['the bridge was updated meanwhile', () => ({ program, version: '4.7.10' }), /^Graspmark was updated during this session\./],
	['the bridge is gone', () => ({ program: join(folder, 'gone.js'), version: VERSION }), /^The check has made a mistake: .*gone\.js/],
])('no diagram is checked, and none has a fault: %s', { timeout: 40_000 }, async (_what, bridge, reason) => {
	expect(await checked(FAULTY + CORRECT, {}, bridge())).toEqual({
		faults: [],
		notChecked: [
			{ line: 2, reason: expect.stringMatching(reason) },
			{ line: 8, reason: expect.stringMatching(reason) },
		],
	});
});

test('a file without a diagram starts no worker', async () => {
	const started = join(folder, 'started');
	const noBridge = join(folder, 'noBridge.js');
	writeFileSync(noBridge, `require('fs').writeFileSync(${JSON.stringify(started)}, '')`);
	expect(await checked('# Title\n', {}, { program: noBridge, version: VERSION })).toEqual({ faults: [], notChecked: [] });
	expect(existsSync(started)).toBe(false);
});

// The standard output of the bridge belongs to its protocol.
test('nothing that the engine writes gets out', { timeout: 40_000 }, async () => {
	mkdirSync(join(folder, 'main'));
	const main = join(folder, 'main', 'main.cjs');
	// The engine writes about the file that it cannot include, and about the formula.
	const text = block('!include missing.puml') + block(':<math>x^2</math>;');
	const call = [join(folder, 'spec.md'), text, { program, version: VERSION }].map((part) => JSON.stringify(part)).join(', ');
	writeFileSync(main, bundled(`import { checkDiagrams } from './src/bridge/diagrams/checkFile'; void checkDiagrams(${call}).then(({ faults }) => console.log(faults.length));`));
	expect(await promisify(execFile)(process.execPath, [main])).toMatchObject({ stdout: '1\n', stderr: '' });
});
