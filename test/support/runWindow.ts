/** Stand-ins for VS Code and for the computer, for the steps of a run (`src/runScript.ts`). */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { type RunSystem, type RunTerminal, type RunWindow, type TerminalStart, thisSystem } from '../../src/runScript.ts';

/** A terminal that starts no program and notes what it is asked for. */
class NotedTerminal implements RunTerminal {
	/** What reached the terminal, in this order: "shown", "focus", and each line with its way. */
	readonly asked: string[] = [];
	private integrated: Parameters<RunTerminal['onShellIntegration']>[0][] = [];
	private closed: (() => void)[] = [];

	constructor(readonly start: TerminalStart) {}

	show = (takesFocus: boolean) => void this.asked.push(takesFocus ? 'focus' : 'shown');
	type = (line: string) => void this.asked.push(`typed: ${line}`);
	onShellIntegration = (listener: (typeof this.integrated)[number]) => void this.integrated.push(listener);
	onClose = (listener: () => void) => void this.closed.push(listener);

	/** The event of the shell integration. */
	integrate(): void {
		for (const listener of this.integrated) listener((line) => void this.asked.push(`integration: ${line}`));
	}

	close(): void {
		for (const listener of this.closed) listener();
	}

	/** The lines that went out, without their way. */
	lines = () => this.asked.filter((what) => what.includes(': ')).map((what) => what.slice(what.indexOf(': ') + 2));
}

interface Vs {
	isTrusted?: boolean;
	/** The folders of the workspace. */
	workspace?: string[];
	/** What the Git extension says. An error stands for one that fails. */
	git?: string | Error;
}

export function standInWindow({ isTrusted = true, workspace = [], git }: Vs = {}) {
	const messages: string[] = [];
	const terminals: NotedTerminal[] = [];
	const window: RunWindow = {
		isTrusted: () => isTrusted,
		workspaceFolderOf: (path) => workspace.find((folder) => path.startsWith(folder + sep)),
		firstWorkspaceFolder: () => workspace[0],
		async gitProgram() {
			if (git instanceof Error) throw git;
			return git;
		},
		openTerminal(start) {
			terminals.push(new NotedTerminal(start));
			return terminals.at(-1)!;
		},
		warn: (message) => void messages.push(message),
	};
	return { window, messages, terminals };
}

/** Windows below the folder `top`, with these files as its programs. They are empty. */
export function standInSystem(top: string, programs: string[]) {
	const folder = (name: string) => join(top, name);
	for (const name of ['temporary', 'home', ...programs.map((program) => dirname(program))]) mkdirSync(folder(name), { recursive: true });
	for (const program of programs) writeFileSync(folder(program), '');
	const system: RunSystem = {
		...thisSystem(),
		platform: 'win32',
		temporary: folder('temporary'),
		home: folder('home'),
		environment: {
			PATH: ['System32', 'path'].map(folder).join(';'),
			SystemRoot: folder('Windows'),
			ComSpec: folder('System32\\cmd.exe'),
			ProgramFiles: folder('Program Files'),
			LOCALAPPDATA: folder('Local'),
		},
	};
	/** The files of the runs, with their contents. */
	const scripts = () =>
		readdirSync(system.temporary, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => ({ path: join(entry.parentPath, entry.name), text: readFileSync(join(entry.parentPath, entry.name), 'utf8') }));
	return { system, scripts, folder };
}

/** One of each shell, where the search finds it. */
export const ALL_PROGRAMS = ['path\\pwsh.exe', 'Program Files\\Git\\bin\\bash.exe', 'System32\\cmd.exe'];
