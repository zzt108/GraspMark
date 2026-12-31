import { readdirSync, readFileSync } from 'node:fs';
import { join, matchesGlob } from 'node:path';
import { expect, it } from 'vitest';
import { loadFeatures } from '../catalog/repoFiles.ts';
import config from '../vitest.config.ts';
import { PART_VARIABLE, partCount } from './parts.ts';
import { ROOT } from './paths.ts';

const STEPS_FOLDER = join(ROOT, 'test', 'features', 'steps');

interface Project {
	test: { name: string; include: string[]; exclude?: string[]; env?: Record<string, string> };
}

/** `leftOut.ts` sees only what ran, so not a file or a part that no project has. */
it.each(loadFeatures().map(({ relativePath }) => relativePath.replace('.feature', '')))(
	'every part of the steps of %s belongs to a project',
	(area) => {
		const file = `features/steps/${area}.steps.ts`;
		const has = (patterns: string[] = []) => patterns.some((pattern) => matchesGlob(file, pattern));
		const projects = (config.test!.projects as Project[])
			.map(({ test }) => test)
			.filter(({ include, exclude }) => has(include) && !has(exclude));
		const kinds = new Set(projects.map(({ name }) => name.split('-')[0]));
		expect([['meta'], ['skill'], ['page', 'rules']]).toContainEqual([...kinds]);
		for (const kind of kinds) {
			const ofKind = projects.filter(({ name }) => name.split('-')[0] === kind);
			const parts = ofKind.map(({ env }) => env?.[PART_VARIABLE]);
			const count = partCount(ofKind[0]!.name);
			expect([[undefined], Array.from({ length: count }, (_part, part) => `${part}/${count}`)]).toContainEqual(parts);
		}
	},
);

// A browser for each rule was about 200 in one slow run, and closing them took longer than Vitest waits.
it.each(readdirSync(STEPS_FOLDER))('%s does not close the browser after each rule', (file) => {
	expect(readFileSync(join(STEPS_FOLDER, file), 'utf8')).not.toContain('AfterAllScenarios(closeBrowser)');
});
