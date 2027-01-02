/** The check of a file in the worker of the built bridge, with the real engine. */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { checkDiagrams, LIMITS as USUAL_LIMITS, type Limits } from '../../src/bridge/diagrams/checkFile.ts';
import { withHook } from '../../src/claudeHook.ts';
import { TOO_LONG } from '../../src/diagramResult.ts';
import { bundled, VERSION, writeBridge, writeEngine } from './bridgeProgram.ts';
import { block as fenced, ENDLESS as ENDLESS_LINES } from './diagramTexts.ts';

const block = (...lines: string[]) => fenced('@startuml', ...lines, '@enduml');
const CORRECT = block('A -> B');
const FAULTY = block('A -> B', 'this is no plantuml');
const ENDLESS = fenced(...ENDLESS_LINES);
const HUGE = block('!$a = "aaaaaaaaaaaaaaaa"', '!while 1 == 1', '!$a = $a + $a', '!endwhile');
const SYNTAX_ERROR = 'Syntax Error? (Assumed diagram type: sequence)';
const LIMITS: Limits = { diagramMs: 30_000, fileMs: 30_000, memoryMb: 1024 };

let folder: string;
/** The bridge beside its engine, as in the package. */
let program: string;
beforeAll(() => {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-check-'));
	program = join(folder, 'bridge', 'bridge.js');
	writeBridge(program);
	writeEngine(program);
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

// Without this, the diagram would get the fault that it took too long.
test('a bridge that ends at once checks nothing', async () => {
	const empty = join(folder, 'empty.js');
	writeFileSync(empty, '');
	expect(await checked(CORRECT, {}, { program: empty, version: VERSION })).toEqual({
		faults: [],
		notChecked: [{ line: 2, reason: 'The check ended without a result.' }],
	});
});

test('a diagram with an emoji is not checked when the file with the emoji is missing', { timeout: 40_000 }, async () => {
	const withoutEmoji = join(folder, 'withoutEmoji', 'bridge.js');
	writeBridge(withoutEmoji);
	writeEngine(withoutEmoji);
	rmSync(join(folder, 'withoutEmoji', 'diagramEmoji.js'));
	expect(await checked(block('A -> B: <:smile:>'), {}, { program: withoutEmoji, version: VERSION })).toEqual({
		faults: [],
		notChecked: [{ line: 2, reason: 'The diagram engine could not be loaded.' }],
	});
});

// The other tests use limits of their own.
test('the usual limits fit the message and the time that Claude Code gives the hook', () => {
	expect(TOO_LONG.text).toBe(`PlantUML did not finish in ${USUAL_LIMITS.diagramMs / 1000} seconds.`);
	expect(USUAL_LIMITS.diagramMs).toBeLessThan(USUAL_LIMITS.fileMs);
	const [{ hooks }] = JSON.parse(withHook('{}', 'bridge.js')).hooks.PostToolUse;
	// The program needs some seconds for its start and for an engine that works until the limit.
	expect(USUAL_LIMITS.fileMs / 1000).toBeLessThanOrEqual(hooks[0].timeout - 10);
	expect(USUAL_LIMITS.memoryMb).toBeLessThanOrEqual(1024);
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
