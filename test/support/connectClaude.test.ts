/** The command "Connect Claude Code" and the copy that it names. No rule of a feature file is about them. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepBridgeCopy } from '../../src/bridgeCopy.ts';
import { connectClaude, connectLine, hasEntry } from '../../src/connectClaude.ts';
import { BridgeClient } from './bridgeClient.ts';
import { BridgeOnDisk } from './bridgeOnDisk.ts';
import { bridgeText, runIn, VERSION } from './bridgeProgram.ts';
import { runsOfClaude, writeFalseClaude } from './falseClaude.ts';
import { standInWindow } from './runWindow.ts';

let disk: BridgeOnDisk;
beforeEach(() => {
	disk = new BridgeOnDisk({ home: 'Ada Lovelace' });
});
afterEach(() => {
	vi.useRealTimers();
	disk.close();
});

/** The entry as `claude mcp add` writes it. */
const settingsWith = (path: string, name = 'graspmark') =>
	JSON.stringify({ projects: {}, mcpServers: { [name]: { type: 'stdio', command: 'node', args: [path], env: {} } } });

function writePackage(): string {
	const folder = join(disk.home, 'package');
	mkdirSync(folder);
	writeFileSync(join(folder, 'bridge.js'), bridgeText());
	writeFileSync(join(folder, 'bridge.LICENSE.txt'), 'the licences\n');
	return folder;
}

describe('the copy', () => {
	it('runs also when the home folder says that all scripts in it are modules', async () => {
		writeFileSync(join(disk.home, 'package.json'), '{ "type": "module" }');
		const copy = await keepBridgeCopy(writePackage(), disk.bridgeFolder);
		expect(readFileSync(join(dirname(copy), 'bridge.LICENSE.txt'), 'utf8')).toBe('the licences\n');
		const claude = await new BridgeClient().startCopy(copy, disk);
		expect(claude.version).toBe(VERSION);
		await claude.close();
	});
});

describe('the line', () => {
	it.each(['Git Bash', 'PowerShell', 'cmd'])('gives Claude Code the whole path in %s, also with spaces in it', async (shell) => {
		const programs = join(disk.home, 'false programs');
		writeFalseClaude(programs);
		const bridge = join(disk.bridgeFolder, 'bridge', 'bridge.js');
		const { code, out } = await runIn(shell, connectLine(bridge)!, disk.home, programs);
		expect({ code, out }).toEqual({ code: 0, out: 'The stand-in for Claude Code has added graspmark.\n' });
		expect(runsOfClaude(programs)).toEqual([['mcp', 'add', '--scope', 'user', 'graspmark', '--', 'node', bridge.replaceAll('\\', '/')]]);
		expect(hasEntry(readFileSync(join(disk.home, '.claude.json'), 'utf8'), bridge)).toBe(true);
	});
});

describe('the entry in Claude Code', () => {
	const BRIDGE = 'C:\\Users\\Ada\\.graspmark\\bridge\\bridge.js';

	it.each<[string, string, boolean]>([
		['with the same path', settingsWith('c:/users/Ada/.graspmark/bridge/bridge.js'), true],
		['with another path', settingsWith('C:/Users/Bob/.graspmark/bridge/bridge.js'), false],
		['with another name', settingsWith(BRIDGE, 'other'), false],
		['of a server without arguments', '{ "mcpServers": { "graspmark": { "type": "http", "url": "http://a" } } }', false],
		['that is missing', '{}', false],
		['in a text that is not whole', '{ "mcpServers": {', false],
	])('%s', (_what, settings, isThere) => {
		expect(hasEntry(settings, BRIDGE)).toBe(isThere);
	});
});

describe('the command', () => {
	/** `answer`: what the user says to the line. */
	async function connect({ answer = true, copy = async () => join(disk.home, 'bridge', 'bridge.js') } = {}) {
		const { window, messages, terminals } = standInWindow();
		const shown: string[] = [];
		const told: string[] = [];
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		await connectClaude(
			{
				...window,
				async agreesTo(line) {
					expect(terminals).toEqual([]);
					shown.push(line);
					return answer;
				},
				tell: (message) => void told.push(message),
			},
			copy,
			{ environment: {}, home: disk.home },
		);
		vi.runAllTimers();
		return { shown, told, messages, terminals };
	}

	it('runs the shown line in a terminal, outside of the project', async () => {
		const { shown, told, messages, terminals } = await connect();
		const path = join(disk.home, 'bridge', 'bridge.js').replaceAll('\\', '/');
		expect(shown).toEqual([`claude mcp add --scope user graspmark -- node "${path}"`]);
		expect(terminals.map(({ start }) => start)).toEqual([
			{ name: 'Graspmark: Claude Code', folder: join(disk.home, 'bridge'), isTransient: true },
		]);
		expect(terminals[0]!.asked[0]).toBe('focus');
		expect(terminals[0]!.lines()).toEqual(shown);
		expect([...told, ...messages]).toEqual([]);
	});

	it('runs nothing when the user does not agree', async () => {
		const { shown, told, messages, terminals } = await connect({ answer: false });
		expect(shown).toHaveLength(1);
		expect([...terminals, ...told, ...messages]).toEqual([]);
	});

	it('asks and runs nothing when Claude Code has the entry', async () => {
		writeFileSync(join(disk.home, '.claude.json'), settingsWith(join(disk.home, 'bridge', 'bridge.js')));
		const { shown, told, messages, terminals } = await connect();
		expect(told).toEqual([expect.stringMatching(/^Claude Code is already connected to Graspmark\./)]);
		expect([...shown, ...messages, ...terminals]).toEqual([]);
	});

	it('gives the full error, and asks nothing, when there is no copy', async () => {
		const missing = join(disk.home, 'nowhere');
		const { shown, messages, terminals } = await connect({ copy: () => keepBridgeCopy(missing, disk.bridgeFolder) });
		expect(messages).toEqual([expect.stringMatching(/^Graspmark could not put the bridge into your home folder\. ENOENT: .*nowhere/)]);
		expect([...shown, ...terminals]).toEqual([]);
	});

	it('asks nothing when a shell would change the path', async () => {
		const { shown, messages, terminals } = await connect({ copy: async () => 'C:\\Users\\$hop\\bridge.js' });
		expect(messages).toEqual([expect.stringContaining('a terminal would change this path: C:\\Users\\$hop\\bridge.js')]);
		expect([...shown, ...terminals]).toEqual([]);
	});
});
