/** The command "Set up Claude Code", and the copy of the bridge that it names. `Setup.feature` has the rule for the skill. */
import { existsSync, mkdirSync, promises, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepBridgeCopy } from '../../src/bridgeCopy.ts';
import { withHook } from '../../src/claudeHook.ts';
import { connectLine, hasEntry } from '../../src/setUpClaude.ts';
import { InstalledSkill } from '../../src/skillCopy.ts';
import { BridgeClient } from './bridgeClient.ts';
import { BridgeOnDisk } from './bridgeOnDisk.ts';
import { ENGINE_FILES, runIn, VERSION, writePackage } from './bridgeProgram.ts';
import { runsOfClaude, writeFalseClaude } from './falseClaude.ts';
import { ROOT } from './paths.ts';
import { namedSkill, SkillOnDisk } from './skillOnDisk.ts';

let disk: BridgeOnDisk;
beforeEach(() => {
	disk = new BridgeOnDisk({ home: 'Ada Lovelace' });
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	disk.close();
});

/** The entry as `claude mcp add` writes it. */
const settingsWith = (path: string, name = 'graspmark') =>
	JSON.stringify({ projects: {}, mcpServers: { [name]: { type: 'stdio', command: 'node', args: [path], env: {} } } });

function packageFolder(): string {
	const folder = join(disk.home, 'package');
	writePackage(folder);
	return folder;
}

