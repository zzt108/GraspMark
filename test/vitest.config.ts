import { configDefaults, defineConfig } from 'vitest/config';

const META_STEPS = 'features/steps/Meta.steps.ts';

export default defineConfig({
	test: {
		reporters: ['default', './support/knownFailureReporter.ts'],
		projects: [
			{
				// Needs neither VS Code nor a browser.
				test: {
					name: 'meta',
					include: ['catalog/**/*.test.ts', 'support/**/*.test.ts', META_STEPS],
				},
			},
			{
				// The product rules; VS Code is started once before them.
				test: {
					name: 'rules',
					include: ['features/steps/**/*.steps.ts', 'support/**/*.check.ts'],
					exclude: [...configDefaults.exclude, META_STEPS],
					globalSetup: './support/runProbe.ts',
				},
			},
		],
	},
});
