/** The steps of a run, with stand-ins for VS Code and the computer. The real shells are in `scriptStart.test.ts`. */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { removeOldRuns, runFolder, runPlace, runScript, shellName } from '../../src/runScript.ts';
import { ALL_PROGRAMS, standInSystem, standInWindow } from './runWindow.ts';

let top: string;

beforeEach(() => {
	top = mkdtempSync(join(tmpdir(), 'graspmark-steps-'));
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	rmSync(top, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

const MARK = 'echo a';

describe('the search for the program', () => {
	/** The program that a run starts, below `top`, or the message. */
	async function found(language: string, programs: string[], options: { git?: string | Error; path?: string[]; platform?: string } = {}) {
		const { system, scripts } = standInSystem(top, programs);
		if (options.path) system.environment.PATH = options.path.join(options.platform === 'linux' ? ':' : ';');
		system.platform = options.platform ?? 'win32';
		const git = typeof options.git === 'string' ? `${top}\\${options.git}` : options.git;
		const { window, terminals, messages } = standInWindow({ git });
		const before = scripts().length;
		await runScript(window, system, { language, text: MARK }, undefined);
		expect(scripts()).toHaveLength(before + terminals.length);
		return terminals.length ? relative(top, terminals[0].start.program) : messages.join();
	}
	const WINDOWS_POWERSHELL = 'Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';

	test('PowerShell: the first one in `PATH`, else that of Windows', async () => {
		expect(await found('powershell', ['path\\pwsh.exe', WINDOWS_POWERSHELL])).toBe('path\\pwsh.exe');
		expect(await found('powershell', ['System32\\pwsh.exe', 'path\\pwsh.exe'])).toBe('System32\\pwsh.exe');
	});

	test('PowerShell: Windows PowerShell if there is no other', async () => {
		// A folder with this name is no program.
		mkdirSync(join(top, 'path', 'pwsh.exe'), { recursive: true });
		expect(await found('powershell', [WINDOWS_POWERSHELL])).toBe(WINDOWS_POWERSHELL);
	});

	test('PowerShell: an alias of the Microsoft Store counts', async () => {
		// Like the alias, this link is there, but what it leads to cannot be asked.
		mkdirSync(join(top, 'path'));
		symlinkSync(join(top, 'gone'), join(top, 'path', 'pwsh.exe'), 'junction');
		expect(existsSync(join(top, 'path', 'pwsh.exe'))).toBe(false);
		expect(await found('powershell', [WINDOWS_POWERSHELL])).toBe('path\\pwsh.exe');
	});

	test('no entry of `PATH` that is not a full path with its drive', async () => {
		const real = join(top, 'path');
		mkdirSync(real);
		const wrong = [relative(process.cwd(), real), real.slice(2), real.slice(2).replaceAll('\\', '/')];
		// Each of them leads to the program from here, else this test would prove nothing.
		for (const entry of wrong) expect(existsSync(entry), entry).toBe(true);
		const entries = [...wrong, '', '.'];
		expect(await found('powershell', ['path\\pwsh.exe'], { path: entries })).toBe('Graspmark did not find PowerShell.');
	});

	test.each([
		'cmd\\git.exe',
		'bin\\git.exe',
		'mingw64\\bin\\git.exe',
		'mingw64\\libexec\\git-core\\git.exe',
		// Since Git for Windows 2.56.
		'ucrt64\\bin\\git.exe',
		'ucrt64\\libexec\\git-core\\git.exe',
		'usr\\bin\\git.exe',
		// As a user can write it into the settings.
		'cmd/git.exe',
	])(
		'Bash: in the main folder of the Git that VS Code uses, %s',
		async (git) => {
			const programs = ['Own Git\\bin\\bash.exe', 'Own Git\\usr\\bin\\bash.exe', ...ALL_PROGRAMS];
			expect(await found('bash', programs, { git: `Own Git\\${git}` })).toBe('Own Git\\bin\\bash.exe');
		},
	);

	test.each([
		['there is no Git extension', undefined],
		['the Git extension fails', new Error('no Git')],
		['that Git has no Bash', 'Small Git\\cmd\\git.exe'],
	])('Bash: in the usual folders of Git if %s', async (_when, git) => {
		expect(await found('bash', ['Local\\Programs\\Git\\bin\\bash.exe'], { git })).toBe('Local\\Programs\\Git\\bin\\bash.exe');
		expect(await found('bash', ALL_PROGRAMS, { git })).toBe('Program Files\\Git\\bin\\bash.exe');
	});

	test('Bash: never the one of WSL, and never the one that does not find the programs of Git', async () => {
		const wrong = ['System32\\bash.exe', 'Windows\\System32\\bash.exe', 'path\\bash.exe', 'Program Files\\Git\\usr\\bin\\bash.exe'];
		for (const git of [undefined, 'Program Files\\Git\\cmd\\git.exe', 'Program Files\\Git\\usr\\bin\\git.exe']) {
			expect(await found('bash', wrong, { git })).toBe('Graspmark did not find Git Bash.');
		}
	});

	test('on other systems: Bash and PowerShell from `PATH`, and no cmd', async () => {
		const path = [join(top, 'path').slice(2).replaceAll('\\', '/')];
		const programs = ['path\\bash', 'path\\pwsh', ...ALL_PROGRAMS];
		const foundThere = async (language: string) => (await found(language, programs, { path, platform: 'linux' })).replaceAll('/', '\\');
		expect(await foundThere('bash')).toBe('path\\bash');
		expect(await foundThere('pwsh')).toBe('path\\pwsh');
		expect(await foundThere('cmd')).toBe('Graspmark did not find cmd.');
	});

	test('on other systems, the message names Bash', () => {
		expect([shellName('bash', 'linux'), shellName('bash', 'win32')]).toEqual(['Bash', 'Git Bash']);
	});
});

describe('what the page learns', () => {
	const { window } = standInWindow({ workspace: ['c:\\Git\\a'] });

	test('on Windows: all shells, and the folder with the letter of the drive as Windows writes it', () => {
		expect(runPlace(window, { platform: 'win32', home: '' }, 'c:\\Git\\a\\docs\\b.md')).toEqual({
			type: 'runPlace',
			shells: { powershell: 'PowerShell', bash: 'Git Bash', cmd: 'cmd' },
			folder: 'C:\\Git\\a',
		});
	});

	test('on other systems: no cmd', () => {
		expect(runPlace(standInWindow().window, { platform: 'linux', home: '/home/a' }, undefined)).toEqual({
			type: 'runPlace',
			shells: { powershell: 'PowerShell', bash: 'Bash' },
			folder: '/home/a',
		});
	});
});

describe('the start in the terminal', () => {
	/** Only these two: the disk needs the others. */
	beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));

	async function started(language: string) {
		const { system, scripts, folder } = standInSystem(top, ALL_PROGRAMS);
		const { window, terminals, messages } = standInWindow();
		await runScript(window, system, { language, text: MARK }, undefined);
		expect(messages).toEqual([]);
		expect(terminals).toHaveLength(1);
		return { terminal: terminals[0], scripts, folder };
	}

	test('cmd gets the script with its start, and the focus at once', async () => {
		const { terminal, scripts, folder } = await started('bat');
		const [script] = scripts();
		expect(script.text).toMatch(/chcp\.com" 65001 >nul\r\necho a$/);
		expect(terminal.start).toEqual({
			name: 'Graspmark: cmd',
			program: folder('System32\\cmd.exe'),
			arguments: `/d /s /k ""${folder('System32\\cmd.exe')}" /d /s /c ^""${script.path}"^""`,
			folder: folder('home'),
			isTransient: true,
		});
		terminal.integrate();
		vi.advanceTimersByTime(10_000);
		expect(terminal.asked).toEqual(['focus']);
	});

	test.each([
		['ps1', 'powershell', 'path\\pwsh.exe'],
		['sh', 'bash', 'Program Files\\Git\\bin\\bash.exe'],
	])('%s: the line goes through the shell integration, and then the terminal has the focus', async (language, shell, program) => {
		const { terminal, scripts, folder } = await started(language);
		expect(terminal.start).toEqual({ name: `Graspmark: ${shell}`, program: folder(program), folder: folder('home'), isTransient: true });
		expect(terminal.asked).toEqual(['shown']);
		terminal.integrate();
		expect(terminal.asked).toEqual(['shown', 'focus', expect.stringMatching(/^integration: /)]);
		for (const part of [scripts()[0].path, folder('home'), folder(program)]) expect(terminal.lines()[0]).toContain(part);
	});

	test('the line goes out once if the shell integration reports twice', async () => {
		const { terminal } = await started('bash');
		terminal.integrate();
		terminal.integrate();
		vi.advanceTimersByTime(10_000);
		expect(terminal.lines()).toHaveLength(1);
	});

	test('the line is typed after three seconds without shell integration, and a later report changes nothing', async () => {
		const { terminal } = await started('bash');
		vi.advanceTimersByTime(2999);
		expect(terminal.asked).toEqual(['shown']);
		vi.advanceTimersByTime(1);
		expect(terminal.asked).toEqual(['shown', 'focus', expect.stringMatching(/^typed: cd /)]);
		terminal.integrate();
		expect(terminal.lines()).toHaveLength(1);
	});

	test('nothing goes out after the terminal has closed', async () => {
		const { terminal } = await started('bash');
		terminal.close();
		terminal.integrate();
		vi.advanceTimersByTime(10_000);
		expect(terminal.asked).toEqual(['shown']);
	});
});

describe('a script that cannot start', () => {
	const MESSAGE = 'Graspmark could not start the script.';

	test('its file cannot be written', async () => {
		const { system } = standInSystem(top, ALL_PROGRAMS);
		const { window, terminals, messages } = standInWindow();
		await runScript(window, { ...system, temporary: join(top, 'gone') }, { language: 'bash', text: MARK }, undefined);
		expect([messages, terminals]).toEqual([[MESSAGE], []]);
	});

	test('its path has a pair of "%" for cmd', async () => {
		const { system } = standInSystem(top, ALL_PROGRAMS);
		const temporary = join(top, '%a%');
		mkdirSync(temporary);
		const { window, terminals, messages } = standInWindow();
		await runScript(window, { ...system, temporary }, { language: 'cmd', text: MARK }, undefined);
		expect([messages, terminals, readdirSync(temporary)]).toEqual([[MESSAGE], [], []]);
	});

	test('VS Code opens no terminal', async () => {
		const { system } = standInSystem(top, ALL_PROGRAMS);
		const { window, messages } = standInWindow();
		window.openTerminal = () => {
			throw new Error('no terminal');
		};
		await runScript(window, system, { language: 'cmd', text: MARK }, undefined);
		expect([messages, readdirSync(system.temporary)]).toEqual([[MESSAGE], []]);
	});
});

test.each([
	['no text', { language: 'bash', text: undefined }],
	['a list as the text', { language: 'bash', text: [MARK] }],
	['a number as the language', { language: 7, text: MARK }],
	['a text with nothing to run', { language: 'bash', text: ' \n\t\n' }],
])('%s: nothing happens', async (_what, request) => {
	const { system, scripts } = standInSystem(top, ALL_PROGRAMS);
	const { window, terminals, messages } = standInWindow();
	await runScript(window, system, request, undefined);
	expect([terminals, messages, scripts()]).toEqual([[], [], []]);
});

test.each([
	['the workspace folder that holds the document', 'C:\\two\\x\\a.md', ['C:\\one', 'C:\\two'], 'C:\\two'],
	['the folder of a document outside', 'D:\\x\\a.md', ['C:\\one'], 'D:\\x'],
	['an untitled document: the first workspace folder', undefined, ['C:\\one', 'C:\\two'], 'C:\\one'],
	['an untitled document without a workspace: the folder of the user', undefined, [], 'C:\\home'],
])('the folder of the run is %s', (_what, document, workspace, folder) => {
	const { window } = standInWindow({ workspace });
	expect(runFolder(window, { platform: 'win32', home: 'C:\\home' }, document)).toBe(folder);
});

describe('the clean-up', () => {
	const DAY_MS = 24 * 60 * 60 * 1000;

	test('an error is caught, and nothing of it goes into a log', async () => {
		const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) => vi.spyOn(console, name));
		const { system } = standInSystem(top, ALL_PROGRAMS);
		let removals = 0;
		// Not a `vi.fn`: with it, Vitest does not report an error that nobody catches.
		const remove = async (path: string) => {
			removals++;
			throw new Error(`EBUSY: ${path}`);
		};
		const { window, terminals, messages } = standInWindow();
		await runScript(window, { ...system, remove }, { language: 'cmd', text: MARK }, undefined);
		terminals[0].close();
		// An error that nobody catches turns the whole run of Vitest red.
		await new Promise((resolve) => setImmediate(resolve));
		expect(removals).toBe(1);
		for (const log of logs) expect(log).not.toHaveBeenCalled();
		expect(messages).toEqual([]);
	});

	/** A folder in that for temporary files, with a file in it, that was changed so many days ago. */
	function folderOf(temporary: string, name: string, days: number): void {
		mkdirSync(join(temporary, name));
		writeFileSync(join(temporary, name, 'script.sh'), '');
		const time = new Date(Date.now() - days * DAY_MS);
		utimesSync(join(temporary, name), time, time);
	}

	test('at the start, only folders of runs that are older than a week go', async () => {
		const { system } = standInSystem(top, []);
		folderOf(system.temporary, 'graspmark-run-old', 7.1);
		folderOf(system.temporary, 'graspmark-run-new', 6.9);
		folderOf(system.temporary, 'graspmark-start-old', 30);
		folderOf(system.temporary, 'other', 30);
		await removeOldRuns(system);
		expect(readdirSync(system.temporary).sort()).toEqual(['graspmark-run-new', 'graspmark-start-old', 'other']);
	});

	test('at the start, a folder that cannot go does not keep the others', async () => {
		const { system } = standInSystem(top, []);
		for (const name of ['a', 'b', 'c']) folderOf(system.temporary, `graspmark-run-${name}`, 8);
		const remove = async (path: string) => {
			if (path.endsWith('b')) throw new Error(path);
			await system.remove(path);
		};
		await removeOldRuns({ ...system, remove });
		expect(readdirSync(system.temporary)).toEqual(['graspmark-run-b']);
		await removeOldRuns({ ...system, temporary: join(top, 'gone') });
	});
});