describe('the copy', () => {
	it('runs also when the home folder says that all scripts in it are modules', async () => {
		writeFileSync(join(disk.home, 'package.json'), '{ "type": "module" }');
		const copy = await keepBridgeCopy(packageFolder(), disk.bridgeFolder);
		expect(readFileSync(join(dirname(copy), 'bridge.LICENSE.txt'), 'utf8')).toBe('the licences\n');
		const claude = await new BridgeClient().startCopy(copy, disk);
		expect(claude.version).toBe(VERSION);
		await claude.close();
	});

	it('gets a damaged file again beside the bridge of this version, and no other one is written', async () => {
		const folder = packageFolder();
		const beside = dirname(await keepBridgeCopy(folder, disk.bridgeFolder));
		const rename = vi.spyOn(promises, 'rename');
		for (const damaged of ENGINE_FILES) {
			// Of the same size, so that only the content tells.
			writeFileSync(join(beside, damaged), readFileSync(join(folder, damaged), 'utf8').replace(/./, '#'));
			rename.mockClear();
			await keepBridgeCopy(folder, disk.bridgeFolder);
			expect(rename.mock.calls.map(([, path]) => path)).toEqual([join(beside, damaged)]);
			expect(readFileSync(join(beside, damaged), 'utf8')).toBe(readFileSync(join(folder, damaged), 'utf8'));
		}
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
	let skill: SkillOnDisk;
	const bridgeLine = () => `claude mcp add --scope user graspmark -- node "${skill.bridge.replaceAll('\\', '/')}"`;

	beforeEach(() => {
		skill = new SkillOnDisk(disk);
		// The tests below that need settings without the hook delete it.
		skill.setSettings(withHook('{}', skill.bridge));
	});

	/** `answer`: the button that the user presses. */
	async function setUp({ answer, copyBridge }: { answer?: string; copyBridge?: () => Promise<string> } = {}) {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		skill.answer = answer;
		await skill.runCommand('0.5.10', copyBridge);
		vi.runAllTimers();
		const { messages, terminals } = skill.noted;
		return { questions: skill.questions, told: skill.told, messages, terminals };
	}

	it('names two parts when the hook is there, then installs the skill and runs the line in a terminal, outside of the project', async () => {
		const { questions, told, messages, terminals } = await setUp({ answer: 'Set up' });
		expect(questions).toEqual([{ text: 'Set up Claude Code to work with Graspmark?', detail: expect.any(String), buttons: ['Set up'] }]);
		const { detail } = questions[0]!;
		expect(detail).toMatch(/^"Set up" does this for you, for all your projects:\n\n1\. It connects Claude Code to Graspmark/);
		expect(detail).toContain(`\n\n${bridgeLine()}\n\n2. It installs a skill (instructions for Claude) into this folder:\n\n${skill.folder}\n\n`);
		expect(skill.files()).toEqual(namedSkill('the skill of 0.5.10'));
		expect(terminals.map(({ start }) => start)).toEqual([
			{ name: 'Graspmark: Claude Code', folder: join(disk.home, 'bridge'), isTransient: true },
		]);
		expect(terminals[0]!.asked[0]).toBe('focus');
		expect(terminals[0]!.lines()).toEqual([bridgeLine()]);
		expect(told).toEqual(['The skill of Graspmark is installed. Start a new Claude Code session.']);
		expect(messages).toEqual([]);
	});

	it('changes nothing when the user does not agree', async () => {
		const { questions, told, messages, terminals } = await setUp();
		expect(questions).toHaveLength(1);
		expect(skill.files()).toEqual({});
		expect([...terminals, ...told, ...messages]).toEqual([]);
	});

	it('names only the skill when Claude Code has the bridge', async () => {
		skill.connect();
		const { questions, terminals } = await setUp({ answer: 'Set up' });
		expect(questions[0]!.detail).toMatch(/^"Set up" does this for you, for all your projects:\n\nIt installs a skill/);
		expect(questions[0]!.detail).not.toContain('claude mcp add');
		expect(skill.files()).toEqual(namedSkill('the skill of 0.5.10'));
		expect(terminals).toEqual([]);
	});

	it('names only the bridge when the skill is up to date', async () => {
		await skill.graspmark('0.5.10').install();
		const { questions, told, terminals } = await setUp({ answer: 'Set up' });
		expect(questions[0]!.detail).toMatch(/^"Set up" does this for you, for all your projects:\n\n1\. It connects Claude Code/);
		expect(questions[0]!.detail).not.toContain('skill');
		expect(questions[0]!.detail).toContain('\n\n2. The Work Dashboard');
		expect(terminals[0]!.lines()).toEqual([bridgeLine()]);
		expect(told).toEqual([]);
	});

	it.each(['0.5.10', '0.5.11'])('asks and changes nothing when all three parts are there, the skill from Graspmark %s', async (version) => {
		skill.connect();
		await skill.graspmark(version).install();
		const { questions, told, messages, terminals } = await setUp();
		expect(told).toEqual([expect.stringMatching(/^Claude Code is set up already: it is connected to Graspmark, and it has the skill\./)]);
		expect(told[0]!.includes('The skill comes from a newer Graspmark')).toBe(version === '0.5.11');
		expect(skill.files()).toEqual(namedSkill(`the skill of ${version}`));
		expect([...questions, ...messages, ...terminals]).toEqual([]);
	});

	it('asks with one button when only a changed skill is left', async () => {
		skill.connect();
		skill.copy(namedSkill('the skill of 0.5.9, changed by the user'));
		const { questions, terminals } = await setUp({ answer: 'Replace the skill' });
		expect(questions[0]!.buttons).toEqual(['Replace the skill']);
		expect(questions[0]!.detail).toContain('your changes are lost');
		expect(skill.files()).toEqual(namedSkill('the skill of 0.5.10'));
		expect(terminals).toEqual([]);
	});

	it('connects also when the skill cannot be installed, and gives the full error', async () => {
		writeFileSync(join(skill.claude, 'skills'), 'a file in the place of the folder');
		const { told, messages, terminals } = await setUp({ answer: 'Set up' });
		expect(messages).toEqual([expect.stringMatching(/^Graspmark could not install the skill\. \w+: .*skills/)]);
		expect(terminals[0]!.lines()).toEqual([bridgeLine()]);
		expect(told).toEqual([]);
	});

	it('gives the full error, and asks nothing, when there is no copy of the bridge', async () => {
		const missing = join(disk.home, 'nowhere');
		const { questions, messages, terminals } = await setUp({ copyBridge: () => keepBridgeCopy(missing, disk.bridgeFolder) });
		expect(messages).toEqual([expect.stringMatching(/^Graspmark could not put the bridge into your home folder\. ENOENT: .*nowhere/)]);
		expect([...questions, ...terminals]).toEqual([]);
	});

	it('installs only the skill when a shell would change the path of the bridge', async () => {
		skill.setSettings(withHook('{}', 'C:\\Users\\$hop\\bridge.js'));
		const { questions, messages, terminals } = await setUp({ answer: 'Set up', copyBridge: async () => 'C:\\Users\\$hop\\bridge.js' });
		expect(messages).toEqual([expect.stringContaining('a terminal would change this path: C:\\Users\\$hop\\bridge.js')]);
		expect(questions[0]!.detail).toMatch(/^"Set up" does this for you, for all your projects:\n\nIt installs a skill/);
		expect(terminals).toEqual([]);
	});

	it('names all three parts with the file of the settings, and does all three', async () => {
		rmSync(skill.settings);
		const { questions, told, messages, terminals } = await setUp({ answer: 'Set up' });
		const [connects, installs, work, checks] = questions[0]!.detail!.split(/\n\n(?=[23]\. |Also: )/);
		expect(connects).toMatch(/\n\n1\. It connects Claude Code/);
		expect(installs).toMatch(/^2\. It installs a skill/);
		expect(work).toMatch(/^3\. The Work Dashboard/);
		expect(checks).toContain(`Also: it adds a check of diagrams to ${skill.settings} (Claude Code 2.1.139 or newer).`);
		expect(told).toEqual([
			'The skill of Graspmark is installed. Start a new Claude Code session.',
			'The check of diagrams is in the settings of Claude Code. Start a new Claude Code session.',
		]);
		expect(readFileSync(skill.settings, 'utf8')).toBe(withHook('{}\n', skill.bridge));
		expect(terminals[0]!.lines()).toEqual([bridgeLine()]);
		expect(messages).toEqual([]);
	});

	it('does the other steps when the settings are no valid JSON, and quotes nothing of them', async () => {
		skill.setSettings('{ "env": { "KEY": "secret" ');
		const { questions, messages, terminals } = await setUp({ answer: 'Set up' });
		expect(messages).toEqual([
			`Graspmark did not add the check of diagrams to the settings of Claude Code, and this file is as it was: ${skill.settings}. The file is no valid JSON.`,
		]);
		expect(questions[0]!.detail).not.toContain('check of diagrams');
		expect(skill.files()).toEqual(namedSkill('the skill of 0.5.10'));
		expect(terminals[0]!.lines()).toEqual([bridgeLine()]);
	});

	it.each(['', '\uFEFF', '\uFEFF{ "env": {} }'])('reads the settings %j, so it does not ask about the plugin', async (settings) => {
		skill.setSettings(settings);
		const { questions, messages } = await setUp({ answer: 'Set up' });
		expect(questions[0]!.detail).not.toContain('could not read');
		expect(messages).toEqual([]);
	});

	it('does not say that Claude Code is set up when its settings cannot be used', async () => {
		skill.connect();
		await skill.graspmark('0.5.10').install();
		skill.setSettings('{ "hooks": [] }');
		const { questions, told, messages } = await setUp();
		expect(messages).toEqual([expect.stringContaining('Its part "hooks" has a form that Graspmark does not know.')]);
		expect([...questions, ...told]).toEqual([]);
	});

	it('gives the full error when the settings cannot be written, and connects all the same', async () => {
		rmSync(skill.settings);
		await skill.graspmark('0.5.10').install();
		const rename = promises.rename;
		vi.spyOn(promises, 'rename').mockImplementation(async (from, to) => {
			if (to !== skill.settings) return rename(from, to);
			throw Object.assign(new Error('ENOSPC: no space left on device, rename'), { code: 'ENOSPC', syscall: 'rename' });
		});
		const { told, messages, terminals } = await setUp({ answer: 'Set up' });
		expect(messages).toEqual([expect.stringMatching(/^Graspmark did not add the check .* ENOSPC: no space left on device, rename$/)]);
		expect(told).toEqual([]);
		expect(existsSync(skill.settings)).toBe(false);
		expect(terminals[0]!.lines()).toEqual([bridgeLine()]);
	});
});

describe('the skill of the repository', () => {
	it('is installed as it is, and keeps the files of the user beside it', async () => {
		const repository = join(ROOT, 'claude-plugin', 'skills', 'graspmark');
		const folder = join(disk.home, '.claude', 'skills', 'graspmark');
		mkdirSync(folder, { recursive: true });
		writeFileSync(join(folder, 'notes.txt'), 'of the user');
		const skill = new InstalledSkill(repository, folder, disk.bridgeFolder, '0.5.10');
		await skill.install();
		const names = ['SKILL.md', 'references/scripts.md', 'scripts/question-file.ps1', 'scripts/question-file.sh'];
		for (const name of names) expect(readFileSync(join(folder, name)).equals(readFileSync(join(repository, name))), name).toBe(true);
		expect(readFileSync(join(folder, 'notes.txt'), 'utf8')).toBe('of the user');
		expect(await skill.look()).toEqual({ state: 'current', isAgreed: true, isNews: false });
	});
});
