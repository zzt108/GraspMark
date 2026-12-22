/** Reads and writes the record files in `test/records/`. Only a recording run writes them. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CURRENT_EDITOR_TEXT_PATH, EDITOR_TEXT_PATH, KNOWN_FAILURES_PATH, OUT } from './paths.ts';

/** Set by `scripts/record-known-failures.mjs`: today's results are recorded instead of judged. */
export const isRecording = process.env.GRASPMARK_RECORD_KNOWN_FAILURES === '1';

/** What the editor gives back, by sample. */
export type EditorTexts = Record<string, string>;

/** Today's wrong result, by rule ID and then by example. */
export type KnownFailures = Record<string, Record<string, string>>;

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

const sortedByKey = <T>(record: Record<string, T>): Record<string, T> =>
	Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

const toJson = (record: Record<string, unknown>) =>
	`${JSON.stringify(sortedByKey(record), null, '\t')}\n`;

export function readRecordedEditorTexts(): EditorTexts {
	return readJson(EDITOR_TEXT_PATH) as EditorTexts;
}

export function readCurrentEditorTexts(): EditorTexts {
	return readJson(CURRENT_EDITOR_TEXT_PATH) as EditorTexts;
}

export function writeCurrentEditorTexts(texts: EditorTexts): void {
	mkdirSync(OUT, { recursive: true });
	writeFileSync(CURRENT_EDITOR_TEXT_PATH, toJson(texts), 'utf8');
}

export function readKnownFailures(): KnownFailures {
	return readJson(KNOWN_FAILURES_PATH) as KnownFailures;
}

/** Replaces both record files; to be called once, at the end of a recording run without errors. */
export function writeRecords(knownFailures: KnownFailures): void {
	const editorTexts = readFileSync(CURRENT_EDITOR_TEXT_PATH, 'utf8');
	const failures = toJson(
		Object.fromEntries(
			Object.entries(knownFailures).map(([ruleId, examples]) => [ruleId, sortedByKey(examples)]),
		),
	);
	writeFileSync(EDITOR_TEXT_PATH, editorTexts, 'utf8');
	writeFileSync(KNOWN_FAILURES_PATH, failures, 'utf8');
}
