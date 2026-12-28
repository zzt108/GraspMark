/**
 * The file that a script is written into, and what starts it in a terminal. The file always runs as a program of its
 * own, so an `exit` ends only the script and the terminal stays open. Knows no VS Code.
 */
import type { Shell } from './script';

export interface ScriptFile {
	name: string;
	content: string;
}

export interface ScriptPaths {
	/** The shell, with its full path. */
	program: string;
	/** Where the script runs. */
	folder: string;
	/** The file of the script. */
	file: string;
}

/** `arguments` go to the shell of the terminal as one string. A `line` is typed into the terminal instead. */
export type ScriptStart = { arguments: string; line?: undefined } | { line: string; arguments?: undefined };

/** So that accents are right. With the full path: `cmd` looks for a bare name in the project folder first. */
const UTF8_IN_CMD = '@"%SystemRoot%\\System32\\chcp.com" 65001 >nul';

export function scriptFile(shell: Shell, text: string): ScriptFile {
	const lines = text.split(/\r?\n/);
	if (shell === 'bash') return { name: 'script.sh', content: lines.join('\n') };
	if (shell === 'cmd') return { name: 'script.cmd', content: [UTF8_IN_CMD, ...lines].join('\r\n') };
	// Without the sign at the start, Windows PowerShell reads the file in the old code page.
	return { name: 'script.ps1', content: `\uFEFF${lines.join('\r\n')}` };
}

/** PowerShell ends a text at any of these apostrophes, so the name of a folder could run a command. */
const inPowerShell = (path: string) => `'${path.replace(/['‘’‚‛]/g, '$&$&')}'`;

const inBash = (path: string) => `'${path.replace(/'/g, "'\\''")}'`;

/** Nothing if a path has a sign with which the shell would start something else. */
export function startOf(shell: Shell, { program, folder, file }: ScriptPaths): ScriptStart | undefined {
	// In a terminal, a control sign is a key such as Enter. Windows allows none in a name.
	if (/\p{Cc}/u.test(program + folder + file)) return undefined;
	if (shell === 'cmd') {
		// Both ends of a pair stand for a variable, also between quotes.
		if (/%.*%/.test(program + file)) return undefined;
		// `/s` takes the outer quotes away. The first `cmd` keeps those with `^` for the second one.
		return { arguments: `/d /s /k ""${program}" /d /s /c ^""${file}"^""` };
	}
	// The folder again: the profile of the user can have changed it.
	if (shell === 'bash') return { line: `cd ${inBash(folder)} && ${inBash(program)} ${inBash(file)}` };
	const toFolder = `Set-Location -LiteralPath ${inPowerShell(folder)} -ErrorAction Stop; `;
	// Windows PowerShell does not start in a folder with a pair of brackets, but in its own one. So it goes there itself.
	const what = /\[.*\]/.test(folder)
		? `-Command ${inPowerShell(`${toFolder}& ${inPowerShell(file)}`)}`
		: `-File ${inPowerShell(file)}`;
	return { line: `${toFolder}& ${inPowerShell(program)} -NoProfile -ExecutionPolicy Bypass ${what}` };
}
