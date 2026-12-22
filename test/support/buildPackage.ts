/**
 * Builds the `.vsix` with `npm run package`, which is also the only webpack build of a test run,
 * and lists the files in it.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, PACKAGE_FILES_PATH, PACKAGE_PATH, ROOT } from './paths.ts';

function run(command: string, args: string[], shell: boolean): string {
	const result = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', shell });
	if (result.status !== 0) {
		throw new Error(`${command} failed:\n${result.stdout}${result.stderr}`);
	}
	return result.stdout;
}

export function buildPackage(): void {
	// Old results must never pass for new ones.
	rmSync(PACKAGE_PATH, { force: true });
	rmSync(PACKAGE_FILES_PATH, { force: true });
	rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
	mkdirSync(OUT, { recursive: true });
	// One string, because `npm` is a script file on Windows and needs a shell.
	run(`npm run package -- --out "${PACKAGE_PATH}"`, [], true);
	// A `.vsix` is a zip file, which the `tar` of Windows can list.
	const tar = join(process.env.SystemRoot!, 'System32', 'tar.exe');
	const files = run(tar, ['-tf', PACKAGE_PATH], false).split(/\r?\n/).filter(Boolean);
	writeFileSync(PACKAGE_FILES_PATH, `${JSON.stringify(files, null, '\t')}\n`);
}
