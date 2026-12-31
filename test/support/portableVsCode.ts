/**
 * How the tests start their copy of VS Code: in portable mode. Without it VS Code makes itself the
 * program that opens the `vscode://` links of Windows, in place of the user's own.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** VS Code deletes this variable at its start when it does not run in portable mode. */
export const PORTABLE_VARIABLE = 'VSCODE_PORTABLE';

export interface PortableVsCode {
	/** For the start of VS Code and of its command line. */
	env: Record<string, string>;
	args: string[];
}

/**
 * The shells of the terminals get a home folder of their own. Else what the tests run there would go into the user's
 * history of commands: Git Bash finds it through `HOME`, PowerShell through `USERPROFILE`.
 */
function ownHome(folder: string): Record<string, unknown> {
	const home = join(folder, 'home');
	// PowerShell keeps its history there, but only if the folder exists.
	mkdirSync(join(home, 'AppData', 'Roaming'), { recursive: true });
	return { 'terminal.integrated.env.windows': { HOME: home, USERPROFILE: home } };
}

/** Where the windows of the test copy tell the bridge how to reach them, in place of `~/.graspmark`. */
export const graspmarkHome = (folder: string) => join(folder, 'graspmark');

/** Makes the folder, because VS Code is only portable when it exists. */
export function portableVsCode(folder: string, settings: Record<string, unknown> = {}): PortableVsCode {
	const userData = join(folder, 'user-data');
	const user = join(userData, 'User');
	mkdirSync(user, { recursive: true });
	// Silent: a test copy would play on the user's computer, also from a hidden desktop.
	const silent = { 'graspmark.questions.sound': 'off' };
	writeFileSync(join(user, 'settings.json'), JSON.stringify({ ...silent, ...ownHome(folder), ...settings }));
	// VS Code then uses it as its folder for temporary files, also for the files of scripts.
	mkdirSync(join(folder, 'tmp'), { recursive: true });
	const env = { ...process.env, [PORTABLE_VARIABLE]: folder } as Record<string, string>;
	// Set when the tests are started from another Electron app.
	delete env.ELECTRON_RUN_AS_NODE;
	// Claude Code sets it. With it, `cmd` does not look for a program in the project folder first, as it does for the user.
	delete env.NoDefaultCurrentDirectoryInExePath;
	// Else the extension of a test copy would look into the projects of the user.
	env.CLAUDE_CONFIG_DIR = join(folder, 'claude');
	mkdirSync(env.CLAUDE_CONFIG_DIR, { recursive: true });
	// Else a bridge of the user would find the test copy, and could open a page there.
	env.GRASPMARK_HOME = graspmarkHome(folder);
	return {
		env,
		args: [
			`--extensions-dir=${join(folder, 'extensions')}`,
			// Portable mode ignores it. Without that mode, it keeps VS Code away from the user's own profile.
			`--user-data-dir=${userData}`,
		],
	};
}
