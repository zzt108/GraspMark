/** Runs the scripts of the skill, each with folders of its own, never with those of the user. */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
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
	private readonly temp = join(this.home, 'temp');
	private readonly appData = join(this.home, 'appdata');
	/** One letter for each look of a watching script. */
	private readonly looks = join(this.home, 'looks');
	/** A watching script ends when this file exists. */
	private readonly stop = join(this.home, 'stop');
	private watching: Promise<string> | undefined;
	private readonly running = new Set<ChildProcess>();

	constructor(readonly shell: Shell) {
		for (const folder of [this.project, this.appData, this.temp]) mkdirSync(folder);
	}

	/** Starts it; the promise ends with it. */
	run(...args: string[]): Promise<Result> {
		return this.start(START[this.shell], args);
	}

	/**
	 * Starts it; `text` is saved into `file` once, after the script has read it and before it writes.
	 * For that, a function takes the place of a command that the script uses in between.
	 */
	runWithSave(file: string, text: string, ...args: string[]): Promise<Result> {
		const saved = join(this.home, 'saved.md');
		writeFileSync(saved, text);
		return this.startWithHook(
			{
				bash: 'cat() { command cat "$@"; [ -e "$ONCE" ] || { : > "$ONCE"; command cat "$SAVED" > "$QUESTIONS"; }; }',
				// The first stream in memory belongs to the reading, the second one to the new text.
				PowerShell: `$global:Streams = 0
function global:New-Object {
	if ($args[0] -eq 'IO.MemoryStream') { $global:Streams++ }
	if ($global:Streams -eq 2 -and -not (Test-Path $env:ONCE)) {
		[IO.File]::Copy($env:SAVED, $env:QUESTIONS, $true)
		Set-Content $env:ONCE ''
	}
	Microsoft.PowerShell.Utility\\New-Object @args
}`,
			},
			args,
			{ SAVED: saved, QUESTIONS: file, ONCE: join(this.home, 'once') },
		);
	}

	/** Starts `watch`, which counts its looks at the file, five in a second instead of one. */
	watch(file: string, heading: string): Promise<string> {
		rmSync(this.looks, { force: true });
		const ended = this.startWithHook(
			{
				bash: 'sleep() { [ ! -e "$STOP" ] || exit 9; printf . >> "$LOOKS"; command sleep 0.2; }',
				PowerShell: `function global:Start-Sleep {
	if (Test-Path $env:STOP) { [Environment]::Exit(9) }
	[IO.File]::AppendAllText($env:LOOKS, '.')
	Microsoft.PowerShell.Utility\\Start-Sleep -Milliseconds 200
}`,
			},
			['watch', file, heading],
			{ LOOKS: this.looks, STOP: this.stop },
		);
		this.watching = this.saidBy(ended);
		return this.watching;
	}

	/**
	 * Waits until the watching script has looked at the file as it is now, and has decided to go on.
	 * `false` when it has ended instead.
	 */
	async goesOn(): Promise<boolean> {
		let ended = false;
		const end = () => {
			ended = true;
		};
		this.watching!.then(end, end);
		const count = () => statSync(this.looks, { throwIfNoEntry: false })?.size ?? 0;
		// The look that is under way can have begun before the last change.
		const enough = count() + 2;
		while (!ended && count() < enough) await new Promise((resolve) => setTimeout(resolve, 20));
		return !ended;
	}

	/** Whether `runWithSave` came to the moment of saving. */
	get wasSaved(): boolean {
		return readdirSync(this.home).includes('once');
	}

	/** Deletes what it remembers in the temporary folder, and says how many texts that were. */
	forget(): number {
		const remembered = readdirSync(this.temp).filter((name) => name.startsWith('question-file-'));
		for (const name of remembered) rmSync(join(this.temp, name));
		return remembered.length;
	}

	/** Starts it after `hook`, which puts functions in the place of commands that the script uses. */
	private startWithHook(hook: Record<Shell, string>, args: string[], env: Record<string, string>): Promise<Result> {
		const file = join(this.home, this.shell === 'bash' ? 'hook.sh' : 'hook.ps1');
		if (this.shell === 'bash') {
			writeFileSync(file, `${hook.bash}\n`);
			return this.start(START.bash, args, { ...env, BASH_ENV: file });
		}
		const [program, ...options] = START.PowerShell;
		writeFileSync(file, `${hook.PowerShell}\n& '${options.at(-1)}' @args\nexit $LASTEXITCODE\n`);
		return this.start([program, ...options.slice(0, -1), file], args, env);
	}

	private start([program, ...first]: string[], args: string[], env: Record<string, string> = {}): Promise<Result> {
		const { temp } = this;
		const child = spawn(program!, [...first, ...args], {
			env: { ...process.env, APPDATA: this.appData, TEMP: temp, TMP: temp, TMPDIR: temp, ...env },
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
	say(...args: string[]): Promise<string> {
		return this.saidBy(this.run(...args));
	}

	private async saidBy(result: Promise<Result>): Promise<string> {
		const { code, out, errors } = await result;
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
		// Killing a bash that is just starting a program can leave one of the two running.
		writeFileSync(this.stop, '');
		const end = Date.now() + 5000;
		while (this.running.size > 0 && Date.now() < end) await new Promise((resolve) => setTimeout(resolve, 20));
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
