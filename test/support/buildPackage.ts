/**
 * Builds the `.vsix` with `npm run package`, which is also the only webpack build of a test run,
 * and records the files, the versions and the licence files in it.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	OUT,
	PACKAGE_BRIDGE_LICENCES_PATH,
	PACKAGE_FILES_PATH,
	PACKAGE_LICENCES_PATH,
	PACKAGE_PATH,
	PACKAGE_VERSIONS_PATH,
	ROOT,
	ROOT_PACKAGE_JSON,
} from './paths.ts';

export interface PackageVersions {
	/** In `extension/package.json` of the package. */
	packageJson: string;
	/** In `extension.vsixmanifest` of the package. */
	manifest: string | undefined;
	/** The project's own `package.json` has the same bytes as before the build. */
	sourceUnchanged: boolean;
}

function run(command: string, args: string[], shell: boolean): string {
	const result = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', shell, maxBuffer: 10_000_000 });
	if (result.status !== 0) {
		throw new Error(`${command} failed:\n${result.stdout}${result.stderr}`);
	}
	return result.stdout;
}

export function buildPackage(): void {
	// Old results must never pass for new ones.
	rmSync(PACKAGE_PATH, { force: true });
	rmSync(PACKAGE_FILES_PATH, { force: true });
	rmSync(PACKAGE_VERSIONS_PATH, { force: true });
	rmSync(PACKAGE_LICENCES_PATH, { force: true });
	rmSync(PACKAGE_BRIDGE_LICENCES_PATH, { force: true });
	rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
	mkdirSync(OUT, { recursive: true });
	const sourceBefore = readFileSync(ROOT_PACKAGE_JSON);
	// One string, because `npm` is a script file on Windows and needs a shell.
	run(`npm run package -- --out "${PACKAGE_PATH}"`, [], true);
	// A `.vsix` is a zip file, which the `tar` of Windows can list.
	const tar = join(process.env.SystemRoot!, 'System32', 'tar.exe');
	const files = run(tar, ['-tf', PACKAGE_PATH], false).split(/\r?\n/).filter(Boolean);
	writeFileSync(PACKAGE_FILES_PATH, `${JSON.stringify(files, null, '\t')}\n`);

	writeFileSync(PACKAGE_LICENCES_PATH, run(tar, ['-xOf', PACKAGE_PATH, 'extension/dist/editor.LICENSE.txt'], false));
	writeFileSync(PACKAGE_BRIDGE_LICENCES_PATH, run(tar, ['-xOf', PACKAGE_PATH, 'extension/dist/bridge.LICENSE.txt'], false));

	const packaged = run(tar, ['-xOf', PACKAGE_PATH, 'extension/package.json'], false);
	const manifest = run(tar, ['-xOf', PACKAGE_PATH, 'extension.vsixmanifest'], false);
	const versions: PackageVersions = {
		packageJson: (JSON.parse(packaged) as { version: string }).version,
		manifest: /<Identity\b[^>]*\bVersion="([^"]*)"/.exec(manifest)?.[1],
		sourceUnchanged: readFileSync(ROOT_PACKAGE_JSON).equals(sourceBefore),
	};
	writeFileSync(PACKAGE_VERSIONS_PATH, `${JSON.stringify(versions, null, '\t')}\n`);
}
