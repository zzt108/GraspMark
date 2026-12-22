import { readFileSync } from 'node:fs';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { registerAllScenarios } from '../../support/allScenarios';
import { PACKAGE_FILES_PATH } from '../../support/paths';

const feature = await loadFeature('features/Package.feature');

let files: string[];

describeFeature(feature, ({ Rule, defineSteps }) => {
	defineSteps(({ Given, Then }) => {
		Given('the package built by {string}', () => {
			files = JSON.parse(readFileSync(PACKAGE_FILES_PATH, 'utf8')) as string[];
		});
		Then('it contains exactly these files', (_ctx, table: { file: string }[]) => {
			expect([...files].sort()).toEqual(table.map((row) => row.file).sort());
		});
	});

	registerAllScenarios(feature, Rule);
});
