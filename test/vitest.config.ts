import { configDefaults, defineConfig } from 'vitest/config';
import { PART_VARIABLE, partCount, SHELL_VARIABLE } from './support/parts.ts';

const QUESTION_STEPS = 'features/steps/QuestionFile.steps.ts';
const QUESTION_TESTS = 'support/questionScripts.test.ts';
/** Their rules need neither VS Code nor a browser. */
const META_STEPS = ['features/steps/Meta.steps.ts', QUESTION_STEPS];
/** Too big for one worker. */
const BIG_STEPS = ['View', 'File', 'Send'].map((area) => `features/steps/${area}.steps.ts`);
/** Big too, but only a few may draw at once. */
const DIAGRAM_STEPS = 'features/steps/Diagram.steps.ts';
/** Every rule in these is `@slow`. */
const ONLY_SLOW_STEPS: string[] = [];

const FAST = { env: { VITEST_EXCLUDE_TAGS: 'slow' }, globalSetup: './support/currentEditor.ts' };
const SLOW = { globalSetup: './support/runProbe.ts' };

interface Steps {
	include: string[];
	env?: Record<string, string>;
	globalSetup?: string;
}

/** Projects that run side by side, each with a part of the scenarios: "page-1", "page-2" and so on. */
const inParts = (name: string, { env, ...steps }: Steps) =>
	Array.from({ length: partCount(name) }, (_part, part) => ({
		test: { ...steps, name: `${name}-${part + 1}`, env: { ...env, [PART_VARIABLE]: `${part}/${partCount(name)}` } },
	}));

export default defineConfig({
	test: {
		// Nearly every worker has a Chromium of its own. With all threads of the computer they get in each other's way.
		maxWorkers: '60%',
		reporters: ['default', './support/knownFailureReporter.ts'],
		projects: [
			{
				// Needs neither VS Code nor a browser.
				test: {
					name: 'meta',
					include: ['catalog/**/*.test.ts', 'support/**/*.test.ts', ...META_STEPS],
					exclude: [...configDefaults.exclude, QUESTION_STEPS, QUESTION_TESTS],
				},
			},
			// The scripts of the skill. Needs bash and PowerShell, and starts them hundreds of times.
			...inParts('skill', { include: [QUESTION_STEPS] }),
			...['bash', 'PowerShell'].map((shell) => ({
				test: { name: `skill-rest-${shell}`, env: { [SHELL_VARIABLE]: shell }, include: [QUESTION_TESTS] },
			})),
			// Fast: the product rules without the `@slow` ones. Needs a browser, but not VS Code.
			...inParts('page', { ...FAST, include: BIG_STEPS }),
			...inParts('page-diagram', { ...FAST, include: [DIAGRAM_STEPS] }),
			{
				test: {
					...FAST,
					name: 'page-rest',
					include: ['features/steps/**/*.steps.ts', 'support/{checkFile,codeGrammars,dashboard,editHook,ownDiagrams,pagePolicy,plantUml}.check.ts'],
					exclude: [...configDefaults.exclude, ...META_STEPS, ...BIG_STEPS, DIAGRAM_STEPS, ...ONLY_SLOW_STEPS],
				},
			},
			// Slow: all product rules. VS Code runs before them.
			...inParts('rules', { ...SLOW, include: BIG_STEPS }),
			...inParts('rules-diagram', { ...SLOW, include: [DIAGRAM_STEPS] }),
			{
				test: {
					...SLOW,
					name: 'rules-rest',
					include: ['features/steps/**/*.steps.ts', 'support/**/*.check.ts'],
					exclude: [...configDefaults.exclude, ...META_STEPS, ...BIG_STEPS, DIAGRAM_STEPS],
				},
			},
		],
	},
});
