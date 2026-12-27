import { matchesGlob } from 'node:path';
import { expect, it } from 'vitest';
import { loadFeatures } from '../catalog/repoFiles.ts';
import config from '../vitest.config.ts';
import { PART_VARIABLE, PARTS } from './parts.ts';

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
			const parts = projects.filter(({ name }) => name.split('-')[0] === kind).map(({ env }) => env?.[PART_VARIABLE]);
			expect([[undefined], Array.from({ length: PARTS }, (_part, part) => String(part))]).toContainEqual(parts);
		}
	},
);
