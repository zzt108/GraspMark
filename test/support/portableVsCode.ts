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

/** Makes the folder, because VS Code is only portable when it exists. */
export function portableVsCode(folder: string, settings: Record<string, unknown> = {}): PortableVsCode {
	const userData = join(folder, 'user-data');
	const user = join(userData, 'User');
	mkdirSync(user, { recursive: true });
	writeFileSync(join(user, 'settings.json'), JSON.stringify(settings));
	const env = { ...process.env, [PORTABLE_VARIABLE]: folder } as Record<string, string>;
	// Set when the tests are started from another Electron app.
	delete env.ELECTRON_RUN_AS_NODE;
	return {
		env,
		args: [
			`--extensions-dir=${join(folder, 'extensions')}`,
			// Portable mode ignores it. Without that mode, it keeps VS Code away from the user's own profile.
			`--user-data-dir=${userData}`,
		],
	};
}
