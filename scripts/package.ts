/**
 * Builds the `.vsix` with the version of the newest pull request. Its arguments go to `vsce`,
 * e.g. `npm run package -- --out <path>`.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packageVersion, readMarkerNames } from './packageVersion.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function buildPackage(vsceArguments: string[]): number {
	const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string };
	const version = packageVersion(manifest.version, readMarkerNames(join(ROOT, '.version')));
	// Started with Node itself: `node_modules/.bin/vsce.cmd` cannot run without a shell.
	const vsce = join(ROOT, 'node_modules', '@vscode', 'vsce', 'vsce');
	const result = spawnSync(
		process.execPath,
		[
			vsce,
			'package',
			version,
			'--no-update-package-json',
			'--no-dependencies',
			'--allow-missing-repository',
			...vsceArguments,
		],
		{ cwd: ROOT, stdio: 'inherit' },
	);
	if (result.error) throw result.error;
	// No exit code means that it was stopped, which must not count as success.
	return result.status ?? 1;
}

try {
	process.exitCode = buildPackage(process.argv.slice(2));
} catch (error) {
	console.error(`No package was built. ${(error as Error).message}`);
	process.exitCode = 1;
}
