import { configDefaults, defineConfig } from 'vitest/config';

/** Their rules need neither VS Code nor a browser. */
const META_STEPS = ['features/steps/Meta.steps.ts', 'features/steps/QuestionFile.steps.ts'];
/** Every rule in these is `@slow`. */
const ONLY_SLOW_STEPS: string[] = [];

export default defineConfig({
	test: {
		reporters: ['default', './support/knownFailureReporter.ts'],
		projects: [
			{
				// Needs neither VS Code nor a browser.
				test: {
					name: 'meta',
					include: ['catalog/**/*.test.ts', 'support/**/*.test.ts', ...META_STEPS],
				},
			},
			{
				// Fast: the product rules without the `@slow` ones. Needs a browser, but not VS Code.
				test: {
					name: 'page',
					include: ['features/steps/**/*.steps.ts', 'support/pagePolicy.check.ts'],
					exclude: [...configDefaults.exclude, ...META_STEPS, ...ONLY_SLOW_STEPS],
					env: { VITEST_EXCLUDE_TAGS: 'slow' },
					globalSetup: './support/currentEditor.ts',
				},
			},
			{
				// Slow: all product rules; VS Code is started twice before them.
				test: {
					name: 'rules',
					include: ['features/steps/**/*.steps.ts', 'support/**/*.check.ts'],
					exclude: [...configDefaults.exclude, ...META_STEPS],
					globalSetup: './support/runProbe.ts',
				},
			},
		],
	},
});
