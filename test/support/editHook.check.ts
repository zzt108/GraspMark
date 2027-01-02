/** The check after an edit of Claude Code, for input and files that `Bridge.EditChecked` does not show. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { checkEdit, editInput, writeBridge, writeEngine } from './bridgeProgram.ts';
import { block } from './diagramTexts.ts';

const WRONG = block('@startuml', 'no plantuml', '@enduml');

let folder: string;
let program: string;
beforeAll(() => {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-hook-'));
	program = join(folder, 'bridge', 'bridge.js');
	writeBridge(program);
	writeEngine(program);
});
afterAll(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));

const write = (name: string, text: string) => {
	const file = join(folder, name);
	writeFileSync(file, text);
	return file;
};

test.each(['NOTES.MD', 'notes.Markdown', 'jegyzet é.md'])('%s is a Markdown file', { timeout: 40_000 }, (name) => {
	const file = write(name, WRONG);
	const { code, stderr } = checkEdit(program, editInput(file));
	expect(code).toBe(2);
	expect(stderr).toContain(file);
});

test.each(['page.mdx', 'spec.md.bak'])('%s is no Markdown file', { timeout: 40_000 }, (name) => {
	expect(checkEdit(program, editInput(write(name, WRONG)))).toEqual({ code: 0, stdout: '', stderr: '' });
});

test('Claude learns of the fault and of the diagram that was not checked', { timeout: 40_000 }, () => {
	const withoutEmoji = join(folder, 'withoutEmoji', 'bridge.js');
	writeBridge(withoutEmoji);
	writeEngine(withoutEmoji);
	rmSync(join(folder, 'withoutEmoji', 'diagramEmoji.js'));
	const file = write('both.md', WRONG + block('@startuml', 'A -> B: <:smile:>', '@enduml'));
	const { code, stderr } = checkEdit(withoutEmoji, editInput(file));
	expect(code).toBe(2);
	expect(stderr.trimEnd().split('\n').slice(1)).toEqual([
		expect.stringMatching(/^Line 3: /),
		'The diagram in line 7 was not checked: The diagram engine could not be loaded.',
	]);
});

test('Claude gets at most 10 faults', { timeout: 40_000 }, () => {
	const { code, stderr } = checkEdit(program, editInput(write('many.md', WRONG.repeat(13))));
	expect(code).toBe(2);
	expect(stderr.trimEnd().split('\n').slice(1)).toEqual([...Array<unknown>(10).fill(expect.stringMatching(/^Line \d+: /)), 'and 3 more']);
});

test('only the user learns that the engine is missing', { timeout: 40_000 }, () => {
	mkdirSync(join(folder, 'bare'));
	const bare = join(folder, 'bare', 'bridge.js');
	writeBridge(bare);
	const file = write('spec.md', WRONG);
	expect(checkEdit(bare, editInput(file))).toEqual({
		code: 1,
		stdout: '',
		stderr: `The check of the PlantUML diagrams in ${file}:\nThe diagram in line 2 was not checked: The diagram engine could not be loaded.\n`,
	});
});

test.each(['', 'secret', 'null', '{ "tool_input": { "content": "secret" } }', '{ "tool_input": { "file_path": 5 } }'])(
	'the input %j gives a reason without the input',
	(input) => {
		const { code, stdout, stderr } = checkEdit(program, input);
		expect({ code, stdout }).toEqual({ code: 1, stdout: '' });
		expect(stderr).toMatch(/^"check-edit" needs the JSON of the hook/);
		expect(stderr).not.toContain('secret');
	},
);
