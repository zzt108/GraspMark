/** The bridge as one script, as Claude starts it, and the shells of Claude Code in which its command runs. */
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildSync, type StdinOptions } from 'esbuild';
import { bundleBridge } from '../../scripts/bridgeBuild.ts';
import { ROOT } from './paths';

/** The bundled script that begins with `contents`, a text with imports from the root of the repository. */
export function bundled(contents: string): string {
	const stdin: StdinOptions = { contents, resolveDir: ROOT, loader: 'ts' };
	const { outputFiles } = buildSync({ stdin, bundle: true, write: false, platform: 'node', logLevel: 'error' });
	return outputFiles[0]!.text;
}

/** The version that the bridge of the tests names. */
export const VERSION = '4.7.11';

const bridges = new Map<string, string>();

/** The program as the package of this version has it. */
export function bridgeText(version = VERSION): string {
	const text = bridges.get(version) ?? bundleBridge(ROOT, version).text;
	bridges.set(version, text);
	return text;
}

/** Writes the program as the package has it. In a temporary folder it finds no `node_modules`. */
export function writeBridge(path: string): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, bridgeText());
}

/** The files of the engine in the package. */
export const ENGINE_FILES = ['diagramEngine.js', 'diagramEmoji.js', 'diagramEngine.LICENSE.txt'];

/** Puts the real engine beside a bridge, as in the package. */
export function writeEngine(bridge: string): void {
	for (const name of ENGINE_FILES) copyFileSync(join(ROOT, 'dist', name), join(dirname(bridge), name));
}

/** What the package has for the copy in the home folder. Short texts stand for the engine, because nobody runs it. */
export function writePackage(folder: string, version = VERSION): void {
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, 'bridge.js'), bridgeText(version));
	writeFileSync(join(folder, 'bridge.LICENSE.txt'), 'the licences\n');
	for (const name of ENGINE_FILES) writeFileSync(join(folder, name), `${name} of the package\n`);
}

/** Starts the check after an edit as the hook of Claude Code does. */
export function checkEdit(bridge: string, input: string) {
	const { status, stdout, stderr } = spawnSync(process.execPath, [bridge, 'check-edit'], { input, encoding: 'utf8', windowsHide: true, timeout: 40_000 });
	return { code: status, stdout, stderr };
}

/** What the hook gets about a file that Claude has written. */
export const editInput = (file: string) => JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: file, content: 'the text' } });

const SHELLS: Record<string, [program: string, ...args: string[]]> = {
	cmd: [join(process.env.SystemRoot ?? '', 'System32', 'cmd.exe'), '/d', '/s', '/c'],
	'Git Bash': [join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe'), '-c'],
	PowerShell: [
		join(process.env.SystemRoot ?? '', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
		...['-NoProfile', '-Command'],
	],
};

/**
 * Runs a command and gives what it prints, also its errors. `home` takes the place of the user's home folder, also for
 * Claude Code. Programs in the folder `first` are found before all others.
 */
export function runIn(shell: string, command: string, home: string, first?: string): Promise<{ code: number | null; out: string }> {
	const { GRASPMARK_HOME: _left, ...environment } = process.env;
	const path = [first, dirname(process.execPath), process.env.PATH].filter(Boolean).join(';');
	const env = { ...environment, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: home, PATH: path };
	const [program, ...args] = SHELLS[shell]!;
	// `cmd` takes away the outer quotation marks, and does not know the backslash that Node would put before the inner ones.
	const isCmd = shell === 'cmd';
	const child = spawn(program, [...args, isCmd ? `"${command}"` : command], {
		...{ env, cwd: home, windowsHide: true, timeout: 20_000 },
		windowsVerbatimArguments: isCmd,
	});
	let out = '';
	for (const stream of [child.stdout, child.stderr]) stream.on('data', (part: Buffer) => (out += part.toString()));
	return new Promise((resolve, reject) => {
		child.on('error', reject);
		child.on('close', (code) => resolve({ code, out }));
	});
}
