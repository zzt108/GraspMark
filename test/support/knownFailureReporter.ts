import type { Reporter, TestModule, TestRunEndReason, Vitest } from 'vitest/node';
import type { CheckedResult } from './knownFailures';
import { isRecording, type KnownFailures, readKnownFailures, writeRecords } from './records.ts';

/** Measured on 23 December 2026. */
const SLOW_RUN_TIME = 'about 90 seconds';

/** The one place that sees the results of all test files, whichever worker ran them. */
export default class KnownFailureReporter implements Reporter {
	onInit(vitest: Vitest): void {
		if (vitest.projects.some((project) => project.name === 'rules')) {
			console.log(`Slow tests: VS Code is started twice, ${SLOW_RUN_TIME}.`);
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
				console.error('Nothing recorded: the run had errors. Both record files stay as they were.');
			}
		} else if (everythingPassed) {
			// After a failed or filtered run a missing example says nothing.
			for (const entry of staleEntries(results)) {
				process.exitCode = 1;
				console.error(`No such example any more, remove it from known-failures.json: ${entry}`);
			}
		}
		console.log(`Known failures: ${results.filter((result) => result.wrong).length}\n`);
		if (!testModules.some((module) => module.project.name === 'rules')) {
			console.log(`Not run: the @slow examples, which need VS Code (npm run test:all, ${SLOW_RUN_TIME}).\n`);
		}
	}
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
