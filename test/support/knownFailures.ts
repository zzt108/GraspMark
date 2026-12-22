/**
 * Compares a result with the wanted one, and a wrong result with today's recorded failure. It only
 * reads the records and reports every result to `knownFailureReporter.ts`; it never writes them.
 */
import { readFileSync } from 'node:fs';
import { expect, TestRunner } from 'vitest';
import { KNOWN_FAILURES_PATH } from './paths.ts';

/** Today's wrong result, by rule ID and then by example. */
export type KnownFailures = Record<string, Record<string, string>>;

/** One comparison; in a passed test a wrong result is a known failure. */
export interface CheckedResult {
	ruleId: string;
	example: string;
	actual: string;
	wrong: boolean;
}

declare module 'vitest' {
	interface TaskMeta {
		checkedResults?: CheckedResult[];
	}
}

export function readKnownFailures(): KnownFailures {
	return JSON.parse(readFileSync(KNOWN_FAILURES_PATH, 'utf8')) as KnownFailures;
}

/** Throws unless the result is as wanted and not recorded, or wrong exactly as recorded. */
export function judge(actual: string, wanted: string, recorded: string | undefined): void {
	if (actual === wanted) {
		if (recorded !== undefined) {
			throw new Error('Repaired: remove the entry from known-failures.json.');
		}
	} else if (recorded === undefined) {
		expect(actual, 'New failure').toBe(wanted);
	} else {
		expect(actual, 'Changed failure: not the recorded one').toBe(recorded);
	}
}

/** Call it only with a result of the code under test; a harness error must fail the step before. */
export function expectOrKnownFailure(
	ruleId: string,
	example: string,
	actual: string,
	wanted: string,
): void {
	const meta = TestRunner.getCurrentTest()!.meta;
	(meta.checkedResults ??= []).push({ ruleId, example, actual, wrong: actual !== wanted });
	judge(actual, wanted, readKnownFailures()[ruleId]?.[example]);
}
