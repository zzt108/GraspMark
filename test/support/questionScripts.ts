/** Runs the scripts of the skill, each with folders of its own, never with those of the user. */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ROOT } from './paths.ts';

export type Shell = 'bash' | 'PowerShell';
export const SHELLS: Shell[] = ['bash', 'PowerShell'];

const SCRIPTS = join(ROOT, 'claude-plugin', 'skills', 'graspmark', 'scripts');

/** By their paths: `bash` alone could be that of WSL, and the skill promises Windows PowerShell 5.1. */
const START: Record<Shell, [program: string, ...args: string[]]> = {
	bash: [
		join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe'),
		join(SCRIPTS, 'question-file.sh'),
	],
	PowerShell: [
		join(process.env.SystemRoot ?? '', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
		...['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'],
		join(SCRIPTS, 'question-file.ps1'),
	],
};

export interface Result {
	code: number | null;
	/** Exactly as printed. */
	out: Buffer;
	errors: string;
}

export class QuestionScript {
	private readonly home = mkdtempSync(join(tmpdir(), 'graspmark-question-'));
	readonly project = join(this.home, 'project');
	private readonly appData = join(this.home, 'appdata');
	private readonly running = new Set<ChildProcess>();

	constructor(readonly shell: Shell) {
		for (const folder of [this.project, this.appData, join(this.home, 'temp')]) mkdirSync(folder);
	}

	/** Starts it; the promise ends with it. */
	run(...args: string[]): Promise<Result> {
		const [program, ...first] = START[this.shell];
		const temp = join(this.home, 'temp');
		const child = spawn(program, [...first, ...args], {
			env: { ...process.env, APPDATA: this.appData, TEMP: temp, TMP: temp, TMPDIR: temp },
			windowsHide: true,
		});
		this.running.add(child);
		const out: Buffer[] = [];
		const errors: Buffer[] = [];
		child.stdout.on('data', (part: Buffer) => out.push(part));
		child.stderr.on('data', (part: Buffer) => errors.push(part));
		return new Promise((resolve, reject) => {
			child.on('error', reject);
			child.on('close', (code) => {
				this.running.delete(child);
				resolve({ code, out: Buffer.concat(out), errors: Buffer.concat(errors).toString() });
			});
		});
	}

	/** What it prints, when it ends without an error. */
	async say(...args: string[]): Promise<string> {
		const { code, out, errors } = await this.run(...args);
		if (code !== 0) throw new Error(`${this.shell}: ended with ${code}: ${errors}`);
		return out.toString().replaceAll('\r\n', '\n');
	}

	writeSettings(whose: 'user' | 'project', text: string): void {
		const file =
			whose === 'user'
				? join(this.appData, 'Code', 'User', 'settings.json')
				: join(this.project, '.vscode', 'settings.json');
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, text);
	}

	async close(): Promise<void> {
		await Promise.all(
			[...this.running].map((child) => {
				const closed = new Promise((resolve) => child.on('close', resolve));
				// With what it started: Git's `bash.exe` only starts the real one.
				spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true });
				return closed;
			}),
		);
		rmSync(this.home, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
}
