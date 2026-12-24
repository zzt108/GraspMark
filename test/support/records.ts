/** Reads and writes the record file in `test/records/`. Only a recording run writes it. */
import { readFileSync, writeFileSync } from 'node:fs';
import { KNOWN_FAILURES_PATH } from './paths.ts';

/** Set by `scripts/record-known-failures.mjs`: today's results are recorded instead of judged. */
export const isRecording = process.env.GRASPMARK_RECORD_KNOWN_FAILURES === '1';

/** Today's wrong result, by rule ID and then by example. */
export type KnownFailures = Record<string, Record<string, string>>;

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

const sortedByKey = <T>(record: Record<string, T>): Record<string, T> =>
	Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

const toJson = (record: Record<string, unknown>) =>
	`${JSON.stringify(sortedByKey(record), null, '\t')}\n`;

export function readKnownFailures(): KnownFailures {
	return readJson(KNOWN_FAILURES_PATH) as KnownFailures;
}

/** Replaces the record file; to be called once, at the end of a recording run without errors. */
export function writeRecords(knownFailures: KnownFailures): void {
	const failures = toJson(
		Object.fromEntries(
			Object.entries(knownFailures).map(([ruleId, examples]) => [ruleId, sortedByKey(examples)]),
		),
	);
	writeFileSync(KNOWN_FAILURES_PATH, failures, 'utf8');
}
