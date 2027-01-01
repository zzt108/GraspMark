/** What the rules of the bell cannot show: the settings in `package.json`, and two programs at the same time. */
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';
import { ROOT } from './paths.ts';
import { portableVsCode } from './portableVsCode.ts';
import { bridgeFolder } from '../../src/bridge/outside.ts';
import { diskMemory } from '../../src/questionMemory.ts';
import { playSound, thisSoundSystem } from '../../src/questionSound.ts';

const { activationEvents, contributes } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
	activationEvents: string[];
	contributes: { configuration: { properties: Record<string, { scope?: string }> } };
};

it('the extension starts with VS Code, also without a formatted view', () => {
	expect(activationEvents).toContain('onStartupFinished');
});

it('`sound` counts for each folder, and a project cannot choose the signal or name a file of a sound', () => {
	const scopeOf = (name: string) => contributes.configuration.properties[`graspmark.questions.${name}`]!.scope;
	expect(scopeOf('sound')).toBe('resource');
	for (const name of ['signal', 'voiceVolume', 'soundFile', 'wakeSoundFile', 'handoffSoundFile', 'handoffWakeSoundFile']) {
		expect(scopeOf(name), name).toBe('application');
	}
});

it('the test copies of VS Code are silent', () => {
	const folder = mkdtempSync(join(tmpdir(), 'graspmark-silent-'));
	portableVsCode(folder);
	const settings = JSON.parse(readFileSync(join(folder, 'user-data', 'User', 'settings.json'), 'utf8'));
	rmSync(folder, { recursive: true, force: true });
	expect(settings['graspmark.questions.sound']).toBe('off');
});

it('the test copies of VS Code leave the folder of the bridge alone that belongs to the user', () => {
	const folder = mkdtempSync(join(tmpdir(), 'graspmark-home-'));
	const { env } = portableVsCode(folder);
	rmSync(folder, { recursive: true, force: true });
	expect(bridgeFolder({ environment: env, home: 'C:\\Users\\Ada' })).toBe(join(folder, 'graspmark'));
});

it('the memory holds no path and no text, only hashes', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'graspmark-memory-'));
	await diskMemory(folder).add('C:\\Shop\\Shop-dialogue.md', '# Round 1');
	const names = readdirSync(folder);
	rmSync(folder, { recursive: true, force: true });
	expect(names).toEqual([expect.stringMatching(/^[0-9a-f]{32}-[0-9a-f]{32}$/)]);
});

it('PowerShell is named by its full path, so that no program in a project can take its place', async () => {
	const programs: string[] = [];
	const system = { platform: 'win32', environment: { SystemRoot: 'C:\\Windows' }, isRemote: false };
	await playSound({ ...system, run: async (program) => void programs.push(program) }, 'signal', '');
	expect(programs).toEqual(['C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe']);
});

const run = (longestMs: number, args: string[], env: NodeJS.ProcessEnv) =>
	thisSoundSystem(false, longestMs).run(process.execPath, args, { env, windowsHide: true });

it('a sound that lasts too long is stopped', async () => {
	const before = Date.now();
	await run(500, ['-e', 'setTimeout(() => {}, 30000)'], process.env);
	expect(Date.now() - before).toBeLessThan(10_000);
}, 40_000);

// Else the bell would stay on the round, and never give its signal.
it('a player that cannot be started does not fail', async () => {
	await expect(run(500, [], { OWN_SOUND: 'a\u0000.wav' })).resolves.toBeUndefined();
});

// Two windows of VS Code are two programs.
it('of two programs that add a round at the same time, only one has added it', async () => {
	const folder = mkdtempSync(join(tmpdir(), 'graspmark-memory-'));
	const built = await build({
		entryPoints: [join(ROOT, 'src', 'questionMemory.ts')],
		bundle: true,
		platform: 'node',
		format: 'cjs',
		write: false,
	});
	writeFileSync(join(folder, 'bell.cjs'), built.outputFiles[0]!.text);
	const rounds = 300;
	// Both begin at the same moment, and go through the same rounds.
	writeFileSync(
		join(folder, 'add.cjs'),
		`const memory = require('./bell.cjs').diskMemory(require('path').join(__dirname, 'memory'));
(async () => {
	while (Date.now() < Number(process.argv[2]));
	const added = [];
	for (let round = 0; round < ${rounds}; round++) {
		if ((await memory.add('file-' + round, '# Round')) === 'added') added.push(round);
	}
	console.log(JSON.stringify(added));
})();`,
	);
	const start = String(Date.now() + 1000);
	const run = () =>
		new Promise<number[]>((resolve, reject) => {
			const child = spawn(process.execPath, [join(folder, 'add.cjs'), start], { windowsHide: true });
			let out = '';
			child.stdout.on('data', (part) => (out += part));
			child.on('error', reject);
			child.on('close', () => resolve(JSON.parse(out) as number[]));
		});
	const added = (await Promise.all([run(), run()])).flat();
	rmSync(folder, { recursive: true, force: true });
	expect(added.sort((one, other) => one - other)).toEqual(Array.from({ length: rounds }, (_round, round) => round));
}, 60_000);
