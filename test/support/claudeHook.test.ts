/** The hook in the settings of Claude Code: the form of the file, and a file that changes meanwhile. `Setup.feature` has the rule. */
import { existsSync, mkdirSync, mkdtempSync, promises, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installHook, isHookThere, withHook } from '../../src/claudeHook.ts';

const BRIDGE = '/home/ada/.graspmark/bridge/bridge.js';

describe('the form of the settings', () => {
	/** The entry as lines, without the indentation of its place. `unit` is one step. */
	const entry = (unit: string) => [
		'{',
		`${unit}"matcher": "Write|Edit",`,
		`${unit}"hooks": [`,
		`${unit}${unit}{`,
		`${unit}${unit}${unit}"type": "command",`,
		`${unit}${unit}${unit}"command": "node",`,
		`${unit}${unit}${unit}"args": [`,
		`${unit}${unit}${unit}${unit}"${BRIDGE}",`,
		`${unit}${unit}${unit}${unit}"check-edit"`,
		`${unit}${unit}${unit}],`,
		`${unit}${unit}${unit}"timeout": 60`,
		`${unit}${unit}}`,
		`${unit}]`,
		'}',
	];
	const indented = (lines: string[], indent: string) => lines.map((line) => indent + line);
	/** The part "hooks" below the first level. */
	const hooks = (unit: string) => [
		`${unit}"hooks": {`,
		`${unit}${unit}"PostToolUse": [`,
		...indented(entry(unit), unit.repeat(3)),
		`${unit}${unit}]`,
		`${unit}}`,
	];
	const text = (...lines: string[]) => lines.join('\n');

	it.each<[string, string, string]>([
		['an empty object', '{}', text('{', ...hooks('  '), '}')],
		['an empty object with an empty line', '{\n}\n', text('{', ...hooks('  '), '}', '')],
		['tabs', '{\n\t"a": [1,2]\n}\n', text('{', '\t"a": [1,2],', ...hooks('\t'), '}', '')],
		['one line', '{"a":[1,  2]}', text('{"a":[1,  2],', ...hooks('  '), '}')],
		[
			'another event',
			'{\n  "hooks": {\n    "Stop": []\n  },\n  "b": 1\n}',
			text('{', '  "hooks": {', '    "Stop": [],', '    "PostToolUse": [', ...indented(entry('  '), '      '), '    ]', '  },', '  "b": 1', '}'),
		],
		[
			'an empty list',
			'{\n  "hooks": { "PostToolUse": [] }\n}',
			text('{', '  "hooks": { "PostToolUse": [', ...indented(entry('  '), '    '), '  ] }', '}'),
		],
		[
			'another entry on lines of its own',
			'{\n    "hooks": {\n        "PostToolUse": [\n            { "hooks": [] }\n        ]\n    }\n}',
			text('{', '    "hooks": {', '        "PostToolUse": [', '            { "hooks": [] },', ...indented(entry('    '), ' '.repeat(12)), '        ]', '    }', '}'),
		],
	])('%s', (_what, before, after) => {
		expect(withHook(before, BRIDGE)).toBe(after);
		// Line ends of Windows and a byte order mark stay, and the second time changes nothing.
		const forWindows = (one: string) => `\uFEFF${one.replaceAll('\n', '\r\n')}`;
		if (before.includes('\n')) expect(withHook(forWindows(before), BRIDGE)).toBe(forWindows(after));
		expect(withHook(after, BRIDGE)).toBe(after);
	});

	it.each([
		['with another matcher and time', JSON.stringify({ matcher: 'Write', hooks: [{ type: 'command', command: 'node', args: [BRIDGE, 'check-edit'], timeout: 5 }] })],
		['as one line for a shell', JSON.stringify({ hooks: [{ type: 'command', command: `node "${BRIDGE}" check-edit` }] })],
	])('knows its entry also when the user has changed it: %s', (_what, changed) => {
		const settings = `{ "hooks": { "PostToolUse": [${changed}] } }`;
		expect(withHook(settings, BRIDGE)).toBe(settings);
	});

	it('takes an entry with another path or another command for a different one', () => {
		for (const args of [['/home/bob/.graspmark/bridge/bridge.js', 'check-edit'], [BRIDGE, 'wait']]) {
			const settings = JSON.stringify({ hooks: { PostToolUse: [{ hooks: [{ type: 'command', command: 'node', args }] }] } });
			expect(JSON.parse(withHook(settings, BRIDGE)).hooks.PostToolUse).toHaveLength(2);
		}
	});

	it.each(['', ' \r\n', '\uFEFF'])('fills an empty file: %j', (settings) => {
		const changed = withHook(settings, BRIDGE);
		expect(JSON.parse(changed.replace(/^\uFEFF/, '')).hooks.PostToolUse).toHaveLength(1);
		expect(changed.startsWith('\uFEFF')).toBe(settings.startsWith('\uFEFF'));
	});

	it.each([
		['"hooks" is a list', '{ "hooks": [] }'],
		['"hooks" is null', '{ "hooks": null }'],
		['the event is no list', '{ "hooks": { "PostToolUse": {} } }'],
		['the event is null', '{ "hooks": { "PostToolUse": null } }'],
		['an entry has no hooks', '{ "hooks": { "PostToolUse": [{ "matcher": "Edit" }] } }'],
		['"hooks" is there twice', '{ "hooks": {}, "hooks": {} }'],
		['the file is a list', '[]'],
		['the file has a comment', '{ /* mine */ }'],
	])('refuses settings that it does not know: %s', (_what, settings) => {
		expect(() => withHook(settings, BRIDGE)).toThrow(/^(Its part "hooks" has a form that Graspmark does not know|The file (is no valid JSON|holds no JSON object))\.$/);
	});
});

