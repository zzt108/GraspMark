/** Runs the scripts of the skill, each with folders of its own, never with those of the user, and without a sound. */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ROOT } from './paths.ts';

export type Shell = 'bash' | 'PowerShell';
export const SHELLS: Shell[] = ['bash', 'PowerShell'];

const SCRIPTS = join(ROOT, 'claude-plugin', 'skills', 'graspmark', 'scripts');

const SCRIPT: Record<Shell, string> = {
	bash: join(SCRIPTS, 'question-file.sh'),
	PowerShell: join(SCRIPTS, 'question-file.ps1'),
};

/** By their paths: `bash` alone could be that of WSL, and the skill promises Windows PowerShell 5.1. */
const START: Record<Shell, [program: string, ...args: string[]]> = {
	bash: [join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe')],
	PowerShell: [
		join(process.env.SystemRoot ?? '', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
		...['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'],
	],
};

// The false player takes the place of `New-Object` and, in bash, of `powershell.exe`. The user would hear any other way.
for (const script of Object.values(SCRIPT)) {
	const text = readFileSync(script, 'utf8');
	const isSilent =
		!/(?<!New-Object Media\.)SoundPlayer|SystemSounds|Beep/i.test(text) &&
		!/(?:[\\/]|command |exec |env )powershell(?:\.exe)?|powershell(?!\.exe| )/.test(text);
	if (!isSilent) throw new Error(`${script}: a test could play a sound`);
}

/**
 * Takes the place of the player of Windows. It refuses what the real one refuses, with the check of the real one, and
 * notes the start and the end of a sound instead of playing it. The real one plays a sound of Windows without a path.
 */
const FALSE_PLAYER = `function global:Add-Note([string]$Text) {
	$bytes = [Text.Encoding]::UTF8.GetBytes($Text + "\`n")
	# Several programs can write at the same time.
	$append = [Security.AccessControl.FileSystemRights]::AppendData
	$file = Microsoft.PowerShell.Utility\\New-Object IO.FileStream $env:HAPPENED, Append, $append, ReadWrite, 4096, None
	$file.Write($bytes, 0, $bytes.Length)
	$file.Dispose()
}
function global:New-TestObject {
	if ("$($args[0])" -notmatch 'SoundPlayer$') { return Microsoft.PowerShell.Utility\\New-Object @args }
	$player = Microsoft.PowerShell.Utility\\New-Object PSObject -Property @{ Path = "$($args[1])"; InBackground = $false }
	$player | Add-Member ScriptMethod Play { $this.InBackground = $true; $this.PlaySync() }
	$player | Add-Member ScriptMethod PlaySync {
		if (-not $this.Path) { Add-Note 'beep'; return }
		$real = Microsoft.PowerShell.Utility\\New-Object Media.SoundPlayer $this.Path
		$check = $real.GetType().GetMethod('ValidateSoundFile', [Reflection.BindingFlags]'NonPublic, Instance, Static')
		try {
			if ($env:NO_PLAYER) { throw 'no player' }
			[void]$check.Invoke($real, @([string]$this.Path))
		} catch {
			Add-Note "refused $($this.Path)"
			throw
		}
		Add-Note "start $($this.Path)"
		if ($env:LONG_SOUNDS -and $this.InBackground) { return }
		while ($env:LONG_SOUNDS -and -not (Test-Path $env:STOP)) { Microsoft.PowerShell.Utility\\Start-Sleep -Milliseconds 50 }
		Add-Note "end $($this.Path)"
	}
	return $player
}
function global:New-Object { New-TestObject @args }
`;

/**
 * Runs before every script: no sound is heard, and waiting is noted and takes `PAUSE` seconds. That is also how a watching
 * script is stopped, or held after a look.
 */
const HOOK: Record<Shell, string> = {
	bash: `powershell.exe() {
	[ "\${*: -2:1}" = -Command ] || return 97
	command powershell.exe "\${@:1:$#-1}" 'Invoke-Expression ([IO.File]::ReadAllText($env:FALSE_PLAYER)); '"\${!#}"
}
uname() { [ "\${SYSTEM:-}" ] && echo "$SYSTEM" || command uname "$@"; }
WAITS=0
sleep() {
	printf 'wait %s\\n' "$1" >> "$HAPPENED"
	WAITS=$((WAITS + 1))
	while [ ! -e "$STOP" ] && [ -e "$HOLD" ] && [ ! -e "$HOLD-$WAITS" ]; do command sleep 0.05; done
	[ ! -e "$STOP" ] || exit 9
	command sleep "$PAUSE"
}
`,
	PowerShell: `${FALSE_PLAYER}
$global:Waits = 0
function global:Start-Sleep {
	Add-Note "wait $($args[-1])"
	$global:Waits++
	while (-not (Test-Path $env:STOP) -and (Test-Path $env:HOLD) -and -not (Test-Path "$env:HOLD-$global:Waits")) {
		Microsoft.PowerShell.Utility\\Start-Sleep -Milliseconds 50
	}
	if (Test-Path $env:STOP) { [Environment]::Exit(9) }
	Microsoft.PowerShell.Utility\\Start-Sleep -Milliseconds (1000 * $env:PAUSE)
}
`,
};
const END: Record<Shell, string> = { bash: '', PowerShell: '& $env:SCRIPT @args\nexit $LASTEXITCODE\n' };

/** A short, silent `.wav` file: 8000 values of 8 bits in a second, one channel. */
export const SOUND = Buffer.concat([
	Buffer.from('RIFF\x2c\0\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x08\0\0\0', 'latin1'),
	Buffer.alloc(8, 0x80),
]);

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
	/** One line for each wait of a script, and for the start and the end of each sound. */
	private readonly happenedFile = join(this.home, 'happened');
	/** A watching script ends when this file exists. */
	private readonly stop = join(this.home, 'stop');
	/** While this file exists, a watching script stays after each of its looks that has no file `hold-<number>`. */
	private readonly hold = join(this.home, 'hold');
	/** The program that holds the marker ends when this file exists. */
	private readonly letGo = join(this.home, 'let-go');
	private holding: Promise<unknown> | undefined;
	private readonly player = join(this.home, 'player.ps1');
	private readonly hook = join(this.home, 'hook.ps1');
	/** So many seconds a script waits instead of the time that it asks for. */
	pause = 0.2;
	private watching: Promise<unknown> | undefined;
	private readonly running = new Set<ChildProcess>();

	constructor(readonly shell: Shell) {
		for (const folder of [this.project, this.appData, this.temp]) mkdirSync(folder);
		writeFileSync(this.happenedFile, '');
		writeFileSync(this.player, FALSE_PLAYER);
		// Once: several scripts can start at the same time.
		writeFileSync(this.hook, HOOK[shell] + END[shell]);
	}

	/** Starts it; the promise ends with it. */
	run(...args: string[]): Promise<Result> {
		return this.start(args);
	}

	/** Starts it where no sound can be played: on another system than Windows, or without a file that the player takes. */
	runWithoutSound(why: 'another system' | 'nothing can be played', ...args: string[]): Promise<Result> {
		// Bash asks `uname`, PowerShell the variable OS.
		return this.start(args, why === 'another system' ? { SYSTEM: 'Linux', OS: '', HOME: this.home } : { NO_PLAYER: '1' });
	}

	/** Starts a script of the test in the place of the script of the skill. */
	runInstead(text: string): Promise<Result> {
		const script = join(this.home, 'instead.ps1');
		writeFileSync(script, text);
		return this.start([], { SCRIPT: script });
	}

	/** What the scripts have done, in this order: "wait 12", "start <path>", "end <path>", "refused <path>". */
	get happened(): string[] {
		return readFileSync(this.happenedFile, 'utf8').split('\n').slice(0, -1);
	}

	/**
	 * Starts it; `text` is saved into `file` once, after the script has read it and before it writes.
	 * For that, a function takes the place of a command that the script uses in between.
	 */
	runWithSave(file: string, text: string, ...args: string[]): Promise<Result> {
		const saved = join(this.home, 'saved.md');
		writeFileSync(saved, text);
		const hook = join(this.home, 'hook-save.ps1');
		const replaced: Record<Shell, string> = {
			bash: 'cat() { command cat "$@"; [ -e "$ONCE" ] || { : > "$ONCE"; command cat "$SAVED" > "$QUESTIONS"; }; }',
			// The first stream in memory belongs to the reading, the second one to the new text.
			PowerShell: `$global:Streams = 0
function global:New-Object {
	if ($args[0] -eq 'IO.MemoryStream') { $global:Streams++ }
	if ($global:Streams -eq 2 -and -not (Test-Path $env:ONCE)) {
		[IO.File]::Copy($env:SAVED, $env:QUESTIONS, $true)
		Set-Content $env:ONCE ''
	}
	New-TestObject @args
}`,
		};
		writeFileSync(hook, `${HOOK[this.shell]}${replaced[this.shell]}\n${END[this.shell]}`);
		return this.start(args, { SAVED: saved, QUESTIONS: file, ONCE: join(this.home, 'once') }, hook);
	}

	/** Starts `watch`, which looks at the file five times in a second instead of once. */
	watch(file: string, heading: string): Promise<string> {
		return this.watchedAs(this.say('watch', file, heading));
	}

	/** The same, but a sound lasts until the test ends. */
	watchWithLongSounds(file: string, heading: string): Promise<string> {
		return this.watchedAs(this.saidBy(this.start(['watch', file, heading], { LONG_SOUNDS: '1' })));
	}

	private watchedAs<T>(watching: Promise<T>): Promise<T> {
		this.watching = watching;
		return watching;
	}

	/** Waits until the watching scripts have looked so often that a sound must have begun. They may also end. */
	async watchedLong(scripts = 1): Promise<void> {
		// The signal comes at the 13th look.
		await this.hasLooked(this.lookCount + 20 * scripts);
	}

	/** Starts `watch`, and holds it after its first look. Then `release` lets it go on. */
	async watchAndHold(watch: () => Promise<unknown>): Promise<void> {
		writeFileSync(this.hold, '');
		const before = this.lookCount;
		void watch();
		if (!(await this.hasLooked(before + 1))) throw new Error('the script has ended');
	}

	release(): void {
		rmSync(this.hold, { force: true });
	}

	/** Stops the script that watches, as Claude Code can do it. Then `watch` can start again. */
	async stopWatching(): Promise<void> {
		writeFileSync(this.stop, '');
		await this.watching!.catch(() => undefined);
		rmSync(this.stop);
		this.release();
	}

	/**
	 * Starts `watch`, and calls each of `changes` between two looks of the script. After the last one the script goes
	 * on by itself.
	 */
	watchStepByStep(file: string, heading: string, changes: (() => unknown)[]): Promise<string> {
		return this.stepByStep(() => this.watch(file, heading), changes);
	}

	/** The same for another command that waits between its looks. */
	runStepByStep(changes: (() => unknown)[], ...args: string[]): Promise<Result> {
		return this.stepByStep(() => this.watchedAs(this.run(...args)), changes);
	}

	private stepByStep<T>(start: () => Promise<T>, changes: (() => unknown)[]): Promise<T> {
		writeFileSync(this.hold, '');
		const before = this.lookCount;
		const watching = start();
		const change = async () => {
			for (const [at, make] of changes.entries()) {
				if (!(await this.hasLooked(before + at + 1))) return;
				await make();
				writeFileSync(`${this.hold}-${at + 1}`, '');
			}
			await this.hasLooked(before + changes.length + 1);
			rmSync(this.hold);
		};
		return Promise.all([watching, change()]).then(([said]) => said);
	}

	/**
	 * Waits until the watching script has looked at the file as it is now, and has decided to go on.
	 * `false` when it has ended instead.
	 */
	async goesOn(): Promise<boolean> {
		// The look that is under way can have begun before the last change.
		return this.hasLooked(this.lookCount + 2);
	}

	private get lookCount(): number {
		return this.happened.filter((line) => line.startsWith('wait ')).length;
	}

	/** Waits for so many looks. `false` when the script has ended instead. */
	private async hasLooked(times: number): Promise<boolean> {
		let ended = false;
		const end = () => {
			ended = true;
		};
		this.watching!.then(end, end);
		while (!ended && this.lookCount < times) await new Promise((resolve) => setTimeout(resolve, 20));
		return !ended;
	}

	/** Whether `runWithSave` came to the moment of saving. */
	get wasSaved(): boolean {
		return readdirSync(this.home).includes('once');
	}

	/** Deletes what it remembers in the temporary folder, and says how many texts that were. */
	forget(): number {
		const remembered = readdirSync(this.temp).filter((name) => /^question-file-[^-]+$/.test(name));
		for (const name of remembered) rmSync(join(this.temp, name));
		return remembered.length;
	}

	/** Starts it after `hook`, which puts functions in the place of commands that the script uses. */
	private start(args: string[], env: Record<string, string> = {}, hook = this.hook): Promise<Result> {
		const { temp } = this;
		const [program, ...options] = START[this.shell];
		const all: NodeJS.ProcessEnv = {
			...process.env,
			...{ APPDATA: this.appData, TEMP: temp, TMP: temp, TMPDIR: temp },
			...{ HAPPENED: this.happenedFile, FALSE_PLAYER: this.player, STOP: this.stop, HOLD: this.hold, PAUSE: String(this.pause) },
			...{ SCRIPT: SCRIPT[this.shell], BASH_ENV: hook },
			...env,
		};
		const file = this.shell === 'bash' ? all.SCRIPT! : hook;
		// A path that is not absolute starts in the project, as when Claude Code runs the script.
		const child = spawn(program, [...options, file, ...args], { cwd: this.project, env: all, windowsHide: true });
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

	private settingsFile(whose: 'user' | 'project'): string {
		return whose === 'user'
			? join(this.appData, 'Code', 'User', 'settings.json')
			: join(this.project, '.vscode', 'settings.json');
	}

	/** Another program keeps the file open, so that nobody else can read it, until the test ends. */
	holdSettings(whose: 'user' | 'project'): Promise<void> {
		return this.holdFile(this.settingsFile(whose), 'None', this.stop);
	}

	/** Another program keeps the sign for a new round open, so that nobody else can delete it. */
	holdMarker(): Promise<void> {
		const marker = readdirSync(this.temp).find((name) => name.endsWith('-new'))!;
		return this.holdFile(join(this.temp, marker), 'ReadWrite', this.letGo);
	}

	async letMarkerGo(): Promise<void> {
		writeFileSync(this.letGo, '');
		await this.holding;
	}

	/** Until the file `end` exists. */
	private async holdFile(path: string, share: 'None' | 'ReadWrite', end: string): Promise<void> {
		const command = `$file = [IO.File]::Open($env:HELD, 'Open', 'Read', $env:SHARE); 'held'
while (-not (Test-Path $env:END)) { Start-Sleep -Milliseconds 50 }`;
		const env = { ...process.env, HELD: path, SHARE: share, END: end };
		const child = spawn(START.PowerShell[0], ['-NoProfile', '-Command', command], { env, windowsHide: true });
		this.running.add(child);
		this.holding = new Promise((resolve) => child.on('close', resolve));
		child.on('close', () => this.running.delete(child));
		await new Promise<void>((resolve, reject) => {
			child.stdout.once('data', () => resolve());
			child.on('error', reject);
			child.on('close', () => reject(new Error('the file was not held')));
		});
	}

	writeSettings(whose: 'user' | 'project', text: string): void {
		const file = this.settingsFile(whose);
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
		// In bash the signal is a program of its own. It can outlive the script, and holds the folder until it ends.
		for (const last = Date.now() + 20_000; ; await new Promise((resolve) => setTimeout(resolve, 100))) {
			try {
				return rmSync(this.home, { recursive: true, force: true });
			} catch (error) {
				if (Date.now() > last) throw error;
			}
		}
	}
}
