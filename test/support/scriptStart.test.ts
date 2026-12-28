/** The file of a script and its start. The shells really start here, in folders whose names look like commands. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Shell } from '../../src/script.ts';
import { scriptFile, startOf } from '../../src/scriptStart.ts';

describe('the content of the file', () => {
	test.each<[Shell, string, string]>([
		['powershell', 'script.ps1', '\ufeffone\r\n\r\ntwo é'],
		['bash', 'script.sh', 'one\n\ntwo é'],
		['cmd', 'script.cmd', '@"%SystemRoot%\\System32\\chcp.com" 65001 >nul\r\none\r\n\r\ntwo é'],
	])('%s, whatever line ends the text has', (shell, name, content) => {
		for (const text of ['one\n\ntwo é', 'one\r\n\r\ntwo é']) expect(scriptFile(shell, text)).toEqual({ name, content });
	});
});

describe('the start', () => {
	const paths = { program: "C:\\it's\\a.exe", folder: 'C:\\x’y', file: "C:\\a & b\\‘s'" };

	test('PowerShell: every kind of apostrophe is doubled', () => {
		expect(startOf('powershell', paths)).toEqual({
			line:
				"Set-Location -LiteralPath 'C:\\x’’y' -ErrorAction Stop; " +
				"& 'C:\\it''s\\a.exe' -NoProfile -ExecutionPolicy Bypass -File 'C:\\a & b\\‘‘s'''",
		});
		expect(startOf('powershell', { ...paths, folder: "'‘’‚‛" })?.line).toContain("-LiteralPath '''‘‘’’‚‚‛‛' ");
	});

	test('PowerShell: in a folder with a "[", the second one goes there itself', () => {
		expect(startOf('powershell', { program: 'C:\\a.exe', folder: 'C:\\[x] y’', file: 'C:\\s.ps1' })).toEqual({
			line:
				"Set-Location -LiteralPath 'C:\\[x] y’’' -ErrorAction Stop; " +
				"& 'C:\\a.exe' -NoProfile -ExecutionPolicy Bypass -Command " +
				"'Set-Location -LiteralPath ''C:\\[x] y’’’’'' -ErrorAction Stop; & ''C:\\s.ps1'''",
		});
		for (const folder of ['C:\\a[b', 'C:\\a]b[']) expect(startOf('powershell', { ...paths, folder })?.line, folder).toContain(' -Command ');
		expect(startOf('powershell', { ...paths, folder: 'C:\\a]b' })?.line).toContain(' -File ');
	});

	test('Bash: only the plain apostrophe ends a text', () => {
		expect(startOf('bash', paths)).toEqual({
			line: "cd 'C:\\x’y' && 'C:\\it'\\''s\\a.exe' 'C:\\a & b\\‘s'\\'''",
		});
	});

	test('cmd: arguments for the terminal, and nothing to type', () => {
		expect(startOf('cmd', { ...paths, program: 'C:\\cmd.exe' })).toEqual({
			arguments: '/d /s /k ""C:\\cmd.exe" /d /s /c ^""C:\\a & b\\‘s\'"^""',
		});
	});

	test('cmd: no start with a pair of "%" in the path, but with a single one', () => {
		expect(startOf('cmd', { ...paths, file: 'C:\\%TEMP%\\s.cmd' })).toBeUndefined();
		expect(startOf('cmd', { ...paths, file: 'C:\\100% sure\\s.cmd' })).toBeDefined();
	});

	test.each<Shell>(['powershell', 'bash', 'cmd'])('%s: no start with a control sign in a path', (shell) => {
		// In a terminal, it is a key such as Ctrl+C or Enter. Only other systems allow it in a name.
		for (const name of ['program', 'folder', 'file']) {
			expect(startOf(shell, { ...paths, [name]: '/a\x03b' }), name).toBeUndefined();
		}
	});
});

const { ProgramFiles = '', SystemRoot = '', ComSpec = '' } = process.env;

/** By their paths, as in `questionScripts.ts`. */
const PROGRAMS = {
	pwsh: join(ProgramFiles, 'PowerShell', '7', 'pwsh.exe'),
	'Windows PowerShell': join(SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
	'Git Bash': join(ProgramFiles, 'Git', 'bin', 'bash.exe'),
	cmd: ComSpec,
};

/** Each has several lines, an empty line in an `if`, letters with accents, also in the name of its file, and `exit 3`. */
const SCRIPTS: Record<Shell, string> = {
	powershell: `if ($true) {
	$name = 'őű.txt'

	[IO.File]::WriteAllText("$PWD/$name", 'árvíztűrő ⚠')
}
exit 3`,
	bash: `if true; then
	name='őű.txt'

	printf %s 'árvíztűrő ⚠' > "$name"
fi
exit 3`,
	cmd: `@echo off
if 1==1 (
	>őű.txt echo árvíztűrő

	>>őű.txt echo ⚠
)
exit 3`,
};

/** Signs that mean something to one of the shells. For PowerShell the middle is a command if `’` stays as it is. */
const ODD = "it's x’; ni INJECTED; ‘ a & b (c) 5% ^e $HOME `f` !g ‚h‛";
const BRACKETS = `${ODD} [d]`;
const OPEN_BRACKET = 'my [draft project';

describe.concurrent('the shells run the whole script in the folder, and stay open', () => {
	let top: string;

	beforeAll(() => {
		top = mkdtempSync(join(tmpdir(), 'graspmark-start-'));
	});
	afterAll(() => rmSync(top, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

	/** Starts a program as the terminal of VS Code does, and returns what it writes until its end. */
	function outputOf(program: string, args: string[], cwd: string, input: string, home: string): Promise<string> {
		const env: NodeJS.ProcessEnv = { ...process.env, HOME: home };
		// Claude Code sets it. With it, `cmd` does not look into the project folder first, as it does for the user.
		for (const name of Object.keys(env)) {
			if (name.toLowerCase() === 'nodefaultcurrentdirectoryinexepath') delete env[name];
		}
		return new Promise((resolve, reject) => {
			// Hidden, it has a console of its own. Else `chcp` would change the one in which the tests run.
			const started = spawn(program, args, { cwd, env, windowsHide: true, windowsVerbatimArguments: program === ComSpec });
			let output = '';
			for (const stream of [started.stdout, started.stderr]) stream.on('data', (part) => (output += part));
			started.on('error', reject);
			started.on('close', () => resolve(output));
			started.stdin.end(input);
		});
	}

	test.each<[keyof typeof PROGRAMS, Shell, string]>([
		['pwsh', 'powershell', ODD],
		['pwsh', 'powershell', BRACKETS],
		['Windows PowerShell', 'powershell', ODD],
		['Windows PowerShell', 'powershell', BRACKETS],
		['Windows PowerShell', 'powershell', OPEN_BRACKET],
		['Git Bash', 'bash', BRACKETS],
		['cmd', 'cmd', BRACKETS],
	])('%s, %s in "%s"', async (name, shell, folderName) => {
		const program = PROGRAMS[name];
		const own = mkdtempSync(join(top, `${shell}-`));
		// The file always has the brackets: what differs is the folder in which the shell starts.
		const [project, temporary, elsewhere] = Object.entries({ project: folderName, temporary: BRACKETS, elsewhere: ODD })
			.map(([kind, name]) => join(own, kind, name));
		for (const folder of [project, temporary, elsewhere]) mkdirSync(folder, { recursive: true });
		// Somebody else can have put it into the project.
		writeFileSync(join(project, 'chcp.cmd'), '@echo planted>planted.txt\r\n');

		const script = scriptFile(shell, SCRIPTS[shell]);
		const file = join(temporary, script.name);
		writeFileSync(file, script.content);
		const start = startOf(shell, { program, folder: project, file });
		expect(start).toBeDefined();

		let output: string;
		if (start!.arguments !== undefined) {
			output = await outputOf(program, [start!.arguments], project, 'echo still open\r\n', own);
		} else if (shell === 'bash') {
			// The shell stands in another folder, as after a profile that goes there.
			output = await outputOf(program, [], elsewhere, `${start!.line}\necho still open\n`, own);
		} else {
			// Not through the input: Windows PowerShell reads it in the old code page. This also leaves the history alone.
			const line = Buffer.from(`${start!.line}; 'still open'`, 'utf16le').toString('base64');
			output = await outputOf(program, ['-NoProfile', '-NonInteractive', '-EncodedCommand', line], elsewhere, '', own);
		}

		const written = join(project, 'őű.txt');
		expect(existsSync(written), output).toBe(true);
		expect(readFileSync(written, 'utf8')).toBe(shell === 'cmd' ? 'árvíztűrő\r\n⚠\r\n' : 'árvíztűrő ⚠');
		expect(output).toContain('still open');
		// Neither `chcp.cmd` nor a part of the name of the folder ran.
		expect(readdirSync(project)).toEqual(['chcp.cmd', 'őű.txt']);
		expect(readdirSync(elsewhere)).toEqual([]);
		expect(readdirSync(temporary)).toEqual([script.name]);
	}, 30_000);
});
