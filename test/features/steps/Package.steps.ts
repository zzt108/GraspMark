import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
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
	});

	registerAllScenarios(feature, Rule);
});