describe('the file', () => {
	let folder: string;
	let file: string;
	beforeEach(() => {
		folder = mkdtempSync(join(tmpdir(), 'graspmark-hook-'));
		file = join(folder, 'settings.json');
	});
	afterEach(() => {
		vi.restoreAllMocks();
		rmSync(folder, { recursive: true, force: true });
	});

	/** Another program writes `text` after Graspmark has read the file, `times` times. */
	function changeMeanwhile(times: number, text: (count: number) => string): void {
		const write = promises.writeFile;
		let count = 0;
		vi.spyOn(promises, 'writeFile').mockImplementation(async (...given) => {
			await write(...given);
			if (count < times) writeFileSync(file, text(++count));
		});
	}

	it('keeps what another program has written meanwhile, and has the hook', async () => {
		writeFileSync(file, '{}');
		changeMeanwhile(2, (count) => `{ "count": ${count} }`);
		await installHook(file, BRIDGE);
		expect(readFileSync(file, 'utf8')).toBe(withHook('{ "count": 2 }', BRIDGE));
		expect(readdirSync(folder)).toEqual(['settings.json']);
	});

	it('keeps a file that appears meanwhile', async () => {
		changeMeanwhile(1, () => '{ "count": 1 }');
		await installHook(file, BRIDGE);
		expect(readFileSync(file, 'utf8')).toBe(withHook('{ "count": 1 }', BRIDGE));
	});

	it('fails after 3 tries, and leaves the file of the other program', async () => {
		writeFileSync(file, '{}');
		changeMeanwhile(99, (count) => `{ "count": ${count} }`);
		await expect(installHook(file, BRIDGE)).rejects.toThrow('Another program kept changing the file.');
		expect(readFileSync(file, 'utf8')).toBe('{ "count": 3 }');
		expect(readdirSync(folder)).toEqual(['settings.json']);
	});

	it('refuses bytes that are no UTF-8, because they would not come back the same', async () => {
		const bytes = Buffer.from('{ "name": "\xe1" }', 'latin1');
		writeFileSync(file, bytes);
		await expect(isHookThere(file, BRIDGE)).rejects.toThrow('The file is no UTF-8 text.');
		await expect(installHook(file, BRIDGE)).rejects.toThrow('The file is no UTF-8 text.');
		expect(readFileSync(file).equals(bytes)).toBe(true);
	});

	it('writes the new file for the same readers as the old one', async () => {
		writeFileSync(file, '{}', { mode: 0o600 });
		const { mode } = statSync(file);
		const write = vi.spyOn(promises, 'writeFile');
		await installHook(file, BRIDGE);
		expect(write.mock.calls.map(([, , options]) => options)).toEqual([{ flag: 'wx', mode }]);
	});

	it('follows a link to a file that is not there yet', async () => {
		mkdirSync(join(folder, 'dotfiles'));
		const real = join(folder, 'dotfiles', 'claude.json');
		symlinkSync(real, file, 'file');
		expect(await isHookThere(file, BRIDGE)).toBe(false);
		await installHook(file, BRIDGE);
		expect(existsSync(real)).toBe(true);
		expect(await isHookThere(file, BRIDGE)).toBe(true);
	});
});
