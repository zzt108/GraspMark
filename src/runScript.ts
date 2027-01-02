/**
 * The steps of running the script of a code block: check, find the program, write the file, open the terminal, start,
 * clean up. Knows no VS Code: an interface carries out what only VS Code can do. Somebody else may have written the
 * document, so everything is checked again here, and neither the script nor a path goes into a message or a log.
 */
import { promises } from 'fs';
import { homedir, tmpdir } from 'os';
import { posix, win32 } from 'path';
import type { MessageToPage } from './messages';
import { isEmptyScript, lineOfInvisibleSign, type Shell, shellOf } from './script';
import { scriptFile, startOf } from './scriptStart';

/** What a new terminal needs, with the shell that the user has chosen in VS Code. */
export interface UsualTerminalStart {
	name: string;
	folder: string;
	/** Else VS Code opens the terminal again after a restart, and a script of `cmd` runs once more without a click. */
	isTransient: true;
}

/** The same with a shell of its own. */
export interface TerminalStart extends UsualTerminalStart {
	/** The full path of the shell. */
	program: string;
	/** One string and no list: VS Code passes it on to the program on Windows as it is. */
	arguments?: string;
}

export interface RunTerminal {
	show(takesFocus: boolean): void;
	/** Types the line and presses Enter. */
	type(line: string): void;
	/** Each report of the shell integration for this terminal. `execute` sends a line through it. */
	onShellIntegration(listener: (execute: (line: string) => void) => void): void;
	onClose(listener: () => void): void;
}

/** What VS Code does for a run. */
export interface RunWindow {
	isTrusted(): boolean;
	/** The folder of the workspace that holds this path, or nothing. */
	workspaceFolderOf(path: string): string | undefined;
	firstWorkspaceFolder(): string | undefined;
	/** The full path of the program `git` that the Git extension uses. Nothing, or an error, if there is none. */
	gitProgram(): Promise<string | undefined>;
	/** The listeners are added directly after it, so no report may come before it has returned. */
	openTerminal(start: TerminalStart): RunTerminal;
	warn(message: string): void;
}

/** The computer on which the scripts run. */
export interface RunSystem {
	platform: string;
	environment: NodeJS.ProcessEnv;
	/** The folder for temporary files. */
	temporary: string;
	/** The folder of the user. */
	home: string;
	/** Deletes a folder with all that is in it. */
	remove(folder: string): Promise<void>;
}

/** What the page sends. */
export interface RunRequest {
	language: unknown;
	text: unknown;
}

const FOLDER_START = 'graspmark-run-';
const WAIT_FOR_INTEGRATION_MS = 3000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const pathsOf = (platform: string) => (platform === 'win32' ? win32 : posix);

