import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { buildEditor, buildEditorIfOutdated } from '../../../scripts/editorBuild.ts';
import { packageVersion, readMarkerNames } from '../../../scripts/packageVersion.ts';
import { registerAllScenarios } from '../../support/allScenarios';
import type { PackageVersions } from '../../support/buildPackage';
import {
	MARKERS_FOLDER,
	PACKAGE_FILES_PATH,
	PACKAGE_VERSIONS_PATH,
	ROOT_PACKAGE_JSON,
} from '../../support/paths';

const feature = await loadFeature('features/Package.feature');

let files: string[];
let versions: PackageVersions;
let folder: string | undefined;
let baseVersion: string;
let version: string | undefined;
let error: string | undefined;

/** Creates `.version` in a new temporary folder and returns its path. */
function createMarkers(entries: string): string {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-version-'));
	const markers = join(folder, '.version');
	if (entries === 'no folder') return markers;
	if (entries === 'a file') {
		writeFileSync(markers, '');
		return markers;
	}
	mkdirSync(markers);
	if (entries === 'empty folder') return markers;
	for (const entry of entries.split(', ')) {
		if (entry.endsWith('/')) mkdirSync(join(markers, entry));
		else writeFileSync(join(markers, entry), '');
	}
	return markers;
}

let builds: number;

function write(file: string, content: string): void {
	mkdirSync(dirname(join(folder!, file)), { recursive: true });
	writeFileSync(join(folder!, file), content);
}

/** Stands in for esbuild. */
async function bundle(): Promise<void> {
	builds++;
	write('dist/editor.js', '');
	write('dist/editor.css', '');
}

/** A project with what the editor build reads, in a new temporary folder, and its first build. */
async function createBuiltEditor(): Promise<void> {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-editor-'));
	write('package.json', JSON.stringify({ devDependencies: { '@codemirror/view': '1.2.3' } }));
	write('node_modules/@codemirror/view/package.json', JSON.stringify({ version: '1.2.3' }));
	for (const file of [
		'package-lock.json',
		'node_modules/.package-lock.json',
		'src/editor/editor.js',
		'src/outsideChange.ts',
		'src/pageText.ts',
		'src/textChange.ts',
		'scripts/buildEditor.ts',
		'scripts/editorBuild.ts',
	]) {
		write(file, 'first\n');
	}
	await buildEditor({ root: folder, bundle });
}

async function change(what: string): Promise<void> {
	const add = (file: string) => appendFileSync(join(folder!, file), 'second\n');
	switch (what) {
		case 'no editor file':
			rmSync(join(folder!, 'dist/editor.js'));
			rmSync(join(folder!, 'dist/editor.css'));
			break;
		case 'a source file changed':
			add('src/editor/editor.js');
			break;
		case 'src/outsideChange.ts changed':
		case 'src/pageText.ts changed':
		case 'src/textChange.ts changed':
		case 'package-lock.json changed':
		case 'node_modules/.package-lock.json changed':
			add(what.replace(' changed', ''));
			break;
		case 'the last build was interrupted': {
			const interrupted = async () => {
				await bundle();
				throw new Error('interrupted');
			};
			await expect(buildEditor({ root: folder!, bundle: interrupted })).rejects.toThrow('interrupted');
			break;
		}
		case 'another version of an editor package is installed':
			write('node_modules/@codemirror/view/package.json', JSON.stringify({ version: '1.2.4' }));
			add('node_modules/.package-lock.json');
			break;
		case 'nothing changed':
			break;
		default:
			throw new Error(`Unknown change "${what}"`);
	}
}

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	let markers: string;

	AfterEachScenario(() => {
		if (folder) rmSync(folder, { recursive: true, force: true });
		folder = version = error = undefined;
	});

	defineSteps(({ Given, When, Then, And }) => {
		Given('the package built by {string}', () => {
			files = JSON.parse(readFileSync(PACKAGE_FILES_PATH, 'utf8')) as string[];
			versions = JSON.parse(readFileSync(PACKAGE_VERSIONS_PATH, 'utf8')) as PackageVersions;
		});
		Then('it contains exactly these files', (_ctx, table: { file: string }[]) => {
			expect([...files].sort()).toEqual(table.map((row) => row.file).sort());
		});

		And('".version" holds at least one pull request', () => {
			// Without one the version would be right even if the markers were ignored.
			expect(readMarkerNames(MARKERS_FOLDER)).not.toHaveLength(0);
		});
		Then('both version numbers in the package are the one worked out from ".version"', () => {
			const source = JSON.parse(readFileSync(ROOT_PACKAGE_JSON, 'utf8')) as { version: string };
			const expected = packageVersion(source.version, readMarkerNames(MARKERS_FOLDER));
			expect(versions.packageJson).toBe(expected);
			expect(versions.manifest).toBe(expected);
		});
		And('building it did not change "package.json"', () => {
			expect(versions.sourceUnchanged).toBe(true);
		});

		Given('"package.json" says version {string}', (_ctx, text: string) => {
			baseVersion = text;
		});
		And('".version" is {string}', (_ctx, entries: string) => {
			markers = createMarkers(entries);
		});
		When('the package version is worked out', () => {
			try {
				version = packageVersion(baseVersion, readMarkerNames(markers));
			} catch (caught) {
				error = (caught as Error).message;
			}
		});
		Then('the version is {string}', (_ctx, expected: string) => {
			expect(error).toBeUndefined();
			expect(version).toBe(expected);
		});
		Then('there is no version, and the error names each of {string}', (_ctx, named: string) => {
			expect(version).toBeUndefined();
			for (const name of named.split(', ')) {
				// Quoted, so that "pr7" is not found inside another name.
				expect(error).toMatch(new RegExp(`['"\\\\/]${name.replaceAll('.', '\\.')}['"]`));
			}
		});

		Given('an editor that was built', createBuiltEditor);
		And('since then: {string}', async (_ctx, what: string) => {
			await change(what);
			builds = 0;
		});
		When('the editor is built if needed', async () => {
			try {
				await buildEditorIfOutdated({ root: folder!, bundle });
			} catch (caught) {
				error = (caught as Error).message;
			}
		});
		Then('it was built: {string}', (_ctx, built: string) => {
			expect(builds).toBe(built === 'yes' ? 1 : 0);
		});
		And('the build failed with an error that names {string}', (_ctx, named: string) => {
			expect(error).toContain(named);
		});
	});

	registerAllScenarios(feature, Rule);
});
