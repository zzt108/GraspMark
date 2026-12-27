import type { Reporter, TestModule, TestRunEndReason, Vitest } from 'vitest/node';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { FEATURES_FOLDER } from '../catalog/repoFiles.ts';
import { leftOut, type RanFile, scenarioKey } from './leftOut.ts';
import type { CheckedResult } from './knownFailures';
import { isRecording, type KnownFailures, readKnownFailures, writeRecords } from './records.ts';

/** Measured on 27 December 2026. */
const SLOW_RUN_TIME = 'about 2 minutes';

/** The one place that sees the results of all test files, whichever worker ran them. */
export default class KnownFailureReporter implements Reporter {
	onInit(vitest: Vitest): void {
		if (vitest.projects.some((project) => project.name.startsWith('rules'))) {
			console.log(`Slow tests: VS Code runs on a desktop of its own, ${SLOW_RUN_TIME}.`);
		}
	}

	onTestRunEnd(
		testModules: ReadonlyArray<TestModule>,
		unhandledErrors: ReadonlyArray<unknown>,
		reason: TestRunEndReason,
	): void {
		const tests = testModules.flatMap((module) => [...module.children.allTests()]);
		const results: CheckedResult[] = tests
			.filter((test) => test.result().state === 'passed')
			.flatMap((test) => test.meta().checkedResults ?? []);
		const everythingPassed =
			reason === 'passed' &&
			unhandledErrors.length === 0 &&
			tests.length > 0 &&
			tests.every((test) => test.result().state === 'passed');

		if (isRecording) {
			if (everythingPassed) {
				writeRecords(failuresIn(results));
				console.log('Recorded. Review the change with: git diff -- test/records');
			} else {
				process.exitCode = 1;
				console.error('Nothing recorded: the run had errors. The record file stays as it was.');
			}
		} else if (everythingPassed) {
			// After a failed or filtered run a missing example says nothing.
			for (const entry of staleEntries(results)) {
				process.exitCode = 1;
				console.error(`No such example any more, remove it from known-failures.json: ${entry}`);
			}
		}
		for (const scenario of leftOut(ranFiles(testModules), (area) => readFileSync(join(FEATURES_FOLDER, `${area}.feature`), 'utf8'))) {
			process.exitCode = 1;
			console.error(`The parts of the tests did not run this scenario exactly once: ${scenario}`);
		}
		console.log(`Known failures: ${results.filter((result) => result.wrong).length}\n`);
		if (!testModules.some((module) => module.project.name.startsWith('rules'))) {
			console.log(`Not run: the @slow examples, which need VS Code (npm run test:all, ${SLOW_RUN_TIME}).`);
			if (!testModules.some((module) => module.project.name.startsWith('skill'))) {
				console.log('Not run: the scripts of the skill (npm run test:skill, about 30 seconds).');
			}
			console.log();
		}
	}
}

const STEPS_ENDING = '.steps.ts';
/** The name behind "Rule: ", "Scenario: " and the like. */
const nameOf = (title: string) => title.slice(title.indexOf(': ') + 2);

/** A file that could not be loaded has no scenarios, and is an error of its own. */
function ranFiles(testModules: ReadonlyArray<TestModule>): RanFile[] {
	return testModules
		.filter((module) => module.moduleId.endsWith(STEPS_ENDING) && module.errors().length === 0)
		.map((module) => ({
			project: module.project.name,
			area: basename(module.moduleId, STEPS_ENDING),
			scenarios: [...module.children.suites()].flatMap((feature) =>
				[...feature.children.suites()].flatMap((rule) =>
					[...rule.children.suites()].map((scenario) => scenarioKey(nameOf(rule.name), nameOf(scenario.name))),
				),
			),
		}));
}

function failuresIn(results: CheckedResult[]): KnownFailures {
	const failures: KnownFailures = {};
	for (const { ruleId, example, actual, wrong } of results) {
		if (wrong) (failures[ruleId] ??= {})[example] = actual;
	}
	return failures;
}

/** Recorded examples that no test has checked, of the rules that were checked in this run. */
function staleEntries(results: CheckedResult[]): string[] {
	const checkedRules = new Set(results.map(({ ruleId }) => ruleId));
	const checked = new Set(results.map(({ ruleId, example }) => `${ruleId}: ${example}`));
	return Object.entries(readKnownFailures())
		.filter(([ruleId]) => checkedRules.has(ruleId))
		.flatMap(([ruleId, examples]) => Object.keys(examples).map((name) => `${ruleId}: ${name}`))
		.filter((entry) => !checked.has(entry));
}