function remove(folder: string): Promise<void> {
	// The types of Node 12, which this project uses, do not know it.
	const { rm } = promises as unknown as { rm(path: string, options: Record<string, unknown>): Promise<void> };
	// Again after a moment: Windows keeps the file of a script that is just ending.
	return rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

export function thisSystem(): RunSystem {
	return { platform: process.platform, environment: process.env, temporary: tmpdir(), home: homedir(), remove };
}

/** The name of a shell for the user. */
export function shellName(shell: Shell, platform: string): string {
	const bash = platform === 'win32' ? 'Git Bash' : 'Bash';
	return { powershell: 'PowerShell', bash, cmd: 'cmd' }[shell];
}

/** The folder in which the scripts of a document run. `document` is its path; an untitled one has none. */
export function runFolder(
	window: Pick<RunWindow, 'workspaceFolderOf' | 'firstWorkspaceFolder'>,
	{ platform, home }: Pick<RunSystem, 'platform' | 'home'>,
	document: string | undefined
): string {
	if (document === undefined) return window.firstWorkspaceFolder() ?? home;
	return window.workspaceFolderOf(document) ?? pathsOf(platform).dirname(document);
}

/** Tells the page how the scripts of a document would run now. The programs are only looked for at a run. */
export function runPlace(
	window: Pick<RunWindow, 'workspaceFolderOf' | 'firstWorkspaceFolder'>,
	system: Pick<RunSystem, 'platform' | 'home'>,
	document: string | undefined
): MessageToPage {
	const { platform } = system;
	const shells: Shell[] = platform === 'win32' ? ['powershell', 'bash', 'cmd'] : ['powershell', 'bash'];
	return {
		type: 'runPlace',
		shells: Object.fromEntries(shells.map((shell) => [shell, shellName(shell, platform)])),
		// VS Code writes the letter of a drive small, Windows does not.
		folder: runFolder(window, system, document).replace(/^[a-z]:/, (drive) => drive.toUpperCase()),
	};
}

/** Any other path depends on the folder in which VS Code was started, so somebody else could put a program there. */
const isFullPath = (path: string, platform: string) => (platform === 'win32' ? /^[a-z]:[\\/]/i : /^\//).test(path);

/** The first of these paths that is there and is no folder. `lstat`, because only it sees an alias of the Microsoft Store. */
async function firstProgram(paths: string[], platform: string): Promise<string | undefined> {
	for (const path of paths) {
		if (!isFullPath(path, platform)) continue;
		try {
			if (!(await promises.lstat(path)).isDirectory()) return path;
		} catch {
			// It is not there.
		}
	}
	return undefined;
}

/** The places of a program in the folders of `PATH`. */
function inPath(name: string, { platform, environment }: RunSystem): string[] {
	const { delimiter, join } = pathsOf(platform);
	return (environment.PATH ?? '').split(delimiter).map((folder) => join(folder, name));
}

/** The main folder of Git for Windows, from the path of its program. `usr\bin\bash.exe` would not find Git's programs. */
const mainFolderOfGit = (program: string) =>
	/^(.+?)\\(?:cmd|bin|usr\\bin|(?:mingw|ucrt|clang)[^\\]*\\(?:bin|libexec\\git-core))\\git\.exe$/i.exec(win32.normalize(program))?.[1];

/** Never the `bash.exe` of a folder in `PATH`: that can be the one of WSL. */
async function gitBash(window: RunWindow, { environment }: RunSystem): Promise<string | undefined> {
	let git: string | undefined;
	try {
		git = await window.gitProgram();
	} catch {
		// The usual folders are left.
	}
	const { ProgramFiles, ProgramW6432, LOCALAPPDATA } = environment;
	const usual = [ProgramW6432, ProgramFiles, environment['ProgramFiles(x86)'], LOCALAPPDATA && `${LOCALAPPDATA}\\Programs`];
	const folders = [git && mainFolderOfGit(git), ...usual.map((folder) => folder && `${folder}\\Git`)];
	return firstProgram(
		folders.map((folder) => `${folder}\\bin\\bash.exe`),
		'win32'
	);
}

/** The full path of the shell, or nothing if this computer has none. */
async function programOf(shell: Shell, window: RunWindow, system: RunSystem): Promise<string | undefined> {
	if (system.platform !== 'win32') {
		return shell === 'cmd' ? undefined : firstProgram(inPath(shell === 'bash' ? 'bash' : 'pwsh', system), system.platform);
	}
	if (shell === 'bash') return gitBash(window, system);
	// What is not set gives no full path, so it does not count.
	const { ComSpec = '', SystemRoot } = system.environment;
	const places =
		shell === 'cmd'
			? [ComSpec]
			: [...inPath('pwsh.exe', system), `${SystemRoot}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`];
	return firstProgram(places, 'win32');
}

/** Sends the line once: through the shell integration, or typed if that does not come in time. */
export function sendLine(terminal: RunTerminal, line: string): void {
	let isOver = false;
	const send = (way: (line: string) => void) => {
		if (isOver) return;
		end();
		// The script can ask something.
		terminal.show(true);
		way(line);
	};
	const timer = setTimeout(() => send((typed) => terminal.type(typed)), WAIT_FOR_INTEGRATION_MS);
	const end = () => {
		isOver = true;
		clearTimeout(timer);
	};
	terminal.onShellIntegration(send);
	terminal.onClose(end);
}

/** The error is not passed on, because it holds the path. What stays is tried again by `removeOldRuns`. */
async function cleanUp(folder: string, system: RunSystem): Promise<void> {
	try {
		await system.remove(folder);
	} catch {
		// See above.
	}
}

/** Writes the file and starts it in a new terminal. Returns whether that was possible. */
async function start(shell: Shell, text: string, program: string, folder: string, window: RunWindow, system: RunSystem): Promise<boolean> {
	const { join } = pathsOf(system.platform);
	let files: string | undefined;
	try {
		files = await promises.mkdtemp(join(system.temporary, FOLDER_START));
		const { name, content } = scriptFile(shell, text);
		const file = join(files, name);
		const how = startOf(shell, { program, folder, file });
		if (how) {
			await promises.writeFile(file, content);
			const args = how.arguments === undefined ? {} : { arguments: how.arguments };
			const terminal = window.openTerminal({ name: `Graspmark: ${shell}`, program, ...args, folder, isTransient: true });
			const own = files;
			terminal.onClose(() => void cleanUp(own, system));
			terminal.show(how.line === undefined);
			if (how.line !== undefined) sendLine(terminal, how.line);
			return true;
		}
	} catch {
		// Its text can hold the path.
	}
	if (files) await cleanUp(files, system);
	return false;
}

/**
 * Runs a script in a new terminal. `document` is the path of the document; an untitled one has none. Never fails: VS
 * Code would log the error with a path in it.
 */
export async function runScript(
	window: RunWindow,
	system: RunSystem,
	{ language, text }: RunRequest,
	document: string | undefined
): Promise<void> {
	if (!window.isTrusted() || typeof language !== 'string' || typeof text !== 'string') return;
	const shell = shellOf(language);
	if (!shell || isEmptyScript(text) || lineOfInvisibleSign(text) !== undefined) return;

	const program = await programOf(shell, window, system);
	if (!program) return window.warn(`Graspmark did not find ${shellName(shell, system.platform)}.`);
	const folder = runFolder(window, system, document);
	// It would run in the folder of Windows instead.
	if (shell === 'cmd' && /^[\\/]{2}/.test(folder)) return window.warn('cmd cannot run in a network folder.');
	if (!(await start(shell, text, program, folder, window, system))) window.warn('Graspmark could not start the script.');
}

/** Deletes what earlier runs have left. A folder that is younger than a week can belong to another window. */
export async function removeOldRuns(system: RunSystem): Promise<void> {
	const { join } = pathsOf(system.platform);
	const names = await promises.readdir(system.temporary).catch((): string[] => []);
	await Promise.all(
		names
			.filter((name) => name.startsWith(FOLDER_START))
			.map(async (name) => {
				const folder = join(system.temporary, name);
				const age = await promises.lstat(folder).then(({ mtimeMs }) => Date.now() - mtimeMs, () => 0);
				if (age > WEEK_MS) await cleanUp(folder, system);
			})
	);
}
