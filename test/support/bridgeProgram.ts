/** The bridge as one script, as Claude starts it, and the shells of Claude Code in which its command runs. */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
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

let bridge: string | undefined;

/** Writes the program as the package has it. In a temporary folder it finds no `node_modules`. */
export function writeBridge(path: string): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, (bridge ??= bundleBridge(ROOT, VERSION).text));
}

const SHELLS: Record<string, [program: string, ...args: string[]]> = {
	'Git Bash': [join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe'), '-c'],
	PowerShell: [
		join(process.env.SystemRoot ?? '', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
		...['-NoProfile', '-Command'],
	],
};

/** Runs a command and gives what it prints, also its errors. `home` takes the place of the user's home folder. */
export function runIn(shell: string, command: string, home: string): Promise<{ code: number | null; out: string }> {
	const { GRASPMARK_HOME: _left, ...environment } = process.env;
	const env = { ...environment, HOME: home, USERPROFILE: home, PATH: `${dirname(process.execPath)};${process.env.PATH}` };
	const [program, ...args] = SHELLS[shell]!;
	const child = spawn(program, [...args, command], { env, cwd: home, windowsHide: true, timeout: 20_000 });
	let out = '';
	for (const stream of [child.stdout, child.stderr]) stream.on('data', (part: Buffer) => (out += part.toString()));
	return new Promise((resolve, reject) => {
		child.on('error', reject);
		child.on('close', (code) => resolve({ code, out }));
	});
}
