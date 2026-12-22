import type { Reporter, TestModule } from 'vitest/node';
import type { CheckedResult } from './knownFailures';

/** The one place that sees the results of all test files, whichever worker ran them. */
export default class KnownFailureReporter implements Reporter {
	onTestRunEnd(testModules: ReadonlyArray<TestModule>): void {
		const results: CheckedResult[] = testModules
			.flatMap((module) => [...module.children.allTests('passed')])
			.flatMap((test) => test.meta().checkedResults ?? []);
		console.log(`Known failures: ${results.filter((result) => result.wrong).length}\n`);
	}
}
