import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, promises, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { registerAllScenarios } from '../../support/allScenarios';
import { BridgeOnDisk } from '../../support/bridgeOnDisk';
import { readWindowObservations } from '../../support/observed';
import { namedSkill, SkillOnDisk } from '../../support/skillOnDisk';

const feature = await loadFeature('features/Setup.feature');

/** What the settings of Claude Code say about the plugin. */
const PLUGINS: Record<string, string> = {
	'turned on': '{ "enabledPlugins": { "other@graspmark": false, "graspmark@graspmark": true } }',
	'turned off': '{ "enabledPlugins": { "graspmark@graspmark": false } }',
	'not installed': '{ "enabledPlugins": { "other@graspmark": true } }',
	'not readable': '{ "enabledPlugins": {',
};

/** The hook as `spec.md` of the feature describes it, apart from its indentation. */
const hookOf = (bridge: string) => ({
	matcher: 'Write|Edit',
	hooks: [{ type: 'command', command: 'node', args: [bridge, 'check-edit'], timeout: 60 }],
});
const OTHER_HOOK = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo ran' }] };
const SETTINGS: Record<string, (bridge: string) => string> = {
	'other settings, no hooks': () => '{\n    "env": {"KEY": "1"},\n    "permissions": { "allow": ["Read",  "Edit"] }\n}\n',
	'another hook for the same event': () => `{\n  "hooks": { "PostToolUse": [ ${JSON.stringify(OTHER_HOOK)} ] },\n  "env": {"KEY": "1"}\n}\n`,
	'the hook is there': (bridge) => JSON.stringify({ hooks: { PostToolUse: [hookOf(bridge)] } }),
	'an empty file': () => '',
	'no valid JSON': () => '{ "env": {"KEY": "1"}',
	'a link to a file in another folder': () => '{\n\t"env": {"KEY": "1"}\n}\n',
};

const BASH = join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe');

// One step stops the copying at each of its 16 changes and starts again: 1.2 seconds alone, 8 beside the copies of VS Code.
vi.setConfig({ testTimeout: 30_000 });

/** The functions of Node with which Graspmark changes files. */
const CHANGES = ['writeFile', 'rename', 'unlink'] as const;

describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	let disk: BridgeOnDisk;
	let skill: SkillOnDisk;
	/** What Claude Code could have found while files were being copied. */
	let looks: string[];
	/** What Claude Code had after the start that followed each interrupted one. */
	let later: Record<string, string>[];
	/** The settings of Claude Code before the command; nothing if there was no file. */
	let settings: string | undefined;
	let script: { child: ChildProcess; out: () => string; end: Promise<void> } | undefined;

	BeforeEachScenario(() => {
		disk = new BridgeOnDisk();
		skill = new SkillOnDisk(disk);
		[looks, later] = [[], []];
		[script, settings] = [undefined, undefined];
	});
	AfterEachScenario(() => {
		vi.restoreAllMocks();
		script?.child.kill();
		disk.close();
	});

	/**
	 * "whole", "none", or what is there. A skill without `SKILL.md` is none for Claude Code. That file is read twice,
	 * because the others can change between two readings.
	 */
	const foundSkill = async () => {
		const text = await skill.read('SKILL.md');
		const version = /The skill of (.*)\.$/m.exec(text ?? '')?.[1];
		const files: Record<string, string | undefined> = {};
		for (const name of Object.keys(namedSkill('the skill of 0.5.9'))) files[name] = await skill.read(name);
		if (text === undefined || files['SKILL.md'] !== text || (await skill.read('SKILL.md')) !== text) return 'none';
		return isDeepStrictEqual(files, namedSkill(`the skill of ${version}`)) ? 'whole' : JSON.stringify(files);
	};
	/** Without what a stopped copying has left behind under other names. */
	const placedFiles = () => Object.fromEntries(Object.entries(skill.files()).filter(([name]) => !name.includes('new-')));

	const linkedFile = () => join(disk.home, 'dotfiles', 'claude.json');

	/** The settings have these hooks, and every character that was there before, in its order. */
	function expectHooks(hooks: object[], file = skill.settings): void {
		const text = readFileSync(file, 'utf8');
		expect(JSON.parse(text)).toEqual({ ...JSON.parse(settings || '{}'), hooks: { PostToolUse: hooks } });
		if (!settings) return;
		const sameStart = [...settings].findIndex((letter, at) => letter !== text[at]);
		expect(text.endsWith(settings.slice(sameStart)), text).toBe(true);
	}

	/** Starts Graspmark 0.5.10, lets it change `count` files and holds it there for ever. False if it needed no more. */
	async function startAndStop(count: number): Promise<boolean> {
		let left = count;
		let stopped!: () => void;
		const stop = new Promise<'stopped'>((resolve) => (stopped = () => resolve('stopped')));
		for (const name of CHANGES) {
			const real = promises[name] as (...given: unknown[]) => Promise<unknown>;
			vi.spyOn(promises, name as 'unlink').mockImplementation(async (...given: unknown[]) => {
				if (left-- > 0) return (await real(...given)) as undefined;
				stopped();
				return new Promise(() => undefined);
			});
		}
		const result = await Promise.race([skill.start('0.5.10'), stop]);
		vi.restoreAllMocks();
		return result === 'stopped';
	}

	defineSteps(({ Given, When, Then, And }) => {
		/** Two starts can follow each other in one scenario. */
		const step: typeof And = (...definition: Parameters<typeof And>) => {
			for (const keyword of [Given, When, And]) keyword(...definition);
		};
		const check: typeof And = (...definition: Parameters<typeof And>) => {
			for (const keyword of [Then, And]) keyword(...definition);
		};

		Given('the user has copied {string} by hand', (_ctx, name: string) => skill.copy(namedSkill(name)));
		Given('the user has agreed, and Claude Code has {string}', async (_ctx, name: string) => {
			await skill.graspmark(/\d+\.\d+\.\d+/.exec(name)?.[0] ?? '0.5.9').install();
			skill.copy(namedSkill(name));
		});
		And('the user will answer {string}', (_ctx, answer: string) => {
			skill.answer = answer === 'nothing' ? undefined : answer;
		});
		And('in Claude Code the plugin of Graspmark is {string}', (_ctx, state: string) => {
			mkdirSync(skill.claude, { recursive: true });
			writeFileSync(join(skill.claude, 'settings.json'), PLUGINS[state]!);
		});
		step('the settings of Claude Code are {string}', (_ctx, name: string) => {
			if (name === 'no file') return;
			settings = SETTINGS[name]!(skill.bridge);
			if (!name.startsWith('a link')) return skill.setSettings(settings);
			mkdirSync(dirname(linkedFile()));
			mkdirSync(skill.claude);
			writeFileSync(linkedFile(), settings);
			symlinkSync(linkedFile(), skill.settings, 'file');
		});
		Given('Claude Code is connected, and has {string}', async (_ctx, name: string) => {
			skill.connect();
			await skill.graspmark('0.5.10').install();
			skill.copy(namedSkill(name));
		});
		And('the script of the skill runs in Git Bash', async () => {
			const child = spawn(BASH, [skill.script.replaceAll('\\', '/')], { windowsHide: true });
			let out = '';
			child.stdout.on('data', (part: Buffer) => (out += part.toString()));
			script = { child, out: () => out, end: new Promise((resolve) => child.on('close', () => resolve())) };
			await vi.waitFor(() => expect(out).toBe('runs\n'), 10_000);
		});

		for (const version of ['0.5.10', '0.5.11']) {
			for (const starts of ['starts', 'starts again']) step(`VS Code ${starts} with Graspmark ${version}`, () => skill.start(version));
			step(`the user runs the command of Graspmark ${version}`, () => skill.runCommand(version));
		}
		When('VS Code starts with Graspmark 0.5.10, and the copying stops at any step', async () => {
			for (let count = 0; ; count++) {
				expect(count).toBeLessThan(50);
				skill = new SkillOnDisk(disk);
				await skill.graspmark('0.5.9').install();
				skill.copy(namedSkill('the skill of 0.5.9'));
				const isStopped = await startAndStop(count);
				looks.push(await foundSkill());
				await skill.start('0.5.10');
				later.push(placedFiles());
				if (!isStopped) break;
			}
			// Each file is written and moved, and the note changes twice.
			expect(looks.length).toBeGreaterThan(10);
		});
		When('two windows of VS Code start at once with Graspmark 0.5.10', async () => {
			let isOver = false;
			const looking = (async () => {
				while (!isOver) {
					looks.push(await foundSkill());
					await new Promise((resolve) => setImmediate(resolve));
				}
			})();
			await Promise.all([skill.start('0.5.10'), skill.start('0.5.10')]);
			isOver = true;
			await looking;
		});
		When('the user runs the command in a test copy of VS Code and agrees', () => undefined);

		check('Claude Code has {string}', (_ctx, name: string) => {
			expect(skill.files()).toEqual(namedSkill(name));
		});
		check('the settings are {string}', (_ctx, then: string) => {
			const { messages } = skill.noted;
			const own = hookOf(skill.bridge);
			const checks: Record<string, () => void> = {
				'a file with the hook': () => expectHooks([own]),
				'the same settings and the hook': () => expectHooks([own]),
				'both hooks': () => expectHooks([OTHER_HOOK, own]),
				unchanged: () => undefined,
				'unchanged, and the dialog does not name it': () => expect(skill.questions[0]!.detail).not.toContain('check of diagrams'),
				'unchanged, and the user gets a warning': () => {
					expect(messages).toEqual([expect.stringContaining(`this file is as it was: ${skill.settings}. The file is no valid JSON.`)]);
				},
				'the link stays, the other file has the hook': () => {
					expect(lstatSync(skill.settings).isSymbolicLink()).toBe(true);
					expectHooks([own], linkedFile());
				},
			};
			checks[then]!();
			if (!then.startsWith('unchanged')) return;
			expect(existsSync(skill.settings) && readFileSync(skill.settings, 'utf8')).toBe(settings);
		});
		Then('the dialog names only the hook, and no terminal opens', () => {
			expect(skill.questions).toHaveLength(1);
			expect(skill.questions[0]!.detail).toMatch(/^"Set up" does this for you, for all your projects:\n\nIt adds a check of diagrams to /);
			expect(skill.questions[0]!.detail).not.toMatch(/It (connects|installs|updates)/);
			expect(skill.noted.terminals).toEqual([]);
		});
		And('Graspmark has asked nothing', () => {
			expect(skill.questions).toEqual([]);
		});
		Then('Graspmark has asked {string} whether it may replace the skill', (_ctx, times: string) => {
			expect(skill.questions.map(({ buttons }) => buttons)).toEqual(Array(parseInt(times)).fill(['Replace the skill', 'Keep my skill']));
			for (const { text } of skill.questions) expect(text).toContain(skill.folder);
		});
		Then('Graspmark has shown the folder of the skill and asked {number} time', (_ctx, count: number) => {
			expect(skill.questions).toHaveLength(count);
			expect(skill.questions[0]!.detail).toContain(skill.folder);
		});
		Then('the dialog says {string}', (_ctx, said: string) => {
			expect(skill.questions).toHaveLength(1);
			expect(skill.questions[0]!.detail).toContain(said);
		});
		Then('Claude Code never finds half a skill', () => {
			expect(looks.length).toBeGreaterThan(0);
			expect(looks.filter((look) => look !== 'whole' && look !== 'none')).toEqual([]);
		});
		And('after the next start Claude Code always has {string}', (_ctx, name: string) => {
			expect(later).toEqual(looks.map(() => namedSkill(name)));
		});
		And('no other files are left beside the skill', () => {
			expect(Object.keys(skill.files()).sort()).toEqual(Object.keys(namedSkill('the skill of 0.5.10')).sort());
		});
		And('the script goes on as the one of 0.5.9', async () => {
			script!.child.stdin!.end('\n');
			await script!.end;
			expect(script!.out()).toBe('runs\nthe end of 0.5.9\n');
		});

		Then('the folder of Claude Code of the test copy has the skill of the repository', () => {
			const { skill: installed } = readWindowObservations().claudeSetUp!;
			expect(installed).toEqual({
				files: ['SKILL.md', 'references/scripts.md', 'scripts/question-file.ps1', 'scripts/question-file.sh'],
				isSkillOfRepository: true,
			});
		});
		And('there was no skill before the user agreed', () => {
			expect(readWindowObservations().claudeSetUp!.hadSkillBefore).toBe(false);
		});
		And('the skill in the home folder of the user is as it was', () => {
			const { before, after } = readWindowObservations().skillOfUser!;
			expect(after).toEqual(before);
		});
	});

	registerAllScenarios(feature, Rule);
});
